import { Inbox } from 'lucide-react';

export default function EmptyState({
  title = 'No records found',
  description = 'Try adjusting your filters or create a new entry.',
  action,
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/40 py-14 px-6 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-200/70 dark:bg-slate-800 text-slate-500">
        <Inbox className="h-6 w-6" />
      </div>
      <h4 className="mt-4 text-sm font-semibold text-slate-900 dark:text-white">
        {title}
      </h4>
      <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
