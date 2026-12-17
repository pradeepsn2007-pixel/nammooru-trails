# Nammooru Trails: Local Tourism Platform (Full-stack)

A web platform for promoting local tourism, homestays, guides and cultural businesses in
Karnataka, with accounts and booking.

**Stack:** HTML/CSS/JavaScript frontend, Node.js + Express REST API, SQLite database
(libSQL: a local file in development, Turso cloud database in production), JWT authentication.

## 1. Run it on your computer (2 minutes)
Install Node.js 18+ from nodejs.org, then in this folder:

    npm install
    npm start

Open http://localhost:3000. The database file `data.db` is created and filled with sample
data automatically on first start. No database installation needed.

## 2. What the project does
- Register / log in (passwords hashed with bcrypt, sessions via JWT)
- Browse homestays, guides and cultural experiences; filter by type and region, search, sort
- Destination cards with best season
- Booking: price and availability are calculated on the server; double-booking is prevented
  (overlapping dates for a homestay, same date for a guide); guest limits enforced
- "My bookings" with cancel; hosts see bookings made on their own listings
- Locals can list their own business (logged-in users), and remove their own listings

## 3. Project structure
    server/index.js          Express app, serves API and the frontend
    server/db.js             Database connection, table creation, seeding
    server/seedData.js       Sample places and listings (edit this for real data)
    server/middleware.js     JWT auth, error helpers
    server/routes/auth.js        POST /api/auth/register, /login, GET /me
    server/routes/listings.js    GET/POST/DELETE /api/listings
    server/routes/bookings.js    POST /api/bookings, GET /mine, GET /hosting, DELETE /:id
    public/                  Frontend (index.html, css/, js/)
    render.yaml              Render deployment blueprint

Other endpoints: `GET /api/places`, `GET /api/regions`, `GET /api/health`.

Database tables: `users`, `places`, `listings`, `bookings` (see server/db.js).

## 4. Where does the tourism data come from?
Sample data in `server/seedData.js`, which is fictional. For real data, use official descriptions
from Karnataka Tourism (karnatakatourism.org), and contact local homestay owners, guide
associations and craft cooperatives. Real owners can also register on the site and add
their own listings. To reset to the sample data locally, delete `data.db` and restart.

## 5. Deploy (free): one service for frontend + backend

Render's free disk is wiped on every restart, so use a free cloud database (Turso).

### Step A: Turso database (5 min)
1. Sign up at turso.tech and create a database (any name, any region).
2. Copy its **URL** (looks like `libsql://name-username.turso.io`).
3. Create/copy an **auth token** for the database (database page, "Create Token" / "Generate Token").

### Step B: Put the code on GitHub
1. Create a new repository on github.com.
2. Upload everything in this folder (not `node_modules`, not `data.db`; `.gitignore` already covers them).
   `package.json` must be at the top level of the repo.

### Step C: Render
1. Sign up at render.com with GitHub, then **New + > Web Service** and pick your repo.
2. Settings: Runtime **Node**, Build command `npm install`, Start command `npm start`, Instance type **Free**.
3. Add Environment Variables:
   - `DATABASE_URL` = your Turso URL
   - `DATABASE_AUTH_TOKEN` = your Turso token
   - `JWT_SECRET` = any long random string (e.g. mash the keyboard for 40 characters)
4. Click **Create Web Service**. After 2 to 3 minutes you get a link like
   `https://nammooru-trails.onrender.com`. That link is the full working website.

The first load after 15 minutes of inactivity takes about 30 seconds (free tier waking up).
Open the link once before your demo.

### Optional: host the frontend separately (Vercel or GitHub Pages)
1. Deploy the backend on Render as above.
2. In `public/js/config.js` set `window.API_BASE = "https://your-backend.onrender.com";`
3. Deploy the `public` folder to Vercel (Root Directory: `public`) or GitHub Pages.
4. Optional: on Render set `CORS_ORIGIN` to your frontend URL.

## 6. Notes for your viva
- Authentication uses stateless JWT tokens sent in the `Authorization` header; passwords are bcrypt-hashed.
- All SQL uses parameterised queries (no SQL injection); user text is HTML-escaped in the page (no XSS).
- Totals are computed on the server, so the browser cannot tamper with prices.
- Booking check and insert run in a database transaction to avoid double-booking races.
- Payment is "pay the host on arrival". A real version would integrate Razorpay.
- Possible extensions: reviews and ratings, image uploads, email confirmation, admin dashboard.
