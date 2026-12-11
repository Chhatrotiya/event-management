import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import App from '@/App';
import * as authApi from '@/modules/auth/auth.api';
import * as bookingApi from '@/modules/bookings/booking.api';
import * as eventApi from '@/modules/events/event.api';
import { adminUser, aliceUser, makeBooking, makeEvent } from './utils/fixtures';

vi.mock('@/modules/auth/auth.api');
vi.mock('@/modules/events/event.api');
vi.mock('@/modules/bookings/booking.api');
const auth = vi.mocked(authApi);
const events = vi.mocked(eventApi);
const bookings = vi.mocked(bookingApi);

const renderAt = (route: string) =>
  render(
    <MemoryRouter initialEntries={[route]}>
      <App />
    </MemoryRouter>,
  );
// The session lives in httpOnly cookies the page cannot see; the app learns who is signed in from /me.
const signInAs = (user: typeof aliceUser) => {
  auth.me.mockResolvedValue(user);
};
const nav = () => screen.getByRole('navigation');

beforeEach(() => {
  vi.resetAllMocks();
  auth.me.mockRejectedValue(new Error('401')); // anonymous unless a test signs in
  events.listEvents.mockResolvedValue([makeEvent({ name: 'Rock Night' })]);
  bookings.listMyBookings.mockResolvedValue([makeBooking()]);
  auth.logout.mockResolvedValue(undefined);
});

