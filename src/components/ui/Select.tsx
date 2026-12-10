import type { SelectHTMLAttributes } from 'react';
import { ChevronDown } from 'lucide-react';

type SelectSize = 'sm' | 'md' | 'lg';

interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'> {
  selectSize?: SelectSize;
  wrapperClassName?: string;
}

// Explicit vertical padding + line-height matching box height ensures text stays vertically centered on Windows Chromium.
const SIZE_CLASSES: Record<SelectSize, string> = {
  sm: 'h-7 rounded-md py-1 pl-2.5 pr-7 text-xs leading-[18px]',
  md: 'h-8.5 rounded-lg py-1.5 pl-2.5 pr-7 text-xs leading-[20px]',
  lg: 'h-9 rounded-lg py-1.5 pl-3 pr-8 text-xs leading-[22px]',
};

/**
 * Styled native `<select>` using `appearance-none` (`-webkit-appearance: none`)
 * and a centered chevron icon to prevent double arrows and top-hugging text.
 */
export function Select({
  selectSize = 'md',
  className = '',
  wrapperClassName = '',
  style,
  children,
  ...props
}: SelectProps) {
  return (
    <div className={`relative inline-flex items-center ${wrapperClassName}`}>
      <select
        style={{ WebkitAppearance: 'none', MozAppearance: 'none', appearance: 'none', ...style }}
        className={`relay-select w-full appearance-none border border-slate-200 bg-white font-normal text-slate-800 transition-colors focus:border-indigo-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 cursor-pointer ${SIZE_CLASSES[selectSize]} ${className}`}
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
