import { useCallback, useEffect, useState } from 'react'
import api, {
  STAFF_AUTH_KEYS,
  clearStoredStaffAuth,
  isTokenExpired,
  readStoredStaff
} from '../services/api'
import { StaffAuthContext } from './useStaffAuth'

const getInitialState = () => {
  const token = localStorage.getItem(STAFF_AUTH_KEYS.token)
  if (!token || isTokenExpired(token)) {
    clearStoredStaffAuth()
    return { token: null, staff: null }
  }
  return { token, staff: readStoredStaff() }
}

export function StaffAuthProvider({ children }) {
  const [auth, setAuth] = useState(getInitialState)

  const setSession = useCallback((token, staff) => {
    localStorage.setItem(STAFF_AUTH_KEYS.token, token)
    localStorage.setItem(STAFF_AUTH_KEYS.profile, JSON.stringify(staff))
    setAuth({ token, staff })
  }, [])

  const clearSession = useCallback(() => {
    clearStoredStaffAuth()
    setAuth({ token: null, staff: null })
  }, [])

  const logout = useCallback(async () => {
    try {
      if (localStorage.getItem(STAFF_AUTH_KEYS.token)) {
        await api.post('/staff-auth/logout')
      }
    } catch {
      // Clear local session even if server call fails
    } finally {
      clearSession()
    }
  }, [clearSession])

  useEffect(() => {
    const handleExpired = () => clearSession()
    window.addEventListener('staff:auth-expired', handleExpired)
    return () => window.removeEventListener('staff:auth-expired', handleExpired)
  }, [clearSession])

  useEffect(() => {
    if (!auth.token) return
    let active = true
    api.get('/staff-auth/me')
      .then(({ data }) => {
        if (!active || !data?.staff) return
        localStorage.setItem(STAFF_AUTH_KEYS.profile, JSON.stringify(data.staff))
        setAuth((prev) => ({ ...prev, staff: data.staff }))
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [auth.token])

  const value = {
    token: auth.token,
    staff: auth.staff,
    isAuthenticated: Boolean(auth.token && !isTokenExpired(auth.token)),
    mustChangePassword: Boolean(auth.staff?.mustChangePassword),
    setSession,
    logout
  }

  return <StaffAuthContext.Provider value={value}>{children}</StaffAuthContext.Provider>
}
