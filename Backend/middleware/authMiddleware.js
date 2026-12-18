const jwt = require('jsonwebtoken')

const protect = (req, res, next) => {
  const authHeader = req.headers.authorization || ''

  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authorization token required' })
  }

  const token = authHeader.slice(7).trim()
  if (!token) {
    return res.status(401).json({ message: 'Authorization token required' })
  }

  if (!process.env.JWT_SECRET) {
    console.error('JWT_SECRET is not configured')
    return res.status(500).json({ message: 'Server configuration error' })
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET)
    req.admin = { id: decoded.id }
    return next()
  } catch (error) {
    const message = error.name === 'TokenExpiredError'
      ? 'Session expired. Please login again.'
      : 'Invalid authorization token'
    return res.status(401).json({ message })
  }
}

module.exports = { protect }
