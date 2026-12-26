const STYLE_MAP = {
  Normal:
    'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
  Optimal:
    'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
  Info:
    'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30',
  'Low Risk':
    'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30',
  'Medium Risk':
    'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
  Shortage:
    'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
  'High Risk':
    'bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/30',
  'Overload Risk':
    'bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/30',
  Critical:
    'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/40',
  Active:
    'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30',
  Acknowledged:
    'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
  Resolved:
    'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
};

export default function RiskBadge({ level = 'Normal', pulse = false }) {
  const classes =
    STYLE_MAP[level] ||
    'bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/30';
  const shouldPulse = pulse || level === 'Critical' || level === 'High Risk';

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${classes}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full bg-current ${
          shouldPulse ? 'animate-pulse' : ''
        }`}
      />
      {level}
    </span>
  );
}
