# NearFix

Find electricians, plumbers, AC technicians and other home-service providers across Kerala, filtered by service and area, and call them directly. Providers can sign up and manage their own listing. A full-stack prototype built for learning.

**Live site:** https://nearfix-rho.vercel.app
**API:** https://nearfix-api.onrender.com/api/providers

> The API runs on a free Render instance that sleeps after inactivity. The first request after a quiet period can take up to a minute.

## Features

- Browse providers (individuals and companies) across Kerala
- Filter by service and area
- Each provider shows services, area, experience and a call button
- Sign up and log in as a customer or a service provider
- Provider accounts create and edit their own public listing
- Sample data only: all names and phone numbers are fake

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite |
| Backend | Node.js, Express, `pg` |
| Auth | bcryptjs (password hashing), JSON Web Tokens |
| Database | PostgreSQL on Neon |
| Hosting | Vercel (frontend), Render (backend) |

## API

| Method | Route | Auth | Description |
|---|---|---|---|
| GET | `/api/health` | no | Health check with provider count |
| GET | `/api/services` | no | List all services |
| GET | `/api/areas` | no | List all areas |
| GET | `/api/providers` | no | List providers, optional `service` and `area` filters |
| GET | `/api/providers/:id` | no | Single provider |
| POST | `/api/auth/register` | no | Create an account (`customer` or `provider`) |
| POST | `/api/auth/login` | no | Log in, returns a token |
| GET | `/api/auth/me` | token | Current user |
| GET | `/api/providers/mine` | token | My listing, or `null` |
| POST | `/api/providers` | provider token | Create my listing (one per account) |
| PUT | `/api/providers/mine` | provider token | Update my listing |

Protected routes expect the header `Authorization: Bearer <token>`.

## Project structure

```
Nearfix/
  backend/    Express API (server.js, auth.js, listings.js, requireAuth.js)
  frontend/   React app (Vite)
  database/   SQL schema and seed data
```

## Run locally

You need Node.js and a PostgreSQL database (for example a free Neon project).

1. Create the tables and sample data by running the SQL files in `database/` against your database, including `auth.sql`.
2. Backend:
   ```
   cd backend
   npm install
   ```
   Create `backend/.env` with:
   ```
   DATABASE_URL=your_postgres_connection_string
   PORT=5001
   JWT_SECRET=a_long_random_string
   ```
   Then run `node server.js`.
3. Frontend:
   ```
   cd frontend
   npm install
   npm run dev
   ```
   Opens on http://localhost:5173.

## Deployment

- Backend on Render, root directory `backend`, env vars `DATABASE_URL`, `FRONTEND_URL` and `JWT_SECRET`
- Frontend on Vercel, root directory `frontend`, env var `VITE_API_URL` (the backend URL ending in `/api`)
- CORS allows only the deployed frontend and `localhost:5173`

## Roadmap

- Password reset and email verification
- Login rate limiting
- Customer reviews and contact requests
- Admin approval of new listings
