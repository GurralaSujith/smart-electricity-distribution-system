import { Loader2 } from 'lucide-react';

export default function LoadingSpinner({ label = 'Loading grid telemetry...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-slate-500 dark:text-slate-400">
      <Loader2 className="h-8 w-8 animate-spin text-sky-500" />
      <p className="mt-3 text-sm font-medium">{label}</p>
    </div>
  );
}
