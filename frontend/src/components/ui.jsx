import { AlertTriangle, Inbox, Loader2, Search, X } from 'lucide-react';
import { errMsg } from '../utils/helpers';

export function LoadingSpinner({ label = 'Loading…' }) {
  return <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500 dark:text-slate-400" role="status"><Loader2 className="h-5 w-5 animate-spin text-brand-600" />{label}</div>;
}
export function ErrorState({ error, message, onRetry }) {
  return (
    <div className="card flex flex-col items-center gap-3 py-10 text-center" role="alert">
      <AlertTriangle className="h-8 w-8 text-red-500" />
      <p className="max-w-md text-sm text-slate-600 dark:text-slate-300">{message || errMsg(error)}</p>
      {onRetry && <button className="btn-secondary" onClick={onRetry}>Try again</button>}
    </div>
  );
}
export function EmptyState({ title = 'Nothing here yet', description, action }) {
  return (
    <div className="flex flex-col items-center gap-2 py-12 text-center">
      <span className="rounded-full bg-brand-100 p-3 dark:bg-brand-900"><Inbox className="h-6 w-6 text-brand-700 dark:text-brand-300" /></span>
      <h3 className="font-semibold">{title}</h3>
      {description && <p className="max-w-sm text-sm text-slate-500 dark:text-slate-400">{description}</p>}
      {action}
    </div>
  );
}
export function Modal({ open, title, onClose, children, wide }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-slate-950/50 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl dark:bg-slate-900 sm:rounded-3xl sm:p-6 ${wide ? 'sm:max-w-2xl' : 'sm:max-w-lg'}`}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">{title}</h2>
          <button className="rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800" onClick={onClose} aria-label="Close dialog"><X className="h-5 w-5" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}
export function ConfirmationDialog({ open, title = 'Are you sure?', message, confirmLabel = 'Delete', loading, onConfirm, onClose }) {
  return (
    <Modal open={open} title={title} onClose={onClose}>
      <p className="text-sm text-slate-600 dark:text-slate-300">{message}</p>
      <div className="mt-6 flex justify-end gap-2">
        <button className="btn-secondary" onClick={onClose} disabled={loading}>Cancel</button>
        <button className="btn-danger" onClick={onConfirm} disabled={loading}>{loading ? 'Please wait…' : confirmLabel}</button>
      </div>
    </Modal>
  );
}
export function SearchBar({ value, onChange, placeholder = 'Search…' }) {
  return (
    <label className="relative block w-full sm:max-w-xs">
      <span className="sr-only">{placeholder}</span>
      <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input className="input ps-9" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} type="search" />
    </label>
  );
}
export function Pagination({ page, totalPages, onPage }) {
  if (totalPages <= 1) return null;
  return (
    <nav className="mt-4 flex items-center justify-center gap-2" aria-label="Pagination">
      <button className="btn-secondary px-3 py-1.5" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
      <span className="text-sm text-slate-500">Page {page} of {totalPages}</span>
      <button className="btn-secondary px-3 py-1.5" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>Next</button>
    </nav>
  );
}
export function DashboardCard({ title, value, icon: Icon, hint }) {
  return (
    <div className="card flex items-start justify-between gap-3">
      <div><p className="text-sm font-medium text-slate-500 dark:text-slate-400">{title}</p>
        <p className="mt-1 text-2xl font-extrabold tracking-tight">{value}</p>
        {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}</div>
      {Icon && <span className="rounded-2xl bg-brand-100 p-3 text-brand-700 dark:bg-brand-900 dark:text-brand-300"><Icon className="h-6 w-6" /></span>}
    </div>
  );
}
export function ChartCard({ title, children, action }) {
  return (
    <section className="card">
      <div className="mb-4 flex items-center justify-between gap-2"><h2 className="font-bold">{title}</h2>{action}</div>
      {children}
    </section>
  );
}
export function PageHeader({ title, description, action }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div><h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{description}</p>}</div>
      {action}
    </div>
  );
}
