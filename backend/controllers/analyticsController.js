const Area = require('../models/Area');
const ElectricityReading = require('../models/ElectricityReading');
const DistributionHistory = require('../models/DistributionHistory');
const Alert = require('../models/Alert');
const { round2 } = require('../services/riskEngine');

function buildDateFilter(startDate, endDate, field = 'recordedAt') {
  const range = {};
  if (startDate) {
    const s = new Date(startDate);
    if (!Number.isNaN(s.getTime())) range.$gte = s;
  }
  if (endDate) {
    const e = new Date(endDate);
    if (!Number.isNaN(e.getTime())) {
      e.setHours(23, 59, 59, 999);
      range.$lte = e;
    }
  }
  return Object.keys(range).length ? { [field]: range } : {};
}

/**
 * GET /api/analytics/overview
 */
const getOverview = async (req, res, next) => {
  try {
    const { startDate, endDate, areaId } = req.query;
    const readingFilter = {
      ...buildDateFilter(startDate, endDate, 'recordedAt'),
      ...(areaId && areaId !== 'ALL' ? { area: areaId } : {}),
    };
    const historyFilter = buildDateFilter(startDate, endDate, 'createdAt');
    const alertFilter = {
      ...buildDateFilter(startDate, endDate, 'createdAt'),
      ...(areaId && areaId !== 'ALL' ? { area: areaId } : {}),
    };

    const [readings, histories, alerts, areas] = await Promise.all([
      ElectricityReading.find(readingFilter).sort({ recordedAt: 1 }).lean(),
      DistributionHistory.find(historyFilter).sort({ createdAt: 1 }).lean(),
      Alert.find(alertFilter).populate('area', 'areaCode name').sort({ createdAt: -1 }).lean(),
      Area.find().lean(),
    ]);

    const totalReadings = readings.length;
    const avgDemand = totalReadings
      ? round2(readings.reduce((a, r) => a + r.demand, 0) / totalReadings)
      : 0;
    const avgSupply = totalReadings
      ? round2(readings.reduce((a, r) => a + r.availableSupply, 0) / totalReadings)
      : 0;
    const totalShortageEvents = readings.filter((r) => r.shortage > 0).length;
    const avgEfficiency = histories.length
      ? round2(histories.reduce((a, h) => a + h.allocationEfficiency, 0) / histories.length)
      : null;

    // Risk level counts across readings
    const riskCounts = {
      Normal: 0,
      'Low Risk': 0,
      'Medium Risk': 0,
      'High Risk': 0,
      Critical: 0,
    };
    for (const r of readings) {
      if (riskCounts[r.riskLevel] !== undefined) riskCounts[r.riskLevel] += 1;
    }

    const riskDistribution = Object.entries(riskCounts).map(([level, count]) => ({
      level,
      count,
    }));

    res.json({
      success: true,
      data: {
        totalReadings,
        avgDemandPerReading: avgDemand,
        avgSupplyPerReading: avgSupply,
        totalShortageEvents,
        optimizationRunsCount: histories.length,
        avgAllocationEfficiency: avgEfficiency,
        monitoredAreasCount: areas.length,
        riskDistribution,
        riskHistory: alerts.slice(0, 30),
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/analytics/consumption
 */
const getConsumption = async (req, res, next) => {
  try {
    const { startDate, endDate, areaId } = req.query;
    const filter = {
      ...buildDateFilter(startDate, endDate, 'recordedAt'),
      ...(areaId && areaId !== 'ALL' ? { area: areaId } : {}),
    };

    const readings = await ElectricityReading.find(filter)
      .populate('area', 'areaCode name sectorType priorityLevel')
      .sort({ recordedAt: 1 })
      .lean();

    // Daily aggregation
    const dailyMap = new Map();
    // Weekly aggregation (ISO week label)
    const weeklyMap = new Map();
    // Area-wise aggregation
    const areaMap = new Map();

    for (const r of readings) {
      const d = new Date(r.recordedAt);
      const dayKey = d.toISOString().slice(0, 10);

      if (!dailyMap.has(dayKey)) {
        dailyMap.set(dayKey, {
          date: dayKey,
          demand: 0,
          supply: 0,
          consumption: 0,
          shortage: 0,
          samples: 0,
        });
      }
      const dayItem = dailyMap.get(dayKey);
      dayItem.demand = round2(dayItem.demand + r.demand);
      dayItem.supply = round2(dayItem.supply + r.availableSupply);
      dayItem.consumption = round2(dayItem.consumption + r.consumption);
      dayItem.shortage = round2(dayItem.shortage + r.shortage);
      dayItem.samples += 1;

      // Week key (start of week Sunday)
      const weekStart = new Date(d);
      weekStart.setDate(d.getDate() - d.getDay());
      const weekKey = `Wk ${weekStart.toISOString().slice(5, 10)}`;
      if (!weeklyMap.has(weekKey)) {
        weeklyMap.set(weekKey, {
          week: weekKey,
          demand: 0,
          supply: 0,
          consumption: 0,
          shortage: 0,
        });
      }
      const wkItem = weeklyMap.get(weekKey);
      wkItem.demand = round2(wkItem.demand + r.demand);
      wkItem.supply = round2(wkItem.supply + r.availableSupply);
      wkItem.consumption = round2(wkItem.consumption + r.consumption);
      wkItem.shortage = round2(wkItem.shortage + r.shortage);

      if (r.area) {
        const aKey = String(r.area._id);
        if (!areaMap.has(aKey)) {
          areaMap.set(aKey, {
            areaId: aKey,
            areaCode: r.area.areaCode,
            areaName: r.area.name,
            totalDemand: 0,
            totalSupply: 0,
            totalConsumption: 0,
            totalShortage: 0,
            count: 0,
          });
        }
        const aItem = areaMap.get(aKey);
        aItem.totalDemand = round2(aItem.totalDemand + r.demand);
        aItem.totalSupply = round2(aItem.totalSupply + r.availableSupply);
        aItem.totalConsumption = round2(aItem.totalConsumption + r.consumption);
        aItem.totalShortage = round2(aItem.totalShortage + r.shortage);
        aItem.count += 1;
      }
    }

    const areaWise = Array.from(areaMap.values()).map((a) => ({
      ...a,
      avgDemand: round2(a.totalDemand / a.count),
      avgSupply: round2(a.totalSupply / a.count),
      avgConsumption: round2(a.totalConsumption / a.count),
      avgShortage: round2(a.totalShortage / a.count),
    }));

    const historicalRecords = readings
      .slice(-100)
      .reverse()
      .map((r) => ({
        id: r._id,
        recordedAt: r.recordedAt,
        areaCode: r.area ? r.area.areaCode : 'N/A',
        areaName: r.area ? r.area.name : 'Unknown',
        demand: r.demand,
        availableSupply: r.availableSupply,
        consumption: r.consumption,
        shortage: r.shortage,
        demandToSupplyRatio: r.demandToSupplyRatio,
        riskLevel: r.riskLevel,
      }));

    res.json({
      success: true,
      data: {
        dailyDemand: Array.from(dailyMap.values()),
        weeklyDemand: Array.from(weeklyMap.values()),
        areaWiseConsumption: areaWise,
        historicalRecords,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/analytics/distribution
 */
const getDistributionAnalytics = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;
    const filter = buildDateFilter(startDate, endDate, 'createdAt');

    const runs = await DistributionHistory.find(filter)
      .populate('triggeredBy', 'name email')
      .sort({ createdAt: 1 })
      .lean();

    const efficiencyTrend = runs.map((run, idx) => ({
      runLabel: `Run #${idx + 1}`,
      timestamp: run.createdAt,
      efficiency: run.allocationEfficiency,
      shortageBefore: run.totalShortageBefore,
      shortageAfter: run.totalShortageAfter,
      totalDemand: run.totalDemand,
      totalAllocated: run.totalAllocated,
      gridStatusBefore: run.gridStatusBefore,
      gridStatusAfter: run.gridStatusAfter,
    }));

    res.json({
      success: true,
      data: {
        totalRuns: runs.length,
        efficiencyTrend,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getOverview,
  getConsumption,
  getDistributionAnalytics,
};
