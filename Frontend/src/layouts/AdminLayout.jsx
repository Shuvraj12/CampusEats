
import Sidebar from '../components/Sidebar'
import Navbar from '../components/Navbar'

function AdminLayout({ children }) {
  return (
    <div className="flex min-h-screen bg-slate-50">

      <Sidebar />

      <div className="min-w-0 flex-1">
        <Navbar />

        <main className="p-6 md:p-8">
          {children}
        </main>
      </div>

    </div>
  )
}

export default AdminLayout
