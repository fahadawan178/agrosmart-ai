import { CloudRain, Droplets, Thermometer, Wind } from 'lucide-react';
import { fmtDateTime, fmtNum, titleCase } from '../utils/helpers';

export default function WeatherCard({ weather, title = 'Current weather' }) {
  if (!weather) return null;
  const items = [
    { icon: Thermometer, label: 'Temperature', value: fmtNum(weather.temperature, '°C') },
    { icon: Droplets, label: 'Humidity', value: fmtNum(weather.humidity, '%') },
    { icon: CloudRain, label: 'Rainfall', value: fmtNum(weather.rainfall, ' mm') },
    { icon: Wind, label: 'Wind speed', value: fmtNum(weather.wind_speed, ' km/h') },
  ];
  return (
    <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-brand-700 via-brand-600 to-teal-600 p-5 text-white shadow-soft" aria-label={title}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><h2 className="font-bold">{title}</h2><p className="text-sm text-brand-100">{titleCase(weather.condition || '—')}</p></div>
        <p className="text-4xl font-extrabold">{fmtNum(weather.temperature, '°C')}</p>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {items.map(({ icon: Icon, label, value }) => (
          <div key={label} className="rounded-xl bg-white/15 p-3 backdrop-blur">
            <Icon className="h-4 w-4 text-brand-100" /><p className="mt-1 text-xs text-brand-100">{label}</p><p className="font-bold">{value}</p>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-brand-100">Observed {fmtDateTime(weather.observed_at)}{weather.source ? ` · Source: ${weather.source}` : ''}</p>
    </section>
  );
}
