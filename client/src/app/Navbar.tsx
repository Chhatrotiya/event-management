import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { Button } from '@/common/components/Button';
import { useAuth } from '@/modules/auth/AuthContext';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-white/20 text-white' : 'text-indigo-100 hover:bg-white/10 hover:text-white'}`;

/** Top bar: brand, role-aware links, the signed-in user and sign out. Collapses on small screens. */
export function Navbar() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <nav className="sticky top-0 z-40 bg-gradient-to-r from-indigo-700 via-indigo-600 to-fuchsia-600 shadow-lg">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <NavLink to="/" onClick={close} className="text-xl font-extrabold tracking-tight text-white">
          Eventful
        </NavLink>

        <button
          type="button"
          aria-label="Menu"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="rounded-lg p-2 text-white hover:bg-white/10 md:hidden"
        >
          <span aria-hidden="true" className="block text-xl leading-none">
            {open ? '\u2715' : '\u2630'}
          </span>
        </button>

        <div className={`${open ? 'flex' : 'hidden'} w-full flex-col gap-2 md:flex md:w-auto md:flex-row md:items-center md:gap-3`}>
          <NavLink to="/" end onClick={close} className={linkClass}>
            Events
          </NavLink>
          {/* The admin account is defined in the server .env and has no bookings. */}
          {user?.role === 'admin' ? (
            <NavLink to="/admin/events" onClick={close} className={linkClass}>
              Manage events
            </NavLink>
          ) : (
            <NavLink to="/bookings" onClick={close} className={linkClass}>
              My bookings
            </NavLink>
          )}
          <span className="px-3 text-sm font-semibold text-white md:border-l md:border-white/30">{user?.name}</span>
          <Button variant="secondary" onClick={() => void logout()}>
            Sign out
          </Button>
        </div>
      </div>
    </nav>
  );
}