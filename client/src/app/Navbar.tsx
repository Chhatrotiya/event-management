import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { NavLink } from 'react-router-dom';
import { Button } from '@/common/components/Button';
import { Icon, type IconName } from '@/common/components/Icon';
import { LogoMark, Wordmark } from '@/common/components/Logo';
import { useAuth } from '@/modules/auth/AuthContext';

const desktopLink = ({ isActive }: { isActive: boolean }) =>
  `relative rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
    isActive ? 'text-brand-700 after:absolute after:inset-x-3.5 after:-bottom-[15px] after:h-0.5 after:rounded-full after:bg-gold-400' : 'text-ink-600 hover:text-ink-950'
  }`;

const drawerLink = ({ isActive }: { isActive: boolean }) =>
  `group flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition ${
    isActive ? 'bg-brand-50 text-brand-800 ring-1 ring-brand-100' : 'text-ink-700 hover:bg-ink-50 active:bg-ink-100'
  }`;

const FOCUSABLE = 'a[href],button:not([disabled])';

/** Slide-in menu for small screens: profile header, large touch-friendly links, sign out pinned to the bottom. */
function MobileMenu({ links, onClose }: { links: { to: string; label: string; icon: IconName; end?: boolean }[]; onClose: () => void }) {
  const { user, logout } = useAuth();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const initial = (user?.name ?? '?').trim().charAt(0).toUpperCase();

  useEffect(() => {
    const panel = panelRef.current;
    panel?.querySelector<HTMLElement>('button')?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return closeRef.current();
      if (e.key !== 'Tab' || !panel) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, []);

  return createPortal(
    <div className="fixed inset-0 z-50 flex animate-fade justify-end bg-ink-950/40 backdrop-blur-sm md:hidden" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={panelRef} role="dialog" aria-modal="true" aria-label="Main menu" className="flex h-full w-[86%] max-w-sm animate-slide flex-col rounded-l-3xl bg-white shadow-pop">
        <div className="texture-dots-light relative overflow-hidden rounded-tl-3xl bg-linear-to-br from-brand-50 via-white to-gold-50 px-4 pb-4 pt-3.5">
          <div aria-hidden="true" className="pointer-events-none absolute -right-8 -top-10 h-36 w-36 rounded-full bg-gold-200/60 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <span className="flex items-center gap-2">
              <LogoMark className="h-8 w-8" />
              <Wordmark size="text-lg" className="text-ink-950" />
            </span>
            <button type="button" aria-label="Close menu" onClick={onClose} className="cursor-pointer rounded-xl bg-white/80 p-2 text-ink-600 shadow-sm ring-1 ring-ink-100 transition hover:text-ink-950">
              <Icon name="x" className="h-5 w-5" />
            </button>
          </div>
          <div className="relative mt-4 flex items-center gap-3">
            <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-gold-300 to-gold-500 font-display text-xl font-bold text-ink-950 shadow-md ring-4 ring-white">
              {initial}
            </span>
            <div className="min-w-0">
              <p className="truncate font-display text-base font-bold text-ink-950">{user?.name}</p>
              <p className="mt-0.5 inline-flex items-center gap-1.5 rounded-full bg-brand-100 px-2.5 py-0.5 text-[11px] font-bold text-brand-800">
                <Icon name={user?.role === 'admin' ? 'sparkle' : 'user'} className="h-3 w-3" />
                {user?.role === 'admin' ? 'Administrator' : 'Member'}
              </p>
            </div>
          </div>
        </div>

        <nav aria-label="Mobile menu" className="flex-1 space-y-1 overflow-y-auto px-3 py-3">
          <p className="px-3 pb-1 text-[11px] font-bold uppercase tracking-[0.18em] text-ink-400">Browse</p>
          {links.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.end} onClick={onClose} className={drawerLink}>
              {({ isActive }) => (
                <>
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition ${isActive ? 'bg-brand-600 text-white shadow-sm' : 'bg-ink-50 text-brand-700 group-hover:bg-white'}`}>
                    <Icon name={link.icon} className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1 truncate">{link.label}</span>
                  <Icon name="chevronRight" className={`h-4 w-4 ${isActive ? 'text-brand-500' : 'text-ink-300'}`} />
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-ink-100 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <Button variant="secondary" className="w-full" onClick={() => void logout()}>
            <Icon name="logout" />
            Sign out
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Top bar: brand, role-aware links, the signed-in user and sign out. On small screens the links live in a slide-in menu. */
export function Navbar() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const initial = (user?.name ?? '?').trim().charAt(0).toUpperCase();

  const close = () => {
    setOpen(false);
    menuButton.current?.focus();
  };

  // Everyone can browse and book; admins also get the event management page.
  const links: { to: string; label: string; icon: IconName; end?: boolean }[] = [
    { to: '/', label: 'Events', icon: 'calendar', end: true },
    { to: '/bookings', label: 'My bookings', icon: 'ticket' },
    ...(user?.role === 'admin' ? [{ to: '/admin/events', label: 'Manage events', icon: 'grid' as IconName }] : []),
  ];

  return (
    <nav className="sticky top-0 z-40 border-b border-ink-100 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2.5 sm:px-6 md:py-3">
        <NavLink to="/" className="flex items-center gap-2.5 text-ink-950" aria-label="Eventful home">
          <LogoMark className="h-8 w-8 md:h-9 md:w-9" />
          <Wordmark />
        </NavLink>

        <div className="hidden items-center gap-1 md:flex">
          {links.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.end} className={desktopLink}>
              {link.label}
            </NavLink>
          ))}
          <div className="ml-3 flex items-center justify-between gap-3 border-l border-ink-100 pl-4">
            <div className="flex items-center gap-2.5">
              <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-full bg-linear-to-br from-gold-300 to-gold-500 text-sm font-extrabold text-ink-950 ring-2 ring-gold-100">
                {initial}
              </span>
              <span className="leading-tight">
                <span className="block text-sm font-semibold text-ink-950">{user?.name}</span>
                <span className="block text-[11px] font-medium text-ink-400">{user?.role === 'admin' ? 'Administrator' : 'Member'}</span>
              </span>
            </div>
            <Button variant="ghost" size="sm" onClick={() => void logout()}>
              <Icon name="logout" />
              Sign out
            </Button>
          </div>
        </div>

        <div className="flex items-center gap-2.5 md:hidden">
          <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-full bg-linear-to-br from-gold-300 to-gold-500 text-sm font-extrabold text-ink-950 ring-2 ring-gold-100">
            {initial}
          </span>
          <button
            ref={menuButton}
            type="button"
            aria-label="Menu"
            aria-expanded={open}
            aria-haspopup="dialog"
            onClick={() => setOpen(!open)}
            className="cursor-pointer rounded-xl bg-ink-50 p-2.5 text-ink-800 ring-1 ring-ink-100 transition hover:bg-ink-100 active:scale-95"
          >
            <Icon name="menu" className="h-5 w-5" />
          </button>
        </div>
      </div>
      {open && <MobileMenu links={links} onClose={close} />}
    </nav>
  );
}
