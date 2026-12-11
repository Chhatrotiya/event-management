import { Outlet } from 'react-router-dom';
import { Navbar } from './Navbar';

/** Chrome shared by every signed-in page: the navbar above the routed content. */
export function AppLayout() {
  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main>
        <Outlet />
      </main>
    </div>
  );
}