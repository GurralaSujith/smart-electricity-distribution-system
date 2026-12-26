import { useCallback, useEffect, useState } from 'react';
import { Plus, Search, Eye, Pencil, Trash2 } from 'lucide-react';
import { areasApi } from '../services/gridApi';
import RiskBadge from '../components/RiskBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';
import AreaFormModal from '../components/AreaFormModal';
import AreaDetailModal from '../components/AreaDetailModal';
import { formatMW, formatNumber } from '../utils/formatters';

export default function AreasPage() {
  const [areas, setAreas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');

  const [formOpen, setFormOpen] = useState(false);
  const [editingArea, setEditingArea] = useState(null);
  const [saving, setSaving] = useState(false);
  const [selectedAreaId, setSelectedAreaId] = useState(null);

  const loadAreas = useCallback(async () => {
    try {
      setError('');
      const res = await areasApi.list({
        search: search || undefined,
        riskLevel: riskFilter,
        priority: priorityFilter,
      });
      setAreas(res.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, riskFilter, priorityFilter]);

  useEffect(() => {
    loadAreas();
  }, [loadAreas]);

  const handleSave = async (payload) => {
    setSaving(true);
    setError('');
    try {
      if (editingArea) {
        await areasApi.update(editingArea._id, payload);
      } else {
        await areasApi.create(payload);
      }
      setFormOpen(false);
      setEditingArea(null);
      await loadAreas();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (area) => {
    if (!window.confirm(`Delete ${area.areaCode} (${area.name}) and its telemetry history?`)) {
      return;
    }
    try {
      await areasApi.remove(area._id);
      await loadAreas();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Area Management
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Configure distribution zones, load demands, supply capacities, and priority tiers
          </p>
        </div>
        <button
          onClick={() => {
            setEditingArea(null);
            setFormOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-sky-500 shadow-sm transition-colors"
        >
          <Plus className="h-4 w-4" />
          Add New Area
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4">
        <div className="md:col-span-2 relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Area ID, name, or sector..."
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
          />
        </div>
        <select
          value={riskFilter}
          onChange={(e) => setRiskFilter(e.target.value)}
          className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
        >
          <option value="ALL">All Risk Levels</option>
          <option value="Normal">Normal</option>
          <option value="Low Risk">Low Risk</option>
          <option value="Medium Risk">Medium Risk</option>
          <option value="High Risk">High Risk</option>
          <option value="Critical">Critical</option>
        </select>
        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
        >
          <option value="ALL">All Priorities</option>
          <option value="1">Priority 1 (Critical)</option>
          <option value="2">Priority 2 (High)</option>
          <option value="3">Priority 3 (Medium)</option>
          <option value="4">Priority 4 (Standard)</option>
          <option value="5">Priority 5 (Deferrable)</option>
        </select>
      </div>

      <ErrorBanner message={error} onRetry={loadAreas} />

      {loading ? (
        <LoadingSpinner label="Loading distribution areas..." />
      ) : areas.length === 0 ? (
        <EmptyState
          title="No distribution areas match your filters"
          description="Clear your search filters or add a new distribution zone to monitor."
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3.5">Area</th>
                <th className="px-4 py-3.5">Population</th>
                <th className="px-4 py-3.5">Priority</th>
                <th className="px-4 py-3.5">Demand</th>
                <th className="px-4 py-3.5">Available</th>
                <th className="px-4 py-3.5">Allocated</th>
                <th className="px-4 py-3.5">Status / Risk</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {areas.map((area) => {
                const shortage = area.metrics?.shortage || 0;
                return (
                  <tr
                    key={area._id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="px-4 py-3.5">
                      <div className="font-mono text-xs font-semibold text-sky-500">
                        {area.areaCode}
                      </div>
                      <div className="font-medium text-slate-900 dark:text-white">
                        {area.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {area.sectorType}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">
                      {formatNumber(area.population, 0)}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="inline-flex items-center rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
                        P{area.priorityLevel}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-medium text-amber-600 dark:text-amber-400">
                      {formatMW(area.electricityDemand)}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-emerald-600 dark:text-emerald-400">
                      {formatMW(area.availableElectricity)}
                      {shortage > 0 && (
                        <div className="text-[11px] text-rose-500">
                          -{formatMW(shortage)} deficit
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-slate-700 dark:text-slate-200">
                      {formatMW(area.currentAllocation)}
                    </td>
                    <td className="px-4 py-3.5">
                      <RiskBadge level={area.riskLevel} />
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setSelectedAreaId(area._id)}
                          title="View Details"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-sky-500/10 hover:text-sky-500 transition-colors"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => {
                            setEditingArea(area);
                            setFormOpen(true);
                          }}
                          title="Edit Area"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-amber-500/10 hover:text-amber-500 transition-colors"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(area)}
                          title="Delete Area"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/10 hover:text-rose-500 transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <AreaFormModal
        isOpen={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingArea(null);
        }}
        onSubmit={handleSave}
        initialData={editingArea}
        saving={saving}
      />

      <AreaDetailModal
        areaId={selectedAreaId}
        onClose={() => setSelectedAreaId(null)}
      />
    </div>
  );
}
