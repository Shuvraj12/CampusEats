const express = require('express')
const { pool } = require('../config/db')
const { protect } = require('../middleware/authMiddleware')
const { createNotification, notifyInventoryTransition } = require('../utils/inventoryNotifications')

const router = express.Router()

const VALID_SECTIONS = new Set(['vegetables', 'masalas', 'biscuits', 'liquid', 'dairy_grains'])
const VALID_UNITS = new Set(['kg', 'g', 'packs', 'boxes', 'L', 'mL', 'bottles'])
const VALID_STORAGE = new Set(['Chilled', 'Ambient'])
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/

const SELECT_COLUMNS = `
  id,
  section,
  sku,
  name,
  storage,
  qty,
  threshold,
  unit,
  DATE_FORMAT(expiry, '%Y-%m-%d') AS expiry,
  created_at,
  updated_at
`

const formatItem = (row) => ({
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

const validatePayload = (body = {}) => {
  const section = typeof body.section === 'string' ? body.section.trim() : ''
  const sku = typeof body.sku === 'string' ? body.sku.trim().toUpperCase() : ''
  const name = typeof body.name === 'string' ? body.name.trim() : ''
  const unit = typeof body.unit === 'string' ? body.unit.trim() : ''
  const qty = Number(body.qty)
  const threshold = Number(body.threshold)
  const expiry = body.expiry ? String(body.expiry).trim() : null

  if (!VALID_SECTIONS.has(section)) {
    return { error: 'Select a valid inventory section.' }
  }
  if (!sku || sku.length > 50) {
    return { error: 'Enter a valid SKU code (max 50 characters).' }
  }
  if (!name || name.length > 150) {
    return { error: 'Enter a valid product name (max 150 characters).' }
  }
  if (!Number.isFinite(qty) || qty < 0) {
    return { error: 'Quantity must be a non-negative number.' }
  }
  if (!Number.isFinite(threshold) || threshold < 0) {
    return { error: 'Minimum threshold must be a non-negative number.' }
  }
  if (!VALID_UNITS.has(unit)) {
    return { error: 'Select a valid unit.' }
  }
  if (expiry !== null && !DATE_REGEX.test(expiry)) {
    return { error: 'Expiry date must be in YYYY-MM-DD format.' }
  }

  let storage = null
  if (section === 'liquid') {
    const rawStorage = typeof body.storage === 'string' ? body.storage.trim() : 'Chilled'
    storage = VALID_STORAGE.has(rawStorage) ? rawStorage : 'Chilled'
  }

  return {
    data: {
      section,
      sku,
      name,
      storage,
      qty: Math.round(qty * 100) / 100,
      threshold: Math.round(threshold * 100) / 100,
      unit,
      expiry
    }
  }
}

// All inventory routes require an authenticated admin
router.use(protect)

// List all inventory items
router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT ${SELECT_COLUMNS} FROM inventory_items ORDER BY id DESC`
    )
    res.json({ items: rows.map(formatItem) })
  } catch (error) {
    console.error('Get inventory error:', error)
    res.status(500).json({ message: 'Failed to load inventory items' })
  }
})

// List staff inventory update requests (for admin approval panel)
router.get('/requests', async (req, res) => {
  try {
    const allowed = new Set(['pending', 'approved', 'rejected'])
    const statusFilter = typeof req.query.status === 'string' ? req.query.status.trim() : ''
    const hasFilter = allowed.has(statusFilter)
    const whereClause = hasFilter ? 'WHERE r.status = ?' : ''
    const params = hasFilter ? [statusFilter] : []

    const [rows] = await pool.execute(
      `SELECT
         r.id,
         r.inventory_item_id,
         r.staff_id,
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
         i.section,
         i.qty AS current_qty,
         i.threshold AS current_threshold,
         i.unit AS current_unit,
         i.storage AS current_storage,
         DATE_FORMAT(i.expiry, '%Y-%m-%d') AS current_expiry,
         s.name AS staff_name,
         s.username AS staff_username
       FROM inventory_update_requests r
       INNER JOIN inventory_items i ON i.id = r.inventory_item_id
       INNER JOIN staff s ON s.id = r.staff_id
       ${whereClause}
       ORDER BY (r.status = 'pending') DESC, r.created_at DESC, r.id DESC`,
      params
    )

    const requests = rows.map((row) => ({
      id: row.id,
      inventoryItemId: row.inventory_item_id,
      sku: row.sku,
      itemName: row.item_name,
      section: row.section,
      staffId: row.staff_id,
      staffName: row.staff_name,
      staffUsername: row.staff_username,
      requestType: row.request_type,
      currentQty: Number(row.current_qty),
      currentThreshold: Number(row.current_threshold),
      currentUnit: row.current_unit,
      currentStorage: row.current_storage || null,
      currentExpiry: row.current_expiry || null,
      requestedQty: row.requested_qty !== null ? Number(row.requested_qty) : null,
      requestedThreshold: row.requested_threshold !== null ? Number(row.requested_threshold) : null,
      requestedUnit: row.requested_unit || null,
      requestedStorage: row.requested_storage || null,
      requestedExpiry: row.requested_expiry || null,
      note: row.note || '',
      status: row.status,
      adminNote: row.admin_note || '',
      reviewedAt: row.reviewed_at || null,
      createdAt: row.created_at
    }))

    const pendingCount = requests.filter((r) => r.status === 'pending').length
    return res.json({ requests, pendingCount })
  } catch (error) {
    console.error('Get inventory requests error:', error)
    return res.status(500).json({ message: 'Failed to load inventory update requests' })
  }
})

// Approve a staff inventory update request
router.post('/requests/:id/approve', async (req, res) => {
  const id = parseId(req.params.id)
  if (!id) {
    return res.status(400).json({ message: 'Invalid request ID' })
  }

  const adminNote = typeof req.body?.adminNote === 'string' ? req.body.adminNote.trim().slice(0, 255) : ''

  let connection
  try {
    connection = await pool.getConnection()
    await connection.beginTransaction()

    const [reqRows] = await connection.execute(
      `SELECT * FROM inventory_update_requests WHERE id = ? FOR UPDATE`,
      [id]
    )
    const requestRow = reqRows[0]
    if (!requestRow) {
      await connection.rollback()
      return res.status(404).json({ message: 'Request not found' })
    }
    if (requestRow.status !== 'pending') {
      await connection.rollback()
      return res.status(400).json({ message: `Request is already ${requestRow.status}.` })
    }

    const [itemRows] = await connection.execute(
      `SELECT ${SELECT_COLUMNS} FROM inventory_items WHERE id = ? FOR UPDATE`,
      [requestRow.inventory_item_id]
    )
    const prevItem = itemRows[0]
    if (!prevItem) {
      await connection.rollback()
      return res.status(404).json({ message: 'Inventory item not found' })
    }

    const nextQty = requestRow.requested_qty !== null ? Number(requestRow.requested_qty) : Number(prevItem.qty)
    const nextThreshold = requestRow.requested_threshold !== null ? Number(requestRow.requested_threshold) : Number(prevItem.threshold)
    const nextUnit = requestRow.requested_unit || prevItem.unit
    const nextStorage = prevItem.section === 'liquid'
      ? (requestRow.requested_storage || prevItem.storage || 'Chilled')
      : null
    const nextExpiry = requestRow.requested_expiry
      ? (requestRow.requested_expiry instanceof Date
        ? requestRow.requested_expiry.toISOString().slice(0, 10)
        : String(requestRow.requested_expiry).slice(0, 10))
      : prevItem.expiry

    await connection.execute(
      `UPDATE inventory_items
       SET qty = ?, threshold = ?, unit = ?, storage = ?, expiry = ?
       WHERE id = ?`,
      [nextQty, nextThreshold, nextUnit, nextStorage, nextExpiry || null, prevItem.id]
    )

    const [updatedRows] = await connection.execute(
      `SELECT ${SELECT_COLUMNS} FROM inventory_items WHERE id = ?`,
      [prevItem.id]
    )
    const nextItem = formatItem(updatedRows[0])

    await connection.execute(
      `UPDATE inventory_update_requests
       SET status = 'approved', admin_note = ?, reviewed_by = ?, reviewed_at = NOW()
       WHERE id = ?`,
      [adminNote || null, req.admin.id, id]
    )

    await notifyInventoryTransition(connection, formatItem(prevItem), nextItem)

    await createNotification(connection, {
      audience: 'staff',
      type: 'request_approved',
      title: `Request Approved: ${nextItem.name}`,
      message: `Admin approved your update for ${nextItem.name} (${nextItem.sku}). Current qty: ${nextItem.qty} ${nextItem.unit}.${adminNote ? ` Note: ${adminNote}` : ''}`,
      inventoryItemId: nextItem.id,
      requestId: id
    })

    await connection.commit()
    return res.json({ message: 'Request approved', item: nextItem })
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback()
      } catch (rollbackError) {
        console.error('Approve request rollback error:', rollbackError)
      }
    }
    console.error('Approve inventory request error:', error)
    return res.status(500).json({ message: 'Failed to approve request' })
  } finally {
    if (connection) connection.release()
  }
})

// Reject a staff inventory update request
router.post('/requests/:id/reject', async (req, res) => {
  const id = parseId(req.params.id)
  if (!id) {
    return res.status(400).json({ message: 'Invalid request ID' })
  }

  const adminNote = typeof req.body?.adminNote === 'string' ? req.body.adminNote.trim().slice(0, 255) : ''

  try {
    const [reqRows] = await pool.execute(
      `SELECT r.id, r.status, r.inventory_item_id, i.name, i.sku
       FROM inventory_update_requests r
       INNER JOIN inventory_items i ON i.id = r.inventory_item_id
       WHERE r.id = ?`,
      [id]
    )
    const requestRow = reqRows[0]
    if (!requestRow) {
      return res.status(404).json({ message: 'Request not found' })
    }
    if (requestRow.status !== 'pending') {
      return res.status(400).json({ message: `Request is already ${requestRow.status}.` })
    }

    await pool.execute(
      `UPDATE inventory_update_requests
       SET status = 'rejected', admin_note = ?, reviewed_by = ?, reviewed_at = NOW()
       WHERE id = ?`,
      [adminNote || null, req.admin.id, id]
    )

    await createNotification(pool, {
      audience: 'staff',
      type: 'request_rejected',
      title: `Request Rejected: ${requestRow.name}`,
      message: `Admin rejected your update request for ${requestRow.name} (${requestRow.sku}).${adminNote ? ` Reason: ${adminNote}` : ''}`,
      inventoryItemId: requestRow.inventory_item_id,
      requestId: id
    })

    return res.json({ message: 'Request rejected' })
  } catch (error) {
    console.error('Reject inventory request error:', error)
    return res.status(500).json({ message: 'Failed to reject request' })
  }
})

// Create an inventory item
router.post('/', async (req, res) => {
  const { error, data } = validatePayload(req.body)
  if (error) {
    return res.status(400).json({ message: error })
  }

  try {
    const [result] = await pool.execute(
      `INSERT INTO inventory_items (section, sku, name, storage, qty, threshold, unit, expiry)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [data.section, data.sku, data.name, data.storage, data.qty, data.threshold, data.unit, data.expiry]
    )

    const [rows] = await pool.execute(
      `SELECT ${SELECT_COLUMNS} FROM inventory_items WHERE id = ?`,
      [result.insertId]
    )

    const created = formatItem(rows[0])
    await notifyInventoryTransition(pool, null, created)

    return res.status(201).json({ item: created })
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'This SKU is already used.' })
    }
    console.error('Create inventory error:', err)
    return res.status(500).json({ message: 'Failed to create inventory item' })
  }
})

