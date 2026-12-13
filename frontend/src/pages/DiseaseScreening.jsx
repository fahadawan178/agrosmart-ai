import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ImagePlus, ScanSearch, Trash2 } from 'lucide-react';
import api from '../services/api';
import { asArray, errMsg, fmtDateTime, titleCase } from '../utils/helpers';
import { ConfirmationDialog, EmptyState, ErrorState, LoadingSpinner, PageHeader } from '../components/ui';
import { useToast } from '../components/Toast';

const MAX_BYTES = 10 * 1024 * 1024;

function ScanResult({ scan }) {
  if (!scan) return null;
  const confidence = scan.confidence != null ? Math.round(Number(scan.confidence) <= 1 ? Number(scan.confidence) * 100 : Number(scan.confidence)) : null;
  const uncertain = scan.status === 'uncertain' || (confidence != null && confidence < 50) || !scan.possible_disease;
  return (
    <div className={`rounded-2xl border p-4 ${uncertain ? 'border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/50' : 'border-brand-200 bg-brand-50 dark:border-brand-900 dark:bg-brand-950/50'}`}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-bold">{scan.possible_disease || 'No clear disease identified'}</h3>
        <span className="badge">{titleCase(scan.status || 'completed')}</span>
        {confidence != null && <span className="ms-auto font-extrabold">{confidence}% confidence</span>}
      </div>
      {confidence != null && (
        <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-white/70 dark:bg-slate-800" role="progressbar" aria-valuenow={confidence} aria-valuemin="0" aria-valuemax="100">
          <div className={`h-full rounded-full ${uncertain ? 'bg-amber-500' : 'bg-brand-600'}`} style={{ width: `${Math.min(100, confidence)}%` }} />
        </div>
      )}
      {uncertain && <p className="mt-2 flex gap-2 text-sm text-amber-800 dark:text-amber-200"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />This result is uncertain. Take a clearer, close-up photo in good light, or consult a local agriculture expert before treating the crop.</p>}
      {scan.guidance && <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-200">{scan.guidance}</p>}
      <p className="mt-2 text-xs text-slate-400">{scan.original_filename} · {fmtDateTime(scan.created_at)}</p>
    </div>
  );
}

export default function DiseaseScreening() {
  const qc = useQueryClient(); const toast = useToast();
  const fileRef = useRef(null);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [cropName, setCropName] = useState('');
  const [fileError, setFileError] = useState('');
  const [result, setResult] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const history = useQuery({ queryKey: ['disease-scans'], queryFn: async () => asArray((await api.get('/disease-scans')).data) });

  const pick = (f) => {
    setFileError('');
    if (!f) return;
    if (!f.type.startsWith('image/')) { setFileError('Please choose an image file (JPG, PNG or WebP).'); return; }
    if (f.size > MAX_BYTES) { setFileError('Image is too large. Maximum size is 10 MB.'); return; }
    setFile(f); setPreview(URL.createObjectURL(f));
  };

  const scan = useMutation({
    mutationFn: async () => {
      const fd = new FormData();
      fd.append('file', file);
      if (cropName.trim()) fd.append('crop_name', cropName.trim());
      return (await api.post('/disease-scans', fd)).data;
    },
    onSuccess: (data) => { setResult(data); qc.invalidateQueries({ queryKey: ['disease-scans'] }); toast.success('Screening complete.'); },
    onError: (e) => toast.error(errMsg(e, 'Screening failed. Please try another image.')),
  });
  const remove = useMutation({
    mutationFn: (id) => api.delete(`/disease-scans/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['disease-scans'] }); setDeleting(null); if (result?.id === deleting?.id) setResult(null); toast.success('Scan deleted.'); },
    onError: (e) => toast.error(errMsg(e)),
  });

  return (
    <div>
      <PageHeader title="Disease Screening" description="Upload a leaf photo to screen for possible disease. Results are guidance, not a diagnosis." />
      <div className="grid gap-4 xl:grid-cols-5">
        <section className="card h-fit xl:col-span-2">
          <button type="button" onClick={() => fileRef.current?.click()}
            className="flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-brand-300 bg-brand-50/60 px-4 py-8 text-center transition hover:border-brand-500 dark:border-brand-800 dark:bg-brand-950/40"
            aria-label="Choose a leaf image to upload">
            {preview ? <img src={preview} alt="Selected leaf preview" className="max-h-56 rounded-xl object-contain" />
              : <><ImagePlus className="h-10 w-10 text-brand-600" /><span className="font-semibold">Tap to choose a leaf photo</span>
                <span className="text-xs text-slate-500">JPG, PNG or WebP · up to 10 MB</span></>}
          </button>
          <input ref={fileRef} type="file" accept="image/*" className="sr-only" aria-label="Leaf image file"
            onChange={(e) => pick(e.target.files?.[0])} />
          {file && <p className="mt-2 truncate text-xs text-slate-500">{file.name} · {(file.size / 1024).toFixed(0)} KB</p>}
          {fileError && <p className="mt-2 text-sm font-medium text-red-600" role="alert">{fileError}</p>}
          <label className="label mt-4" htmlFor="scan-crop">Crop name (optional)</label>
          <input id="scan-crop" className="input" placeholder="e.g. Tomato" value={cropName} onChange={(e) => setCropName(e.target.value)} />
          <button className="btn-primary mt-4 w-full" disabled={!file || scan.isPending} onClick={() => scan.mutate()}>
            <ScanSearch className="h-4 w-4" />{scan.isPending ? 'Screening…' : 'Screen this leaf'}
          </button>
          {result && <div className="mt-4"><ScanResult scan={result} /></div>}
        </section>

        <section className="card h-fit xl:col-span-3">
          <h2 className="mb-3 font-bold">Scan history</h2>
          {history.isLoading ? <LoadingSpinner />
            : history.isError ? <ErrorState error={history.error} onRetry={() => history.refetch()} />
            : history.data.length ? (
              <ul className="space-y-3">
                {history.data.map((s) => (
                  <li key={s.id} className="flex items-start gap-2">
                    <div className="min-w-0 flex-1"><ScanResult scan={s} /></div>
                    <button className="rounded-lg p-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-950" onClick={() => setDeleting(s)} aria-label="Delete scan"><Trash2 className="h-4 w-4" /></button>
                  </li>
                ))}
              </ul>
            ) : <EmptyState title="No scans yet" description="Upload your first leaf photo to start screening." />}
        </section>
      </div>
      <ConfirmationDialog open={!!deleting} title="Delete this scan?" message="The scan result will be permanently removed."
        loading={remove.isPending} onClose={() => setDeleting(null)} onConfirm={() => remove.mutate(deleting.id)} />
    </div>
  );
}
