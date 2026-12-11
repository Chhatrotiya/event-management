import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiError } from '@/common/api/http';
import * as bookingApi from '@/modules/bookings/booking.api';
import * as eventApi from '@/modules/events/event.api';
import { EventsPage } from '@/modules/events/EventsPage';
import { makeEvent } from '../../utils/fixtures';

vi.mock('@/modules/events/event.api');
vi.mock('@/modules/bookings/booking.api');
const events = vi.mocked(eventApi);
const bookings = vi.mocked(bookingApi);

const rock = makeEvent({ id: 'e1', name: 'Rock Night', venue: 'City Arena' });
const tech = makeEvent({ id: 'e2', name: 'Tech Summit', venue: 'Expo Centre', category: 'conference' });

beforeEach(() => {
  vi.resetAllMocks();
  events.listEvents.mockResolvedValue([rock, tech]);
});

describe('EventsPage', () => {
  it('shows a loading indicator, then the upcoming events', async () => {
    render(<EventsPage />);
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Rock Night' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Tech Summit' })).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('shows a friendly empty state', async () => {
    events.listEvents.mockResolvedValue([]);
    render(<EventsPage />);
    expect(await screen.findByText(/no upcoming events/i)).toBeInTheDocument();
  });

  it('shows the error and lets the user retry', async () => {
    events.listEvents.mockRejectedValueOnce(new ApiError(500, 'Internal server error'));
    render(<EventsPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Internal server error');

    await userEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(await screen.findByRole('heading', { name: 'Rock Night' })).toBeInTheDocument();
  });

  it('searches with the filled-in filters only', async () => {
    events.searchEvents.mockResolvedValue([rock]);
    render(<EventsPage />);
    await screen.findByRole('heading', { name: 'Tech Summit' });

    await userEvent.type(screen.getByLabelText(/event name/i), 'rock');
    await userEvent.selectOptions(screen.getByLabelText(/category/i), 'concert');
    await userEvent.type(screen.getByLabelText(/max price/i), '600');
    await userEvent.click(screen.getByRole('button', { name: /^search$/i }));

    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Tech Summit' })).not.toBeInTheDocument());
    expect(events.searchEvents).toHaveBeenCalledWith({ name: 'rock', category: 'concert', maxPrice: '600' });
    expect(screen.getByRole('heading', { name: 'Rock Night' })).toBeInTheDocument();
  });

  it('supports venue and date-range filters', async () => {
    events.searchEvents.mockResolvedValue([]);
    render(<EventsPage />);
    await screen.findByRole('heading', { name: 'Rock Night' });

    await userEvent.type(screen.getByLabelText(/venue/i), 'arena');
    await userEvent.type(screen.getByLabelText(/^from/i), '2027-02-01');
    await userEvent.type(screen.getByLabelText(/^to/i), '2027-02-28');
    await userEvent.click(screen.getByRole('button', { name: /^search$/i }));

    await waitFor(() => expect(events.searchEvents).toHaveBeenCalled());
    expect(events.searchEvents).toHaveBeenCalledWith({ venue: 'arena', from: '2027-02-01', to: '2027-02-28' });
    expect(await screen.findByText(/no events match/i)).toBeInTheDocument();
  });

  it('rejects a minimum price above the maximum without calling the API', async () => {
    render(<EventsPage />);
    await screen.findByRole('heading', { name: 'Rock Night' });
    await userEvent.type(screen.getByLabelText(/min price/i), '900');
    await userEvent.type(screen.getByLabelText(/max price/i), '100');
    await userEvent.click(screen.getByRole('button', { name: /^search$/i }));
    expect(await screen.findByText(/minimum price cannot exceed/i)).toBeInTheDocument();
    expect(events.searchEvents).not.toHaveBeenCalled();
  });

  it('clears the filters and reloads the full list', async () => {
    events.searchEvents.mockResolvedValue([rock]);
    render(<EventsPage />);
    await screen.findByRole('heading', { name: 'Tech Summit' });
    await userEvent.type(screen.getByLabelText(/event name/i), 'rock');
    await userEvent.click(screen.getByRole('button', { name: /^search$/i }));
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Tech Summit' })).not.toBeInTheDocument());

    await userEvent.click(screen.getByRole('button', { name: /clear/i }));

    expect(await screen.findByRole('heading', { name: 'Tech Summit' })).toBeInTheDocument();
    expect(screen.getByLabelText(/event name/i)).toHaveValue('');
  });

  it('books tickets through the dialog, confirms, and refreshes the list', async () => {
    bookings.bookTickets.mockResolvedValue({ id: 'b1', tickets: 2, event: { name: 'Rock Night' } } as never);
    render(<EventsPage />);
    const card = (await screen.findByRole('heading', { name: 'Rock Night' })).closest('article')!;

    await userEvent.click(within(card).getByRole('button', { name: /book tickets/i }));
    const dialog = screen.getByRole('dialog');
    const input = within(dialog).getByLabelText(/number of tickets/i);
    await userEvent.clear(input);
    await userEvent.type(input, '2');
    await userEvent.click(within(dialog).getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(bookings.bookTickets).toHaveBeenCalledWith('e1', 2);
    expect(await screen.findByText(/booked 2 tickets for rock night/i)).toBeInTheDocument();
    expect(events.listEvents).toHaveBeenCalledTimes(2); // refreshed so seat counts are current
  });

  it('refreshes the list when booking fails because seats changed', async () => {
    bookings.bookTickets.mockRejectedValue(new ApiError(409, 'Only 1 seats are available'));
    render(<EventsPage />);
    const card = (await screen.findByRole('heading', { name: 'Rock Night' })).closest('article')!;
    await userEvent.click(within(card).getByRole('button', { name: /book tickets/i }));
    await userEvent.click(screen.getByRole('button', { name: /confirm booking/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Only 1 seats are available');
    await waitFor(() => expect(events.listEvents).toHaveBeenCalledTimes(2));
  });
});
