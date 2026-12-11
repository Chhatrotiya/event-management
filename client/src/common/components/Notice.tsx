import type { ReactNode } from 'react';
import { Icon } from './Icon';

/** Success message (role=status) with an optional dismiss button. */
export function Notice({ children, onDismiss, className = '' }: { children: ReactNode; onDismiss?: () => void; className?: string }) {
  return (
    <div role="status" className={`flex animate-rise items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900 shadow-sm ${className}`}>
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
        <Icon name="check" className="h-4 w-4" strokeWidth={2.4} />
      </span>
      <span className="flex-1">{children}</span>
      {onDismiss && (
        <button type="button" aria-label="Dismiss message" onClick={onDismiss} className="cursor-pointer rounded-lg p-1 text-emerald-700/70 transition hover:bg-emerald-100 hover:text-emerald-900">
          <Icon name="x" className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

/** Error message (role=alert); `action` is typically a Retry button. */
export function ErrorAlert({ children, action, className = '' }: { children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div role="alert" className={`flex animate-rise items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800 ${className}`}>
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-rose-600 text-white">
        <Icon name="alert" className="h-4 w-4" />
      </span>
      <span className="flex-1">{children}</span>
      {action}
    </div>
  );
}

/** Friendly empty state used when a list has nothing to show. */
export function EmptyState({ icon, title, children }: { icon: Parameters<typeof Icon>[0]['name']; title: string; children?: ReactNode }) {
  return (
    <div className="rounded-3xl border border-dashed border-ink-200 bg-white/60 px-6 py-16 text-center">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 ring-1 ring-brand-100">
        <Icon name={icon} className="h-7 w-7" />
      </span>
      <p className="mt-4 font-display text-lg font-bold text-ink-900">{title}</p>
      {children && <div className="mx-auto mt-1 max-w-sm text-sm text-ink-500">{children}</div>}
    </div>
  );
}
