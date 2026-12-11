import { http } from '@/common/api/http';
import { addSeats, createEvent, deleteEvent, listEvents, searchEvents, updateEvent } from '@/modules/events/event.api';
import { makeEvent } from '../../utils/fixtures';

vi.mock('@/common/api/http');
const httpMock = vi.mocked(http);
const event = makeEvent();

beforeEach(() => {
  vi.resetAllMocks();
  httpMock.mockResolvedValue({ events: [event], event });
});

describe('event api', () => {
  it('lists upcoming events', async () => {
    expect(await listEvents()).toEqual([event]);
    expect(httpMock).toHaveBeenCalledWith('/api/events');
  });

  describe('searchEvents', () => {
    const queryOf = () => new URL(httpMock.mock.calls[0][0] as string, 'http://localhost').searchParams;

    it('sends only the filters that have a value', async () => {
      await searchEvents({ name: 'rock', venue: '', category: 'concert', minPrice: '100' });
      const query = queryOf();
      expect(query.get('name')).toBe('rock');
      expect(query.get('category')).toBe('concert');
      expect(query.get('minPrice')).toBe('100');
      expect(query.has('venue')).toBe(false);
    });

    it('makes the date range inclusive: start of the From day to the end of the To day', async () => {
      await searchEvents({ from: '2027-02-01', to: '2027-02-28' });
      const query = queryOf();
      expect(query.get('from')).toBe(new Date('2027-02-01T00:00:00').toISOString());
      expect(query.get('to')).toBe(new Date('2027-02-28T23:59:59.999').toISOString());
    });

    it('returns the matching events', async () => {
      expect(await searchEvents({ name: 'x' })).toEqual([event]);
    });
  });

  describe('admin calls', () => {
    it('creates an event with POST', async () => {
      const input = { code: 'A', name: 'N', venue: 'V', category: 'concert' as const, date: '2030-01-01T00:00:00.000Z', price: 1, seatsAvailable: 5 };
      expect(await createEvent(input)).toEqual(event);
      expect(httpMock).toHaveBeenCalledWith('/api/events', { method: 'POST', body: input });
    });

    it('updates an event with PUT', async () => {
      expect(await updateEvent('e1', { name: 'New' })).toEqual(event);
      expect(httpMock).toHaveBeenCalledWith('/api/events/e1', { method: 'PUT', body: { name: 'New' } });
    });

    it('deletes an event with DELETE', async () => {
      await deleteEvent('e1');
      expect(httpMock).toHaveBeenCalledWith('/api/events/e1', { method: 'DELETE' });
    });

    it('adds seats with POST', async () => {
      expect(await addSeats('e1', 50)).toEqual(event);
      expect(httpMock).toHaveBeenCalledWith('/api/events/e1/add-seats', { method: 'POST', body: { seats: 50 } });
    });
  });
});