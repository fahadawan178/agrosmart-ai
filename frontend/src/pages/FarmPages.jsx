import { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus } from 'lucide-react';
import api from '../services/api';
import { errMsg, fmtDate, fmtNum, titleCase } from '../utils/helpers';
import { useFarms, useFields } from '../hooks/useApiList';
import CrudManager from '../components/CrudManager';
import { FormInput, SelectInput } from '../components/FormFields';
import { Modal, PageHeader } from '../components/ui';
import { useToast } from '../components/Toast';
import { cropSchema, farmSchema, fieldSchema } from '../validations/schemas';

const soilOptions = ['Loamy', 'Clay', 'Sandy', 'Silty', 'Peaty', 'Chalky', 'Alluvial'].map((v) => ({ value: v, label: v }));

export function Farms() {
  return (
    <div>
      <PageHeader title="Farms" description="Your farms, locations and soil details." />
      <CrudManager title="Farms" singular="Farm" endpoint="/farms" queryKey="farms" schema={farmSchema}
        searchKeys={['name', 'location', 'soil_type']}
        emptyDescription="Add your first farm to unlock weather, fields and irrigation planning."
        columns={[
          { key: 'name', label: 'Name', render: (r) => <span className="font-semibold">{r.name}</span> },
          { key: 'location', label: 'Location' },
          { key: 'size_acres', label: 'Size (acres)', render: (r) => fmtNum(r.size_acres) },
          { key: 'soil_type', label: 'Soil type', render: (r) => r.soil_type || '—' },
          { key: 'irrigation_source', label: 'Irrigation source', render: (r) => r.irrigation_source || '—' },
          { key: 'latitude', label: 'Coordinates', render: (r) => (r.latitude != null && r.longitude != null ? `${r.latitude}, ${r.longitude}` : '—') },
        ]}
        fields={[
          { name: 'name', label: 'Farm name *', placeholder: 'e.g. Green Valley Farm' },
          { name: 'location', label: 'Location *', placeholder: 'City / village, district' },
          { name: 'latitude', label: 'Latitude', type: 'number', step: 'any', placeholder: 'e.g. 30.1575' },
          { name: 'longitude', label: 'Longitude', type: 'number', step: 'any', placeholder: 'e.g. 71.5249' },
          { name: 'size_acres', label: 'Size (acres)', type: 'number', step: 'any' },
          { name: 'soil_type', label: 'Soil type', type: 'select', options: soilOptions },
          { name: 'irrigation_source', label: 'Irrigation source', placeholder: 'e.g. Canal, tubewell, drip' },
        ]} />
    </div>
  );
}