// Bulk update multiple inventory items atomically
router.put('/bulk', async (req, res) => {
  const updates = req.body?.items
  if (!Array.isArray(updates) || updates.length === 0) {
    return res.status(400).json({ message: 'Provide at least one item to update.' })
  }

  const validated = []
  const seenIds = new Set()
  for (const raw of updates) {
    const id = parseId(raw?.id)
    if (!id) {
      return res.status(400).json({ message: 'Each item must include a valid ID.' })
    }
    if (seenIds.has(id)) {
      return res.status(400).json({ message: `Duplicate item ID ${id} in bulk update.` })
    }
    seenIds.add(id)

    const { error, data } = validatePayload(raw)
    if (error) {
      return res.status(400).json({ message: `${raw?.sku || `Item #${id}`}: ${error}` })
    }
    validated.push({ id, data })
  }

  let connection
  try {
    connection = await pool.getConnection()
    await connection.beginTransaction()

    const ids = validated.map((entry) => entry.id)
    const placeholders = ids.map(() => '?').join(', ')

    const [prevRows] = await connection.execute(
      `SELECT ${SELECT_COLUMNS} FROM inventory_items WHERE id IN (${placeholders}) FOR UPDATE`,
      ids
    )
    const prevById = new Map(prevRows.map((row) => [row.id, formatItem(row)]))

    for (const { id, data } of validated) {
      const [result] = await connection.execute(
        `UPDATE inventory_items
         SET section = ?, sku = ?, name = ?, storage = ?, qty = ?, threshold = ?, unit = ?, expiry = ?
         WHERE id = ?`,
        [data.section, data.sku, data.name, data.storage, data.qty, data.threshold, data.unit, data.expiry, id]
      )
      if (result.affectedRows === 0) {
        await connection.rollback()
        return res.status(404).json({ message: `Inventory item #${id} not found.` })
      }
    }

    const [rows] = await connection.execute(
      `SELECT ${SELECT_COLUMNS} FROM inventory_items WHERE id IN (${placeholders})`,
      ids
    )

    const updatedItems = rows.map(formatItem)
    for (const nextItem of updatedItems) {
      await notifyInventoryTransition(connection, prevById.get(nextItem.id) || null, nextItem)
    }

    await connection.commit()
    return res.json({ items: updatedItems })
  } catch (err) {
    if (connection) {
      try {
        await connection.rollback()
      } catch (rollbackError) {
        console.error('Bulk update rollback error:', rollbackError)
      }
    }
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'One of the SKUs is already used.' })
    }
    console.error('Bulk update inventory error:', err)
    return res.status(500).json({ message: 'Failed to save inventory changes' })
  } finally {
    if (connection) connection.release()
  }
})

