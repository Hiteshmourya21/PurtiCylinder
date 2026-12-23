# System page in the platform portal (branch `v2/system-page`)
- `/utility/system` (menu: System) shows the database size and totals across every agency.
- API: `GET /platform/system-stats`, platform admin only. Module `backend/src/modules/system-stats/`. Counts and sums plus agency names; no customer data.
- **Database size** = data + indexes before compression, which is how MongoDB Atlas measures its free 512 MB. Yellow and a warning from 70%, red from 90%. `DATABASE_SIZE_LIMIT_MB` changes the limit; 0 hides it.
- If the database user may not read sizes, only that card says so. The rest still shows.
- Days and months are Indian ones. Order value leaves cancelled orders out. Collected keeps them: that money was taken.
- Udhar adds only customers who owe, including those whose login is switched off. Archived agencies are not counted as agencies, but their old orders are.
- Counted when the page opens, nothing is stored: about 0.5 s with 27,000 orders. If it gets slow, save daily totals.
- **Not verified:** a real Atlas database.
