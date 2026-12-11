import type { EventCategory } from './event.types';

interface CategoryStyle {
  /** Gradient classes for the event cover. */
  cover: string;
  /** Pill classes for the category badge on light backgrounds. */
  badge: string;
  /** Dot colour for dropdown options. */
  dot: string;
}

/** One soft pastel per category (warm gold, teal, green, rose, slate) so the grid is easy to scan yet stays calm and on-palette. */
export const categoryStyles: Record<EventCategory, CategoryStyle> = {
  concert: { cover: 'from-gold-100 via-gold-50 to-rose-100', badge: 'bg-gold-100 text-gold-700 ring-gold-200', dot: 'bg-gold-500' },
  conference: { cover: 'from-brand-100 via-brand-50 to-sky-100', badge: 'bg-brand-50 text-brand-800 ring-brand-200', dot: 'bg-brand-500' },
  sports: { cover: 'from-emerald-100 via-brand-50 to-lime-100', badge: 'bg-emerald-50 text-emerald-800 ring-emerald-200', dot: 'bg-emerald-600' },
  theatre: { cover: 'from-rose-100 via-pink-50 to-rose-200', badge: 'bg-rose-50 text-rose-800 ring-rose-200', dot: 'bg-rose-600' },
  other: { cover: 'from-ink-100 via-ink-50 to-sky-100', badge: 'bg-ink-100 text-ink-700 ring-ink-200', dot: 'bg-ink-500' },
};

export const categoryLabel = (category: string): string => category.charAt(0).toUpperCase() + category.slice(1);
