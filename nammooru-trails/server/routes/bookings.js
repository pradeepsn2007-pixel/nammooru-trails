const router = require("express").Router();
const crypto = require("crypto");
const { db, query } = require("../db");
const { HttpError, requireAuth, wrap, clean } = require("../middleware");

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const validDate = (s) => DATE.test(s) && !Number.isNaN(Date.parse(s + "T00:00:00Z"));
const days = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5);

const toBooking = (r) => ({
  id: r.id, listingId: r.listing_id, listingName: r.listing_name, region: r.region, type: r.type,
  name: r.guest_name, phone: r.phone, start: r.start_date, end: r.end_date, guests: r.guests,
  total: r.total, status: r.status, createdAt: r.created_at
});

const SELECT = `SELECT b.*, l.name AS listing_name, l.region, l.type
                FROM bookings b JOIN listings l ON l.id = b.listing_id`;

// POST /api/bookings   price and availability are decided on the server
router.post("/", requireAuth, wrap(async (req, res) => {
  const b = req.body;
  const listingId = Number(b.listingId);
  const guestName = clean(b.name, 60), phone = clean(b.phone, 20);
  const guests = Math.round(Number(b.guests));
  const start = String(b.start || "");

  if (guestName.length < 2) throw new HttpError(400, "Enter your full name.");
  if (!/^[0-9+\-\s]{8,15}$/.test(phone)) throw new HttpError(400, "Enter a valid phone number (8 to 15 digits).");
  if (!validDate(start)) throw new HttpError(400, "Pick a valid date.");

  const [listing] = await query("SELECT * FROM listings WHERE id = ?", [listingId]);
  if (!listing) throw new HttpError(404, "Listing not found.");
  if (!(guests >= 1 && guests <= listing.max_guests))
    throw new HttpError(400, `This listing takes 1 to ${listing.max_guests} guests.`);

  // allow yesterday (UTC) so Indian users booking "today" early in the morning are not rejected
  const minDate = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  if (start < minDate) throw new HttpError(400, "Pick a date from today onwards.");

  const isStay = listing.type === "homestay";
  const end = isStay ? String(b.end || "") : start;
  let nights = 1;
  if (isStay) {
    if (!validDate(end)) throw new HttpError(400, "Pick a check-out date.");
    nights = days(start, end);
    if (nights < 1) throw new HttpError(400, "Check-out must be after check-in.");
    if (nights > 30) throw new HttpError(400, "Stays are limited to 30 nights per booking.");
  }
  const total = listing.type === "homestay" ? listing.price * nights
              : listing.type === "guide" ? listing.price
              : listing.price * guests;

  // check availability and insert in one transaction
  const tx = await db.transaction("write");
  try {
    let clash;
    if (isStay) {
      clash = await tx.execute({
        sql: `SELECT 1 FROM bookings WHERE listing_id = ? AND status = 'confirmed'
              AND start_date < ? AND ? < end_date LIMIT 1`, args: [listingId, end, start] });
    } else if (listing.type === "guide") {
      clash = await tx.execute({
        sql: `SELECT 1 FROM bookings WHERE listing_id = ? AND status = 'confirmed' AND start_date = ? LIMIT 1`,
        args: [listingId, start] });
    }
    if (clash && clash.rows.length) throw new HttpError(409, "Those dates are already booked. Try other dates.");

    const id = "NT-" + crypto.randomBytes(3).toString("hex").toUpperCase();
    await tx.execute({
      sql: `INSERT INTO bookings (id, listing_id, user_id, guest_name, phone, start_date, end_date, guests, total)
            VALUES (?,?,?,?,?,?,?,?,?)`,
      args: [id, listingId, req.user.id, guestName, phone, start, end, guests, total] });
    await tx.commit();
    const [row] = await query(`${SELECT} WHERE b.id = ?`, [id]);
    res.status(201).json(toBooking(row));
  } catch (e) {
    try { await tx.rollback(); } catch (_) {}
    throw e;
  } finally {
    tx.close();
  }
}));

// GET /api/bookings/mine   bookings I made
router.get("/mine", requireAuth, wrap(async (req, res) => {
  const rows = await query(`${SELECT} WHERE b.user_id = ? ORDER BY b.created_at DESC, b.id DESC`, [req.user.id]);
  res.json(rows.map(toBooking));
}));

// GET /api/bookings/hosting   bookings on listings I own
router.get("/hosting", requireAuth, wrap(async (req, res) => {
  const rows = await query(
    `${SELECT} WHERE l.owner_id = ? ORDER BY b.created_at DESC, b.id DESC`, [req.user.id]);
  res.json(rows.map(toBooking));
}));

// DELETE /api/bookings/:id   cancel my booking
router.delete("/:id", requireAuth, wrap(async (req, res) => {
  const r = await db.execute({
    sql: "UPDATE bookings SET status = 'cancelled' WHERE id = ? AND user_id = ? AND status = 'confirmed'",
    args: [String(req.params.id), req.user.id] });
  if (!r.rowsAffected) throw new HttpError(404, "Booking not found or already cancelled.");
  res.json({ ok: true });
}));

module.exports = router;
