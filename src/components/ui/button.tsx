import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../../utils/cn';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      isLoading = false,
      disabled,
      className,
      children,
      ...props
    },
    ref
  ) => {
    const variantStyles = {
      primary:
        'bg-[#4dc0b5] hover:bg-[#38b2ac] text-[#0f141d] font-semibold shadow-xs border-transparent',
      secondary:
        'bg-[#222b3d] hover:bg-[#2b364c] text-white font-medium border-[#2b364c]',
      ghost:
        'bg-transparent hover:bg-[#222b3d] text-[#94a3b8] hover:text-white border-transparent',
      danger:
        'bg-rose-950/50 hover:bg-rose-900/70 text-rose-300 border-rose-800/60 font-medium',
    };

    const sizeStyles = {
      sm: 'text-[11px] px-2.5 py-1 rounded gap-1.5',
      md: 'text-xs px-3.5 py-1.5 rounded-md gap-2',
      lg: 'text-sm px-4 py-2 rounded-lg gap-2.5',
    };

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={cn(
          'inline-flex items-center justify-center border transition-all cursor-pointer select-none disabled:opacity-50 disabled:cursor-not-allowed outline-none focus-visible:ring-2 focus-visible:ring-[#4dc0b5]/50',
          variantStyles[variant],
          sizeStyles[size],
          className
        )}
        {...props}
      >
        {isLoading && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';

