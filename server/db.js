require('./env');
const mysql = require('mysql2/promise');

// One shared pool for the whole app. The account in DB_USER only has
// SELECT, INSERT, UPDATE and DELETE on the school_reference schema.
const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'sr_app',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'school_reference',
  charset: 'utf8mb4',
  connectionLimit: 10,
});

module.exports = pool;
