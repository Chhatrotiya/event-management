import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Spinner } from '@/common/components/Spinner';
import { useAuth } from './AuthContext';

/** Guards a page: anonymous visitors go to /login; `adminOnly` also keeps regular users out. */
export function ProtectedRoute({ children, adminOnly = false }: { children: ReactNode; adminOnly?: boolean }) {
  const { user, status } = useAuth();
  const location = useLocation();

  // Wait for session restore so a reload does not flash the login page.
  if (status === 'loading') return <Spinner label="Loading your session" fullScreen />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (adminOnly && user.role !== 'admin') return <Navigate to="/" replace />;
  return <>{children}</>;
}
