import type { InputHTMLAttributes } from 'react';
import { Check } from 'lucide-react';

interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  wrapperClassName?: string;
}

/**
 * Custom-styled checkbox replacing browser-default OS checkboxes with
 * consistent light/dark borders, indigo checked fill, and `focus-visible` ring.
 */
export function Checkbox({ className = '', wrapperClassName = '', ...props }: CheckboxProps) {
  return (
    <span className={`relative inline-flex h-4 w-4 shrink-0 items-center justify-center ${wrapperClassName}`}>
      <input
        type="checkbox"
        className={`peer h-4 w-4 appearance-none rounded border border-slate-300 bg-white transition-colors checked:border-indigo-600 checked:bg-indigo-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-900 dark:checked:border-indigo-500 dark:checked:bg-indigo-500 dark:focus-visible:ring-offset-slate-950 cursor-pointer ${className}`}
        {...props}
      />
      <Check
        className="pointer-events-none absolute h-3 w-3 text-white opacity-0 transition-opacity peer-checked:opacity-100"
        strokeWidth={3}
        aria-hidden="true"
      />
    </span>
  );
}
