import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as http from '@/common/api/http';
import { tokenStore } from '@/common/api/tokenStore';
import * as authApi from '@/modules/auth/auth.api';
import { AuthProvider, useAuth } from '@/modules/auth/AuthContext';
import { aliceUser, tokens } from '../../utils/fixtures';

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

beforeEach(() => vi.resetAllMocks());

describe('AuthProvider', () => {
  it('is anonymous when no tokens are stored (and never calls the API)', async () => {
    setup();
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('anonymous'));
    expect(api.me).not.toHaveBeenCalled();
  });

  it('restores the session from stored tokens by loading the current user', async () => {
    tokenStore.set(tokens);
    api.me.mockResolvedValue(aliceUser);
    setup();
    expect(screen.getByTestId('status')).toHaveTextContent('loading');
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'));
    expect(screen.getByTestId('user')).toHaveTextContent('alice@example.com');
  });

  it('drops invalid stored tokens and becomes anonymous', async () => {
    tokenStore.set(tokens);
    api.me.mockRejectedValue(new Error('401'));
    setup();
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('anonymous'));
    expect(tokenStore.get()).toBeNull();
  });

  it('login stores the tokens and exposes the user', async () => {
    api.login.mockResolvedValue({ user: aliceUser, ...tokens });
    setup();
    await userEvent.click(await screen.findByText('login'));
    await waitFor(() => expect(screen.getByTestId('user')).toHaveTextContent('alice@example.com'));
    expect(api.login).toHaveBeenCalledWith('alice@example.com', 'Passw0rd!');
    expect(tokenStore.get()).toEqual(tokens);
    expect(screen.getByTestId('status')).toHaveTextContent('authenticated');
  });

  it('register signs the new user in', async () => {
    api.register.mockResolvedValue({ user: aliceUser, ...tokens });
    setup();
    await userEvent.click(await screen.findByText('register'));
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'));
    expect(api.register).toHaveBeenCalledWith('Alice', 'alice@example.com', 'Passw0rd!');
  });

  it('a failed login leaves the user anonymous and stores nothing', async () => {
    api.login.mockRejectedValue(new Error('Invalid email or password'));
    setup();
    await userEvent.click(await screen.findByText('login'));
    await waitFor(() => expect(api.login).toHaveBeenCalled());
    expect(screen.getByTestId('status')).toHaveTextContent('anonymous');
    expect(tokenStore.get()).toBeNull();
  });

  it('logout revokes the refresh token on the server and clears local state', async () => {
    tokenStore.set(tokens);
    api.me.mockResolvedValue(aliceUser);
    api.logout.mockResolvedValue(undefined);
    setup();
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'));

    await userEvent.click(screen.getByText('logout'));

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('anonymous'));
    expect(api.logout).toHaveBeenCalledWith('RT');
    expect(tokenStore.get()).toBeNull();
  });

  it('logs out locally even if the server call fails', async () => {
    tokenStore.set(tokens);
    api.me.mockResolvedValue(aliceUser);
    api.logout.mockRejectedValue(new Error('offline'));
    setup();
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'));
    await userEvent.click(screen.getByText('logout'));
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('anonymous'));
    expect(tokenStore.get()).toBeNull();
  });

  it('becomes anonymous when the HTTP layer reports the session is lost', async () => {
    tokenStore.set(tokens);
    api.me.mockResolvedValue(aliceUser);
    setup();
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'));

    // The provider registers an onAuthLost handler with the HTTP client; invoke it as the client would
    // after a failed token refresh.
    const { onAuthLost } = vi.mocked(http.configureHttp).mock.calls.at(-1)![0];
    act(() => onAuthLost());
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('anonymous'));
  });
});

