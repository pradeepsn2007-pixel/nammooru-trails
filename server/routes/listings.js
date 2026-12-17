const router = require("express").Router();
const { query } = require("../db");
const { HttpError, requireAuth, wrap, clean } = require("../middleware");

const TYPES = ["homestay", "guide", "experience"];
const UNIT = { homestay: "night", guide: "day", experience: "person" };

const toListing = (r) => ({
  id: r.id, type: r.type, name: r.name, region: r.region, host: r.host,
  price: r.price, unit: r.unit, maxGuests: r.max_guests, rating: r.rating,
  tags: JSON.parse(r.tags || "[]"), desc: r.description, ownerId: r.owner_id
});

// GET /api/listings?type=&region=&q=&sort=rating|low|high
router.get("/", wrap(async (req, res) => {
  const type = clean(req.query.type, 20), region = clean(req.query.region, 40);
  const q = clean(req.query.q, 60), sort = clean(req.query.sort, 10);
  const where = [], args = [];
  if (type) { where.push("type = ?"); args.push(type); }
  if (region) { where.push("region = ?"); args.push(region); }
  if (q) {
    where.push("(name LIKE ? OR region LIKE ? OR host LIKE ? OR description LIKE ? OR tags LIKE ?)");
    const like = `%${q}%`; args.push(like, like, like, like, like);
  }
  const order = { low: "price ASC", high: "price DESC" }[sort] || "COALESCE(rating, 0) DESC, id ASC";
  const rows = await query(
    `SELECT * FROM listings ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY ${order}`, args);
  res.json(rows.map(toListing));
}));

router.get("/:id", wrap(async (req, res) => {
  const [row] = await query("SELECT * FROM listings WHERE id = ?", [Number(req.params.id)]);
  if (!row) throw new HttpError(404, "Listing not found.");
  res.json(toListing(row));
}));

// POST /api/listings  (logged in users can add their own business)
router.post("/", requireAuth, wrap(async (req, res) => {
  const b = req.body;
  const type = clean(b.type, 20);
  const name = clean(b.name, 60), region = clean(b.region, 40);
  const host = clean(b.host, 50) || req.user.name;
  const desc = clean(b.desc, 300);
  const price = Math.round(Number(b.price)), maxGuests = Math.round(Number(b.maxGuests));
  const tags = (Array.isArray(b.tags) ? b.tags : String(b.tags || "").split(","))
    .map((t) => clean(t, 30)).filter(Boolean).slice(0, 6);

  if (!TYPES.includes(type)) throw new HttpError(400, "Choose a valid type.");
  if (name.length < 3) throw new HttpError(400, "Business name must be at least 3 characters.");
  if (region.length < 2) throw new HttpError(400, "Enter the region or town.");
  if (desc.length < 10) throw new HttpError(400, "Description must be at least 10 characters.");
  if (!(price >= 1 && price <= 1000000)) throw new HttpError(400, "Enter a price between ₹1 and ₹10,00,000.");
  if (!(maxGuests >= 1 && maxGuests <= 100)) throw new HttpError(400, "Max guests must be between 1 and 100.");

  await query(
    `INSERT INTO listings (type,name,region,host,price,unit,max_guests,rating,tags,description,owner_id)
     VALUES (?,?,?,?,?,?,?,NULL,?,?,?)`,
    [type, name, region, host, price, UNIT[type], maxGuests, JSON.stringify(tags), desc, req.user.id]);
  const [row] = await query("SELECT * FROM listings WHERE owner_id = ? ORDER BY id DESC LIMIT 1", [req.user.id]);
  res.status(201).json(toListing(row));
}));

// DELETE /api/listings/:id  (owner only, not while upcoming bookings exist)
router.delete("/:id", requireAuth, wrap(async (req, res) => {
  const id = Number(req.params.id);
  const [row] = await query("SELECT * FROM listings WHERE id = ?", [id]);
  if (!row) throw new HttpError(404, "Listing not found.");
  if (row.owner_id !== req.user.id) throw new HttpError(403, "You can only remove your own listings.");
  const today = new Date().toISOString().slice(0, 10);
  const [{ n }] = await query(
    "SELECT COUNT(*) AS n FROM bookings WHERE listing_id = ? AND status = 'confirmed' AND end_date >= ?", [id, today]);
  if (n) throw new HttpError(409, "This listing has upcoming bookings and cannot be removed yet.");
  await query("DELETE FROM bookings WHERE listing_id = ?", [id]);
  await query("DELETE FROM listings WHERE id = ?", [id]);
  res.json({ ok: true });
}));

module.exports = router;
