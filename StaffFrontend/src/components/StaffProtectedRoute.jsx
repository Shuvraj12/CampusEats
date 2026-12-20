import { Navigate } from 'react-router-dom'
import { useStaffAuth } from '../context/useStaffAuth'

function StaffProtectedRoute({ children, allowPasswordChange = false }) {
  const { isAuthenticated, mustChangePassword } = useStaffAuth()

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  if (mustChangePassword && !allowPasswordChange) {
    return <Navigate to="/change-password" replace />
  }

  return children
}

export default StaffProtectedRoute
