
const express = require('express')
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const { pool } = require('../config/db')

const router = express.Router()

// Check whether an admin exists
router.get('/status', async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT id FROM admins LIMIT 1')
    res.json({ adminExists: rows.length > 0 })
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
})

// Register first admin only
router.post('/register', async (req, res) => {
  try {
    const [[{ count }]] = await pool.execute('SELECT COUNT(*) AS count FROM admins')

    if (count > 0) {
      return res.status(403).json({
        message: 'Admin registration is already closed'
      })
    }

    const { name, email, password } = req.body

    if (!name || !email || !password || password.length < 8) {
      return res.status(400).json({
        message: 'Enter all details. Password must be at least 8 characters.'
      })
    }

    const hashedPassword = await bcrypt.hash(password, 10)

    await pool.execute(
      'INSERT INTO admins (name, email, password) VALUES (?, ?, ?)',
      [name.trim(), email.trim().toLowerCase(), hashedPassword]
    )

    res.status(201).json({
      message: 'First admin registered successfully'
    })
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
})

// Admin login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body

    if (!email || !password) {
      return res.status(400).json({ message: 'Enter email and password' })
    }

    const [rows] = await pool.execute(
      'SELECT id, name, email, password FROM admins WHERE email = ?',
      [email.trim().toLowerCase()]
    )
    const admin = rows[0]

    if (!admin || !(await bcrypt.compare(password, admin.password))) {
      return res.status(401).json({
        message: 'Invalid email or password'
      })
    }

    const token = jwt.sign(
      { id: admin.id },
      process.env.JWT_SECRET,
      { expiresIn: '1d' }
    )

    res.json({
      message: 'Login successful',
      token,
      admin: {
        id: admin.id,
        name: admin.name,
        email: admin.email
      }
    })
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
})

module.exports = router
