import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ApiError } from '@/common/api/http';
import * as bookingApi from '@/modules/bookings/booking.api';
import { EventDetailsPage } from '@/modules/events/EventDetailsPage';
import { makeEvent, makeEventBooking } from '../../utils/fixtures';

vi.mock('@/modules/bookings/booking.api');
const api = vi.mocked(bookingApi);

const alice = makeEventBooking({ id: 'b1', tickets: 2, totalPrice: 1000, user: { id: 'u1', name: 'Alice Johnson', email: 'alice@example.com' } });
const bob = makeEventBooking({ id: 'b2', tickets: 3, totalPrice: 1500, status: 'cancelled', cancelledAt: new Date().toISOString(), user: { id: 'u2', name: 'Bob Smith', email: 'bob@example.com' } });
const summary = { totalBookings: 2, confirmedBookings: 1, cancelledBookings: 1, ticketsSold: 2, revenue: 1000 };
const payload = { event: makeEvent({ id: 'e1', name: 'Rock Night', code: 'RK-2027', seatsAvailable: 38 }), summary, bookings: [alice, bob] };

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/admin/events/e1']}>
      <Routes>
        <Route path="/admin/events" element={<p>Manage events list</p>} />
        <Route path="/admin/events/:id" element={<EventDetailsPage />} />
      </Routes>
    </MemoryRouter>,
  );
const rowOf = (name: string) => screen.getByText(name).closest('tr') as HTMLElement;

beforeEach(() => {
  vi.resetAllMocks();
  api.listEventBookings.mockResolvedValue(payload);
});

describe('EventDetailsPage', () => {
  it('loads the bookings of the event named in the URL', async () => {
    renderPage();
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 1, name: 'Rock Night' })).toBeInTheDocument();
    expect(api.listEventBookings).toHaveBeenCalledWith('e1');
    expect(screen.getByText('City Arena')).toBeInTheDocument();
    expect(screen.getByText('RK-2027')).toBeInTheDocument();
  });

  it('shows summary figures for the event', async () => {
    renderPage();
    await screen.findByRole('heading', { level: 1, name: 'Rock Night' });
    const stat = (label: string) => screen.getByText(label).closest('div') as HTMLElement;
    expect(within(stat('Tickets sold')).getByText('2')).toBeInTheDocument();
    expect(within(stat('Revenue')).getByText(/₹\s?1,000\.00/)).toBeInTheDocument();
    expect(within(stat('Bookings')).getByText('2')).toBeInTheDocument();
    expect(within(stat('Seats left')).getByText('38')).toBeInTheDocument();
  });

  it('lists who booked: name, email, tickets, total, status and date', async () => {
    renderPage();
    await screen.findByText('Alice Johnson');
    const row = rowOf('Alice Johnson');
    expect(within(row).getByText('alice@example.com')).toBeInTheDocument();
    expect(within(row).getByText('2')).toBeInTheDocument();
    expect(within(row).getByText(/₹\s?1,000\.00/)).toBeInTheDocument();
    expect(within(row).getByText('Confirmed')).toBeInTheDocument();
    expect(within(rowOf('Bob Smith')).getByText('Cancelled')).toBeInTheDocument();
  });

  it('filters the bookings by status', async () => {
    renderPage();
    await screen.findByText('Alice Johnson');
    await userEvent.click(screen.getByRole('tab', { name: /cancelled/i }));
    expect(screen.queryByText('Alice Johnson')).not.toBeInTheDocument();
    expect(screen.getByText('Bob Smith')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: /confirmed/i }));
    expect(screen.getByText('Alice Johnson')).toBeInTheDocument();
    expect(screen.queryByText('Bob Smith')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: /all/i }));
    expect(screen.getByText('Bob Smith')).toBeInTheDocument();
  });

  it('searches the bookings by user name or email', async () => {
    renderPage();
    await screen.findByText('Alice Johnson');
    await userEvent.type(screen.getByRole('searchbox', { name: /search bookings/i }), 'bob@');
    expect(screen.queryByText('Alice Johnson')).not.toBeInTheDocument();
    expect(screen.getByText('Bob Smith')).toBeInTheDocument();
    await userEvent.clear(screen.getByRole('searchbox', { name: /search bookings/i }));
    await userEvent.type(screen.getByRole('searchbox', { name: /search bookings/i }), 'zzz');
    expect(screen.getByText(/no bookings match/i)).toBeInTheDocument();
  });

  it('shows an empty state when nobody has booked yet', async () => {
    api.listEventBookings.mockResolvedValue({ ...payload, summary: { ...summary, totalBookings: 0, confirmedBookings: 0, cancelledBookings: 0, ticketsSold: 0, revenue: 0 }, bookings: [] });
    renderPage();
    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument();
  });

  it('shows an error with retry', async () => {
    api.listEventBookings.mockRejectedValueOnce(new ApiError(404, 'Event not found'));
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent('Event not found');
    await userEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(await screen.findByText('Alice Johnson')).toBeInTheDocument();
  });

  it('links back to the events list', async () => {
    renderPage();
    await screen.findByText('Alice Johnson');
    await userEvent.click(screen.getByRole('link', { name: /back to events/i }));
    expect(screen.getByText('Manage events list')).toBeInTheDocument();
  });

});
