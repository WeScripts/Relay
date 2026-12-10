import type { SelectHTMLAttributes } from 'react';

type SelectSize = 'sm' | 'md' | 'lg';

interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'> {
  selectSize?: SelectSize;
  wrapperClassName?: string;
}

// Explicit vertical padding + line-height matching box height keeps text vertically centered on Windows Chromium.
const SIZE_CLASSES: Record<SelectSize, string> = {
  sm: 'h-7 rounded-md py-1 px-2 text-xs leading-[18px]',
  md: 'h-8.5 rounded-lg py-1.5 px-2.5 text-xs leading-[20px]',
  lg: 'h-9 rounded-lg py-1.5 px-2.5 text-xs leading-[22px]',
};

/**
 * Styled native `<select>` with matched vertical padding and line-height
 * so option text and the native dropdown indicator stay vertically centered.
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
        className={`w-full truncate whitespace-nowrap border border-slate-200 bg-white font-normal text-slate-800 transition-colors focus:border-indigo-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 cursor-pointer ${SIZE_CLASSES[selectSize]} ${className}`}
        {...props}
      >
        {children}
      </select>
    </div>
  );
}
