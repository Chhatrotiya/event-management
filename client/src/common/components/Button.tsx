import type { ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'gold';
type Size = 'md' | 'sm';

const styles: Record<Variant, string> = {
  primary:
    'bg-brand-600 text-white shadow-sm shadow-brand-700/25 hover:bg-brand-700 active:bg-brand-800 focus-visible:ring-brand-500',
  secondary: 'bg-white text-ink-800 ring-1 ring-inset ring-ink-200 shadow-sm hover:bg-ink-50 hover:ring-ink-300 focus-visible:ring-ink-400',
  danger: 'bg-rose-600 text-white shadow-sm shadow-rose-900/20 hover:bg-rose-700 active:bg-rose-800 focus-visible:ring-rose-500',
  ghost: 'text-ink-600 hover:bg-ink-100 hover:text-ink-950 focus-visible:ring-brand-500',
  gold: 'bg-gold-400 text-ink-950 shadow-sm hover:bg-gold-300 active:bg-gold-500 focus-visible:ring-gold-400',
};

const sizes: Record<Size, string> = {
  md: 'gap-2 rounded-xl px-4 py-2.5 text-sm',
  sm: 'gap-1.5 rounded-lg px-3 py-1.5 text-xs',
};

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return (
    <button
      className={`inline-flex cursor-pointer items-center justify-center font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-paper disabled:cursor-not-allowed disabled:opacity-50 ${sizes[size]} ${styles[variant]} ${className}`}
      {...props}
    />
  );
}
