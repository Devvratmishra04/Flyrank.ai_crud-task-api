const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, '..', 'tasks.db');
const db = new sqlite3.Database(dbPath);

// Promise-based helper functions
function dbRun(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve(this); // this.lastID, this.changes
    });
  });
}

function dbGet(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

function dbAll(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function dbExec(sql) {
  return new Promise((resolve, reject) => {
    db.exec(sql, (err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

// Stage 0: Create tasks table if missing and seed initial 3 tasks if table is empty
async function initDatabase() {
  await dbExec(`
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      done INTEGER NOT NULL DEFAULT 0
    )
  `);

  const row = await dbGet('SELECT COUNT(*) AS count FROM tasks');
  if (row && row.count === 0) {
    await dbRun('INSERT INTO tasks (title, done) VALUES (?, ?)', ['Buy groceries', 0]);
    await dbRun('INSERT INTO tasks (title, done) VALUES (?, ?)', ['Read a book', 1]);
    await dbRun('INSERT INTO tasks (title, done) VALUES (?, ?)', ['Go for a run', 0]);
    console.log('🌱 Seeded 3 initial tasks into SQLite tasks.db');
  }
}

// Run DB initialization immediately
initDatabase().catch((err) => {
  console.error('Failed to initialize database:', err);
});

module.exports = {
  db,
  dbRun,
  dbGet,
  dbAll,
  dbExec,
  initDatabase,
};
