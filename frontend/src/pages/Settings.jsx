import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Bell, Moon, Sun, Trash2 } from 'lucide-react';
import api, { tokenStore } from '../services/api';
import { errMsg } from '../utils/helpers';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { FormInput, SelectInput } from '../components/FormFields';
import { ConfirmationDialog, PageHeader } from '../components/ui';
import { useToast } from '../components/Toast';
import { profileSchema } from '../validations/schemas';

const PREF_KEY = 'agrosmart_notification_prefs';
const loadPrefs = () => { try { return { irrigation: true, weather: true, disease: true, ...JSON.parse(localStorage.getItem(PREF_KEY)) }; } catch { return { irrigation: true, weather: true, disease: true }; } };

export function Settings() {
  const { user, updateUser, logout } = useAuth();
  const { language, setLanguage } = useLanguage();
  const { theme, setTheme } = useTheme();
  const toast = useToast(); const navigate = useNavigate();
  const [prefs, setPrefs] = useState(loadPrefs);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const { register, handleSubmit, reset, formState: { errors } } = useForm({ resolver: zodResolver(profileSchema) });
  useEffect(() => {
    if (user) reset({ name: user.name || '', email: user.email || '', phone: user.phone || '', language: user.language || language });
  }, [user, reset, language]);

  const saveProfile = useMutation({
    mutationFn: async (values) => {
      const payload = { ...values }; if (!payload.phone) delete payload.phone;
      return (await api.put('/users/me', payload)).data;
    },
    onSuccess: (data) => {
      const u = data.user || data;
      updateUser({ ...user, ...u });
      if (u.language) setLanguage(u.language);
      toast.success('Profile updated.');
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const deleteAccount = useMutation({
    mutationFn: () => api.delete('/users/me'),
    onSuccess: async () => { tokenStore.clear(); await logout().catch(() => {}); toast.success('Your account has been deleted.'); navigate('/register'); },
    onError: (e) => toast.error(errMsg(e, 'Could not delete your account.')),
  });

  const togglePref = (key) => {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next); localStorage.setItem(PREF_KEY, JSON.stringify(next));
    toast.success('Notification preference saved on this device.');
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Settings" description="Your profile, language, theme and notifications." />
      <div className="space-y-4">
        <section className="card">
          <div className="mb-5 flex items-center gap-4">
            <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-brand-600 text-2xl font-extrabold text-white">{(user?.name || 'U').charAt(0).toUpperCase()}</span>
            <div><h2 className="text-lg font-bold">{user?.name}</h2><p className="text-sm text-slate-500 dark:text-slate-400">{user?.email}</p>
              {user?.role && <span className="badge mt-1">{user.role}</span>}</div>
          </div>
          <form onSubmit={handleSubmit((v) => saveProfile.mutate(v))} className="grid gap-4 sm:grid-cols-2" noValidate>
            <FormInput label="Full name *" autoComplete="name" error={errors.name} {...register('name')} />
            <FormInput label="Email *" type="email" autoComplete="email" error={errors.email} {...register('email')} />
            <FormInput label="Phone" type="tel" autoComplete="tel" placeholder="+92 3xx xxxxxxx" error={errors.phone} {...register('phone')} />
            <SelectInput label="Preferred language" options={[{ value: 'en', label: 'English' }, { value: 'ur', label: 'اردو (Urdu)' }]}
              error={errors.language} {...register('language', { onChange: (e) => setLanguage(e.target.value) })} />
            <div className="sm:col-span-2"><button className="btn-primary" disabled={saveProfile.isPending}>{saveProfile.isPending ? 'Saving…' : 'Save profile'}</button></div>
          </form>
        </section>

        <section className="card">
          <h2 className="font-bold">Appearance</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Choose how AgroSmart AI looks on this device.</p>
          <div className="mt-4 flex gap-2" role="group" aria-label="Theme">
            <button className={theme === 'light' ? 'btn-primary' : 'btn-secondary'} onClick={() => setTheme('light')}><Sun className="h-4 w-4" />Light</button>
            <button className={theme === 'dark' ? 'btn-primary' : 'btn-secondary'} onClick={() => setTheme('dark')}><Moon className="h-4 w-4" />Dark</button>
          </div>
          <h2 className="mt-6 font-bold">Interface language</h2>
          <div className="mt-3 flex gap-2" role="group" aria-label="Interface language">
            <button className={language === 'en' ? 'btn-primary' : 'btn-secondary'} onClick={() => setLanguage('en')}>English</button>
            <button className={language === 'ur' ? 'btn-primary' : 'btn-secondary'} onClick={() => setLanguage('ur')}>اردو</button>
          </div>
        </section>

        <section className="card">
          <h2 className="flex items-center gap-2 font-bold"><Bell className="h-5 w-5 text-brand-600" />Notification preferences</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Saved on this device.</p>
          <div className="mt-4 space-y-2">
            {[['irrigation', 'Irrigation reminders'], ['weather', 'Weather alerts'], ['disease', 'Disease screening updates']].map(([key, label]) => (
              <label key={key} className="flex cursor-pointer items-center justify-between rounded-xl bg-brand-50 px-4 py-3 text-sm font-medium dark:bg-brand-950">
                {label}
                <input type="checkbox" className="h-5 w-5 accent-brand-600" checked={!!prefs[key]} onChange={() => togglePref(key)} aria-label={label} />
              </label>
            ))}
          </div>
        </section>

        <section className="card border-red-100 dark:border-red-950">
          <h2 className="font-bold text-red-700 dark:text-red-400">Danger zone</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Deleting your account permanently removes your farms, crops and records.</p>
          <button className="btn-danger mt-4" onClick={() => setConfirmDelete(true)}><Trash2 className="h-4 w-4" />Delete my account</button>
        </section>
      </div>

      <ConfirmationDialog open={confirmDelete} title="Delete your account?"
        message="This permanently deletes your account and all farm data. This cannot be undone."
        confirmLabel="Yes, delete my account" loading={deleteAccount.isPending}
        onClose={() => setConfirmDelete(false)} onConfirm={() => deleteAccount.mutate()} />
    </div>
  );
}

export function Profile() { return <Settings />; }

export default Settings;
