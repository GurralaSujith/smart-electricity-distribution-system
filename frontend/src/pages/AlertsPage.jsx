import { useCallback, useEffect, useState } from 'react';
import { ShieldAlert, Check, CheckCheck, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { alertsApi, areasApi } from '../services/gridApi';
import RiskBadge from '../components/RiskBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';
import SimulationBanner from '../components/SimulationBanner';
import { formatDateTime, formatMW } from '../utils/formatters';

export default function AlertsPage() {
  const navigate = useNavigate();
  const [alerts, setAlerts] = useState([]);
  const [areas, setAreas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [severityFilter, setSeverityFilter] = useState('ALL');

  const loadData = useCallback(async () => {
    try {
      setError('');
      const [alertsRes, areasRes] = await Promise.all([
        alertsApi.list({ status: statusFilter, severity: severityFilter }),
        areasApi.list(),
      ]);
      setAlerts(alertsRes.data || []);
      setAreas(areasRes.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, severityFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleStatusUpdate = async (alertId, newStatus) => {
    try {
      await alertsApi.updateStatus(alertId, newStatus);
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const highRiskZones = areas.filter(
    (a) => a.riskLevel === 'High Risk' || a.riskLevel === 'Critical'
  );

  if (loading) return <LoadingSpinner label="Analyzing blackout risk & system notifications..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Blackout Risk Detection &amp; Alerts
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Rule-based blackout risk classification across Normal, Low, Medium, High, and Critical tiers
          </p>
        </div>
        <button
          onClick={() => navigate('/distribution')}
          className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500"
        >
          Resolve via Distribution Optimizer
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <SimulationBanner text="Blackout risk levels are rule-based simulated risk assessments derived from demand-to-supply ratio and shortage percentage—distinct from physical grid fault prediction." />
      <ErrorBanner message={error} onRetry={loadData} />

      {/* Critical & High Risk Zone Callouts */}
      {highRiskZones.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {highRiskZones.map((zone) => (
            <div
              key={zone._id}
              className="rounded-2xl border border-rose-500/35 bg-rose-500/10 p-5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-5 w-5 text-rose-500" />
                  <span className="font-mono text-xs font-bold text-rose-500">
                    {zone.areaCode}
                  </span>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    {zone.name}
                  </h4>
                </div>
                <RiskBadge level={zone.riskLevel} />
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-300">
                {zone.metrics?.reason}
              </p>
              <p className="text-xs font-medium text-sky-600 dark:text-sky-400">
                Recommended Adjustment: {zone.metrics?.recommendedAdjustment}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-900 dark:text-white"
        >
          <option value="ALL">All Notification States</option>
          <option value="Active">Active</option>
          <option value="Acknowledged">Acknowledged</option>
          <option value="Resolved">Resolved</option>
        </select>
        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
          className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-900 dark:text-white"
        >
          <option value="ALL">All Severity Tiers</option>
          <option value="Critical">Critical</option>
          <option value="High Risk">High Risk</option>
          <option value="Medium Risk">Medium Risk</option>
          <option value="Low Risk">Low Risk</option>
          <option value="Info">Info</option>
        </select>
      </div>

      {/* Alert Feed */}
      {alerts.length === 0 ? (
        <EmptyState
          title="No alerts match the current filter"
          description="System notifications appear automatically when demand exceeds supply or optimization updates occur."
        />
      ) : (
        <div className="space-y-3">
          {alerts.map((alert) => (
            <div
              key={alert._id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <RiskBadge level={alert.severity} />
                  <RiskBadge level={alert.status} />
                  <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    {alert.type}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {formatDateTime(alert.createdAt)}
                  </span>
                </div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {alert.title}
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300">{alert.message}</p>
                {alert.recommendedAction && (
                  <p className="text-xs text-sky-600 dark:text-sky-400">
                    Action: {alert.recommendedAction}
                  </p>
                )}
                {alert.metricsSnapshot?.demand > 0 && (
                  <p className="text-[11px] font-mono text-slate-500">
                    Snapshot: Demand {formatMW(alert.metricsSnapshot.demand)} | Supply{' '}
                    {formatMW(alert.metricsSnapshot.supply)} | Shortage{' '}
                    {formatMW(alert.metricsSnapshot.shortage)}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {alert.status === 'Active' && (
                  <button
                    onClick={() => handleStatusUpdate(alert._id, 'Acknowledged')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400 hover:bg-amber-500/20"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Acknowledge
                  </button>
                )}
                {alert.status !== 'Resolved' && (
                  <button
                    onClick={() => handleStatusUpdate(alert._id, 'Resolved')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Mark Resolved
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
