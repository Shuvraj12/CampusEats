import { Boxes } from 'lucide-react'

function Stock() {
  return (
    <div className="p-6">
      <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-800">
        <Boxes size={24} className="text-emerald-600" />
        Stock Management
      </h1>
      <p className="mt-2 text-slate-500">
        Monitor available and low stock items here.
      </p>
    </div>
  )
}

export default Stock