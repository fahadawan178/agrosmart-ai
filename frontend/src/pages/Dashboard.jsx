import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Droplets, Map, Plus, Sprout, Tractor, Wallet } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api from '../services/api';
import { asArray, CHART_COLORS, fmtDate, fmtDateTime, fmtMoney, normalizeCounts, titleCase } from '../utils/helpers';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useFarms } from '../hooks/useApiList';
import WeatherCard from '../components/WeatherCard';
import { ChartCard, DashboardCard, EmptyState, ErrorState, LoadingSpinner, PageHeader } from '../components/ui';

export default function Dashboard() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const summary = useQuery({ queryKey: ['dashboard-summary'], queryFn: async () => (await api.get('/dashboard/summary')).data });
  const farms = useFarms();
  const firstFarm = farms.data?.[0];
  const weather = useQuery({
    queryKey: ['weather-current', firstFarm?.id],
    queryFn: async () => (await api.get('/weather/current', { params: { farm_id: firstFarm.id } })).data,
    enabled: !!firstFarm?.id,
  });
  const alerts = useQuery({
    queryKey: ['irrigation-alerts', firstFarm?.id],
    queryFn: async () => { const d = (await api.get('/irrigation/alerts', { params: { farm_id: firstFarm.id } })).data; return Array.isArray(d) ? d : asArray(d?.alerts || d); },
    enabled: !!firstFarm?.id,
  });

  if (summary.isLoading) return <LoadingSpinner label="Loading your dashboard…" />;
  if (summary.isError) return <ErrorState error={summary.error} onRetry={() => summary.refetch()} />;
  const s = summary.data || {};
  const expenseData = normalizeCounts(s.expense_by_category);
  const cropData = normalizeCounts(s.crop_status_counts);
  const activities = asArray(s.recent_activities);
  const upcoming = asArray(s.upcoming_irrigation);

  return (
    <div>
      <PageHeader title={`${t('welcome')}${user?.name ? `, ${user.name.split(' ')[0]}` : ''} 👋`}
        description="Here is what is happening across your farms today."
        action={<Link to="/farms" className="btn-primary"><Plus className="h-4 w-4" />Add farm</Link>} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <DashboardCard title="Total farms" value={s.total_farms ?? 0} icon={Tractor} />
        <DashboardCard title="Total fields" value={s.total_fields ?? 0} icon={Map} />
        <DashboardCard title="Active crops" value={s.active_crops ?? 0} icon={Sprout} />
        <DashboardCard title="Total expenses" value={fmtMoney(s.total_expenses)} icon={Wallet} />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-5">
        <div className="xl:col-span-3">
          {farms.isLoading ? <div className="card"><LoadingSpinner label="Loading farms…" /></div>
            : !firstFarm ? (
              <div className="card"><EmptyState title="Add your first farm to see local weather"
                description="Once you add a farm with its location, live weather and irrigation alerts will appear here."
                action={<Link to="/farms" className="btn-primary mt-2"><Plus className="h-4 w-4" />Add farm</Link>} /></div>
            ) : weather.isLoading ? <div className="card"><LoadingSpinner label="Loading weather…" /></div>
            : weather.isError ? <ErrorState error={weather.error} message="Weather is unavailable right now. Check the farm location and try again." onRetry={() => weather.refetch()} />
            : <WeatherCard weather={weather.data} title={`Weather · ${firstFarm.name}`} />}
          {alerts.data?.length > 0 && (
            <div className="mt-4 space-y-2" role="alert">
              {alerts.data.map((a, i) => (
                <div key={i} className={`flex items-start gap-2 rounded-2xl border px-4 py-3 text-sm ${a.level === 'high' || a.level === 'critical' ? 'border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200' : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200'}`}>
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /><span><strong className="capitalize">{a.level || 'Alert'}:</strong> {a.message}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="xl:col-span-2"><ChartCard title="Expenses by category">
          {expenseData.length ? (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart><Pie data={expenseData} dataKey="value" nameKey="name" outerRadius={85} label>
                {expenseData.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}</Pie>
                <Tooltip formatter={(v) => fmtMoney(v)} /><Legend /></PieChart>
            </ResponsiveContainer>
          ) : <EmptyState title="No expenses recorded yet" description="Add an expense to see the breakdown here." action={<Link to="/expenses" className="btn-secondary mt-2">Go to expenses</Link>} />}
        </ChartCard></div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <ChartCard title="Crops by status">
          {cropData.length ? (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={cropData}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" tick={{ fontSize: 12 }} /><YAxis allowDecimals={false} />
                <Tooltip /><Bar dataKey="value" name="Crops" radius={[6, 6, 0, 0]}>{cropData.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}</Bar></BarChart>
            </ResponsiveContainer>
          ) : <EmptyState title="No crops yet" description="Add a crop to track its status here." action={<Link to="/crops" className="btn-secondary mt-2">Go to crops</Link>} />}
        </ChartCard>

        <section className="card">
          <h2 className="mb-3 font-bold">Upcoming irrigation</h2>
          {upcoming.length ? <ul className="space-y-3">{upcoming.slice(0, 5).map((u, i) => (
            <li key={u.id || i} className="flex items-start gap-3 text-sm">
              <span className="rounded-xl bg-cyan-100 p-2 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-300"><Droplets className="h-4 w-4" /></span>
              <span><span className="font-medium">{u.field_name || u.crop_name || `Field ${u.field_id ?? ''}`}</span>
                <span className="block text-xs text-slate-500">{fmtDate(u.scheduled_date)}{u.method ? ` · ${titleCase(u.method)}` : ''}{u.water_quantity_liters ? ` · ${Number(u.water_quantity_liters).toLocaleString()} L` : ''}</span></span>
            </li>))}</ul>
            : <EmptyState title="No irrigation planned" description="Plan irrigation so you never miss a watering." action={<Link to="/irrigation" className="btn-secondary mt-2">Plan irrigation</Link>} />}
        </section>

        <section className="card">
          <h2 className="mb-3 font-bold">Recent activity</h2>
          {activities.length ? <ul className="space-y-3">{activities.slice(0, 6).map((a, i) => (
            <li key={a.id || i} className="text-sm">
              <span className="badge me-2">{titleCase(a.type || 'activity')}</span>
              <span>{a.description}</span>
              <span className="block text-xs text-slate-400">{fmtDateTime(a.created_at)}</span>
            </li>))}</ul>
            : <EmptyState title="No activity yet" description="Your recent farm activity will show up here." />}
        </section>
      </div>
    </div>
  );
}
