import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiError } from '@/common/api/http';
import { AddSeatsDialog } from '@/modules/events/AddSeatsDialog';
import * as eventApi from '@/modules/events/event.api';
import { makeEvent } from '../../utils/fixtures';

vi.mock('@/modules/events/event.api');
const api = vi.mocked(eventApi);

describe('AddSeatsDialog', () => {
  it('shows the server error and stays open when adding seats fails', async () => {
    api.addSeats.mockRejectedValue(new ApiError(404, 'Event not found'));
    const onAdded = vi.fn();
    render(<AddSeatsDialog event={makeEvent({ seatsAvailable: 7 })} onAdded={onAdded} onClose={() => undefined} />);

    expect(screen.getByText(/currently 7 seats available/i)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/seats to add/i), '10');
    await userEvent.click(screen.getByRole('button', { name: 'Add seats' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Event not found');
    expect(onAdded).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Add seats' })).toBeEnabled();
  });
});