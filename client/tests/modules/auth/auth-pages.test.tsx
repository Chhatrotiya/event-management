import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { ApiError } from '@/common/api/http';
import * as authApi from '@/modules/auth/auth.api';
import { LoginPage } from '@/modules/auth/LoginPage';
import { RegisterPage } from '@/modules/auth/RegisterPage';
import { aliceUser } from '../../utils/fixtures';
import { renderWithProviders } from '../../utils/render';

vi.mock('@/modules/auth/auth.api');
const api = vi.mocked(authApi);

const renderPage = (page: 'login' | 'register') =>
  renderWithProviders(
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/" element={<p>Home screen</p>} />
    </Routes>,
    { route: `/${page}` },
  );

beforeEach(() => {
  vi.resetAllMocks();
  api.me.mockRejectedValue(new Error('401')); // visitors have no session
});

describe('LoginPage', () => {
  it('signs in with the entered credentials and goes to the home page', async () => {
    api.login.mockResolvedValue({ user: aliceUser });
    renderPage('login');
    await userEvent.type(screen.getByLabelText(/email/i), 'alice@example.com');
    await userEvent.type(screen.getByLabelText(/^password$/i), 'Passw0rd!');
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText('Home screen')).toBeInTheDocument();
    expect(api.login).toHaveBeenCalledWith('alice@example.com', 'Passw0rd!');
  });

  it('validates empty fields without calling the API', async () => {
    renderPage('login');
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByText(/email is required/i)).toBeInTheDocument();
    expect(screen.getByText(/password is required/i)).toBeInTheDocument();
    expect(api.login).not.toHaveBeenCalled();
  });

  it('shows the server error and stays on the page', async () => {
    api.login.mockRejectedValue(new ApiError(401, 'Invalid email or password'));
    renderPage('login');
    await userEvent.type(screen.getByLabelText(/email/i), 'alice@example.com');
    await userEvent.type(screen.getByLabelText(/^password$/i), 'wrong');
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
    expect(screen.queryByText('Home screen')).not.toBeInTheDocument();
  });

  it('disables the button while signing in to prevent double submits', async () => {
    api.login.mockReturnValue(new Promise(() => undefined));
    renderPage('login');
    await userEvent.type(screen.getByLabelText(/email/i), 'alice@example.com');
    await userEvent.type(screen.getByLabelText(/^password$/i), 'Passw0rd!');
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }));
    await waitFor(() => expect(screen.getByRole('button', { name: /signing in/i })).toBeDisabled());
  });

  it('links to the registration page', () => {
    renderPage('login');
    expect(screen.getByRole('link', { name: /create an account/i })).toHaveAttribute('href', '/register');
  });
});

describe('RegisterPage', () => {
  const fill = async (name: string, email: string, password: string) => {
    if (name) await userEvent.type(screen.getByLabelText(/name/i), name);
    if (email) await userEvent.type(screen.getByLabelText(/email/i), email);
    if (password) await userEvent.type(screen.getByLabelText(/^password/i), password);
    await userEvent.click(screen.getByRole('button', { name: /create account/i }));
  };

  it('creates the account and goes to the home page', async () => {
    api.register.mockResolvedValue({ user: aliceUser });
    renderPage('register');
    await fill('Alice', 'alice@example.com', 'Passw0rd!');
    expect(await screen.findByText('Home screen')).toBeInTheDocument();
    expect(api.register).toHaveBeenCalledWith('Alice', 'alice@example.com', 'Passw0rd!');
  });

  it.each([
    ['empty name', ['', 'a@b.co', 'Passw0rd!'], /name is required/i],
    ['invalid email', ['Alice', 'not-an-email', 'Passw0rd!'], /valid email/i],
    ['short password', ['Alice', 'a@b.co', 'short'], /at least 8 characters/i],
  ])('rejects %s without calling the API', async (_label, [name, email, password], message) => {
    renderPage('register');
    await fill(name as string, email as string, password as string);
    expect(await screen.findByText(message as RegExp)).toBeInTheDocument();
    expect(api.register).not.toHaveBeenCalled();
  });

  it('shows the server error for an already registered email', async () => {
    api.register.mockRejectedValue(new ApiError(409, 'Email already registered'));
    renderPage('register');
    await fill('Alice', 'alice@example.com', 'Passw0rd!');
    expect(await screen.findByRole('alert')).toHaveTextContent('Email already registered');
  });

  it('links back to the login page', () => {
    renderPage('register');
    expect(screen.getByRole('link', { name: /sign in/i })).toHaveAttribute('href', '/login');
  });
});

describe('Password visibility toggle', () => {
  it('shows and hides the typed password, and keeps the value', async () => {
    renderPage('login');
    const input = screen.getByLabelText(/^password$/i);
    await userEvent.type(input, 'Passw0rd!');
    expect(input).toHaveAttribute('type', 'password');

    await userEvent.click(screen.getByRole('button', { name: /show password/i }));
    expect(input).toHaveAttribute('type', 'text');
    expect(input).toHaveValue('Passw0rd!');
    expect(screen.getByRole('button', { name: /hide password/i })).toHaveAttribute('aria-pressed', 'true');

    await userEvent.click(screen.getByRole('button', { name: /hide password/i }));
    expect(input).toHaveAttribute('type', 'password');
  });

  it('is only offered on password fields', () => {
    renderPage('register');
    expect(screen.getAllByRole('button', { name: /show password/i })).toHaveLength(1); // name and email have none
  });
});
