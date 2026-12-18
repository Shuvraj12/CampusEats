
import { NavLink, useNavigate } from 'react-router-dom'
import { clearStoredAuth } from '../services/api'
import {
  LayoutDashboard,
  Utensils,
  Package,
  Users,
  MessageSquare,
  Bell,
  ChartNoAxesCombined,
  Settings,
  LogOut,
  UtensilsCrossed
} from 'lucide-react'

const menuItems = [
  { name: 'Dashboard', path: '/', icon: LayoutDashboard },
  { name: 'Food Products', path: '/products', icon: Utensils },
  { name: 'Inventory Management', path: '/inventory', icon: Package },
  { name: 'Employee Management', path: '/employees', icon: Users },
  { name: 'Feedback & Complaints', path: '/feedback', icon: MessageSquare },
  { name: 'Notifications', path: '/notifications', icon: Bell },
  { name: 'Sales & Reports', path: '/reports', icon: ChartNoAxesCombined },
]

function Sidebar() {
  const navigate = useNavigate()

  return (
    <aside className="flex w-64 shrink-0 flex-col bg-slate-900 text-white">

      {/* Logo */}
      <div className="flex items-center gap-3 border-b border-slate-700 px-5 py-6">
        <div className="rounded-xl bg-emerald-500 p-2">
          <UtensilsCrossed size={24} />
        </div>
        <div>
          <h1 className="text-lg font-bold">CDAC Canteen</h1>
          <p className="text-xs text-slate-400">Admin Panel</p>
        </div>
      </div>

      {/* Menu */}
      <nav className="flex-1 space-y-2 overflow-y-auto p-4">
        <p className="mb-4 px-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Main Menu
        </p>

        {menuItems.map((item) => {
          const Icon = item.icon

          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-3 text-sm transition ${
                  isActive
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800'
                }`
              }
            >
              <Icon size={19} />
              {item.name}
            </NavLink>
          )
        })}
      </nav>

      {/* Bottom Menu */}
      <div className="border-t border-slate-700 p-4">
        <NavLink
          to="/settings"
          className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm text-slate-300 hover:bg-slate-800"
        >
          <Settings size={19} />
          Settings
        </NavLink>

        <button
          type="button"
          onClick={() => {
            clearStoredAuth()
            navigate('/login', { replace: true })
          }}
          className="mt-2 flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm text-red-400 hover:bg-slate-800"
        >
          <LogOut size={19} />
          Logout
        </button>
      </div>
    </aside>
  )
}

export default Sidebar