describe('App routing and guards', () => {
  it.each([['/'], ['/bookings'], ['/admin/events']])('sends anonymous visitors from %s to the login page', async (route) => {
    renderAt(route);
    expect(await screen.findByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
  });

  it('lets anonymous visitors open the register page', async () => {
    renderAt('/register');
    expect(await screen.findByRole('heading', { name: /create your account/i })).toBeInTheDocument();
  });

  it('shows the events page to a signed-in user', async () => {
    signInAs(aliceUser);
    renderAt('/');
    expect(await screen.findByRole('heading', { name: 'Upcoming events' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Rock Night' })).toBeInTheDocument();
  });

  it('redirects a signed-in user away from the login and register pages', async () => {
    signInAs(aliceUser);
    renderAt('/login');
    expect(await screen.findByRole('heading', { name: 'Upcoming events' })).toBeInTheDocument();
  });

  it('keeps regular users out of the admin page', async () => {
    signInAs(aliceUser);
    renderAt('/admin/events');
    expect(await screen.findByRole('heading', { name: 'Upcoming events' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Manage events' })).not.toBeInTheDocument();
  });

  it('lets admins open the admin page', async () => {
    signInAs(adminUser);
    renderAt('/admin/events');
    expect(await screen.findByRole('heading', { name: 'Manage events' })).toBeInTheDocument();
  });

  it('shows a not-found page with a way back', async () => {
    signInAs(aliceUser);
    renderAt('/no/such/page');
    expect(await screen.findByRole('heading', { name: /page not found/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /go home/i })).toHaveAttribute('href', '/');
  });

  it('returns to the page the visitor originally asked for after signing in', async () => {
    auth.login.mockResolvedValue({ user: aliceUser });
    renderAt('/bookings');
    await userEvent.type(await screen.findByLabelText(/email/i), 'alice@example.com');
    await userEvent.type(screen.getByLabelText(/^password$/i), 'Passw0rd!');
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByRole('heading', { name: 'My bookings' })).toBeInTheDocument();
  });
});

describe('Navbar', () => {
  it('shows the user, the main links and no admin link for a regular user', async () => {
    signInAs(aliceUser);
    renderAt('/');
    await screen.findByRole('heading', { name: 'Upcoming events' });
    expect(within(nav()).getByText('Alice')).toBeInTheDocument();
    expect(within(nav()).getByRole('link', { name: 'Events' })).toHaveAttribute('href', '/');
    expect(within(nav()).getByRole('link', { name: 'My bookings' })).toHaveAttribute('href', '/bookings');
    expect(within(nav()).queryByRole('link', { name: 'Manage events' })).not.toBeInTheDocument();
  });

  it('shows the Manage events link only to admins', async () => {
    signInAs(adminUser);
    renderAt('/');
    await screen.findByRole('heading', { name: 'Upcoming events' });
    expect(within(nav()).getByRole('link', { name: 'Manage events' })).toHaveAttribute('href', '/admin/events');
  });

  it('navigates between pages without a reload', async () => {
    signInAs(aliceUser);
    renderAt('/');
    await userEvent.click(await within(await screen.findByRole('navigation')).findByRole('link', { name: 'My bookings' }));
    expect(await screen.findByRole('heading', { name: 'My bookings' })).toBeInTheDocument();
    expect(bookings.listMyBookings).toHaveBeenCalled();
  });

  it('marks the current page link', async () => {
    signInAs(aliceUser);
    renderAt('/bookings');
    await screen.findByRole('heading', { name: 'My bookings' });
    expect(within(nav()).getByRole('link', { name: 'My bookings' })).toHaveAttribute('aria-current', 'page');
  });

  it('signs out: revokes the session and returns to the login page', async () => {
    signInAs(aliceUser);
    renderAt('/');
    await userEvent.click(await screen.findByRole('button', { name: /sign out/i }));
    expect(await screen.findByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
    expect(auth.logout).toHaveBeenCalledWith();
    expect(localStorage.length).toBe(0);
  });

  it('has a menu button that toggles the links on small screens', async () => {
    signInAs(aliceUser);
    renderAt('/');
    const toggle = await screen.findByRole('button', { name: /menu/i });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
  });
});
describe('Mobile menu', () => {
  const openMenu = async () => {
    await userEvent.click(await screen.findByRole('button', { name: /^menu$/i }));
    return screen.getByRole('dialog', { name: /main menu/i });
  };

  it('opens a slide-in menu with the user, the role-aware links and sign out', async () => {
    signInAs(aliceUser);
    renderAt('/');
    const menu = within(await openMenu());
    expect(menu.getByText('Alice')).toBeInTheDocument();
    expect(menu.getByText('Member')).toBeInTheDocument();
    expect(menu.getByRole('link', { name: 'Events' })).toHaveAttribute('href', '/');
    expect(menu.getByRole('link', { name: 'My bookings' })).toHaveAttribute('href', '/bookings');
    expect(menu.getByRole('button', { name: /sign out/i })).toBeInTheDocument();
  });

  it('shows Manage events for the admin in addition to Events and My bookings', async () => {
    signInAs(adminUser);
    renderAt('/');
    const menu = within(await openMenu());
    expect(menu.getByText('Administrator')).toBeInTheDocument();
    expect(menu.getByRole('link', { name: 'Events' })).toBeInTheDocument();
    expect(menu.getByRole('link', { name: 'My bookings' })).toBeInTheDocument();
    expect(menu.getByRole('link', { name: 'Manage events' })).toBeInTheDocument();
  });

  it('closes after choosing a link, and navigates', async () => {
    signInAs(aliceUser);
    renderAt('/');
    await userEvent.click(within(await openMenu()).getByRole('link', { name: 'My bookings' }));
    expect(await screen.findByRole('heading', { name: 'My bookings' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: /main menu/i })).not.toBeInTheDocument();
  });

  it('closes with the close button and the Escape key', async () => {
    signInAs(aliceUser);
    renderAt('/');
    await openMenu();
    await userEvent.click(screen.getByRole('button', { name: /close menu/i }));
    expect(screen.queryByRole('dialog', { name: /main menu/i })).not.toBeInTheDocument();

    await openMenu();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: /main menu/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^menu$/i })).toHaveFocus();
  });

  it('signs out from the menu', async () => {
    signInAs(aliceUser);
    renderAt('/');
    await userEvent.click(within(await openMenu()).getByRole('button', { name: /sign out/i }));
    expect(await screen.findByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
    expect(auth.logout).toHaveBeenCalled();
  });
});
describe('Admin account (a normal user with the admin role)', () => {
  it('has the My bookings link as well as Manage events in the navbar', async () => {
    signInAs(adminUser);
    renderAt('/');
    await screen.findByRole('heading', { name: 'Upcoming events' });
    expect(within(nav()).getByRole('link', { name: 'My bookings' })).toHaveAttribute('href', '/bookings');
    expect(within(nav()).getByRole('link', { name: 'Manage events' })).toBeInTheDocument();
  });

  it('can book tickets: the Book button is shown', async () => {
    signInAs(adminUser);
    renderAt('/');
    expect(await screen.findByRole('button', { name: /book tickets/i })).toBeInTheDocument();
  });

  it('opens its own bookings page instead of being redirected to Manage events', async () => {
    signInAs(adminUser);
    renderAt('/bookings');
    expect(await screen.findByRole('heading', { name: 'My bookings' })).toBeInTheDocument();
    expect(bookings.listMyBookings).toHaveBeenCalled();
    expect(screen.queryByRole('heading', { name: 'Manage events' })).not.toBeInTheDocument();
  });

  it('still lets regular users book', async () => {
    signInAs(aliceUser);
    renderAt('/');
    expect(await screen.findByRole('button', { name: /book tickets/i })).toBeInTheDocument();
  });
});
