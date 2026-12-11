import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ApiError } from '@/common/api/http';
import * as bookingApi from '@/modules/bookings/booking.api';
import { MyBookingsPage } from '@/modules/bookings/MyBookingsPage';
import { makeBooking } from '../../utils/fixtures';

vi.mock('@/modules/bookings/booking.api');
const api = vi.mocked(bookingApi);

const upcoming = makeBooking({ id: 'b1', tickets: 2, totalPrice: 1000 });
const cancelled = makeBooking({ id: 'b2', status: 'cancelled', canCancel: false, cancelledAt: new Date().toISOString(), event: { ...upcoming.event, id: 'e2', name: 'Tech Summit' } });
const started = makeBooking({ id: 'b3', canCancel: false, event: { ...upcoming.event, id: 'e3', name: 'Derby Day', date: new Date(Date.now() - 60_000).toISOString() } });

const renderPage = () =>
  render(
    <MemoryRouter>
      <MyBookingsPage />
    </MemoryRouter>,
  );
const cardOf = (name: string) => screen.getByRole('heading', { name }).closest('article') as HTMLElement;

beforeEach(() => {
  vi.resetAllMocks();
  api.listMyBookings.mockResolvedValue([upcoming, cancelled, started]);
});

describe('MyBookingsPage', () => {
  it('shows a loading indicator, then every booking with its details', async () => {
    renderPage();
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Rock Night' })).toBeInTheDocument();

    const card = cardOf('Rock Night');
    expect(within(card).getByText('City Arena')).toBeInTheDocument();
    expect(within(card).getByText(/2 tickets/i)).toBeInTheDocument();
    expect(within(card).getByText(/\u20B9\s?1,000\.00/)).toBeInTheDocument();
    expect(within(card).getByText('Confirmed')).toBeInTheDocument();
    expect(within(cardOf('Tech Summit')).getByText('Cancelled')).toBeInTheDocument();
  });

  it('offers Cancel only on bookings that can still be cancelled', async () => {
    renderPage();
    await screen.findByRole('heading', { name: 'Rock Night' });
    expect(within(cardOf('Rock Night')).getByRole('button', { name: 'Cancel booking' })).toBeEnabled();
    expect(within(cardOf('Tech Summit')).queryByRole('button')).not.toBeInTheDocument();
    expect(within(cardOf('Derby Day')).queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Cancel booking' })).toHaveLength(1);
  });

  it('explains why a confirmed booking can no longer be cancelled once the event started', async () => {
    renderPage();
    await screen.findByRole('heading', { name: 'Derby Day' });
    expect(within(cardOf('Derby Day')).getByText(/event has started/i)).toBeInTheDocument();
  });

  it('asks for confirmation, then cancels and shows the booking as cancelled', async () => {
    api.cancelBooking.mockResolvedValue({ ...upcoming, status: 'cancelled', canCancel: false, cancelledAt: new Date().toISOString() });
    renderPage();
    await screen.findByRole('heading', { name: 'Rock Night' });

    await userEvent.click(within(cardOf('Rock Night')).getByRole('button', { name: 'Cancel booking' }));
    expect(screen.getByRole('dialog')).toHaveTextContent(/rock night/i);
    await userEvent.click(screen.getByRole('button', { name: /yes, cancel it/i }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(api.cancelBooking).toHaveBeenCalledWith('b1');
    expect(within(cardOf('Rock Night')).getByText('Cancelled')).toBeInTheDocument();
    expect(within(cardOf('Rock Night')).queryByRole('button')).not.toBeInTheDocument();
    expect(await screen.findByText(/2 tickets were returned/i)).toBeInTheDocument();
  });

  it('keeps the booking when the user backs out of the confirmation', async () => {
    renderPage();
    await screen.findByRole('heading', { name: 'Rock Night' });
    await userEvent.click(within(cardOf('Rock Night')).getByRole('button', { name: 'Cancel booking' }));
    await userEvent.click(screen.getByRole('button', { name: /keep booking/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(api.cancelBooking).not.toHaveBeenCalled();
    expect(within(cardOf('Rock Night')).getByText('Confirmed')).toBeInTheDocument();
  });

  it('shows the server error when cancelling fails and leaves the booking unchanged', async () => {
    api.cancelBooking.mockRejectedValue(new ApiError(409, 'Event has already started; the booking can no longer be cancelled'));
    renderPage();
    await screen.findByRole('heading', { name: 'Rock Night' });
    await userEvent.click(within(cardOf('Rock Night')).getByRole('button', { name: 'Cancel booking' }));
    await userEvent.click(screen.getByRole('button', { name: /yes, cancel it/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/already started/i);
    expect(within(cardOf('Rock Night')).getByText('Confirmed')).toBeInTheDocument();
  });

  it('shows a friendly empty state with a link to browse events', async () => {
    api.listMyBookings.mockResolvedValue([]);
    renderPage();
    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /browse events/i })).toHaveAttribute('href', '/');
  });

  it('shows the error and lets the user retry', async () => {
    api.listMyBookings.mockRejectedValueOnce(new ApiError(500, 'Internal server error'));
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent('Internal server error');
    await userEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(await screen.findByRole('heading', { name: 'Rock Night' })).toBeInTheDocument();
  });
});