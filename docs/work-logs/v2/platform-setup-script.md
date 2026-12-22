# Database setup script (branch `v2/platform-setup-script`, asked for by the owner)
- **Run:** `npm run db:setup` in `backend/`. Works on any database, production included, and asks before each step.
- **Steps:** platform admin (add, or new password), turn off the logins whose passwords were in the public repo, demo agency.
- **Files:** `scripts/db-setup.ts`, `scripts/db-setup/{prompt,checks}.ts`; `demo-seed.ts` now exports `buildDemo`.
- **Keys:** taken from `.env` or `.env.migrate` only when that file names the same database; otherwise asked for. They must decrypt every existing user before anything else happens.
- **`npm run seed`:** no platform admin any more, no password in the code (`SEED_PASSWORD` or made up), and only on dev-type databases.
- **`npm run demo:seed`** still refuses production. Only the guided script can put the demo there.
- **Verified:** on local databases named `purticylinder` and `ck_dev`; sign-in through the API; nothing secret shown in a terminal.
- **Not verified:** Atlas; a Windows terminal.
