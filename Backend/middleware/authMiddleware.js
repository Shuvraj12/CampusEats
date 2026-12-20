const jwt = require('jsonwebtoken')
const { pool } = require('../config/db')

const extractToken = (req) => {
  const authHeader = req.headers.authorization || ''
  if (!authHeader.startsWith('Bearer ')) return null
  const token = authHeader.slice(7).trim()
  return token || null
}

const verifyToken = (req, res) => {
  const token = extractToken(req)
  if (!token) {
    res.status(401).json({ message: 'Authorization token required' })
    return null
  }

  if (!process.env.JWT_SECRET) {
    console.error('JWT_SECRET is not configured')
    res.status(500).json({ message: 'Server configuration error' })
    return null
  }

  try {
    return jwt.verify(token, process.env.JWT_SECRET)
  } catch (error) {
    const message = error.name === 'TokenExpiredError'
      ? 'Session expired. Please login again.'
      : 'Invalid authorization token'
    res.status(401).json({ message })
    return null
  }
}

// Admin route guard (explicitly blocks staff JWTs)
const protect = (req, res, next) => {
  const decoded = verifyToken(req, res)
  if (!decoded) return

  if (decoded.role === 'staff') {
    return res.status(403).json({ message: 'Admin access required' })
  }

  req.admin = { id: decoded.id }
  return next()
}

// Staff route guard (for future Staff Login window & sales routes)
const protectStaff = (req, res, next) => {
  const decoded = verifyToken(req, res)
  if (!decoded) return

  if (decoded.role !== 'staff') {
    return res.status(403).json({ message: 'Staff access required' })
  }

  req.staff = {
    id: decoded.id,
    username: decoded.username,
    sid: decoded.sid || null,
    mustChangePassword: Boolean(decoded.mustChangePassword)
  }
  return next()
}

// Blocks staff operational actions until the single-use password is changed
const requirePasswordChanged = async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      'SELECT status, must_change_password FROM staff WHERE id = ?',
      [req.staff.id]
    )
    const staffMember = rows[0]

    if (!staffMember) {
      return res.status(401).json({ message: 'Staff account not found' })
    }

    if (staffMember.status === 'suspended') {
      return res.status(403).json({
        code: 'ACCOUNT_SUSPENDED',
        message: 'Your staff account has been suspended by admin.'
      })
    }

    if (staffMember.status !== 'active') {
      return res.status(403).json({ message: 'Staff account is inactive' })
    }

    if (staffMember.must_change_password) {
      return res.status(403).json({
        code: 'PASSWORD_CHANGE_REQUIRED',
        message: 'You must change your temporary password before continuing.'
      })
    }

    return next()
  } catch (error) {
    console.error('Password check middleware error:', error)
    return res.status(500).json({ message: 'Authorization check failed' })
  }
}

module.exports = { protect, protectStaff, requirePasswordChanged }
