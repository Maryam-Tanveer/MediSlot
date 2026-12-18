import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/ProtectedRoute';

const HomePage = lazy(() =>
  import('./pages/public/HomePage').then((m) => ({ default: m.HomePage }))
);
const DoctorsPage = lazy(() =>
  import('./pages/public/DoctorsPage').then((m) => ({ default: m.DoctorsPage }))
);
const DoctorDetailPage = lazy(() =>
  import('./pages/public/DoctorDetailPage').then((m) => ({ default: m.DoctorDetailPage }))
);
const CareersApplyPage = lazy(() =>
  import('./pages/public/CareersApplyPage').then((m) => ({ default: m.CareersApplyPage }))
);

const LoginPage = lazy(() =>
  import('./pages/auth/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const RegisterPage = lazy(() =>
  import('./pages/auth/RegisterPage').then((m) => ({ default: m.RegisterPage }))
);

const PatientDashboardPage = lazy(() =>
  import('./pages/patient/PatientDashboardPage').then((m) => ({
    default: m.PatientDashboardPage,
  }))
);
const PatientAppointmentsPage = lazy(() =>
  import('./pages/patient/PatientAppointmentsPage').then((m) => ({
    default: m.PatientAppointmentsPage,
  }))
);
const PatientCarePage = lazy(() =>
  import('./pages/patient/PatientCarePage').then((m) => ({ default: m.PatientCarePage }))
);
const PatientProfilePage = lazy(() =>
  import('./pages/patient/PatientProfilePage').then((m) => ({ default: m.PatientProfilePage }))
);
const BookingSuccessPage = lazy(() =>
  import('./pages/patient/BookingSuccessPage').then((m) => ({ default: m.BookingSuccessPage }))
);
const BookingCancelPage = lazy(() =>
  import('./pages/patient/BookingCancelPage').then((m) => ({ default: m.BookingCancelPage }))
);

const DoctorDashboardPage = lazy(() =>
  import('./pages/doctor/DoctorDashboardPage').then((m) => ({ default: m.DoctorDashboardPage }))
);
const DoctorSchedulePage = lazy(() =>
  import('./pages/doctor/DoctorSchedulePage').then((m) => ({ default: m.DoctorSchedulePage }))
);
const DoctorEarningsPage = lazy(() =>
  import('./pages/doctor/DoctorEarningsPage').then((m) => ({ default: m.DoctorEarningsPage }))
);
const DoctorProfilePage = lazy(() =>
  import('./pages/doctor/DoctorProfilePage').then((m) => ({ default: m.DoctorProfilePage }))
);

const AdminDashboardPage = lazy(() =>
  import('./pages/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const AdminCounterDeskPage = lazy(() =>
  import('./pages/admin/AdminCounterDeskPage').then((m) => ({
    default: m.AdminCounterDeskPage,
  }))
);
const AdminWalkInPage = lazy(() =>
  import('./pages/admin/AdminWalkInPage').then((m) => ({ default: m.AdminWalkInPage }))
);
const AdminApplicationsPage = lazy(() =>
  import('./pages/admin/AdminApplicationsPage').then((m) => ({
    default: m.AdminApplicationsPage,
  }))
);
const AdminHospitalSetupPage = lazy(() =>
  import('./pages/admin/AdminHospitalSetupPage').then((m) => ({
    default: m.AdminHospitalSetupPage,
  }))
);
const AdminFinancePage = lazy(() =>
  import('./pages/admin/AdminFinancePage').then((m) => ({ default: m.AdminFinancePage }))
);

const HelpdeskPage = lazy(() =>
  import('./pages/shared/HelpdeskPage').then((m) => ({ default: m.HelpdeskPage }))
);

function RouteLoadingFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-light-surface text-sm text-light-on-surface-muted dark:bg-dark-surface dark:text-dark-on-surface-muted">
      Loading MediSlot...
    </div>
  );
}

export default function App() {
  return (
    <Suspense fallback={<RouteLoadingFallback />}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/doctors" element={<DoctorsPage />} />
        <Route path="/doctors/:id" element={<DoctorDetailPage />} />
        <Route path="/careers/apply" element={<CareersApplyPage />} />

        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        <Route
          path="/patient"
          element={
            <ProtectedRoute allowedRoles={['PATIENT']}>
              <PatientDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/patient/appointments"
          element={
            <ProtectedRoute allowedRoles={['PATIENT']}>
              <PatientAppointmentsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/booking/success"
          element={
            <ProtectedRoute allowedRoles={['PATIENT']}>
              <BookingSuccessPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/booking/cancel"
          element={
            <ProtectedRoute allowedRoles={['PATIENT']}>
              <BookingCancelPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/patient/care"
          element={
            <ProtectedRoute allowedRoles={['PATIENT']}>
              <PatientCarePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/patient/profile"
          element={
            <ProtectedRoute allowedRoles={['PATIENT']}>
              <PatientProfilePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/patient/helpdesk"
          element={
            <ProtectedRoute allowedRoles={['PATIENT']}>
              <HelpdeskPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/doctor"
          element={
            <ProtectedRoute allowedRoles={['DOCTOR']}>
              <DoctorDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/doctor/schedule"
          element={
            <ProtectedRoute allowedRoles={['DOCTOR']}>
              <DoctorSchedulePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/doctor/earnings"
          element={
            <ProtectedRoute allowedRoles={['DOCTOR']}>
              <DoctorEarningsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/doctor/profile"
          element={
            <ProtectedRoute allowedRoles={['DOCTOR']}>
              <DoctorProfilePage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <AdminDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/counter"
          element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <AdminCounterDeskPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/walk-in"
          element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <AdminWalkInPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/applications"
          element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <AdminApplicationsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/setup"
          element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <AdminHospitalSetupPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/finance"
          element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <AdminFinancePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/helpdesk"
          element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <HelpdeskPage />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
