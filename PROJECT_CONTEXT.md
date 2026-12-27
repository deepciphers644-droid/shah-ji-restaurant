# Project context (read this first)

Restaurant website and online ordering system (Sha G / Shah Ji, Lahore).

## Structure
- /frontend: React + Vite + TypeScript + Tailwind. Deployed on Vercel.
- /backend: Node + Express + Prisma + Socket.IO. Not deployed yet (planned: Render).
- Database: Neon PostgreSQL. This is the ONLY source of truth.

## Rules (do not break)
- Never modify .env files, DATABASE_URL, prisma/migrations, or the folder structure.
- Before adding any feature, search the code for an existing implementation. No duplicates.
- Admin panel and storefront must read and write the SAME database tables
  through the backend API (no hardcoded data, no localStorage, no JSON store).
- Do not expose internal error messages (database hosts, stack traces) to customers.
- Report every file you changed.

## Done
- Storefront: menu, product page, cart, checkout, order confirmation, track order.
- Live order status (Socket.IO) on Track Order and Thank You pages (useOrderStatus hook).
- Order creation with a 30s transaction timeout, because Neon can be slow.
- Admin panel pages exist; admin account provisioning via ADMIN_INITIAL_PASSWORD.

## Known issues
- Many admin sections do not affect the storefront (menu, deals, hero banners,
  customers, settings, delivery charges). Needs one data source (the database).
- Admin profile name is static, not taken from the logged-in user.
- Staff cannot be deleted (only active/inactive).
- Order placement can fail when Neon is unreachable.
- TODO: rider GPS tracking, map-based delivery zones, production backend deploy.

## Env variable names (values are never shared)
DATABASE_URL, ADMIN_INITIAL_PASSWORD, FRONTEND_URL, APP_URL, PORT, NODE_ENV