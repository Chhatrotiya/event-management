import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { configureHttp } from '@/common/api/http';
import { tokenStore } from '@/common/api/tokenStore';
import * as authApi from './auth.api';
import type { AuthResult, User } from './auth.types';

type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

interface AuthContextValue {
  user: User | null;
  status: AuthStatus;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Holds the signed-in user for the whole app and restores the session on page load. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  // With stored tokens we must verify them before deciding; otherwise we are simply logged out.
  const [status, setStatus] = useState<AuthStatus>(() => (tokenStore.get() ? 'loading' : 'anonymous'));

  const signOutLocally = useCallback(() => {
    tokenStore.clear();
    setUser(null);
    setStatus('anonymous');
  }, []);

  useEffect(() => {
    // The HTTP client calls this when a token refresh fails (session expired or revoked).
    configureHttp({ onAuthLost: signOutLocally });
  }, [signOutLocally]);

  useEffect(() => {
    if (!tokenStore.get()) return;
    let cancelled = false;
    authApi
      .me()
      .then((current) => {
        if (cancelled) return;
        setUser(current);
        setStatus('authenticated');
      })
      .catch(() => !cancelled && signOutLocally());
    return () => {
      cancelled = true;
    };
  }, [signOutLocally]);

  const completeSignIn = useCallback(({ user: signedIn, accessToken, refreshToken }: AuthResult) => {
    tokenStore.set({ accessToken, refreshToken });
    setUser(signedIn);
    setStatus('authenticated');
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      login: async (email, password) => completeSignIn(await authApi.login(email, password)),
      register: async (name, email, password) => completeSignIn(await authApi.register(name, email, password)),
      logout: async () => {
        const refreshToken = tokenStore.get()?.refreshToken;
        try {
          if (refreshToken) await authApi.logout(refreshToken);
        } catch {
          // Offline or already expired: signing out locally is still the right outcome.
        }
        signOutLocally();
      },
    }),
    [user, status, completeSignIn, signOutLocally],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
