/**
 * Rule-Based Blackout Risk Detection Engine
 *
 * NOTE: This engine performs a simulated risk assessment based on
 * demand, supply, demand-to-supply ratio, and shortage percentage.
 * It does not interface with physical SCADA/PMU grid hardware.
 */

const RISK_THRESHOLDS = {
  LOW_MAX: 10,     // 0% < shortage% <= 10%
  MEDIUM_MAX: 20,  // 10% < shortage% <= 20%
  HIGH_MAX: 35,    // 20% < shortage% <= 35%
};

function round2(val) {
  return Math.round((Number(val) + Number.EPSILON) * 100) / 100;
}

/**
 * Evaluates blackout risk for a single area given demand and supply (MW).
 */
function evaluateAreaRisk({ demand, supply, areaName = 'Area', priorityLevel = 3 }) {
  const safeDemand = Math.max(0, Number(demand) || 0);
  const safeSupply = Math.max(0, Number(supply) || 0);

  const shortage = round2(Math.max(0, safeDemand - safeSupply));
  const surplus = round2(Math.max(0, safeSupply - safeDemand));
  const consumption = round2(Math.min(safeDemand, safeSupply));

  const shortagePercent =
    safeDemand > 0 ? round2((shortage / safeDemand) * 100) : 0;

  const demandToSupplyRatio =
    safeSupply > 0
      ? round2(safeDemand / safeSupply)
      : safeDemand > 0
        ? 99.99
        : 0;

  const isOverloaded = safeDemand > safeSupply;

  let riskLevel = 'Normal';
  let areaStatus = 'Optimal';

  if (safeDemand > 0 && safeSupply === 0) {
    riskLevel = 'Critical';
    areaStatus = 'Critical';
  } else if (shortagePercent <= 0) {
    riskLevel = 'Normal';
    areaStatus = 'Optimal';
  } else if (shortagePercent <= RISK_THRESHOLDS.LOW_MAX) {
    riskLevel = 'Low Risk';
    areaStatus = 'Shortage';
  } else if (shortagePercent <= RISK_THRESHOLDS.MEDIUM_MAX) {
    riskLevel = 'Medium Risk';
    areaStatus = 'Shortage';
  } else if (shortagePercent <= RISK_THRESHOLDS.HIGH_MAX) {
    riskLevel = 'High Risk';
    areaStatus = 'Overload Risk';
  } else {
    riskLevel = 'Critical';
    areaStatus = 'Critical';
  }

  let reason = `${areaName} supply (${safeSupply} MW) meets current demand (${safeDemand} MW).`;
  let recommendedAdjustment = 'No immediate redistribution required.';

  if (isOverloaded) {
    reason = `Simulated demand (${safeDemand} MW) exceeds available supply (${safeSupply} MW) by ${shortage} MW (${shortagePercent}% deficit, D/S ratio ${demandToSupplyRatio}).`;
    if (riskLevel === 'Critical' || riskLevel === 'High Risk') {
      recommendedAdjustment = `Priority ${priorityLevel} zone at ${riskLevel}. Recommend transferring +${shortage} MW from reserve or lower-priority surplus areas via Linear Algebra optimization.`;
    } else {
      recommendedAdjustment = `Recommend allocating +${shortage} MW during next optimization cycle or shedding deferrable load.`;
    }
  }

  return {
    demand: round2(safeDemand),
    supply: round2(safeSupply),
    consumption,
    shortage,
    surplus,
    shortagePercent,
    demandToSupplyRatio,
    isOverloaded,
    riskLevel,
    areaStatus,
    reason,
    recommendedAdjustment,
    isSimulated: true,
  };
}

/**
 * Computes overall grid status across all areas.
 */
function evaluateOverallGridStatus(areaAssessments = []) {
  if (!areaAssessments.length) return 'Normal';

  const severityOrder = ['Normal', 'Low Risk', 'Medium Risk', 'High Risk', 'Critical'];
  let highestIdx = 0;

  for (const item of areaAssessments) {
    const idx = severityOrder.indexOf(item.riskLevel);
    if (idx > highestIdx) highestIdx = idx;
  }

  return severityOrder[highestIdx];
}

module.exports = {
  RISK_THRESHOLDS,
  evaluateAreaRisk,
  evaluateOverallGridStatus,
  round2,
};
