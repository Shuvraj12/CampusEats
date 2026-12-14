
import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  Utensils,
  Package,
  Users,
  Boxes,
  MessageSquare,
  Bell,
  ChartNoAxesCombined
} from 'lucide-react'

const tabs = [
  { name: 'Dashboard', path: '/', icon: LayoutDashboard },
  { name: 'Food Products', path: '/products', icon: Utensils },
  { name: 'Inventory', path: '/inventory', icon: Package },
  { name: 'Staff', path: '/employees', icon: Users },
  { name: 'Stock', path: '/stock', icon: Boxes },
  { name: 'Feedback', path: '/feedback', icon: MessageSquare },
  { name: 'Notifications', path: '/notifications', icon: Bell },
  { name: 'Reports', path: '/reports', icon: ChartNoAxesCombined },
]

function TopNavigation() {
  return (
    <div className="border-b border-slate-200 bg-white">
      <nav className="flex items-center gap-1 overflow-x-auto px-4 pt-2">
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
    </div>
  )
}

export default TopNavigation
