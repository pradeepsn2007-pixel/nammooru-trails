require("dotenv").config();
const path = require("path");
const express = require("express");
const cors = require("cors");
const { init, query } = require("./db");

const app = express();
app.disable("x-powered-by");
app.use(cors({ origin: process.env.CORS_ORIGIN || true }));
app.use(express.json({ limit: "50kb" }));

// ---------- API ----------
app.get("/api/health", (req, res) => res.json({ ok: true }));
app.use("/api/auth", require("./routes/auth"));
app.use("/api/listings", require("./routes/listings"));
app.use("/api/bookings", require("./routes/bookings"));

app.get("/api/places", async (req, res, next) => {
  try {
    const rows = await query(`SELECT p.*, (SELECT COUNT(*) FROM listings l WHERE l.region = p.region) AS listing_count
                              FROM places p ORDER BY p.region`);
    res.json(rows.map((p) => ({ region: p.region, emoji: p.emoji, hue: p.hue, tagline: p.tagline,
      desc: p.description, best: p.best_season, listingCount: p.listing_count })));
  } catch (e) { next(e); }
});

app.get("/api/regions", async (req, res, next) => {
  try {
    const rows = await query(`SELECT region FROM places UNION SELECT region FROM listings ORDER BY region`);
    res.json(rows.map((r) => r.region));
  } catch (e) { next(e); }
});

app.use("/api", (req, res) => res.status(404).json({ error: "Not found." }));

// ---------- Frontend (same server, so one deployment is enough) ----------
app.use(express.static(path.join(__dirname, "..", "public")));

// ---------- Errors ----------
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") return res.status(400).json({ error: "Invalid request." });
  if (err.status) return res.status(err.status).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: "Server error. Please try again." });
});

const PORT = process.env.PORT || 3000;
init()
  .then(() => app.listen(PORT, () => console.log(`Nammooru Trails running on http://localhost:${PORT}`)))
  .catch((e) => { console.error("Database setup failed:", e.message); process.exit(1); });
