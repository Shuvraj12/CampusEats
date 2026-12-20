const crypto = require('crypto')
const express = require('express')
const bcrypt = require('bcryptjs')
const { pool } = require('../config/db')
const { protect } = require('../middleware/authMiddleware')

const router = express.Router()

const VALID_ROLES = new Set(['manager', 'cashier', 'chef', 'helper', 'cleaner'])
const VALID_SHIFTS = new Set(['morning', 'evening', 'full_day'])
const VALID_STATUSES = new Set(['active', 'suspended', 'inactive'])
const VALID_ACTIONS = new Set(['login', 'logout', 'sale', 'password_changed', 'password_reset', 'status_change', 'expiry_update', 'inventory_request'])
const USERNAME_REGEX = /^[a-z0-9._-]{3,32}$/

const generateTempPassword = (length = 12) => {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
  const lower = 'abcdefghjkmnpqrstuvwxyz'
  const digits = '23456789'
  const symbols = '@#$%&*'
  const all = upper + lower + digits + symbols

  const chars = [
    upper[crypto.randomInt(upper.length)],
    lower[crypto.randomInt(lower.length)],
    digits[crypto.randomInt(digits.length)],
    symbols[crypto.randomInt(symbols.length)]
  ]

  while (chars.length < length) {
    chars.push(all[crypto.randomInt(all.length)])
  }

  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(i + 1)
    ;[chars[i], chars[j]] = [chars[j], chars[i]]
  }

  return chars.join('')
}

const parseId = (rawId) => {
  const id = Number(rawId)
  return Number.isInteger(id) && id > 0 ? id : null
}

const formatStaff = (row) => ({
  id: row.id,
  username: row.username,
  name: row.name,
  role: row.role,
  phone: row.phone || '',
  shift: row.shift,
  status: row.status,
  mustChangePassword: Boolean(row.must_change_password),
  tempPasswordCreatedAt: row.temp_password_created_at || null,
  passwordChangedAt: row.password_changed_at || null,
  lastLoginAt: row.last_login_at || null,
  lastLogoutAt: row.last_logout_at || null,
  isOnline: Boolean(row.is_online),
  totalSalesCount: Number(row.total_sales_count || 0),
  totalUnitsSold: Number(row.total_units_sold || 0),
  totalSalesAmount: Number(row.total_sales_amount || 0),
  createdAt: row.created_at,
  updatedAt: row.updated_at
})

const formatActivity = (row) => ({
  id: row.id,
  staffId: row.staff_id,
  username: row.username,
  staffName: row.staff_name,
  role: row.role,
  sessionId: row.session_id || null,
  action: row.action,
  studentId: row.student_id || null,
  studentName: row.student_name || null,
  inventoryItemId: row.inventory_item_id || null,
  productName: row.product_name || null,
  quantity: row.quantity !== null && row.quantity !== undefined ? Number(row.quantity) : null,
  unit: row.unit || null,
  amount: row.amount !== null && row.amount !== undefined ? Number(row.amount) : null,
  notes: row.notes || null,
  createdAt: row.created_at
})

const STAFF_SELECT = `
  s.id,
  s.username,
  s.name,
  s.role,
  s.phone,
  s.shift,
  s.status,
  s.must_change_password,
  s.temp_password_created_at,
  s.password_changed_at,
  s.last_login_at,
  s.last_logout_at,
  s.created_at,
  s.updated_at,
  EXISTS(
    SELECT 1 FROM staff_sessions ss
    WHERE ss.staff_id = s.id AND ss.logout_at IS NULL
  ) AS is_online,
  (
    SELECT COUNT(*) FROM staff_activity_logs al
    WHERE al.staff_id = s.id AND al.action = 'sale'
  ) AS total_sales_count,
  (
    SELECT COALESCE(SUM(al.quantity), 0) FROM staff_activity_logs al
    WHERE al.staff_id = s.id AND al.action = 'sale'
  ) AS total_units_sold,
  (
    SELECT COALESCE(SUM(al.amount), 0) FROM staff_activity_logs al
    WHERE al.staff_id = s.id AND al.action = 'sale'
  ) AS total_sales_amount
`

