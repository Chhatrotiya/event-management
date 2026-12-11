import { addMonths, displayDateValue, formatDateValue, monthGrid, parseDateValue } from '@/common/utils/date';

describe('date utils', () => {
  it('parses date and date-time values', () => {
    expect(parseDateValue('2027-03-09')).toEqual({ year: 2027, month: 2, day: 9, hour: 0, minute: 0 });
    expect(parseDateValue('2027-03-09T17:05')).toEqual({ year: 2027, month: 2, day: 9, hour: 17, minute: 5 });
  });

  it('rejects empty, malformed and impossible dates', () => {
    expect(parseDateValue('')).toBeNull();
    expect(parseDateValue('tomorrow')).toBeNull();
    expect(parseDateValue('2027-02-31')).toBeNull();
  });

  it('formats back to the input value formats', () => {
    const parts = { year: 2027, month: 2, day: 9, hour: 7, minute: 5 };
    expect(formatDateValue(parts, false)).toBe('2027-03-09');
    expect(formatDateValue(parts, true)).toBe('2027-03-09T07:05');
  });

  it('clamps the day when moving months', () => {
    expect(addMonths(new Date(2027, 0, 31), 1)).toEqual(new Date(2027, 1, 28));
    expect(addMonths(new Date(2028, 0, 31), 1)).toEqual(new Date(2028, 1, 29));
    expect(addMonths(new Date(2027, 0, 15), -1)).toEqual(new Date(2026, 11, 15));
  });

  it('builds six Sunday-first weeks around the month', () => {
    const grid = monthGrid(new Date(2027, 1, 10)); // Feb 2027 starts on a Monday
    expect(grid).toHaveLength(42);
    expect(grid[0]).toEqual(new Date(2027, 0, 31));
    expect(grid[0].getDay()).toBe(0);
    expect(grid.filter((d) => d.getMonth() === 1)).toHaveLength(28);
  });

  it('displays friendly text', () => {
    expect(displayDateValue({ year: 2027, month: 0, day: 15, hour: 0, minute: 0 }, false)).toBe('15 Jan 2027');
    expect(displayDateValue({ year: 2027, month: 0, day: 15, hour: 17, minute: 30 }, true)).toMatch(/^15 Jan 2027, 5:30\s?pm$/i);
  });
});
