# Sarthak Sinha — Portfolio

Personal portfolio website with a full Node.js + Express REST API backend. Built from scratch — no frontend framework, no UI library, no ORM.

**Live at:** `http://localhost:3000` (self-hosted) · deployable to Railway, Render, or any VPS.

---

## Opening the Website

### If the server is already running
Just click (or paste into your browser):

```
http://localhost:3000
```

### If the server is NOT running yet

1. Open **Terminal**
2. Navigate to the project folder:
   ```bash
   cd "/Users/sarthak/Documents/HTML & CSS/Portfolio"
   ```
3. Start the server:
   ```bash
   npm run dev
   ```
4. Once you see `🚀 Portfolio server running at http://localhost:3000`, open your browser and go to:
   ```
   http://localhost:3000
   ```

> **Tip:** `npm run dev` uses nodemon, which auto-restarts the server whenever you save a file — great for development. Use `npm start` if you just want to run it without auto-restart.

### Useful URLs once running

| URL | What it opens |
|-----|--------------|
| `http://localhost:3000` | The portfolio website |
| `http://localhost:3000/api/health` | Server health check |
| `http://localhost:3000/api/analytics/public` | Live visitor & click stats |
| `http://localhost:3000/api/github/stats` | Your GitHub stats (JSON) |
| `http://localhost:3000/api/resume/download` | Downloads your resume PDF |
| `http://localhost:3000/api/admin/login` | Admin login (POST, use Postman/curl) |

---

## What it looks like

- Dark "neural space" theme with an animated particle canvas in the hero
- Glitch text effect on the name, typewriter cycling through 5 roles
- Custom lagging cursor ring, glassmorphism cards, scroll-reveal animations
- Fully responsive down to mobile (nav collapses, grid goes single-column)

---

## Tech Stack

### Frontend
| Layer | Choice | Why |
|-------|--------|-----|
| Markup | Vanilla HTML5 | No build step needed |
| Styling | Vanilla CSS (custom properties, grid, flexbox) | Zero-dependency, full control |
| Interactivity | Vanilla JavaScript (ES2020) | Canvas API, IntersectionObserver, Fetch API |

No React, no Vue, no Tailwind. Everything ships in one `public/index.html` file.

### Backend
| Layer | Choice |
|-------|--------|
| Runtime | Node.js v18+ |
| Framework | Express 4 |
| Auth | JWT (`jsonwebtoken`) + bcrypt (`bcryptjs`) |
| Validation | `express-validator` |
| Email | Nodemailer (SMTP, optional) |
| Rate limiting | `express-rate-limit` |
| Security headers | `helmet` |
| Logging | `morgan` (console + rolling file) |
| Persistence | JSON flat-files (`data/`) |
| Caching | In-memory TTL cache (`lib/cache.js`) |
| Config | `dotenv` |

---

## Features

### Frontend
- **Neural network canvas** — `<canvas>` particle system with gradient connecting lines in the hero section
- **Glitch animation** — CSS `clip-path` glitch on the name, fires every ~4 seconds
- **Typewriter** — cycles through 5 role descriptions with variable-speed type/delete
- **Scroll reveal** — every section card animates in using `IntersectionObserver`
- **Active nav** — nav link highlights as the matching section scrolls into view
- **Live visitor counter** — fetched from the backend and shown in the nav on load
- **GitHub stats strip** — live repo count, total stars, followers, and languages from the API
- **Project click counters** — each project card shows how many times it's been clicked
- **Working contact form** — submits to the backend with loading spinner and toast feedback
- **Resume download button** — streams the PDF from the backend (tracked)
- **Live footer stats** — page views, unique visitors, resume downloads updated on load
- **Toast notifications** — success/error popups for form results

### Backend / API

#### Contact  `POST /api/contact`
Validates input (length, email format), saves the message with a UUID, timestamp, IP, and user-agent to `data/messages.json`. Fires two emails asynchronously (notification to you, confirmation to sender). Email is optional — if SMTP isn't configured, submissions still save to disk.

#### Analytics
| Endpoint | What it records |
|----------|----------------|
| `POST /api/analytics/pageview` | Page load; counts unique IPs for unique visitor tracking |
| `POST /api/analytics/section` | Which section entered the viewport |
| `POST /api/analytics/project` | Which project card was clicked |
| `POST /api/analytics/event` | Any custom named event |
| `GET /api/analytics/public` | Safe public stats (views, clicks, downloads) |

#### GitHub proxy  `GET /api/github/stats` · `/repos`
Proxies the GitHub API for your username. Computes total stars across all repos, extracts unique languages, returns top repos by stars. All responses cached in-memory for 1 hour to stay within GitHub's unauthenticated rate limit (60 req/hr). Add a `GITHUB_TOKEN` in `.env` to raise the limit to 5000 req/hr.

#### Resume  `GET /api/resume/download` · `/info`
Streams the PDF from the path in `RESUME_PATH` (your env var). Increments the download counter in analytics on each hit. `/info` returns whether the file exists and the download count.

