const { pool } = require('../config/db')

const getStockState = (item) => {
  const qty = Number(item.qty)
  const threshold = Number(item.threshold)
  if (qty <= 0) return 'out'
  if (qty <= threshold) return 'low'
  return 'available'
}

const getExpiryState = (expiry) => {
  if (!expiry) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const expiryDate = new Date(`${expiry}T00:00:00`)
  if (Number.isNaN(expiryDate.getTime())) return null
  const diffDays = Math.ceil((expiryDate - today) / (1000 * 60 * 60 * 24))
  if (diffDays < 0) return 'expired'
  if (diffDays <= 3) return 'expiring_soon'
  return null
}

const createNotification = async (executor, { audience, type, title, message, inventoryItemId = null, requestId = null }) => {
  await executor.execute(
    `INSERT INTO notifications (audience, type, title, message, inventory_item_id, request_id)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [audience, type, title.slice(0, 150), message.slice(0, 500), inventoryItemId, requestId]
  )
}

// Deduplicate identical alerts created today so repeated reads/edits don't spam
const createNotificationIfNewToday = async (executor, payload) => {
  const [existing] = await executor.execute(
    `SELECT id FROM notifications
     WHERE type = ? AND inventory_item_id <=> ? AND DATE(created_at) = CURDATE()
     LIMIT 1`,
    [payload.type, payload.inventoryItemId || null]
  )
  if (existing.length > 0) return false
  await createNotification(executor, payload)
  return true
}

// Emit notifications when an item transitions stock/expiry state
const notifyInventoryTransition = async (executor, previousItem, nextItem) => {
  const prevStock = previousItem ? getStockState(previousItem) : null
  const nextStock = getStockState(nextItem)
  const prevExpiry = previousItem ? getExpiryState(previousItem.expiry) : null
  const nextExpiry = getExpiryState(nextItem.expiry)

  // Low stock -> Available (or Out of Stock -> Available): notify STAFF!
  if ((prevStock === 'low' || prevStock === 'out') && nextStock === 'available' && nextExpiry !== 'expired') {
    await createNotification(executor, {
      audience: 'staff',
      type: 'restocked',
      title: `Restocked: ${nextItem.name}`,
      message: `${nextItem.name} (${nextItem.sku}) is now Available (${Number(nextItem.qty)} ${nextItem.unit}).`,
      inventoryItemId: nextItem.id
    })
  }

  // Transition into Out of Stock: notify BOTH admin and staff
  if (nextStock === 'out' && prevStock !== 'out') {
    await createNotificationIfNewToday(executor, {
      audience: 'both',
      type: 'out_of_stock',
      title: `Out of Stock: ${nextItem.name}`,
      message: `${nextItem.name} (${nextItem.sku}) is out of stock (0 ${nextItem.unit}). Minimum required: ${Number(nextItem.threshold)} ${nextItem.unit}.`,
      inventoryItemId: nextItem.id
    })
  } else if (nextStock === 'low' && prevStock !== 'low') {
    // Transition into Low Stock: notify BOTH admin and staff
    await createNotificationIfNewToday(executor, {
      audience: 'both',
      type: 'low_stock',
      title: `Low Stock: ${nextItem.name}`,
      message: `${nextItem.name} (${nextItem.sku}) is low on stock (${Number(nextItem.qty)} ${nextItem.unit} left, minimum ${Number(nextItem.threshold)} ${nextItem.unit}).`,
      inventoryItemId: nextItem.id
    })
  }

  // Expiry alerts: notify BOTH admin and staff
  if (nextExpiry === 'expired' && prevExpiry !== 'expired') {
    await createNotificationIfNewToday(executor, {
      audience: 'both',
      type: 'expired',
      title: `Expired: ${nextItem.name}`,
      message: `${nextItem.name} (${nextItem.sku}) expired on ${nextItem.expiry}. Please remove or replace it.`,
      inventoryItemId: nextItem.id
    })
  } else if (nextExpiry === 'expiring_soon' && prevExpiry !== 'expiring_soon') {
    await createNotificationIfNewToday(executor, {
      audience: 'both',
      type: 'expiring_soon',
      title: `Expiring Soon: ${nextItem.name}`,
      message: `${nextItem.name} (${nextItem.sku}) expires on ${nextItem.expiry}.`,
      inventoryItemId: nextItem.id
    })
  }
}

// Periodically ensure current low/out/expired/expiring-soon items have an alert today
const syncCurrentInventoryAlerts = async () => {
  const [rows] = await pool.execute(
    `SELECT id, sku, name, qty, threshold, unit, DATE_FORMAT(expiry, '%Y-%m-%d') AS expiry
     FROM inventory_items`
  )

  for (const item of rows) {
    const stockState = getStockState(item)
    const expiryState = getExpiryState(item.expiry)

    if (stockState === 'out') {
      await createNotificationIfNewToday(pool, {
        audience: 'both',
        type: 'out_of_stock',
        title: `Out of Stock: ${item.name}`,
        message: `${item.name} (${item.sku}) is out of stock (0 ${item.unit}). Minimum required: ${Number(item.threshold)} ${item.unit}.`,
        inventoryItemId: item.id
      })
    } else if (stockState === 'low') {
      await createNotificationIfNewToday(pool, {
        audience: 'both',
        type: 'low_stock',
        title: `Low Stock: ${item.name}`,
        message: `${item.name} (${item.sku}) is low on stock (${Number(item.qty)} ${item.unit} left, minimum ${Number(item.threshold)} ${item.unit}).`,
        inventoryItemId: item.id
      })
    }

    if (expiryState === 'expired') {
      await createNotificationIfNewToday(pool, {
        audience: 'both',
        type: 'expired',
        title: `Expired: ${item.name}`,
        message: `${item.name} (${item.sku}) expired on ${item.expiry}. Please remove or replace it.`,
        inventoryItemId: item.id
      })
    } else if (expiryState === 'expiring_soon') {
      await createNotificationIfNewToday(pool, {
        audience: 'both',
        type: 'expiring_soon',
        title: `Expiring Soon: ${item.name}`,
        message: `${item.name} (${item.sku}) expires on ${item.expiry}.`,
        inventoryItemId: item.id
      })
    }
  }
}

module.exports = {
  getStockState,
  getExpiryState,
  createNotification,
  createNotificationIfNewToday,
  notifyInventoryTransition,
  syncCurrentInventoryAlerts
}