export function Fields() {
  const farms = useFarms();
  const [farmFilter, setFarmFilter] = useState('');
  const farmName = useMemo(() => Object.fromEntries((farms.data || []).map((f) => [f.id, f.name])), [farms.data]);
  const farmOptions = (farms.data || []).map((f) => ({ value: f.id, label: f.name }));
  return (
    <div>
      <PageHeader title="Fields" description="Fields within your farms, with soil and water details." />
      <CrudManager title="Fields" singular="Field" endpoint="/fields" queryKey="fields"
        params={farmFilter ? { farm_id: farmFilter } : undefined} schema={fieldSchema}
        searchKeys={['name', 'soil_type']} extraInvalidate={['crops']}
        emptyDescription={farmOptions.length ? 'Add a field to start planting crops in it.' : 'Add a farm first, then create fields inside it.'}
        headerExtra={(
          <label className="w-full sm:w-52"><span className="sr-only">Filter by farm</span>
            <select className="input" value={farmFilter} onChange={(e) => setFarmFilter(e.target.value)}>
              <option value="">All farms</option>{farmOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select></label>
        )}
        columns={[
          { key: 'name', label: 'Name', render: (r) => <span className="font-semibold">{r.name}</span> },
          { key: 'farm_id', label: 'Farm', render: (r) => farmName[r.farm_id] || `#${r.farm_id}` },
          { key: 'area_acres', label: 'Area (acres)', render: (r) => fmtNum(r.area_acres) },
          { key: 'soil_ph', label: 'Soil pH', render: (r) => fmtNum(r.soil_ph) },
          { key: 'soil_type', label: 'Soil type', render: (r) => r.soil_type || '—' },
          { key: 'water_availability', label: 'Water', render: (r) => r.water_availability || '—' },
        ]}
        fields={[
          { name: 'farm_id', label: 'Farm *', type: 'select', options: farmOptions, numeric: true },
          { name: 'name', label: 'Field name *', placeholder: 'e.g. North field' },
          { name: 'area_acres', label: 'Area (acres)', type: 'number', step: 'any' },
          { name: 'soil_ph', label: 'Soil pH (0–14)', type: 'number', step: '0.1' },
          { name: 'soil_type', label: 'Soil type', type: 'select', options: soilOptions },
          { name: 'water_availability', label: 'Water availability', type: 'select', options: ['High', 'Medium', 'Low'].map((v) => ({ value: v, label: v })) },
          { name: 'notes', label: 'Notes', type: 'textarea', placeholder: 'Anything to remember about this field…' },
        ]} />
    </div>
  );
}

const varietySchema = z.object({ name: z.string().trim().min(1, 'Variety name is required'), category: z.string().trim().optional().or(z.literal('')) });

export function Crops() {
  const fields = useFields();
  const qc = useQueryClient(); const toast = useToast();
  const [status, setStatus] = useState('');
  const [varietyOpen, setVarietyOpen] = useState(false);
  const fieldName = useMemo(() => Object.fromEntries((fields.data || []).map((f) => [f.id, f.name])), [fields.data]);
  const fieldOptions = (fields.data || []).map((f) => ({ value: f.id, label: f.name }));
  const { register, handleSubmit, reset, formState: { errors } } = useForm({ resolver: zodResolver(varietySchema) });
  const addVariety = useMutation({
    mutationFn: (v) => api.post('/crops/varieties', { name: v.name, ...(v.category ? { category: v.category } : {}) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['crop-varieties'] }); setVarietyOpen(false); reset(); toast.success('Crop variety added.'); },
    onError: (e) => toast.error(errMsg(e)),
  });
  const statusOptions = ['planned', 'growing', 'harvested', 'failed'].map((v) => ({ value: v, label: titleCase(v) }));
  return (
    <div>
      <PageHeader title="Crops" description="Track every crop from planting to harvest."
        action={<button className="btn-secondary" onClick={() => setVarietyOpen(true)}><Plus className="h-4 w-4" />Add variety</button>} />
      <CrudManager title="Crops" singular="Crop" endpoint="/crops" queryKey="crops"
        params={status ? { status } : undefined} schema={cropSchema}
        searchKeys={['name', 'category', 'growth_stage']}
        emptyDescription={fieldOptions.length ? 'Add a crop to track its growth stage and harvest date.' : 'Add a farm and a field first, then plant a crop.'}
        headerExtra={(
          <label className="w-full sm:w-48"><span className="sr-only">Filter by status</span>
            <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All statuses</option>{statusOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select></label>
        )}
        columns={[
          { key: 'name', label: 'Crop', render: (r) => <span className="font-semibold">{r.name}</span> },
          { key: 'field_id', label: 'Field', render: (r) => fieldName[r.field_id] || `#${r.field_id}` },
          { key: 'category', label: 'Category', render: (r) => r.category || '—' },
          { key: 'growth_stage', label: 'Growth stage', render: (r) => r.growth_stage || '—' },
          { key: 'status', label: 'Status', render: (r) => <span className="badge">{titleCase(r.status)}</span> },
          { key: 'planting_date', label: 'Planted', render: (r) => fmtDate(r.planting_date) },
          { key: 'expected_harvest_date', label: 'Expected harvest', render: (r) => fmtDate(r.expected_harvest_date) },
        ]}
        fields={[
          { name: 'field_id', label: 'Field *', type: 'select', options: fieldOptions, numeric: true },
          { name: 'name', label: 'Crop name *', placeholder: 'e.g. Wheat' },
          { name: 'category', label: 'Category', placeholder: 'e.g. Cereal, Vegetable, Fruit' },
          { name: 'planting_date', label: 'Planting date', type: 'date' },
          { name: 'expected_harvest_date', label: 'Expected harvest date', type: 'date' },
          { name: 'growth_stage', label: 'Growth stage', type: 'select', options: ['Germination', 'Seedling', 'Vegetative', 'Flowering', 'Fruiting', 'Maturity'].map((v) => ({ value: v, label: v })) },
          { name: 'status', label: 'Status', type: 'select', options: statusOptions, default: 'growing' },
          { name: 'notes', label: 'Notes', type: 'textarea' },
        ]} />
      <Modal open={varietyOpen} title="Add crop variety" onClose={() => setVarietyOpen(false)}>
        <form onSubmit={handleSubmit((v) => addVariety.mutate(v))} className="space-y-4" noValidate>
          <FormInput label="Variety name *" placeholder="e.g. Punjab-2011 Wheat" error={errors.name} {...register('name')} />
          <FormInput label="Category" placeholder="e.g. Cereal" error={errors.category} {...register('category')} />
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setVarietyOpen(false)}>Cancel</button>
            <button className="btn-primary" disabled={addVariety.isPending}>{addVariety.isPending ? 'Saving…' : 'Add variety'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
