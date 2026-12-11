import { Outlet } from 'react-router-dom';
import { LogoMark, Wordmark } from '@/common/components/Logo';
import { Navbar } from './Navbar';

/** Chrome shared by every signed-in page: the navbar above the routed content, a quiet footer below. */
export function AppLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className="border-t border-ink-100 bg-white/60">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-ink-500 sm:px-6">
          <span className="flex items-center gap-2 text-ink-800">
            <LogoMark className="h-6 w-6" />
            <Wordmark size="text-base" />
          </span>
          <span>Discover events. Book in seconds.</span>
        </div>
      </footer>
    </div>
  );
}
