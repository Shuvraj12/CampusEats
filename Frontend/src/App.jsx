
import {
  Routes,
  Route,
  Navigate,
  useLocation
} from 'react-router-dom'

import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import Inventory from './pages/Inventory'
import Employees from './pages/Employees'
import Stock from './pages/Stock'
import TopNavigation from './components/TopNavigation'

function ProtectedRoute({ children }) {
  const isLoggedIn = localStorage.getItem('adminLoggedIn') === 'true'

  return isLoggedIn
    ? children
    : <Navigate to="/login" replace />
}

function App() {
  const location = useLocation()

  const isAdminPage = [
  '/inventory',
  '/employees',
  '/stock',
  '/products',
  '/feedback',
  '/notifications',
  '/reports'
].includes(location.pathname)

  return (
    <div className="min-h-screen bg-slate-50">

      {/* Top Navigation */}
      {isAdminPage && <TopNavigation />}

      {/* Page Content */}
      <main className="p-6">
        <Routes>

          <Route path="/login" element={<Login />} />

          <Route path="/register" element={<Register />} />

          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path="/inventory"
            element={
              <ProtectedRoute>
                <Inventory />
              </ProtectedRoute>
            }
          />

          <Route
            path="/employees"
            element={
              <ProtectedRoute>
                <Employees />
              </ProtectedRoute>
            }
          />

          <Route
            path="/stock"
            element={
              <ProtectedRoute>
                <Stock />
              </ProtectedRoute>
            }
          />

          <Route
            path="*"
            element={<Navigate to="/" replace />}
          />

        </Routes>
      </main>

    </div>
  )
}

export default App
