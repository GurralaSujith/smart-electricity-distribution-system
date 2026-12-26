import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Zap,
  BatteryCharging,
  Activity,
  Gauge,
  MapPin,
  AlertTriangle,
  ShieldAlert,
  Cpu,
  RefreshCw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ComposedChart,
  Line,
} from 'recharts';
import { electricityApi } from '../services/gridApi';
import StatCard from '../components/StatCard';
import RiskBadge from '../components/RiskBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorBanner from '../components/ErrorBanner';
import SimulationBanner from '../components/SimulationBanner';
import { formatMW, formatNumber } from '../utils/formatters';

export default function DashboardPage() {
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [simulating, setSimulating] = useState(false);

  const fetchSummary = useCallback(async () => {
    try {
      setError('');
      const res = await electricityApi.getSummary();
      setSummary(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  const handleQuickSimulate = async () => {
    setSimulating(true);
    try {
      await electricityApi.recordReading({ simulateTick: true, scenario: 'normal' });
      await fetchSummary();
    } catch (err) {
      setError(err.message);
    } finally {
      setSimulating(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading live smart-grid overview..." />;

  return (
    <div className="space-y-6">
      {/* Header & Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Grid Operations Overview
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Live supply-demand telemetry, shortage detection, and distribution patterns from MongoDB
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleQuickSimulate}
            disabled={simulating}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-60 transition-colors"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${simulating ? 'animate-spin' : ''}`} />
            {simulating ? 'Simulating...' : 'Simulate Grid Tick'}
          </button>
          <button
            onClick={() => navigate('/distribution')}
            className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 shadow-sm transition-colors"
          >
            <Cpu className="h-3.5 w-3.5" />
            Open Linear Algebra Optimizer
          </button>
        </div>
      </div>

      <SimulationBanner />
      <ErrorBanner message={error} onRetry={fetchSummary} />

      {summary && (
        <>
          {/* 8 Key KPI Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard
              title="Total Electricity Generated"
              value={formatMW(summary.totalGenerated)}
              subtitle="Combined solar, thermal & reserve capacity"
              icon={BatteryCharging}
              accent="emerald"
            />
            <StatCard
              title="Total Electricity Demand"
              value={formatMW(summary.totalDemand)}
              subtitle={`Shortage gap: ${formatMW(summary.totalShortage)}`}
              icon={Zap}
              accent="amber"
            />
            <StatCard
              title="Available Electricity"
              value={formatMW(summary.availableElectricity)}
              subtitle={`Net reserve: ${formatMW(summary.netReserve)}`}
              icon={Activity}
              accent="cyan"
            />
            <StatCard
              title="Electricity Consumption"
              value={formatMW(summary.totalConsumption)}
              subtitle={
                summary.latestEfficiency !== null
                  ? `Last optimizer efficiency: ${summary.latestEfficiency}%`
                  : 'Delivered load across all zones'
              }
              icon={Gauge}
              accent="indigo"
            />
            <StatCard
              title="Monitored Areas"
              value={formatNumber(summary.monitoredAreasCount, 0)}
              subtitle="Active distribution zones in grid"
              icon={MapPin}
              accent="cyan"
            />
            <StatCard
              title="Areas with Shortages"
              value={formatNumber(summary.shortageAreasCount, 0)}
              subtitle="Zones where demand > available supply"
              icon={AlertTriangle}
              accent={summary.shortageAreasCount > 0 ? 'amber' : 'emerald'}
            />
            <StatCard
              title="Areas at Overload Risk"
              value={formatNumber(summary.overloadRiskCount, 0)}
              subtitle="High Risk or Critical blackout zones"
              icon={ShieldAlert}
              accent={summary.overloadRiskCount > 0 ? 'rose' : 'emerald'}
            />
            <StatCard
              title="Overall Grid Status"
              value=""
              badge={<RiskBadge level={summary.overallGridStatus} />}
              subtitle={`${summary.activeAlertsCount} active alert(s) requiring attention`}
              icon={Activity}
              accent={
                summary.overallGridStatus === 'Normal'
                  ? 'emerald'
                  : summary.overallGridStatus === 'Critical'
                    ? 'rose'
                    : 'amber'
              }
            />
          </div>

          {/* Interactive Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 1. Electricity Demand Over Time */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Electricity Demand Over Time
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                Historical aggregate demand &amp; consumption trajectory (MW)
              </p>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={summary.timeSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                    <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 11 }} unit=" MW" />
                    <Tooltip />
                    <Legend />
                    <Area
                      type="monotone"
                      dataKey="demand"
                      name="Total Demand (MW)"
                      stroke="#F59E0B"
                      fill="#F59E0B"
                      fillOpacity={0.2}
                    />
                    <Area
                      type="monotone"
                      dataKey="consumption"
                      name="Served Consumption (MW)"
                      stroke="#0EA5E9"
                      fill="#0EA5E9"
                      fillOpacity={0.2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 2. Electricity Supply vs Demand */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Electricity Supply vs Demand (By Zone)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                Live comparison identifying deficit zones requiring reallocation
              </p>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={summary.areaBreakdown}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                    <XAxis dataKey="areaCode" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} unit=" MW" />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="demand" name="Demand (MW)" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                    <Bar
                      dataKey="availableSupply"
                      name="Available Supply (MW)"
                      fill="#10B981"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 3. Area-wise Electricity Consumption */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Area-wise Electricity Consumption &amp; Shortage
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                Actual power delivered vs unmet shortage per distribution zone
              </p>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={summary.areaBreakdown}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                    <XAxis dataKey="areaCode" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} unit=" MW" />
                    <Tooltip />
                    <Legend />
                    <Bar
                      dataKey="consumption"
                      name="Consumption (MW)"
                      stackId="a"
                      fill="#0EA5E9"
                    />
                    <Bar
                      dataKey="shortage"
                      name="Unmet Shortage (MW)"
                      stackId="a"
                      fill="#EF4444"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 4. Electricity Distribution Pattern */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Electricity Distribution Pattern
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                Current allocated power (bars) overlaid against zone demand (line)
              </p>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={summary.distributionPattern}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} unit=" MW" />
                    <Tooltip />
                    <Legend />
                    <Bar
                      dataKey="allocated"
                      name="Current Allocation (MW)"
                      fill="#6366F1"
                      radius={[4, 4, 0, 0]}
                    />
                    <Line
                      type="monotone"
                      dataKey="demand"
                      name="Target Demand (MW)"
                      stroke="#F59E0B"
                      strokeWidth={2.5}
                      dot={{ r: 4 }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
