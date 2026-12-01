// Drops and rebuilds the database from the SQL files in db/.
// Uses the admin account from .env because the app account cannot create tables.
// Run with: npm run db:reset

require('../server/env');
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

const SQL_FILES = ['schema.sql', 'seed.sql', 'users_seed.sql', 'app_user.sql'];

async function resetDatabase() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_ADMIN_USER || 'root',
    password: process.env.DB_ADMIN_PASSWORD || '',
    multipleStatements: true,
    charset: 'utf8mb4',
  });
  try {
    for (const file of SQL_FILES) {
      await conn.query(fs.readFileSync(path.join(__dirname, '..', 'db', file), 'utf8'));
    }
  } finally {
    await conn.end();
  }
}

if (require.main === module) {
  resetDatabase().then(
    () => console.log('Database rebuilt from db/*.sql'),
    (err) => {
      console.error(err.message);
      process.exit(1);
    },
  );
}

module.exports = { resetDatabase };
