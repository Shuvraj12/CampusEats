import { NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  Utensils,
  Package,
  Users,
  MessageSquare,
  Bell,
  ChartNoAxesCombined,
  LogOut
} from 'lucide-react'
import { useAuth } from '../context/useAuth'
import ThemeToggle from './ThemeToggle'

const tabs = [
  { name: 'Dashboard', path: '/', icon: LayoutDashboard },
  { name: 'Food Products', path: '/products', icon: Utensils },
  { name: 'Inventory', path: '/inventory', icon: Package },
  { name: 'Staff', path: '/employees', icon: Users },
  { name: 'Feedback', path: '/feedback', icon: MessageSquare },
  { name: 'Notifications', path: '/notifications', icon: Bell },
  { name: 'Reports', path: '/reports', icon: ChartNoAxesCombined },
]

function TopNavigation() {
  const { admin, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="border-b border-slate-200 bg-white">
      <div className="flex items-center justify-between gap-4 px-4">
        <nav className="flex min-w-0 items-center gap-1 overflow-x-auto pt-2">
          {tabs.map((tab) => {
            const Icon = tab.icon

            return (
              <NavLink
                key={tab.path}
                to={tab.path}
                end={tab.path === '/'}
                className={({ isActive }) =>
                  `flex shrink-0 items-center gap-2 rounded-t-lg border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
                    isActive
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                      : 'border-transparent text-slate-500 hover:bg-slate-50 hover:text-slate-800'
                  }`
                }
              >
                <Icon size={17} />
                {tab.name}
              </NavLink>
            )
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-3 py-2">
          {admin?.name && (
            <span className="hidden text-xs font-medium text-slate-500 sm:inline">
              {admin.name}
            </span>
          )}
          <ThemeToggle />
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50"
          >
            <LogOut size={15} />
            Logout
          </button>
        </div>
      </div>
    </div>
  )
}

export default TopNavigation