const validateFields = (body = {}, requireUsername = false) => {
  const name = typeof body.name === 'string' ? body.name.trim() : ''
  const role = typeof body.role === 'string' ? body.role.trim() : 'cashier'
  const shift = typeof body.shift === 'string' ? body.shift.trim() : 'full_day'
  const status = typeof body.status === 'string' ? body.status.trim() : 'active'
  const phoneRaw = typeof body.phone === 'string' ? body.phone.trim() : ''
  const phone = phoneRaw || null

  let username = ''
  if (requireUsername) {
    username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : ''
    if (!USERNAME_REGEX.test(username)) {
      return {
        error: 'Username must be 3–32 characters using only lowercase letters, numbers, dots, underscores, or hyphens.'
      }
    }
  }

  if (!name || name.length > 100) {
    return { error: 'Enter a valid staff name (max 100 characters).' }
  }
  if (!VALID_ROLES.has(role)) {
    return { error: 'Select a valid staff role.' }
  }
  if (!VALID_SHIFTS.has(shift)) {
    return { error: 'Select a valid shift.' }
  }
  if (!VALID_STATUSES.has(status)) {
    return { error: 'Select a valid status.' }
  }
  if (phone && phone.length > 20) {
    return { error: 'Phone number must be 20 characters or fewer.' }
  }

  return { data: { username, name, role, phone, shift, status } }
}

// All staff management endpoints require an authenticated admin
router.use(protect)

