import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle } from 'lucide-react';
import api from '../services/api';
import { asArray, fmtDate, fmtNum, titleCase } from '../utils/helpers';
import { useCrops, useFarms, useFields } from '../hooks/useApiList';
import CrudManager from '../components/CrudManager';
import { PageHeader } from '../components/ui';
import { irrigationPlanSchema, irrigationRecordSchema } from '../validations/schemas';

const methods = ['Drip', 'Sprinkler', 'Flood', 'Furrow', 'Canal', 'Tubewell'].map((v) => ({ value: v, label: v }));

export default function Irrigation() {
  const [tab, setTab] = useState('plans');
  const farms = useFarms(); const fields = useFields(); const crops = useCrops();
  const [alertFarm, setAlertFarm] = useState('');
  const effectiveFarm = alertFarm || farms.data?.[0]?.id || '';
  const alerts = useQuery({
    queryKey: ['irrigation-alerts', effectiveFarm], enabled: !!effectiveFarm,
    queryFn: async () => { const d = (await api.get('/irrigation/alerts', { params: { farm_id: effectiveFarm } })).data; return Array.isArray(d) ? d : asArray(d?.alerts || d); },
  });
  const fieldName = useMemo(() => Object.fromEntries((fields.data || []).map((f) => [f.id, f.name])), [fields.data]);
  const cropName = useMemo(() => Object.fromEntries((crops.data || []).map((c) => [c.id, c.name])), [crops.data]);
  const fieldOptions = (fields.data || []).map((f) => ({ value: f.id, label: f.name }));
  const cropOptions = (crops.data || []).map((c) => ({ value: c.id, label: c.name }));

  const commonColumns = (dateKey, dateLabel) => [
    { key: 'field_id', label: 'Field', render: (r) => fieldName[r.field_id] || `#${r.field_id}` },
    { key: 'crop_id', label: 'Crop', render: (r) => (r.crop_id ? cropName[r.crop_id] || `#${r.crop_id}` : '—') },
    { key: dateKey, label: dateLabel, render: (r) => fmtDate(r[dateKey]) },
    { key: 'water_quantity_liters', label: 'Water (L)', render: (r) => fmtNum(r.water_quantity_liters) },
    { key: 'method', label: 'Method', render: (r) => r.method || '—' },
  ];
  const commonFields = (dateName, dateLabel) => [
    { name: 'field_id', label: 'Field *', type: 'select', options: fieldOptions, numeric: true },
    { name: 'crop_id', label: 'Crop (optional)', type: 'select', options: cropOptions, numeric: true },
    { name: dateName, label: `${dateLabel} *`, type: 'date' },
    { name: 'water_quantity_liters', label: 'Water quantity (liters)', type: 'number', step: 'any' },
    { name: 'method', label: 'Method', type: 'select', options: methods },
  ];

  return (
    <div>
      <PageHeader title="Irrigation" description="Plan watering, record what you applied, and watch for alerts." />

      {farms.data?.length > 0 && (
        <div className="card mb-4">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-bold">Irrigation alerts</h2>
            <label className="ms-auto w-full sm:w-56"><span className="sr-only">Farm for alerts</span>
              <select className="input" value={effectiveFarm} onChange={(e) => setAlertFarm(e.target.value)}>
                {farms.data.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select></label>
          </div>
          <div className="mt-3 space-y-2">
            {alerts.isLoading ? <p className="text-sm text-slate-500">Checking alerts…</p>
              : alerts.isError ? <p className="text-sm text-red-600">Alerts could not be loaded. <button className="font-semibold underline" onClick={() => alerts.refetch()}>Retry</button></p>
              : alerts.data?.length ? alerts.data.map((a, i) => (
                <div key={i} role="alert" className={`flex items-start gap-2 rounded-xl px-3 py-2.5 text-sm ${a.level === 'high' || a.level === 'critical' ? 'bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-200' : 'bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-200'}`}>
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /><span><strong className="capitalize">{a.level || 'Alert'}:</strong> {a.message}</span>
                </div>
              )) : <p className="text-sm text-brand-700 dark:text-brand-300">No irrigation alerts for this farm right now. ✓</p>}
          </div>
        </div>
      )}

      <div className="mb-4 flex gap-2" role="tablist" aria-label="Irrigation sections">
        {[['plans', 'Plans'], ['records', 'Records']].map(([key, label]) => (
          <button key={key} role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
            className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition ${tab === key ? 'bg-brand-600 text-white shadow-soft' : 'bg-white text-slate-600 hover:text-brand-700 dark:bg-slate-900 dark:text-slate-300'}`}>{label}</button>
        ))}
      </div>

      {tab === 'plans' ? (
        <CrudManager title="Irrigation plans" singular="Plan" endpoint="/irrigation/plans" queryKey="irrigation-plans"
          schema={irrigationPlanSchema} searchKeys={['method', 'status']} extraInvalidate={['irrigation-alerts']}
          emptyDescription={fieldOptions.length ? 'Create a watering plan so no field goes thirsty.' : 'Add a farm and field first, then plan irrigation.'}
          columns={[...commonColumns('scheduled_date', 'Scheduled'),
            { key: 'status', label: 'Status', render: (r) => <span className="badge">{titleCase(r.status)}</span> }]}
          fields={[...commonFields('scheduled_date', 'Scheduled date'),
            { name: 'status', label: 'Status', type: 'select', default: 'planned', options: ['planned', 'completed', 'cancelled', 'missed'].map((v) => ({ value: v, label: titleCase(v) })) },
            { name: 'notes', label: 'Notes', type: 'textarea' }]} />
      ) : (
        <CrudManager title="Irrigation records" singular="Record" endpoint="/irrigation/records" queryKey="irrigation-records"
          schema={irrigationRecordSchema} searchKeys={['method']} extraInvalidate={['irrigation-alerts']}
          emptyDescription={fieldOptions.length ? 'Record each watering to build your irrigation history.' : 'Add a farm and field first, then record irrigation.'}
          columns={commonColumns('irrigation_date', 'Date')}
          fields={[...commonFields('irrigation_date', 'Irrigation date'), { name: 'notes', label: 'Notes', type: 'textarea' }]} />
      )}
    </div>
  );
}
