const { evaluateAreaRisk, evaluateOverallGridStatus, round2 } = require('./riskEngine');

/**
 * Linear Algebra Power Distribution Engine
 *
 * Demonstrates three core Linear Algebra concepts on real application data:
 *  A. Vectors: Demand (D), Supply (S), and Shortage (G = D - S) vectors in R^n
 *  B. Matrices: Source-to-Area Distribution Matrix M in R^(n x m) with row/column verification
 *  C. Linear Equations: Constrained Active-Set Linear System A*x = b solved via Gaussian Elimination
 */

const SOURCE_LABELS = ['Solar & Hydro', 'Thermal Baseload', 'Grid Battery Reserve'];

/**
 * Solves a square linear system A * x = b using Gaussian elimination with partial pivoting.
 */
function solveLinearSystem(matrixA, vectorB) {
  const n = vectorB.length;
  if (n === 0) return [];

  // Deep clone into augmented matrix [A | b]
  const aug = matrixA.map((row, i) => [...row.map(Number), Number(vectorB[i])]);

  for (let col = 0; col < n; col++) {
    // Partial pivoting: find row with largest absolute value in current column
    let pivotRow = col;
    let maxVal = Math.abs(aug[col][col]);
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(aug[r][col]) > maxVal) {
        maxVal = Math.abs(aug[r][col]);
        pivotRow = r;
      }
    }

    if (maxVal < 1e-12) {
      throw new Error('Linear system matrix is singular and cannot be inverted.');
    }

    if (pivotRow !== col) {
      const temp = aug[col];
      aug[col] = aug[pivotRow];
      aug[pivotRow] = temp;
    }

    // Eliminate rows below pivot
    for (let r = col + 1; r < n; r++) {
      const factor = aug[r][col] / aug[col][col];
      for (let c = col; c <= n; c++) {
        aug[r][c] -= factor * aug[col][c];
      }
    }
  }

  // Back substitution
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let sum = aug[i][n];
    for (let j = i + 1; j < n; j++) {
      sum -= aug[i][j] * x[j];
    }
    x[i] = sum / aug[i][i];
  }

  return x;
}

/**
 * Builds and solves the Active-Set Priority-Weighted Linear System:
 *   Primary constraint: sum_{i in Active} x_i = S_remaining
 *   Closure constraints: p_{anchor} * x_i - p_i * x_{anchor} = 0  (so x_i / d_i = w_i * lambda)
 *   Upper-bound clamping: if any x_i > d_i, clamp x_i = d_i, remove from Active, and re-solve.
 */
