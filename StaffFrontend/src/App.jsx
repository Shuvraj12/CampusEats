import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import StaffLogin from './pages/StaffLogin'
import ChangePassword from './pages/ChangePassword'
import SellProducts from './pages/SellProducts'
import StaffInventory from './pages/StaffInventory'
import StaffNotifications from './pages/StaffNotifications'
import StaffActivity from './pages/StaffActivity'
import StaffProtectedRoute from './components/StaffProtectedRoute'
import StaffNav from './components/StaffNav'
import ThemeToggle from './components/ThemeToggle'
import { useStaffAuth } from './context/useStaffAuth'

function App() {
  const location = useLocation()
  const { isAuthenticated, mustChangePassword } = useStaffAuth()

  const isAuthScreen = location.pathname === '/login' || location.pathname === '/change-password'
  const showNav = isAuthenticated && !mustChangePassword && !isAuthScreen

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 dark:bg-slate-900 dark:text-slate-100">
      {showNav && <StaffNav />}
      {isAuthScreen && (
        <div className="fixed right-4 top-4 z-50">
          <ThemeToggle />
        </div>
      )}

      <main className={isAuthScreen ? '' : 'mx-auto max-w-7xl p-6'}>
        <Routes>
          <Route path="/login" element={<StaffLogin />} />
          <Route
            path="/change-password"
            element={
              <StaffProtectedRoute allowPasswordChange>
                <ChangePassword />
              </StaffProtectedRoute>
            }
          />
          <Route
            path="/"
            element={
              <StaffProtectedRoute>
                <SellProducts />
              </StaffProtectedRoute>
            }
          />
          <Route
            path="/inventory"
            element={
              <StaffProtectedRoute>
                <StaffInventory />
              </StaffProtectedRoute>
            }
          />
          <Route
            path="/notifications"
            element={
              <StaffProtectedRoute>
                <StaffNotifications />
              </StaffProtectedRoute>
            }
          />
          <Route
            path="/activity"
            element={
              <StaffProtectedRoute>
                <StaffActivity />
              </StaffProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  )
}

export default App
