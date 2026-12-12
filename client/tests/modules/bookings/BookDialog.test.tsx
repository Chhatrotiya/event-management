import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiError } from '@/common/api/http';
import * as bookingApi from '@/modules/bookings/booking.api';
import { BookDialog } from '@/modules/bookings/BookDialog';
import { makeEvent } from '../../utils/fixtures';

vi.mock('@/modules/bookings/booking.api');
const api = vi.mocked(bookingApi);

const event = makeEvent({ id: 'e9', price: 500, seatsAvailable: 5 });
const setup = () => {
  const onClose = vi.fn();
  const onBooked = vi.fn();
  render(<BookDialog event={event} onClose={onClose} onBooked={onBooked} />);
  return { onClose, onBooked };
};
const setTickets = async (value: string) => {
  const input = screen.getByLabelText(/number of tickets/i);
  await userEvent.clear(input);
  if (value) await userEvent.type(input, value);
};
const confirm = () => userEvent.click(screen.getByRole('button', { name: /confirm booking/i }));

beforeEach(() => vi.resetAllMocks());

describe('BookDialog', () => {
  it('is an accessible dialog titled with the event name, starting at one ticket', () => {
    setup();
    expect(screen.getByRole('dialog', { name: /book tickets for rock night/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/number of tickets/i)).toHaveValue(1);
    expect(screen.getByText(/total/i)).toHaveTextContent(/₹\s?500\.00/);
  });

  it('updates the total as the ticket count changes', async () => {
    setup();
    await setTickets('3');
    expect(screen.getByText(/total/i)).toHaveTextContent(/₹\s?1,500\.00/);
  });

  it('books the chosen number of tickets and reports the booking', async () => {
    const booking = { id: 'b1', tickets: 3 } as never;
    api.bookTickets.mockResolvedValue(booking);
    const { onBooked } = setup();
    await setTickets('3');
    await confirm();
    await waitFor(() => expect(onBooked).toHaveBeenCalledWith(booking));
    expect(api.bookTickets).toHaveBeenCalledWith('e9', 3);
  });

  it.each([
    ['0', /whole number.*at least 1/i],
    ['', /whole number.*at least 1/i],
  ])('rejects "%s" tickets without calling the API', async (value, message) => {
    setup();
    await setTickets(value);
    await confirm();
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(api.bookTickets).not.toHaveBeenCalled();
  });

  it('does not let the user go above the available seats: the count stops at the limit and says why', async () => {
    api.bookTickets.mockResolvedValue({ id: 'b1' } as never);
    const { onBooked } = setup();
    await setTickets('6');
    expect(screen.getByLabelText(/number of tickets/i)).toHaveValue(5);
    expect(screen.getByText(/only 5 seats are available/i)).toBeInTheDocument();
    expect(screen.getByText(/total/i)).toHaveTextContent(/₹\s?2,500\.00/);

    await confirm();
    await waitFor(() => expect(onBooked).toHaveBeenCalled());
    expect(api.bookTickets).toHaveBeenCalledWith('e9', 5);
  });

  it('caps absurdly long numbers too, so the total can never overflow', async () => {
    setup();
    await setTickets('50000000000000000000000000');
    expect(screen.getByLabelText(/number of tickets/i)).toHaveValue(5);
    expect(screen.getByText(/total/i)).toHaveTextContent(/₹\s?2,500\.00/);
  });

  it('only accepts whole numbers: letters, signs, exponents and decimals are ignored', async () => {
    setup();
    await setTickets('');
    await userEvent.type(screen.getByLabelText(/number of tickets/i), 'e-+.2');
    expect(screen.getByLabelText(/number of tickets/i)).toHaveValue(2);
  });

  it('clears the limit message once the count is valid again', async () => {
    setup();
    await setTickets('9');
    expect(screen.getByText(/only 5 seats are available/i)).toBeInTheDocument();
    await setTickets('3');
    expect(screen.queryByText(/only 5 seats are available/i)).not.toBeInTheDocument();
  });

  it('shows the server error and keeps the dialog open', async () => {
    api.bookTickets.mockRejectedValue(new ApiError(409, 'Only 2 seats are available'));
    const { onBooked } = setup();
    await confirm();
    expect(await screen.findByRole('alert')).toHaveTextContent('Only 2 seats are available');
    expect(onBooked).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('prevents double submission while the request is running', async () => {
    api.bookTickets.mockReturnValue(new Promise(() => undefined));
    setup();
    await confirm();
    await waitFor(() => expect(screen.getByRole('button', { name: /booking/i })).toBeDisabled());
    expect(api.bookTickets).toHaveBeenCalledTimes(1);
  });

  it('closes with the Cancel button and the Escape key', async () => {
    const { onClose } = setup();
    await userEvent.click(screen.getByRole('button', { name: /^cancel$/i }));
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
