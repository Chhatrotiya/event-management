import type { ReactNode } from 'react';
import { Icon } from '@/common/components/Icon';
import { LogoMark, Wordmark } from '@/common/components/Logo';

const perks = [
  { icon: 'search', text: 'Search events by name, venue, price and date' },
  { icon: 'ticket', text: 'Book seats in seconds, cancel while there is time' },
  { icon: 'calendar', text: 'Keep every booking in one tidy place' },
] as const;

/** Split-screen shell for the login and register pages: brand story on the left, the form on the right. */
export function AuthCard({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <main className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <aside className="texture-dots relative hidden flex-col justify-between overflow-hidden bg-linear-to-br from-brand-600 via-brand-500 to-brand-400 p-12 text-white lg:flex">
        <div aria-hidden="true" className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-white/20 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 right-0 h-96 w-96 rounded-full bg-gold-300/40 blur-3xl" />
        <div className="relative flex items-center gap-2.5">
          <LogoMark className="h-10 w-10" />
          <Wordmark size="text-2xl" />
        </div>
        <div className="relative max-w-md">
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-gold-200">Live experiences</p>
          <h2 className="mt-4 font-display text-5xl font-bold leading-[1.1]">Your next unforgettable night starts here.</h2>
          <ul className="mt-10 space-y-4">
            {perks.map((perk) => (
              <li key={perk.text} className="flex items-center gap-3.5 text-white/90">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-gold-200 ring-1 ring-white/20">
                  <Icon name={perk.icon} className="h-5 w-5" />
                </span>
                {perk.text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-white/70">Concerts, conferences, sports and theatre, all in one place.</p>
      </aside>

      <section className="flex items-center justify-center bg-paper px-4 py-10 sm:px-8">
        <div className="w-full max-w-md animate-rise">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <LogoMark />
            <Wordmark className="text-ink-950" />
          </div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-brand-700">Eventful</p>
          <h1 className="mt-2 font-display text-4xl font-bold leading-tight text-ink-950">{title}</h1>
          <p className="mb-8 mt-2 text-ink-500">{subtitle}</p>
          <div className="rounded-3xl bg-white p-6 shadow-card ring-1 ring-ink-100 sm:p-8">{children}</div>
        </div>
      </section>
    </main>
  );
}
