import { useState, type FormEvent } from 'react';
import { Button } from '@/common/components/Button';
import { DatePicker } from '@/common/components/DatePicker';
import { Icon } from '@/common/components/Icon';
import { Modal } from '@/common/components/Modal';
import { Select, type SelectOption } from '@/common/components/Select';
import { TextField } from '@/common/components/TextField';
import { categoryLabel, categoryStyles } from './categoryStyle';
import { EVENT_CATEGORIES } from './event.types';
import type { PanelFilters } from './event.search';

const EMPTY: Required<PanelFilters> = { category: '', minPrice: '', maxPrice: '', from: '', to: '' };

const CATEGORY_OPTIONS: SelectOption[] = [
  { value: '', label: 'All categories' },
  ...EVENT_CATEGORIES.map((c) => ({ value: c, label: categoryLabel(c), dot: categoryStyles[c].dot })),
];

interface EventFiltersProps {
  /** Filters currently applied; the panel opens pre-filled with them. */
  value: PanelFilters;
  onApply: (filters: PanelFilters) => void;
  onClose: () => void;
}

/** Side panel with the detailed filters: category, price range and date range. Empty fields are not sent. */
export function EventFilters({ value, onApply, onClose }: EventFiltersProps) {
  const [values, setValues] = useState<Required<PanelFilters>>({ ...EMPTY, ...value });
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
    onApply(Object.fromEntries(Object.entries(values).filter(([, v]) => v.trim() !== '')) as PanelFilters);
  };

  const reset = () => {
    setValues(EMPTY);
    setError('');
    onApply({});
  };

  return (
    <Modal title="Filters" description="Narrow down events by category, price and date." placement="right" onClose={onClose}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-5">
        <Select label="Category" value={values.category} options={CATEGORY_OPTIONS} onChange={(category) => setValues({ ...values, category })} />

        <fieldset>
          <legend className="mb-1.5 flex items-center gap-1.5 text-[13px] font-semibold text-ink-700">
            <Icon name="rupee" className="h-3.5 w-3.5 text-brand-600" />
            Price range
          </legend>
          <div className="grid grid-cols-2 gap-3">
            <TextField label="Min price" type="number" min={0} value={values.minPrice} onChange={set('minPrice')} placeholder="0" />
            <TextField label="Max price" type="number" min={0} value={values.maxPrice} onChange={set('maxPrice')} placeholder="Any" />
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-1.5 flex items-center gap-1.5 text-[13px] font-semibold text-ink-700">
            <Icon name="calendar" className="h-3.5 w-3.5 text-brand-600" />
            Date range
          </legend>
          <div className="grid grid-cols-2 gap-3">
            <DatePicker label="From" value={values.from} onChange={(from) => setValues({ ...values, from })} />
            <DatePicker label="To" value={values.to} onChange={(to) => setValues({ ...values, to })} />
          </div>
        </fieldset>

        {error && (
          <p className="flex items-center gap-2 rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700">
            <Icon name="alert" />
            {error}
          </p>
        )}

        <div className="mt-2 flex gap-2 border-t border-ink-100 pt-4">
          <Button type="button" variant="secondary" onClick={reset}>
            Reset all
          </Button>
          <Button type="submit" className="flex-1">
            Show events
          </Button>
        </div>
      </form>
    </Modal>
  );
}
