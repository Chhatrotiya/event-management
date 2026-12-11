import { getAvailability } from '@/modules/events/event.availability';
import { makeEvent } from '../../utils/fixtures';

describe('getAvailability', () => {
  const now = new Date('2027-01-01T10:00:00Z');

  it('is bookable for an upcoming event with seats', () => {
    expect(getAvailability(makeEvent({ date: '2027-01-02T10:00:00Z', seatsAvailable: 3 }), now)).toMatchObject({ state: 'available', canBook: true });
  });

  it('is sold out when no seats remain', () => {
    expect(getAvailability(makeEvent({ date: '2027-01-02T10:00:00Z', seatsAvailable: 0 }), now)).toMatchObject({ state: 'sold-out', canBook: false });
  });

  it('has started once the start time has passed (even with seats left)', () => {
    expect(getAvailability(makeEvent({ date: '2027-01-01T09:59:59Z', seatsAvailable: 10 }), now)).toMatchObject({ state: 'started', canBook: false });
  });

  it('counts the exact start moment as started, matching the server rule', () => {
    expect(getAvailability(makeEvent({ date: now.toISOString() }), now).canBook).toBe(false);
  });

  it('reports started before sold out when both apply', () => {
    expect(getAvailability(makeEvent({ date: '2026-12-31T00:00:00Z', seatsAvailable: 0 }), now).state).toBe('started');
  });
});
