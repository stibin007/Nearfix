# NearFix

Find electricians, plumbers, AC technicians and other home-service providers across Kerala, filtered by service and area, and call them directly. A full-stack prototype built for learning.

**Live site:** https://nearfix-rho.vercel.app
**API:** https://nearfix-api.onrender.com/api/providers

> The API runs on a free Render instance that sleeps after inactivity. The first request after a quiet period can take up to a minute.

## Features

- Browse providers (individuals and companies) across Kerala
- Filter by service and area
- Each provider shows services, area, experience and a call button
- Sample data only: all names and phone numbers are fake

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite |
| Backend | Node.js, Express, `pg` |
| Database | PostgreSQL on Neon |
| Hosting | Vercel (frontend), Render (backend) |

## API

| Method | Route | Description |
|---|---|---|
| GET | `/api/health` | Health check with provider count |
| GET | `/api/services` | List all services |
| GET | `/api/areas` | List all areas |
| GET | `/api/providers` | List providers, optional `service` and `area` filters |
| GET | `/api/providers/:id` | Single provider |

## Project structure

```
Nearfix/
  backend/    Express API
  frontend/   React app (Vite)
  database/   SQL schema and seed data
```

## Run locally

You need Node.js and a PostgreSQL database (for example a free Neon project).

1. Create the tables and sample data by running the SQL files in `database/` against your database.
2. Backend:
   ```
   cd backend
   npm install
   ```
   Create `backend/.env` with:
   ```
   DATABASE_URL=your_postgres_connection_string
   ```
   Then run `node server.js` (starts on port 5001).
3. Frontend:
   ```
   cd frontend
   npm install
   npm run dev
   ```
   Opens on http://localhost:5173.

## Deployment

- Backend on Render, root directory `backend`, env vars `DATABASE_URL` and `FRONTEND_URL`
- Frontend on Vercel, root directory `frontend`, env var `VITE_API_URL` (the backend URL ending in `/api`)
- CORS allows only the deployed frontend and `localhost:5173`

## Roadmap

- Provider sign-up and login
- Admin approval of providers
- Customer accounts, reviews and contact requests