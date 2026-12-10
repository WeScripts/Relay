import type { SelectHTMLAttributes } from 'react';
import { ChevronDown } from 'lucide-react';

type SelectSize = 'sm' | 'md' | 'lg';

interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'> {
  selectSize?: SelectSize;
  wrapperClassName?: string;
}

const SIZE_CLASSES: Record<SelectSize, string> = {
  sm: 'h-7 rounded-md pl-2.5 pr-7 text-xs',
  md: 'h-8.5 rounded-lg pl-2.5 pr-7 text-xs',
  lg: 'h-9 rounded-lg pl-3 pr-8 text-xs',
};

/**
 * Styled native `<select>` using `appearance-none` and a centered chevron icon
 * to prevent top-hugging text alignment on Windows/Chromium.
 */
export function Select({
  selectSize = 'md',
  className = '',
  wrapperClassName = '',
  children,
  ...props
}: SelectProps) {
  return (
    <div className={`relative inline-flex items-center ${wrapperClassName}`}>
      <select
        className={`w-full appearance-none border border-slate-200 bg-white font-normal leading-normal text-slate-800 transition-colors focus:border-indigo-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 cursor-pointer ${SIZE_CLASSES[selectSize]} ${className}`}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-slate-500 dark:text-slate-400"
        aria-hidden="true"
      />
    </div>
  );
}
