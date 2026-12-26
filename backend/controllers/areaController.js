const Area = require('../models/Area');
const ElectricityReading = require('../models/ElectricityReading');
const Alert = require('../models/Alert');
const { evaluateAreaRisk } = require('../services/riskEngine');
const { syncAreaAlerts } = require('../services/gridService');

/**
 * GET /api/areas
 * Supports search, status, riskLevel, and priority query filters.
 */
const getAreas = async (req, res, next) => {
  try {
    const { search, status, riskLevel, priority } = req.query;
    const filter = {};

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [{ name: regex }, { areaCode: regex }, { sectorType: regex }];
    }
    if (status && status !== 'ALL') filter.status = status;
    if (riskLevel && riskLevel !== 'ALL') filter.riskLevel = riskLevel;
    if (priority && priority !== 'ALL') filter.priorityLevel = Number(priority);

    const areas = await Area.find(filter).sort({ priorityLevel: 1, areaCode: 1 });

    const enriched = areas.map((area) => {
      const risk = evaluateAreaRisk({
        demand: area.electricityDemand,
        supply: area.availableElectricity,
        areaName: area.name,
        priorityLevel: area.priorityLevel,
      });
      return {
        ...area.toObject(),
        metrics: risk,
      };
    });

    res.json({
      success: true,
      count: enriched.length,
      data: enriched,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/areas
 */
const createArea = async (req, res, next) => {
  try {
    const {
      areaCode,
      name,
      sectorType,
      population,
      electricityDemand,
      availableElectricity,
      currentAllocation,
      priorityLevel,
      sourceWeights,
      substation,
    } = req.body;

    if (!areaCode || !name || population === undefined || electricityDemand === undefined || availableElectricity === undefined) {
      return res.status(400).json({
        success: false,
        message: 'areaCode, name, population, electricityDemand, and availableElectricity are required.',
      });
    }

    const demandNum = Number(electricityDemand);
    const supplyNum = Number(availableElectricity);
    const allocNum =
      currentAllocation !== undefined ? Number(currentAllocation) : supplyNum;
    const priorityNum = Number(priorityLevel) || 3;

    const risk = evaluateAreaRisk({
      demand: demandNum,
      supply: supplyNum,
      areaName: name.trim(),
      priorityLevel: priorityNum,
    });

    const area = await Area.create({
      areaCode: areaCode.trim().toUpperCase(),
      name: name.trim(),
      sectorType: sectorType || 'Mixed',
      population: Number(population),
      electricityDemand: demandNum,
      availableElectricity: supplyNum,
      currentAllocation: allocNum,
      priorityLevel: priorityNum,
      sourceWeights: sourceWeights || undefined,
      substation: substation || undefined,
      status: risk.areaStatus,
      riskLevel: risk.riskLevel,
    });

    await ElectricityReading.create({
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
      data: { ...area.toObject(), metrics: risk },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/areas/:id
 */
const getAreaById = async (req, res, next) => {
  try {
    const area = await Area.findById(req.params.id);
    if (!area) {
      return res.status(404).json({ success: false, message: 'Distribution area not found.' });
    }

    const [recentReadings, areaAlerts] = await Promise.all([
      ElectricityReading.find({ area: area._id }).sort({ recordedAt: -1 }).limit(12),
      Alert.find({ area: area._id }).sort({ createdAt: -1 }).limit(10),
    ]);

    const risk = evaluateAreaRisk({
      demand: area.electricityDemand,
      supply: area.availableElectricity,
      areaName: area.name,
      priorityLevel: area.priorityLevel,
    });

    res.json({
      success: true,
      data: {
        ...area.toObject(),
        metrics: risk,
        recentReadings: recentReadings.reverse(),
        alerts: areaAlerts,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/areas/:id
 */
const updateArea = async (req, res, next) => {
  try {
    const area = await Area.findById(req.params.id);
    if (!area) {
      return res.status(404).json({ success: false, message: 'Distribution area not found.' });
    }

    const updatable = [
      'areaCode',
      'name',
      'sectorType',
      'population',
      'electricityDemand',
      'availableElectricity',
      'currentAllocation',
      'priorityLevel',
      'sourceWeights',
      'substation',
    ];

    updatable.forEach((field) => {
      if (req.body[field] !== undefined) {
        area[field] =
          field === 'areaCode' ? String(req.body[field]).trim().toUpperCase() : req.body[field];
      }
    });

    const risk = evaluateAreaRisk({
      demand: area.electricityDemand,
      supply: area.availableElectricity,
      areaName: area.name,
      priorityLevel: area.priorityLevel,
    });

    area.status = risk.areaStatus;
    area.riskLevel = risk.riskLevel;
    await area.save();

    await ElectricityReading.create({
      area: area._id,
      demand: area.electricityDemand,
      availableSupply: area.availableElectricity,
      consumption: risk.consumption,
      shortage: risk.shortage,
      demandToSupplyRatio: risk.demandToSupplyRatio,
      riskLevel: risk.riskLevel,
      isSimulated: true,
    });

    await syncAreaAlerts(area, risk);

    res.json({
      success: true,
      data: { ...area.toObject(), metrics: risk },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/areas/:id
 */
const deleteArea = async (req, res, next) => {
  try {
    const area = await Area.findById(req.params.id);
    if (!area) {
      return res.status(404).json({ success: false, message: 'Distribution area not found.' });
    }

    await Promise.all([
      ElectricityReading.deleteMany({ area: area._id }),
      Alert.deleteMany({ area: area._id }),
      area.deleteOne(),
    ]);

    res.json({
      success: true,
      message: `Area ${area.areaCode} (${area.name}) deleted successfully.`,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAreas,
  createArea,
  getAreaById,
  updateArea,
  deleteArea,
};
