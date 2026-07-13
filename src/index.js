const express = require('express');
const swaggerUi = require('swagger-ui-express');
const openApiSpec = require('../openapi.json');

const app = express();
const PORT = 3000;

// ─────────────────────────────────────────────
// Middleware
// ─────────────────────────────────────────────
app.use(express.json()); // parse JSON request bodies

// ─────────────────────────────────────────────
// In-memory "database"  (Stage 2)
// ─────────────────────────────────────────────
const SEED_TASKS = [
  { id: 1, title: 'Buy groceries', done: false },
  { id: 2, title: 'Read a book',   done: true  },
  { id: 3, title: 'Go for a run',  done: false },
];

let tasks  = SEED_TASKS.map(t => ({ ...t })); // copy so reset works
let nextId = 4;                                // next task id counter

// ─────────────────────────────────────────────
// Stage 5 – Swagger UI at /docs
// ─────────────────────────────────────────────
app.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

// ─────────────────────────────────────────────
// Stage 1 – Root & Health
// ─────────────────────────────────────────────

/**
 * GET /
 * Returns API metadata.
 */
app.get('/', (req, res) => {
  res.json({
    name: 'Task API',
    version: '1.0',
    endpoints: ['/tasks', '/stats', '/reset', '/health', '/docs'],
  });
});

/**
 * GET /health
 * Liveness check — a professional habit: real companies use this
 * endpoint to know the server is alive (load balancers, monitoring tools).
 */
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// ─────────────────────────────────────────────
// Stage 2 – Read endpoints
// ─────────────────────────────────────────────

/**
 * GET /tasks
 * Returns the full task list (or a filtered/searched/paginated slice).
 *
 * Optional query parameters (Extras):
 *   ?done=true|false   — filter by completion status
 *   ?search=<term>     — case-insensitive substring match on title
 *   ?limit=N           — max tasks per page  (default: all)
 *   ?offset=N          — skip first N tasks  (default: 0)
 */
app.get('/tasks', (req, res) => {
  let result = [...tasks];

  // Filter by done status
  if (req.query.done !== undefined) {
    const wantDone = req.query.done === 'true';
    result = result.filter(t => t.done === wantDone);
  }

  // Search by title substring
  if (req.query.search) {
    const term = req.query.search.toLowerCase();
    result = result.filter(t => t.title.toLowerCase().includes(term));
  }

  // Pagination
  const offset = parseInt(req.query.offset) || 0;
  const limit  = req.query.limit ? parseInt(req.query.limit) : undefined;

  const total = result.length;
  result = result.slice(offset, limit !== undefined ? offset + limit : undefined);

  res.json({
    total,
    offset,
    limit: limit ?? total,
    tasks: result,
  });
});

/**
 * GET /tasks/:id
 * Returns one task by id, or 404 if it doesn't exist.
 */
app.get('/tasks/:id', (req, res) => {
  const id   = parseInt(req.params.id);
  const task = tasks.find(t => t.id === id);
  if (!task) {
    return res.status(404).json({ error: `Task ${id} not found` });
  }
  res.json(task);
});

// ─────────────────────────────────────────────
// Stage 3 – Create
// ─────────────────────────────────────────────

/**
 * POST /tasks
 * Creates a new task.
 * Body: { "title": "string" }
 * Returns 201 Created with the new task, or 400 if title is missing/empty.
 */
app.post('/tasks', (req, res) => {
  const { title } = req.body ?? {};

  if (!title || typeof title !== 'string' || title.trim() === '') {
    return res.status(400).json({ error: 'title is required and must be a non-empty string' });
  }

  const newTask = { id: nextId++, title: title.trim(), done: false };
  tasks.push(newTask);
  res.status(201).json(newTask);
});

// ─────────────────────────────────────────────
// Stage 4 – Update & Delete
// ─────────────────────────────────────────────

/**
 * PUT /tasks/:id
 * Updates a task's title and/or done status.
 * Body: { "title"?: "string", "done"?: boolean }
 * Returns the updated task, 404 if not found, 400 if body is invalid.
 */
app.put('/tasks/:id', (req, res) => {
  const id   = parseInt(req.params.id);
  const task = tasks.find(t => t.id === id);
  if (!task) {
    return res.status(404).json({ error: `Task ${id} not found` });
  }

  const { title, done } = req.body ?? {};

  // Validate: at least one field must be present and valid
  const hasTitle = title !== undefined;
  const hasDone  = done  !== undefined;

  if (!hasTitle && !hasDone) {
    return res.status(400).json({ error: 'Body must include at least one of: title (string), done (boolean)' });
  }
  if (hasTitle && (typeof title !== 'string' || title.trim() === '')) {
    return res.status(400).json({ error: 'title must be a non-empty string' });
  }
  if (hasDone && typeof done !== 'boolean') {
    return res.status(400).json({ error: 'done must be a boolean' });
  }

  if (hasTitle) task.title = title.trim();
  if (hasDone)  task.done  = done;

  res.json(task);
});

/**
 * DELETE /tasks/:id
 * Removes a task. Returns 204 No Content (empty body) on success.
 * Returns 404 if the task doesn't exist.
 */
app.delete('/tasks/:id', (req, res) => {
  const id    = parseInt(req.params.id);
  const index = tasks.findIndex(t => t.id === id);
  if (index === -1) {
    return res.status(404).json({ error: `Task ${id} not found` });
  }
  tasks.splice(index, 1);
  res.status(204).send(); // 204 = success, nothing to say
});

// ─────────────────────────────────────────────
// Extras – Stats & Reset
// ─────────────────────────────────────────────

/**
 * GET /stats
 * Returns a summary of the task list.
 * The server computes something instead of just storing it — your
 * first taste of server-side aggregation.
 */
app.get('/stats', (req, res) => {
  const total = tasks.length;
  const done  = tasks.filter(t => t.done).length;
  res.json({ total, done, open: total - done });
});

/**
 * POST /reset
 * Restores the 3 seed tasks and resets the id counter.
 * Handy for demos — and for observing the mortality experiment.
 */
app.post('/reset', (req, res) => {
  tasks  = SEED_TASKS.map(t => ({ ...t }));
  nextId = 4;
  res.json({ message: 'Tasks reset to seed data', tasks });
});

// ─────────────────────────────────────────────
// Start
// ─────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🚀 Task API running on http://localhost:${PORT}`);
  console.log(`📚 Swagger UI:   http://localhost:${PORT}/docs`);
  console.log(`❤️  Health check: http://localhost:${PORT}/health\n`);
});
