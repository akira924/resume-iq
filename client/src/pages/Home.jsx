import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { ROLE, ROLE_LABELS } from '../constants'
import Sidebar from '../components/Sidebar'

const ADMIN_ITEMS = [
  { id: 'users', label: 'Users' },
  { id: 'analytics', label: 'Analytics' },
]
const USER_ITEMS = [
  { id: 'profile', label: 'Profile' },
  { id: 'ai-prompt', label: 'AI Prompt' },
  { id: 'resume', label: 'Resume' },
]

export default function Home() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const items = user.role === ROLE.ADMIN ? ADMIN_ITEMS : USER_ITEMS
  // /home/users -> 'users'; /home -> null
  const selectedId = location.pathname.split('/')[2] || null

  // Navigating (instead of logging out directly) lets the current page block it,
  // e.g. Profile with unsaved changes.
  function onLogout() {
    navigate('/logout')
  }

  return (
    <div className="layout">
      <Sidebar
        items={items}
        selectedId={selectedId}
        onSelect={(id) => navigate(`/home/${id}`)}
        footer={
          <div className="sidebar-user">
            <div>
              <div className="sidebar-user-name">{user.name}</div>
              <div className="muted">{ROLE_LABELS[user.role] ?? user.role}</div>
            </div>
            <button type="button" className="secondary small" onClick={onLogout}>
              Log out
            </button>
          </div>
        }
      />

      <main className="main">
        <Outlet />
      </main>
    </div>
  )
}
