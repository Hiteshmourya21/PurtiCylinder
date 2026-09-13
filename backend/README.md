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

Creates the default Plan (if missing) and a demo agency + admin (`admin@demo-agency.test` / `ChangeMe123!`) so the API can be exercised end to end before the frontend exists.

## Tests

```bash
npm test          # unit tests
npm run test:e2e  # requires a reachable MONGO_URL
```
