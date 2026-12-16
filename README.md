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

   `DATABASE_URL` is the only required variable. (`npm install` works before `.env` exists, because `prisma generate` doesn't connect; migrations and the seed do need it.) Example:

   ```
   DATABASE_URL="postgresql://jobtracker:jobtracker@127.0.0.1:5432/jobtracker"
   ```

   CV checks and job matching use a built-in keyword list. They do not call a model.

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

The demo login is printed on the login page, so treat the demo account as public. While you're signed in as demo@harbor.dev, a banner says so and offers **Reset demo data**, which puts that account's applications and CVs back to the sample set. It never touches another account.

## What you can do

- Sign up and log in. Passwords are hashed with bcrypt (cost 12). Sessions last 14 days, use an `HttpOnly` `SameSite=Lax` cookie, and are marked `Secure` in production.
- Create, edit, and delete applications. Fields: company, role, job link, date applied, salary range (yearly, monthly, or hourly; `12.59€/h` works), notes, and stage. The date is optional: Wishlist items start without one, and only items past Wishlist count as applications on the dashboard.
- Switch between a Kanban board and a table. Drag a card to another column to change its stage, or use the keyboard: focus a card, press Space to pick it up, the left and right arrows to move it, and Space to drop it (Enter opens it). Sort the table by clicking a column header.
- Filter both views by stage, company or role text, date applied, and an optional overlapping salary range. On a phone the filters fold behind a Filters button.
- Use **Bulk move** on the board or table to review applications by age or applied date. The default moves Applied roles older than 30 Helsinki calendar days to Rejected. You can change both stages and the cutoff, and clear individual checkboxes. Only dated applications in the current view strictly before the cutoff qualify. Each move requires a click and has a 12-second Undo option. If a reviewed record changes, the entire batch is cancelled.
- Import a CSV from any spreadsheet. Harbor guesses the columns, lets you correct the mapping, and previews every row — including unreadable values and duplicates — before saving. Rows with no date stay undated (the preview counts them) instead of getting today's date. Two rows with the same company and role but a different link or notes (say, two locations of one chain) both import by default; exact repeats and roles already in your tracker are skipped by default.
- Export the current view, or everything, as CSV. The export opens in Excel and imports back into Harbor.
- Upload a PDF or DOCX up to 4 MB. Harbor stores extracted text and layout flags and discards the original file. The library previews a type guess before saving. Scans without readable text show a warning. Switch between Auto, Tech and Regular on a saved CV, or rename or delete it.
- Read what Harbor extracted, including contact, summary, experience, education, projects, and skills. A section that wasn't found is called out. Harbor also flags a scanned page, a likely multi-column layout, text in tables or odd characters, and missing standard headings.
- Tech CVs get an estimated CV check from 0 to 100 as soon as they upload. It weighs ATS readability (30%), bullet quality (30%), section completeness (20%), and length and clarity (20%). The most important fixes come first and point at specific lines. Regular CVs skip this check, because those jobs are usually hired without an ATS.
- Paste a job description on an application, pick a CV version, and check the estimated fit. Tech uses keyword coverage (50%), experience relevance (30%) and CV quality (20%). Regular uses 100% keyword coverage. Harbor recognizes common Finnish inflections and compounds. It saves the breakdown and highlights up to three missing skills, with required ones first.
- On a CV, paste any job description to get that same fit score without creating an application. The optional title helps estimate experience relevance for Tech CVs. The company labels the saved check. You can reopen, re-run or delete the check later. Deleting a CV also clears the scores it produced on applications.
- Switch between a near-black dark theme (the default) and the light theme. The choice is remembered on this browser.
- Read dashboard stats: totals, counts per stage, applications over the last six months, response rate, and offer rate. The greeting follows Helsinki time.

Response rate is `(Interviewing + Offer + Rejected) / everything except Wishlist`. Offer rate is `Offer / everything except Wishlist`. Both use the current stage, not a history of moves. Wishlist items are not treated as submitted.

## How Harbor checks a posting

Harbor looks for known skills and repeated two- or three-word phrases built from its vocabulary. Required, standard and optional terms carry weights of 3, 2 and 1 respectively. Explicit exclusions and benefits are omitted. Unknown terms flagged for review carry no weight. If Harbor cannot identify a requirement or read the CV reliably, it saves a review without a numeric score.

The check uses the best supporting clause for each skill. It filters common denials, future plans, copied requirement lines, contact details and statements about other teams. An explicit skill gets full credit, a bare list in a work section gets 75%, and uncertain or unmet duration, recency or language requirements get 50%. Projects and volunteer work can demonstrate a skill without establishing years of employment. Open **How Harbor matched this CV** to see priorities and source lines. The rules can miss unusual phrasing, layouts and languages. Scores do not predict hiring decisions.

New results use match version 3. Older results stay readable until a re-run or CV type change. CV analysis version 2 retains layout flags when changing the type. Some older uploads have no layout flags. Re-upload those files to recover information missing from the stored text.

## Authorization

The UI hides other people's data, and the server enforces the same rule. Every query is scoped with the session's `userId`. Updates and deletes use `updateMany` / `deleteMany` with both the application id and `userId`, so a guessed id returns 404 and does not change the row. Session lookup hashes the cookie before comparing it to the database.

Other protections:

- After login, Harbor only redirects to a same-site path (`/login?next=…` can't send you to another site).
- PostgreSQL tracks failed logins for 15 minutes. The limits are 5 per email and IP pair and 20 per IP in total. The public demo uses the IP limit only. Run behind a trusted proxy that supplies the client IP.
- Every response sends a Content-Security-Policy (including `frame-ancestors 'none'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, a Referrer-Policy, and a Permissions-Policy.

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
| `npm run typecheck` | Route types and TypeScript (works on a fresh clone) |
| `npm test` | Unit tests (CSV, salary, matching, Finnish word forms, redirects) |
| `npm run lint` | ESLint |
| `npm run db:migrate` | Create and apply a dev migration |
| `npm run db:seed` | Reset and load the demo accounts |
| `npm run verify` | Data-layer isolation checks |

## Deployment

The CV migration allows checks without a numeric score and adds layout, analysis version and automatic type fields. When upgrading an earlier live installation, deploy through `20261214150000_cv_analysis` first. Switch traffic to the new server before applying `20261214151000_archive_resume` because older versions still query the legacy column. Fresh installations can apply both together.

The second migration retires the unused résumé builder. On a database with existing builder rows, it preserves them and the application links in the separate `harbor_archive` schema. The migration role needs schema creation rights in that case. Existing account deletion cascades still apply.

Harbor is a standard Next.js app plus Postgres.

1. Provision Postgres (Neon, Supabase, RDS, or similar) and set `DATABASE_URL` in the host's environment. Use the pooled connection string if the host is serverless, and keep `sslmode=require` when the provider requires it.
2. Apply migrations in the release step, not with `migrate dev`:

   ```bash
   npx prisma migrate deploy
   ```

3. Build with `npm run build`. That runs `prisma generate` first. On Vercel, set the build command to `npm run build` and the install command can stay `npm install` (`postinstall` also generates the client).
4. Do not run the seed against production unless you want the public demo accounts and their known password there.
5. The session cookie is `Secure` when `NODE_ENV=production`, so the site must be served over HTTPS.

Session tokens are random and stored only as hashes. CV upload stays at 4 MB so it fits under the platform request-body limit in `fra1`.
