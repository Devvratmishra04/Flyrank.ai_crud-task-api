const express = require('express');
const app = express();
const PORT = 3000;

// ─────────────────────────────────────────────
// Middleware
// ─────────────────────────────────────────────
app.use(express.json()); // parse JSON request bodies

// ─────────────────────────────────────────────
// Stage 0 – Hello server
// ─────────────────────────────────────────────
app.get('/', (req, res) => {
  res.json({ message: 'Hello from Task API!' });
});

// ─────────────────────────────────────────────
// Start
// ─────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`Task API running on http://localhost:${PORT}`);
  console.log(`Swagger docs: http://localhost:${PORT}/docs`);
});
