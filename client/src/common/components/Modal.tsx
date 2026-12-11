import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Icon } from './Icon';

interface ModalProps {
  title: string;
  /** Optional line under the title. */
  description?: string;
  /** `right` slides in as a side panel (used for filters). */
  placement?: 'center' | 'right';
  onClose: () => void;
  children: ReactNode;
}

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/**
 * Accessible modal: labelled dialog, closes on Escape or a click on the backdrop, keeps Tab inside
 * the dialog, locks page scroll and hands focus back to whatever opened it.
 */
export function Modal({ title, description, placement = 'center', onClose, children }: ModalProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    // Respect an autoFocus field; otherwise start on the first control.
    if (panel && !panel.contains(document.activeElement)) (panel.querySelector<HTMLElement>('form') ?? panel).querySelector<HTMLElement>(FOCUSABLE)?.focus();

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') return onCloseRef.current();
      if (event.key !== 'Tab' || !panel) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      opener?.focus?.();
    };
  }, []);

  return (
    <div
      className={`fixed inset-0 z-50 flex animate-fade bg-ink-950/40 backdrop-blur-sm ${placement === 'right' ? 'justify-end' : 'items-end justify-center sm:items-center sm:p-4'}`}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`scroll-thin relative w-full max-w-md overflow-y-auto bg-white shadow-pop ring-1 ring-ink-950/5 ${placement === 'right' ? 'h-full animate-slide sm:rounded-l-3xl' : 'max-h-[92vh] animate-rise rounded-t-3xl sm:rounded-3xl'}`}
      >
        <div className="h-1.5 bg-linear-to-r from-brand-600 via-brand-400 to-gold-400" />
        <div className="p-6 sm:p-7">
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <h2 id={titleId} className="font-display text-xl font-bold leading-snug text-ink-950">
                {title}
              </h2>
              {description && <p className="mt-1 text-sm text-ink-500">{description}</p>}
            </div>
            <button
              type="button"
              aria-label="Close dialog"
              onClick={onClose}
              className="-mr-2 -mt-1 cursor-pointer rounded-lg p-2 text-ink-400 transition hover:bg-ink-100 hover:text-ink-700"
            >
              <Icon name="x" className="h-5 w-5" />
            </button>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
