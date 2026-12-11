import type { ReactNode } from 'react';

/** Compact, light banner at the top of a page: eyebrow, serif title, subtitle and an optional action. */
export function PageHeader({ eyebrow, title, subtitle, action }: { eyebrow: string; title: string; subtitle: string; action?: ReactNode }) {
  return (
    <header className="texture-dots-light relative overflow-hidden border-b border-brand-100 bg-linear-to-br from-brand-50 via-white to-gold-50">
      <div aria-hidden="true" className="pointer-events-none absolute -left-16 -top-20 h-56 w-56 rounded-full bg-brand-200/50 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-gold-200/60 blur-3xl" />
      <div className="relative mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-6 sm:px-6 sm:py-7">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-brand-700">{eyebrow}</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-ink-950 sm:text-3xl">{title}</h1>
          <p className="mt-1 text-sm text-ink-500">{subtitle}</p>
        </div>
        {action}
      </div>
    </header>
  );
}
