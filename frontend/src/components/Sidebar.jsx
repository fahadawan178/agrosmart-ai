import { NavLink } from 'react-router-dom';
import { BarChart3, Bot, CloudSun, Droplets, FileBarChart, LayoutDashboard, Leaf, Map, ScanSearch, Settings, Sparkles, Sprout, Tractor, Wallet, Wheat, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export const NAV_ITEMS = [
  { to: '/dashboard', key: 'dashboard', icon: LayoutDashboard },
  { to: '/farms', key: 'farms', icon: Tractor },
  { to: '/fields', key: 'fields', icon: Map },
  { to: '/crops', key: 'crops', icon: Sprout },
  { to: '/weather', key: 'weather', icon: CloudSun },
  { to: '/recommendations', key: 'recommendations', icon: Sparkles },
  { to: '/disease-screening', key: 'disease', icon: ScanSearch },
  { to: '/irrigation', key: 'irrigation', icon: Droplets },
  { to: '/assistant', key: 'assistant', icon: Bot },
  { to: '/expenses', key: 'expenses', icon: Wallet },
  { to: '/harvests', key: 'harvests', icon: Wheat },
  { to: '/reports', key: 'reports', icon: FileBarChart },
  { to: '/settings', key: 'settings', icon: Settings },
];

export default function Sidebar({ collapsed, mobileOpen, onClose }) {
  const { t } = useLanguage();
  const content = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-5 py-5">
        <span className="rounded-2xl bg-brand-600 p-2.5 text-white shadow-soft"><Leaf className="h-6 w-6" /></span>
        {!collapsed && <div><p className="text-lg font-extrabold leading-tight">AgroSmart <span className="text-brand-600">AI</span></p><p className="text-xs text-slate-500 dark:text-slate-400">{t('tagline')}</p></div>}
        <button className="ms-auto rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden" onClick={onClose} aria-label="Close menu"><X className="h-5 w-5" /></button>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-5" aria-label="Main navigation">
        {NAV_ITEMS.map(({ to, key, icon: Icon }) => (
          <NavLink key={to} to={to} onClick={onClose} title={collapsed ? t(key) : undefined}
            className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${collapsed ? 'justify-center' : ''} ${isActive ? 'bg-brand-600 text-white shadow-soft' : 'text-slate-600 hover:bg-brand-50 hover:text-brand-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-brand-300'}`}>
            <Icon className="h-5 w-5 shrink-0" />{!collapsed && <span>{t(key)}</span>}
          </NavLink>
        ))}
      </nav>
      {!collapsed && <div className="mx-3 mb-4 rounded-2xl bg-gradient-to-br from-brand-700 to-teal-600 p-4 text-white"><BarChart3 className="h-5 w-5" /><p className="mt-2 text-sm font-semibold">Data-driven farming</p><p className="text-xs text-brand-100">Weather, crops and costs — in one place.</p></div>}
    </div>
  );
  return (
    <>
      <aside className={`sticky top-0 hidden h-screen shrink-0 border-e border-slate-100 bg-white transition-all dark:border-slate-800 dark:bg-slate-900 lg:block ${collapsed ? 'w-20' : 'w-64'}`}>{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-[80] lg:hidden">
          <button className="absolute inset-0 bg-slate-950/50" onClick={onClose} aria-label="Close menu overlay" />
          <aside className="absolute inset-y-0 start-0 w-72 bg-white shadow-2xl dark:bg-slate-900">{content}</aside>
        </div>
      )}
    </>
  );
}
