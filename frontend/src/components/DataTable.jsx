import { Pencil, Trash2 } from 'lucide-react';
import { EmptyState } from './ui';

export default function DataTable({ columns, rows, onEdit, onDelete, emptyTitle, emptyDescription, emptyAction }) {
  if (!rows.length) return <div className="card"><EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} /></div>;
  return (
    <div className="card overflow-x-auto p-0">
      <table className="min-w-full text-left text-sm rtl:text-right">
        <thead><tr className="border-b border-slate-100 bg-brand-50/70 dark:border-slate-800 dark:bg-slate-800/60">
          {columns.map((c) => <th key={c.key} scope="col" className="whitespace-nowrap px-4 py-3 font-semibold text-slate-600 dark:text-slate-300">{c.label}</th>)}
          {(onEdit || onDelete) && <th scope="col" className="px-4 py-3 text-end font-semibold text-slate-600 dark:text-slate-300">Actions</th>}
        </tr></thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-b border-slate-50 transition hover:bg-brand-50/50 dark:border-slate-800 dark:hover:bg-slate-800/50">
              {columns.map((c) => <td key={c.key} className="max-w-[240px] truncate px-4 py-3">{c.render ? c.render(row) : (row[c.key] ?? '—')}</td>)}
              {(onEdit || onDelete) && (
                <td className="whitespace-nowrap px-4 py-3 text-end">
                  {onEdit && <button className="rounded-lg p-2 text-brand-700 hover:bg-brand-100 dark:text-brand-300 dark:hover:bg-brand-900" onClick={() => onEdit(row)} aria-label="Edit record"><Pencil className="h-4 w-4" /></button>}
                  {onDelete && <button className="rounded-lg p-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-950" onClick={() => onDelete(row)} aria-label="Delete record"><Trash2 className="h-4 w-4" /></button>}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
