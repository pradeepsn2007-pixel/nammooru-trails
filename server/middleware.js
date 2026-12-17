const jwt = require("jsonwebtoken");

if (process.env.NODE_ENV === "production" && !process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET is not set. Add it as an environment variable (any long random string).");
}
const SECRET = process.env.JWT_SECRET || "dev-only-secret-not-for-production";

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const signToken = (user) => jwt.sign({ id: user.id, name: user.name }, SECRET, { expiresIn: "7d" });

function requireAuth(req, res, next) {
  const h = req.headers.authorization || "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : null;
  if (!token) return next(new HttpError(401, "Please log in first."));
  try {
    const p = jwt.verify(token, SECRET);
    req.user = { id: p.id, name: p.name };
    next();
  } catch (e) {
    next(new HttpError(401, "Your session has expired. Please log in again."));
  }
}

// lets async route handlers throw errors into Express
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const clean = (v, max) => String(v ?? "").trim().slice(0, max);

module.exports = { HttpError, signToken, requireAuth, wrap, clean };
