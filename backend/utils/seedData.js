require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Area = require('../models/Area');
const ElectricityReading = require('../models/ElectricityReading');
const Alert = require('../models/Alert');
const { evaluateAreaRisk, round2 } = require('../services/riskEngine');

const SAMPLE_AREAS = [
  {
    areaCode: 'GRID-A01',
    name: 'Metro General Hospital & Emergency Hub',
    sectorType: 'Healthcare & Critical',
    population: 85000,
    electricityDemand: 65,
    availableElectricity: 40,
    currentAllocation: 40,
    priorityLevel: 1,
    sourceWeights: { solarHydro: 0.4, thermalBase: 0.4, gridReserve: 0.2 },
    substation: 'Substation Alpha-1',
  },
  {
    areaCode: 'GRID-A02',
    name: 'Central Water & Metro Transit Corridor',
    sectorType: 'Commercial & Transit',
    population: 140000,
    electricityDemand: 55,
    availableElectricity: 42,
    currentAllocation: 42,
    priorityLevel: 2,
    sourceWeights: { solarHydro: 0.3, thermalBase: 0.5, gridReserve: 0.2 },
    substation: 'Substation Beta-2',
  },
  {
    areaCode: 'GRID-A03',
    name: 'Tech Park & Financial District',
    sectorType: 'Commercial & Transit',
    population: 110000,
    electricityDemand: 70,
    availableElectricity: 60,
    currentAllocation: 60,
    priorityLevel: 2,
    sourceWeights: { solarHydro: 0.35, thermalBase: 0.45, gridReserve: 0.2 },
    substation: 'Substation Beta-3',
  },
  {
    areaCode: 'GRID-A04',
    name: 'Northside High-Density Residential',
    sectorType: 'Residential',
    population: 260000,
    electricityDemand: 80,
    availableElectricity: 74,
    currentAllocation: 74,
    priorityLevel: 3,
    sourceWeights: { solarHydro: 0.45, thermalBase: 0.35, gridReserve: 0.2 },
    substation: 'Substation Gamma-1',
  },
  {
    areaCode: 'GRID-A05',
    name: 'University & Research Campus',
    sectorType: 'Mixed',
    population: 65000,
    electricityDemand: 45,
    availableElectricity: 45,
    currentAllocation: 45,
    priorityLevel: 3,
    sourceWeights: { solarHydro: 0.5, thermalBase: 0.3, gridReserve: 0.2 },
    substation: 'Substation Gamma-2',
  },
  {
    areaCode: 'GRID-A06',
    name: 'Eastbrook Suburban Zone',
    sectorType: 'Residential',
    population: 190000,
    electricityDemand: 60,
    availableElectricity: 62,
    currentAllocation: 62,
    priorityLevel: 4,
    sourceWeights: { solarHydro: 0.4, thermalBase: 0.4, gridReserve: 0.2 },
    substation: 'Substation Delta-1',
  },
  {
    areaCode: 'GRID-A07',
    name: 'Heavy Manufacturing & Steel Park',
    sectorType: 'Industrial',
    population: 40000,
    electricityDemand: 75,
    availableElectricity: 77,
    currentAllocation: 77,
    priorityLevel: 5,
    sourceWeights: { solarHydro: 0.2, thermalBase: 0.6, gridReserve: 0.2 },
    substation: 'Substation Epsilon-1',
  },
];

