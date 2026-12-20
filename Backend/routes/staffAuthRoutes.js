const express = require('express')
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const { pool } = require('../config/db')
const { protectStaff, requirePasswordChanged } = require('../middleware/authMiddleware')
const {
  createNotification,
  notifyInventoryTransition,
  syncCurrentInventoryAlerts
} = require('../utils/inventoryNotifications')

const router = express.Router()

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/
const VALID_UNITS = new Set(['kg', 'g', 'packs', 'boxes', 'L', 'mL', 'bottles'])
const VALID_STORAGE = new Set(['Chilled', 'Ambient'])

const INVENTORY_SELECT = `
  id,
  section,
  sku,
  name,
  storage,
  qty,
  threshold,
  unit,
  DATE_FORMAT(expiry, '%Y-%m-%d') AS expiry
`

const formatInventoryItem = (row) => ({
  id: row.id,
  section: row.section,
  sku: row.sku,
  name: row.name,
  storage: row.storage || undefined,
  qty: Number(row.qty),
  threshold: Number(row.threshold),
  unit: row.unit,
  expiry: row.expiry || null
})

const parseId = (rawId) => {
  const id = Number(rawId)
  return Number.isInteger(id) && id > 0 ? id : null
}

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

// Staff login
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

    if (staff.status === 'suspended') {
      return res.status(403).json({
        code: 'ACCOUNT_SUSPENDED',
        message: 'Your staff account has been suspended by admin.'
      })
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

// Mandatory first-login password change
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
      return res.status(403).json({ message: 'Staff account is unavailable or suspended' })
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

// Staff logout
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

    await pool.execute('UPDATE staff SET last_logout_at = NOW() WHERE id = ?', [req.staff.id])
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
    if (!staff) {
      return res.status(401).json({ message: 'Staff account not found' })
    }
    if (staff.status === 'suspended') {
      return res.status(403).json({
        code: 'ACCOUNT_SUSPENDED',
        message: 'Your staff account has been suspended by admin.'
      })
    }
    if (staff.status !== 'active') {
      return res.status(401).json({ message: 'Staff account inactive' })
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

// Student lookup endpoints
router.get('/students', protectStaff, requirePasswordChanged, async (req, res) => {
  try {
    const [rows] = await pool.execute(
      'SELECT id, student_id, name, department, photo_url FROM students ORDER BY student_id ASC LIMIT 100'
    )
    return res.json({
      students: rows.map((row) => ({
        id: row.id,
        studentId: row.student_id,
        name: row.name,
        department: row.department || '',
        photoUrl: row.photo_url || ''
      }))
    })
  } catch (error) {
    console.error('List students error:', error)
    return res.status(500).json({ message: 'Failed to load students' })
  }
})

router.get('/students/:studentId', protectStaff, requirePasswordChanged, async (req, res) => {
  const rawId = String(req.params.studentId || '').trim().toUpperCase()
  if (!rawId) {
    return res.status(400).json({ message: 'Enter a Student ID' })
  }

  try {
    const [rows] = await pool.execute(
      'SELECT id, student_id, name, department, photo_url FROM students WHERE UPPER(student_id) = ?',
      [rawId]
    )
    const student = rows[0]
    if (!student) {
      return res.status(404).json({ message: `No student found with ID "${rawId}".` })
    }
    return res.json({
      student: {
        id: student.id,
        studentId: student.student_id,
        name: student.name,
        department: student.department || '',
        photoUrl: student.photo_url || ''
      }
    })
  } catch (error) {
    console.error('Lookup student error:', error)
    return res.status(500).json({ message: 'Failed to look up student' })
  }
})

// Shared inventory view for staff
router.get('/inventory', protectStaff, requirePasswordChanged, async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT ${INVENTORY_SELECT} FROM inventory_items ORDER BY id DESC`
    )
    return res.json({ items: rows.map(formatInventoryItem) })
  } catch (error) {
    console.error('Staff get inventory error:', error)
    return res.status(500).json({ message: 'Failed to load inventory' })
  }
})

// Staff can directly update expiry date / mark product expired -> syncs immediately to admin inventory
router.patch('/inventory/:id/expiry', protectStaff, requirePasswordChanged, async (req, res) => {
  const id = parseId(req.params.id)
  if (!id) {
    return res.status(400).json({ message: 'Invalid item ID' })
  }

  const rawExpiry = req.body?.expiry ? String(req.body.expiry).trim() : null
  const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 200) : ''

  if (rawExpiry !== null && !DATE_REGEX.test(rawExpiry)) {
    return res.status(400).json({ message: 'Expiry date must be in YYYY-MM-DD format.' })
  }

  try {
    const [prevRows] = await pool.execute(
      `SELECT ${INVENTORY_SELECT} FROM inventory_items WHERE id = ?`,
      [id]
    )
    if (prevRows.length === 0) {
      return res.status(404).json({ message: 'Inventory item not found' })
    }
    const prevItem = formatInventoryItem(prevRows[0])

    await pool.execute(
      'UPDATE inventory_items SET expiry = ? WHERE id = ?',
      [rawExpiry, id]
    )

    const [rows] = await pool.execute(
      `SELECT ${INVENTORY_SELECT} FROM inventory_items WHERE id = ?`,
      [id]
    )
    const nextItem = formatInventoryItem(rows[0])

    await pool.execute(
      `INSERT INTO staff_activity_logs (
         staff_id, session_id, action, inventory_item_id, product_name, notes
       ) VALUES (?, ?, 'expiry_update', ?, ?, ?)`,
      [
        req.staff.id,
        req.staff.sid,
        id,
        nextItem.name,
        `Expiry updated from ${prevItem.expiry || 'none'} to ${nextItem.expiry || 'none'}${note ? ` (${note})` : ''}`
      ]
    )

    await notifyInventoryTransition(pool, prevItem, nextItem)

    return res.json({ item: nextItem, message: 'Expiry date updated' })
  } catch (error) {
    console.error('Staff update expiry error:', error)
    return res.status(500).json({ message: 'Failed to update expiry date' })
  }
})

// Staff requests inventory update / purchase (requires admin approval)
router.post('/inventory-requests', protectStaff, requirePasswordChanged, async (req, res) => {
  const inventoryItemId = parseId(req.body?.inventoryItemId)
  if (!inventoryItemId) {
    return res.status(400).json({ message: 'Select a valid inventory item.' })
  }

  const requestType = req.body?.requestType === 'restock' ? 'restock' : 'edit'
  const requestedQty = req.body?.requestedQty !== undefined && req.body?.requestedQty !== '' && req.body?.requestedQty !== null
    ? Number(req.body.requestedQty)
    : null
  const requestedThreshold = req.body?.requestedThreshold !== undefined && req.body?.requestedThreshold !== '' && req.body?.requestedThreshold !== null
    ? Number(req.body.requestedThreshold)
    : null
  const requestedUnit = req.body?.requestedUnit ? String(req.body.requestedUnit).trim() : null
  const requestedStorage = req.body?.requestedStorage ? String(req.body.requestedStorage).trim() : null
  const requestedExpiry = req.body?.requestedExpiry ? String(req.body.requestedExpiry).trim() : null
  const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 255) : ''

  if (requestedQty !== null && (!Number.isFinite(requestedQty) || requestedQty < 0)) {
    return res.status(400).json({ message: 'Requested quantity must be a non-negative number.' })
  }
  if (requestedThreshold !== null && (!Number.isFinite(requestedThreshold) || requestedThreshold < 0)) {
    return res.status(400).json({ message: 'Requested minimum must be a non-negative number.' })
  }
  if (requestedUnit !== null && !VALID_UNITS.has(requestedUnit)) {
    return res.status(400).json({ message: 'Select a valid unit.' })
  }
  if (requestedStorage !== null && !VALID_STORAGE.has(requestedStorage)) {
    return res.status(400).json({ message: 'Select a valid storage option.' })
  }
  if (requestedExpiry !== null && !DATE_REGEX.test(requestedExpiry)) {
    return res.status(400).json({ message: 'Expiry date must be in YYYY-MM-DD format.' })
  }

  if (requestedQty === null && requestedThreshold === null && !requestedUnit && !requestedStorage && !requestedExpiry) {
    return res.status(400).json({ message: 'Enter at least one change to request.' })
  }

  try {
    const [itemRows] = await pool.execute(
      `SELECT ${INVENTORY_SELECT} FROM inventory_items WHERE id = ?`,
      [inventoryItemId]
    )
    const item = itemRows[0]
    if (!item) {
      return res.status(404).json({ message: 'Inventory item not found.' })
    }

    const [result] = await pool.execute(
      `INSERT INTO inventory_update_requests (
         inventory_item_id, staff_id, request_type, requested_qty, requested_threshold,
         requested_unit, requested_storage, requested_expiry, note, status
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [
        inventoryItemId,
        req.staff.id,
        requestType,
        requestedQty !== null ? Math.round(requestedQty * 100) / 100 : null,
        requestedThreshold !== null ? Math.round(requestedThreshold * 100) / 100 : null,
        requestedUnit,
        item.section === 'liquid' ? requestedStorage : null,
        requestedExpiry,
        note || null
      ]
    )

    const requestId = result.insertId
    const changeParts = []
    if (requestedQty !== null) changeParts.push(`Qty → ${requestedQty} ${requestedUnit || item.unit}`)
    if (requestedThreshold !== null) changeParts.push(`Min → ${requestedThreshold}`)
    if (requestedUnit) changeParts.push(`Unit → ${requestedUnit}`)
    if (requestedStorage && item.section === 'liquid') changeParts.push(`Storage → ${requestedStorage}`)
    if (requestedExpiry) changeParts.push(`Expiry → ${requestedExpiry}`)

    await pool.execute(
      `INSERT INTO staff_activity_logs (
         staff_id, session_id, action, inventory_item_id, product_name, quantity, unit, notes
       ) VALUES (?, ?, 'inventory_request', ?, ?, ?, ?, ?)`,
      [
        req.staff.id,
        req.staff.sid,
        inventoryItemId,
        item.name,
        requestedQty,
        requestedUnit || item.unit,
        `Requested (${requestType}): ${changeParts.join(', ')}${note ? ` — ${note}` : ''}`.slice(0, 255)
      ]
    )

    await createNotification(pool, {
      audience: 'admin',
      type: 'inventory_request',
      title: `Inventory Update Request: ${item.name}`,
      message: `@${req.staff.username} requested ${changeParts.join(', ')} for ${item.name} (${item.sku}).${note ? ` Note: ${note}` : ''}`,
      inventoryItemId,
      requestId
    })

    return res.status(201).json({
      message: 'Update request sent to admin for approval',
      requestId
    })
  } catch (error) {
    console.error('Create inventory request error:', error)
    return res.status(500).json({ message: 'Failed to submit update request' })
  }
})

