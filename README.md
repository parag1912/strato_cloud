# StratoCloud User Security Dashboard

Full-stack security dashboard — Go REST API + React frontend.

## Folder Structure
```
Strato-cloud/
├── backend/
│   ├── main.go
│   ├── main_test.go
│   └── go.mod
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   └── src/
│       ├── main.jsx
│       ├── index.css
│       ├── App.jsx
│       ├── components/
│       │   ├── StatsBar.jsx
│       │   ├── FilterBar.jsx
│       │   └── UserTable.jsx
│       └── test/
│           ├── setup.js
│           ├── StatsBar.test.jsx
│           ├── FilterBar.test.jsx
│           └── UserTable.test.jsx
├── .gitignore
└── README.md
```

## How to Run

### Backend
```bash
cd backend
go run main.go
```
API runs on http://localhost:8080

### Frontend
Open a second terminal:
```bash
cd frontend
npm install
npm run dev
```
App runs on http://localhost:5173


### Run Tests

**Go (15 tests):**
```bash
cd backend
go test ./... -v
```

**React (19 tests):**
```bash
cd frontend
npm test
```

## API

`GET /api/users` — returns all users with live-computed fields

Optional query params:
- `?mfa=true` or `?mfa=false` — filter by MFA status
- `?stale=password` — users with password older than 365 days
- `?stale=access` — users inactive for 90+ days
- `?q=human` — case-insensitive name search



`GET /api/health` — returns `{"status":"ok"}`

## Design Tradeoffs

**1. Compute day counts per request — never store them.**
Stored counts are wrong by morning. Only raw dates are kept; `computeUser(user, now)`
derives the rest on every call.
*Cost:* recomputed each request, no history. *Worth it:* the data can never be stale.

**2. Filter on both client and server.**
The table filters in the browser for instant feedback; the API still accepts `mfa`,
`stale` and `q` so it stands alone.
*Cost:* one rule, two implementations. *Worth it:* at 8 rows, zero-latency UX — drop
the client path once pagination is needed.

**3. Stdlib-only, in-memory data, injected clock.**
No router, no ORM, no DB. `seedUsers()` swaps for a real repository without touching
the handler; `newRouter(users, now)` is what makes the tests deterministic.
*Cost:* no persistence across restarts. *Worth it:* zero dependencies, fully testable.

## Note on the Sample Data

Dataset is the exercise table, dates unchanged. **Stale password** = unchanged
for more than 365 days; **dormant** = no access in 90+ days. Both thresholds
ship in the API response, so the UI never hardcodes them.

Its newest date is May 2025, so **every user currently trips both rules** and
the whole table highlights — correct behaviour on aged data, not a bug.
