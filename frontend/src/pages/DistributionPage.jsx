import { useCallback, useEffect, useState } from 'react';
import {
  Cpu,
  RotateCcw,
  Play,
  CheckCircle2,
  ArrowRight,
  Sigma,
  Grid,
  Calculator,
  History,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { distributionApi } from '../services/gridApi';
import RiskBadge from '../components/RiskBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorBanner from '../components/ErrorBanner';
import { formatDateTime, formatMW } from '../utils/formatters';

export default function DistributionPage() {
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [calculating, setCalculating] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState('');

  const [supplyOverride, setSupplyOverride] = useState('');
  const [applyToGrid, setApplyToGrid] = useState(true);
  const [activeMathTab, setActiveMathTab] = useState('vectors');

  const loadHistoryAndLatest = useCallback(async () => {
    try {
      setError('');
      const [histRes, latestRes] = await Promise.all([
        distributionApi.history({ limit: 10 }),
        distributionApi.latest(),
      ]);
      setHistory(histRes.data || []);

      if (latestRes.data) {
        const latest = latestRes.data;
        // Reconstruct view format from persisted DistributionHistory
        setResult({
          summary: {
            totalSupplyAvailable: latest.totalSupplyAvailable,
            totalDemand: latest.totalDemand,
            totalAllocated: latest.totalAllocated,
            reserveRemaining: Math.max(
              0,
              Number((latest.totalSupplyAvailable - latest.totalAllocated).toFixed(2))
            ),
            totalShortageBefore: latest.totalShortageBefore,
            totalShortageAfter: latest.totalShortageAfter,
            shortageReductionMW: Number(
              (latest.totalShortageBefore - latest.totalShortageAfter).toFixed(2)
            ),
            allocationEfficiency: latest.allocationEfficiency,
            gridStatusBefore: latest.gridStatusBefore,
            gridStatusAfter: latest.gridStatusAfter,
          },
          vectors: latest.linearAlgebraSnapshot?.vectors,
          matrices: latest.linearAlgebraSnapshot?.matrices,
          linearEquations: latest.linearAlgebraSnapshot?.linearEquations,
          areaResults: (latest.allocations || []).map((a) => ({
            areaId: a.area?._id || a.area,
            areaCode: a.area?.areaCode || 'ZONE',
            areaName: a.area?.name || 'Area',
            priorityLevel: a.priorityLevel,
            demand: a.demand,
            previousAllocation: a.previousAllocation,
            recommendedAllocation: a.recommendedAllocation,
            shortageBefore: a.shortageBefore,
            shortageAfter: a.shortageAfter,
            fulfillmentPercent: a.fulfillmentPercent,
            riskBefore: a.riskBefore,
            riskAfter: a.riskAfter,
            sourceBreakdown: a.sourceBreakdown,
            explanation: a.explanation,
          })),
        });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistoryAndLatest();
  }, [loadHistoryAndLatest]);

  const handleRunOptimization = async (e) => {
    e?.preventDefault();
    setCalculating(true);
    setError('');
    try {
      const payload = {
        applyToGrid,
        ...(supplyOverride !== '' ? { totalSupplyOverride: Number(supplyOverride) } : {}),
      };
      const res = await distributionApi.calculate(payload);
      setResult(res.data);
      const histRes = await distributionApi.history({ limit: 10 });
      setHistory(histRes.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setCalculating(false);
    }
  };

  const handleResetDemo = async () => {
    setResetting(true);
    setError('');
    try {
      await distributionApi.resetDemo();
      setSupplyOverride('');
      // Immediately run preview calculation without applying, or let user see the shortage first?
      // Clear result or run non-applied preview? Better: inform user and run a non-applied calculation OR reload!
      const preview = await distributionApi.calculate({ applyToGrid: false });
      setResult(preview.data);
      const histRes = await distributionApi.history({ limit: 10 });
      setHistory(histRes.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setResetting(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading Linear Algebra distribution engine..." />;

  const chartData =
    result?.areaResults?.map((a) => ({
      name: a.areaCode,
      Demand: a.demand,
      'Before (Existing)': a.previousAllocation,
      'After (Optimized)': a.recommendedAllocation,
    })) || [];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Intelligent Electricity Distribution Engine
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Priority-aware optimization powered by Linear Algebra: Vectors, Matrices &amp;
            Active-Set Linear Equations
          </p>
        </div>

        <button
          onClick={handleResetDemo}
          disabled={resetting}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-60"
        >
          <RotateCcw className={`h-3.5 w-3.5 ${resetting ? 'animate-spin' : ''}`} />
          {resetting ? 'Resetting...' : 'Reset Demo Shortage Scenario'}
        </button>
      </div>

      <ErrorBanner message={error} />

      {/* Optimization Controls Panel */}
      <form
        onSubmit={handleRunOptimization}
        className="rounded-2xl border border-sky-500/30 bg-gradient-to-r from-sky-500/10 via-white to-emerald-500/10 dark:from-sky-950/50 dark:via-slate-900 dark:to-emerald-950/40 p-5"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
              Total Available Supply Override (MW — Optional)
            </label>
            <input
              type="number"
              min="0"
              step="1"
              value={supplyOverride}
              onChange={(e) => setSupplyOverride(e.target.value)}
              placeholder="Leave blank to use sum of current area supplies"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="md:col-span-4 flex items-center gap-2.5 pb-2.5">
            <input
              id="applyToGrid"
              type="checkbox"
              checked={applyToGrid}
              onChange={(e) => setApplyToGrid(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
            />
            <label
              htmlFor="applyToGrid"
              className="text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              Apply optimized allocations to live grid &amp; update alerts
            </label>
          </div>

          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={calculating}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-500 shadow-lg shadow-sky-600/20 disabled:opacity-60 transition-colors"
            >
              <Play className="h-4 w-4" />
              {calculating ? 'Solving System...' : 'Run Optimization'}
            </button>
          </div>
        </div>
      </form>

      {!result ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center">
          <Cpu className="h-10 w-10 text-sky-500 mx-auto" />
          <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
            Ready to Run Linear Algebra Distribution
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Click &ldquo;Run Optimization&rdquo; above to compute the shortage vector, construct
            the Source-to-Area distribution matrix, and solve the constrained linear equations.
          </p>
        </div>
      ) : (
        <>
          {/* Before vs After Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Available Supply</p>
              <p className="mt-1 text-xl font-bold text-emerald-500">
                {formatMW(result.summary.totalSupplyAvailable)}
              </p>
              <p className="text-[11px] text-slate-500">
                Demand: {formatMW(result.summary.totalDemand)}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Shortage Before</p>
              <p className="mt-1 text-xl font-bold text-rose-500">
                {formatMW(result.summary.totalShortageBefore)}
              </p>
              <p className="text-[11px] text-slate-500">Unoptimized deficit</p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Shortage After</p>
              <p className="mt-1 text-xl font-bold text-sky-500">
                {formatMW(result.summary.totalShortageAfter)}
              </p>
              <p className="text-[11px] text-emerald-500">
                Reduced by {formatMW(result.summary.shortageReductionMW)}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Allocation Efficiency</p>
              <p className="mt-1 text-xl font-bold text-indigo-500">
                {result.summary.allocationEfficiency}%
              </p>
              <p className="text-[11px] text-slate-500">
                Allocated: {formatMW(result.summary.totalAllocated)}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Grid Risk Transition</p>
              <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                <RiskBadge level={result.summary.gridStatusBefore} />
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                <RiskBadge level={result.summary.gridStatusAfter} />
              </div>
            </div>
          </div>

          {/* Comparison Chart */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Existing vs Recommended Priority-Aware Allocation
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              High-priority zones (P1/P2) receive protected allocations without exceeding demand
            </p>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} unit=" MW" />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="Demand" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Before (Existing)" fill="#64748B" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="After (Optimized)" fill="#0EA5E9" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Linear Algebra Mathematical Engine Interactive Explorer */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 overflow-hidden">
            <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Linear Algebra Calculation Engine Breakdown
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Live mathematical trace computed from current grid inputs
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'vectors', label: 'A. Vectors (D - S)', icon: Sigma },
                  { id: 'matrices', label: 'B. Distribution Matrix', icon: Grid },
                  { id: 'equations', label: 'C. Linear Equations', icon: Calculator },
                ].map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    onClick={() => setActiveMathTab(id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                      activeMathTab === id
                        ? 'bg-sky-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-5">
              {/* TAB A: VECTORS */}
              {activeMathTab === 'vectors' && result.vectors && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-mono text-xs">
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4">
                      <p className="font-semibold text-amber-500 mb-2">
                        Demand Vector D &isin; &Ropf;^{result.vectors.demandVector.length}
                      </p>
                      <p className="text-slate-700 dark:text-slate-300 break-words">
                        D = [{result.vectors.demandVector.join(', ')}] MW
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4">
                      <p className="font-semibold text-emerald-500 mb-2">
                        Supply Vector S &isin; &Ropf;^{result.vectors.supplyVectorBefore.length}
                      </p>
                      <p className="text-slate-700 dark:text-slate-300 break-words">
                        S = [{result.vectors.supplyVectorBefore.join(', ')}] MW
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4">
                      <p className="font-semibold text-rose-500 mb-2">
                        Shortage Vector (D - S)
                      </p>
                      <p className="text-slate-700 dark:text-slate-300 break-words">
                        D - S = [{result.vectors.signedShortageVector.join(', ')}] MW
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        (Positive = deficit; negative = surplus capacity)
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4">
                      <p className="font-semibold text-sky-500 mb-2">
                        Optimized Allocation Vector X*
                      </p>
                      <p className="text-slate-700 dark:text-slate-300 break-words">
                        X* = [{result.vectors.allocationVector.join(', ')}] MW
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                      Step-by-Step Vector Operations
                    </h4>
                    <ol className="space-y-1.5 font-mono text-xs text-slate-700 dark:text-slate-300">
                      {result.vectors.stepByStep.map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                    </ol>
                  </div>
                </div>
              )}

              {/* TAB B: MATRICES */}
              {activeMathTab === 'matrices' && result.matrices && (
                <div className="space-y-4">
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {result.matrices.interpretation}
                  </p>
                  <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                    <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 text-xs font-mono">
                      <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400">
                        <tr>
                          <th className="px-4 py-3 text-left">Area Row (i)</th>
                          {result.matrices.sourceLabels.map((src, j) => (
                            <th key={src} className="px-4 py-3 text-right">
                              {src} (Cap: {result.matrices.sourceCapacities[j]} MW)
                            </th>
                          ))}
                          <th className="px-4 py-3 text-right text-sky-500">
                            Row Sum (X*_i)
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                        {result.matrices.matrix.map((row, i) => (
                          <tr key={i}>
                            <td className="px-4 py-2.5 font-semibold text-slate-900 dark:text-white">
                              {result.vectors?.areaCodes?.[i] || `Area ${i + 1}`}
                            </td>
                            {row.map((val, j) => (
                              <td
                                key={j}
                                className="px-4 py-2.5 text-right text-slate-700 dark:text-slate-300"
                              >
                                {val.toFixed(2)} MW
                              </td>
                            ))}
                            <td className="px-4 py-2.5 text-right font-bold text-sky-500">
                              {result.matrices.rowSums[i].toFixed(2)} MW
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-slate-50 dark:bg-slate-800/80 font-bold">
                        <tr>
                          <td className="px-4 py-3 text-emerald-500">Column Sum (Source Load)</td>
                          {result.matrices.colSums.map((cSum, j) => (
                            <td key={j} className="px-4 py-3 text-right text-emerald-500">
                              {cSum.toFixed(2)} MW
                            </td>
                          ))}
                          <td className="px-4 py-3 text-right text-sky-500">
                            {result.summary.totalAllocated} MW
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB C: LINEAR EQUATIONS */}
              {activeMathTab === 'equations' && result.linearEquations && (
                <div className="space-y-4">
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-sky-500">
                      Supply Conservation Equation
                    </p>
                    <p className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                      {result.linearEquations.conservationEquation}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {result.linearEquations.closureExplanation}
                    </p>
                  </div>

                  {/* Active-Set Gaussian Elimination Iterations */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Active-Set Gaussian Elimination Trace ({result.linearEquations.iterations.length}{' '}
                      Step(s))
                    </h4>
                    {result.linearEquations.iterations.map((iter) => (
                      <div
                        key={iter.step}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-sky-500">
                            Iteration {iter.step} — {iter.activeVariables.length}x
                            {iter.activeVariables.length} Linear System
                          </span>
                          <span className="font-mono text-[11px] text-slate-500">
                            {iter.activeVariables.join(', ')}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300">{iter.note}</p>
                        <div className="font-mono text-[11px] bg-slate-50 dark:bg-slate-950/70 rounded-lg p-3 overflow-x-auto">
                          <div>
                            <strong>RHS b:</strong> [{iter.vectorB.join(', ')}]
                          </div>
                          <div className="mt-1">
                            <strong>Solved x_active:</strong> [{iter.rawSolution.join(', ')}]
                          </div>
                          {iter.clampedVariables?.length > 0 && (
                            <div className="mt-1 text-amber-500">
                              <strong>Demand-Cap Clamped:</strong>{' '}
                              {iter.clampedVariables.join(' | ')}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Mathematical Verification Badges */}
                  <div className="flex flex-wrap gap-3 text-xs">
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/15 px-3 py-1.5 font-medium text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Non-negativity (x_i &ge; 0):{' '}
                      {result.linearEquations.verification.allNonNegative ? 'Verified' : 'Failed'}
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/15 px-3 py-1.5 font-medium text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Demand Upper Bounds (x_i &le; d_i):{' '}
                      {result.linearEquations.verification.allWithinDemand ? 'Verified' : 'Failed'}
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500/15 px-3 py-1.5 font-medium text-sky-600 dark:text-sky-400">
                      Conservation Residual:{' '}
                      {result.linearEquations.verification.conservationResidual} MW
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Detailed Allocation Reasoning Table */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 overflow-hidden">
            <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-4">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Area-by-Area Allocation Results &amp; Reasoning
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-left font-semibold uppercase text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Area / Priority</th>
                    <th className="px-4 py-3">Demand</th>
                    <th className="px-4 py-3">Before</th>
                    <th className="px-4 py-3">Recommended</th>
                    <th className="px-4 py-3">Shortage (&Delta;)</th>
                    <th className="px-4 py-3">Risk Shift</th>
                    <th className="px-4 py-3">Allocation Rationale</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {result.areaResults.map((row) => (
                    <tr key={row.areaCode} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                      <td className="px-4 py-3">
                        <div className="font-mono font-semibold text-sky-500">
                          {row.areaCode} (P{row.priorityLevel})
                        </div>
                        <div className="text-slate-800 dark:text-slate-200 font-medium">
                          {row.areaName}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-medium">{formatMW(row.demand)}</td>
                      <td className="px-4 py-3 text-slate-500">
                        {formatMW(row.previousAllocation)}
                      </td>
                      <td className="px-4 py-3 font-bold text-sky-500">
                        {formatMW(row.recommendedAllocation)} ({row.fulfillmentPercent}%)
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-rose-500">{formatMW(row.shortageBefore)}</span>
                        {' → '}
                        <span
                          className={
                            row.shortageAfter === 0 ? 'text-emerald-500 font-semibold' : 'text-amber-500'
                          }
                        >
                          {formatMW(row.shortageAfter)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1 flex-wrap">
                          <RiskBadge level={row.riskBefore} />
                          <ArrowRight className="h-3 w-3 text-slate-400" />
                          <RiskBadge level={row.riskAfter} />
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300 max-w-xs">
                        {row.explanation}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* MongoDB Distribution History */}
          {history.length > 0 && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 overflow-hidden">
              <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-4 flex items-center gap-2">
                <History className="h-4 w-4 text-sky-500" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Saved Optimization History (MongoDB)
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-left font-semibold uppercase text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Run Timestamp</th>
                      <th className="px-4 py-3">Operator</th>
                      <th className="px-4 py-3">Supply / Demand</th>
                      <th className="px-4 py-3">Shortage Before → After</th>
                      <th className="px-4 py-3">Efficiency</th>
                      <th className="px-4 py-3">Grid Status Shift</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {history.map((h) => (
                      <tr key={h._id}>
                        <td className="px-4 py-2.5 text-slate-500">
                          {formatDateTime(h.createdAt)}
                        </td>
                        <td className="px-4 py-2.5 font-medium">
                          {h.triggeredBy?.name || 'System'}
                        </td>
                        <td className="px-4 py-2.5">
                          {formatMW(h.totalSupplyAvailable)} / {formatMW(h.totalDemand)}
                        </td>
                        <td className="px-4 py-2.5">
                          {formatMW(h.totalShortageBefore)} → {formatMW(h.totalShortageAfter)}
                        </td>
                        <td className="px-4 py-2.5 font-semibold text-indigo-500">
                          {h.allocationEfficiency}%
                        </td>
                        <td className="px-4 py-2.5">
                          {h.gridStatusBefore} → {h.gridStatusAfter}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