// List staff member's own inventory update requests
router.get('/inventory-requests', protectStaff, requirePasswordChanged, async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT
         r.id,
         r.inventory_item_id,
         r.request_type,
         r.requested_qty,
         r.requested_threshold,
         r.requested_unit,
         r.requested_storage,
         DATE_FORMAT(r.requested_expiry, '%Y-%m-%d') AS requested_expiry,
         r.note,
         r.status,
         r.admin_note,
         r.reviewed_at,
         r.created_at,
         i.sku,
         i.name AS item_name,
         i.unit AS current_unit
       FROM inventory_update_requests r
       INNER JOIN inventory_items i ON i.id = r.inventory_item_id
       WHERE r.staff_id = ?
       ORDER BY r.created_at DESC, r.id DESC`,
      [req.staff.id]
    )

    return res.json({
      requests: rows.map((row) => ({
        id: row.id,
        inventoryItemId: row.inventory_item_id,
        sku: row.sku,
        itemName: row.item_name,
        requestType: row.request_type,
        requestedQty: row.requested_qty !== null ? Number(row.requested_qty) : null,
        requestedThreshold: row.requested_threshold !== null ? Number(row.requested_threshold) : null,
        requestedUnit: row.requested_unit || null,
        currentUnit: row.current_unit,
        requestedStorage: row.requested_storage || null,
        requestedExpiry: row.requested_expiry || null,
        note: row.note || '',
        status: row.status,
        adminNote: row.admin_note || '',
        reviewedAt: row.reviewed_at || null,
        createdAt: row.created_at
      }))
    })
  } catch (error) {
    console.error('Get staff requests error:', error)
    return res.status(500).json({ message: 'Failed to load requests' })
  }
})

// Record product(s) sold to a student AND subtract from admin inventory atomically
router.post('/sales', protectStaff, requirePasswordChanged, async (req, res) => {
  const rawStudentId = typeof req.body?.studentId === 'string' ? req.body.studentId.trim().toUpperCase() : ''
  const rawItems = Array.isArray(req.body?.items)
    ? req.body.items
    : [{
        inventoryItemId: req.body?.inventoryItemId,
        quantity: req.body?.quantity,
        amount: req.body?.amount,
        notes: req.body?.notes
      }]

  if (!rawStudentId) {
    return res.status(400).json({ message: 'Enter a Student ID before recording a sale.' })
  }
  if (rawItems.length === 0) {
    return res.status(400).json({ message: 'Add at least one product to the sale.' })
  }

  let connection
  try {
    connection = await pool.getConnection()
    await connection.beginTransaction()

    const [studentRows] = await connection.execute(
      'SELECT student_id, name FROM students WHERE UPPER(student_id) = ?',
      [rawStudentId]
    )
    const student = studentRows[0]
    if (!student) {
      await connection.rollback()
      return res.status(404).json({ message: `No student found with ID "${rawStudentId}".` })
    }

    const recorded = []

    for (const entry of rawItems) {
      const inventoryItemId = parseId(entry?.inventoryItemId)
      const quantity = Number(entry?.quantity)
      const amount = entry?.amount !== undefined && entry?.amount !== null && entry?.amount !== ''
        ? Number(entry.amount)
        : null
      const notes = typeof entry?.notes === 'string' ? entry.notes.trim().slice(0, 255) : ''

      if (!inventoryItemId) {
        await connection.rollback()
        return res.status(400).json({ message: 'Select a valid inventory product for each row.' })
      }
      if (!Number.isFinite(quantity) || quantity <= 0) {
        await connection.rollback()
        return res.status(400).json({ message: 'Quantity sold must be greater than zero.' })
      }
      if (amount !== null && (!Number.isFinite(amount) || amount < 0)) {
        await connection.rollback()
        return res.status(400).json({ message: 'Amount must be a non-negative number.' })
      }

      const [itemRows] = await connection.execute(
        `SELECT ${INVENTORY_SELECT} FROM inventory_items WHERE id = ? FOR UPDATE`,
        [inventoryItemId]
      )
      const prevRow = itemRows[0]
      if (!prevRow) {
        await connection.rollback()
        return res.status(404).json({ message: 'One of the selected products no longer exists.' })
      }

      const prevItem = formatInventoryItem(prevRow)
      if (prevItem.qty < quantity) {
        await connection.rollback()
        return res.status(400).json({
          message: `Insufficient stock for "${prevItem.name}". Available: ${prevItem.qty} ${prevItem.unit}.`
        })
      }

      const newQty = Math.round((prevItem.qty - quantity) * 100) / 100
      await connection.execute(
        'UPDATE inventory_items SET qty = ? WHERE id = ?',
        [newQty, inventoryItemId]
      )

      const nextItem = { ...prevItem, qty: newQty }

      const [logResult] = await connection.execute(
        `INSERT INTO staff_activity_logs (
           staff_id, session_id, action, student_id, student_name,
           inventory_item_id, product_name, quantity, unit, amount, notes
         ) VALUES (?, ?, 'sale', ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          req.staff.id,
          req.staff.sid,
          student.student_id,
          student.name,
          inventoryItemId,
          prevItem.name,
          Math.round(quantity * 100) / 100,
          prevItem.unit,
          amount !== null ? Math.round(amount * 100) / 100 : null,
          notes || `Sold to ${student.name} (${student.student_id})`
        ]
      )

      await notifyInventoryTransition(connection, prevItem, nextItem)

      recorded.push({
        saleId: logResult.insertId,
        productName: prevItem.name,
        quantity: Math.round(quantity * 100) / 100,
        unit: prevItem.unit,
        remainingQty: newQty
      })
    }

    await connection.commit()
    return res.status(201).json({
      message: `Sale recorded for ${student.name} (${student.student_id}) and inventory updated.`,
      student: { studentId: student.student_id, name: student.name },
      sales: recorded
    })
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback()
      } catch (rollbackError) {
        console.error('Sale rollback error:', rollbackError)
      }
    }
    console.error('Record sale error:', error)
    return res.status(500).json({ message: 'Failed to record sale' })
  } finally {
    if (connection) connection.release()
  }
})

