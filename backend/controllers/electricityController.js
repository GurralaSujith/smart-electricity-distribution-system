const Area = require('../models/Area');
const ElectricityReading = require('../models/ElectricityReading');
const DistributionHistory = require('../models/DistributionHistory');
const { evaluateAreaRisk, round2 } = require('../services/riskEngine');
const { computeGridSummary, syncAreaAlerts } = require('../services/gridService');

/**
 * GET /api/electricity/readings
 */
const getReadings = async (req, res, next) => {
  try {
    const { areaId, limit = 50 } = req.query;
    const filter = {};
    if (areaId) filter.area = areaId;

    const readings = await ElectricityReading.find(filter)
      .populate('area', 'areaCode name priorityLevel sectorType')
      .sort({ recordedAt: -1 })
      .limit(Math.min(200, Number(limit) || 50));

    res.json({
      success: true,
      isSimulated: true,
      simulationNotice:
        'Telemetry readings are generated from controlled grid simulation models for demonstration purposes.',
      count: readings.length,
      data: readings,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/electricity/readings
 * Supports either recording a single manual/simulated reading for an area
 * OR running a full simulated grid tick across all monitored areas (`simulateTick: true`).
 */
const createReading = async (req, res, next) => {
  try {
    const { simulateTick, scenario = 'normal', areaId, demand, availableSupply } = req.body;

    if (simulateTick) {
      const areas = await Area.find().sort({ priorityLevel: 1, areaCode: 1 });
      if (!areas.length) {
        return res.status(400).json({
          success: false,
          message: 'No monitored areas found to simulate.',
        });
      }

      const timestamp = new Date();
      const updatedAreas = [];
      const createdReadings = [];

      for (const area of areas) {
        // Controlled variation factors depending on selected simulation scenario
        let demandMultiplier = 0.96 + Math.random() * 0.08; // +/- 4%
        let supplyMultiplier = 0.97 + Math.random() * 0.06;

        if (scenario === 'peak_surge') {
          demandMultiplier = 1.08 + Math.random() * 0.1; // +8% to +18% surge
          supplyMultiplier = 0.94 + Math.random() * 0.05;
        } else if (scenario === 'supply_drop') {
          demandMultiplier = 1.0 + Math.random() * 0.05;
          supplyMultiplier = 0.8 + Math.random() * 0.08; // -12% to -20% generation drop
        } else if (scenario === 'recovery') {
          demandMultiplier = 0.9 + Math.random() * 0.05;
          supplyMultiplier = 1.06 + Math.random() * 0.08;
        }

        const newDemand = round2(Math.max(5, area.electricityDemand * demandMultiplier));
        const newSupply = round2(Math.max(5, area.availableElectricity * supplyMultiplier));

        const risk = evaluateAreaRisk({
          demand: newDemand,
          supply: newSupply,
          areaName: area.name,
          priorityLevel: area.priorityLevel,
        });

        area.electricityDemand = newDemand;
        area.availableElectricity = newSupply;
        area.status = risk.areaStatus;
        area.riskLevel = risk.riskLevel;
        await area.save();

        const reading = await ElectricityReading.create({
          area: area._id,
          demand: newDemand,
          availableSupply: newSupply,
          consumption: risk.consumption,
          shortage: risk.shortage,
          demandToSupplyRatio: risk.demandToSupplyRatio,
          riskLevel: risk.riskLevel,
          isSimulated: true,
          recordedAt: timestamp,
        });

        await syncAreaAlerts(area, risk);

        updatedAreas.push({ ...area.toObject(), metrics: risk });
        createdReadings.push(reading);
      }

      return res.status(201).json({
        success: true,
        isSimulated: true,
        scenario,
        message: `Simulated ${scenario.replace('_', ' ')} telemetry tick across ${areas.length} areas.`,
        readingsCount: createdReadings.length,
        areas: updatedAreas,
      });
    }

    // Single area reading submission
    if (!areaId || demand === undefined || availableSupply === undefined) {
      return res.status(400).json({
        success: false,
        message: 'areaId, demand, and availableSupply are required.',
      });
    }

    const area = await Area.findById(areaId);
    if (!area) {
      return res.status(404).json({ success: false, message: 'Area not found.' });
    }

    const demandNum = round2(Math.max(0, Number(demand)));
    const supplyNum = round2(Math.max(0, Number(availableSupply)));

    const risk = evaluateAreaRisk({
      demand: demandNum,
      supply: supplyNum,
      areaName: area.name,
      priorityLevel: area.priorityLevel,
    });

    area.electricityDemand = demandNum;
    area.availableElectricity = supplyNum;
    area.status = risk.areaStatus;
    area.riskLevel = risk.riskLevel;
    await area.save();

    const reading = await ElectricityReading.create({
      area: area._id,
      demand: demandNum,
      availableSupply: supplyNum,
      consumption: risk.consumption,
      shortage: risk.shortage,
      demandToSupplyRatio: risk.demandToSupplyRatio,
      riskLevel: risk.riskLevel,
      isSimulated: true,
    });

    await syncAreaAlerts(area, risk);

    res.status(201).json({
      success: true,
      data: reading,
      area: { ...area.toObject(), metrics: risk },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/electricity/summary
 * Returns dynamic dashboard KPIs and chart time-series directly from MongoDB.
 */
const getSummary = async (req, res, next) => {
  try {
    const summary = await computeGridSummary();

    // Aggregate historical time-series from ElectricityReadings (grouped by rounded timestamp slot)
    const recentReadings = await ElectricityReading.find()
      .sort({ recordedAt: -1 })
      .limit(210)
      .lean();

    const slotMap = new Map();
    for (const r of recentReadings) {
      // Bucket by minute to group multi-area snapshots cleanly
      const d = new Date(r.recordedAt);
      d.setSeconds(0, 0);
      const key = d.toISOString();
      if (!slotMap.has(key)) {
        slotMap.set(key, {
          timestamp: key,
          label: d.toLocaleString('en-US', {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          }),
          demand: 0,
          supply: 0,
          consumption: 0,
          shortage: 0,
        });
      }
      const bucket = slotMap.get(key);
      bucket.demand = round2(bucket.demand + r.demand);
      bucket.supply = round2(bucket.supply + r.availableSupply);
      bucket.consumption = round2(bucket.consumption + r.consumption);
      bucket.shortage = round2(bucket.shortage + r.shortage);
    }

    const timeSeries = Array.from(slotMap.values())
      .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
      .slice(-16);

    // Distribution pattern data (by sector / area allocation share)
    const latestRun = await DistributionHistory.findOne().sort({ createdAt: -1 }).lean();
    const distributionPattern = summary.areaBreakdown.map((a) => ({
      name: a.areaCode,
      fullName: a.name,
      allocated: a.currentAllocation,
      demand: a.demand,
      supply: a.availableSupply,
      consumption: a.consumption,
      shortage: a.shortage,
    }));

    res.json({
      success: true,
      data: {
        ...summary,
        timeSeries,
        distributionPattern,
        latestOptimizationRunAt: latestRun ? latestRun.createdAt : null,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getReadings,
  createReading,
  getSummary,
};
