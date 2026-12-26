const Area = require('../models/Area');
const Alert = require('../models/Alert');
const DistributionHistory = require('../models/DistributionHistory');
const ElectricityAllocation = require('../models/ElectricityAllocation');
const ElectricityReading = require('../models/ElectricityReading');
const { runDistributionOptimization } = require('../services/linearAlgebraEngine');
const { evaluateAreaRisk } = require('../services/riskEngine');
const { syncAreaAlerts } = require('../services/gridService');
const { SAMPLE_AREAS } = require('../utils/seedData');

/**
 * POST /api/distribution/calculate
 * Executes Linear Algebra distribution optimization across all monitored areas,
 * persists DistributionHistory & ElectricityAllocation records, and optionally applies to grid.
 */
const calculateDistribution = async (req, res, next) => {
  try {
    const { totalSupplyOverride, applyToGrid = true } = req.body || {};

    const areas = await Area.find().sort({ priorityLevel: 1, areaCode: 1 });
    if (!areas.length) {
      return res.status(400).json({
        success: false,
        message: 'No distribution areas available. Please add areas first.',
      });
    }

    const parsedOverride =
      totalSupplyOverride !== undefined &&
      totalSupplyOverride !== null &&
      totalSupplyOverride !== ''
        ? Number(totalSupplyOverride)
        : null;

    if (parsedOverride !== null && (Number.isNaN(parsedOverride) || parsedOverride < 0)) {
      return res.status(400).json({
        success: false,
        message: 'Total available electricity override must be a valid non-negative number.',
      });
    }

    const optimization = runDistributionOptimization(areas, {
      totalSupplyOverride: parsedOverride,
    });

    // Create DistributionHistory header record
    const historyDoc = await DistributionHistory.create({
      triggeredBy: req.user ? req.user._id : undefined,
      totalSupplyAvailable: optimization.summary.totalSupplyAvailable,
      totalDemand: optimization.summary.totalDemand,
      totalAllocated: optimization.summary.totalAllocated,
      totalShortageBefore: optimization.summary.totalShortageBefore,
      totalShortageAfter: optimization.summary.totalShortageAfter,
      allocationEfficiency: optimization.summary.allocationEfficiency,
      gridStatusBefore: optimization.summary.gridStatusBefore,
      gridStatusAfter: optimization.summary.gridStatusAfter,
      linearAlgebraSnapshot: {
        vectors: optimization.vectors,
        matrices: optimization.matrices,
        linearEquations: optimization.linearEquations,
      },
      appliedToGrid: Boolean(applyToGrid),
    });

    // Create per-area ElectricityAllocation documents
    const allocationPayloads = optimization.areaResults.map((item) => ({
      historyRun: historyDoc._id,
      area: item.areaId,
      priorityLevel: item.priorityLevel,
      demand: item.demand,
      previousAllocation: item.previousAllocation,
      recommendedAllocation: item.recommendedAllocation,
      shortageBefore: item.shortageBefore,
      shortageAfter: item.shortageAfter,
      fulfillmentPercent: item.fulfillmentPercent,
      riskBefore: item.riskBefore,
      riskAfter: item.riskAfter,
      sourceBreakdown: item.sourceBreakdown,
      explanation: item.explanation,
    }));

    const createdAllocations = await ElectricityAllocation.insertMany(allocationPayloads);
    historyDoc.allocations = createdAllocations.map((a) => a._id);
    await historyDoc.save();

    // Apply optimized allocations to live Area records if requested
    if (applyToGrid) {
      const now = new Date();
      for (let i = 0; i < areas.length; i++) {
        const area = areas[i];
        const result = optimization.areaResults[i];
        const updatedRisk = evaluateAreaRisk({
          demand: area.electricityDemand,
          supply: result.recommendedAllocation,
          areaName: area.name,
          priorityLevel: area.priorityLevel,
        });

        area.availableElectricity = result.recommendedAllocation;
        area.currentAllocation = result.recommendedAllocation;
        area.status = updatedRisk.areaStatus;
        area.riskLevel = updatedRisk.riskLevel;
        await area.save();

        await ElectricityReading.create({
          area: area._id,
          demand: area.electricityDemand,
          availableSupply: result.recommendedAllocation,
          consumption: updatedRisk.consumption,
          shortage: updatedRisk.shortage,
          demandToSupplyRatio: updatedRisk.demandToSupplyRatio,
          riskLevel: updatedRisk.riskLevel,
          isSimulated: true,
          recordedAt: now,
        });

        await syncAreaAlerts(area, updatedRisk);
      }

      await Alert.create({
        type: 'Allocation Updated',
        severity: 'Info',
        title: 'Intelligent Electricity Distribution Applied',
        message: `Linear Algebra optimizer redistributed ${optimization.summary.totalAllocated} MW across ${areas.length} areas. Critical shortages reduced from ${optimization.summary.totalShortageBefore} MW to ${optimization.summary.totalShortageAfter} MW (${optimization.summary.allocationEfficiency}% efficiency).`,
        recommendedAction: `Grid status transitioned from ${optimization.summary.gridStatusBefore} to ${optimization.summary.gridStatusAfter}.`,
        metricsSnapshot: {
          demand: optimization.summary.totalDemand,
          supply: optimization.summary.totalAllocated,
          shortage: optimization.summary.totalShortageAfter,
          shortagePercent:
            optimization.summary.totalDemand > 0
              ? Number(
                  (
                    (optimization.summary.totalShortageAfter /
                      optimization.summary.totalDemand) *
                    100
                  ).toFixed(2)
                )
              : 0,
        },
        status: 'Active',
        isSimulated: true,
      });
    }

    res.status(201).json({
      success: true,
      historyId: historyDoc._id,
      appliedToGrid: Boolean(applyToGrid),
      data: optimization,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/distribution/history
 */
const getDistributionHistory = async (req, res, next) => {
  try {
    const limit = Math.min(50, Number(req.query.limit) || 20);
    const history = await DistributionHistory.find()
      .populate('triggeredBy', 'name email role')
      .populate({
        path: 'allocations',
        populate: { path: 'area', select: 'areaCode name sectorType' },
      })
      .sort({ createdAt: -1 })
      .limit(limit);

    res.json({
      success: true,
      count: history.length,
      data: history,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/distribution/latest
 */
const getLatestDistribution = async (req, res, next) => {
  try {
    const latest = await DistributionHistory.findOne()
      .populate('triggeredBy', 'name email role')
      .populate({
        path: 'allocations',
        populate: { path: 'area', select: 'areaCode name sectorType' },
      })
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: latest || null,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/distribution/reset-demo
 * Restores the 7 sample demonstration areas to their initial shortage baseline
 * so the before-and-after Linear Algebra optimization workflow can be re-demonstrated.
 */
const resetDemoScenario = async (req, res, next) => {
  try {
    const updated = [];
    for (const sample of SAMPLE_AREAS) {
      const risk = evaluateAreaRisk({
        demand: sample.electricityDemand,
        supply: sample.availableElectricity,
        areaName: sample.name,
        priorityLevel: sample.priorityLevel,
      });

      let area = await Area.findOne({ areaCode: sample.areaCode });
      if (area) {
        area.electricityDemand = sample.electricityDemand;
        area.availableElectricity = sample.availableElectricity;
        area.currentAllocation = sample.currentAllocation;
        area.priorityLevel = sample.priorityLevel;
        area.status = risk.areaStatus;
        area.riskLevel = risk.riskLevel;
        await area.save();
      } else {
        area = await Area.create({
          ...sample,
          status: risk.areaStatus,
          riskLevel: risk.riskLevel,
        });
      }

      await syncAreaAlerts(area, risk);
      updated.push(area);
    }

    res.json({
      success: true,
      message: 'Demo grid scenario reset to initial shortage state (450 MW demand vs 400 MW supply).',
      areasCount: updated.length,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  calculateDistribution,
  getDistributionHistory,
  getLatestDistribution,
  resetDemoScenario,
};