// Staff member's own activity logs & sessions
router.get('/activity', protectStaff, requirePasswordChanged, async (req, res) => {
  try {
    const [activities] = await pool.execute(
      `SELECT id, action, student_id, student_name, product_name, quantity, unit, amount, notes, created_at
       FROM staff_activity_logs
       WHERE staff_id = ?
       ORDER BY created_at DESC, id DESC
       LIMIT 100`,
      [req.staff.id]
    )

    const [sessions] = await pool.execute(
      `SELECT id, login_at, logout_at
       FROM staff_sessions
       WHERE staff_id = ?
       ORDER BY login_at DESC, id DESC
       LIMIT 50`,
      [req.staff.id]
    )

    return res.json({
      activities: activities.map((row) => ({
        id: row.id,
        action: row.action,
        studentId: row.student_id || null,
        studentName: row.student_name || null,
        productName: row.product_name || null,
        quantity: row.quantity !== null ? Number(row.quantity) : null,
        unit: row.unit || null,
        amount: row.amount !== null ? Number(row.amount) : null,
        notes: row.notes || '',
        createdAt: row.created_at
      })),
      sessions: sessions.map((row) => ({
        id: row.id,
        loginAt: row.login_at,
        logoutAt: row.logout_at || null
      }))
    })
  } catch (error) {
    console.error('Staff own activity error:', error)
    return res.status(500).json({ message: 'Failed to load activity' })
  }
})

