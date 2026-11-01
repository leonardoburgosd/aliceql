import { AlertTriangle } from 'lucide-react';
import { cn } from '../../utils/cn';

export interface ErrorBannerProps {
  title?: string;
  message: string;
  hints?: string[];
  className?: string;
}

export function ErrorBanner({
  title = 'Error en la operación',
  message,
  hints,
  className,
}: ErrorBannerProps) {
  return (
    <div
      className={cn(
        'bg-rose-950/40 border border-rose-600/50 rounded-lg p-4 text-xs space-y-2',
        className
      )}
    >
      <div className="flex items-center gap-2 text-rose-300 font-semibold">
        <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
        <span>{title}</span>
      </div>
      <pre className="font-mono text-rose-200 bg-black/40 p-3 rounded text-[11px] overflow-x-auto whitespace-pre-wrap leading-relaxed">
        {message}
      </pre>
      {hints && hints.length > 0 && (
        <div className="pt-2 border-t border-rose-900/50 text-[11px] text-rose-300/80 space-y-1">
          <div className="font-semibold text-rose-300">Sugerencias:</div>
          <ul className="list-disc list-inside space-y-0.5">
            {hints.map((h, i) => (
              <li key={i}>{h}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

