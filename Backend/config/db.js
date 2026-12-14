const mysql = require('mysql2/promise')

// A pool reuses connections instead of opening one per request
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  allowPublicKeyRetrieval: true,
  waitForConnections: true,
  connectionLimit: 10
})

const connectDB = async () => {
  try {
    const connection = await pool.getConnection()
    connection.release()
    console.log('MySQL Connected Successfully')
  } catch (error) {
    console.error('MySQL Connection Error:', error.message || error.code)
    process.exit(1)
  }
}

module.exports = { pool, connectDB }
