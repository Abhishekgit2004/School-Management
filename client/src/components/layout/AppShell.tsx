import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Header } from './Header';
import { MobileDrawer } from './MobileDrawer';
import { Sidebar } from './Sidebar';

interface AppShellProps {
  layoutName: string;
}

export const AppShell = ({ layoutName }: AppShellProps) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      <Sidebar />
      <MobileDrawer open={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} />
      <div className="min-w-0 flex-1">
        <Header onOpenMenu={() => setMobileMenuOpen(true)} />
        <main className="mx-auto max-w-[1600px] p-4 sm:p-6 lg:p-8">
          <div className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
            {layoutName}
          </div>
          <Outlet />
        </main>
      </div>
    </div>
  );
};
