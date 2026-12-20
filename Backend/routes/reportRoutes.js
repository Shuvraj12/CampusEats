const express = require('express')
const { pool } = require('../config/db')
const { protect } = require('../middleware/authMiddleware')

const router = express.Router()

const VALID_RANGES = {
  all: null,
  today: 0,
  '7d': 7,
  '30d': 30
}

const buildDateCondition = (range, column) => {
  if (range === 'today') return `AND DATE(${column}) = CURDATE()`
  if (range === '7d') return `AND ${column} >= DATE_SUB(NOW(), INTERVAL 7 DAY)`
  if (range === '30d') return `AND ${column} >= DATE_SUB(NOW(), INTERVAL 30 DAY)`
  return ''
}

router.use(protect)

// Aggregate live reports from sales, inventory, staff, and feedback
router.get('/summary', async (req, res) => {
  const range = Object.prototype.hasOwnProperty.call(VALID_RANGES, req.query.range)
    ? req.query.range
    : 'all'

  const salesDateFilter = buildDateCondition(range, 'al.created_at')
  const feedbackDateFilter = buildDateCondition(range, 'created_at')

  try {
    // 1. Sales totals
    const [[salesTotals]] = await pool.query(
      `SELECT
         COUNT(*) AS total_sales,
         COALESCE(SUM(al.quantity), 0) AS total_units,
         COALESCE(SUM(al.amount), 0) AS total_revenue
       FROM staff_activity_logs al
       WHERE al.action = 'sale' ${salesDateFilter}`
    )

    // 2. Top selling products
    const [topProducts] = await pool.query(
      `SELECT
         al.product_name,
         COUNT(*) AS sale_count,
         COALESCE(SUM(al.quantity), 0) AS units_sold,
         MAX(al.unit) AS unit,
         COALESCE(SUM(al.amount), 0) AS revenue
       FROM staff_activity_logs al
       WHERE al.action = 'sale' AND al.product_name IS NOT NULL ${salesDateFilter}
       GROUP BY al.product_name
       ORDER BY revenue DESC, units_sold DESC
       LIMIT 10`
    )

    // 3. Sales by staff member
    const [staffSales] = await pool.query(
      `SELECT
         s.id,
         s.name,
         s.username,
         s.role,
         COUNT(al.id) AS sale_count,
         COALESCE(SUM(al.quantity), 0) AS units_sold,
         COALESCE(SUM(al.amount), 0) AS revenue
       FROM staff s
       LEFT JOIN staff_activity_logs al
         ON al.staff_id = s.id AND al.action = 'sale' ${salesDateFilter}
       GROUP BY s.id, s.name, s.username, s.role
       ORDER BY revenue DESC, units_sold DESC, s.name ASC`
    )

    // 4. Inventory health by section
    const [inventoryBySection] = await pool.query(
      `SELECT
         section,
         COUNT(*) AS total_items,
         SUM(CASE WHEN qty > threshold AND (expiry IS NULL OR expiry >= CURDATE()) THEN 1 ELSE 0 END) AS available_items,
         SUM(CASE WHEN qty > 0 AND qty <= threshold THEN 1 ELSE 0 END) AS low_stock_items,
         SUM(CASE WHEN qty <= 0 THEN 1 ELSE 0 END) AS out_of_stock_items,
         SUM(CASE WHEN expiry IS NOT NULL AND expiry < CURDATE() THEN 1 ELSE 0 END) AS expired_items,
         SUM(CASE WHEN expiry IS NOT NULL AND expiry >= CURDATE() AND expiry <= DATE_ADD(CURDATE(), INTERVAL 3 DAY) THEN 1 ELSE 0 END) AS expiring_soon_items
       FROM inventory_items
       GROUP BY section
       ORDER BY section`
    )

    // 5. Feedback summary
    const [[feedbackSummary]] = await pool.query(
      `SELECT
         COUNT(*) AS total_feedback,
         SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) AS open_feedback,
         SUM(CASE WHEN type = 'complaint' THEN 1 ELSE 0 END) AS total_complaints,
         ROUND(AVG(rating), 2) AS avg_rating
       FROM feedback
       WHERE 1 = 1 ${feedbackDateFilter}`
    )

    const inventoryTotals = inventoryBySection.reduce(
      (acc, row) => ({
        totalItems: acc.totalItems + Number(row.total_items),
        availableItems: acc.availableItems + Number(row.available_items),
        lowStockItems: acc.lowStockItems + Number(row.low_stock_items),
        outOfStockItems: acc.outOfStockItems + Number(row.out_of_stock_items),
        expiredItems: acc.expiredItems + Number(row.expired_items),
        expiringSoonItems: acc.expiringSoonItems + Number(row.expiring_soon_items)
      }),
      { totalItems: 0, availableItems: 0, lowStockItems: 0, outOfStockItems: 0, expiredItems: 0, expiringSoonItems: 0 }
    )

    return res.json({
      range,
      sales: {
        totalSales: Number(salesTotals.total_sales || 0),
        totalUnits: Number(salesTotals.total_units || 0),
        totalRevenue: Number(salesTotals.total_revenue || 0)
      },
      inventoryTotals,
      inventoryBySection: inventoryBySection.map((row) => ({
        section: row.section,
        totalItems: Number(row.total_items),
        availableItems: Number(row.available_items),
        lowStockItems: Number(row.low_stock_items),
        outOfStockItems: Number(row.out_of_stock_items),
        expiredItems: Number(row.expired_items),
        expiringSoonItems: Number(row.expiring_soon_items)
      })),
      topProducts: topProducts.map((row) => ({
        productName: row.product_name,
        saleCount: Number(row.sale_count),
        unitsSold: Number(row.units_sold),
        unit: row.unit || '',
        revenue: Number(row.revenue)
      })),
      staffSales: staffSales.map((row) => ({
        id: row.id,
        name: row.name,
        username: row.username,
        role: row.role,
        saleCount: Number(row.sale_count),
        unitsSold: Number(row.units_sold),
        revenue: Number(row.revenue)
      })),
      feedback: {
        total: Number(feedbackSummary.total_feedback || 0),
        open: Number(feedbackSummary.open_feedback || 0),
        complaints: Number(feedbackSummary.total_complaints || 0),
        avgRating: feedbackSummary.avg_rating !== null ? Number(feedbackSummary.avg_rating) : null
      }
    })
  } catch (error) {
    console.error('Report summary error:', error)
    return res.status(500).json({ message: 'Failed to generate reports' })
  }
})

module.exports = router
