import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/app/AppLayout';
import { NotFoundPage } from '@/app/NotFoundPage';
import { AuthProvider, useAuth } from '@/modules/auth/AuthContext';
import { LoginPage } from '@/modules/auth/LoginPage';
import { ProtectedRoute } from '@/modules/auth/ProtectedRoute';
import { PublicOnlyRoute } from '@/modules/auth/PublicOnlyRoute';
import { RegisterPage } from '@/modules/auth/RegisterPage';
import { MyBookingsPage } from '@/modules/bookings/MyBookingsPage';
import { AdminEventsPage } from '@/modules/events/AdminEventsPage';
import { EventsPage } from '@/modules/events/EventsPage';

/** Events and bookings are for regular users; the .env admin has no bookings and manages events instead. */
const HomePage = () => <EventsPage canBook={useAuth().user?.role !== 'admin'} />;
const BookingsRoute = () => (useAuth().user?.role === 'admin' ? <Navigate to="/admin/events" replace /> : <MyBookingsPage />);

/** Route table. The router itself (BrowserRouter / MemoryRouter) is supplied by the caller. */
export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>

        <Route
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<HomePage />} />
          <Route path="bookings" element={<BookingsRoute />} />
          <Route
            path="admin/events"
            element={
              <ProtectedRoute adminOnly>
                <AdminEventsPage />
              </ProtectedRoute>
            }
          />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </AuthProvider>
  );
}