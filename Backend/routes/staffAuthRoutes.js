const express = require('express')
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const { pool } = require('../config/db')
const { protectStaff, requirePasswordChanged } = require('../middleware/authMiddleware')

const router = express.Router()

const signStaffToken = (staff, sessionId) =>
  jwt.sign(
    {
      id: staff.id,
      role: 'staff',
      username: staff.username,
      sid: sessionId,
      mustChangePassword: Boolean(staff.must_change_password)
    },
    process.env.JWT_SECRET,
    { expiresIn: '12h' }
  )

// Staff login (ready for future separate Staff Login window)
router.post('/login', async (req, res) => {
  const { username, password } = req.body || {}

  if (typeof username !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ message: 'Enter username and password' })
  }

  const normalizedUsername = username.trim().toLowerCase()
  if (!normalizedUsername || !password) {
    return res.status(400).json({ message: 'Enter username and password' })
  }

  if (!process.env.JWT_SECRET) {
    console.error('JWT_SECRET is not configured')
    return res.status(500).json({ message: 'Server configuration error' })
  }

  let connection
  try {
    connection = await pool.getConnection()
    const [rows] = await connection.execute(
      `SELECT id, username, name, role, shift, status, password_hash, must_change_password
       FROM staff WHERE username = ?`,
      [normalizedUsername]
    )
    const staff = rows[0]

    if (!staff || !(await bcrypt.compare(password, staff.password_hash))) {
      return res.status(401).json({ message: 'Invalid username or password' })
    }

    if (staff.status !== 'active') {
      return res.status(403).json({ message: 'Your staff account is inactive. Contact admin.' })
    }

    await connection.beginTransaction()

    const [sessionResult] = await connection.execute(
      'INSERT INTO staff_sessions (staff_id, login_at) VALUES (?, NOW())',
      [staff.id]
    )
    const sessionId = sessionResult.insertId

    await connection.execute(
      'UPDATE staff SET last_login_at = NOW() WHERE id = ?',
      [staff.id]
    )

    const loginNote = staff.must_change_password
      ? 'Logged in with single-use password (change required)'
      : 'Logged in'

    await connection.execute(
      `INSERT INTO staff_activity_logs (staff_id, session_id, action, notes)
       VALUES (?, ?, 'login', ?)`,
      [staff.id, sessionId, loginNote]
    )

    await connection.commit()

    const token = signStaffToken(staff, sessionId)

    return res.json({
      message: staff.must_change_password
        ? 'Login successful. Please change your temporary password.'
        : 'Login successful',
      token,
      mustChangePassword: Boolean(staff.must_change_password),
      staff: {
        id: staff.id,
        username: staff.username,
        name: staff.name,
        role: staff.role,
        shift: staff.shift,
        mustChangePassword: Boolean(staff.must_change_password)
      }
    })
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback()
      } catch (rollbackError) {
        console.error('Staff login rollback error:', rollbackError)
      }
    }
    console.error('Staff login error:', error)
    return res.status(500).json({ message: 'Login failed' })
  } finally {
    if (connection) connection.release()
  }
})

// Mandatory first-login password change (also usable for regular password changes)
router.post('/change-password', protectStaff, async (req, res) => {
  const { currentPassword, newPassword } = req.body || {}

  if (typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
    return res.status(400).json({ message: 'Enter current and new password' })
  }

  if (newPassword.length < 8) {
    return res.status(400).json({ message: 'New password must be at least 8 characters' })
  }

  if (currentPassword === newPassword) {
    return res.status(400).json({ message: 'New password must be different from your current password' })
  }

  try {
    const [rows] = await pool.execute(
      `SELECT id, username, name, role, shift, status, password_hash
       FROM staff WHERE id = ?`,
      [req.staff.id]
    )
    const staff = rows[0]

    if (!staff || staff.status !== 'active') {
      return res.status(403).json({ message: 'Staff account is inactive or not found' })
    }

    if (!(await bcrypt.compare(currentPassword, staff.password_hash))) {
      return res.status(401).json({ message: 'Current password is incorrect' })
    }

    const newHash = await bcrypt.hash(newPassword, 10)
    await pool.execute(
      `UPDATE staff
       SET password_hash = ?, must_change_password = 0, password_changed_at = NOW()
       WHERE id = ?`,
      [newHash, staff.id]
    )

    await pool.execute(
      `INSERT INTO staff_activity_logs (staff_id, session_id, action, notes)
       VALUES (?, ?, 'password_changed', 'Password changed by staff member')`,
      [staff.id, req.staff.sid]
    )

    const token = signStaffToken({ ...staff, must_change_password: 0 }, req.staff.sid)

    return res.json({
      message: 'Password changed successfully',
      token,
      mustChangePassword: false,
      staff: {
        id: staff.id,
        username: staff.username,
        name: staff.name,
        role: staff.role,
        shift: staff.shift,
        mustChangePassword: false
      }
    })
  } catch (error) {
    console.error('Staff change password error:', error)
    return res.status(500).json({ message: 'Failed to change password' })
  }
})

