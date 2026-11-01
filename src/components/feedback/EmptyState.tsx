import type { ReactNode } from 'react';
import { cn } from '../../utils/cn';

export interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center p-6 text-[#64748b] select-none',
        className
      )}
    >
      {icon && <div className="mb-3 opacity-40 text-slate-400">{icon}</div>}
      <h3 className="text-xs font-semibold text-slate-300 mb-1">{title}</h3>
      {description && <p className="text-[11px] text-[#94a3b8] max-w-sm mb-4 leading-relaxed">{description}</p>}
      {action && <div>{action}</div>}
    </div>
  );
}

