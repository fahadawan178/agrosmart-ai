import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Leaf, Moon, Sprout, Sun } from 'lucide-react';
import api from '../services/api';
import { errMsg } from '../utils/helpers';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../components/Toast';
import { FormInput, SelectInput } from '../components/FormFields';
import { forgotSchema, loginSchema, registerSchema, resetSchema } from '../validations/schemas';

export function AuthLayout({ title, subtitle, children, footer }) {
  const { language, setLanguage, t } = useLanguage();
  const { isDark, toggleTheme } = useTheme();
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-gradient-to-br from-brand-900 via-brand-700 to-teal-700 p-10 text-white lg:flex lg:flex-col">
        <div className="flex items-center gap-3"><span className="rounded-2xl bg-white/15 p-2.5"><Leaf className="h-7 w-7" /></span>
          <p className="text-2xl font-extrabold">AgroSmart AI</p></div>
        <div className="my-auto max-w-md">
          <Sprout className="h-12 w-12 text-brand-200" />
          <h1 className="mt-4 text-4xl font-extrabold leading-tight">{t('tagline')}</h1>
          <p className="mt-3 text-brand-100">Manage farms, fields and crops, follow the weather, plan irrigation, screen leaf disease and track every rupee — from one dashboard, in English or Urdu.</p>
          <ul className="mt-6 space-y-2 text-sm text-brand-50">
            <li>✓ Weather &amp; 7-day forecast for your farm</li>
            <li>✓ AI crop recommendations and assistant</li>
            <li>✓ Expenses, harvests and downloadable reports</li>
          </ul>
        </div>
        <p className="text-xs text-brand-200">Built for farmers and farm managers.</p>
      </section>
      <section className="flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-md">
          <div className="mb-6 flex items-center justify-between">
            <div className="flex items-center gap-2 lg:hidden"><span className="rounded-xl bg-brand-600 p-2 text-white"><Leaf className="h-5 w-5" /></span><span className="font-extrabold">AgroSmart AI</span></div>
            <span className="hidden lg:block" />
            <div className="flex items-center gap-2">
              <div className="flex overflow-hidden rounded-xl border border-slate-200 text-xs font-bold dark:border-slate-700" role="group" aria-label="Language">
                <button className={`px-2.5 py-2 ${language === 'en' ? 'bg-brand-600 text-white' : ''}`} onClick={() => setLanguage('en')}>EN</button>
                <button className={`px-2.5 py-2 ${language === 'ur' ? 'bg-brand-600 text-white' : ''}`} onClick={() => setLanguage('ur')}>اردو</button>
              </div>
              <button className="rounded-xl border border-slate-200 p-2.5 dark:border-slate-700" onClick={toggleTheme} aria-label="Toggle dark mode">{isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}</button>
            </div>
          </div>
          <div className="card p-6 sm:p-8">
            <h2 className="text-2xl font-extrabold">{title}</h2>
            {subtitle && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>}
            <div className="mt-6">{children}</div>
          </div>
          {footer && <p className="mt-4 text-center text-sm text-slate-500 dark:text-slate-400">{footer}</p>}
        </div>
      </section>
    </div>
  );
}

export function Login() {
  const { login } = useAuth(); const navigate = useNavigate(); const location = useLocation(); const toast = useToast();
  const [serverError, setServerError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(loginSchema) });
  const onSubmit = async (values) => {
    setServerError('');
    try { await login(values); toast.success('Welcome back!'); navigate(location.state?.from || '/dashboard', { replace: true }); }
    catch (e) { setServerError(errMsg(e, 'Login failed. Check your email and password.')); }
  };
  return (
    <AuthLayout title="Welcome back" subtitle="Login to your AgroSmart AI account."
      footer={<>New here? <Link className="font-semibold text-brand-700 hover:underline dark:text-brand-300" to="/register">Create an account</Link></>}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <FormInput label="Email" type="email" autoComplete="email" placeholder="you@example.com" error={errors.email} {...register('email')} />
        <FormInput label="Password" type="password" autoComplete="current-password" placeholder="Your password" error={errors.password} {...register('password')} />
        {serverError && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300" role="alert">{serverError}</p>}
        <div className="flex justify-end"><Link to="/forgot-password" className="text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">Forgot password?</Link></div>
        <button className="btn-primary w-full" disabled={isSubmitting}>{isSubmitting ? 'Logging in…' : 'Login'}</button>
      </form>
    </AuthLayout>
  );
}

