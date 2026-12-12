import { http } from '@/common/api/http';
import { bookTickets, cancelBooking, listEventBookings, listMyBookings } from '@/modules/bookings/booking.api';
import { makeBooking } from '../../utils/fixtures';

vi.mock('@/common/api/http');
const httpMock = vi.mocked(http);
const booking = makeBooking();

beforeEach(() => {
  vi.resetAllMocks();
  httpMock.mockResolvedValue({ booking, bookings: [booking] });
});

describe('booking api', () => {
  it('books tickets for an event', async () => {
    expect(await bookTickets('e1', 3)).toEqual(booking);
    expect(httpMock).toHaveBeenCalledWith('/api/events/e1/book', { method: 'POST', body: { tickets: 3 } });
  });

  it("lists the user's bookings", async () => {
    expect(await listMyBookings()).toEqual([booking]);
    expect(httpMock).toHaveBeenCalledWith('/api/bookings/me');
  });

  it('cancels a booking', async () => {
    expect(await cancelBooking('b1')).toEqual(booking);
    expect(httpMock).toHaveBeenCalledWith('/api/bookings/b1/cancel', { method: 'POST' });
  });
});
describe('listEventBookings', () => {
  it('loads the bookings of an event with their users (admin)', async () => {
    const payload = { event: booking.event, summary: { totalBookings: 0 }, bookings: [] };
    httpMock.mockResolvedValue(payload);
    expect(await listEventBookings('e1')).toEqual(payload);
    expect(httpMock).toHaveBeenCalledWith('/api/events/e1/bookings');
  });
});
