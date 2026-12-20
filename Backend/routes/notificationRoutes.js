const express = require('express')
const { pool } = require('../config/db')
const { protect } = require('../middleware/authMiddleware')
const { syncCurrentInventoryAlerts } = require('../utils/inventoryNotifications')

const router = express.Router()

const parseId = (rawId) => {
  const id = Number(rawId)
  return Number.isInteger(id) && id > 0 ? id : null
}

router.use(protect)

// Admin notifications feed (audience in 'admin', 'both')
router.get('/', async (req, res) => {
  try {
    await syncCurrentInventoryAlerts()

    const [rows] = await pool.execute(
      `SELECT id, audience, type, title, message, inventory_item_id, request_id, is_read_admin, created_at
       FROM notifications
       WHERE audience IN ('admin', 'both')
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
      isRead: Boolean(row.is_read_admin),
      createdAt: row.created_at
    }))

    const unreadCount = items.filter((item) => !item.isRead).length

    return res.json({ notifications: items, unreadCount })
  } catch (error) {
    console.error('Get admin notifications error:', error)
    return res.status(500).json({ message: 'Failed to load notifications' })
  }
})

// Mark all admin notifications read
router.patch('/read-all', async (req, res) => {
  try {
    await pool.execute(
      `UPDATE notifications SET is_read_admin = 1 WHERE audience IN ('admin', 'both') AND is_read_admin = 0`
    )
    return res.json({ message: 'All notifications marked as read' })
  } catch (error) {
    console.error('Read all admin notifications error:', error)
    return res.status(500).json({ message: 'Failed to mark notifications as read' })
  }
})

// Mark single notification read
router.patch('/:id/read', async (req, res) => {
  const id = parseId(req.params.id)
  if (!id) {
    return res.status(400).json({ message: 'Invalid notification ID' })
  }

  try {
    await pool.execute(
      `UPDATE notifications SET is_read_admin = 1 WHERE id = ? AND audience IN ('admin', 'both')`,
      [id]
    )
    return res.json({ message: 'Notification marked as read' })
  } catch (error) {
    console.error('Read admin notification error:', error)
    return res.status(500).json({ message: 'Failed to update notification' })
  }
})

module.exports = router
