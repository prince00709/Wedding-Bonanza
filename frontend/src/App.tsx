import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { GuestExperience } from './pages/GuestExperience'
import { AdminLogin } from './pages/admin/AdminLogin'
import { AdminLayout } from './pages/admin/AdminLayout'
import { DashboardPage } from './pages/admin/DashboardPage'
import { InvitationsPage } from './pages/admin/InvitationsPage'
import { InvitationEditorPage } from './pages/admin/InvitationEditorPage'
import { useAuthStore } from './store/authStore'

export default function App() {
  const hydrate = useAuthStore((s) => s.hydrate)

  useEffect(() => {
    hydrate()
  }, [hydrate])

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/invite/demo" replace />} />
        <Route path="/invite/:slug" element={<GuestExperience />} />
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="invitations" element={<InvitationsPage />} />
          <Route path="invitations/:id" element={<InvitationEditorPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/invite/demo" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
