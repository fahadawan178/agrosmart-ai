import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from '../components/ProtectedRoute';
import DashboardLayout from '../layouts/DashboardLayout';
import { LoadingSpinner } from '../components/ui';

const Login = lazy(() => import('../pages/Login'));
const Register = lazy(() => import('../pages/Register'));
const ForgotPassword = lazy(() => import('../pages/ForgotPassword'));
const ResetPassword = lazy(() => import('../pages/ResetPassword'));
const Dashboard = lazy(() => import('../pages/Dashboard'));
const Farms = lazy(() => import('../pages/Farms'));
const Fields = lazy(() => import('../pages/Fields'));
const Crops = lazy(() => import('../pages/Crops'));
const Weather = lazy(() => import('../pages/Weather'));
const Recommendations = lazy(() => import('../pages/Recommendations'));
const DiseaseScreening = lazy(() => import('../pages/DiseaseScreening'));
const Irrigation = lazy(() => import('../pages/Irrigation'));
const Assistant = lazy(() => import('../pages/Assistant'));
const Expenses = lazy(() => import('../pages/Expenses'));
const Harvests = lazy(() => import('../pages/Harvests'));
const Reports = lazy(() => import('../pages/Reports'));
const Settings = lazy(() => import('../pages/Settings'));
const Profile = lazy(() => import('../pages/Profile'));
const NotFound = lazy(() => import('../pages/NotFound'));

export default function AppRoutes() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center"><LoadingSpinner label="Loading AgroSmart AI…" /></div>}>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<DashboardLayout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/farms" element={<Farms />} />
            <Route path="/fields" element={<Fields />} />
            <Route path="/crops" element={<Crops />} />
            <Route path="/weather" element={<Weather />} />
            <Route path="/recommendations" element={<Recommendations />} />
            <Route path="/disease-screening" element={<DiseaseScreening />} />
            <Route path="/irrigation" element={<Irrigation />} />
            <Route path="/assistant" element={<Assistant />} />
            <Route path="/expenses" element={<Expenses />} />
            <Route path="/harvests" element={<Harvests />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
