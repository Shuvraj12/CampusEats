import { useEffect, useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { ShoppingBag, Package, Bell, Activity, LogOut, UtensilsCrossed } from 'lucide-react'
import { useStaffAuth } from '../context/useStaffAuth'
import api from '../services/api'
import ThemeToggle from './ThemeToggle'

const tabs = [
  { name: 'Sell / Student POS', path: '/', icon: ShoppingBag },
  { name: 'Inventory', path: '/inventory', icon: Package },
  { name: 'Notifications', path: '/notifications', icon: Bell },
  { name: 'My Activity', path: '/activity', icon: Activity }
]

function StaffNav() {
  const { staff, logout, mustChangePassword } = useStaffAuth()
  const navigate = useNavigate()
  const [unreadCount, setUnreadCount] = useState(0)

  useEffect(() => {
    if (mustChangePassword) return
    let active = true
    const fetchUnread = () => {
      api.get('/staff-auth/notifications')
        .then(({ data }) => {
          if (active) setUnreadCount(Number(data?.unreadCount || 0))
        })
        .catch(() => {})
    }
    fetchUnread()
    window.addEventListener('staff:notifications-updated', fetchUnread)
    const timer = setInterval(fetchUnread, 30000)
    return () => {
      active = false
      clearInterval(timer)
      window.removeEventListener('staff:notifications-updated', fetchUnread)
    }
  }, [mustChangePassword])

  const handleLogout = async () => {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <header className="border-b border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
      <div className="flex items-center justify-between gap-4 px-4">
        <div className="flex min-w-0 items-center gap-4">
          <div className="flex shrink-0 items-center gap-2 py-2.5">
            <div className="rounded-lg bg-emerald-600 p-1.5 text-white">
              <UtensilsCrossed size={18} />
            </div>
            <div className="hidden sm:block">
              <p className="text-sm font-bold leading-none text-slate-800 dark:text-slate-100">CampusEats</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Staff Portal</p>
            </div>
          </div>

          <nav className="flex min-w-0 items-center gap-1 overflow-x-auto pt-2">
            {tabs.map((tab) => {
              const Icon = tab.icon
              return (
                <NavLink
                  key={tab.path}
                  to={tab.path}
                  end={tab.path === '/'}
                  className={({ isActive }) =>
                    `flex shrink-0 items-center gap-2 rounded-t-lg border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors ${
                      isActive
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                        : 'border-transparent text-slate-500 hover:bg-slate-50 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-100'
                    }`
                  }
                >
                  <Icon size={16} />
                  {tab.name}
                  {tab.path === '/notifications' && unreadCount > 0 && (
                    <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                      {unreadCount}
                    </span>
                  )}
                </NavLink>
              )
            })}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-2.5 py-2">
          {staff?.name && (
            <div className="hidden text-right md:block">
              <p className="text-xs font-semibold leading-none text-slate-700 dark:text-slate-200">{staff.name}</p>
              <p className="mt-0.5 font-mono text-[10px] text-slate-500 dark:text-slate-400">@{staff.username}</p>
            </div>
          )}
          <ThemeToggle />
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 dark:border-slate-700 dark:text-rose-300 dark:hover:bg-rose-500/15"
          >
            <LogOut size={14} /> Logout
          </button>
        </div>
      </div>
    </header>
  )
}

export default StaffNav
