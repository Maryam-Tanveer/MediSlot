import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AdminApplicationsPage } from './pages/admin/AdminApplicationsPage';
import { AdminCounterDeskPage } from './pages/admin/AdminCounterDeskPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminFinancePage } from './pages/admin/AdminFinancePage';
import { AdminHospitalSetupPage } from './pages/admin/AdminHospitalSetupPage';
import { AdminWalkInPage } from './pages/admin/AdminWalkInPage';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { DoctorDashboardPage } from './pages/doctor/DoctorDashboardPage';
import { DoctorEarningsPage } from './pages/doctor/DoctorEarningsPage';
import { DoctorProfilePage } from './pages/doctor/DoctorProfilePage';
import { DoctorSchedulePage } from './pages/doctor/DoctorSchedulePage';
import { BookingCancelPage } from './pages/patient/BookingCancelPage';
import { BookingSuccessPage } from './pages/patient/BookingSuccessPage';
import { PatientAppointmentsPage } from './pages/patient/PatientAppointmentsPage';
import { PatientCarePage } from './pages/patient/PatientCarePage';
import { PatientDashboardPage } from './pages/patient/PatientDashboardPage';
import { PatientProfilePage } from './pages/patient/PatientProfilePage';
import { CareersApplyPage } from './pages/public/CareersApplyPage';
import { DoctorDetailPage } from './pages/public/DoctorDetailPage';
import { DoctorsPage } from './pages/public/DoctorsPage';
import { HomePage } from './pages/public/HomePage';
import { HelpdeskPage } from './pages/shared/HelpdeskPage';

export default function App() {
  return (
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
  );
}
