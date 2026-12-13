import { Link } from 'react-router-dom';
import { Leaf } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function NotFound() {
  const { isAuthenticated } = useAuth();
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <span className="rounded-3xl bg-brand-100 p-4 text-brand-700 dark:bg-brand-900 dark:text-brand-300"><Leaf className="h-10 w-10" /></span>
      <h1 className="mt-4 text-5xl font-extrabold">404</h1>
      <p className="mt-2 max-w-sm text-slate-500 dark:text-slate-400">This page could not be found. It may have been moved or harvested already.</p>
      <Link to={isAuthenticated ? '/dashboard' : '/login'} className="btn-primary mt-6">{isAuthenticated ? 'Go to dashboard' : 'Go to login'}</Link>
    </div>
  );
}
