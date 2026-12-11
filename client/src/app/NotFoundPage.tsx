import { Link } from 'react-router-dom';
import { LogoMark } from '@/common/components/Logo';

export function NotFoundPage() {
  return (
    <main className="texture-dots-light relative flex min-h-screen flex-col items-center justify-center gap-3 overflow-hidden bg-linear-to-br from-brand-50 via-white to-gold-50 px-4 text-center">
      <div aria-hidden="true" className="pointer-events-none absolute -top-40 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-brand-200/60 blur-3xl" />
      <LogoMark className="relative h-14 w-14" />
      <p className="relative font-display text-8xl font-bold tracking-tight text-brand-600">404</p>
      <h1 className="relative font-display text-3xl font-bold text-ink-950">Page not found</h1>
      <p className="relative max-w-sm text-ink-500">The page you are looking for does not exist or has moved.</p>
      <Link to="/" className="relative mt-4 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-brand-600/25 transition hover:bg-brand-700">
        Go home
      </Link>
    </main>
  );
}