async function seedDatabase({ forceReset = false } = {}) {
  const existingAreas = await Area.countDocuments();
  const existingUsers = await User.countDocuments();

  if (!forceReset && existingAreas > 0 && existingUsers > 0) {
    return { seeded: false, message: 'Database already contains data.' };
  }

  if (forceReset) {
    await Promise.all([
      User.deleteMany({}),
      Area.deleteMany({}),
      ElectricityReading.deleteMany({}),
      Alert.deleteMany({}),
    ]);
  }

  // 1. Seed default Admin & Operator users
  if (existingUsers === 0 || forceReset) {
    await User.create([
      {
        name: 'Grid Chief Administrator',
        email: 'admin@smartgrid.io',
        password: 'Password@123',
        role: 'admin',
        organization: 'National Smart Grid Operations',
      },
      {
        name: 'Substation Operator',
        email: 'operator@smartgrid.io',
        password: 'Password@123',
        role: 'operator',
        organization: 'Regional Load Dispatch Center',
      },
    ]);
  }

  // 2. Seed Areas with evaluated initial risk & status
  const areaDocsPayload = SAMPLE_AREAS.map((area) => {
    const risk = evaluateAreaRisk({
      demand: area.electricityDemand,
      supply: area.availableElectricity,
      areaName: area.name,
      priorityLevel: area.priorityLevel,
    });
    return {
      ...area,
      status: risk.areaStatus,
      riskLevel: risk.riskLevel,
    };
  });

  const createdAreas = await Area.insertMany(areaDocsPayload);

  // 3. Seed 7 days of historical ElectricityReadings (every 6 hours = 28 intervals)
  const readings = [];
  const alerts = [];
  const now = Date.now();
  const totalSlots = 28;

  for (let slot = totalSlots - 1; slot >= 0; slot--) {
    const timestamp = new Date(now - slot * 6 * 60 * 60 * 1000);
    const hour = timestamp.getHours();
    // Diurnal load factor: higher in afternoon/evening, lower late night
    const diurnalFactor =
      hour >= 17 && hour <= 22 ? 1.06 : hour >= 0 && hour <= 5 ? 0.84 : 0.96;

    for (let idx = 0; idx < createdAreas.length; idx++) {
      const area = createdAreas[idx];
      const isLatest = slot === 0;
      const jitter = 1 + Math.sin(slot * 1.3 + idx) * 0.04;

      const demand = isLatest
        ? area.electricityDemand
        : round2(area.electricityDemand * diurnalFactor * jitter);
      const supply = isLatest
        ? area.availableElectricity
        : round2(area.availableElectricity * (0.97 + Math.cos(slot + idx) * 0.03));

      const risk = evaluateAreaRisk({
        demand,
        supply,
        areaName: area.name,
        priorityLevel: area.priorityLevel,
      });

      readings.push({
        area: area._id,
        demand,
        availableSupply: supply,
        consumption: risk.consumption,
        shortage: risk.shortage,
        demandToSupplyRatio: risk.demandToSupplyRatio,
        riskLevel: risk.riskLevel,
        isSimulated: true,
        recordedAt: timestamp,
      });
    }
  }

  await ElectricityReading.insertMany(readings);

  // 4. Generate Alerts from current area assessments
  for (const area of createdAreas) {
    const risk = evaluateAreaRisk({
      demand: area.electricityDemand,
      supply: area.availableElectricity,
      areaName: area.name,
      priorityLevel: area.priorityLevel,
    });

    if (risk.isOverloaded) {
      alerts.push({
        area: area._id,
        type:
          risk.riskLevel === 'Critical' || risk.riskLevel === 'High Risk'
            ? 'Overload Risk'
            : 'Shortage',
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
  }

  if (alerts.length > 0) {
    await Alert.insertMany(alerts);
  }

  return {
    seeded: true,
    areasCount: createdAreas.length,
    readingsCount: readings.length,
    alertsCount: alerts.length,
  };
}

// Allow running directly via `node utils/seedData.js [--reset]`
if (require.main === module) {
  const forceReset = process.argv.includes('--reset');
  connectDB()
    .then(() => seedDatabase({ forceReset }))
    .then((res) => {
      console.log('[Seed] Completed:', res);
      return mongoose.connection.close();
    })
    .catch((err) => {
      console.error('[Seed] Failed:', err);
      process.exit(1);
    });
}

module.exports = { seedDatabase, SAMPLE_AREAS };
