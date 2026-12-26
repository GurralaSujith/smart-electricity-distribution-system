import { Cpu } from 'lucide-react';

export default function SimulationBanner({ text }) {
  return (
    <div className="flex items-center gap-2.5 rounded-lg border border-sky-500/25 bg-sky-500/10 px-3.5 py-2 text-xs text-sky-700 dark:text-sky-300">
      <Cpu className="h-4 w-4 shrink-0 text-sky-500" />
      <span>
        <strong className="font-semibold">Simulated Grid Environment:</strong>{' '}
        {text ||
          'Telemetry, load fluctuations, and blackout risk classifications are computed from software simulation models stored in MongoDB (not physical SCADA hardware).'}
      </span>
    </div>
  );
}
