# Task API — W3 · Assignment A2 (SQLite Database)

A CRUD Task API backed by a real **SQLite database (`tasks.db`)**, built with **Node.js + Express + sqlite3** as part of the FlyRank Week 3 Assignment A2.

---

## What changed (and what didn't)

| Layer | Week 2 (Assignment A1) | Week 3 (Assignment A2) | Does client notice? |
|---|---|---|:---:|
| **API / Routes** | `GET /tasks`, `POST /tasks`... | Same endpoints & request shapes | No |
| **Storage** | In-memory array (`let tasks = []`) | Rows in `tasks.db` SQLite database | No |
| **After server restart** | Data was wiped | **Data is still there!** | **Only you notice** |

The API is the promise; the database is where the promise is kept.

---

## Why SQLite?

1. **Zero configuration / Serverless**: Operates directly from a local single file (`tasks.db`), requiring no standalone database server daemon or setup.
2. **Persistence across restarts**: When the Node process stops or crashes, your data remains safely stored on disk.
3. **Identical API contract**: Storage layer changes underneath while keeping client-facing contracts byte-for-byte identical.

---

## Quick Start

**Prerequisites:** Node.js (https://nodejs.org)

```bash
# 1. Enter the assignment directory
cd Week3_A2_SQLite

# 2. Install dependencies
npm install

# 3. Start the server
npm start
```

- Server: **http://localhost:3000**
- Swagger UI: **http://localhost:3000/docs**
- Health check: **http://localhost:3000/health**

---

## Database Schema & Auto-Creation

When the application runs for the first time, `tasks.db` and the `tasks` table are **automatically created** if missing:

```sql
CREATE TABLE IF NOT EXISTS tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0
);
```

### Conditional Seeding
If the table has 0 rows on startup, 3 initial tasks are seeded automatically:
1. `Buy groceries` (done = 0)
2. `Read a book` (done = 1)
3. `Go for a run` (done = 0)

Restarting the server checks row count first, preventing duplicated tasks on subsequent starts.

---

## Endpoints & Parameterized SQL Queries

All database operations use **parameterized queries (`?` placeholders)** to prevent SQL injection:

| Method | Endpoint | SQL Query Executed | Status Codes |
|---|---|---|:---:|
| `GET` | `/tasks` | `SELECT * FROM tasks WHERE title LIKE ? AND done = ?` | 200 |
| `GET` | `/tasks/:id` | `SELECT * FROM tasks WHERE id = ?` | 200 / 404 |
| `POST` | `/tasks` | `INSERT INTO tasks (title, done) VALUES (?, 0)` | 201 / 400 |
| `PUT` | `/tasks/:id` | `UPDATE tasks SET title = ?, done = ? WHERE id = ?` | 200 / 400 / 404 |
| `DELETE` | `/tasks/:id` | `DELETE FROM tasks WHERE id = ?` | 204 / 404 |

---

## Stage 4 — SQL by Hand (DB Browser for SQLite)

You can open `tasks.db` in **DB Browser for SQLite** to inspect and run queries manually:

```sql
-- List all tasks
SELECT * FROM tasks;

-- Show only completed tasks
SELECT * FROM tasks WHERE done = 1;

-- Count total tasks
SELECT COUNT(*) FROM tasks;

-- Mark all tasks as completed
UPDATE tasks SET done = 1;
```

**Observed behavior:** Queries executed directly in DB Browser update `tasks.db` instantly. Fetching `GET /tasks` from the API immediately reflects changes made in DB Browser without needing a server restart, because both access the exact same source of truth file.

---

## Stage 6 — AI vs Me (Bonus Stage)

### Prompt used
> "Build a RESTful CRUD Task API in Node.js using Express and SQLite. Create a tasks table automatically if missing with id, title, and done columns. Seed 3 initial tasks only when the table is empty so data does not duplicate on restart. Implement GET /tasks, GET /tasks/:id, POST /tasks, PUT /tasks/:id, and DELETE /tasks/:id using parameterized SQL queries. Return 404 for missing IDs and 400 for invalid request bodies."

### Results & Verification
- AI version generated in `ai-version/index.js` (runs on port 3001).
- Passed Stage 2 and Stage 3 checkpoints.

### Three Concrete Differences Found
1. **What the AI did better — standard callback serialization**:
   The AI version used SQLite's `db.serialize()` block to guarantee table creation and initial seeding execute sequentially before handling requests.
2. **What the AI got wrong — missing metadata envelope on `GET /tasks`**:
   The AI version returned a raw array `[...]` instead of a structured pagination envelope `{ total, offset, limit, tasks: [...] }`.
3. **What the AI silently decided — loose type validation on `PUT`**:
   The AI accepted string values for `done` without validating strict boolean types in `PUT /tasks/:id`.

### Rematch Improvement
Added explicit instructions in prompt: *"Wrap GET /tasks response in a JSON envelope with total count, offset, limit, and tasks array. Validate that title is a non-empty string and done is a boolean."* Upon regeneration, the AI produced compliant metadata envelopes and type checks.
