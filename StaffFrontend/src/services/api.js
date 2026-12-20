import axios from 'axios'

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

export const STAFF_AUTH_KEYS = {
  token: 'staff_token',
  profile: 'staff_profile'
}

export const clearStoredStaffAuth = () => {
  localStorage.removeItem(STAFF_AUTH_KEYS.token)
  localStorage.removeItem(STAFF_AUTH_KEYS.profile)
}

export const readStoredStaff = () => {
  try {
    const raw = localStorage.getItem(STAFF_AUTH_KEYS.profile)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export const isTokenExpired = (token) => {
  if (!token || typeof token !== 'string') return true
  const parts = token.split('.')
  if (parts.length !== 3) return true
  try {
    const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')))
    if (!payload.exp) return false
    return payload.exp * 1000 <= Date.now()
  } catch {
    return true
  }
}

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' }
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(STAFF_AUTH_KEYS.token)
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status
    const code = error.response?.data?.code
    const url = error.config?.url || ''

    if ((status === 401 || code === 'ACCOUNT_SUSPENDED') && !url.includes('/staff-auth/login')) {
      clearStoredStaffAuth()
      window.dispatchEvent(new Event('staff:auth-expired'))
    }
    return Promise.reject(error)
  }
)

export const getErrorMessage = (error, fallback = 'Something went wrong') =>
  error?.response?.data?.message || error?.message || fallback

export default api