function solveAllocationLinearEquations(areas, totalSupplyAvailable) {
  const n = areas.length;
  const demands = areas.map((a) => Math.max(0, Number(a.electricityDemand) || 0));
  const weights = areas.map((a) => 6 - Math.min(5, Math.max(1, Number(a.priorityLevel) || 3)));
  const totalDemand = demands.reduce((acc, d) => acc + d, 0);
  const effectiveSupply = Math.max(0, Number(totalSupplyAvailable) || 0);

  const allocation = new Array(n).fill(0);
  const iterations = [];

  // Case 1: Supply meets or exceeds total demand
  if (effectiveSupply >= totalDemand - 1e-6) {
    for (let i = 0; i < n; i++) {
      allocation[i] = round2(demands[i]);
    }
    const reserveLeft = round2(Math.max(0, effectiveSupply - totalDemand));
    return {
      mode: 'SUFFICIENT_SUPPLY',
      allocation,
      reserveLeft,
      weights,
      iterations: [
        {
          step: 1,
          note: `Total available supply (${round2(effectiveSupply)} MW) >= total demand (${round2(totalDemand)} MW). Every area receives 100% of its demand (x_i = d_i), leaving ${reserveLeft} MW in spinning reserve.`,
          activeVariables: areas.map((a, idx) => `x${idx + 1} (${a.areaCode})`),
          matrixA: demands.map((_, i) =>
            demands.map((__, j) => (i === j ? 1 : 0))
          ),
          vectorB: demands.map(round2),
          rawSolution: demands.map(round2),
          clampedVariables: [],
        },
      ],
      conservationEquation: `${areas.map((_, i) => `x${i + 1}`).join(' + ')} <= ${round2(effectiveSupply)} (Total Allocated = ${round2(totalDemand)} MW)`,
      closureExplanation:
        'Because total supply covers total demand, the diagonal demand-satisfaction system I * x = D uniquely determines x_i = d_i with non-negative reserve.',
    };
  }

  // Case 2: Supply Deficit — solve constrained linear equations with Active-Set method
  const activeIndices = [];
  for (let i = 0; i < n; i++) {
    if (demands[i] > 0) {
      activeIndices.push(i);
    } else {
      allocation[i] = 0;
    }
  }

  let remainingSupply = effectiveSupply;
  let stepCount = 0;

  while (activeIndices.length > 0) {
    stepCount += 1;
    const k = activeIndices.length;

    if (k === 1) {
      const idx = activeIndices[0];
      const val = Math.min(demands[idx], Math.max(0, remainingSupply));
      allocation[idx] = val;
      iterations.push({
        step: stepCount,
        note: `Single active variable x${idx + 1} receives remaining supply ${round2(remainingSupply)} MW (capped at demand ${round2(demands[idx])} MW).`,
        activeVariables: [`x${idx + 1} (${areas[idx].areaCode})`],
        matrixA: [[1]],
        vectorB: [round2(remainingSupply)],
        rawSolution: [round2(remainingSupply)],
        clampedVariables: val < remainingSupply ? [`x${idx + 1} = ${round2(val)}`] : [],
      });
      break;
    }

    // Build k x k linear system A * x_active = b
    // Row 0: sum_{j=0..k-1} x_{active[j]} = remainingSupply
    // Rows 1..k-1: p_0 * x_r - p_r * x_0 = 0, where p_r = weights[idx] * demands[idx]
    const p = activeIndices.map((idx) => weights[idx] * demands[idx]);
    const matrixA = Array.from({ length: k }, () => new Array(k).fill(0));
    const vectorB = new Array(k).fill(0);

    // Row 0: Conservation equation
    for (let j = 0; j < k; j++) {
      matrixA[0][j] = 1;
    }
    vectorB[0] = remainingSupply;

    // Rows 1..k-1: Priority-proportionality linear equations
    for (let r = 1; r < k; r++) {
      matrixA[r][0] = -round2(p[r]);
      matrixA[r][r] = round2(p[0]);
      // Use exact unrounded coefficients for solver accuracy, store readable rounded matrix
    }

    const exactMatrixA = Array.from({ length: k }, () => new Array(k).fill(0));
    for (let j = 0; j < k; j++) exactMatrixA[0][j] = 1;
    for (let r = 1; r < k; r++) {
      exactMatrixA[r][0] = -p[r];
      exactMatrixA[r][r] = p[0];
    }

    const rawSol = solveLinearSystem(exactMatrixA, vectorB);

    // Check if any active area exceeds its demand cap d_i
    const exceeded = [];
    for (let j = 0; j < k; j++) {
      const idx = activeIndices[j];
      if (rawSol[j] > demands[idx] + 1e-6) {
        exceeded.push({ pos: j, idx, demand: demands[idx], raw: rawSol[j] });
      }
    }

    if (exceeded.length === 0) {
      for (let j = 0; j < k; j++) {
        allocation[activeIndices[j]] = Math.max(0, rawSol[j]);
      }
      iterations.push({
        step: stepCount,
        note: `Solved ${k}x${k} linear system via Gaussian elimination. All variables satisfy 0 <= x_i <= d_i; active-set solver converged.`,
        activeVariables: activeIndices.map((idx) => `x${idx + 1} (${areas[idx].areaCode})`),
        matrixA: exactMatrixA.map((row) => row.map(round2)),
        vectorB: vectorB.map(round2),
        rawSolution: rawSol.map(round2),
        clampedVariables: [],
      });
      break;
    }

    // Clamp areas that exceeded demand cap d_i, remove from active set, and continue
    const clampedLabels = [];
    const exceededIdxSet = new Set(exceeded.map((e) => e.idx));
    for (const item of exceeded) {
      allocation[item.idx] = demands[item.idx];
      remainingSupply -= demands[item.idx];
      clampedLabels.push(
        `x${item.idx + 1} (${areas[item.idx].areaCode}) clamped to demand ${round2(demands[item.idx])} MW (unconstrained was ${round2(item.raw)} MW)`
      );
    }

    iterations.push({
      step: stepCount,
      note: `${exceeded.length} area(s) exceeded their demand cap in unconstrained linear solution; locked at 100% demand and re-solving remaining ${round2(remainingSupply)} MW.`,
      activeVariables: activeIndices.map((idx) => `x${idx + 1} (${areas[idx].areaCode})`),
      matrixA: exactMatrixA.map((row) => row.map(round2)),
      vectorB: vectorB.map(round2),
      rawSolution: rawSol.map(round2),
      clampedVariables: clampedLabels,
    });

    for (let j = activeIndices.length - 1; j >= 0; j--) {
      if (exceededIdxSet.has(activeIndices[j])) {
        activeIndices.splice(j, 1);
      }
    }
  }

  // Round final allocations to 2 decimal places while preserving exact total supply conservation
  const rounded = allocation.map((v) => round2(Math.max(0, v)));
  const targetSum = round2(Math.min(effectiveSupply, totalDemand));
  const currentSum = round2(rounded.reduce((a, b) => a + b, 0));
  const diff = round2(targetSum - currentSum);

  if (Math.abs(diff) > 0 && n > 0) {
    // Adjust largest uncapped or highest-priority feasible area by rounding residual (at most ~0.05 MW)
    for (let i = 0; i < n; i++) {
      const candidate = round2(rounded[i] + diff);
      if (candidate >= 0 && candidate <= demands[i] + 0.01) {
        rounded[i] = Math.min(round2(demands[i]), candidate);
        break;
      }
    }
  }

  const conservationEquation = `${areas.map((_, i) => `x${i + 1}`).join(' + ')} = ${round2(effectiveSupply)}`;
  const closureExplanation =
    `A single supply equation (${conservationEquation}) in ${n} unknowns is underdetermined with ${Math.max(0, n - 1)} degrees of freedom. ` +
    `To obtain a unique, blackout-preventing solution, we add ${Math.max(0, n - 1)} priority-proportionality linear equations ` +
    `p_1 * x_i - p_i * x_1 = 0 where p_i = w_i * d_i (w_i = 6 - priorityLevel, so fulfillment x_i / d_i is proportional to priority weight w_i), ` +
    `enforcing 0 <= x_i <= d_i via iterative active-set clamping.`;

  return {
    mode: 'DEFICIT_OPTIMIZATION',
    allocation: rounded,
    reserveLeft: 0,
    weights,
    iterations,
    conservationEquation,
    closureExplanation,
  };
}

