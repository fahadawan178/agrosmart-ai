import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import api, { downloadBlob } from '../services/api';
import { errMsg, fmtMoney, fmtNum, normalizeCounts, titleCase } from '../utils/helpers';
import { DashboardCard, EmptyState, ErrorState, LoadingSpinner, PageHeader } from '../components/ui';
import { useToast } from '../components/Toast';
import { Map, Sprout, Tractor, Wallet, Wheat } from 'lucide-react';

const CSV_TYPES = ['expenses', 'harvests', 'irrigation', 'crops', 'farms'];
const PDF_TYPES = ['summary', 'expenses', 'harvests'];

export default function Reports() {
  const toast = useToast();
  const [busy, setBusy] = useState('');
  const summary = useQuery({ queryKey: ['reports-summary'], queryFn: async () => (await api.get('/reports/summary')).data });

  const download = async (kind, type) => {
    const key = `${kind}-${type}`; setBusy(key);
    try {
      await downloadBlob(`/reports/export.${kind}`, `agrosmart-${type}-report.${kind}`, { report_type: type });
      toast.success(`${titleCase(type)} ${kind.toUpperCase()} downloaded.`);
    } catch (e) { toast.error(errMsg(e, 'Download failed. Please try again.')); }
    finally { setBusy(''); }
  };

  const s = summary.data || {};
  const cards = [
    { title: 'Total farms', value: s.total_farms ?? s.farms ?? 0, icon: Tractor },
    { title: 'Total fields', value: s.total_fields ?? s.fields ?? 0, icon: Map },
    { title: 'Total crops', value: s.total_crops ?? s.crops ?? s.active_crops ?? 0, icon: Sprout },
    { title: 'Total expenses', value: fmtMoney(s.total_expenses ?? s.expenses), icon: Wallet },
    { title: 'Total harvest records', value: s.total_harvests ?? s.harvests ?? 0, icon: Wheat },
  ];
  const extra = normalizeCounts(s.expense_by_category || s.by_category);

  return (
    <div>
      <PageHeader title="Reports" description="Summary of your farm, with downloadable CSV and PDF reports." />
      {summary.isLoading ? <LoadingSpinner label="Loading report summary…" />
        : summary.isError ? <ErrorState error={summary.error} onRetry={() => summary.refetch()} />
        : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
              {cards.map((c) => <DashboardCard key={c.title} {...c} />)}
            </div>
            {extra.length > 0 && (
              <section className="card mt-4">
                <h2 className="mb-3 font-bold">Expenses by category</h2>
                <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {extra.map((c) => (
                    <li key={c.name} className="flex items-center justify-between rounded-xl bg-brand-50 px-3 py-2.5 text-sm dark:bg-brand-950">
                      <span>{c.name}</span><strong>{fmtMoney(c.value)}</strong>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {Object.keys(s).length === 0 && <div className="card mt-4"><EmptyState title="No report data yet" description="Add farms, crops, expenses and harvests — your summary will build up here." /></div>}
          </>
        )}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="card">
          <h2 className="flex items-center gap-2 font-bold"><FileSpreadsheet className="h-5 w-5 text-brand-600" />CSV exports</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Spreadsheet-ready data for Excel or Google Sheets.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {CSV_TYPES.map((type) => (
              <button key={type} className="btn-secondary" disabled={busy === `csv-${type}`} onClick={() => download('csv', type)}>
                <Download className="h-4 w-4" />{busy === `csv-${type}` ? 'Preparing…' : `${titleCase(type)} CSV`}
              </button>
            ))}
          </div>
        </section>
        <section className="card">
          <h2 className="flex items-center gap-2 font-bold"><FileText className="h-5 w-5 text-brand-600" />PDF reports</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Print-ready reports to share or file.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {PDF_TYPES.map((type) => (
              <button key={type} className="btn-primary" disabled={busy === `pdf-${type}`} onClick={() => download('pdf', type)}>
                <Download className="h-4 w-4" />{busy === `pdf-${type}` ? 'Preparing…' : `${titleCase(type)} PDF`}
              </button>
            ))}
          </div>
        </section>
      </div>
      <p className="mt-4 text-xs text-slate-400">Reports only include your own farm records ({fmtNum(s.total_farms ?? 0)} farm(s) on this account).</p>
    </div>
  );
}
