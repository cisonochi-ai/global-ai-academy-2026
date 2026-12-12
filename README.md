# GLOBAL AI ACADEMY

An international AI-powered digital academy (React + Vite client, Node/Express API, SQLite query engine)
covering cybersecurity, artificial intelligence, software development, networking, data, design and
digital business — with a personal AI robot teacher on every course.

## Run locally

```bash
npm install
npm run build      # client → dist/
node server/index.js   # serves the API and the built client on PORT (default 3000)
```

Seeded accounts are created on first boot (`ADMIN_EMAIL` / `ADMIN_PASSWORD` override the defaults).

## Permanent data storage

The academy keeps SQLite (sql.js) as its query engine, so every feature works the same, and adds
durability through Supabase. Two layers, both automatic:

1. **Relational mirror** — every row change is captured by SQLite triggers and drained into
   `academy_<table>` tables in Supabase Postgres (needs `SUPABASE_DB_URL`).
2. **Whole-database snapshots** — the live database is written to a private Storage object on a
   short debounce, with timestamped backups kept under `backups/` (needs `SUPABASE_URL` +
   `SUPABASE_SERVICE_ROLE_KEY`).

On a cold start the newest snapshot (or the mirror, when configured) is restored before the seed
step runs, so students close the app, come back, and continue exactly where they stopped.

### Where to get the values

1. Create a free project at <https://supabase.com> (Free plan is enough — no paid tier required).
2. In the project: **Project Settings → API**.
   - **Project URL** → this is `SUPABASE_URL` (looks like `https://abcdefghijkl.supabase.co`).
   - **Project API keys → `service_role`** (reveal it) → this is `SUPABASE_SERVICE_ROLE_KEY`.
     It bypasses row-level security by design, so it is read only on the server and never sent to a browser.
   - Optional: the `anon` key is only needed if you later move uploads into the browser.
3. In the project: **Project Settings → Database → Connection string → Session pooler** →
   this is `SUPABASE_DB_URL` (optional, enables the relational mirror).
4. Enter them in AppJet under **Settings → Environment variables**, then redeploy. Nothing else
   needs to change — the app detects the credentials on boot.

Without credentials the app runs in **local only** mode: everything works on the server, uploads go to
`DATA_DIR/uploads`, and the Files page says so honestly instead of pretending to be permanent.

### Environment variables

| Name | Required | Purpose |
| --- | --- | --- |
| `SUPABASE_URL` | yes, for permanence | Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | yes, for permanence | Server-side key for Storage + REST |
| `SUPABASE_DB_URL` | optional | Enables the relational mirror (Postgres) |
| `SUPABASE_ANON_KEY` | optional | Browser-side signed uploads |
| `SUPABASE_FILES_BUCKET` | optional | Default `academy-files` (private) |
| `SUPABASE_DB_BUCKET` | optional | Default `academy-db` (private) |
| `MAX_UPLOAD_MB` | optional | Default 25 |
| `STORAGE_FLUSH_MS` | optional | Debounce before a save (default 1200) |
| `STORAGE_SNAPSHOT_MS` | optional | Minimum gap between snapshots (default 30000) |
| `STORAGE_BACKUP_MS` | optional | Backup interval (default 6 h) |
| `SUPABASE_BACKUP_RETENTION` | optional | Backups kept (default 14) |
| `DATA_DIR` | optional | Local database/uploads directory (default `./data`) |

### What is stored permanently

Accounts and student/teacher profiles, departments, courses and lessons, enrolments, lesson progress,
exam attempts and grades, certificates, assignments and submitted documents, uploaded materials and
resources (PDFs, images, video), AI teacher conversations, robot sessions, community events and
administrative settings.

### Access control

All storage endpoints require a session. Students only ever see their own submissions and documents;
course materials are visible to enrolled students and staff; only administrators can create backups,
and only staff can grade. File downloads are issued as short-lived signed URLs, so objects in the
bucket are never public.

### Backups

A snapshot is written automatically after changes (debounced), on shutdown, and every
`STORAGE_BACKUP_MS` a timestamped copy is kept under `backups/` in the database bucket with retention.
Administrators can press **Save now** or **Create backup** on the **Files & assignments** page, which
also shows storage mode, last save time, pending writes, mirror status and the number of backups.

### Verify

```bash
node scripts/check-storage.mjs     # 28 assertions: status, upload, signed access, privacy, restart
node scripts/check-robot.mjs       # AI robot teacher
node scripts/check-install.mjs <url>  # PWA installability
```
