const express = require('express')
const dotenv = require('dotenv')
const cors = require('cors')

dotenv.config() // must run before db.js reads process.env

const { connectDB, pool } = require('./config/db')
const authRoutes = require('./routes/authRoutes')
const inventoryRoutes = require('./routes/inventoryRoutes')
const staffRoutes = require('./routes/staffRoutes')
const staffAuthRoutes = require('./routes/staffAuthRoutes')
const feedbackRoutes = require('./routes/feedbackRoutes')
const reportRoutes = require('./routes/reportRoutes')
const notificationRoutes = require('./routes/notificationRoutes')

if (!process.env.JWT_SECRET) {
  console.error('Missing required environment variable: JWT_SECRET')
  process.exit(1)
}

const app = express()

// Middleware
const allowedOrigins = process.env.CLIENT_ORIGIN
  ? process.env.CLIENT_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean)
  : ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:5174', 'http://127.0.0.1:5174']

app.use(cors({ origin: allowedOrigins }))
app.use(express.json({ limit: '1mb' }))

// Routes
app.use('/api/auth', authRoutes)
app.use('/api/inventory', inventoryRoutes)
app.use('/api/staff', staffRoutes)
app.use('/api/staff-auth', staffAuthRoutes)
app.use('/api/feedback', feedbackRoutes)
app.use('/api/reports', reportRoutes)
app.use('/api/notifications', notificationRoutes)

// Health check API
app.get('/', (req, res) => {
  res.send('CDAC Canteen Backend is Running!')
})

// 404 handler
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' })
})

// Global error handler
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err)
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Invalid JSON payload' })
  }
  if (res.headersSent) {
    return next(err)
  }
  return res.status(500).json({ message: 'Internal server error' })
})

const PORT = process.env.PORT || 5000

const startServer = async () => {
  await connectDB()
  const server = app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`)
  })

  const shutdown = () => {
    server.close(async () => {
      try {
        await pool.end()
      } finally {
        process.exit(0)
      }
    })
  }

  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
}

startServer()
