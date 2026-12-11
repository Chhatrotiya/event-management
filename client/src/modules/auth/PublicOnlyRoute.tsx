import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Spinner } from '@/common/components/Spinner';
import { useAuth } from './AuthContext';

/**
 * Wraps pages only meant for visitors (login, register). Signed-in users are sent on to the page
 * they originally asked for (or home), which also keeps the post-login redirect from being lost.
 */
export function PublicOnlyRoute() {
  const { user, status } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <Spinner label="Loading your session" fullScreen />;
  if (user) return <Navigate to={(location.state as { from?: string } | null)?.from ?? '/'} replace />;
  return <Outlet />;
}