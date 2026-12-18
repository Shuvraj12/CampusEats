import { useCallback, useEffect, useState } from 'react'
import api, { AUTH_KEYS, clearStoredAuth, isTokenExpired, readStoredAdmin } from '../services/api'
import { AuthContext } from './useAuth'

const getInitialState = () => {
  const token = localStorage.getItem(AUTH_KEYS.token)
  if (!token || isTokenExpired(token)) {
    clearStoredAuth()
    return { token: null, admin: null }
  }
  return { token, admin: readStoredAdmin() }
}

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(getInitialState)

  const logout = useCallback(() => {
    clearStoredAuth()
    setAuth({ token: null, admin: null })
  }, [])

  const login = useCallback((token, admin) => {
    localStorage.setItem(AUTH_KEYS.token, token)
    localStorage.setItem(AUTH_KEYS.admin, JSON.stringify(admin))
    localStorage.setItem(AUTH_KEYS.loggedIn, 'true')
    setAuth({ token, admin })
  }, [])

  useEffect(() => {
    const handleExpired = () => {
      clearStoredAuth()
      setAuth({ token: null, admin: null })
    }
    window.addEventListener('auth:expired', handleExpired)
    return () => window.removeEventListener('auth:expired', handleExpired)
  }, [])

  // Validate stored token with backend on mount / token change
  useEffect(() => {
    if (!auth.token) return
    let active = true

    api.get('/auth/me')
      .then(({ data }) => {
        if (!active || !data?.admin) return
        localStorage.setItem(AUTH_KEYS.admin, JSON.stringify(data.admin))
        setAuth((prev) => ({ ...prev, admin: data.admin }))
      })
      .catch(() => {
        // 401 is handled by the response interceptor; ignore transient network errors here
      })

    return () => {
      active = false
    }
  }, [auth.token])

  const value = {
    token: auth.token,
    admin: auth.admin,
    isAuthenticated: Boolean(auth.token && !isTokenExpired(auth.token)),
    login,
    logout
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
