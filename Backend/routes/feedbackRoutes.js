const express = require('express')
const { pool } = require('../config/db')
const { protect } = require('../middleware/authMiddleware')

const router = express.Router()

const VALID_TYPES = new Set(['feedback', 'complaint'])
const VALID_CATEGORIES = new Set(['food_quality', 'hygiene', 'service', 'pricing', 'other'])
const VALID_STATUSES = new Set(['open', 'reviewed', 'resolved'])

const parseId = (rawId) => {
  const id = Number(rawId)
  return Number.isInteger(id) && id > 0 ? id : null
}

const formatFeedback = (row) => ({
  id: row.id,
  submittedBy: row.submitted_by,
  type: row.type,
  category: row.category,
  rating: row.rating !== null && row.rating !== undefined ? Number(row.rating) : null,
  message: row.message,
  status: row.status,
  adminNote: row.admin_note || '',
  createdAt: row.created_at,
  updatedAt: row.updated_at
})

// All feedback admin management routes require admin authentication
router.use(protect)

// List all feedback & complaints
router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT id, submitted_by, type, category, rating, message, status, admin_note, created_at, updated_at
       FROM feedback
       ORDER BY created_at DESC, id DESC`
    )
    res.json({ items: rows.map(formatFeedback) })
  } catch (error) {
    console.error('Get feedback error:', error)
    res.status(500).json({ message: 'Failed to load feedback' })
  }
})

// Add a feedback or complaint entry
router.post('/', async (req, res) => {
  const submittedBy = typeof req.body?.submittedBy === 'string' ? req.body.submittedBy.trim() : ''
  const type = typeof req.body?.type === 'string' ? req.body.type.trim() : 'feedback'
  const category = typeof req.body?.category === 'string' ? req.body.category.trim() : 'food_quality'
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : ''
  const hasRating = req.body?.rating !== undefined && req.body?.rating !== null && req.body?.rating !== ''
  const rating = hasRating ? Number(req.body.rating) : null

  if (!submittedBy || submittedBy.length > 100) {
    return res.status(400).json({ message: 'Enter a valid name (max 100 characters).' })
  }
  if (!VALID_TYPES.has(type)) {
    return res.status(400).json({ message: 'Select a valid entry type.' })
  }
  if (!VALID_CATEGORIES.has(category)) {
    return res.status(400).json({ message: 'Select a valid category.' })
  }
  if (rating !== null && (!Number.isInteger(rating) || rating < 1 || rating > 5)) {
    return res.status(400).json({ message: 'Rating must be between 1 and 5.' })
  }
  if (!message || message.length > 1000) {
    return res.status(400).json({ message: 'Enter a message (max 1000 characters).' })
  }

  try {
    const [result] = await pool.execute(
      `INSERT INTO feedback (submitted_by, type, category, rating, message, status)
       VALUES (?, ?, ?, ?, ?, 'open')`,
      [submittedBy, type, category, rating, message]
    )

    const [rows] = await pool.execute(
      `SELECT id, submitted_by, type, category, rating, message, status, admin_note, created_at, updated_at
       FROM feedback WHERE id = ?`,
      [result.insertId]
    )

    return res.status(201).json({ item: formatFeedback(rows[0]) })
  } catch (error) {
    console.error('Create feedback error:', error)
    return res.status(500).json({ message: 'Failed to save feedback' })
  }
})

// Update feedback status or admin note
router.patch('/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (!id) {
    return res.status(400).json({ message: 'Invalid feedback ID' })
  }

  const updates = []
  const params = []

  if (req.body?.status !== undefined) {
    const status = typeof req.body.status === 'string' ? req.body.status.trim() : ''
    if (!VALID_STATUSES.has(status)) {
      return res.status(400).json({ message: 'Select a valid status.' })
    }
    updates.push('status = ?')
    params.push(status)
  }

  if (req.body?.adminNote !== undefined) {
    const note = typeof req.body.adminNote === 'string' ? req.body.adminNote.trim() : ''
    if (note.length > 255) {
      return res.status(400).json({ message: 'Admin note must be 255 characters or fewer.' })
    }
    updates.push('admin_note = ?')
    params.push(note || null)
  }

  if (updates.length === 0) {
    return res.status(400).json({ message: 'Provide status or adminNote to update.' })
  }

  try {
    const [result] = await pool.execute(
      `UPDATE feedback SET ${updates.join(', ')} WHERE id = ?`,
      [...params, id]
    )

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Feedback entry not found' })
    }

    const [rows] = await pool.execute(
      `SELECT id, submitted_by, type, category, rating, message, status, admin_note, created_at, updated_at
       FROM feedback WHERE id = ?`,
      [id]
    )

    return res.json({ item: formatFeedback(rows[0]) })
  } catch (error) {
    console.error('Update feedback error:', error)
    return res.status(500).json({ message: 'Failed to update feedback' })
  }
})

// Delete a feedback entry
router.delete('/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (!id) {
    return res.status(400).json({ message: 'Invalid feedback ID' })
  }

  try {
    const [result] = await pool.execute('DELETE FROM feedback WHERE id = ?', [id])
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Feedback entry not found' })
    }
    return res.json({ message: 'Feedback deleted' })
  } catch (error) {
    console.error('Delete feedback error:', error)
    return res.status(500).json({ message: 'Failed to delete feedback' })
  }
})

module.exports = router
