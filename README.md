# Wolfy Minibot — Frontend

Static Vite + React admin/link portal for the Wolfy WhatsApp minibot.
NodeX green + black, minimal, sharp corners everywhere.

## Build

```bash
npm install
npm run build   # produces dist/
npm run dev     # local dev server on :5173
npm run preview # serve the production build on :4173
```

Requires Node 18+.

## Configure

Open the site, go to **/admin**, and log in with your backend URL and
admin token, e.g.

```
https://wolfy-backend-xxxx.herokuapp.com
```

It is stored in the browser only (`localStorage` key `minibot_backend_url`).
An admin token (optional) is stored under `minibot_admin_token` and sent as a
Bearer token on admin actions such as Disconnect.

No backend URL is configured by default — the Link Bot form and Dashboard
show a notice and point at Settings until one is set.

## Deploy (to the VPS, /var/www/minibot)

Build locally first, then rsync the built output only:

```bash
npm run build
rsync -av --delete dist/ user@<vps>:/var/www/minibot/
```

Serve `/var/www/minibot` as a static root (nginx `root /var/www/minibot;`
with `try_files $uri $uri/ /index.html;` — the app uses path routing, so
any path works once index.html loads).

Do not deploy from this repo without checking the build first.

## Pages

- `/` Link device — public landing page, nothing else: enter a number, get
  an 8-char pairing code, poll `GET /api/bots/:phone/status` every 5s until
  connected. If no backend URL is saved, it says the service is being set
  up — the URL is set in /admin, never here.
- `/admin` Admin login, then Dashboard — stats from `GET /api/stats` and
  bots from `GET /api/bots`, auto-refresh every 15s. Disconnect calls
  `POST /api/bots/:phone/disconnect`. Login verifies the admin token
  against `GET /api/admin/verify` (admin-guarded); the session flag is
  kept in sessionStorage, Log out clears it.
- `/admin/commands` — command registry, fetched from `GET /api/commands` when a
  backend is configured, otherwise the bundled copy in `src/data/commands.js`.
- `/admin/settings` — backend URL + admin token, with a Test connection button
  (`GET /health`).

## Backend contract (expected)

| Endpoint | Method | Notes |
| --- | --- | --- |
| `/health` | GET | Health check, returns status |
| `/api/pair` | POST | Body `{ phone }` (full international, e.g. `254712345678`), returns `{ code }` |
| `/api/bots/:phone/status` | GET | Returns `{ status: "connected" }` (or `connected: true`) |
| `/api/stats` | GET | `{ totalBots, connectedBots, totalUsers, totalGroups, messagesToday, uptime }` |
| `/api/bots` | GET | Array (or `{ bots: [...] }`) of `{ phone, name, status, mode, prefix, messages }` |
| `/api/bots/:phone/disconnect` | POST | Admin, Bearer token when set |
| `/api/commands` | GET | Array of `{ category, name, usage, description, example }` |
