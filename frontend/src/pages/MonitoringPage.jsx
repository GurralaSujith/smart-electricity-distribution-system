import { useCallback, useEffect, useState } from 'react';
import { Activity, Play, Pause, AlertTriangle, Zap, PlusCircle } from 'lucide-react';
import { areasApi, electricityApi } from '../services/gridApi';
import RiskBadge from '../components/RiskBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorBanner from '../components/ErrorBanner';
import SimulationBanner from '../components/SimulationBanner';
import { formatDateTime, formatMW } from '../utils/formatters';

export default function MonitoringPage() {
  const [areas, setAreas] = useState([]);
  const [readings, setReadings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [scenario, setScenario] = useState('normal');
  const [autoSim, setAutoSim] = useState(false);
  const [ticking, setTicking] = useState(false);

  // Manual simulated reading form
  const [manualAreaId, setManualAreaId] = useState('');
  const [manualDemand, setManualDemand] = useState('');
  const [manualSupply, setManualSupply] = useState('');
  const [submittingManual, setSubmittingManual] = useState(false);

  const loadMonitoringData = useCallback(async () => {
    try {
      setError('');
      const [areasRes, readingsRes] = await Promise.all([
        areasApi.list(),
        electricityApi.getReadings({ limit: 35 }),
      ]);
      const areaList = areasRes.data || [];
      setAreas(areaList);
      setReadings(readingsRes.data || []);
      if (!manualAreaId && areaList.length > 0) {
        setManualAreaId(areaList[0]._id);
        setManualDemand(String(areaList[0].electricityDemand));
        setManualSupply(String(areaList[0].availableElectricity));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [manualAreaId]);

  useEffect(() => {
    loadMonitoringData();
  }, [loadMonitoringData]);

  const triggerSimulatedTick = useCallback(async () => {
    setTicking(true);
    try {
      setError('');
      await electricityApi.recordReading({ simulateTick: true, scenario });
      await loadMonitoringData();
    } catch (err) {
      setError(err.message);
    } finally {
      setTicking(false);
    }
  }, [scenario, loadMonitoringData]);

  useEffect(() => {
    if (!autoSim) return undefined;
    const id = setInterval(() => {
      triggerSimulatedTick();
    }, 8000);
    return () => clearInterval(id);
  }, [autoSim, triggerSimulatedTick]);

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    if (!manualAreaId || manualDemand === '' || manualSupply === '') {
      setError('Select an area and enter valid demand and supply values.');
      return;
    }
    setSubmittingManual(true);
    try {
      setError('');
      await electricityApi.recordReading({
        areaId: manualAreaId,
        demand: Number(manualDemand),
        availableSupply: Number(manualSupply),
      });
      await loadMonitoringData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmittingManual(false);
    }
  };

  const overloadedAreas = areas.filter((a) => a.metrics?.isOverloaded);

  if (loading) return <LoadingSpinner label="Connecting to simulated grid telemetry..." />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Electricity Monitoring Console
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Track simulated demand vs supply, detect shortages, and capture telemetry readings
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={scenario}
            onChange={(e) => setScenario(e.target.value)}
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 focus:border-sky-500 focus:outline-none"
          >
            <option value="normal">Scenario: Normal Load Fluctuation</option>
            <option value="peak_surge">Scenario: Evening Peak Surge (+8-18%)</option>
            <option value="supply_drop">Scenario: Generator Supply Drop (-12-20%)</option>
            <option value="recovery">Scenario: Grid Recovery (+6-14% Supply)</option>
          </select>

          <button
            onClick={triggerSimulatedTick}
            disabled={ticking}
            className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-60 transition-colors"
          >
            <Activity className={`h-3.5 w-3.5 ${ticking ? 'animate-spin' : ''}`} />
            {ticking ? 'Sampling...' : 'Run Simulation Tick'}
          </button>

          <button
            onClick={() => setAutoSim((v) => !v)}
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
              autoSim
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
            }`}
          >
            {autoSim ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {autoSim ? 'Auto-Stream ON (8s)' : 'Auto-Stream OFF'}
          </button>
        </div>
      </div>

      <SimulationBanner text="All monitoring metrics below use controlled simulated telemetry persisted to MongoDB ElectricityReadings rather than physical utility grid sensors." />
      <ErrorBanner message={error} onRetry={loadMonitoringData} />

      {/* Overload Warning Strip */}
      {overloadedAreas.length > 0 && (
        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-500 mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">
                Demand Exceeds Supply in {overloadedAreas.length} Zone(s)
              </p>
              <p className="text-xs text-amber-700 dark:text-amber-200/80">
                Affected zones:{' '}
                {overloadedAreas
                  .map(
                    (a) =>
                      `${a.areaCode} (-${formatMW(a.metrics?.shortage)}, ${a.riskLevel})`
                  )
                  .join(' • ')}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Live Zone Telemetry Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {areas.map((area) => {
          const ratio = area.metrics?.demandToSupplyRatio ?? 0;
          const shortage = area.metrics?.shortage ?? 0;
          const pctFulfilled =
            area.electricityDemand > 0
              ? Math.min(100, Math.round((area.availableElectricity / area.electricityDemand) * 100))
              : 100;

          return (
            <div
              key={area._id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-xs font-semibold text-sky-500">
                    {area.areaCode} • P{area.priorityLevel}
                  </span>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {area.name}
                  </h4>
                </div>
                <RiskBadge level={area.riskLevel} />
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs pt-1">
                <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 p-2.5">
                  <span className="text-slate-500 dark:text-slate-400">Demand</span>
                  <p className="mt-0.5 font-bold text-amber-600 dark:text-amber-400">
                    {formatMW(area.electricityDemand)}
                  </p>
                </div>
                <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 p-2.5">
                  <span className="text-slate-500 dark:text-slate-400">Supply</span>
                  <p className="mt-0.5 font-bold text-emerald-600 dark:text-emerald-400">
                    {formatMW(area.availableElectricity)}
                  </p>
                </div>
                <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 p-2.5">
                  <span className="text-slate-500 dark:text-slate-400">Shortage</span>
                  <p
                    className={`mt-0.5 font-bold ${
                      shortage > 0 ? 'text-rose-500' : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {formatMW(shortage)}
                  </p>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  <span>Supply Coverage: {pctFulfilled}%</span>
                  <span>D/S Ratio: {ratio}</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div
                    className={`h-full transition-all duration-300 ${
                      pctFulfilled >= 100
                        ? 'bg-emerald-500'
                        : pctFulfilled >= 80
                          ? 'bg-amber-500'
                          : 'bg-rose-500'
                    }`}
                    style={{ width: `${pctFulfilled}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Inject Custom Reading + Recent Telemetry Table */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form
          onSubmit={handleManualSubmit}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5 space-y-4 h-fit"
        >
          <div className="flex items-center gap-2">
            <PlusCircle className="h-4 w-4 text-sky-500" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Inject Simulated Zone Reading
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Test overload detection by updating a specific zone&apos;s simulated demand or supply.
          </p>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Target Area
            </label>
            <select
              value={manualAreaId}
              onChange={(e) => {
                const chosen = areas.find((a) => a._id === e.target.value);
                setManualAreaId(e.target.value);
                if (chosen) {
                  setManualDemand(String(chosen.electricityDemand));
                  setManualSupply(String(chosen.availableElectricity));
                }
              }}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
            >
              {areas.map((a) => (
                <option key={a._id} value={a._id}>
                  {a.areaCode} — {a.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Demand (MW)
              </label>
              <input
                type="number"
                min="0"
                step="0.1"
                value={manualDemand}
                onChange={(e) => setManualDemand(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Supply (MW)
              </label>
              <input
                type="number"
                min="0"
                step="0.1"
                value={manualSupply}
                onChange={(e) => setManualSupply(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submittingManual}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-60"
          >
            <Zap className="h-3.5 w-3.5" />
            {submittingManual ? 'Recording...' : 'Record Simulated Reading'}
          </button>
        </form>

        <div className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 overflow-hidden">
          <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Recent Telemetry Stream (MongoDB Log)
            </h3>
          </div>
          <div className="overflow-x-auto max-h-96">
            <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-left font-semibold uppercase text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Zone</th>
                  <th className="px-4 py-3">Demand</th>
                  <th className="px-4 py-3">Supply</th>
                  <th className="px-4 py-3">Shortage</th>
                  <th className="px-4 py-3">Risk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {readings.map((r) => (
                  <tr key={r._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                    <td className="px-4 py-2.5 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatDateTime(r.recordedAt)}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-white">
                      {r.area?.areaCode || 'N/A'}
                    </td>
                    <td className="px-4 py-2.5">{formatMW(r.demand)}</td>
                    <td className="px-4 py-2.5">{formatMW(r.availableSupply)}</td>
                    <td
                      className={`px-4 py-2.5 font-semibold ${
                        r.shortage > 0 ? 'text-rose-500' : 'text-emerald-500'
                      }`}
                    >
                      {formatMW(r.shortage)}
                    </td>
                    <td className="px-4 py-2.5">
                      <RiskBadge level={r.riskLevel} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
