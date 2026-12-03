# XPNS

**A Personal Finance & Expense Management System.**

Record your income and expenses, organise them into categories, set monthly spending budgets with overspending alerts, export filtered CSV reports, and track your monthly financial health on an interactive dashboard.

![Node.js](https://img.shields.io/badge/Node.js-20-green)
![React](https://img.shields.io/badge/UI-React%2018%20%2B%20Vite-blue)
![Express](https://img.shields.io/badge/API-Express%204-lightgrey)
![MongoDB](https://img.shields.io/badge/Database-MongoDB%207-brightgreen)
![Docker](https://img.shields.io/badge/Deploy-Docker%20Compose-2496ED)

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [System Requirements](#system-requirements)
- [Installation](#installation)
- [Configuration](#configuration)
- [Database Setup & Sample Data](#database-setup--sample-data)
- [Usage](#usage)
- [Running Tests](#running-tests)
- [Troubleshooting](#troubleshooting)
- [Project Status](#project-status)
- [Group Members](#group-members)

---

## Features

| Module | Description |
|---|---|
| **Authentication** | Register and log in with bcrypt-hashed passwords and JWT tokens. Protected routes on both backend and frontend. |
| **Transactions** | Add, edit, delete, paginate (`10 / 25 / 50` per page), and filter transactions by type, category, and date range, plus filtered CSV export. |
| **Categories** | 13 system default categories plus user-defined custom categories. Defaults are protected from deletion; transactions verify category ownership and type. |
| **Monthly Budgets** | Set, update, or remove per-month spending limits with configurable warning thresholds (`1%–100%`), progress bar, and overspending alert banners. |
| **Dashboard** | Monthly total income, total expenses, net balance, donut chart, category breakdown, 5 most recent transactions, mixed-currency awareness/filter, month/year selector, and quick "Add Transaction" modal. |
| **Currency** | Per-transaction currency (`INR`, `USD`, `EUR`, `GBP`) and navbar display currency selector. Default is `INR`. |

**Highlights**

- **End-to-end flow works:** Register, log in, set a monthly budget, add expenses, export CSV, and inspect dashboard analytics.
- **Per-user data isolation:** Every query is scoped to the authenticated user; cross-user resource lookups return `404 Not Found`.
- **Secure by default:** `helmet`, CORS allow-list, `express-validator` input validation, regex-safe duplicate checks, `express-rate-limit` on auth routes, and production `JWT_SECRET` enforcement.
- **88 automated tests** (62 backend, 26 frontend).

---

## Tech Stack

| Purpose | Technology |
|---|---|
| Web UI | React 18, Vite 5, React Router 6 |
| Charts | Recharts |
| HTTP client | Axios |
| API | Node.js 20, Express 4 |
| Database | MongoDB 7 with Mongoose 8 |
| Security | bcryptjs, jsonwebtoken, helmet, cors, express-rate-limit (`20 requests / 15 min` on auth routes) |
| Validation | express-validator |
| Backend testing | Jest, Supertest, mongodb-memory-server |
| Frontend testing | Vitest, React Testing Library, jsdom |
| DevOps | Docker, Docker Compose, Nginx |

---

## Project Structure

```text
02_Source_Code/
├── README.md
├── docker-compose.yml            # mongo + backend + frontend
├── .env.example                  # Docker environment template
├── .gitignore
├── sample_data/
│   └── seed.js                   # wrapper that runs the backend seed
├── backend/
│   ├── Dockerfile                # multi-stage, runs as non-root "node" user
│   ├── package.json
│   ├── jest.config.js
│   ├── .env.example
│   ├── sample_data/seed.js       # demo user, default categories, sample transactions & budgets
│   ├── src/
│   │   ├── server.js             # entry point
│   │   ├── app.js                # middleware and route mounting
│   │   ├── config/               # env config (enforces JWT_SECRET in production), DB connection
│   │   ├── models/               # User, Category, Transaction, Budget
│   │   ├── controllers/          # auth, category, transaction, dashboard, budget
│   │   ├── routes/               # route definitions and express-validator rules
│   │   ├── middleware/           # JWT auth, validation, centralized error handler
│   │   └── utils/                # ApiError, initDefaults, budgetHelper
│   └── tests/                    # Jest + Supertest suites (62 tests)
└── frontend/
    ├── Dockerfile                # multi-stage: Vite build, then Nginx
    ├── nginx.conf                # SPA fallback + /api reverse proxy
    ├── package.json
    ├── vite.config.js
    ├── .env.example
    └── src/
        ├── api/                  # Axios client and endpoint modules (auth, categories, transactions, dashboard, budgets)
        ├── components/           # Layout, Navbar, ProtectedRoute
        ├── context/              # AuthContext, CurrencyContext
        ├── pages/                # Login, Register, Dashboard, Transactions, Categories
        └── test/                 # Vitest + Testing Library suites (26 tests)
```

---

## System Requirements

| Tool | Version | Needed for |
|---|---|---|
| Docker Desktop (with Compose v2) | 20+ | Docker setup (recommended) |
| Node.js | 20.x+ | Running without Docker and running automated tests |
| npm | 10.x+ | Installing dependencies and running scripts |
| MongoDB | 7.x | Local non-Docker setup only |
| Modern Web Browser | Chrome / Edge / Firefox | Accessing the SPA at `http://localhost:3000` |

All dependencies are declared in `backend/package.json` and `frontend/package.json` and are installed via `npm ci` / `npm install` (or during the Docker build). No global packages required.

---

## Installation

### Option A: Docker (Recommended)

From the source root (the folder containing `docker-compose.yml`):

```bash
# 1. Create your root .env file from the template
copy .env.example .env          # Linux: cp .env.example .env

# 2. Edit .env and set JWT_SECRET to a strong secret (minimum 16 characters)

# 3. Build and start MongoDB, backend, and frontend
docker compose up --build -d

# 4. Confirm all three services are running / healthy
docker compose ps

# 5. Seed default categories, demo user, sample transactions, and sample budgets
docker compose exec backend npm run seed
```

Open **http://localhost:3000**.

Stop the stack:

```bash
docker compose down             # stops containers, KEEPS the MongoDB volume
docker compose down -v          # stops containers AND DELETES the database volume
```

> **Note:** `docker compose down -v` wipes MongoDB, including the demo user. After a fresh `up`, run `docker compose exec backend npm run seed` again. The seed script is idempotent and safe to re-run.

---

### Option B: Without Docker (Local Development)

**1. Start MongoDB** (use a local MongoDB 7 instance, or launch one in Docker):

```bash
docker run -d --name xpns-mongo -p 27017:27017 mongo:7
```

**2. Backend (port 5000):**

```bash
cd backend
npm ci                          # or: npm install
copy .env.example .env          # Linux: cp .env.example .env
# Edit backend/.env and set JWT_SECRET to a random string (16+ chars)
npm run seed                    # optional: demo user + sample data + budgets
npm run dev                     # or: npm start
```

**3. Frontend (port 3000)** in a second terminal:

```bash
cd frontend
npm ci                          # or: npm install
copy .env.example .env          # Linux: cp .env.example .env
npm run dev
```

Open **http://localhost:3000**.

---

## Configuration

Sample templates are provided at root `.env.example` (Docker), `backend/.env.example`, and `frontend/.env.example`. Copy them to `.env` before running.

```env
# backend/.env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://localhost:27017/xpns
JWT_SECRET=CHANGE_ME_TO_A_RANDOM_SECRET
JWT_EXPIRES_IN=7d
CORS_ORIGIN=http://localhost:3000

# frontend/.env
VITE_API_URL=http://localhost:5000/api
```

| Variable | Where | Example | Description |
|---|---|---|---|
| `PORT` | backend | `5000` | API listening port |
| `NODE_ENV` | backend | `development` | `development`, `test`, or `production` |
| `MONGO_URI` | backend | `mongodb://localhost:27017/xpns` | MongoDB URI (Compose uses `mongodb://mongo:27017/xpns`) |
| `JWT_SECRET` | backend / root | *(16+ char random string)* | Signs JWTs. **Required in production and Docker Compose.** |
| `JWT_EXPIRES_IN` | backend / root | `7d` | Token lifetime |
| `CORS_ORIGIN` | backend / root | `http://localhost:3000` | Comma-separated allowed origins |
| `VITE_API_URL` | frontend | `http://localhost:5000/api` (dev) / `/api` (Docker) | API base URL baked into the Vite bundle at build time |

> **Security note:** `docker-compose.yml` requires `JWT_SECRET` to be set in the root `.env` file, and `backend/src/config/index.js` refuses to start in `production` if `JWT_SECRET` is missing, weak (`< 16` chars), or uses the old fallback value.

---

## Database Setup & Sample Data

- MongoDB collections (`users`, `categories`, `transactions`, `budgets`) and indexes are created automatically by Mongoose on startup; no manual SQL/migration step is required.
- **Seed script:** `backend/sample_data/seed.js` (run via `npm run seed` from `backend/`, `node sample_data/seed.js` from root, or `docker compose exec backend npm run seed`):
  1. Upserts the 13 system default categories (`4` income, `9` expense).
  2. Creates or updates the non-sensitive demo evaluation account.
  3. Resets and inserts 31 sample `INR` transactions across the current and prior months.
  4. Resets and inserts sample monthly budgets (`₹50,000` for the current month and `₹40,000` for the prior month) to demonstrate budget tracking and overspending alerts.

### Demo Account

| Field | Value |
|---|---|
| Email | `demo@xpns.test` |
| Password | `DemoUser123!` |

Created for local testing. You can also click **"Fill Demo Credentials"** on the Login page.

---

## Usage

1. **Sign up or log in:** Open `http://localhost:3000`, click **Register here** to create a new account, or click **Fill Demo Credentials** and **Sign In**.
2. **Manage monthly budgets:** On **Dashboard**, click **Set Monthly Budget** (or **Edit Budget**) to set a spending limit, currency, and warning threshold (`%`). Switch months using the **Period** selector to see the budget progress bar, **Budget Warning**, and **Overspending Alert** banners.
3. **Add & manage transactions:** Click **+ Add Transaction** on Dashboard or **Transactions**. Filter by **Type**, **Category**, **From Date**, and **To Date**, browse pages (`10 / 25 / 50` per page), and edit or delete entries.
4. **Export CSV:** On **Transactions**, apply any desired filters and click **Export CSV** to download `xpns-transactions.csv`.
5. **Mixed-currency view:** If a period contains transactions in more than one currency, the Dashboard displays a mixed-currency notice with per-currency totals and quick filter buttons (`All`, `INR`, `USD`, etc.).
6. **Manage categories:** On **Categories**, switch between **All / Expenses / Income** tabs, create custom categories, and delete custom categories (system defaults are locked).

---

## Running Tests

### Backend: 62 tests across 6 suites (Jest + Supertest)

Uses `mongodb-memory-server`, so **no running MongoDB instance is required**. The first run downloads a MongoDB test binary and may take ~1 minute.

```bash
cd backend
npm test                                     # all 6 suites (62 tests)
npm test -- --verbose                        # print individual test names and timings
npm test -- transaction budget --verbose     # run specific suites
```

| Suite | Tests | Covers |
|---|---:|---|
| `tests/auth.test.js` | 14 | Register, login, `/me`, boundary whitespace name validation, `P01` auth rate limiting (`429`) |
| `tests/category.test.js` | 11 | List defaults/custom, create, regex-safe duplicate checks, validation, delete custom, block default delete, `404` cross-user isolation, malformed ID |
| `tests/transaction.test.js` | 23 | CRUD, category ownership/type validation, filters, inclusive `endDate`, `404` cross-user isolation, pagination (`page`/`limit`), filtered CSV export & escaping |
| `tests/dashboard.test.js` | 7 | `401` auth guard, empty state, totals & category percentages, month/year filter, isolation, `P02` mixed-currency breakdown & filter, budget currency isolation |
| `tests/budget.test.js` | 6 | `GET`/`PUT`/`DELETE /api/budgets`, validation boundaries, warning/exceeded alert calculations, `404` cross-user isolation, malformed ID |
| `tests/performance.test.js` | 1 | `P03` / `NFR2`: 1,000-transaction dashboard summary and paginated list both verified `< 2000 ms` |

### Frontend: 26 tests across 6 files (Vitest + React Testing Library)

```bash
cd frontend
npm test        # runs all 6 Vitest suites (26 tests)
npm run build   # verifies Vite production bundle
```

| Suite | Tests | Covers |
|---|---:|---|
| `src/test/ProtectedRoute.test.jsx` | 1 | Unauthenticated redirect to `/login` |
| `src/test/Login.test.jsx` | 2 | Form rendering and Fill Demo Credentials button |
| `src/test/Register.test.jsx` | 5 | Form rendering, password mismatch, short password, submit navigation, network error recovery |
| `src/test/Categories.test.jsx` | 5 | Default/custom rendering, delete protection, tab filters, create, delete, duplicate error |
| `src/test/Transactions.test.jsx` | 6 | Table/filters, modal toggle, create submit, pagination Next, CSV export, `P02` currency display & date filter guard |
| `src/test/Dashboard.test.jsx` | 7 | KPI cards, category breakdown, period selector, quick-add button, overspending alert banner, budget modal, `P02` mixed-currency banner/filter |

---

## Troubleshooting

- **`JWT_SECRET: Set JWT_SECRET in .env before starting Docker Compose`:** You skipped copying `.env.example` to `.env` in the source root, or `JWT_SECRET` is empty. Run `copy .env.example .env` and set a 16+ character `JWT_SECRET`.
- **Ports `3000`, `5000`, or `27017` already in use:** Stop conflicting local services or MongoDB containers before running `docker compose up --build -d`.
- **Login fails with `Invalid email or password` on fresh Docker start:** Run `docker compose exec backend npm run seed` so the demo user (`demo@xpns.test`) and default categories are created.
- **Excel shows `########` in the `Date` column of `xpns-transactions.csv`:** Column A is narrower than the `YYYY-MM-DD` string; double-click the divider between column headers **A** and **B** in Excel to auto-fit.

---

## Project Status

**Completed**

- User registration, login, and session restore (`bcryptjs` + JWT + rate limiting)
- Transaction CRUD with filtering, pagination, CSV export, and category ownership/type verification
- Default and custom categories with regex-safe duplicate checks and default-delete protection
- Monthly budget setting with configurable threshold warnings and overspending alerts
- Dashboard with KPI cards, Recharts donut chart, category breakdown, recent transactions, and mixed-currency awareness
- Dockerised 3-tier stack (`mongo`, `backend`, `frontend` via Nginx) with health checks and seed script
- 88 automated tests (62 backend, 26 frontend) covering unit, integration, boundary, error recovery, security, and performance

**Out of Scope / Future Enhancements**

- Live foreign-exchange (FX) currency conversion
- Recurring transactions and scheduled reminders
- Receipt attachment upload

---

## Group Members

| # | Name | Registration No. |
|---|---|---|
| 1 | Mayank Singh | 20243164 |
| 2 | Kunal Gulrajani | 20243576 |
| 3 | Keshav Kalwar | 20243523 |
| 4 | Mayank Negi | 20243163 |