// Staff notifications (audience in 'staff', 'both')
router.get('/notifications', protectStaff, requirePasswordChanged, async (req, res) => {
  try {
    await syncCurrentInventoryAlerts()

    const [rows] = await pool.execute(
      `SELECT id, audience, type, title, message, inventory_item_id, request_id, is_read_staff, created_at
       FROM notifications
       WHERE audience IN ('staff', 'both')
       ORDER BY created_at DESC, id DESC
       LIMIT 150`
    )

    const items = rows.map((row) => ({
      id: row.id,
      audience: row.audience,
      type: row.type,
      title: row.title,
      message: row.message,
      inventoryItemId: row.inventory_item_id,
      requestId: row.request_id,
      isRead: Boolean(row.is_read_staff),
      createdAt: row.created_at
    }))

    return res.json({
      notifications: items,
      unreadCount: items.filter((i) => !i.isRead).length
    })
  } catch (error) {
    console.error('Staff get notifications error:', error)
    return res.status(500).json({ message: 'Failed to load notifications' })
  }
})

router.patch('/notifications/read-all', protectStaff, requirePasswordChanged, async (req, res) => {
  try {
    await pool.execute(
      `UPDATE notifications SET is_read_staff = 1 WHERE audience IN ('staff', 'both') AND is_read_staff = 0`
    )
    return res.json({ message: 'All notifications marked as read' })
  } catch (error) {
    console.error('Staff read-all notifications error:', error)
    return res.status(500).json({ message: 'Failed to mark notifications as read' })
  }
})

router.patch('/notifications/:id/read', protectStaff, requirePasswordChanged, async (req, res) => {
  const id = parseId(req.params.id)
  if (!id) {
    return res.status(400).json({ message: 'Invalid notification ID' })
  }

  try {
    await pool.execute(
      `UPDATE notifications SET is_read_staff = 1 WHERE id = ? AND audience IN ('staff', 'both')`,
      [id]
    )
    return res.json({ message: 'Notification marked as read' })
  } catch (error) {
    console.error('Staff read notification error:', error)
    return res.status(500).json({ message: 'Failed to update notification' })
  }
})

module.exports = router
