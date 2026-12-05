# Harbor

Harbor is a multi-user job application tracker. Each person signs up with an email and password, then tracks roles through Wishlist, Applied, Interviewing, Offer, and Rejected. A board and a table show the same applications, and a dashboard summarizes the search.

## Stack

- Next.js (App Router) and TypeScript
- PostgreSQL with Prisma
- Tailwind CSS and shadcn/ui
- Password hashing with bcrypt
- Database-backed sessions (the cookie stores a random token; the database stores its SHA-256 hash)

## Local setup

You need Node.js 20+ and PostgreSQL 14+.

1. Create a database and a user that can connect to it. For local development the user also needs permission to create a database, because Prisma Migrate uses a shadow database:

   ```sql
   CREATE ROLE jobtracker LOGIN PASSWORD 'jobtracker' CREATEDB;
   CREATE DATABASE jobtracker OWNER jobtracker;
   ```

2. Copy the environment file and point it at that database:

   ```bash
   cp .env.example .env
   ```

   `DATABASE_URL` is the only required variable. AI rewrites are optional. Example:

   ```
   DATABASE_URL="postgresql://jobtracker:jobtracker@127.0.0.1:5432/jobtracker"
   ```

   For bullet rewrites and AI keyword extraction locally, set `AI_GATEWAY_API_KEY`. `AI_MODEL` defaults to `openai/gpt-4o-mini`. `AI_DAILY_LIMIT` defaults to 30 calls per user per UTC day. Without a key, match still runs with a built-in keyword list and rewrites show “AI unavailable”.

3. Install dependencies, apply migrations, and load demo data:

   ```bash
   npm install
   npx prisma migrate dev
   npm run db:seed
   ```

4. Start the app:

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000).

### Demo accounts

Seeding resets these two accounts and their applications. Both use the password `harbor-demo`.

| Email | Name | What you'll see |
| --- | --- | --- |
| demo@harbor.dev | Maya Chen | A full search across every stage |
| sam@harbor.dev | Sam Okonkwo | A smaller, separate set of applications |

Log in as one, then the other, to confirm the lists never mix.

## What you can do

- Sign up and log in. Passwords are hashed with bcrypt (cost 12). Sessions last 14 days, use an `HttpOnly` `SameSite=Lax` cookie, and are marked `Secure` in production.
- Create, edit, and delete applications. Fields: company, role, job link, date applied, salary range, notes, and stage.
- Switch between a Kanban board and a table. Drag a card to another column to change its stage. Sort the table by clicking a column header.
- Filter both views by stage, company or role text, date applied, and an optional overlapping salary range.
- Import a CSV from any spreadsheet. Harbor guesses the columns, lets you correct the mapping, and previews every row — including unreadable values and duplicates — before saving.
- Keep resumes with contact details, a summary, experience, education, projects, and skills. The editor previews the resume as you type and saves on its own. Export is a single-column PDF with selectable text and standard headings.
- Paste a job description on an application, pick one of your resumes, and check an estimated fit from 0 to 100. The score breaks down keyword match (40%), experience relevance (20%), bullet quality (15%), section completeness (15%), and formatting (10%). It is an estimate, not an official ATS score. Matched and missing keywords and a short fix list are saved on the application. The latest score shows on the board and in the table.
- Ask for 2–3 rewrites of a bullet. Each one starts with an action verb. Where a number would help, the rewrite uses a placeholder such as `[X%]` instead of inventing a figure. Opened from an application, a rewrite may use that job's missing keywords only where they fit.
- Switch between a near-black dark theme (the default) and the light theme. The choice is remembered on this browser.
- Read dashboard stats: totals, counts per stage, applications over the last six months, response rate, and offer rate.

Response rate is `(Interviewing + Offer + Rejected) / everything except Wishlist`. Offer rate is `Offer / everything except Wishlist`. Both use the current stage, not a history of moves. Wishlist items are not treated as submitted.

## Authorization

The UI hides other people's data, and the server enforces the same rule. Every query is scoped with the session's `userId`. Updates and deletes use `updateMany` / `deleteMany` with both the application id and `userId`, so a guessed id returns 404 and does not change the row. Session lookup hashes the cookie before comparing it to the database.

Check that locally:

```bash
npm run verify
```

With the dev server running, you can also hit the HTTP API:

```bash
APP_URL=http://127.0.0.1:3000 node scripts/verify-http.mjs
```

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Generate the Prisma client and build |
| `npm start` | Run the production build |
| `npm run typecheck` | TypeScript |
| `npm run lint` | ESLint |
| `npm run db:migrate` | Create and apply a dev migration |
| `npm run db:seed` | Reset and load the demo accounts |
| `npm run verify` | Data-layer isolation checks |

## Deployment

Harbor is a standard Next.js app plus Postgres.

1. Provision Postgres (Neon, Supabase, RDS, or similar) and set `DATABASE_URL` in the host's environment. Use the pooled connection string if the host is serverless, and keep `sslmode=require` when the provider requires it.
2. Apply migrations in the release step, not with `migrate dev`:

   ```bash
   npx prisma migrate deploy
   ```

3. Build with `npm run build`. That runs `prisma generate` first. On Vercel, set the build command to `npm run build` and the install command can stay `npm install` (`postinstall` also generates the client).
4. Do not run the seed against production unless you want the public demo accounts and their known password there.
5. The session cookie is `Secure` when `NODE_ENV=production`, so the site must be served over HTTPS.

On Vercel, the AI Gateway authenticates with OIDC, so `AI_GATEWAY_API_KEY` is not required there. Set `AI_MODEL` or `AI_DAILY_LIMIT` only if you want to override the defaults. Session tokens are random and stored only as hashes.
