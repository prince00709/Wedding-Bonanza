import { lazy, Suspense, useEffect, type ComponentType } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { MarketingHome } from './pages/MarketingHome'
import { useAuthStore } from './store/authStore'

function named<T extends Record<string, unknown>, K extends keyof T>(loader: () => Promise<T>, key: K) {
  return lazy(() => loader().then((m) => ({ default: m[key] as ComponentType })))
}

const ThemesShowcase = named(() => import('./pages/ThemesShowcase'), 'ThemesShowcase')
const SampleInvites = named(() => import('./pages/SampleInvites'), 'SampleInvites')
const GuestExperience = named(() => import('./pages/GuestExperience'), 'GuestExperience')
const AdminLogin = named(() => import('./pages/admin/AdminLogin'), 'AdminLogin')
const AdminForgotPassword = named(() => import('./pages/admin/AdminForgotPassword'), 'AdminForgotPassword')
const AdminResetPassword = named(() => import('./pages/admin/AdminResetPassword'), 'AdminResetPassword')
const AdminLayout = named(() => import('./pages/admin/AdminLayout'), 'AdminLayout')
const DashboardPage = named(() => import('./admin/pages/OverviewPage'), 'OverviewPage')
const InvitationsPage = named(() => import('./admin/pages/InvitationsPage'), 'InvitationsPage')
const InvitationStudio = named(() => import('./admin/pages/InvitationStudio'), 'InvitationStudio')
const MediaLibraryPage = named(() => import('./admin/pages/MediaLibraryPage'), 'MediaLibraryPage')
const ThemesPage = named(() => import('./admin/pages/ThemesPage'), 'ThemesPage')
const MarketingSitePage = named(() => import('./admin/pages/MarketingSitePage'), 'MarketingSitePage')
const SettingsPage = named(() => import('./admin/pages/SettingsPage'), 'SettingsPage')
const LoginPageEditor = named(() => import('./admin/pages/LoginPageEditor'), 'LoginPageEditor')
const LoginPreviewFrame = named(() => import('./admin/pages/LoginPreviewFrame'), 'LoginPreviewFrame')
const OrdersAdminPage = named(() => import('./admin/pages/OrdersPage'), 'OrdersPage')
const CustomersAdminPage = named(() => import('./admin/pages/CustomersPage'), 'CustomersPage')
const CouponsAdminPage = named(() => import('./admin/pages/CouponsPage'), 'CouponsPage')
const DesignsCommercePage = named(() => import('./admin/pages/DesignsPage'), 'DesignsPage')
const SupportAdminPage = named(() => import('./admin/pages/SupportPage'), 'SupportPage')
const DesignDetail = named(() => import('./pages/DesignDetail'), 'DesignDetail')
const Checkout = named(() => import('./pages/Checkout'), 'Checkout')
const CheckoutResult = named(() => import('./pages/CheckoutResult'), 'CheckoutResult')
const Pricing = named(() => import('./pages/InfoPages'), 'Pricing')
const Contact = named(() => import('./pages/InfoPages'), 'Contact')
const Terms = named(() => import('./pages/InfoPages'), 'Terms')
const Privacy = named(() => import('./pages/InfoPages'), 'Privacy')
const RefundPolicy = named(() => import('./pages/InfoPages'), 'RefundPolicy')
const CookiePolicy = named(() => import('./pages/InfoPages'), 'CookiePolicy')
const Accessibility = named(() => import('./pages/InfoPages'), 'Accessibility')
const AccountLogin = named(() => import('./pages/account/AccountAuth'), 'AccountLogin')
const AccountRegister = named(() => import('./pages/account/AccountAuth'), 'AccountRegister')
const AccountForgot = named(() => import('./pages/account/AccountAuth'), 'AccountForgot')
const AccountReset = named(() => import('./pages/account/AccountAuth'), 'AccountReset')
const AccountLayout = named(() => import('./pages/account/AccountLayout'), 'AccountLayout')
const AccountDashboard = named(() => import('./pages/account/AccountDashboard'), 'AccountDashboard')
const AccountOrders = named(() => import('./pages/account/AccountOrders'), 'AccountOrders')
const AccountProfile = named(() => import('./pages/account/AccountOrders'), 'AccountProfile')
const InvitationHub = named(() => import('./pages/account/InvitationHub'), 'InvitationHub')
const CustomerStudio = named(() => import('./pages/account/CustomerStudio'), 'CustomerStudio')

function RouteFallback() {
  return <div className="route-fallback" aria-busy="true" />
}

export default function App() {
  const hydrate = useAuthStore((s) => s.hydrate)

  useEffect(() => {
    hydrate()
  }, [hydrate])

  return (
    <BrowserRouter>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<MarketingHome />} />
          <Route path="/themes" element={<ThemesShowcase />} />
          <Route path="/themes/:slug" element={<DesignDetail />} />
          <Route path="/samples" element={<SampleInvites />} />
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/refund-policy" element={<RefundPolicy />} />
          <Route path="/cookies" element={<CookiePolicy />} />
          <Route path="/accessibility" element={<Accessibility />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/checkout/result" element={<CheckoutResult />} />
          <Route path="/invite/:slug" element={<GuestExperience />} />
          <Route path="/i/:slug" element={<GuestExperience />} />
          <Route path="/account/login" element={<AccountLogin />} />
          <Route path="/account/register" element={<AccountRegister />} />
          <Route path="/account/forgot-password" element={<AccountForgot />} />
          <Route path="/account/reset-password" element={<AccountReset />} />
          <Route path="/account/invitations/:id/studio" element={<CustomerStudio />} />
          <Route path="/account" element={<AccountLayout />}>
            <Route index element={<AccountDashboard />} />
            <Route path="orders" element={<AccountOrders />} />
            <Route path="profile" element={<AccountProfile />} />
            <Route path="invitations/:id" element={<InvitationHub />} />
          </Route>
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/admin/login-preview" element={<LoginPreviewFrame />} />
          <Route path="/admin/forgot-password" element={<AdminForgotPassword />} />
          <Route path="/admin/reset-password" element={<AdminResetPassword />} />
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="marketing" element={<MarketingSitePage />} />
            <Route path="themes" element={<ThemesPage />} />
            <Route path="invitations" element={<InvitationsPage />} />
            <Route path="invitations/:id" element={<InvitationStudio />} />
            <Route path="media" element={<MediaLibraryPage />} />
            <Route path="login-appearance" element={<LoginPageEditor />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="orders" element={<OrdersAdminPage />} />
            <Route path="customers" element={<CustomersAdminPage />} />
            <Route path="coupons" element={<CouponsAdminPage />} />
            <Route path="designs" element={<DesignsCommercePage />} />
            <Route path="support" element={<SupportAdminPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
