import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useAnchoredPopover } from '@/common/hooks/useAnchoredPopover';
import { Icon, type IconName } from './Icon';

export interface ActionMenuItem {
  label: string;
  icon: IconName;
  /** Runs when chosen. Give `to` instead for navigation. */
  onSelect?: () => void;
  to?: string;
  danger?: boolean;
}

/**
 * Three-dot "more actions" button that opens a menu. The menu is portalled to <body> (never clipped by
 * a scrolling table) and follows the ARIA menu pattern: arrows, Home/End, Enter, Escape and Tab.
 */
export function ActionMenu({ label, items }: { label: string; items: ActionMenuItem[] }) {
  const id = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  const close = useCallback((refocus = true) => {
    setOpen(false);
    if (refocus) triggerRef.current?.focus();
  }, []);

  const position = useAnchoredPopover({ open, triggerRef, popoverRef: menuRef, onDismiss: () => close(false), estimatedHeight: items.length * 40 + 12, minWidth: 208 });

  const itemEls = () => Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);

  // Move focus into the menu as soon as it is placed.
  useEffect(() => {
    if (open && position) itemEls()[0]?.focus();
    // Only when the menu first appears, not on every reposition (scroll/resize).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, position === null]);

  const onMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const els = itemEls();
    const at = els.indexOf(document.activeElement as HTMLElement);
    const go = (index: number) => {
      event.preventDefault();
      els[(index + els.length) % els.length]?.focus();
    };
    switch (event.key) {
      case 'ArrowDown':
        return go(at + 1);
      case 'ArrowUp':
        return go(at - 1);
      case 'Home':
        return go(0);
      case 'End':
        return go(els.length - 1);
      case 'Escape':
        // Close only the menu, not a dialog that may contain it.
        event.preventDefault();
        event.nativeEvent.stopPropagation();
        return close();
      case 'Tab':
        return close(false);
    }
  };

  const itemClass = (danger?: boolean) =>
    `flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium outline-none transition-colors ${
      danger ? 'text-rose-700 hover:bg-rose-50 focus-visible:bg-rose-50' : 'text-ink-700 hover:bg-brand-50 hover:text-brand-900 focus-visible:bg-brand-50 focus-visible:text-brand-900'
    }`;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => (open ? close() : setOpen(true))}
        className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-ink-500 transition hover:bg-ink-100 hover:text-ink-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${open ? 'bg-ink-100 text-ink-900' : ''}`}
      >
        <Icon name="moreVertical" className="h-5 w-5" strokeWidth={2.4} />
      </button>

      {open &&
        position &&
        createPortal(
          <div
            ref={menuRef}
            id={id}
            role="menu"
            aria-label={label}
            onKeyDown={onMenuKeyDown}
            style={{ left: position.left, width: position.width, top: position.top, bottom: position.bottom }}
            className="fixed z-[70] animate-pop rounded-2xl border border-ink-100 bg-white p-1.5 shadow-pop ring-1 ring-ink-950/5"
          >
            {items.map((item, index) => {
              const content = (
                <>
                  <Icon name={item.icon} className={`h-4 w-4 shrink-0 ${item.danger ? 'text-rose-600' : 'text-ink-400'}`} />
                  {item.label}
                </>
              );
              return item.to ? (
                <Link key={index} to={item.to} role="menuitem" tabIndex={-1} onClick={() => close(false)} className={itemClass(item.danger)}>
                  {content}
                </Link>
              ) : (
                <button
                  key={index}
                  type="button"
                  role="menuitem"
                  tabIndex={-1}
                  onClick={() => {
                    close();
                    item.onSelect?.();
                  }}
                  className={itemClass(item.danger)}
                >
                  {content}
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </>
  );
}
