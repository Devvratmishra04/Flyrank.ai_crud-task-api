const express = require('express');
const swaggerUi = require('swagger-ui-express');
const path = require('path');
const { dbRun, dbGet, dbAll, dbExec, initDatabase } = require('./db');

let openApiSpec;
try {
  openApiSpec = require('../openapi.json');
} catch (err) {
  openApiSpec = { openapi: '3.0.0', info: { title: 'Task API (SQLite)', version: '1.0.0' }, paths: {} };
}

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// Stage 5 - Swagger UI at /docs
app.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

// Helper: Format SQLite row (done as 0/1) to API JSON object (done as boolean)
function formatTask(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    done: Boolean(row.done),
  };
}

// Stage 1 - Root & Health
app.get('/', (req, res) => {
  res.json({
    name: 'Task API (SQLite)',
    version: '1.0',
    storage: 'SQLite (tasks.db)',
    endpoints: ['/tasks', '/stats', '/reset', '/health', '/docs'],
  });
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Stage 1 & 2 - Read Endpoints with SQL Queries
/**
 * GET /tasks
 * Runs SQL query: SELECT * FROM tasks (with parameterized filters)
 */
app.get('/tasks', async (req, res) => {
  try {
    let query = 'SELECT * FROM tasks';
    const conditions = [];
    const params = [];

    // Filter by done status
    if (req.query.done !== undefined) {
      conditions.push('done = ?');
      params.push(req.query.done === 'true' ? 1 : 0);
    }

    // Search by title substring (parameterized LIKE query)
    if (req.query.search) {
      conditions.push('title LIKE ?');
      params.push(`%${req.query.search}%`);
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    query += ' ORDER BY id ASC';

    const rows = await dbAll(query, params);
    const total = rows.length;

    // Pagination (offset / limit)
    const offset = parseInt(req.query.offset) || 0;
    const limit = req.query.limit ? parseInt(req.query.limit) : total;

    const paginatedRows = rows.slice(offset, offset + limit);
    const tasks = paginatedRows.map(formatTask);

    res.json({
      total,
      offset,
      limit,
      tasks,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /tasks/:id
 * Runs SQL query: SELECT * FROM tasks WHERE id = ?
 */
app.get('/tasks/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ error: 'id must be a valid integer' });
    }

    const row = await dbGet('SELECT * FROM tasks WHERE id = ?', [id]);
    if (!row) {
      return res.status(404).json({ error: `Task ${id} not found` });
    }

    res.json(formatTask(row));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Stage 2 - Create new task
/**
 * POST /tasks
 * Runs SQL query: INSERT INTO tasks (title, done) VALUES (?, 0)
 */
app.post('/tasks', async (req, res) => {
  try {
    const { title } = req.body ?? {};

    if (!title || typeof title !== 'string' || title.trim() === '') {
      return res.status(400).json({ error: 'title is required and must be a non-empty string' });
    }

    const trimmedTitle = title.trim();
    const result = await dbRun('INSERT INTO tasks (title, done) VALUES (?, 0)', [trimmedTitle]);

    const newRow = await dbGet('SELECT * FROM tasks WHERE id = ?', [result.lastID]);
    res.status(201).json(formatTask(newRow));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Stage 3 - Update & Delete
/**
 * PUT /tasks/:id
 * Runs SQL query: UPDATE tasks SET title = ?, done = ? WHERE id = ?
 */
app.put('/tasks/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ error: 'id must be a valid integer' });
    }

    const existingRow = await dbGet('SELECT * FROM tasks WHERE id = ?', [id]);
    if (!existingRow) {
      return res.status(404).json({ error: `Task ${id} not found` });
    }

    const { title, done } = req.body ?? {};
    const hasTitle = title !== undefined;
    const hasDone = done !== undefined;

    if (!hasTitle && !hasDone) {
      return res.status(400).json({ error: 'Body must include at least one of: title (string), done (boolean)' });
    }

    if (hasTitle && (typeof title !== 'string' || title.trim() === '')) {
      return res.status(400).json({ error: 'title must be a non-empty string' });
    }

    if (hasDone && typeof done !== 'boolean') {
      return res.status(400).json({ error: 'done must be a boolean' });
    }

    const updatedTitle = hasTitle ? title.trim() : existingRow.title;
    const updatedDone = hasDone ? (done ? 1 : 0) : existingRow.done;

    await dbRun('UPDATE tasks SET title = ?, done = ? WHERE id = ?', [updatedTitle, updatedDone, id]);

    const updatedRow = await dbGet('SELECT * FROM tasks WHERE id = ?', [id]);
    res.json(formatTask(updatedRow));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * DELETE /tasks/:id
 * Runs SQL query: DELETE FROM tasks WHERE id = ?
 */
app.delete('/tasks/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ error: 'id must be a valid integer' });
    }

    const existingRow = await dbGet('SELECT * FROM tasks WHERE id = ?', [id]);
    if (!existingRow) {
      return res.status(404).json({ error: `Task ${id} not found` });
    }

    await dbRun('DELETE FROM tasks WHERE id = ?', [id]);
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Extras - Stats & Reset
app.get('/stats', async (req, res) => {
  try {
    const totalRow = await dbGet('SELECT COUNT(*) AS count FROM tasks');
    const doneRow = await dbGet('SELECT COUNT(*) AS count FROM tasks WHERE done = 1');
    const total = totalRow ? totalRow.count : 0;
    const done = doneRow ? doneRow.count : 0;
    res.json({ total, done, open: total - done });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/reset', async (req, res) => {
  try {
    await dbExec('DELETE FROM tasks');
    await dbRun('INSERT INTO tasks (title, done) VALUES (?, ?)', ['Buy groceries', 0]);
    await dbRun('INSERT INTO tasks (title, done) VALUES (?, ?)', ['Read a book', 1]);
    await dbRun('INSERT INTO tasks (title, done) VALUES (?, ?)', ['Go for a run', 0]);

    const rows = await dbAll('SELECT * FROM tasks ORDER BY id ASC');
    res.json({ message: 'Tasks reset to seed data in SQLite database', tasks: rows.map(formatTask) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`\n🚀 SQLite Task API running on http://localhost:${PORT}`);
  console.log(`📚 Swagger UI:   http://localhost:${PORT}/docs`);
  console.log(`❤️  Health check: http://localhost:${PORT}/health\n`);
});

module.exports = app;
