import { formatDateTime, formatPrice } from '@/common/utils/format';

describe('formatPrice', () => {
  it('formats rupees with grouping and two decimals', () => {
    expect(formatPrice(1499.5)).toMatch(/?\s?1,499\.50/);
    expect(formatPrice(0)).toMatch(/?\s?0\.00/);
  });
});

describe('formatDateTime', () => {
  it('includes the day, month, year and time', () => {
    const text = formatDateTime('2027-01-15T12:00:00.000Z');
    expect(text).toMatch(/2027/);
    expect(text).toMatch(/Jan/);
    expect(text).toMatch(/\d{1,2}:\d{2}/);
  });
});
