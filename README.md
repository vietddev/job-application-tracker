# Harbor

Harbor is a job application tracker for people applying to multiple roles. Keep a shortlist, track replies on a Kanban board, and compare different CVs against the same job posting.

**[Try Harbor](https://harbor-job-tracker-one.vercel.app/login)** · [Move applications in bulk](#move-applications-in-bulk) · [Check a CV](#check-a-cv) · [Run locally](#run-locally) · [Deploy](#deploy)

Choose **Use the demo account**, then **Log in** to explore the sample data. The demo is shared. Anyone using it can read, change or reset its contents. [Create your own account](https://harbor-job-tracker-one.vercel.app/signup) before adding personal notes or CVs.

## Track applications

Open **Applications → New application** and enter a company and role. You can also save a listing link, notes, an applied date, a job description, a CV and a salary range. Harbor accepts hourly, monthly and yearly pay, including values such as `12.59€/h`. Both ends of a range must use the same pay period.

The **Board** and **Table** show the same applications. Filter by company or role, stage, applied dates or overlapping salary range. On a phone, tap **Filters** to expand the controls. The URL keeps your filters and view when you sign in again. Harbor starts in dark mode and remembers your theme choice on this browser.

| Action | How to do it |
| --- | --- |
| Save a role for later | Leave it in **Wishlist**. Moving an undated card out of Wishlist fills in today's date in Helsinki. You can edit or clear the date. |
| Change a stage | Drag a card to **Applied**, **Interviewing**, **Offer** or **Rejected**. On a touchscreen, press and hold before dragging. |
| Move across a long board | Drag toward a side edge to reveal more columns. Dropping a card keeps your vertical reading position, even when the card sorts far down its new column. |
| Use the keyboard | Focus a card and press **Enter** to edit. Press **Space** to pick it up, **←** or **→** to move, then **Space** or **Enter** to drop. **Esc** cancels and returns to the original column. |
| Compare roles | In **Table**, select a sortable column header. Salaries sort by their yearly equivalent. |

### Move applications in bulk

To close out older applications, open **Bulk move** from the board or table. Harbor changes stages only when you confirm a move.

1. Apply any filters first. The preview includes only applications in the current view.
2. Check **From stage** and **Move to**. The default is **Applied → Rejected**. A stage filter preselects the source. When filtering by Rejected, the destination defaults to Applied. Choose **All stages** to include other stages in the current view.
3. Set **Older than (days)** or choose **Applied before**. The two fields update together. Harbor uses the date you applied, regardless of when you last edited the record.
4. Review the selected count, uncheck any exceptions and click the button showing the count and destination, such as **Move 12 to Rejected**.

**How the 30-day cutoff works**

If today is December 16 in Helsinki, 30 days ago was November 16. Applications dated November 15 or earlier qualify. November 16 itself, undated roles and applications already in the destination stage stay put.

**Undo** is available for 12 seconds and restores each application to its previous stage. A move can include up to 10,000 applications. If a selected record has changed since the preview, Harbor cancels the entire batch and refreshes the list. The same check protects later edits when you undo a move.

> **Dashboard impact**
>
> Harbor counts every **Rejected** role as a response. Moving an unanswered application there increases the reported response rate, even if the employer never replied.

### Read the dashboard

The dashboard shows stage totals, recent applications and a six-month chart. The chart includes dated submissions. Both rates use current stages and exclude Wishlist from the denominator.

| Metric | Calculation |
| --- | --- |
| Submitted | All roles outside Wishlist |
| In progress | Applied + Interviewing |
| Response rate | (Interviewing + Offer + Rejected) ÷ Submitted |
| Offer rate | Offer ÷ Submitted |

### Import and export CSV

Use **Import CSV** for up to 500 rows at a time. Review the suggested column mapping, confirm **Company** and **Role**, and resolve any flagged rows. Missing dates stay blank.

Harbor checks for duplicates by company and role, ignoring case and surrounding spaces. It skips existing matches and exact repeats by default. Within one file, different links or notes let you keep separate applications for the same role, such as two locations of one chain.

**Export CSV** downloads the current view. With filters active, **Export all** downloads the full list. Exports include salary periods and estimated fit, and Harbor guards against spreadsheet formulas.

## Check a CV

Upload a PDF or DOCX up to 4 MB. Review the suggested type before saving, or choose **Tech** or **Regular** yourself. Harbor stores the extracted text and analysis, including layout flags, and discards the original file. If a scan has no readable text, upload a copy with selectable text.

To compare a CV with a posting, paste the job description on an application or on the CV page. Checks made on the CV page are saved separately, so you can test a posting before adding an application.

| CV type | Standalone CV check | Estimated fit for a posting |
| --- | --- | --- |
| Tech | Readability 30%, bullet quality 30%, section completeness 20%, length and clarity 20% | Keyword coverage 50%, experience relevance 30%, CV quality 20% |
| Regular | Skipped | Keyword coverage 100% |

Open **How Harbor matched this CV** to see which lines support each skill and which qualifications need review. Harbor highlights up to three missing skills, with required ones first. Add a missing skill only if you can support it.

- Harbor uses built-in rules and a skills dictionary, including common Finnish word forms. CV checks run without external AI calls.
- Required skills carry three times the weight of optional skills. Standard requirements carry twice the weight. Explicit exclusions and terms flagged for manual review carry no weight.
- Harbor looks for supporting statements and filters common denials, future plans, contact details and statements about other teams. Repeated two- and three-word skill phrases can also match.
- Projects and volunteering can demonstrate skills. A bare skills list in a work section can receive 75% credit. Unclear or unmet duration, recency or language requirements can receive 50%.
- If the posting lacks usable requirements or the CV cannot be read reliably, Harbor explains why it cannot give a score. A zero means Harbor could run the check but awarded no points. Estimates do not predict hiring decisions.

You can reopen, rerun or delete saved checks. Switching between **Auto**, **Tech** and **Regular** updates dependent scores. Deleting a CV clears its linked application scores. Older checks remain readable. New results use match version 3 and CV analysis version 2. Rerun them for current evidence, or re-upload an older CV to recover layout details missing from its stored text.

## Run locally

Harbor uses Next.js 16 App Router, React, TypeScript, Tailwind CSS, shadcn/ui, PostgreSQL and Prisma. The tested setup uses Node.js 24 and PostgreSQL 17.

1. Clone the repository and install the locked dependencies.

   ```bash
   git clone https://github.com/vietddev/job-application-tracker.git
   cd job-application-tracker
   npm ci
   ```

2. Create a local database. To use the defaults in [`.env.example`](.env.example), run these statements as a PostgreSQL administrator on your development machine.

   ```sql
   CREATE ROLE jobtracker LOGIN PASSWORD 'jobtracker';
   CREATE DATABASE jobtracker OWNER jobtracker;
   ```

3. Copy `.env.example` to `.env`. Set `DATABASE_URL` to your own connection string if you used different credentials. Apply the checked-in migrations and start the app.

   ```bash
   cp .env.example .env
   npx prisma migrate deploy
   npm run dev
   ```

   On PowerShell, use `Copy-Item .env.example .env` for the copy step. Open [localhost:3000](http://localhost:3000) and create an account.

### Optional sample data

Run `npm run db:seed` against your local database to create or reset both sample accounts. This replaces their applications and CVs. Both use the password `harbor-demo`.

| Email | Sample data |
| --- | --- |
| `demo@harbor.dev` | Maya Chen's applications across all five stages, a sample CV and saved matches |
| `sam@harbor.dev` | Sam Okonkwo's separate application list for testing account isolation |

The in-app **Reset demo data** button resets only Maya's shared account.

### Development and checks

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm test` | Run unit tests for dates, bulk moves, CSV, salaries, CV parsing, matching and redirects |
| `npm run typecheck` | Generate route types and check TypeScript |
| `npm run lint` | Run ESLint |
| `npm run verify` | Check account isolation against a local test database |
| `npm run build` | Generate the Prisma client and build Next.js |
| `npm start` | Serve the production build |
| `npm run db:migrate` | Create development migrations with Prisma's shadow database |

To create migrations, give the development role permission to create a shadow database or configure one separately. Applying existing migrations with `prisma migrate deploy` does not require a shadow database.

With the local server running, use a second terminal for the [HTTP integration checks](scripts/verify-http.mjs). These create test accounts and verify login, account isolation, bulk moves, rollback, undo and CV scoring. Use a disposable local database.

```bash
APP_URL=http://127.0.0.1:3000 node scripts/verify-http.mjs
```

In PowerShell, set `$env:APP_URL = "http://127.0.0.1:3000"` and run `node scripts/verify-http.mjs`.

### Accounts and sessions

Harbor scopes application and CV access to the signed-in user. It hashes passwords with bcrypt at cost 12 and stores only SHA-256 hashes of session tokens. Sessions last 14 days. The browser cookie uses `HttpOnly` and `SameSite=Lax`, plus `Secure` in production.

PostgreSQL tracks failed logins over 15 minutes. The limits are five per email and IP pair and 20 per IP. The shared demo uses the IP limit only. Run behind a trusted proxy that supplies the client IP. Login redirects stay on the same site. [Next.js response headers](next.config.ts) restrict framing, content sources and browser permissions.

## Deploy

Use HTTPS and set `DATABASE_URL` in the host's environment. Keep database credentials out of Git. For a standard release, apply migrations with `npx prisma migrate deploy`, run `npm run build`, then serve the production build. Leave the sample seed out of production unless you intend to maintain public demo accounts.

The hosted Vercel project uses `DATABASE_URL` for the app and `DATABASE_URL_UNPOOLED` for a direct migration connection. It runs migrations before building the app.

```bash
DATABASE_URL="$DATABASE_URL_UNPOOLED" npx prisma migrate deploy && npm run build
```

[The Vercel configuration](vercel.json) selects Frankfurt (`fra1`). The hosted project deploys separately from GitHub. Pushing to `main` alone does not publish an application build.

### Upgrading from the legacy résumé builder

Fresh databases can apply all migrations together. If a running version still reads `Application.resumeId`, roll out the upgrade in two stages.

1. Release through [the CV analysis migration](prisma/migrations/20261214150000_cv_analysis/migration.sql) and switch traffic to the new application.
2. Once older servers have stopped reading the legacy column, apply [the archive migration](prisma/migrations/20261214151000_archive_resume/migration.sql).

The second migration locks the application and résumé tables. It removes the empty legacy table or preserves populated records and application links in the `harbor_archive` schema. The migration role needs schema creation rights when legacy records exist. Account deletion still cascades to archived records.