// Update an inventory item
router.put('/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (!id) {
    return res.status(400).json({ message: 'Invalid item ID' })
  }

  const { error, data } = validatePayload(req.body)
  if (error) {
    return res.status(400).json({ message: error })
  }

  try {
    const [prevRows] = await pool.execute(
      `SELECT ${SELECT_COLUMNS} FROM inventory_items WHERE id = ?`,
      [id]
    )
    if (prevRows.length === 0) {
      return res.status(404).json({ message: 'Inventory item not found' })
    }
    const prevItem = formatItem(prevRows[0])

    await pool.execute(
      `UPDATE inventory_items
       SET section = ?, sku = ?, name = ?, storage = ?, qty = ?, threshold = ?, unit = ?, expiry = ?
       WHERE id = ?`,
      [data.section, data.sku, data.name, data.storage, data.qty, data.threshold, data.unit, data.expiry, id]
    )

    const [rows] = await pool.execute(
      `SELECT ${SELECT_COLUMNS} FROM inventory_items WHERE id = ?`,
      [id]
    )

    const updatedItem = formatItem(rows[0])
    await notifyInventoryTransition(pool, prevItem, updatedItem)

    return res.json({ item: updatedItem })
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'This SKU is already used.' })
    }
    console.error('Update inventory error:', err)
    return res.status(500).json({ message: 'Failed to update inventory item' })
  }
})

