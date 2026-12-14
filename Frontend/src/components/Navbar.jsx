
import { Bell, Search, UserCircle } from 'lucide-react'

function Navbar() {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 py-4">

      <div>
        <h2 className="text-lg font-semibold text-slate-800">
          Administration
        </h2>
        <p className="text-xs text-slate-500">
          CDAC Noida Canteen Management
        </p>
      </div>

      <div className="flex items-center gap-4">

        <div className="hidden items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 sm:flex">
          <Search size={17} className="text-slate-400" />
          <input
            type="text"
            placeholder="Search..."
            className="w-32 bg-transparent text-sm outline-none"
          />
        </div>

        <button className="relative text-slate-600">
          <Bell size={21} />
          <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-red-500"></span>
        </button>

        <div className="flex items-center gap-2 border-l border-slate-200 pl-4">
          <UserCircle size={32} className="text-emerald-600" />
          <div className="hidden sm:block">
            <p className="text-sm font-semibold">Admin</p>
            <p className="text-xs text-slate-500">Administrator</p>
          </div>
        </div>

      </div>
    </header>
  )
}

export default Navbar
