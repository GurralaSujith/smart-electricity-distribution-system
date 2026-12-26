import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { PRIORITY_LABELS } from '../utils/formatters';

const INITIAL_FORM = {
  areaCode: '',
  name: '',
  sectorType: 'Mixed',
  population: '',
  electricityDemand: '',
  availableElectricity: '',
  priorityLevel: 3,
  substation: 'Primary Grid Bus',
};

export default function AreaFormModal({ isOpen, onClose, onSubmit, initialData, saving }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (initialData) {
      setForm({
        areaCode: initialData.areaCode || '',
        name: initialData.name || '',
        sectorType: initialData.sectorType || 'Mixed',
        population: initialData.population ?? '',
        electricityDemand: initialData.electricityDemand ?? '',
        availableElectricity: initialData.availableElectricity ?? '',
        priorityLevel: initialData.priorityLevel ?? 3,
        substation: initialData.substation || 'Primary Grid Bus',
      });
    } else {
      setForm(INITIAL_FORM);
    }
    setErrors({});
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  const validate = () => {
    const next = {};
    if (!form.areaCode.trim()) next.areaCode = 'Area ID is required (e.g., GRID-A08)';
    if (!form.name.trim()) next.name = 'Area name is required';
    if (form.population === '' || Number(form.population) < 0)
      next.population = 'Valid non-negative population is required';
    if (form.electricityDemand === '' || Number(form.electricityDemand) < 0)
      next.electricityDemand = 'Valid non-negative demand (MW) is required';
    if (form.availableElectricity === '' || Number(form.availableElectricity) < 0)
      next.availableElectricity = 'Valid non-negative supply (MW) is required';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;
    onSubmit({
      areaCode: form.areaCode.trim().toUpperCase(),
      name: form.name.trim(),
      sectorType: form.sectorType,
      population: Number(form.population),
      electricityDemand: Number(form.electricityDemand),
      availableElectricity: Number(form.availableElectricity),
      currentAllocation: Number(form.availableElectricity),
      priorityLevel: Number(form.priorityLevel),
      substation: form.substation.trim() || 'Primary Grid Bus',
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
            {initialData ? `Edit Area — ${initialData.areaCode}` : 'Add Distribution Area'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Area ID *
              </label>
              <input
                type="text"
                value={form.areaCode}
                onChange={(e) => setForm({ ...form, areaCode: e.target.value })}
                placeholder="GRID-A08"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
              />
              {errors.areaCode && (
                <p className="mt-1 text-xs text-rose-500">{errors.areaCode}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Sector Classification
              </label>
              <select
                value={form.sectorType}
                onChange={(e) => setForm({ ...form, sectorType: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
              >
                <option value="Healthcare & Critical">Healthcare & Critical</option>
                <option value="Commercial & Transit">Commercial & Transit</option>
                <option value="Residential">Residential</option>
                <option value="Industrial">Industrial</option>
                <option value="Mixed">Mixed</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Area Name *
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g., South District Hospital Zone"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
            />
            {errors.name && <p className="mt-1 text-xs text-rose-500">{errors.name}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Population *
              </label>
              <input
                type="number"
                min="0"
                value={form.population}
                onChange={(e) => setForm({ ...form, population: e.target.value })}
                placeholder="75000"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
              />
              {errors.population && (
                <p className="mt-1 text-xs text-rose-500">{errors.population}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Demand (MW) *
              </label>
              <input
                type="number"
                min="0"
                step="0.1"
                value={form.electricityDemand}
                onChange={(e) => setForm({ ...form, electricityDemand: e.target.value })}
                placeholder="55"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
              />
              {errors.electricityDemand && (
                <p className="mt-1 text-xs text-rose-500">{errors.electricityDemand}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Available Supply (MW) *
              </label>
              <input
                type="number"
                min="0"
                step="0.1"
                value={form.availableElectricity}
                onChange={(e) => setForm({ ...form, availableElectricity: e.target.value })}
                placeholder="45"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
              />
              {errors.availableElectricity && (
                <p className="mt-1 text-xs text-rose-500">{errors.availableElectricity}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Priority Level (1 = Highest)
              </label>
              <select
                value={form.priorityLevel}
                onChange={(e) => setForm({ ...form, priorityLevel: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
              >
                {[1, 2, 3, 4, 5].map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {PRIORITY_LABELS[lvl]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Substation Bus
              </label>
              <input
                type="text"
                value={form.substation}
                onChange={(e) => setForm({ ...form, substation: e.target.value })}
                placeholder="Substation Alpha-1"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-sky-600 px-5 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-60 transition-colors"
            >
              {saving ? 'Saving...' : initialData ? 'Update Area' : 'Create Area'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