// List all staff members with online status & sales totals
router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT ${STAFF_SELECT} FROM staff s ORDER BY s.id DESC`
    )
    res.json({ staff: rows.map(formatStaff) })
  } catch (error) {
    console.error('Get staff error:', error)
    res.status(500).json({ message: 'Failed to load staff list' })
  }
})

// List staff activity logs (login, logout, sales, password & status events)
router.get('/activity', async (req, res) => {
  try {
    const conditions = []
    const params = []

    if (req.query.staffId) {
      const staffId = parseId(req.query.staffId)
      if (!staffId) {
        return res.status(400).json({ message: 'Invalid staff ID filter' })
      }
      conditions.push('al.staff_id = ?')
      params.push(staffId)
    }

    if (req.query.action && req.query.action !== 'all') {
      const action = String(req.query.action).trim()
      if (!VALID_ACTIONS.has(action)) {
        return res.status(400).json({ message: 'Invalid activity action filter' })
      }
      conditions.push('al.action = ?')
      params.push(action)
    }

    const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 500)
    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''

    const [rows] = await pool.query(
      `SELECT
         al.id,
         al.staff_id,
         al.session_id,
         al.action,
         al.student_id,
         al.student_name,
         al.inventory_item_id,
         al.product_name,
         al.quantity,
         al.unit,
         al.amount,
         al.notes,
         al.created_at,
         s.username,
         s.name AS staff_name,
         s.role
       FROM staff_activity_logs al
       INNER JOIN staff s ON s.id = al.staff_id
       ${whereClause}
       ORDER BY al.created_at DESC, al.id DESC
       LIMIT ?`,
      [...params, limit]
    )

    return res.json({ activities: rows.map(formatActivity) })
  } catch (error) {
    console.error('Get staff activity error:', error)
    return res.status(500).json({ message: 'Failed to load staff activity' })
  }
})

// List staff login/logout sessions
router.get('/sessions', async (req, res) => {
  try {
    const conditions = []
    const params = []

    if (req.query.staffId) {
      const staffId = parseId(req.query.staffId)
      if (!staffId) {
        return res.status(400).json({ message: 'Invalid staff ID filter' })
      }
      conditions.push('ss.staff_id = ?')
      params.push(staffId)
    }

    const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 500)
    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''

    const [rows] = await pool.query(
      `SELECT
         ss.id,
         ss.staff_id,
         ss.login_at,
         ss.logout_at,
         s.username,
         s.name AS staff_name,
         s.role
       FROM staff_sessions ss
       INNER JOIN staff s ON s.id = ss.staff_id
       ${whereClause}
       ORDER BY ss.login_at DESC, ss.id DESC
       LIMIT ?`,
      [...params, limit]
    )

    return res.json({
      sessions: rows.map((row) => ({
        id: row.id,
        staffId: row.staff_id,
        username: row.username,
        staffName: row.staff_name,
        role: row.role,
        loginAt: row.login_at,
        logoutAt: row.logout_at || null
      }))
    })
  } catch (error) {
    console.error('Get staff sessions error:', error)
    return res.status(500).json({ message: 'Failed to load staff sessions' })
  }
})

// Create a staff member with a unique username and generated single-use password
router.post('/', async (req, res) => {
  const { error, data } = validateFields(req.body, true)
  if (error) {
    return res.status(400).json({ message: error })
  }

  const tempPassword = generateTempPassword(12)

  try {
    const passwordHash = await bcrypt.hash(tempPassword, 10)

    const [result] = await pool.execute(
      `INSERT INTO staff (
         username, name, role, phone, shift, status,
         password_hash, must_change_password, temp_password_created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, NOW())`,
      [data.username, data.name, data.role, data.phone, data.shift, data.status, passwordHash]
    )

    await pool.execute(
      `INSERT INTO staff_activity_logs (staff_id, action, notes)
       VALUES (?, 'password_reset', 'Initial single-use password generated by admin')`,
      [result.insertId]
    )

    const [rows] = await pool.execute(
      `SELECT ${STAFF_SELECT} FROM staff s WHERE s.id = ?`,
      [result.insertId]
    )

    return res.status(201).json({
      staff: formatStaff(rows[0]),
      tempPassword
    })
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        message: `Username "${data.username}" is already taken. Choose a unique username.`
      })
    }
    console.error('Create staff error:', err)
    return res.status(500).json({ message: 'Failed to create staff member' })
  }
})

// Update staff member details (username is immutable)
router.put('/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (!id) {
    return res.status(400).json({ message: 'Invalid staff ID' })
  }

  const { error, data } = validateFields(req.body, false)
  if (error) {
    return res.status(400).json({ message: error })
  }

  try {
    const [existingRows] = await pool.execute(
      'SELECT id, status FROM staff WHERE id = ?',
      [id]
    )
    const existing = existingRows[0]
    if (!existing) {
      return res.status(404).json({ message: 'Staff member not found' })
    }

    await pool.execute(
      `UPDATE staff
       SET name = ?, role = ?, phone = ?, shift = ?, status = ?
       WHERE id = ?`,
      [data.name, data.role, data.phone, data.shift, data.status, id]
    )

    if (existing.status !== data.status) {
      if (data.status === 'suspended' || data.status === 'inactive') {
        await pool.execute(
          'UPDATE staff_sessions SET logout_at = NOW() WHERE staff_id = ? AND logout_at IS NULL',
          [id]
        )
        await pool.execute('UPDATE staff SET last_logout_at = NOW() WHERE id = ?', [id])
      }
      await pool.execute(
        `INSERT INTO staff_activity_logs (staff_id, action, notes)
         VALUES (?, 'status_change', ?)`,
        [id, `Status changed from ${existing.status} to ${data.status} by admin`]
      )
    }

    const [rows] = await pool.execute(
      `SELECT ${STAFF_SELECT} FROM staff s WHERE s.id = ?`,
      [id]
    )

    return res.json({ staff: formatStaff(rows[0]) })
  } catch (err) {
    console.error('Update staff error:', err)
    return res.status(500).json({ message: 'Failed to update staff member' })
  }
})

// Reset staff member's password to a fresh single-use password
router.post('/:id/reset-password', async (req, res) => {
  const id = parseId(req.params.id)
  if (!id) {
    return res.status(400).json({ message: 'Invalid staff ID' })
  }

  const tempPassword = generateTempPassword(12)

  try {
    const passwordHash = await bcrypt.hash(tempPassword, 10)
    const [result] = await pool.execute(
      `UPDATE staff
       SET password_hash = ?, must_change_password = 1, temp_password_created_at = NOW()
       WHERE id = ?`,
      [passwordHash, id]
    )

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Staff member not found' })
    }

    await pool.execute(
      `INSERT INTO staff_activity_logs (staff_id, action, notes)
       VALUES (?, 'password_reset', 'New single-use password generated by admin')`,
      [id]
    )

    const [rows] = await pool.execute(
      `SELECT ${STAFF_SELECT} FROM staff s WHERE s.id = ?`,
      [id]
    )

    return res.json({
      staff: formatStaff(rows[0]),
      tempPassword
    })
  } catch (error) {
    console.error('Reset staff password error:', error)
    return res.status(500).json({ message: 'Failed to reset staff password' })
  }
})

// Delete a staff member (cascades sessions & activity logs)
router.delete('/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (!id) {
    return res.status(400).json({ message: 'Invalid staff ID' })
  }

  try {
    const [result] = await pool.execute('DELETE FROM staff WHERE id = ?', [id])
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Staff member not found' })
    }
    return res.json({ message: 'Staff member deleted' })
  } catch (error) {
    console.error('Delete staff error:', error)
    return res.status(500).json({ message: 'Failed to delete staff member' })
  }
})

module.exports = router
