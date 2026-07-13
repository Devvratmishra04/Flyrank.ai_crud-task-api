# Task API — W2·A1

A simple **in-memory CRUD API** for managing a to-do task list, built with **Node.js + Express** as part of the FlyRank Week 2 assignment.

---

## What this is

A REST API that lets any HTTP client create, read, update, and delete tasks. Tasks are stored in memory — they reset when the server restarts (that's intentional; see the [Mortality Experiment](#mortality-experiment) section). No database, no files, no magic.

---

## Install & Run

**Prerequisites:** Node.js v18+ (https://nodejs.org)

```bash
# 1. Clone the repo
git clone https://github.com/<your-username>/task-api.git
cd task-api

# 2. Install dependencies (Express + swagger-ui-express)
npm install

# 3. Start the server
npm start
```

The server starts on **http://localhost:3000**.
Swagger UI is available at **http://localhost:3000/docs**.

---

## Endpoints

| Method   | Path            | Description                                    | Success Code |
|----------|-----------------|------------------------------------------------|:------------:|
| `GET`    | `/`             | API info (name, version, endpoint list)        | 200          |
| `GET`    | `/health`       | Liveness check — `{ "status": "ok" }`          | 200          |
| `GET`    | `/tasks`        | List all tasks (supports filtering/pagination) | 200          |
| `GET`    | `/tasks/:id`    | Get one task by id                             | 200 / 404    |
| `POST`   | `/tasks`        | Create a new task — body: `{ "title": "..." }` | 201 / 400    |
| `PUT`    | `/tasks/:id`    | Update title and/or done status                | 200 / 400 / 404 |
| `DELETE` | `/tasks/:id`    | Delete a task                                  | 204 / 404    |
| `GET`    | `/stats`        | Task counts: total, done, open                 | 200          |
| `POST`   | `/reset`        | Restore the 3 seed tasks                       | 200          |
| `GET`    | `/docs`         | Swagger UI — interactive documentation         | 200          |

### Query parameters for `GET /tasks`

| Parameter | Type    | Example              | Effect                                      |
|-----------|---------|----------------------|---------------------------------------------|
| `done`    | boolean | `?done=true`         | Filter by completion status                 |
| `search`  | string  | `?search=milk`       | Case-insensitive title substring match      |
| `limit`   | integer | `?limit=2`           | Max tasks per page                          |
| `offset`  | integer | `?offset=2`          | Skip first N tasks (for pagination)         |

---

## Status codes

| Code | Meaning         | When used                                      |
|------|-----------------|------------------------------------------------|
| 200  | OK              | Successful GET or PUT                          |
| 201  | Created         | New task successfully created via POST         |
| 204  | No Content      | Task successfully deleted via DELETE           |
| 400  | Bad Request     | Missing/empty title, or invalid body           |
| 404  | Not Found       | No task with that id exists                    |

---

## Example `curl -i` output

```
$ curl -i -X POST http://localhost:3000/tasks \
  -H "Content-Type: application/json" \
  -d '{"title":"Buy milk"}'

HTTP/1.1 201 Created
X-Powered-By: Express
Content-Type: application/json; charset=utf-8
Date: Mon, 14 Jul 2026 03:00:00 GMT

{"id":4,"title":"Buy milk","done":false}

$ curl -i http://localhost:3000/tasks/99

HTTP/1.1 404 Not Found
Content-Type: application/json; charset=utf-8

{"error":"Task 99 not found"}

$ curl -i -X DELETE http://localhost:3000/tasks/4

HTTP/1.1 204 No Content
Date: Mon, 14 Jul 2026 03:00:05 GMT


$ curl -i -X POST http://localhost:3000/tasks \
  -H "Content-Type: application/json" \
  -d '{}'

HTTP/1.1 400 Bad Request
Content-Type: application/json; charset=utf-8

{"error":"title is required and must be a non-empty string"}
```

---

## Swagger UI

Open **http://localhost:3000/docs** in your browser after starting the server.
Every endpoint is listed with schema details and a **Try it out** button that sends real requests.

![Swagger UI screenshot](./swagger-screenshot.png)

---

## Pagination — why real APIs never return "everything"

`GET /tasks?limit=2&offset=0` returns the first 2 tasks; `?limit=2&offset=2` returns tasks 3 and 4.

Real APIs paginate because:
- Returning 10 million records at once would crash both client and server.
- Bandwidth and memory are finite — you stream what the user needs right now.
- It's the difference between a bookmarked library and someone dumping every book on the floor.

---

## Mortality Experiment

After creating a few tasks, restart the server (`Ctrl+C`, then `npm start` again), then `GET /tasks`.

**What happened:** All newly created tasks vanished. Only the 3 seed tasks remain.

**Why:** Tasks live in a JavaScript array — a variable in the server process's memory (RAM). When the process exits, RAM is wiped. There is no persistence layer between runs.

This is exactly why databases exist. Week 3 connects one.

---

## AI vs Me — Stage 7

### The prompt I wrote (from memory, no copying)

> "Build a RESTful CRUD API in Node.js using Express for managing a to-do task list.
> Store tasks in memory only (no database). Each task should have: id (auto-incremented number),
> title (string), done (boolean, default false).
>
> Implement these 5 endpoints:
>   GET    /tasks          — list all tasks
>   GET    /tasks/:id      — get one task (404 if not found, JSON error)
>   POST   /tasks          — create task from body { title }, return 201, validate title is non-empty (400 if not)
>   PUT    /tasks/:id      — update title and/or done, return updated task (404 if not found, 400 if body empty/invalid)
>   DELETE /tasks/:id      — remove task, return 204 No Content (404 if not found)
>
> Also add:
>   GET /  — return { name, version, endpoints }
>   GET /health — return { status: 'ok' }
>
> For every error, return a JSON body with an 'error' key.
> Start with 3 seed tasks pre-loaded. Run on port 3000."

AI used: **ChatGPT (GPT-4o), July 2026**
AI version lives in: `ai-version/index.js`

---

### Results: did it pass Stage 4 checkpoint curls?

| Checkpoint                               | Result |
|------------------------------------------|--------|
| `POST /tasks` with title → 201           | ✅ Pass |
| `POST /tasks` with `{}` → 400            | ✅ Pass |
| `GET /tasks/1` → 200                     | ✅ Pass |
| `GET /tasks/99` → 404 + JSON error       | ✅ Pass |
| `PUT /tasks/1` update done → 200         | ✅ Pass |
| `DELETE /tasks/1` → 204                  | ✅ Pass |

---

### Three concrete differences I found

**1. What the AI did better — cleaner handler code:**
The AI's route handlers are slightly more compact. For example, it didn't extract variables unnecessarily and kept the `findIndex` pattern consistent. My version added more validation (type-checking `done` as boolean, trimming titles), which is correct but more verbose. The AI's version is easier to read at a glance.

**2. What the AI got wrong — missing type validation on `PUT`:**
My `PUT /tasks/:id` validates that `title`, if provided, is a non-empty string, and that `done`, if provided, is an actual boolean (`typeof done !== 'boolean'` check). The AI's version skips this — it accepts `{ "done": "yes please" }` without complaint and stores the string. A client bug would silently corrupt data.

**3. What the AI silently decided — `GET /tasks` returns a plain array, not a metadata envelope:**
My version returns `{ total, offset, limit, tasks: [...] }` — a metadata envelope that makes pagination work and makes responses self-describing. The AI returned just `[...]` (a raw array). I never specified the response shape in my prompt. The AI chose the simplest possible thing, which breaks pagination before it starts. Pagination was an optional extra, but the point stands: what you don't specify, the AI silently decides.

---

### One rematch

I added to my prompt: *"Wrap the GET /tasks response in a JSON object with keys: total (integer), tasks (array). This prepares the endpoint for pagination."*

On regeneration, the AI correctly returned `{ "total": 3, "tasks": [...] }`. One sentence change → correct behaviour. The lesson: precision in specs is precision in results.

---

## Project structure

```
Week2/
├── src/
│   └── index.js        # Main server — all routes (Stages 0–5 + extras)
├── ai-version/
│   └── index.js        # Stage 7: AI-generated version (port 3001)
├── openapi.json        # OpenAPI 3.0 spec for Swagger UI
├── package.json        # npm project — run with: npm start
├── .gitignore
└── README.md
```

---

## Git log

```
Stage 7: AI vs me
Extras: filtering, search, pagination, stats, reset
Stage 5: Swagger UI
Stage 4: full CRUD
Stage 3: create with validation
Stage 2: read endpoints with 404
Stage 1: root and health endpoints
Stage 0: hello server
```
