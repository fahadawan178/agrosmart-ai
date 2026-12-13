import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CloudRain, MapPin } from 'lucide-react';
import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api from '../services/api';
import { asArray, fmtDate, fmtNum, titleCase } from '../utils/helpers';
import { useFarms } from '../hooks/useApiList';
import WeatherCard from '../components/WeatherCard';
import { FormInput } from '../components/FormFields';
import { ChartCard, EmptyState, ErrorState, LoadingSpinner, PageHeader } from '../components/ui';
import { weatherCoordsSchema } from '../validations/schemas';

export default function Weather() {
  const farms = useFarms();
  const [farmId, setFarmId] = useState('');
  const [coords, setCoords] = useState(null);
  const effectiveFarmId = farmId || farms.data?.[0]?.id || '';
  const params = coords ? { latitude: coords.latitude, longitude: coords.longitude } : effectiveFarmId ? { farm_id: effectiveFarmId } : null;

  const current = useQuery({ queryKey: ['weather-current', params], enabled: !!params,
    queryFn: async () => (await api.get('/weather/current', { params })).data });
  const forecast = useQuery({ queryKey: ['weather-forecast', params], enabled: !!params,
    queryFn: async () => { const d = (await api.get('/weather/forecast', { params })).data; return asArray(d?.daily || d); } });

  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(weatherCoordsSchema) });
  const daily = forecast.data || [];
  const chartData = daily.map((d) => ({ date: fmtDate(d.date), 'Max °C': d.temp_max, 'Min °C': d.temp_min, 'Rain mm': d.rainfall }));

  return (
    <div>
      <PageHeader title="Weather" description="Current conditions and a 7-day forecast for your farm." />
      <div className="card mb-4 grid gap-4 md:grid-cols-2">
        <div>
          <label className="label" htmlFor="weather-farm">Select farm</label>
          <select id="weather-farm" className="input" value={effectiveFarmId}
            onChange={(e) => { setFarmId(e.target.value); setCoords(null); }}>
            <option value="">Choose a farm…</option>
            {(farms.data || []).map((f) => <option key={f.id} value={f.id}>{f.name} — {f.location}</option>)}
          </select>
          {farms.data?.length === 0 && <p className="mt-2 text-xs text-slate-500">No farms yet — add one, or enter coordinates manually.</p>}
        </div>
        <form onSubmit={handleSubmit((v) => setCoords(v))} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2" noValidate>
          <FormInput label="Latitude" type="number" step="any" placeholder="30.1575" error={errors.latitude} {...register('latitude')} />
          <FormInput label="Longitude" type="number" step="any" placeholder="71.5249" error={errors.longitude} {...register('longitude')} />
          <button className="btn-primary"><MapPin className="h-4 w-4" />Check</button>
        </form>
      </div>

      {!params ? <div className="card"><EmptyState title="Choose a farm or enter coordinates" description="Weather for that location will appear here." /></div>
        : current.isLoading ? <LoadingSpinner label="Loading weather…" />
        : current.isError ? <ErrorState error={current.error} message="Weather could not be loaded for this location. Check the farm coordinates and try again." onRetry={() => current.refetch()} />
        : (
          <div className="space-y-4">
            <WeatherCard weather={current.data} title={coords ? `Weather · ${coords.latitude}, ${coords.longitude}` : `Weather · ${farms.data?.find((f) => String(f.id) === String(effectiveFarmId))?.name || 'Farm'}`} />
            <section>
              <h2 className="mb-3 text-lg font-bold">7-day forecast</h2>
              {forecast.isLoading ? <LoadingSpinner label="Loading forecast…" />
                : forecast.isError ? <ErrorState error={forecast.error} onRetry={() => forecast.refetch()} />
                : daily.length ? (
                  <>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
                      {daily.slice(0, 7).map((d, i) => (
                        <article key={d.date || i} className="card p-4 text-center">
                          <p className="text-sm font-bold">{fmtDate(d.date)}</p>
                          <p className="mt-1 text-xs capitalize text-slate-500 dark:text-slate-400">{titleCase(d.condition || '—')}</p>
                          <p className="mt-3 text-xl font-extrabold text-brand-700 dark:text-brand-300">{fmtNum(d.temp_max, '°')}</p>
                          <p className="text-sm text-slate-500">{fmtNum(d.temp_min, '°')} min</p>
                          <p className="mt-2 flex items-center justify-center gap-1 text-xs text-cyan-700 dark:text-cyan-300"><CloudRain className="h-3.5 w-3.5" />{fmtNum(d.rainfall, ' mm')}</p>
                          <p className="text-xs text-slate-400">Wind {fmtNum(d.wind_speed, ' km/h')}</p>
                        </article>
                      ))}
                    </div>
                    <div className="mt-4">
                      <ChartCard title="Temperature & rainfall outlook">
                        <ResponsiveContainer width="100%" height={300}>
                          <ComposedChart data={chartData}>
                            <CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="date" tick={{ fontSize: 12 }} />
                            <YAxis yAxisId="temp" /><YAxis yAxisId="rain" orientation="right" />
                            <Tooltip /><Legend />
                            <Bar yAxisId="rain" dataKey="Rain mm" fill="#0891b2" radius={[6, 6, 0, 0]} />
                            <Line yAxisId="temp" type="monotone" dataKey="Max °C" stroke="#16a34a" strokeWidth={2} />
                            <Line yAxisId="temp" type="monotone" dataKey="Min °C" stroke="#65a30d" strokeWidth={2} strokeDasharray="5 4" />
                          </ComposedChart>
                        </ResponsiveContainer>
                      </ChartCard>
                    </div>
                  </>
                ) : <div className="card"><EmptyState title="No forecast available" description="The weather service returned no daily forecast for this location." /></div>}
            </section>
          </div>
        )}
    </div>
  );
}
