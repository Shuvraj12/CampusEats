import { Users } from 'lucide-react'

function Employees() {
  return (
    <div className="p-6">
      <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-800">
        <Users size={24} className="text-emerald-600" />
        Employee Management
      </h1>
      <p className="mt-2 text-slate-500">
        Manage your canteen employees here.
      </p>
    </div>
  )
}

export default Employees