/**
 * Builds the Source-to-Area Distribution Matrix M (n x 3) via Sinkhorn-Knopp scaling
 * so that:
 *   Row sums M * 1_3 = x^* (exact area allocation vector)
 *   Column sums 1_n^T * M = C_used <= C_capacity (respects source capacities)
 */
function buildDistributionMatrix(areas, allocationVector, totalSupplyAvailable) {
  const n = areas.length;
  const totalAllocated = round2(allocationVector.reduce((a, b) => a + b, 0));

  // Source capacities based on total available grid supply (35% Solar/Hydro, 45% Thermal, 20% Reserve)
  const capSolar = round2(totalSupplyAvailable * 0.35);
  const capThermal = round2(totalSupplyAvailable * 0.45);
  const capReserve = round2(Math.max(0, totalSupplyAvailable - capSolar - capThermal));
  const sourceCapacities = [capSolar, capThermal, capReserve];

  // Dispatched capacity per source equals totalAllocated proportionally to capacities
  let sourceDispatch = [0, 0, 0];
  if (totalSupplyAvailable > 0 && totalAllocated > 0) {
    const ratio = Math.min(1, totalAllocated / totalSupplyAvailable);
    const d0 = round2(capSolar * ratio);
    const d1 = round2(capThermal * ratio);
    const d2 = round2(Math.max(0, totalAllocated - d0 - d1));
    sourceDispatch = [d0, d1, d2];
  }

  if (n === 0 || totalAllocated === 0) {
    return {
      sourceLabels: SOURCE_LABELS,
      sourceCapacities,
      sourceDispatch,
      matrix: areas.map(() => [0, 0, 0]),
      rowSums: areas.map(() => 0),
      colSums: [0, 0, 0],
      interpretation:
        'Each entry M[i][j] represents MW delivered from Power Source j to Area i. Row sums equal area allocations; column sums equal power drawn from each source.',
    };
  }

  // Initialize positive affinity matrix
  let M = areas.map((area, i) => {
    const sw = area.sourceWeights || {};
    const w0 = Math.max(0.05, Number(sw.solarHydro) || 0.35);
    const w1 = Math.max(0.05, Number(sw.thermalBase) || 0.45);
    const w2 = Math.max(0.05, Number(sw.gridReserve) || 0.2);
    const sumW = w0 + w1 + w2;
    return [
      (allocationVector[i] * w0) / sumW,
      (allocationVector[i] * w1) / sumW,
      (allocationVector[i] * w2) / sumW,
    ];
  });

  // Iterative Proportional Fitting (Sinkhorn-Knopp) to satisfy both row sums and column sums
  for (let iter = 0; iter < 30; iter++) {
    // Row scaling -> target allocationVector[i]
    for (let i = 0; i < n; i++) {
      const rSum = M[i][0] + M[i][1] + M[i][2];
      if (rSum > 1e-9) {
        const factor = allocationVector[i] / rSum;
        M[i][0] *= factor;
        M[i][1] *= factor;
        M[i][2] *= factor;
      }
    }
    // Column scaling -> target sourceDispatch[j]
    for (let j = 0; j < 3; j++) {
      let cSum = 0;
      for (let i = 0; i < n; i++) cSum += M[i][j];
      if (cSum > 1e-9) {
        const factor = sourceDispatch[j] / cSum;
        for (let i = 0; i < n; i++) M[i][j] *= factor;
      }
    }
  }

  // Final row adjustment and clean rounding
  const roundedM = M.map((row, i) => {
    const r0 = round2(row[0]);
    const r1 = round2(row[1]);
    const r2 = round2(Math.max(0, allocationVector[i] - r0 - r1));
    return [r0, r1, r2];
  });

  const rowSums = roundedM.map((row) => round2(row[0] + row[1] + row[2]));
  const colSums = [0, 1, 2].map((j) =>
    round2(roundedM.reduce((acc, row) => acc + row[j], 0))
  );

  return {
    sourceLabels: SOURCE_LABELS,
    sourceCapacities,
    sourceDispatch: colSums,
    matrix: roundedM,
    rowSums,
    colSums,
    interpretation:
      'Entry M[i][j] denotes MW supplied from Power Source j (column) to Distribution Area i (row). Row sum (M * 1)_i equals total MW allocated to Area i; column sum (1^T * M)_j equals total MW drawn from Source j without exceeding its generation capacity.',
  };
}

