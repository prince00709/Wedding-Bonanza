import { Navigate, NavLink, Outlet } from 'react-router-dom'
import { useEffect } from 'react'
import { useAuthStore } from '../../store/authStore'

export function AdminLayout() {
  const { token, user, hydrate, logout } = useAuthStore()

  useEffect(() => {
    hydrate()
  }, [hydrate])

  if (!token && !localStorage.getItem('wb_admin_token')) {
    return <Navigate to="/admin/login" replace />
  }

  return (
    <div className="admin-shell">
      <aside>
        <div className="brand">
          <span>Wedding Bonanza</span>
          <small>Studio Admin</small>
        </div>
        <nav>
          <NavLink to="/admin" end>
            Dashboard
          </NavLink>
          <NavLink to="/admin/invitations">Invitations</NavLink>
        </nav>
        <div className="admin-user">
          <p>{user?.name || 'Admin'}</p>
          <button type="button" onClick={() => void logout()}>
            Sign out
          </button>
        </div>
      </aside>
      <main>
        <Outlet />
      </main>
    </div>
  )
}
