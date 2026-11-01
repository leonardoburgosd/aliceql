import { forwardRef, type InputHTMLAttributes } from 'react';
import { cn } from '../../utils/cn';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, error, ...props }, ref) => {
    return (
      <input
        ref={ref}
        className={cn(
          'w-full bg-[#0f141d] border border-[#2b364c] rounded-md px-3 py-1.5 text-xs text-white placeholder-[#64748b] transition-all outline-none focus:border-[#4dc0b5] focus:ring-1 focus:ring-[#4dc0b5]/50 disabled:opacity-50 disabled:cursor-not-allowed',
          error && 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/50',
          className
        )}
        {...props}
      />
    );
  }
);

Input.displayName = 'Input';