/**
 * Main entry point: runs complete Linear Algebra optimization and risk comparison.
 */
function runDistributionOptimization(areas, options = {}) {
  if (!Array.isArray(areas) || areas.length === 0) {
    throw new Error('At least one distribution area is required to run optimization.');
  }

  const demandVector = areas.map((a) => round2(Math.max(0, Number(a.electricityDemand) || 0)));
  const supplyVectorBefore = areas.map((a) =>
    round2(Math.max(0, Number(a.availableElectricity) || 0))
  );

  const defaultTotalSupply = round2(supplyVectorBefore.reduce((acc, s) => acc + s, 0));
  const totalSupplyAvailable =
    options.totalSupplyOverride !== undefined && options.totalSupplyOverride !== null
      ? round2(Math.max(0, Number(options.totalSupplyOverride)))
      : defaultTotalSupply;

  const totalDemand = round2(demandVector.reduce((acc, d) => acc + d, 0));

  // A. Vectors: Shortage = D - S
  const signedShortageVector = demandVector.map((d, i) => round2(d - supplyVectorBefore[i]));
  const unmetShortageBeforeVector = signedShortageVector.map((g) => round2(Math.max(0, g)));
  const totalShortageBefore = round2(
    unmetShortageBeforeVector.reduce((acc, g) => acc + g, 0)
  );

  // C. Linear Equations Solver
  const eqResult = solveAllocationLinearEquations(areas, totalSupplyAvailable);
  const allocationVector = eqResult.allocation;

  const postShortageVector = demandVector.map((d, i) =>
    round2(Math.max(0, d - allocationVector[i]))
  );
  const totalAllocated = round2(allocationVector.reduce((acc, x) => acc + x, 0));
  const totalShortageAfter = round2(postShortageVector.reduce((acc, g) => acc + g, 0));

  // B. Matrices: Source-to-Area Distribution Matrix M
  const matrixResult = buildDistributionMatrix(areas, allocationVector, totalSupplyAvailable);

  // Risk assessments Before and After optimization
  const beforeRisks = areas.map((area, i) =>
    evaluateAreaRisk({
      demand: demandVector[i],
      supply: supplyVectorBefore[i],
      areaName: area.name,
      priorityLevel: area.priorityLevel,
    })
  );

  const afterRisks = areas.map((area, i) =>
    evaluateAreaRisk({
      demand: demandVector[i],
      supply: allocationVector[i],
      areaName: area.name,
      priorityLevel: area.priorityLevel,
    })
  );

  const gridStatusBefore = evaluateOverallGridStatus(beforeRisks);
  const gridStatusAfter = evaluateOverallGridStatus(afterRisks);

  // Allocation efficiency: % of achievable demand satisfied + utilization of available supply
  const maxAchievableAllocation = Math.min(totalDemand, totalSupplyAvailable);
  const allocationEfficiency =
    maxAchievableAllocation > 0
      ? round2(Math.min(100, (totalAllocated / maxAchievableAllocation) * 100))
      : 100;

  const demandFulfillmentRate =
    totalDemand > 0 ? round2((totalAllocated / totalDemand) * 100) : 100;

  // Per-area detailed results & human-readable explanations
  const areaResults = areas.map((area, i) => {
    const d = demandVector[i];
    const prev = supplyVectorBefore[i];
    const rec = allocationVector[i];
    const shortBefore = unmetShortageBeforeVector[i];
    const shortAfter = postShortageVector[i];
    const fulfillmentPercent = d > 0 ? round2((rec / d) * 100) : 100;
    const delta = round2(rec - prev);
    const weight = eqResult.weights[i];

    let explanation = '';
    if (eqResult.mode === 'SUFFICIENT_SUPPLY') {
      explanation = `Grid supply meets total demand; ${area.name} (Priority ${area.priorityLevel}) receives 100% of its ${d} MW demand.`;
    } else if (shortAfter === 0) {
      explanation = `Priority ${area.priorityLevel} (weight ${weight}) qualified ${area.name} for full demand protection (${rec} MW, 100% fulfilled), eliminating its prior ${shortBefore} MW shortage.`;
    } else {
      explanation = `Under ${round2(totalSupplyAvailable)} MW grid constraint, Priority ${area.priorityLevel} (weight ${weight}) solved to ${rec} MW (${fulfillmentPercent}% of ${d} MW demand), ${
        delta >= 0 ? `gaining +${delta} MW` : `rebalancing ${delta} MW to protect higher-priority zones`
      }.`;
    }

    return {
      areaId: area._id,
      areaCode: area.areaCode,
      areaName: area.name,
      priorityLevel: area.priorityLevel,
      priorityWeight: weight,
      demand: d,
      previousAllocation: prev,
      recommendedAllocation: rec,
      deltaAllocation: delta,
      shortageBefore: shortBefore,
      shortageAfter: shortAfter,
      fulfillmentPercent,
      riskBefore: beforeRisks[i].riskLevel,
      riskAfter: afterRisks[i].riskLevel,
      statusAfter: afterRisks[i].areaStatus,
      sourceBreakdown: {
        solarHydro: matrixResult.matrix[i][0],
        thermalBase: matrixResult.matrix[i][1],
        gridReserve: matrixResult.matrix[i][2],
      },
      explanation,
    };
  });

  return {
    summary: {
      totalSupplyAvailable,
      totalDemand,
      totalAllocated,
      reserveRemaining: eqResult.reserveLeft,
      totalShortageBefore,
      totalShortageAfter,
      shortageReductionMW: round2(totalShortageBefore - totalShortageAfter),
      allocationEfficiency,
      demandFulfillmentRate,
      gridStatusBefore,
      gridStatusAfter,
    },
    vectors: {
      areaCodes: areas.map((a) => a.areaCode),
      areaNames: areas.map((a) => a.name),
      demandVector,
      supplyVectorBefore,
      signedShortageVector,
      unmetShortageBeforeVector,
      allocationVector,
      postShortageVector,
      stepByStep: [
        `1. Demand Vector D = [${demandVector.join(', ')}] MW (||D||_1 = ${totalDemand} MW)`,
        `2. Current Supply Vector S = [${supplyVectorBefore.join(', ')}] MW (||S||_1 = ${defaultTotalSupply} MW)`,
        `3. Signed Shortage Vector (D - S) = [${signedShortageVector.join(', ')}] MW`,
        `4. Unmet Deficit Vector max(0, D - S) = [${unmetShortageBeforeVector.join(', ')}] MW (Total Shortage = ${totalShortageBefore} MW)`,
        `5. Optimized Allocation Vector X* = [${allocationVector.join(', ')}] MW (||X*||_1 = ${totalAllocated} MW)`,
        `6. Post-Optimization Shortage (D - X*) = [${postShortageVector.join(', ')}] MW (Remaining Shortage = ${totalShortageAfter} MW)`,
      ],
    },
    matrices: matrixResult,
    linearEquations: {
      mode: eqResult.mode,
      variables: areas.map((a, i) => ({
        symbol: `x${i + 1}`,
        areaCode: a.areaCode,
        areaName: a.name,
        demandLimit: demandVector[i],
        priorityLevel: a.priorityLevel,
        priorityWeight: eqResult.weights[i],
        solvedValue: allocationVector[i],
      })),
      conservationEquation: eqResult.conservationEquation,
      closureExplanation: eqResult.closureExplanation,
      iterations: eqResult.iterations,
      verification: {
        sumAllocated: totalAllocated,
        supplyLimit: totalSupplyAvailable,
        conservationResidual: round2(
          Math.abs(totalAllocated - Math.min(totalSupplyAvailable, totalDemand))
        ),
        allNonNegative: allocationVector.every((v) => v >= 0),
        allWithinDemand: allocationVector.every((v, i) => v <= demandVector[i] + 0.01),
      },
    },
    areaResults,
  };
}

module.exports = {
  solveLinearSystem,
  solveAllocationLinearEquations,
  buildDistributionMatrix,
  runDistributionOptimization,
};
