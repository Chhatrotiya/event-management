import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ApiError } from '@/common/api/http';
import * as eventApi from '@/modules/events/event.api';
import { AdminEventsPage } from '@/modules/events/AdminEventsPage';
import { pickDate } from '../../utils/datePicker';
import { makeEvent } from '../../utils/fixtures';

vi.mock('@/modules/events/event.api');
const api = vi.mocked(eventApi);

const rock = makeEvent({ id: 'e1', code: 'RK-2027', name: 'Rock Night', venue: 'City Arena', price: 500, seatsAvailable: 40 });
const tech = makeEvent({ id: 'e2', code: 'TS-1', name: 'Tech Summit', venue: 'Expo Centre', category: 'conference', seatsAvailable: 0 });
const FUTURE = '2030-05-01T18:30';

const renderPage = () =>
  render(
    <MemoryRouter>
      <AdminEventsPage />
    </MemoryRouter>,
  );
/** Opens the three-dot actions menu of an event row and returns one of its items. */
const menuItem = async (eventName: string, item: string) => {
  await userEvent.click(screen.getByRole('button', { name: `Actions for ${eventName}` }));
  return screen.getByRole('menuitem', { name: item });
};
const dialog = () => screen.getByRole('dialog');
const setDate = (value: string) => pickDate(within(dialog()).getByRole('button', { name: /date and time/i }), value);
const type = async (label: RegExp, value: string) => {
  const input = within(dialog()).getByLabelText(label);
  await userEvent.clear(input);
  if (value) await userEvent.type(input, value);
};
const fillValidForm = async () => {
  await type(/event code/i, 'NEW-1');
  await type(/^name/i, 'Jazz Evening');
  await type(/venue/i, 'Blue Hall');
  await userEvent.click(within(dialog()).getByRole('combobox', { name: /category/i }));
  await userEvent.click(screen.getByRole('option', { name: 'Theatre' }));
  await setDate(FUTURE);
  await type(/ticket price/i, '750.5');
  await type(/seats available/i, '120');
};

beforeEach(() => {
  vi.resetAllMocks();
  api.listEvents.mockResolvedValue([rock, tech]);
});

describe('AdminEventsPage - listing', () => {
  it('keeps every action in a three-dot menu, with one button per row', async () => {
    renderPage();
    const row = (await screen.findByText('Rock Night')).closest('tr') as HTMLElement;
    expect(within(row).getAllByRole('button')).toHaveLength(1);
    expect(within(row).queryByRole('button', { name: /edit|delete|add seats/i })).not.toBeInTheDocument();
    await userEvent.click(within(row).getByRole('button', { name: 'Actions for Rock Night' }));
    expect(screen.getAllByRole('menuitem').map((i) => i.textContent)).toEqual(['View details', 'Edit event', 'Add seats', 'Delete event']);
  });

  it('links every event to its details page from the menu', async () => {
    renderPage();
    await screen.findByText('Rock Night');
    expect(await menuItem('Rock Night', 'View details')).toHaveAttribute('href', '/admin/events/e1');
    await userEvent.keyboard('{Escape}');
    expect(await menuItem('Tech Summit', 'View details')).toHaveAttribute('href', '/admin/events/e2');
  });

  it('shows a table of events with code, venue, price and seats', async () => {
    renderPage();
    expect(screen.getByRole('status')).toBeInTheDocument();
    const row = (await screen.findByText('Rock Night')).closest('tr') as HTMLElement;
    expect(within(row).getByText('RK-2027')).toBeInTheDocument();
    expect(within(row).getByText('City Arena')).toBeInTheDocument();
    expect(within(row).getByText(/\u20B9\s?500\.00/)).toBeInTheDocument();
    expect(within(row).getByText('40')).toBeInTheDocument();
    expect(within((await screen.findByText('Tech Summit')).closest('tr') as HTMLElement).getByText(/sold out/i)).toBeInTheDocument();
  });

  it('shows empty and error states', async () => {
    api.listEvents.mockResolvedValueOnce([]);
    const { unmount } = renderPage();
    expect(await screen.findByText(/no upcoming events/i)).toBeInTheDocument();
    unmount();

    api.listEvents.mockRejectedValueOnce(new ApiError(500, 'Internal server error'));
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent('Internal server error');
  });
});

