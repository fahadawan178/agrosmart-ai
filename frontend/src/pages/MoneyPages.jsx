import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api from '../services/api';
import { asArray, CHART_COLORS, fmtDate, fmtMoney, fmtNum, normalizeCounts, titleCase } from '../utils/helpers';
import { useFarms, useFields } from '../hooks/useApiList';
import CrudManager from '../components/CrudManager';
import { ChartCard, EmptyState, ErrorState, LoadingSpinner, PageHeader } from '../components/ui';
import { expenseSchema, harvestSchema } from '../validations/schemas';

const expenseCategories = ['Seeds', 'Fertilizer', 'Pesticide', 'Labor', 'Fuel', 'Machinery', 'Irrigation', 'Transport', 'Other']
  .map((v) => ({ value: v, label: v }));

export function Expenses() {
  const farms = useFarms();
  const farmName = useMemo(() => Object.fromEntries((farms.data || []).map((f) => [f.id, f.name])), [farms.data]);
  const monthly = useQuery({ queryKey: ['expenses-monthly'], queryFn: async () => asArray((await api.get('/expenses/summary/monthly')).data) });
  const months = (monthly.data || []).map((m) => ({ month: m.month, total: Number(m.total || 0) }));
  const categoryTotals = useMemo(() => {
    const totals = {};
    (monthly.data || []).forEach((m) => normalizeCounts(m.by_category).forEach((c) => { totals[c.name] = (totals[c.name] || 0) + c.value; }));
    return Object.entries(totals).map(([name, value]) => ({ name, value }));
  }, [monthly.data]);

  return (
    <div>
      <PageHeader title="Expenses" description="Track seeds, fertilizer, labor and every other farm cost." />
      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        <ChartCard title="Monthly expenses">
          {monthly.isLoading ? <LoadingSpinner /> : monthly.isError ? <ErrorState error={monthly.error} onRetry={() => monthly.refetch()} />
            : months.length ? (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={months}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="month" tick={{ fontSize: 12 }} /><YAxis />
                  <Tooltip formatter={(v) => fmtMoney(v)} /><Bar dataKey="total" name="Total" fill="#16a34a" radius={[6, 6, 0, 0]} /></BarChart>
              </ResponsiveContainer>
            ) : <EmptyState title="No monthly data yet" description="Add expenses and the monthly trend will appear here." />}
        </ChartCard>
        <ChartCard title="Expenses by category">
          {monthly.isLoading ? <LoadingSpinner /> : monthly.isError ? <ErrorState error={monthly.error} onRetry={() => monthly.refetch()} />
            : categoryTotals.length ? (
              <ResponsiveContainer width="100%" height={260}>
                <PieChart><Pie data={categoryTotals} dataKey="value" nameKey="name" outerRadius={85} label>
                  {categoryTotals.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}</Pie>
                  <Tooltip formatter={(v) => fmtMoney(v)} /><Legend /></PieChart>
              </ResponsiveContainer>
            ) : <EmptyState title="No category data yet" description="Categorised expenses will be charted here." />}
        </ChartCard>
      </div>
      <CrudManager title="Expenses" singular="Expense" endpoint="/expenses" queryKey="expenses" schema={expenseSchema}
        searchKeys={['category', 'description']} extraInvalidate={['expenses-monthly', 'reports-summary']}
        emptyDescription="Record your first expense to start tracking farm costs."
        columns={[
          { key: 'category', label: 'Category', render: (r) => <span className="badge">{titleCase(r.category)}</span> },
          { key: 'amount', label: 'Amount', render: (r) => <span className="font-semibold">{fmtMoney(r.amount)}</span> },
          { key: 'expense_date', label: 'Date', render: (r) => fmtDate(r.expense_date) },
          { key: 'farm_id', label: 'Farm', render: (r) => (r.farm_id ? farmName[r.farm_id] || `#${r.farm_id}` : '—') },
          { key: 'description', label: 'Description', render: (r) => r.description || '—' },
        ]}
        fields={[
          { name: 'category', label: 'Category *', type: 'select', options: expenseCategories },
          { name: 'amount', label: 'Amount (Rs) *', type: 'number', step: 'any' },
          { name: 'expense_date', label: 'Expense date *', type: 'date' },
          { name: 'farm_id', label: 'Farm (optional)', type: 'select', numeric: true, options: (farms.data || []).map((f) => ({ value: f.id, label: f.name })) },
          { name: 'description', label: 'Description', type: 'textarea' },
        ]} />
    </div>
  );
}

