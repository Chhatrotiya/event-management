import { screen, waitFor } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { tokenStore } from '@/common/api/tokenStore';
import * as authApi from '@/modules/auth/auth.api';
import { ProtectedRoute } from '@/modules/auth/ProtectedRoute';
import { adminUser, aliceUser, tokens } from '../../utils/fixtures';
import { renderWithProviders } from '../../utils/render';

vi.mock('@/modules/auth/auth.api');
const api = vi.mocked(authApi);

const renderAt = (route: string, adminOnly = false) =>
  renderWithProviders(
    <Routes>
      <Route path="/login" element={<p>Login screen</p>} />
      <Route path="/" element={<p>Home screen</p>} />
      <Route path="/secret" element={<ProtectedRoute adminOnly={adminOnly}><p>Secret content</p></ProtectedRoute>} />
    </Routes>,
    { route },
  );

beforeEach(() => vi.resetAllMocks());

describe('ProtectedRoute', () => {
  it('sends anonymous visitors to the login page', async () => {
    renderAt('/secret');
    expect(await screen.findByText('Login screen')).toBeInTheDocument();
    expect(screen.queryByText('Secret content')).not.toBeInTheDocument();
  });

  it('shows a loading state (not the login page) while the session is being restored', async () => {
    tokenStore.set(tokens);
    api.me.mockReturnValue(new Promise(() => undefined)); // never resolves
    renderAt('/secret');
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.queryByText('Login screen')).not.toBeInTheDocument();
  });

  it('renders the page for a signed-in user', async () => {
    tokenStore.set(tokens);
    api.me.mockResolvedValue(aliceUser);
    renderAt('/secret');
    expect(await screen.findByText('Secret content')).toBeInTheDocument();
  });

  it('keeps regular users out of admin-only pages', async () => {
    tokenStore.set(tokens);
    api.me.mockResolvedValue(aliceUser);
    renderAt('/secret', true);
    expect(await screen.findByText('Home screen')).toBeInTheDocument();
    expect(screen.queryByText('Secret content')).not.toBeInTheDocument();
  });

  it('lets admins into admin-only pages', async () => {
    tokenStore.set(tokens);
    api.me.mockResolvedValue(adminUser);
    renderAt('/secret', true);
    await waitFor(() => expect(screen.getByText('Secret content')).toBeInTheDocument());
  });
});
