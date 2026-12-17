// Database layer. Uses libSQL (SQLite-compatible):
//  - locally  : a file (data.db), no installation needed
//  - production: Turso cloud database via DATABASE_URL + DATABASE_AUTH_TOKEN
const { createClient } = require("@libsql/client");
const { places, listings } = require("./seedData");

const db = createClient({
  url: process.env.DATABASE_URL || "file:data.db",
  authToken: process.env.DATABASE_AUTH_TOKEN || undefined
});

// Turn a libsql result into plain objects
const rows = (r) => r.rows.map((row) => Object.fromEntries(r.columns.map((c) => [c, row[c]])));
const query = async (sql, args = []) => rows(await db.execute({ sql, args }));

async function init() {
  await db.batch([
    `CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS places (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      region TEXT NOT NULL UNIQUE,
      emoji TEXT, hue INTEGER, tagline TEXT, description TEXT, best_season TEXT
    )`,
    `CREATE TABLE IF NOT EXISTS listings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL CHECK (type IN ('homestay','guide','experience')),
      name TEXT NOT NULL,
      region TEXT NOT NULL,
      host TEXT NOT NULL,
      price INTEGER NOT NULL CHECK (price > 0),
      unit TEXT NOT NULL,
      max_guests INTEGER NOT NULL CHECK (max_guests > 0),
      rating REAL,
      tags TEXT NOT NULL DEFAULT '[]',
      description TEXT NOT NULL,
      owner_id INTEGER REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY,
      listing_id INTEGER NOT NULL REFERENCES listings(id),
      user_id INTEGER NOT NULL REFERENCES users(id),
      guest_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      guests INTEGER NOT NULL,
      total INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed','cancelled')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`,
    `CREATE INDEX IF NOT EXISTS idx_bookings_listing ON bookings(listing_id, status)`,
    `CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings(user_id)`
  ], "write");

  // Seed only when empty
  const [{ n: placeCount }] = await query("SELECT COUNT(*) AS n FROM places");
  if (!placeCount) {
    await db.batch(places.map((p) => ({
      sql: "INSERT INTO places (region, emoji, hue, tagline, description, best_season) VALUES (?,?,?,?,?,?)",
      args: [p.region, p.emoji, p.hue, p.tagline, p.description, p.best]
    })), "write");
  }
  const [{ n: listingCount }] = await query("SELECT COUNT(*) AS n FROM listings");
  if (!listingCount) {
    const unit = { homestay: "night", guide: "day", experience: "person" };
    await db.batch(listings.map((l) => ({
      sql: `INSERT INTO listings (type,name,region,host,price,unit,max_guests,rating,tags,description)
            VALUES (?,?,?,?,?,?,?,?,?,?)`,
      args: [l.type, l.name, l.region, l.host, l.price, unit[l.type], l.maxGuests, l.rating, JSON.stringify(l.tags), l.description]
    })), "write");
    console.log("Seeded sample places and listings.");
  }
}

module.exports = { db, query, init };
