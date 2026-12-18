
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import {
  Package,
  Users,
  Boxes,
  Utensils,
  MessageSquare,
  Bell,
  ChartNoAxesCombined,
  ArrowUpRight
} from 'lucide-react'

const shortcuts = [
  {
    title: 'Food Products',
    description: 'Manage food items and prices',
    icon: Utensils,
    path: '/products',
    color: 'bg-orange-100 text-orange-600'
  },
  {
    title: 'Inventory',
    description: 'Manage canteen inventory',
    icon: Package,
    path: '/inventory',
    color: 'bg-blue-100 text-blue-600'
  },
  {
    title: 'Employees',
    description: 'Manage canteen employees',
    icon: Users,
    path: '/employees',
    color: 'bg-purple-100 text-purple-600'
  },
  {
    title: 'Stock',
    description: 'Check stock availability',
    icon: Boxes,
    path: '/stock',
    color: 'bg-emerald-100 text-emerald-600'
  },
  {
    title: 'Feedback',
    description: 'View student feedback',
    icon: MessageSquare,
    path: '/feedback',
    color: 'bg-pink-100 text-pink-600'
  },
  {
    title: 'Notifications',
    description: 'Manage announcements',
    icon: Bell,
    path: '/notifications',
    color: 'bg-yellow-100 text-yellow-600'
  },
  {
    title: 'Reports',
    description: 'View sales and reports',
    icon: ChartNoAxesCombined,
    path: '/reports',
    color: 'bg-indigo-100 text-indigo-600'
  }
]

function Dashboard() {
  const navigate = useNavigate()
  const { admin } = useAuth()

  return (
    <div className="space-y-8">

      {/* Welcome Section */}
      <div>
        <h1 className="text-2xl font-bold text-slate-800">
          Welcome back, {admin?.name || 'Admin'}!
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Here's an overview of your canteen management system.
        </p>
      </div>

      {/* Quick Access */}
      <section>
        <h2 className="mb-4 text-lg font-semibold text-slate-800">
          Quick Access
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">

          {shortcuts.map((item) => {
            const Icon = item.icon

            return (
              <div
                key={item.title}
                onClick={() => navigate(item.path)}
                className="group cursor-pointer rounded-xl border border-slate-200 bg-white p-5 transition-all duration-200 hover:-translate-y-1 hover:border-emerald-300 hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <div className={`rounded-lg p-3 ${item.color}`}>
                    <Icon size={22} />
                  </div>

                  <ArrowUpRight
                    size={18}
                    className="text-slate-400 transition-colors group-hover:text-emerald-600"
                  />
                </div>

                <h3 className="mt-4 font-semibold text-slate-800">
                  {item.title}
                </h3>

                <p className="mt-1 text-sm text-slate-500">
                  {item.description}
                </p>
              </div>
            )
          })}

        </div>
      </section>

    </div>
  )
}

export default Dashboard
