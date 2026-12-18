import { useEffect, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import api, { getErrorMessage } from '../services/api'
import { useAuth } from '../context/useAuth'
import './Login.css'

function Login() {
  const navigate = useNavigate()
  const { isAuthenticated, login } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [adminExists, setAdminExists] = useState(null)

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/', { replace: true })
    }
  }, [isAuthenticated, navigate])

  useEffect(() => {
    let active = true
    api.get('/auth/status')
      .then(({ data }) => {
        if (active) setAdminExists(Boolean(data?.adminExists))
      })
      .catch(() => {
        // Keep null if status endpoint is unreachable
      })
    return () => {
      active = false
    }
  }, [])

  const handleLogin = async (e) => {
    e.preventDefault()
    setError('')

    try {
      setLoading(true)
      const { data } = await api.post('/auth/login', { email, password })
      login(data.token, data.admin)
      navigate('/', { replace: true })
    } catch (err) {
      setError(getErrorMessage(err, 'Login failed'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-container">
      <div className="login-card">

        <h1 className="login-title">CDAC Canteen</h1>
        <p className="login-subtitle">Admin Panel Login</p>

        <form onSubmit={handleLogin}>
          <label>Email Address</label>
          <input
            type="email"
            placeholder="Enter your email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <label>Password</label>
          <input
            type="password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          {error && (
            <p style={{ color: 'red', marginBottom: '15px' }}>
              {error}
            </p>
          )}

          <button
            type="submit"
            className="login-btn"
            disabled={loading}
          >
            {loading ? 'Logging in...' : 'Login'}
          </button>
        </form>

        {adminExists === false && (
          <p className="register-link">
            No admin account yet?{' '}
            <Link to="/register">Register first admin</Link>
          </p>
        )}

        <p className="login-footer">
          CDAC Canteen Management System
        </p>

      </div>
    </div>
  )
}

export default Login
