# PurtiCylinder Backend

NestJS + TypeScript + MongoDB (Mongoose) backend for the PurtiCylinder SaaS platform. See `backend.md` for the full architecture writeup and rationale.

## Setup

```bash
npm install
cp .env.example .env   # fill in MONGO_URL and generate JWT secrets
npm run start:dev
```

Swagger docs (non-production only): `http://localhost:5000/docs`

## Seed a demo agency

```bash
npm run seed
```

Development databases only. Creates the default Plan (if missing) and an agency with the admin `admin@demo-agency.test`; it prints the password, or uses `SEED_PASSWORD`.

## Set up a database (platform admin, demo agency)

```bash
npm run db:setup
```

For any database, the live one included. It asks for the URL and before every change.

## Copy a database to files

```bash
npm run db:export
```

Reads only. The whole database or one agency, one `.jsonl` file for each collection, in `backend/exports/`. Personal data stays encrypted.

## Tests

```bash
npm test          # unit tests
npm run test:e2e  # requires a reachable MONGO_URL
```
