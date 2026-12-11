import { useId, useState, type InputHTMLAttributes } from 'react';
import { Icon, type IconName } from './Icon';

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  /** Optional leading icon. */
  icon?: IconName;
}

/** Labelled input with an inline validation message wired up for screen readers. */
export function TextField({ label, error, icon, className = '', ...props }: TextFieldProps) {
  const id = useId();
  const [revealed, setRevealed] = useState(false);
  const isPassword = props.type === 'password';
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-semibold text-ink-700">
        {label}
      </label>
      <div className="relative">
        {icon && <Icon name={icon} className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />}
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`w-full rounded-xl border bg-white py-2.5 text-sm text-ink-900 shadow-sm outline-none transition placeholder:text-ink-300 hover:border-ink-300 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 ${
            icon ? 'pl-10' : 'pl-3.5'
          } ${isPassword ? 'pr-11' : 'pr-3.5'} ${error ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15' : 'border-ink-200'} ${className}`}
          {...props}
          type={isPassword && revealed ? 'text' : props.type}
        />
        {isPassword && (
          <button
            type="button"
            aria-label={revealed ? 'Hide password' : 'Show password'}
            aria-pressed={revealed}
            aria-controls={id}
            onClick={() => setRevealed(!revealed)}
            className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-lg p-1.5 text-ink-400 transition hover:bg-ink-100 hover:text-brand-700 focus-visible:text-brand-700"
          >
            <Icon name={revealed ? 'eyeOff' : 'eye'} className="h-[18px] w-[18px]" />
          </button>
        )}
      </div>
      {error && (
        <p id={`${id}-error`} className="mt-1.5 flex items-center gap-1 text-xs font-medium text-rose-600">
          <Icon name="alert" className="h-3.5 w-3.5" />
          {error}
        </p>
      )}
    </div>
  );
}
