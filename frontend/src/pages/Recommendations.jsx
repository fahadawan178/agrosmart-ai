import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle, CheckCircle2, Info, Sparkles } from 'lucide-react';
import api from '../services/api';
import { asArray, cleanPayload, errMsg, fmtDateTime, titleCase } from '../utils/helpers';
import { FormInput, SelectInput } from '../components/FormFields';
import { EmptyState, ErrorState, LoadingSpinner, PageHeader } from '../components/ui';
import { useToast } from '../components/Toast';
import { recommendationSchema } from '../validations/schemas';

const fields = [
  { name: 'soil_type', label: 'Soil type *', type: 'select', options: ['Loamy', 'Clay', 'Sandy', 'Silty', 'Peaty', 'Chalky', 'Alluvial'].map((v) => ({ value: v, label: v })) },
  { name: 'soil_ph', label: 'Soil pH *', type: 'number', step: '0.1', placeholder: 'e.g. 6.5' },
  { name: 'temperature', label: 'Temperature (°C) *', type: 'number', step: 'any', placeholder: 'e.g. 28' },
  { name: 'humidity', label: 'Humidity (%) *', type: 'number', step: 'any', placeholder: 'e.g. 55' },
  { name: 'rainfall_mm', label: 'Rainfall (mm) *', type: 'number', step: 'any', placeholder: 'e.g. 120' },
  { name: 'location', label: 'Location', placeholder: 'City / district' },
  { name: 'season', label: 'Season', type: 'select', options: ['Spring', 'Summer', 'Autumn', 'Winter', 'Kharif', 'Rabi'].map((v) => ({ value: v, label: v })) },
];

function ResultList({ results }) {
  if (!results?.length) return <EmptyState title="No crop matches returned" description="Try adjusting soil, rainfall or season and run the recommendation again." />;
  return (
    <ol className="space-y-3">
      {results.map((r, i) => {
        const score = Math.max(0, Math.min(100, Number(r.score) || 0));
        return (
          <li key={`${r.crop}-${i}`} className="rounded-2xl border border-slate-100 p-4 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">{i + 1}</span>
              <h3 className="font-bold">{r.crop}</h3>
              {r.suitability && <span className="badge">{titleCase(r.suitability)}</span>}
              <span className="ms-auto font-extrabold text-brand-700 dark:text-brand-300">{score}%</span>
            </div>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800" role="progressbar" aria-valuenow={score} aria-valuemin="0" aria-valuemax="100" aria-label={`${r.crop} score`}>
              <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-teal-500 transition-all" style={{ width: `${score}%` }} />
            </div>
            {r.explanation && <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{r.explanation}</p>}
            {asArray(r.reasons).length > 0 && (
              <ul className="mt-2 space-y-1 text-sm text-slate-600 dark:text-slate-300">
                {asArray(r.reasons).map((x, j) => <li key={j} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />{x}</li>)}
              </ul>
            )}
            {asArray(r.cautions).length > 0 && (
              <ul className="mt-2 space-y-1 text-sm text-amber-700 dark:text-amber-300">
                {asArray(r.cautions).map((x, j) => <li key={j} className="flex gap-2"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{x}</li>)}
              </ul>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export default function Recommendations() {
  const qc = useQueryClient(); const toast = useToast();
  const [result, setResult] = useState(null);
  const history = useQuery({ queryKey: ['recommendations'], queryFn: async () => asArray((await api.get('/recommendations')).data) });
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(recommendationSchema), defaultValues: { irrigation_available: false } });
  const run = useMutation({
    mutationFn: async (values) => (await api.post('/recommendations', cleanPayload(values, fields))).data,
    onSuccess: (data) => { setResult(data); qc.invalidateQueries({ queryKey: ['recommendations'] }); toast.success('Recommendations ready.'); },
    onError: (e) => toast.error(errMsg(e)),
  });

  return (
    <div>
      <PageHeader title="Crop Recommendations" description="Tell us about your soil and climate — we rank suitable crops for you." />
      <div className="grid gap-4 xl:grid-cols-5">
        <form onSubmit={handleSubmit((v) => run.mutate(v))} className="card h-fit space-y-4 xl:col-span-2" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            {fields.map((f) => f.type === 'select'
              ? <SelectInput key={f.name} label={f.label} options={f.options} error={errors[f.name]} {...register(f.name)} />
              : <FormInput key={f.name} label={f.label} type={f.type} step={f.step} placeholder={f.placeholder} error={errors[f.name]} {...register(f.name)} />)}
          </div>
          <label className="flex cursor-pointer items-center gap-3 rounded-xl bg-brand-50 px-3 py-2.5 text-sm font-medium dark:bg-brand-950">
            <input type="checkbox" className="h-4 w-4 accent-brand-600" {...register('irrigation_available')} />
            Irrigation water is available
          </label>
          <button className="btn-primary w-full" disabled={run.isPending}><Sparkles className="h-4 w-4" />{run.isPending ? 'Analysing…' : 'Get recommendations'}</button>
        </form>

        <div className="space-y-4 xl:col-span-3">
          <section className="card">
            <h2 className="mb-3 font-bold">Recommended crops</h2>
            {run.isPending ? <LoadingSpinner label="Analysing your conditions…" />
              : result ? (
                <>
                  <ResultList results={asArray(result.results)} />
                  {result.uncertainty_note && (
                    <p className="mt-3 flex gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-xs text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                      <Info className="h-4 w-4 shrink-0" />{result.uncertainty_note}</p>
                  )}
                </>
              ) : <EmptyState title="No recommendation yet" description="Fill in your soil and climate details, then run the recommendation." />}
          </section>

          <section className="card">
            <h2 className="mb-3 font-bold">History</h2>
            {history.isLoading ? <LoadingSpinner />
              : history.isError ? <ErrorState error={history.error} onRetry={() => history.refetch()} />
              : history.data.length ? (
                <ul className="space-y-2">
                  {history.data.slice(0, 10).map((h) => (
                    <li key={h.id}>
                      <button className="w-full rounded-xl border border-slate-100 px-3 py-2.5 text-start text-sm transition hover:border-brand-300 dark:border-slate-800" onClick={() => setResult(h)}>
                        <span className="font-medium">{asArray(h.results)[0]?.crop ? `Top match: ${asArray(h.results)[0].crop}` : 'Recommendation'}</span>
                        <span className="block text-xs text-slate-400">{fmtDateTime(h.created_at)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : <EmptyState title="No past recommendations" description="Your previous recommendation runs will be saved here." />}
          </section>
        </div>
      </div>
    </div>
  );
}
