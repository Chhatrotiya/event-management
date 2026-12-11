import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EventCard } from '@/modules/events/EventCard';
import { makeEvent } from '../../utils/fixtures';

describe('EventCard', () => {
  it('shows the key event details', () => {
    render(<EventCard event={makeEvent({ price: 1499.5, seatsAvailable: 12 })} onBook={() => undefined} />);
    expect(screen.getByRole('heading', { name: 'Rock Night' })).toBeInTheDocument();
    expect(screen.getByText('City Arena')).toBeInTheDocument();
    expect(screen.getByText(/concert/i)).toBeInTheDocument();
    expect(screen.getByText(/₹\s?1,499\.50/)).toBeInTheDocument();
    expect(screen.getByText(/12 seats left/i)).toBeInTheDocument();
  });

  it('lets the user start booking when the event is available', async () => {
    const onBook = vi.fn();
    const event = makeEvent();
    render(<EventCard event={event} onBook={onBook} />);
    const button = screen.getByRole('button', { name: /book tickets/i });
    expect(button).toBeEnabled();
    await userEvent.click(button);
    expect(onBook).toHaveBeenCalledWith(event);
  });

  it('disables the button when the event is sold out', async () => {
    const onBook = vi.fn();
    render(<EventCard event={makeEvent({ seatsAvailable: 0 })} onBook={onBook} />);
    const button = screen.getByRole('button', { name: /sold out/i });
    expect(button).toBeDisabled();
    await userEvent.click(button);
    expect(onBook).not.toHaveBeenCalled();
  });

  it('disables the button when the event has already started', () => {
    render(<EventCard event={makeEvent({ date: new Date(Date.now() - 60_000).toISOString() })} onBook={() => undefined} />);
    expect(screen.getByRole('button', { name: /already started/i })).toBeDisabled();
  });

  it('uses singular wording for one seat', () => {
    render(<EventCard event={makeEvent({ seatsAvailable: 1 })} onBook={() => undefined} />);
    expect(screen.getByText(/1 seat left/i)).toBeInTheDocument();
  });
});
