const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const PORT = 3001; // Quarantined on port 3001

app.use(express.json());

const dbPath = path.join(__dirname, 'ai_tasks.db');
const db = new sqlite3.Database(dbPath);

// Initialize DB schema & seed data
db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      done INTEGER DEFAULT 0
    )
  `);

  db.get('SELECT COUNT(*) as count FROM tasks', (err, row) => {
    if (row && row.count === 0) {
      const stmt = db.prepare('INSERT INTO tasks (title, done) VALUES (?, ?)');
      stmt.run('Buy groceries', 0);
      stmt.run('Read a book', 1);
      stmt.run('Go for a run', 0);
      stmt.finalize();
      console.log('🤖 AI Version: Seeded 3 initial tasks into ai_tasks.db');
    }
  });
});

// GET /tasks
app.get('/tasks', (req, res) => {
  db.all('SELECT * FROM tasks ORDER BY id ASC', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows.map(r => ({ id: r.id, title: r.title, done: Boolean(r.done) })));
  });
});

// GET /tasks/:id
app.get('/tasks/:id', (req, res) => {
  const id = parseInt(req.params.id);
  db.get('SELECT * FROM tasks WHERE id = ?', [id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'Task not found' });
    res.json({ id: row.id, title: row.title, done: Boolean(row.done) });
  });
});

// POST /tasks
app.post('/tasks', (req, res) => {
  const { title } = req.body || {};
  if (!title || typeof title !== 'string' || !title.trim()) {
    return res.status(400).json({ error: 'title is required' });
  }

  db.run('INSERT INTO tasks (title, done) VALUES (?, 0)', [title.trim()], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    res.status(201).json({ id: this.lastID, title: title.trim(), done: false });
  });
});

// PUT /tasks/:id
app.put('/tasks/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const { title, done } = req.body || {};

  db.get('SELECT * FROM tasks WHERE id = ?', [id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'Task not found' });

    const newTitle = title !== undefined ? title : row.title;
    const newDone = done !== undefined ? (done ? 1 : 0) : row.done;

    db.run('UPDATE tasks SET title = ?, done = ? WHERE id = ?', [newTitle, newDone, id], (err2) => {
      if (err2) return res.status(500).json({ error: err2.message });
      res.json({ id, title: newTitle, done: Boolean(newDone) });
    });
  });
});

// DELETE /tasks/:id
app.delete('/tasks/:id', (req, res) => {
  const id = parseInt(req.params.id);
  db.get('SELECT * FROM tasks WHERE id = ?', [id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'Task not found' });

    db.run('DELETE FROM tasks WHERE id = ?', [id], (err2) => {
      if (err2) return res.status(500).json({ error: err2.message });
      res.status(204).send();
    });
  });
});

app.listen(PORT, () => {
  console.log(`🤖 AI-Generated Task API running on http://localhost:${PORT}`);
});
