import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as http from '@/common/api/http';
import * as authApi from '@/modules/auth/auth.api';
import { AuthProvider, useAuth } from '@/modules/auth/AuthContext';
import { aliceUser } from '../../utils/fixtures';

vi.mock('@/modules/auth/auth.api');
// Keep the real HTTP client but observe what the provider registers with it.
vi.mock('@/common/api/http', async (original) => ({ ...(await original<typeof import('@/common/api/http')>()), configureHttp: vi.fn() }));
const api = vi.mocked(authApi);

/** Tiny consumer that exposes context state and actions to the test. */
function Probe() {
  const { user, status, login, register, logout } = useAuth();
  return (
    <div>
      <p data-testid="status">{status}</p>
      <p data-testid="user">{user?.email ?? 'nobody'}</p>
      <button onClick={() => login('alice@example.com', 'Passw0rd!').catch(() => undefined)}>login</button>
      <button onClick={() => register('Alice', 'alice@example.com', 'Passw0rd!')}>register</button>
      <button onClick={() => logout()}>logout</button>
    </div>
  );
}
const setup = () => render(<AuthProvider><Probe /></AuthProvider>);

const stored = () => localStorage.length + sessionStorage.length;

beforeEach(() => {
  vi.resetAllMocks();
  api.me.mockRejectedValue(new Error('401')); // no session unless a test says otherwise
});

describe('AuthProvider', () => {
  it('asks the server who is signed in on load, since the session cookie is invisible to the page', async () => {
    api.me.mockResolvedValue(aliceUser);
    setup();
    expect(screen.getByTestId('status')).toHaveTextContent('loading');
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'));
    expect(screen.getByTestId('user')).toHaveTextContent('alice@example.com');
    expect(api.me).toHaveBeenCalledTimes(1);
  });

  it('is anonymous when the server says there is no valid session', async () => {
    setup();
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('anonymous'));
    expect(screen.getByTestId('user')).toHaveTextContent('nobody');
  });

  it('login exposes the user and stores nothing in the browser', async () => {
    api.login.mockResolvedValue({ user: aliceUser });
    setup();
    await userEvent.click(await screen.findByText('login'));
    await waitFor(() => expect(screen.getByTestId('user')).toHaveTextContent('alice@example.com'));
    expect(api.login).toHaveBeenCalledWith('alice@example.com', 'Passw0rd!');
    expect(screen.getByTestId('status')).toHaveTextContent('authenticated');
    expect(stored()).toBe(0);
  });

  it('register signs the new user in', async () => {
    api.register.mockResolvedValue({ user: aliceUser });
    setup();
    await userEvent.click(await screen.findByText('register'));
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'));
    expect(api.register).toHaveBeenCalledWith('Alice', 'alice@example.com', 'Passw0rd!');
    expect(stored()).toBe(0);
  });

  it('a failed login leaves the user anonymous', async () => {
    api.login.mockRejectedValue(new Error('Invalid email or password'));
    setup();
    await userEvent.click(await screen.findByText('login'));
    await waitFor(() => expect(api.login).toHaveBeenCalled());
    expect(screen.getByTestId('status')).toHaveTextContent('anonymous');
  });

  it('logout asks the server to revoke the session (which clears the cookies) and resets local state', async () => {
    api.me.mockResolvedValue(aliceUser);
    api.logout.mockResolvedValue(undefined);
    setup();
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'));

    await userEvent.click(screen.getByText('logout'));

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('anonymous'));
    expect(api.logout).toHaveBeenCalledWith();
    expect(screen.getByTestId('user')).toHaveTextContent('nobody');
  });

  it('logs out locally even if the server call fails', async () => {
    api.me.mockResolvedValue(aliceUser);
    api.logout.mockRejectedValue(new Error('offline'));
    setup();
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'));
    await userEvent.click(screen.getByText('logout'));
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('anonymous'));
  });

  it('becomes anonymous when the HTTP layer reports the session is lost', async () => {
    api.me.mockResolvedValue(aliceUser);
    setup();
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'));

    // The provider registers an onAuthLost handler with the HTTP client; invoke it as the client would
    // after a failed session refresh.
    const { onAuthLost } = vi.mocked(http.configureHttp).mock.calls.at(-1)![0];
    act(() => onAuthLost());
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('anonymous'));
  });
});
