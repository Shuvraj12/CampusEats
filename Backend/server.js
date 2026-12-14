
const express = require('express')
const dotenv = require('dotenv')
const cors = require('cors')
dotenv.config() // must run before db.js reads process.env

const { connectDB } = require('./config/db')
const authRoutes = require('./routes/authRoutes')

const app = express()

// Middleware
app.use(cors())
app.use(express.json())

// MySQL connection
connectDB()

// Routes
app.use('/api/auth', authRoutes)

// Test API
app.get('/', (req, res) => {
  res.send('CDAC Canteen Backend is Running!')
})

const PORT = process.env.PORT || 5000

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`)
})
