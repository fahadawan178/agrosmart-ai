import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import Navbar from '../components/Navbar';

export default function DashboardLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  return (
    <div className="flex min-h-screen">
      <Sidebar collapsed={collapsed} mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
      <div className="min-w-0 flex-1">
        <Navbar onMenu={() => setMobileOpen(true)} onToggleCollapse={() => setCollapsed((v) => !v)} />
        <main className="mx-auto w-full max-w-[1400px] p-4 sm:p-6"><Outlet /></main>
        <footer className="px-6 pb-6 text-center text-xs text-slate-400">AgroSmart AI · Smart farming, better harvests</footer>
      </div>
    </div>
  );
}
