import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import AuthLayout from '../layouts/AuthLayout'
import DashboardLayout from '../layouts/DashboardLayout'
import PublicLayout from '../layouts/PublicLayout'

import LandingPage from '../pages/public/LandingPage'
import PublicSearchPage from '../pages/public/PublicSearchPage'
import LocationDetailPage from '../pages/public/LocationDetailPage'

import LoginPage from '../pages/auth/LoginPage'
import RegisterUserPage from '../pages/auth/RegisterUserPage'
import RegisterProviderPage from '../pages/auth/RegisterProviderPage'
import ForgotPasswordPage from '../pages/auth/ForgotPasswordPage'
import ResetPasswordPage from '../pages/auth/ResetPasswordPage'

import DashboardPage from '../pages/app/DashboardPage'
import ProfilePage from '../pages/app/ProfilePage'
import NotificationsPage from '../pages/app/NotificationsPage'
import SearchPage from '../pages/app/SearchPage'
import VehiclesPage from '../pages/app/VehiclesPage'
import BookingsPage from '../pages/app/BookingsPage'
import BookingDetailPage from '../pages/app/BookingDetailPage'
import PaymentsPage from '../pages/app/PaymentsPage'
import ReviewsPage from '../pages/app/ReviewsPage'
import ComplaintsPage from '../pages/app/ComplaintsPage'

import ProviderProfilePage from '../pages/provider/ProviderProfilePage'
import DocumentsPage from '../pages/provider/DocumentsPage'
import ProviderLocationsPage from '../pages/provider/LocationsPage'
import LocationManagePage from '../pages/provider/LocationManagePage'
import ProviderBookingsPage from '../pages/provider/BookingsPage'
import ProviderBookingDetailPage from '../pages/provider/BookingDetailPage'
import ProviderScanPage from '../pages/provider/ScanPage'
import ProviderReportsPage from '../pages/provider/ReportsPage'
import ProviderCommissionsPage from '../pages/provider/CommissionsPage'
import ProviderReviewsPage from '../pages/provider/ReviewsPage'
import ProviderComplaintsPage from '../pages/provider/ComplaintsPage'

import ProvidersPage from '../pages/admin/ProvidersPage'
import AdminLocationsPage from '../pages/admin/LocationsPage'
import UsersPage from '../pages/admin/UsersPage'
import AdminBookingsPage from '../pages/admin/BookingsPage'
import AdminPaymentsPage from '../pages/admin/PaymentsPage'
import RefundsPage from '../pages/admin/RefundsPage'
import AdminCommissionsPage from '../pages/admin/CommissionsPage'
import PromosPage from '../pages/admin/PromosPage'
import AdminReviewsPage from '../pages/admin/ReviewsPage'
import AdminComplaintsPage from '../pages/admin/ComplaintsPage'
import AdminReportsPage from '../pages/admin/ReportsPage'
import AuditLogsPage from '../pages/admin/AuditLogsPage'
import AdminsPage from '../pages/admin/AdminsPage'
import SettingsPage from '../pages/admin/SettingsPage'

import NotFoundPage from '../pages/NotFoundPage'
import { RequireAuth, RequireRole } from './guards'
import { useAuthStore } from '../stores/authStore'

function GuestOnly() {
  const token = useAuthStore((s) => s.token)
  const user = useAuthStore((s) => s.user)
  const location = useLocation()
  if (token && user) {
    const from = location.state?.from
    const destination = typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : '/app'
    return <Navigate to={destination} replace />
  }
  return <Outlet />
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/parkir" element={<PublicSearchPage />} />
        <Route path="/parkir/:slug" element={<LocationDetailPage />} />
      </Route>

      <Route element={<GuestOnly />}>
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterUserPage />} />
          <Route path="/register/provider" element={<RegisterProviderPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
        </Route>
      </Route>

      <Route element={<RequireAuth />}>
        <Route path="/app" element={<DashboardLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="notifications" element={<NotificationsPage />} />

          <Route element={<RequireRole roles={['user']} />}>
            <Route path="search" element={<SearchPage />} />
            <Route path="search/:slug" element={<LocationDetailPage />} />
            <Route path="vehicles" element={<VehiclesPage />} />
            <Route path="bookings" element={<BookingsPage />} />
            <Route path="bookings/:id" element={<BookingDetailPage />} />
            <Route path="payments" element={<PaymentsPage />} />
            <Route path="reviews" element={<ReviewsPage />} />
            <Route path="complaints" element={<ComplaintsPage />} />
          </Route>

          <Route element={<RequireRole roles={['provider']} />}>
            <Route path="provider/profile" element={<ProviderProfilePage />} />
            <Route path="provider/documents" element={<DocumentsPage />} />
            <Route path="provider/locations" element={<ProviderLocationsPage />} />
            <Route path="provider/locations/:id" element={<LocationManagePage />} />
            <Route path="provider/bookings" element={<ProviderBookingsPage />} />
            <Route path="provider/bookings/:id" element={<ProviderBookingDetailPage />} />
            <Route path="provider/scan" element={<ProviderScanPage />} />
            <Route path="provider/reports" element={<ProviderReportsPage />} />
            <Route path="provider/commissions" element={<ProviderCommissionsPage />} />
            <Route path="provider/reviews" element={<ProviderReviewsPage />} />
            <Route path="provider/complaints" element={<ProviderComplaintsPage />} />
          </Route>

          <Route element={<RequireRole roles={['admin']} />}>
            <Route path="admin/providers" element={<ProvidersPage />} />
            <Route path="admin/locations" element={<AdminLocationsPage />} />
            <Route path="admin/users" element={<UsersPage />} />
            <Route path="admin/bookings" element={<AdminBookingsPage />} />
            <Route path="admin/payments" element={<AdminPaymentsPage />} />
            <Route path="admin/refunds" element={<RefundsPage />} />
            <Route path="admin/commissions" element={<AdminCommissionsPage />} />
            <Route path="admin/promos" element={<PromosPage />} />
            <Route path="admin/reviews" element={<AdminReviewsPage />} />
            <Route path="admin/complaints" element={<AdminComplaintsPage />} />
            <Route path="admin/reports" element={<AdminReportsPage />} />
            <Route path="admin/audit-logs" element={<AuditLogsPage />} />
            <Route path="admin/admins" element={<AdminsPage />} />
            <Route path="admin/settings" element={<SettingsPage />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
