'use client';

import { usePathname } from 'next/navigation';
import Navbar from '@/components/common/Navbar';
import DomainMigrationNotice from '@/components/common/DomainMigrationNotice';

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? '';
  const hideNavbar = pathname.startsWith('/hackathons/invites/');

  return (
    <div className="min-h-screen font-sans transition-colors duration-300">
      {hideNavbar ? null : <Navbar />}
      <main id="main-content" role="main">
        {hideNavbar ? null : <div className="px-3 pt-3 sm:px-6"><DomainMigrationNotice /></div>}
        {children}
      </main>
    </div>
  );
}