#### Admin panel  `/api/admin/*`  (JWT-protected)
| Endpoint | What it does |
|----------|-------------|
| `POST /login` | Verifies bcrypt password, returns 8h JWT |
| `GET /messages` | Paginated inbox with unread count |
| `PATCH /messages/:id/read` | Mark a message read |
| `DELETE /messages/:id` | Delete a message |
| `GET /analytics` | Full analytics dump |
| `DELETE /analytics/events` | Clear the event log |
| `POST /cache/flush` | Force-refresh GitHub cache |
| `GET /status` | Uptime, memory, env, message counts |

#### Security applied globally
- `helmet` — 14 HTTP security headers on every response
- Three-tier rate limiting — 200/15min global, 60/15min API, **5/hour on the contact form**
- All user input validated and sanitised before it touches any logic
- Admin password stored as bcrypt hash, never plain text
- JWT expiry enforced server-side

---

## Project Structure

```
Portfolio/
├── server.js               ← Express entry point; mounts all routes
├── package.json
├── .env.example            ← copy to .env and fill in values
├── .gitignore
│
├── public/
│   └── index.html          ← entire frontend (HTML + CSS + JS, no build step)
│
├── routes/
│   ├── contact.js          ← POST /api/contact
│   ├── analytics.js        ← /api/analytics/*
│   ├── github.js           ← /api/github/*
│   ├── resume.js           ← /api/resume/*
│   └── admin.js            ← /api/admin/* (JWT protected)
│
├── middleware/
│   ├── auth.js             ← JWT Bearer token verification
│   └── validate.js         ← express-validator error collector
│
├── lib/
│   ├── store.js            ← JSON file read/write layer (messages + analytics)
│   ├── cache.js            ← in-memory TTL cache
│   └── mailer.js           ← Nodemailer transport + email templates
│
└── data/
    ├── messages.json        ← contact form submissions (gitignored)
    └── analytics.json       ← all tracking data (gitignored)
```

---

## Getting Started

### 1. Clone and install

```bash
git clone https://github.com/sarthaksinha2201/portfolio.git
cd portfolio
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
```

Edit `.env` — the only required change for basic usage is `RESUME_PATH`. Everything else works with defaults.

### 3. Set an admin password

```bash
npm run hash-password -- "yourpassword"
# Copy the printed hash into .env as ADMIN_PASSWORD_HASH
```

### 4. Run

```bash
# Development (auto-restarts on file change)
npm run dev

# Production
npm start
```

Visit `http://localhost:3000`

---

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `PORT` | No | `3000` | Server port |
| `NODE_ENV` | No | `development` | Set to `production` in prod |
| `ADMIN_PASSWORD_HASH` | Yes (prod) | — | bcrypt hash of your admin password |
| `JWT_SECRET` | Yes (prod) | `dev-secret` | Sign JWT tokens — use a long random string |
| `JWT_EXPIRES_IN` | No | `8h` | Admin session duration |
| `SMTP_HOST` | No | — | SMTP server (email optional) |
| `SMTP_PORT` | No | `587` | SMTP port |
| `SMTP_USER` | No | — | SMTP username |
| `SMTP_PASS` | No | — | SMTP password / app password |
| `NOTIFY_EMAIL` | No | `SMTP_USER` | Where contact notifications go |
| `GITHUB_USERNAME` | No | `sarthaksinha2201` | GitHub username for the API proxy |
| `GITHUB_TOKEN` | No | — | GitHub PAT for 5000 req/hr rate limit |
| `RESUME_PATH` | No | `public/resume.pdf` | Absolute path to your PDF resume |
| `CORS_ORIGIN` | No | `*` | Allowed origins (comma-separated) |

---

## Email Setup (Gmail)

1. Enable 2FA on your Google account
2. Generate an **App Password** at myaccount.google.com → Security → App Passwords
3. Add to `.env`:

```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=you@gmail.com
SMTP_PASS=your-16-char-app-password
NOTIFY_EMAIL=you@gmail.com
```

---

## Deploying to Production

Any platform that runs Node.js works. Quick options:

**Railway / Render** — connect the GitHub repo, set env vars in the dashboard, done.

**VPS (Ubuntu)**
```bash
npm install -g pm2
pm2 start server.js --name portfolio
pm2 save && pm2 startup
```

Set `NODE_ENV=production` and a real `JWT_SECRET` in your env.

---

## API Quick Reference

```
GET    /api/health
POST   /api/contact
POST   /api/analytics/pageview
POST   /api/analytics/section
POST   /api/analytics/project
POST   /api/analytics/event
GET    /api/analytics/public
GET    /api/github/stats
GET    /api/github/repos
GET    /api/resume/download
GET    /api/resume/info
POST   /api/admin/login
GET    /api/admin/messages
PATCH  /api/admin/messages/:id/read
DELETE /api/admin/messages/:id
GET    /api/admin/analytics
DELETE /api/admin/analytics/events
POST   /api/admin/cache/flush
GET    /api/admin/status
```

---

## Contact

**Sarthak Sinha**  
[sarthaksinha2008@gmail.com](mailto:sarthaksinha2008@gmail.com) · [LinkedIn](https://www.linkedin.com/in/sarthak-sinha-404021253) · [GitHub](https://github.com/sarthaksinha2201)
