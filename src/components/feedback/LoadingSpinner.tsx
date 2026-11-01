import { Loader2 } from 'lucide-react';
import { cn } from '../../utils/cn';

export interface LoadingSpinnerProps {
  message?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function LoadingSpinner({
  message = 'Cargando...',
  size = 'md',
  className,
}: LoadingSpinnerProps) {
  const sizeStyles = {
    sm: 'w-4 h-4',
    md: 'w-6 h-6',
    lg: 'w-8 h-8',
  };

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center p-6 text-[#94a3b8] select-none',
        className
      )}
    >
      <Loader2
        className={cn('animate-spin text-[#4dc0b5] mb-2', sizeStyles[size])}
      />
      {message && <p className="text-[11px] font-medium">{message}</p>}
    </div>
  );
}

