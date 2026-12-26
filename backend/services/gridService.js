const Area = require('../models/Area');
const Alert = require('../models/Alert');
const DistributionHistory = require('../models/DistributionHistory');
const {
  evaluateAreaRisk,
  evaluateOverallGridStatus,
  round2,
} = require('./riskEngine');

/**
 * Synchronizes Alert records for an area based on its newly computed risk assessment.
 * Avoids duplicate active alerts for the same area and logs Supply Restored events when resolved.
 */
async function syncAreaAlerts(area, risk) {
  const activeAlerts = await Alert.find({
    area: area._id,
    status: { $in: ['Active', 'Acknowledged'] },
    type: { $in: ['Shortage', 'High Demand', 'Overload Risk'] },
  });

  if (risk.isOverloaded) {
    const alertType =
      risk.riskLevel === 'Critical' || risk.riskLevel === 'High Risk'
        ? 'Overload Risk'
        : 'Shortage';

    if (activeAlerts.length > 0) {
      const latest = activeAlerts[0];
      latest.type = alertType;
      latest.severity = risk.riskLevel;
      latest.title = `${risk.riskLevel}: ${area.areaCode} (${area.name})`;
      latest.message = risk.reason;
      latest.recommendedAction = risk.recommendedAdjustment;
      latest.metricsSnapshot = {
        demand: risk.demand,
        supply: risk.supply,
        shortage: risk.shortage,
        shortagePercent: risk.shortagePercent,
      };
      await latest.save();
      return latest;
    }

    return Alert.create({
      area: area._id,
      type: alertType,
      severity: risk.riskLevel,
      title: `${risk.riskLevel}: ${area.areaCode} (${area.name})`,
      message: risk.reason,
      recommendedAction: risk.recommendedAdjustment,
      metricsSnapshot: {
        demand: risk.demand,
        supply: risk.supply,
        shortage: risk.shortage,
        shortagePercent: risk.shortagePercent,
      },
      status: 'Active',
      isSimulated: true,
    });
  }

  // If no longer overloaded, resolve open shortage/overload alerts and record restoration
  if (activeAlerts.length > 0) {
    await Alert.updateMany(
      { _id: { $in: activeAlerts.map((a) => a._id) } },
      { $set: { status: 'Resolved' } }
    );

    await Alert.create({
      area: area._id,
      type: 'Supply Restored',
      severity: 'Info',
      title: `Normal Supply Restored: ${area.areaCode} (${area.name})`,
      message: `Supply (${risk.supply} MW) now meets demand (${risk.demand} MW). Shortage resolved.`,
      recommendedAction: 'Continue standard monitoring.',
      metricsSnapshot: {
        demand: risk.demand,
        supply: risk.supply,
        shortage: 0,
        shortagePercent: 0,
      },
      status: 'Resolved',
      isSimulated: true,
    });
  }

  return null;
}

/**
 * Computes real-time grid summary statistics directly from MongoDB Area records.
 */
async function computeGridSummary() {
  const areas = await Area.find().sort({ priorityLevel: 1, areaCode: 1 });
  const latestOptimization = await DistributionHistory.findOne()
    .sort({ createdAt: -1 })
    .lean();

  let totalGenerated = 0;
  let totalDemand = 0;
  let totalConsumption = 0;
  let totalAllocated = 0;
  let totalShortage = 0;
  let shortageAreasCount = 0;
  let overloadRiskCount = 0;

  const assessments = [];
  const areaBreakdown = [];

  for (const area of areas) {
    const risk = evaluateAreaRisk({
      demand: area.electricityDemand,
      supply: area.availableElectricity,
      areaName: area.name,
      priorityLevel: area.priorityLevel,
    });
    assessments.push(risk);

    totalGenerated += area.availableElectricity;
    totalDemand += area.electricityDemand;
    totalConsumption += risk.consumption;
    totalAllocated += area.currentAllocation;
    totalShortage += risk.shortage;

    if (risk.shortage > 0) shortageAreasCount += 1;
    if (risk.riskLevel === 'High Risk' || risk.riskLevel === 'Critical') {
      overloadRiskCount += 1;
    }

    areaBreakdown.push({
      _id: area._id,
      areaCode: area.areaCode,
      name: area.name,
      sectorType: area.sectorType,
      priorityLevel: area.priorityLevel,
      demand: round2(area.electricityDemand),
      availableSupply: round2(area.availableElectricity),
      currentAllocation: round2(area.currentAllocation),
      consumption: risk.consumption,
      shortage: risk.shortage,
      shortagePercent: risk.shortagePercent,
      demandToSupplyRatio: risk.demandToSupplyRatio,
      riskLevel: risk.riskLevel,
      status: area.status,
    });
  }

  const overallGridStatus = evaluateOverallGridStatus(assessments);
  const activeAlertsCount = await Alert.countDocuments({ status: 'Active' });

  return {
    totalGenerated: round2(totalGenerated),
    totalDemand: round2(totalDemand),
    availableElectricity: round2(totalGenerated),
    totalConsumption: round2(totalConsumption),
    totalAllocated: round2(totalAllocated),
    totalShortage: round2(totalShortage),
    netReserve: round2(Math.max(0, totalGenerated - totalDemand)),
    monitoredAreasCount: areas.length,
    shortageAreasCount,
    overloadRiskCount,
    activeAlertsCount,
    overallGridStatus,
    latestEfficiency: latestOptimization ? latestOptimization.allocationEfficiency : null,
    isSimulated: true,
    areaBreakdown,
  };
}

module.exports = {
  syncAreaAlerts,
  computeGridSummary,
};
