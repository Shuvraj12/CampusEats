const express = require('express')
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const { pool } = require('../config/db')
const { protect } = require('../middleware/authMiddleware')

const router = express.Router()

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Check whether an admin exists
router.get('/status', async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT id FROM admins LIMIT 1')
    res.json({ adminExists: rows.length > 0 })
  } catch (error) {
    console.error('Auth status error:', error)
    res.status(500).json({ message: 'Failed to check admin status' })
  }
})

// Register first admin only (transactional to prevent race conditions)
router.post('/register', async (req, res) => {
  const { name, email, password } = req.body || {}

  if (typeof name !== 'string' || typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({
      message: 'Enter valid name, email, and password.'
    })
  }

  const trimmedName = name.trim()
  const normalizedEmail = email.trim().toLowerCase()

  if (!trimmedName || !normalizedEmail || password.length < 8) {
    return res.status(400).json({
      message: 'Enter all details. Password must be at least 8 characters.'
    })
  }

  if (!EMAIL_REGEX.test(normalizedEmail)) {
    return res.status(400).json({ message: 'Enter a valid email address.' })
  }

  let connection
  try {
    connection = await pool.getConnection()
    await connection.beginTransaction()

    // Lock existing rows check inside transaction to serialize first-admin creation
    const [existing] = await connection.execute('SELECT id FROM admins LIMIT 1 FOR UPDATE')
    if (existing.length > 0) {
      await connection.rollback()
      return res.status(403).json({
        message: 'Admin registration is already closed'
      })
    }

    const hashedPassword = await bcrypt.hash(password, 10)

    await connection.execute(
      'INSERT INTO admins (name, email, password) VALUES (?, ?, ?)',
      [trimmedName, normalizedEmail, hashedPassword]
    )

    await connection.commit()

    return res.status(201).json({
      message: 'First admin registered successfully'
    })
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback()
      } catch (rollbackError) {
        console.error('Rollback error:', rollbackError)
      }
    }
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'An admin with this email already exists' })
    }
    console.error('Register error:', error)
    return res.status(500).json({ message: 'Registration failed' })
  } finally {
    if (connection) connection.release()
  }
})

// Admin login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {}

    if (typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ message: 'Enter email and password' })
    }

    const normalizedEmail = email.trim().toLowerCase()
    if (!normalizedEmail || !password) {
      return res.status(400).json({ message: 'Enter email and password' })
    }

    if (!process.env.JWT_SECRET) {
      console.error('JWT_SECRET is not configured')
      return res.status(500).json({ message: 'Server configuration error' })
    }

    const [rows] = await pool.execute(
      'SELECT id, name, email, password FROM admins WHERE email = ?',
      [normalizedEmail]
    )
    const admin = rows[0]

    if (!admin || !(await bcrypt.compare(password, admin.password))) {
      return res.status(401).json({
        message: 'Invalid email or password'
      })
    }

    const token = jwt.sign(
      { id: admin.id, role: 'admin' },
      process.env.JWT_SECRET,
      { expiresIn: '1d' }
    )

    return res.json({
      message: 'Login successful',
      token,
      admin: {
        id: admin.id,
        name: admin.name,
        email: admin.email
      }
    })
  } catch (error) {
    console.error('Login error:', error)
    return res.status(500).json({ message: 'Login failed' })
  }
})

// Validate current session token and return admin profile
router.get('/me', protect, async (req, res) => {
  try {
    const [rows] = await pool.execute(
      'SELECT id, name, email FROM admins WHERE id = ?',
      [req.admin.id]
    )
    const admin = rows[0]
    if (!admin) {
      return res.status(401).json({ message: 'Admin account not found' })
    }
    return res.json({ admin })
  } catch (error) {
    console.error('Fetch admin error:', error)
    return res.status(500).json({ message: 'Failed to load admin profile' })
  }
})

module.exports = router
