import { Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/app/AppLayout';
import { NotFoundPage } from '@/app/NotFoundPage';
import { AuthProvider } from '@/modules/auth/AuthContext';
import { LoginPage } from '@/modules/auth/LoginPage';
import { ProtectedRoute } from '@/modules/auth/ProtectedRoute';
import { PublicOnlyRoute } from '@/modules/auth/PublicOnlyRoute';
import { RegisterPage } from '@/modules/auth/RegisterPage';
import { MyBookingsPage } from '@/modules/bookings/MyBookingsPage';
import { AdminEventsPage } from '@/modules/events/AdminEventsPage';
import { EventDetailsPage } from '@/modules/events/EventDetailsPage';
import { EventsPage } from '@/modules/events/EventsPage';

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
          <Route index element={<EventsPage />} />
          <Route path="bookings" element={<MyBookingsPage />} />
          <Route
            path="admin/events"
            element={
              <ProtectedRoute adminOnly>
                <AdminEventsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="admin/events/:id"
            element={
              <ProtectedRoute adminOnly>
                <EventDetailsPage />
              </ProtectedRoute>
            }
          />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </AuthProvider>
  );
}