// Atomically adjust quantity by delta
router.patch('/:id/adjust', async (req, res) => {
  const id = parseId(req.params.id)
  if (!id) {
    return res.status(400).json({ message: 'Invalid item ID' })
  }

  const delta = Number(req.body?.delta)
  if (!Number.isFinite(delta) || delta === 0) {
    return res.status(400).json({ message: 'Provide a non-zero numeric delta' })
  }

  try {
    const [prevRows] = await pool.execute(
      `SELECT ${SELECT_COLUMNS} FROM inventory_items WHERE id = ?`,
      [id]
    )
    if (prevRows.length === 0) {
      return res.status(404).json({ message: 'Inventory item not found' })
    }
    const prevItem = formatItem(prevRows[0])

    await pool.execute(
      `UPDATE inventory_items
       SET qty = GREATEST(0, ROUND(qty + ?, 2))
       WHERE id = ?`,
      [delta, id]
    )

    const [rows] = await pool.execute(
      `SELECT ${SELECT_COLUMNS} FROM inventory_items WHERE id = ?`,
      [id]
    )

    const updatedItem = formatItem(rows[0])
    await notifyInventoryTransition(pool, prevItem, updatedItem)

    return res.json({ item: updatedItem })
  } catch (error) {
    console.error('Adjust inventory error:', error)
    return res.status(500).json({ message: 'Failed to adjust quantity' })
  }
})

// Delete an inventory item
router.delete('/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (!id) {
    return res.status(400).json({ message: 'Invalid item ID' })
  }

  try {
    const [result] = await pool.execute(
      'DELETE FROM inventory_items WHERE id = ?',
      [id]
    )

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Inventory item not found' })
    }

    return res.json({ message: 'Inventory item deleted' })
  } catch (error) {
    console.error('Delete inventory error:', error)
    return res.status(500).json({ message: 'Failed to delete inventory item' })
  }
})

module.exports = router