// Staff logout (closes session and logs logout timestamp)
router.post('/logout', protectStaff, async (req, res) => {
  try {
    if (req.staff.sid) {
      await pool.execute(
        'UPDATE staff_sessions SET logout_at = NOW() WHERE id = ? AND staff_id = ? AND logout_at IS NULL',
        [req.staff.sid, req.staff.id]
      )
    } else {
      await pool.execute(
        'UPDATE staff_sessions SET logout_at = NOW() WHERE staff_id = ? AND logout_at IS NULL',
        [req.staff.id]
      )
    }

    await pool.execute(
      'UPDATE staff SET last_logout_at = NOW() WHERE id = ?',
      [req.staff.id]
    )

    await pool.execute(
      `INSERT INTO staff_activity_logs (staff_id, session_id, action, notes)
       VALUES (?, ?, 'logout', 'Logged out')`,
      [req.staff.id, req.staff.sid]
    )

    return res.json({ message: 'Logged out successfully' })
  } catch (error) {
    console.error('Staff logout error:', error)
    return res.status(500).json({ message: 'Failed to log out' })
  }
})

// Verify staff session profile
router.get('/me', protectStaff, async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT id, username, name, role, shift, status, must_change_password
       FROM staff WHERE id = ?`,
      [req.staff.id]
    )
    const staff = rows[0]
    if (!staff || staff.status !== 'active') {
      return res.status(401).json({ message: 'Staff account unavailable' })
    }
    return res.json({
      staff: {
        id: staff.id,
        username: staff.username,
        name: staff.name,
        role: staff.role,
        shift: staff.shift,
        mustChangePassword: Boolean(staff.must_change_password)
      }
    })
  } catch (error) {
    console.error('Staff profile error:', error)
    return res.status(500).json({ message: 'Failed to load staff profile' })
  }
})

// Record a product sale (blocked until single-use password is changed)
router.post('/sales', protectStaff, requirePasswordChanged, async (req, res) => {
  const productName = typeof req.body?.productName === 'string' ? req.body.productName.trim() : ''
  const quantity = Number(req.body?.quantity)
  const unit = typeof req.body?.unit === 'string' ? req.body.unit.trim() : 'pcs'
  const amount = req.body?.amount !== undefined && req.body?.amount !== null && req.body?.amount !== ''
    ? Number(req.body.amount)
    : null
  const notes = typeof req.body?.notes === 'string' ? req.body.notes.trim().slice(0, 255) : null

  if (!productName || productName.length > 150) {
    return res.status(400).json({ message: 'Enter a valid product name (max 150 characters).' })
  }
  if (!Number.isFinite(quantity) || quantity <= 0) {
    return res.status(400).json({ message: 'Quantity must be a positive number.' })
  }
  if (unit.length > 30) {
    return res.status(400).json({ message: 'Unit must be 30 characters or fewer.' })
  }
  if (amount !== null && (!Number.isFinite(amount) || amount < 0)) {
    return res.status(400).json({ message: 'Amount must be a non-negative number.' })
  }

  try {
    const [result] = await pool.execute(
      `INSERT INTO staff_activity_logs (staff_id, session_id, action, product_name, quantity, unit, amount, notes)
       VALUES (?, ?, 'sale', ?, ?, ?, ?, ?)`,
      [
        req.staff.id,
        req.staff.sid,
        productName,
        Math.round(quantity * 100) / 100,
        unit || 'pcs',
        amount !== null ? Math.round(amount * 100) / 100 : null,
        notes || null
      ]
    )

    return res.status(201).json({
      message: 'Sale recorded',
      saleId: result.insertId
    })
  } catch (error) {
    console.error('Record sale error:', error)
    return res.status(500).json({ message: 'Failed to record sale' })
  }
})

module.exports = router
