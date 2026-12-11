import { countFilters, matchesQuery } from '@/modules/events/event.search';
import { makeEvent } from '../../utils/fixtures';

describe('matchesQuery', () => {
  const event = makeEvent({ name: 'Rock Night', venue: 'City Arena, Ahmedabad', code: 'RK-2027' });

  it('matches everything for an empty or blank query', () => {
    expect(matchesQuery(event, '')).toBe(true);
    expect(matchesQuery(event, '   ')).toBe(true);
  });

  it('matches the name, the venue/city or the code, ignoring case', () => {
    expect(matchesQuery(event, 'rock')).toBe(true);
    expect(matchesQuery(event, 'AHMEDABAD')).toBe(true);
    expect(matchesQuery(event, 'rk-20')).toBe(true);
  });

  it('does not match unrelated text', () => {
    expect(matchesQuery(event, 'jazz')).toBe(false);
  });
});

describe('countFilters', () => {
  it('counts each filter group once', () => {
    expect(countFilters({})).toBe(0);
    expect(countFilters({ category: 'concert', minPrice: '10', maxPrice: '20', from: '2027-01-01' })).toBe(3);
    expect(countFilters({ maxPrice: '50' })).toBe(1);
  });
});