export function Harvests() {
  const fields = useFields();
  const fieldName = useMemo(() => Object.fromEntries((fields.data || []).map((f) => [f.id, f.name])), [fields.data]);
  const analytics = useQuery({ queryKey: ['harvests-analytics'], queryFn: async () => (await api.get('/harvests/analytics')).data });
  const byCrop = asArray(analytics.data?.by_crop).map((c) => ({ name: c.crop_name, total: Number(c.total || 0), unit: c.unit, count: c.count }));
  const monthlyData = asArray(analytics.data?.monthly).map((m) => ({ month: m.month, total: Number(m.total ?? m.quantity ?? 0) }));

  return (
    <div>
      <PageHeader title="Harvests" description="Record yields and see which crops perform best." />
      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        <ChartCard title="Yield by crop">
          {analytics.isLoading ? <LoadingSpinner /> : analytics.isError ? <ErrorState error={analytics.error} onRetry={() => analytics.refetch()} />
            : byCrop.length ? (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={byCrop}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" tick={{ fontSize: 12 }} /><YAxis />
                  <Tooltip formatter={(v, _n, item) => [`${fmtNum(v)} ${item?.payload?.unit || ''}`, 'Total']} />
                  <Bar dataKey="total" name="Total yield" radius={[6, 6, 0, 0]}>{byCrop.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}</Bar></BarChart>
              </ResponsiveContainer>
            ) : <EmptyState title="No harvest data yet" description="Record a harvest and yield analytics will appear here." />}
        </ChartCard>
        <ChartCard title="Monthly harvests">
          {analytics.isLoading ? <LoadingSpinner /> : analytics.isError ? <ErrorState error={analytics.error} onRetry={() => analytics.refetch()} />
            : monthlyData.length ? (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={monthlyData}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="month" tick={{ fontSize: 12 }} /><YAxis />
                  <Tooltip /><Bar dataKey="total" name="Quantity" fill="#65a30d" radius={[6, 6, 0, 0]} /></BarChart>
              </ResponsiveContainer>
            ) : <EmptyState title="No monthly harvests yet" description="Monthly yield trends will show after your first harvest." />}
        </ChartCard>
      </div>
      <CrudManager title="Harvests" singular="Harvest" endpoint="/harvests" queryKey="harvests" schema={harvestSchema}
        searchKeys={['crop_name', 'unit']} extraInvalidate={['harvests-analytics', 'reports-summary']}
        emptyDescription="Record your first harvest with its quantity and unit."
        columns={[
          { key: 'crop_name', label: 'Crop', render: (r) => <span className="font-semibold">{r.crop_name}</span> },
          { key: 'quantity', label: 'Quantity', render: (r) => `${fmtNum(r.quantity)} ${r.unit || ''}` },
          { key: 'harvest_date', label: 'Harvest date', render: (r) => fmtDate(r.harvest_date) },
          { key: 'field_id', label: 'Field', render: (r) => (r.field_id ? fieldName[r.field_id] || `#${r.field_id}` : '—') },
          { key: 'notes', label: 'Notes', render: (r) => r.notes || '—' },
        ]}
        fields={[
          { name: 'crop_name', label: 'Crop name *', placeholder: 'e.g. Wheat' },
          { name: 'harvest_date', label: 'Harvest date *', type: 'date' },
          { name: 'quantity', label: 'Quantity *', type: 'number', step: 'any' },
          { name: 'unit', label: 'Unit *', type: 'select', options: ['kg', 'maund', 'ton', 'bags', 'dozen', 'liters'].map((v) => ({ value: v, label: v })) },
          { name: 'field_id', label: 'Field (optional)', type: 'select', numeric: true, options: (fields.data || []).map((f) => ({ value: f.id, label: f.name })) },
          { name: 'notes', label: 'Notes', type: 'textarea' },
        ]} />
    </div>
  );
}
