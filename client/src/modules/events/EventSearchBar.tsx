import { Icon } from '@/common/components/Icon';

interface EventSearchBarProps {
  query: string;
  onQueryChange: (query: string) => void;
  onOpenFilters: () => void;
  /** Number of filters applied in the panel; shown as a badge. */
  activeFilters: number;
}

/** One live search box (event name or city) with a Filters button that opens the detailed filter panel. */
export function EventSearchBar({ query, onQueryChange, onOpenFilters, activeFilters }: EventSearchBarProps) {
  return (
    <div role="search" className="flex items-center gap-1.5 rounded-2xl bg-white p-1.5 shadow-lift ring-1 ring-ink-100 transition focus-within:ring-2 focus-within:ring-brand-500/50">
      <div className="relative flex-1">
        <Icon name="search" className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-brand-600" />
        <input
          type="search"
          aria-label="Search events"
          autoComplete="off"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Search by event name or city..."
          className="w-full rounded-xl bg-transparent py-3 pl-12 pr-10 text-[15px] text-ink-900 outline-none placeholder:text-ink-400 [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => onQueryChange('')}
            className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-lg p-1.5 text-ink-400 transition hover:bg-ink-100 hover:text-ink-700"
          >
            <Icon name="x" className="h-4 w-4" />
          </button>
        )}
      </div>
      <button
        type="button"
        onClick={onOpenFilters}
        className={`relative flex cursor-pointer items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
          activeFilters > 0 ? 'bg-brand-600 text-white shadow-sm hover:bg-brand-700' : 'bg-brand-50 text-brand-800 hover:bg-brand-100'
        }`}
      >
        <Icon name="filter" />
        Filters
        {activeFilters > 0 && (
          <span aria-label={`${activeFilters} active`} className="flex h-5 min-w-5 items-center justify-center rounded-full bg-gold-400 px-1 text-[11px] font-extrabold text-ink-950">
            {activeFilters}
          </span>
        )}
      </button>
    </div>
  );
}
