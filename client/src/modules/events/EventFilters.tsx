import { useState, type FormEvent } from 'react';
import { Button } from '@/common/components/Button';
import { TextField } from '@/common/components/TextField';
import { EVENT_CATEGORIES, type SearchFilters } from './event.types';

const EMPTY: Required<SearchFilters> = { name: '', venue: '', category: '', minPrice: '', maxPrice: '', from: '', to: '' };

interface EventFiltersProps {
  onSearch: (filters: SearchFilters) => void;
  onClear: () => void;
  disabled?: boolean;
}

/** Search form: name, venue, category, price range and date range. Empty fields are not sent. */
export function EventFilters({ onSearch, onClear, disabled }: EventFiltersProps) {
  const [values, setValues] = useState(EMPTY);
  const [error, setError] = useState('');
  const set = (key: keyof typeof EMPTY) => (e: { target: { value: string } }) => setValues({ ...values, [key]: e.target.value });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (values.minPrice && values.maxPrice && Number(values.minPrice) > Number(values.maxPrice)) {
      setError('Minimum price cannot exceed maximum price');
      return;
    }
    if (values.from && values.to && values.from > values.to) {
      setError('The "From" date cannot be after the "To" date');
      return;
    }
    setError('');
    onSearch(Object.fromEntries(Object.entries(values).filter(([, v]) => v.trim() !== '')) as SearchFilters);
  };

  const clear = () => {
    setValues(EMPTY);
    setError('');
    onClear();
  };

  return (
    <form onSubmit={submit} noValidate className="rounded-2xl bg-white p-5 shadow-md ring-1 ring-slate-200">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <TextField label="Event name" value={values.name} onChange={set('name')} placeholder="e.g. Rock" />
        <TextField label="Venue" value={values.venue} onChange={set('venue')} placeholder="e.g. City Arena" />
        <div>
          <label htmlFor="filter-category" className="mb-1 block text-sm font-medium text-slate-700">
            Category
          </label>
          <select id="filter-category" value={values.category} onChange={set('category')} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 capitalize shadow-sm outline-none focus:ring-2 focus:ring-indigo-500">
            <option value="">All categories</option>
            {EVENT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Min price" type="number" min={0} value={values.minPrice} onChange={set('minPrice')} />
          <TextField label="Max price" type="number" min={0} value={values.maxPrice} onChange={set('maxPrice')} />
        </div>
        <TextField label="From" type="date" value={values.from} onChange={set('from')} />
        <TextField label="To" type="date" value={values.to} onChange={set('to')} />
        <div className="flex items-end gap-2 sm:col-span-2">
          <Button type="submit" disabled={disabled}>
            Search
          </Button>
          <Button type="button" variant="secondary" onClick={clear}>
            Clear
          </Button>
        </div>
      </div>
      {error && <p className="mt-3 text-sm font-medium text-red-600">{error}</p>}
    </form>
  );
}
