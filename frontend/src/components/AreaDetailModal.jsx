import { useEffect, useState } from 'react';
import { X, Users, Zap, Activity, ShieldAlert } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { areasApi } from '../services/gridApi';
import RiskBadge from './RiskBadge';
import LoadingSpinner from './LoadingSpinner';
import { formatDateTime, formatMW, formatNumber, PRIORITY_LABELS } from '../utils/formatters';

export default function AreaDetailModal({ areaId, onClose }) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!areaId) return;
    let active = true;
    setLoading(true);
    setError('');
    areasApi
      .getById(areaId)
      .then((res) => {
        if (active) setDetail(res.data);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [areaId]);

  if (!areaId) return null;

  const chartData =
    detail?.recentReadings?.map((r) => ({
      time: formatDateTime(r.recordedAt),
      Demand: r.demand,
      Supply: r.availableSupply,
      Shortage: r.shortage,
    })) || [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur px-6 py-4">
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-sky-500">
              {detail?.areaCode || 'Loading Zone'}
            </p>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
              {detail?.name || 'Area Diagnostics'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6">
          {loading ? (
            <LoadingSpinner label="Fetching area telemetry & risk history..." />
          ) : error ? (
            <p className="text-sm text-rose-500">{error}</p>
          ) : detail ? (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-2">
                <RiskBadge level={detail.riskLevel} />
                <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-3 py-0.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                  {detail.sectorType}
                </span>
                <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-3 py-0.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                  {PRIORITY_LABELS[detail.priorityLevel]}
                </span>
                <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-3 py-0.5 text-xs font-mono text-slate-600 dark:text-slate-400">
                  {detail.substation}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <Users className="h-3.5 w-3.5" /> Population
                  </div>
                  <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                    {formatNumber(detail.population, 0)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <Zap className="h-3.5 w-3.5 text-amber-500" /> Demand
                  </div>
                  <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                    {formatMW(detail.electricityDemand)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <Activity className="h-3.5 w-3.5 text-emerald-500" /> Supply
                  </div>
                  <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                    {formatMW(detail.availableElectricity)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <ShieldAlert className="h-3.5 w-3.5 text-rose-500" /> Shortage
                  </div>
                  <p className="mt-1 text-lg font-bold text-rose-500">
                    {formatMW(detail.metrics?.shortage)} ({detail.metrics?.shortagePercent}%)
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-4 text-xs space-y-1.5">
                <p className="font-semibold text-slate-800 dark:text-slate-200">
                  Simulated Blackout Risk Analysis (D/S Ratio: {detail.metrics?.demandToSupplyRatio})
                </p>
                <p className="text-slate-600 dark:text-slate-400">{detail.metrics?.reason}</p>
                <p className="text-sky-600 dark:text-sky-400 font-medium">
                  Recommendation: {detail.metrics?.recommendedAdjustment}
                </p>
              </div>

              <div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
                  Recent Demand vs Supply Trend
                </h4>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                      <XAxis dataKey="time" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 11 }} unit=" MW" />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="Demand"
                        stroke="#F59E0B"
                        fill="#F59E0B"
                        fillOpacity={0.18}
                      />
                      <Area
                        type="monotone"
                        dataKey="Supply"
                        stroke="#10B981"
                        fill="#10B981"
                        fillOpacity={0.18}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
