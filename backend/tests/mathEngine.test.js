const assert = require('assert');
const {
  solveLinearSystem,
  runDistributionOptimization,
} = require('../services/linearAlgebraEngine');
const { evaluateAreaRisk } = require('../services/riskEngine');

console.log('Running Linear Algebra & Risk Engine unit tests...');

// Test 1: Gaussian Elimination 3x3 linear system
{
  const A = [
    [2, 1, -1],
    [-3, -1, 2],
    [-2, 1, 2],
  ];
  const b = [8, -11, -3];
  const x = solveLinearSystem(A, b);
  assert(Math.abs(x[0] - 2) < 1e-6, `Expected x0=2, got ${x[0]}`);
  assert(Math.abs(x[1] - 3) < 1e-6, `Expected x1=3, got ${x[1]}`);
  assert(Math.abs(x[2] - -1) < 1e-6, `Expected x2=-1, got ${x[2]}`);
  console.log('  [PASS] Gaussian elimination 3x3 solver');
}

// Test 2: Deficit Optimization with Active-Set Clamping & Conservation
{
  const mockAreas = [
    {
      _id: '1',
      areaCode: 'A1',
      name: 'Hospital',
      electricityDemand: 65,
      availableElectricity: 40,
      priorityLevel: 1,
      sourceWeights: { solarHydro: 0.4, thermalBase: 0.4, gridReserve: 0.2 },
    },
    {
      _id: '2',
      areaCode: 'A2',
      name: 'Transit',
      electricityDemand: 55,
      availableElectricity: 42,
      priorityLevel: 2,
      sourceWeights: { solarHydro: 0.3, thermalBase: 0.5, gridReserve: 0.2 },
    },
    {
      _id: '3',
      areaCode: 'A3',
      name: 'Residential',
      electricityDemand: 80,
      availableElectricity: 74,
      priorityLevel: 3,
      sourceWeights: { solarHydro: 0.5, thermalBase: 0.3, gridReserve: 0.2 },
    },
    {
      _id: '4',
      areaCode: 'A4',
      name: 'Industrial',
      electricityDemand: 75,
      availableElectricity: 77,
      priorityLevel: 5,
      sourceWeights: { solarHydro: 0.2, thermalBase: 0.6, gridReserve: 0.2 },
    },
  ];

  // Total demand = 275, total supply = 233
  const result = runDistributionOptimization(mockAreas);
  const alloc = result.vectors.allocationVector;

  // Conservation check
  assert(
    Math.abs(result.summary.totalAllocated - 233) < 0.05,
    `Expected totalAllocated ~233, got ${result.summary.totalAllocated}`
  );
  // Non-negativity and demand upper-bound check
  mockAreas.forEach((area, i) => {
    assert(alloc[i] >= 0, `Area ${area.areaCode} allocation negative`);
    assert(
      alloc[i] <= area.electricityDemand + 0.01,
      `Area ${area.areaCode} exceeded demand (${alloc[i]} > ${area.electricityDemand})`
    );
  });
  // Higher priority must receive higher fulfillment %
  const f1 = result.areaResults[0].fulfillmentPercent;
  const f4 = result.areaResults[3].fulfillmentPercent;
  assert(f1 > f4, `Expected Priority 1 fulfillment (${f1}%) > Priority 5 (${f4}%)`);

  // Matrix row sums match allocation vector
  result.matrices.rowSums.forEach((rs, i) => {
    assert(
      Math.abs(rs - alloc[i]) < 0.05,
      `Matrix row ${i} sum ${rs} != allocation ${alloc[i]}`
    );
  });
  console.log('  [PASS] Deficit Linear Algebra optimization, clamping & matrix scaling');
}

// Test 3: Sufficient supply mode
{
  const areas = [
    { _id: '1', areaCode: 'A1', name: 'Zone 1', electricityDemand: 40, availableElectricity: 50, priorityLevel: 1 },
    { _id: '2', areaCode: 'A2', name: 'Zone 2', electricityDemand: 30, availableElectricity: 30, priorityLevel: 4 },
  ];
  const result = runDistributionOptimization(areas);
  assert.strictEqual(result.summary.totalAllocated, 70);
  assert.strictEqual(result.summary.reserveRemaining, 10);
  assert.strictEqual(result.summary.totalShortageAfter, 0);
  console.log('  [PASS] Sufficient supply mode preserves reserve');
}

// Test 4: Risk Engine classification boundaries
{
  assert.strictEqual(evaluateAreaRisk({ demand: 50, supply: 50 }).riskLevel, 'Normal');
  assert.strictEqual(evaluateAreaRisk({ demand: 100, supply: 95 }).riskLevel, 'Low Risk');
  assert.strictEqual(evaluateAreaRisk({ demand: 100, supply: 85 }).riskLevel, 'Medium Risk');
  assert.strictEqual(evaluateAreaRisk({ demand: 100, supply: 70 }).riskLevel, 'High Risk');
  assert.strictEqual(evaluateAreaRisk({ demand: 100, supply: 50 }).riskLevel, 'Critical');
  console.log('  [PASS] Blackout Risk classification boundaries');
}

console.log('All math & risk engine tests passed!');
