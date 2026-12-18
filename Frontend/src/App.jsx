import { Routes, Route, Navigate, useLocation } from 'react-router-dom'

import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import Inventory from './pages/Inventory'
import Employees from './pages/Employees'
import Stock from './pages/Stock'
import ProtectedRoute from './components/ProtectedRoute'
import TopNavigation from './components/TopNavigation'
import { useAuth } from './context/useAuth'

function ComingSoon({ title }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
      <h1 className="text-2xl font-bold text-slate-800">{title}</h1>
      <p className="mt-2 text-sm text-slate-500">
        This module is not implemented yet.
      </p>
    </div>
  )
}

function App() {
  const location = useLocation()
  const { isAuthenticated } = useAuth()

  const isAuthPage = location.pathname === '/login' || location.pathname === '/register'
  const showTopNav = isAuthenticated && !isAuthPage

  return (
    <div className="min-h-screen bg-slate-50">
      {showTopNav && <TopNavigation />}

      <main className={isAuthPage ? '' : 'p-6'}>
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
            path="/products"
            element={
              <ProtectedRoute>
                <ComingSoon title="Food Products" />
              </ProtectedRoute>
            }
          />

          <Route
            path="/feedback"
            element={
              <ProtectedRoute>
                <ComingSoon title="Feedback & Complaints" />
              </ProtectedRoute>
            }
          />

          <Route
            path="/notifications"
            element={
              <ProtectedRoute>
                <ComingSoon title="Notifications" />
              </ProtectedRoute>
            }
          />

          <Route
            path="/reports"
            element={
              <ProtectedRoute>
                <ComingSoon title="Sales & Reports" />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  )
}

export default App