export function Register() {
  const { register: registerUser } = useAuth(); const navigate = useNavigate(); const toast = useToast();
  const { language } = useLanguage();
  const [serverError, setServerError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(registerSchema), defaultValues: { language } });
  const onSubmit = async (values) => {
    setServerError('');
    const payload = { ...values }; if (!payload.phone) delete payload.phone;
    try { await registerUser(payload); toast.success('Account created. Welcome to AgroSmart AI!'); navigate('/dashboard', { replace: true }); }
    catch (e) { setServerError(errMsg(e, 'Registration failed. Please try again.')); }
  };
  return (
    <AuthLayout title="Create your account" subtitle="Start managing your farm smarter today."
      footer={<>Already have an account? <Link className="font-semibold text-brand-700 hover:underline dark:text-brand-300" to="/login">Login</Link></>}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <FormInput label="Full name" autoComplete="name" placeholder="Your name" error={errors.name} {...register('name')} />
        <FormInput label="Email" type="email" autoComplete="email" placeholder="you@example.com" error={errors.email} {...register('email')} />
        <FormInput label="Phone (optional)" type="tel" autoComplete="tel" placeholder="+92 3xx xxxxxxx" error={errors.phone} {...register('phone')} />
        <SelectInput label="Preferred language" options={[{ value: 'en', label: 'English' }, { value: 'ur', label: 'اردو (Urdu)' }]} error={errors.language} {...register('language')} />
        <FormInput label="Password" type="password" autoComplete="new-password" placeholder="At least 8 characters" error={errors.password} {...register('password')} />
        {serverError && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300" role="alert">{serverError}</p>}
        <button className="btn-primary w-full" disabled={isSubmitting}>{isSubmitting ? 'Creating account…' : 'Create account'}</button>
      </form>
    </AuthLayout>
  );
}

export function ForgotPassword() {
  const toast = useToast();
  const [result, setResult] = useState(null);
  const [serverError, setServerError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(forgotSchema) });
  const onSubmit = async (values) => {
    setServerError(''); setResult(null);
    try { const { data } = await api.post('/auth/forgot-password', values); setResult(data); toast.success('Reset instructions requested.'); }
    catch (e) { setServerError(errMsg(e)); }
  };
  return (
    <AuthLayout title="Forgot password" subtitle="Enter your account email to request a password reset."
      footer={<Link className="font-semibold text-brand-700 hover:underline dark:text-brand-300" to="/login">Back to login</Link>}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <FormInput label="Email" type="email" autoComplete="email" placeholder="you@example.com" error={errors.email} {...register('email')} />
        {serverError && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300" role="alert">{serverError}</p>}
        {result && (
          <div className="rounded-xl bg-brand-50 px-3 py-3 text-sm text-brand-900 dark:bg-brand-950 dark:text-brand-100" role="status">
            <p>{result.message || 'If an account exists for this email, reset instructions have been sent.'}</p>
            {result.reset_token && (
              <div className="mt-2">
                <p className="font-semibold">Development reset token:</p>
                <code className="mt-1 block break-all rounded-lg bg-white px-2 py-1.5 text-xs dark:bg-slate-900">{result.reset_token}</code>
                <Link className="mt-2 inline-block font-semibold text-brand-700 underline dark:text-brand-300" to={`/reset-password?token=${encodeURIComponent(result.reset_token)}`}>Reset password with this token →</Link>
              </div>
            )}
          </div>
        )}
        <button className="btn-primary w-full" disabled={isSubmitting}>{isSubmitting ? 'Sending…' : 'Request reset'}</button>
      </form>
    </AuthLayout>
  );
}

export function ResetPassword() {
  const [params] = useSearchParams(); const navigate = useNavigate(); const toast = useToast();
  const [serverError, setServerError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(resetSchema), defaultValues: { token: params.get('token') || '' },
  });
  const onSubmit = async (values) => {
    setServerError('');
    try { await api.post('/auth/reset-password', values); toast.success('Password reset. Please login with your new password.'); navigate('/login'); }
    catch (e) { setServerError(errMsg(e, 'Could not reset password. The token may have expired.')); }
  };
  return (
    <AuthLayout title="Reset password" subtitle="Paste your reset token and choose a new password."
      footer={<Link className="font-semibold text-brand-700 hover:underline dark:text-brand-300" to="/forgot-password">Request a new token</Link>}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <FormInput label="Reset token" placeholder="Paste the token from your email" error={errors.token} {...register('token')} />
        <FormInput label="New password" type="password" autoComplete="new-password" placeholder="At least 8 characters" error={errors.new_password} {...register('new_password')} />
        {serverError && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300" role="alert">{serverError}</p>}
        <button className="btn-primary w-full" disabled={isSubmitting}>{isSubmitting ? 'Resetting…' : 'Reset password'}</button>
      </form>
    </AuthLayout>
  );
}
