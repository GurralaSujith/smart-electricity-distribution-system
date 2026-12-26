import { useCallback, useEffect, useState } from 'react';
import { Download, Filter } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { analyticsApi, areasApi } from '../services/gridApi';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorBanner from '../components/ErrorBanner';
import RiskBadge from '../components/RiskBadge';
import { exportToCsv, formatDateTime, formatMW } from '../utils/formatters';

export default function AnalyticsPage() {
  const [areas, setAreas] = useState([]);
  const [overview, setOverview] = useState(null);
  const [consumption, setConsumption] = useState(null);
  const [distAnalytics, setDistAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [areaId, setAreaId] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const loadAnalytics = useCallback(async () => {
    try {
      setError('');
      const params = {
        ...(areaId !== 'ALL' ? { areaId } : {}),
        ...(startDate ? { startDate } : {}),
        ...(endDate ? { endDate } : {}),
      };
      const [areasRes, ovRes, consRes, distRes] = await Promise.all([
        areasApi.list(),
        analyticsApi.overview(params),
        analyticsApi.consumption(params),
        analyticsApi.distribution(params),
      ]);
      setAreas(areasRes.data || []);
      setOverview(ovRes.data);
      setConsumption(consRes.data);
      setDistAnalytics(distRes.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [areaId, startDate, endDate]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleExportCsv = () => {
    const records = consumption?.historicalRecords || [];
    if (!records.length) return;
    exportToCsv(
      `smart-grid-report-${new Date().toISOString().slice(0, 10)}.csv`,
      records.map((r) => ({
        Timestamp: new Date(r.recordedAt).toISOString(),
        AreaCode: r.areaCode,
        AreaName: r.areaName,
        Demand_MW: r.demand,
        AvailableSupply_MW: r.availableSupply,
        Consumption_MW: r.consumption,
        Shortage_MW: r.shortage,
        DemandToSupplyRatio: r.demandToSupplyRatio,
        RiskLevel: r.riskLevel,
      }))
    );
  };

  if (loading) return <LoadingSpinner label="Aggregating grid analytics & historical reports..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Analytics &amp; Historical Reports
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Daily &amp; weekly demand trends, shortage analysis, optimizer efficiency, and CSV exports
          </p>
        </div>

        <button
          onClick={handleExportCsv}
          disabled={!consumption?.historicalRecords?.length}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors"
        >
          <Download className="h-4 w-4" />
          Export Report as CSV
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4 items-end">
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">
            Filter by Area
          </label>
          <select
            value={areaId}
            onChange={(e) => setAreaId(e.target.value)}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
          >
            <option value="ALL">All Monitored Areas</option>
            {areas.map((a) => (
              <option key={a._id} value={a._id}>
                {a.areaCode} — {a.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Start Date</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">End Date</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
          />
        </div>
        <button
          onClick={() => {
            setAreaId('ALL');
            setStartDate('');
            setEndDate('');
          }}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <Filter className="h-3.5 w-3.5" />
          Clear Filters
        </button>
      </div>

      <ErrorBanner message={error} onRetry={loadAnalytics} />

      {/* Overview KPI Strip */}
      {overview && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4">
            <p className="text-xs text-slate-500">Telemetry Samples</p>
            <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
              {overview.totalReadings}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4">
            <p className="text-xs text-slate-500">Shortage Events Logged</p>
            <p className="mt-1 text-xl font-bold text-rose-500">
              {overview.totalShortageEvents}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4">
            <p className="text-xs text-slate-500">Optimization Runs</p>
            <p className="mt-1 text-xl font-bold text-sky-500">
              {overview.optimizationRunsCount}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4">
            <p className="text-xs text-slate-500">Avg Allocation Efficiency</p>
            <p className="mt-1 text-xl font-bold text-emerald-500">
              {overview.avgAllocationEfficiency !== null
                ? `${overview.avgAllocationEfficiency}%`
                : 'No runs yet'}
            </p>
          </div>
        </div>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
            Daily Electricity Demand vs Supply &amp; Shortage
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={consumption?.dailyDemand || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Area type="monotone" dataKey="demand" name="Demand" stroke="#F59E0B" fill="#F59E0B" fillOpacity={0.2} />
                <Area type="monotone" dataKey="supply" name="Supply" stroke="#10B981" fill="#10B981" fillOpacity={0.2} />
                <Area type="monotone" dataKey="shortage" name="Shortage" stroke="#EF4444" fill="#EF4444" fillOpacity={0.2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
            Weekly Demand &amp; Consumption Comparison
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={consumption?.weeklyDemand || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                <XAxis dataKey="week" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="demand" name="Weekly Demand" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                <Bar dataKey="consumption" name="Served Load" fill="#0EA5E9" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
            Blackout Risk Frequency Distribution
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={overview?.riskDistribution || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                <XAxis dataKey="level" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" name="Telemetry Occurrences" fill="#6366F1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
            Allocation Efficiency &amp; Shortage Reduction History
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={distAnalytics?.efficiencyTrend || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                <XAxis dataKey="runLabel" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="efficiency" name="Efficiency (%)" stroke="#10B981" strokeWidth={2.5} />
                <Line type="monotone" dataKey="shortageBefore" name="Shortage Before (MW)" stroke="#EF4444" strokeWidth={2} />
                <Line type="monotone" dataKey="shortageAfter" name="Shortage After (MW)" stroke="#0EA5E9" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Historical Records Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 overflow-hidden">
        <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Historical Telemetry Records (Latest 100 Matching Filter)
          </h3>
        </div>
        <div className="overflow-x-auto max-h-96">
          <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-left font-semibold uppercase text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">Recorded At</th>
                <th className="px-4 py-3">Area</th>
                <th className="px-4 py-3">Demand</th>
                <th className="px-4 py-3">Supply</th>
                <th className="px-4 py-3">Consumption</th>
                <th className="px-4 py-3">Shortage</th>
                <th className="px-4 py-3">Risk</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {(consumption?.historicalRecords || []).map((rec) => (
                <tr key={rec.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                  <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap">
                    {formatDateTime(rec.recordedAt)}
                  </td>
                  <td className="px-4 py-2.5 font-medium">
                    {rec.areaCode} — {rec.areaName}
                  </td>
                  <td className="px-4 py-2.5">{formatMW(rec.demand)}</td>
                  <td className="px-4 py-2.5">{formatMW(rec.availableSupply)}</td>
                  <td className="px-4 py-2.5">{formatMW(rec.consumption)}</td>
                  <td className="px-4 py-2.5 font-semibold text-rose-500">
                    {formatMW(rec.shortage)}
                  </td>
                  <td className="px-4 py-2.5">
                    <RiskBadge level={rec.riskLevel} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
