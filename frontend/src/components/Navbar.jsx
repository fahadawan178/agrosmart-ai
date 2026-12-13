import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, ChevronDown, LogOut, Menu, Moon, PanelLeft, Search, Sun, User } from 'lucide-react';
import api from '../services/api';
import { asArray, errMsg, fmtDateTime } from '../utils/helpers';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from './Toast';
import { NAV_ITEMS } from './Sidebar';

function useClickOutside(ref, close) {
  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) close(); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [ref, close]);
}

export default function Navbar({ onMenu, onToggleCollapse }) {
  const { user, logout } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const [notifOpen, setNotifOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const [query, setQuery] = useState('');
  const notifRef = useRef(null); const userRef = useRef(null); const searchRef = useRef(null);
  useClickOutside(notifRef, () => setNotifOpen(false));
  useClickOutside(userRef, () => setUserOpen(false));
  useClickOutside(searchRef, () => setQuery(''));

  const { data: notifications = [] } = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => asArray((await api.get('/notifications')).data),
    refetchInterval: 60000,
  });
  const unread = notifications.filter((n) => !n.is_read && !n.read).length;

  const markRead = useMutation({
    mutationFn: (id) => api.put(`/notifications/${id}/read`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
    onError: (e) => toast.error(errMsg(e)),
  });
  const markAll = useMutation({
    mutationFn: () => api.put('/notifications/read-all'),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['notifications'] }); toast.success('All notifications marked as read.'); },
    onError: (e) => toast.error(errMsg(e)),
  });

  const matches = query.trim() ? NAV_ITEMS.filter((i) => t(i.key).toLowerCase().includes(query.toLowerCase()) || i.key.includes(query.toLowerCase())) : [];
  const doLogout = async () => { await logout(); navigate('/login'); };

  return (
    <header className="sticky top-0 z-[70] flex items-center gap-2 border-b border-slate-100 bg-white/90 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90 sm:gap-3 sm:px-6">
      <button className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden" onClick={onMenu} aria-label="Open menu"><Menu className="h-5 w-5" /></button>
      <button className="hidden rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800 lg:block" onClick={onToggleCollapse} aria-label="Collapse sidebar"><PanelLeft className="h-5 w-5" /></button>

      <div className="relative hidden flex-1 sm:block sm:max-w-sm" ref={searchRef}>
        <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input className="input ps-9" placeholder={t('search')} value={query} onChange={(e) => setQuery(e.target.value)} aria-label={t('search')} />
        {query.trim() && (
          <div className="absolute start-0 top-full z-10 mt-2 w-full rounded-2xl border border-slate-100 bg-white p-2 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            {matches.length ? matches.map((i) => (
              <Link key={i.to} to={i.to} onClick={() => setQuery('')} className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm hover:bg-brand-50 dark:hover:bg-slate-800"><i.icon className="h-4 w-4 text-brand-600" />{t(i.key)}</Link>
            )) : <p className="px-3 py-2 text-sm text-slate-500">No matching page.</p>}
          </div>
        )}
      </div>
      <div className="flex-1 sm:hidden" />

      <div className="flex overflow-hidden rounded-xl border border-slate-200 text-xs font-bold dark:border-slate-700" role="group" aria-label="Language">
        <button className={`px-2.5 py-2 ${language === 'en' ? 'bg-brand-600 text-white' : ''}`} onClick={() => setLanguage('en')}>EN</button>
        <button className={`px-2.5 py-2 ${language === 'ur' ? 'bg-brand-600 text-white' : ''}`} onClick={() => setLanguage('ur')}>اردو</button>
      </div>
      <button className="rounded-xl border border-slate-200 p-2.5 hover:border-brand-300 dark:border-slate-700" onClick={toggleTheme} aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}>
        {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>

      <div className="relative" ref={notifRef}>
        <button className="relative rounded-xl border border-slate-200 p-2.5 hover:border-brand-300 dark:border-slate-700" onClick={() => setNotifOpen((v) => !v)} aria-label={`${t('notifications')}${unread ? `, ${unread} unread` : ''}`} aria-expanded={notifOpen}>
          <Bell className="h-4 w-4" />
          {unread > 0 && <span className="absolute -end-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">{unread}</span>}
        </button>
        {notifOpen && (
          <div className="absolute end-0 top-full z-10 mt-2 w-[min(90vw,340px)] rounded-2xl border border-slate-100 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
              <h2 className="text-sm font-bold">{t('notifications')}</h2>
              {unread > 0 && <button className="text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300" onClick={() => markAll.mutate()} disabled={markAll.isPending}>{t('markAllRead')}</button>}
            </div>
            <div className="max-h-80 overflow-y-auto p-2">
              {notifications.length ? notifications.slice(0, 20).map((n) => (
                <button key={n.id} onClick={() => { if (!n.is_read && !n.read) markRead.mutate(n.id); }}
                  className={`block w-full rounded-xl px-3 py-2.5 text-start text-sm hover:bg-brand-50 dark:hover:bg-slate-800 ${!n.is_read && !n.read ? 'bg-brand-50/70 dark:bg-slate-800/70' : ''}`}>
                  <span className="font-medium">{n.title || n.message || 'Notification'}</span>
                  {n.title && n.message && <span className="block text-xs text-slate-500 dark:text-slate-400">{n.message}</span>}
                  <span className="block text-xs text-slate-400">{fmtDateTime(n.created_at)}</span>
                </button>
              )) : <p className="px-3 py-6 text-center text-sm text-slate-500">{t('noNotifications')}</p>}
            </div>
          </div>
        )}
      </div>

      <div className="relative" ref={userRef}>
        <button className="flex items-center gap-2 rounded-xl border border-slate-200 py-1.5 pe-2 ps-1.5 hover:border-brand-300 dark:border-slate-700" onClick={() => setUserOpen((v) => !v)} aria-expanded={userOpen} aria-label="User menu">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-sm font-bold text-white">{(user?.name || 'U').charAt(0).toUpperCase()}</span>
          <span className="hidden max-w-[120px] truncate text-sm font-semibold md:block">{user?.name || 'User'}</span>
          <ChevronDown className="h-4 w-4 text-slate-400" />
        </button>
        {userOpen && (
          <div className="absolute end-0 top-full z-10 mt-2 w-52 rounded-2xl border border-slate-100 bg-white p-2 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <p className="truncate px-3 py-2 text-xs text-slate-500">{user?.email}</p>
            <Link to="/profile" onClick={() => setUserOpen(false)} className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm hover:bg-brand-50 dark:hover:bg-slate-800"><User className="h-4 w-4" />{t('profile')}</Link>
            <Link to="/settings" onClick={() => setUserOpen(false)} className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm hover:bg-brand-50 dark:hover:bg-slate-800"><User className="h-4 w-4" />{t('settings')}</Link>
            <button onClick={doLogout} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-start text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-950"><LogOut className="h-4 w-4" />{t('logout')}</button>
          </div>
        )}
      </div>
    </header>
  );
}