describe('AdminEventsPage - add event', () => {
  it('creates an event from the form and refreshes the list', async () => {
    api.createEvent.mockResolvedValue(makeEvent({ id: 'e3', name: 'Jazz Evening' }));
    renderPage();
    await screen.findByText('Rock Night');

    await userEvent.click(screen.getByRole('button', { name: /add event/i }));
    expect(screen.getByRole('dialog', { name: /add event/i })).toBeInTheDocument();
    await fillValidForm();
    await userEvent.click(within(dialog()).getByRole('button', { name: /create event/i }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(api.createEvent).toHaveBeenCalledWith({
      code: 'NEW-1',
      name: 'Jazz Evening',
      venue: 'Blue Hall',
      category: 'theatre',
      date: new Date(FUTURE).toISOString(),
      price: 750.5,
      seatsAvailable: 120,
    });
    expect(await screen.findByText(/jazz evening.*created/i)).toBeInTheDocument();
    expect(api.listEvents).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['an empty code', /event code/i, '', /event code is required/i],
    ['an empty name', /^name/i, '', /name is required/i],
    ['an empty venue', /venue/i, '', /venue is required/i],
    ['a negative price', /ticket price/i, '-5', /price must be/i],
    ['fractional seats', /seats available/i, '10.5', /seats must be a whole number/i],
  ])('rejects %s without calling the API', async (_label, field, value, message) => {
    renderPage();
    await screen.findByText('Rock Night');
    await userEvent.click(screen.getByRole('button', { name: /add event/i }));
    await fillValidForm();
    await type(field, value);
    await userEvent.click(within(dialog()).getByRole('button', { name: /create event/i }));
    expect(await within(dialog()).findByText(message)).toBeInTheDocument();
    expect(api.createEvent).not.toHaveBeenCalled();
  });

  it('rejects a date in the past', async () => {
    renderPage();
    await screen.findByText('Rock Night');
    await userEvent.click(screen.getByRole('button', { name: /add event/i }));
    await fillValidForm();
    await setDate('2020-01-01T10:00');
    await userEvent.click(within(dialog()).getByRole('button', { name: /create event/i }));
    expect(await within(dialog()).findByText(/date must be in the future/i)).toBeInTheDocument();
    expect(api.createEvent).not.toHaveBeenCalled();
  });

  it('shows the server error (duplicate code) and keeps the form open', async () => {
    api.createEvent.mockRejectedValue(new ApiError(409, 'Event code NEW-1 already exists'));
    renderPage();
    await screen.findByText('Rock Night');
    await userEvent.click(screen.getByRole('button', { name: /add event/i }));
    await fillValidForm();
    await userEvent.click(within(dialog()).getByRole('button', { name: /create event/i }));
    expect(await within(dialog()).findByRole('alert')).toHaveTextContent('Event code NEW-1 already exists');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});

describe('AdminEventsPage - edit event', () => {
  it('prefills the form, saves changes and refreshes', async () => {
    api.updateEvent.mockResolvedValue({ ...rock, name: 'Rock Night Reloaded' });
    renderPage();
    await screen.findByText('Rock Night');

    await userEvent.click((await menuItem('Rock Night', 'Edit event')));
    expect(screen.getByRole('dialog', { name: /edit event/i })).toBeInTheDocument();
    expect(within(dialog()).getByLabelText(/event code/i)).toHaveValue('RK-2027');
    expect(within(dialog()).getByLabelText(/^name/i)).toHaveValue('Rock Night');
    expect(within(dialog()).queryByLabelText(/seats available/i)).not.toBeInTheDocument(); // seats use "Add seats"

    await type(/^name/i, 'Rock Night Reloaded');
    await userEvent.click(within(dialog()).getByRole('button', { name: /save changes/i }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(api.updateEvent).toHaveBeenCalledWith('e1', expect.objectContaining({ code: 'RK-2027', name: 'Rock Night Reloaded', venue: 'City Arena', price: 500, category: 'concert' }));
    expect(api.updateEvent.mock.calls[0][1]).not.toHaveProperty('seatsAvailable');
    expect(await screen.findByText(/event updated/i)).toBeInTheDocument();
  });

  it('shows the duplicate-code error from the server', async () => {
    api.updateEvent.mockRejectedValue(new ApiError(409, 'Event code TS-1 already exists'));
    renderPage();
    await screen.findByText('Rock Night');
    await userEvent.click((await menuItem('Rock Night', 'Edit event')));
    await type(/event code/i, 'TS-1');
    await userEvent.click(within(dialog()).getByRole('button', { name: /save changes/i }));
    expect(await within(dialog()).findByRole('alert')).toHaveTextContent('Event code TS-1 already exists');
  });
});

describe('AdminEventsPage - add seats', () => {
  it('adds seats and updates the row', async () => {
    api.addSeats.mockResolvedValue({ ...rock, seatsAvailable: 90 });
    renderPage();
    await screen.findByText('Rock Night');

    await userEvent.click((await menuItem('Rock Night', 'Add seats')));
    await type(/seats to add/i, '50');
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Add seats' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(api.addSeats).toHaveBeenCalledWith('e1', 50);
    expect(within((await screen.findByText('Rock Night')).closest('tr') as HTMLElement).getByText('90')).toBeInTheDocument();
    expect(await screen.findByText(/added 50 seats to rock night/i)).toBeInTheDocument();
  });

  it.each([['0'], ['-3'], ['2.5'], ['']])('rejects "%s" seats without calling the API', async (value) => {
    renderPage();
    await screen.findByText('Rock Night');
    await userEvent.click((await menuItem('Rock Night', 'Add seats')));
    await type(/seats to add/i, value);
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Add seats' }));
    expect(await within(dialog()).findByText(/whole number.*at least 1/i)).toBeInTheDocument();
    expect(api.addSeats).not.toHaveBeenCalled();
  });
});

describe('AdminEventsPage - delete event', () => {
  it('asks for confirmation, deletes, and removes the row', async () => {
    api.deleteEvent.mockResolvedValue(undefined);
    renderPage();
    await screen.findByText('Rock Night');

    await userEvent.click((await menuItem('Rock Night', 'Delete event')));
    expect(dialog()).toHaveTextContent(/rock night/i);
    await userEvent.click(within(dialog()).getByRole('button', { name: /yes, delete/i }));

    await waitFor(() => expect(screen.queryByText('Rock Night')).not.toBeInTheDocument());
    expect(api.deleteEvent).toHaveBeenCalledWith('e1');
    expect(screen.getByText('Tech Summit')).toBeInTheDocument();
    expect(await screen.findByText(/rock night.*deleted/i)).toBeInTheDocument();
  });

  it('keeps the event when the user backs out', async () => {
    renderPage();
    await screen.findByText('Rock Night');
    await userEvent.click((await menuItem('Rock Night', 'Delete event')));
    await userEvent.click(within(dialog()).getByRole('button', { name: /keep event/i }));
    expect(api.deleteEvent).not.toHaveBeenCalled();
    expect(screen.getByText('Rock Night')).toBeInTheDocument();
  });

  it('shows the server reason when an event with bookings cannot be deleted', async () => {
    api.deleteEvent.mockRejectedValue(new ApiError(409, 'Event has bookings and cannot be deleted'));
    renderPage();
    await screen.findByText('Rock Night');
    await userEvent.click((await menuItem('Rock Night', 'Delete event')));
    await userEvent.click(within(dialog()).getByRole('button', { name: /yes, delete/i }));
    expect(await within(dialog()).findByRole('alert')).toHaveTextContent('Event has bookings and cannot be deleted');
    expect(screen.getByText('Rock Night')).toBeInTheDocument();
  });
});