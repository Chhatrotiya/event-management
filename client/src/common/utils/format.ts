const priceFormat = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });

export const formatPrice = (amount: number): string => priceFormat.format(amount);

/** e.g. "15 Jan 2027, 5:30 pm" in the visitor's own time zone. */
export const formatDateTime = (iso: string): string =>
  new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
