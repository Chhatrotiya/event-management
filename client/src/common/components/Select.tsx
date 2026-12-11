import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { useAnchoredPopover } from '@/common/hooks/useAnchoredPopover';
import { Icon } from './Icon';

export interface SelectOption {
  value: string;
  label: string;
  /** Small coloured dot shown before the label (Tailwind background class). */
  dot?: string;
}

interface SelectProps {
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  error?: string;
  className?: string;
}

/**
 * Styled replacement for the native <select>: a labelled combobox that opens a listbox popover.
 * The popover is portalled to <body> so it is never clipped by a dialog, and supports full keyboard use
 * (arrows, Home/End, Enter/Space, Escape, type-to-jump).
 */
export function Select({ label, value, options, onChange, error, className = '' }: SelectProps) {
  const id = useId();
  const listId = `${id}-list`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const typeahead = useRef({ text: '', at: 0 });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const selectedIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  const selected = options.find((o) => o.value === value);

  const openList = () => {
    setActive(selectedIndex);
    setOpen(true);
  };
  const close = useCallback((refocus = true) => {
    setOpen(false);
    if (refocus) triggerRef.current?.focus();
  }, []);
  const choose = (index: number) => {
    onChange(options[index].value);
    close();
  };

  const position = useAnchoredPopover({ open, triggerRef, popoverRef: listRef, onDismiss: () => close(false), estimatedHeight: options.length * 44 + 12 });

  useEffect(() => {
    if (open) listRef.current?.children[active]?.scrollIntoView?.({ block: 'nearest' });
  }, [open, active]);

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const last = options.length - 1;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
        event.preventDefault();
        openList();
      }
      return;
    }
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        setActive((i) => Math.min(i + 1, last));
        break;
      case 'ArrowUp':
        event.preventDefault();
        setActive((i) => Math.max(i - 1, 0));
        break;
      case 'Home':
        event.preventDefault();
        setActive(0);
        break;
      case 'End':
        event.preventDefault();
        setActive(last);
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        choose(active);
        break;
      case 'Escape':
        // Close only the list, not the dialog that may contain it.
        event.preventDefault();
        event.nativeEvent.stopPropagation();
        close();
        break;
      case 'Tab':
        close(false);
        break;
      default:
        if (event.key.length === 1 && !event.ctrlKey && !event.metaKey) {
          const now = Date.now();
          const buffer = now - typeahead.current.at > 600 ? event.key : typeahead.current.text + event.key;
          typeahead.current = { text: buffer, at: now };
          const hit = options.findIndex((o) => o.label.toLowerCase().startsWith(buffer.toLowerCase()));
          if (hit >= 0) setActive(hit);
        }
    }
  };

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-semibold text-ink-700">
        {label}
      </label>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${id}-opt-${active}` : undefined}
        aria-invalid={error ? true : undefined}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onKeyDown}
        className={`group flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border bg-white px-3.5 py-2.5 text-left text-sm text-ink-900 shadow-sm outline-none transition hover:border-ink-300 focus-visible:border-brand-500 focus-visible:ring-4 focus-visible:ring-brand-500/15 ${
          open ? 'border-brand-500 ring-4 ring-brand-500/15' : error ? 'border-rose-400' : 'border-ink-200'
        }`}
      >
        <span className="flex min-w-0 items-center gap-2">
          {selected?.dot && <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${selected.dot}`} />}
          <span className="truncate">{selected?.label ?? ''}</span>
        </span>
        <Icon name="chevronDown" className={`h-4 w-4 text-ink-400 transition-transform duration-200 group-hover:text-ink-600 ${open ? 'rotate-180 text-brand-600' : ''}`} />
      </button>
      {error && <p className="mt-1.5 text-xs font-medium text-rose-600">{error}</p>}

      {open &&
        position &&
        createPortal(
          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            aria-label={label}
            style={{ left: position.left, width: position.width, top: position.top, bottom: position.bottom, maxHeight: position.maxHeight }}
            className="scroll-thin fixed z-[70] animate-pop overflow-y-auto rounded-2xl border border-ink-100 bg-white p-1.5 shadow-pop ring-1 ring-ink-950/5"
          >
            {options.map((option, index) => {
              const isSelected = option.value === value;
              return (
                <li
                  key={option.value}
                  id={`${id}-opt-${index}`}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setActive(index)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(index)}
                  className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${
                    index === active ? 'bg-brand-50 text-brand-900' : 'text-ink-700'
                  } ${isSelected ? 'font-semibold' : ''}`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    {option.dot && <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${option.dot}`} />}
                    <span className="truncate">{option.label}</span>
                  </span>
                  {isSelected && <Icon name="check" className="h-4 w-4 text-brand-600" />}
                </li>
              );
            })}
          </ul>,
          document.body,
        )}
    </div>
  );
}
