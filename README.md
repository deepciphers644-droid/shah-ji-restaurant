# Sha G Restaurant — Monorepo

Online ordering storefront, admin panel, rider app, and Express + Socket.IO API for **Sha G** restaurant.

## Repository Structure

```text
.
├── frontend/              # React 19 + Vite + Tailwind CSS storefront, admin, and rider UI
│   ├── src/
│   ├── public/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.ts
│   ├── tailwind.config.ts
│   ├── tsconfig.json
│   ├── vercel.json
│   └── .env.example       # Public VITE_* variables only
├── backend/               # Express + TypeScript + Socket.IO + Prisma API server
│   ├── src/
│   │   ├── app.ts
│   │   ├── index.ts
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── db/
│   │   │   ├── store.ts
│   │   │   └── seed-data/ # Standalone copy of seed data/types for independent backend deploys
│   │   ├── middleware/
│   │   ├── realtime/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── types/
│   │   ├── utils/
│   │   └── validators/
│   ├── prisma/            # Prisma schema, migrations, and dev seed script
│   ├── package.json
│   ├── tsconfig.json
│   └── .env.example       # Private backend variables only
├── .gitignore
├── package.json           # Convenience scripts to run/build both apps from root
└── README.md
```

## Prerequisites

- **Node.js** 20+ (tested on Node 22)
- **npm** 10+
- **PostgreSQL** (optional for local JSON store mode; required for Prisma migrations and seed)

## Environment Variables

Copy the templates into real `.env` files (never commit `.env` files):

### Frontend (`frontend/.env`)
- `VITE_API_URL` — Backend API and Socket.IO origin. Leave empty in local development to use the Vite dev proxy (`/api` and `/socket.io` → `http://localhost:4000`). Set to the deployed backend URL in production.
- `VITE_CONTACT_ENDPOINT` *(optional)* — External endpoint for the contact form.
- `VITE_COMPLAINT_ENDPOINT` *(optional)* — External endpoint for the complaint form.

### Backend (`backend/.env`)
- `PORT` — API server port (defaults to `4000`).
- `NODE_ENV` — `development`, `production`, or `test`.
- `FRONTEND_URL` — Allowed frontend origin for CORS and Socket.IO (e.g. `http://localhost:5173`).
- `APP_URL` *(optional)* — Additional public origin added to CORS allowed origins.
- `DATABASE_URL` — PostgreSQL connection string for Prisma (`sha_g_db`).
- `ALLOW_DEV_SEED` *(optional)* — Set to `false` to block `prisma/seed.ts`.
- `JWT_SECRET`, `JWT_REFRESH_SECRET`, `ADMIN_INITIAL_PASSWORD` — Auth signing and initial admin setup credentials.
- `GOOGLE_MAPS_API_KEY`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `GEMINI_API_KEY` *(optional)* — Server-side integrations.

## Running Locally

### Separate terminals (recommended)

**Backend** (http://localhost:4000):
```bash
cd backend
npm install
npx prisma generate
npm run dev
```

**Frontend** (http://localhost:5173, proxies `/api` and `/socket.io` to `http://localhost:4000`):
```bash
cd frontend
npm install
npm run dev
```

### Convenience scripts from repo root

```bash
npm run install:all    # Install deps in both frontend/ and backend/
npm run dev            # Start backend (port 4000) and frontend (port 3000) together
npm run dev:backend    # Start backend only
npm run dev:frontend   # Start frontend only
npm run build          # Build both frontend and backend
npm run lint           # Type-check both frontend and backend
```

## Database (Prisma)

Run all Prisma commands inside `backend/`:

```bash
cd backend
npm run db:validate    # Validate schema
npm run db:generate    # Generate Prisma Client
npm run db:migrate     # Apply dev migrations (requires DATABASE_URL)
npm run db:deploy      # Apply production migrations (requires DATABASE_URL)
npm run db:seed        # Seed development data (non-production only)
```

## Production Build & Deployment

- **Frontend (`frontend/`)**:
  - Root directory: `frontend`
  - Build command: `npm run build`
  - Output directory: `dist`
  - Set `VITE_API_URL` to your deployed backend origin (e.g. `https://api.example.com`).
  - `frontend/vercel.json` is preconfigured for SPA routing (excluding `/api` and `/socket.io`).
- **Backend (`backend/`)**:
  - Root directory: `backend`
  - Build command: `npx prisma generate && npm run build`
  - Start command: `npm run start` (`node dist/index.js`)
  - Set `FRONTEND_URL` to your deployed frontend origin so CORS and Socket.IO allow it.
  - Note: Runtime JSON store files live under `backend/data/` (git-ignored). When `frontend/dist` is also present alongside `backend/`, the backend automatically serves the built SPA as a fallback.
