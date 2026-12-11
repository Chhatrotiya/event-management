export function Spinner({ label = 'Loading', fullScreen = false }: { label?: string; fullScreen?: boolean }) {
  return (
    <div role="status" aria-label={label} className={`flex flex-col items-center justify-center gap-3 ${fullScreen ? 'min-h-screen' : 'py-16'}`}>
      <span className="h-10 w-10 animate-spin rounded-full border-[3px] border-brand-100 border-t-brand-600" />
      <span className="text-xs font-semibold uppercase tracking-widest text-ink-400">{label}</span>
    </div>
  );
}

/** Placeholder cards shown while the event list loads. */
export function CardSkeletons({ label = 'Loading', count = 6 }: { label?: string; count?: number }) {
  return (
    <div role="status" aria-label={label} className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      <span className="sr-only">{label}</span>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="animate-shimmer overflow-hidden rounded-3xl bg-white shadow-card ring-1 ring-ink-100">
          <div className="h-36 bg-ink-100" />
          <div className="space-y-3 p-5">
            <div className="h-5 w-3/4 rounded-md bg-ink-100" />
            <div className="h-3 w-1/2 rounded-md bg-ink-100" />
            <div className="h-3 w-2/3 rounded-md bg-ink-100" />
            <div className="h-10 rounded-xl bg-ink-100" />
          </div>
        </div>
      ))}
    </div>
  );
}
