const router = require("express").Router();
const bcrypt = require("bcryptjs");
const { query } = require("../db");
const { HttpError, signToken, requireAuth, wrap, clean } = require("../middleware");

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post("/register", wrap(async (req, res) => {
  const name = clean(req.body.name, 50);
  const email = clean(req.body.email, 100).toLowerCase();
  const password = String(req.body.password || "");
  if (name.length < 2) throw new HttpError(400, "Enter your name (at least 2 characters).");
  if (!EMAIL.test(email)) throw new HttpError(400, "Enter a valid email address.");
  if (password.length < 6 || password.length > 72) throw new HttpError(400, "Password must be 6 to 72 characters.");

  const exists = await query("SELECT id FROM users WHERE email = ?", [email]);
  if (exists.length) throw new HttpError(409, "An account with this email already exists. Log in instead.");

  const hash = await bcrypt.hash(password, 10);
  await query("INSERT INTO users (name, email, password_hash) VALUES (?,?,?)", [name, email, hash]);
  const [user] = await query("SELECT id, name, email FROM users WHERE email = ?", [email]);
  res.status(201).json({ token: signToken(user), user });
}));

router.post("/login", wrap(async (req, res) => {
  const email = clean(req.body.email, 100).toLowerCase();
  const password = String(req.body.password || "");
  const [row] = await query("SELECT * FROM users WHERE email = ?", [email]);
  if (!row || !(await bcrypt.compare(password, row.password_hash)))
    throw new HttpError(401, "Wrong email or password.");
  const user = { id: row.id, name: row.name, email: row.email };
  res.json({ token: signToken(user), user });
}));

router.get("/me", requireAuth, wrap(async (req, res) => {
  const [user] = await query("SELECT id, name, email FROM users WHERE id = ?", [req.user.id]);
  if (!user) throw new HttpError(401, "Account not found. Please log in again.");
  res.json({ user });
}));

module.exports = router;
