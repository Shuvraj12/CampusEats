const express = require('express')
const { pool } = require('../config/db')
const { protect } = require('../middleware/authMiddleware')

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

    return res.status(201).json({ item: formatItem(rows[0]) })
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

    const ids = validated.map((entry) => entry.id)
    const placeholders = ids.map(() => '?').join(', ')
    const [rows] = await connection.execute(
      `SELECT ${SELECT_COLUMNS} FROM inventory_items WHERE id IN (${placeholders})`,
      ids
    )

    await connection.commit()
    return res.json({ items: rows.map(formatItem) })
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
    const [result] = await pool.execute(
      `UPDATE inventory_items
       SET section = ?, sku = ?, name = ?, storage = ?, qty = ?, threshold = ?, unit = ?, expiry = ?
       WHERE id = ?`,
      [data.section, data.sku, data.name, data.storage, data.qty, data.threshold, data.unit, data.expiry, id]
    )

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Inventory item not found' })
    }

    const [rows] = await pool.execute(
      `SELECT ${SELECT_COLUMNS} FROM inventory_items WHERE id = ?`,
      [id]
    )

    return res.json({ item: formatItem(rows[0]) })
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
    const [result] = await pool.execute(
      `UPDATE inventory_items
       SET qty = GREATEST(0, ROUND(qty + ?, 2))
       WHERE id = ?`,
      [delta, id]
    )

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Inventory item not found' })
    }

    const [rows] = await pool.execute(
      `SELECT ${SELECT_COLUMNS} FROM inventory_items WHERE id = ?`,
      [id]
    )

    return res.json({ item: formatItem(rows[0]) })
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
