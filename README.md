# Mobile Library Management

A small web app for running a children's mobile library: registering members,
borrowing and returning books, and admin tools for managing the book
catalogue and team. Built for occasional use by 1-3 volunteers at a time —
there is no expectation of meaningful concurrent traffic.

## Stack

- React + TypeScript + Tailwind CSS (Vite), deployed as a static site
- Supabase (Postgres + Auth) for data, with a couple of database functions
  (RPCs) for the borrow/return transactions
- Real staff logins (email + password) via Supabase Auth — see **Security
  model** below

## Security model (read this before deploying)

This system is designed for in-person use by a small, trusted team, not for
public/internet-scale traffic — but it holds children's names, ages,
schools, and guardians' contact details, so access to that data is locked
behind real authentication:

- **Staff (volunteers/admins) have real passwords**, via Supabase Auth
  (`email` + `password`, handled entirely by Supabase — this app never
  stores or hashes a password itself). See `src/lib/auth.ts`.
- **Members (children) never authenticate.** They don't have accounts,
  passwords, or logins of any kind — a signed-in volunteer looks them up by
  username on their behalf. This is unchanged and intentional.
- **Row Level Security (RLS) is enabled on every table**, with a single
  policy: only a signed-in (`authenticated`) session can read or write
  anything. The public `anon` key — visible to anyone who opens dev tools on
  the live site — grants **zero** access to any table on its own. See
  `supabase/migrations/0006_rls_lockdown.sql`.
- **Practical implication:** even someone who finds your Supabase URL and
  anon key (e.g. an automated scanner that scrapes public GitHub repos for
  exposed API keys — this repo is public) cannot read or write any data
  without a valid staff login. This is a meaningful improvement over "no
  RLS," though it doesn't defend against someone who reads this repo's
  source, creates their own Supabase Auth session some other way, and is
  specifically targeting this project — that level of protection would
  require moving all data access behind server-side edge functions instead
  of direct client queries, which this app does not do.

## How it's organised (for volunteers)

The site is built for phones first. Volunteers and administrators sign in;
children never do. Once signed in there are three tabs (a bottom bar on
phones, the top bar on larger screens):

- **Members**: search for the child who's visiting and tap them. Their page
  has everything: the books they have (tap one to see it, edit its note or
  return it), borrowing a new book, their history and their details. New
  members are signed up from **+ New member** in the header.
- **Books**: every book, with search and filters (available, out, overdue,
  lost/damaged). Tap a book to see who has it, its history and notes, and
  (administrators) edit it or mark it lost/damaged.
- **More**: your account, sign out and, for administrators, inviting
  volunteers, settings and the activity log.

### Speed and data use

- Lists and pages are kept in memory while the site is open, so switching
  tabs doesn't re-download them (`src/lib/cache.ts`); each query asks only
  for the fields its screen shows (`src/lib/queries.ts`). Anything older than
  a minute refreshes quietly, and everything reloads after a change.
- The built site registers a service worker (`public/sw.js`) that keeps the
  app's code, styles, font and icons on the phone, so repeat visits load
  almost nothing and the site opens without signal. Library data is never
  stored by it. It can be added to a phone's home screen
  (`public/manifest.webmanifest`).
- `public/_headers` tells Cloudflare that the hashed files in `/assets/` can
  be cached for a year.
- The Atkinson Hyperlegible font is bundled (`@fontsource`), not loaded from
  Google Fonts.

## Project structure

```
src/
  components/        Screens: sign-in, Members, a member's page (lend,
                     return, history), Books, a book's page, More, sign-up
  components/admin/  Administrator tools: invite, settings, activity log,
                     book form, loan note editor
  lib/               Supabase client, auth (Supabase Auth), shared cache and
                     queries, username generator, email sending
  types/             Shared TypeScript types
  router.ts          Lightweight in-app view-state router. Screens are kept in
                     browser history (so the phone's back button works) but
                     the URL never changes, so there's no SPA-fallback
                     routing to configure on the static host
public/              Service worker, web app manifest, icons, Cloudflare
                     cache headers
supabase/
  migrations/        SQL schema, seed admin, borrow/return RPC functions, RLS
  functions/         send-email (browser-triggered emails), check-overdue
                     (daily due-soon/overdue email sweep), create-staff-account
                     (registers a new admin/volunteer without disturbing the
                     registering admin's own session), _shared/resend.ts
                     (shared Resend API wrapper used by send-email/check-overdue)
.github/workflows/
  check-overdue.yml   Daily cron that invokes the check-overdue edge function
                     (the frontend itself deploys via Cloudflare Pages, not
                     GitHub Actions — see "Deploying to Cloudflare Pages" below)
```

## One-time setup

### 1. Create a Supabase project

Create a free project at [supabase.com](https://supabase.com). From
**Project Settings → API** you'll need:

- Project URL
- `anon` public key
- `service_role` key (used only by the edge function, never in the browser)

### 2. Run the migrations

In the Supabase dashboard's **SQL Editor**, run the files in
`supabase/migrations/` **in order**:

1. `0001_init.sql` — creates all tables
2. `0002_seed_admin.sql` — seeds a placeholder first administrator row,
   which you'll link to a real login in step 3 below
3. `0003_borrow_return_rpc.sql` — creates the `borrow_book` / `return_book`
   database functions
4. `0004_due_soon_reminder.sql` — adds the flag used by the day-before-due
   reminder email
5. `0005_restore_book_audit_action.sql` — allows logging when a lost/damaged
   book is restored back to available
6. `0006_rls_lockdown.sql` — enables Row Level Security on every table and
   adds the `admins.auth_user_id` column linking a staff row to a real
   Supabase Auth login (see step 3 below)
7. `0007_drop_admin_username.sql` — drops the unused `admins.username`
   column (staff sign in with email + password now, not a username)
8. `0008_widen_age_range.sql` — widens the allowed ages for members and books
   from 4–11 to 2–18
9. `0009_optional_trusted_adult_email.sql` — makes the trusted adult's email
   optional
10. `0010_borrow_settings_and_age_override.sql` — adds the `library_settings`
    table (max books a member can borrow at once, default 3, changed by
    administrators under **More → Settings**) and lets staff override an
    age-range mismatch when lending (logged in the activity log)
11. `0011_loan_notes.sql` — adds a `notes` field to each loan (borrow
    record), editable when lending, returning, on a book's page and in a
    member's borrowing history

(If you have the Supabase CLI installed and linked to your project, you can
instead run `supabase db push`.)

### 3. Set up your own staff login (Supabase Auth)

1. **Authentication → Providers**: confirm "Email" is enabled (it is by
   default).
2. **Authentication → Settings**: turn **off** "Confirm email". Otherwise
   every new admin/volunteer must click an email confirmation link before
   their first login — extra friction this app doesn't need, and it'd
   depend on your Resend setup (step 4) working.
3. **Authentication → Users → Add user**: create your own account with a
   real email and password. Copy the generated **User UID**.
4. Back in the **SQL Editor**, link that new login to the seed admin row
   (safe to run as-is on a fresh project — at this point there's exactly
   one admin row with no login linked yet):
   ```sql
   update admins
   set auth_user_id = 'paste-your-user-uid-here'
   where auth_user_id is null;
   ```
5. Deploy the `create-staff-account` edge function (used whenever an admin
   registers a new volunteer/admin from within the app):
   ```bash
   supabase link --project-ref <your-project-ref>
   supabase functions deploy create-staff-account
   ```

From now on, log in at `/` → **Admin** with that email + password. Every
new admin/volunteer created afterward (via **More → Invite a volunteer or admin**)
is sent an invite email and chooses their own password from the link in it —
nobody else ever types or sees their password, and this app's own code never
handles one; Supabase Auth does that.

### 4. Set up Resend and deploy the remaining edge functions

Emails are sent via [Resend](https://resend.com)'s free tier (100/day,
3,000/month), which requires verifying a domain you own:

1. Sign up at resend.com, then **Domains → Add Domain**, and add the DNS
   records it gives you (at your domain registrar). Verification can take a
   few minutes to a few hours.
2. Once verified, set two secrets on your Supabase project (from your
   terminal, with the Supabase CLI installed and linked — see below):
   ```bash
   supabase secrets set RESEND_API_KEY=re_your_api_key
   supabase secrets set RESEND_FROM_EMAIL="Mobile Library <library@yourdomain.com>"
   ```
   The address in `RESEND_FROM_EMAIL` must be `@` your verified domain.
3. Deploy both edge functions:
   ```bash
   supabase link --project-ref <your-project-ref>
   supabase functions deploy send-email
   supabase functions deploy check-overdue
   ```

Also deploy `create-staff-account` again if you change it, and (optionally)
set `SITE_URL` to your live address so invite links point there:

```bash
supabase secrets set SITE_URL=https://library.itaand.co
supabase functions deploy create-staff-account
```

#### Send Supabase's own emails (password reset, staff invites) via Resend

By default Supabase sends its auth emails itself, from a generic sender and
with a low hourly limit. To send them through Resend instead, in the Supabase
dashboard go to **Authentication → Emails → SMTP Settings**, enable custom
SMTP and enter:

- Host `smtp.resend.com`, port `465`
- Username `resend`, password = your Resend API key
- Sender email `library@yourdomain.com`, sender name `Mobile Library`

Then, under **Authentication → Emails → Templates**, point the **Invite user**
and **Reset password** links at the site so email scanners can't use them up:

```
{{ .SiteURL }}/?token_hash={{ .TokenHash }}&type=invite
{{ .SiteURL }}/?token_hash={{ .TokenHash }}&type=recovery
```

(use the first in the Invite template and the second in the Reset password
template). The site only redeems the link when the person clicks **Continue**.
Also set **Authentication → Providers → Email → email OTP expiration** to
86400 (24 hours) so invitees have time to open their invite.

`send-email` needs no other secrets. `check-overdue` also needs
`SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY`, which Supabase provides to
edge functions automatically.

If you skip this step, emails will fail silently (logged to the function's
console via Supabase's dashboard **Logs** page) but nothing else in the app
breaks — borrowing, returning, and registration all still work.

### 5. Configure environment variables

```bash
cp .env.example .env
```

Fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.

### 6. Run locally

```bash
npm install
npm run dev
```

## Deploying to Cloudflare Pages

1. In the [Cloudflare dashboard](https://dash.cloudflare.com), go to **Workers & Pages → Create → Pages → Connect to Git**, and select this repo.
2. Build settings (Cloudflare usually detects these automatically for a
   Vite project — confirm they match):
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
3. In the Pages project's **Settings → Environment variables**, add (for
   both Production and Preview):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`

   These are separate from any GitHub repository secrets — Cloudflare
   builds the app itself and needs its own copy.
4. Push to `main` (or trigger a deploy from the dashboard). Cloudflare
   builds and publishes automatically on every push — no GitHub Actions
   workflow is involved in deployment.
5. To use a custom domain, add it under the Pages project's **Custom
   domains** tab. If the domain's DNS already lives in the same Cloudflare
   account, this is usually a one-click setup; otherwise follow the DNS
   record it gives you.

Since this app has no URL-based routing (see **Project structure** above —
it's a single in-app view-state router), there's no SPA-fallback
`_redirects` file to worry about: there's only ever one real path, `/`.

### Daily overdue check

`.github/workflows/check-overdue.yml` still runs on GitHub Actions — it's
unrelated to where the frontend is hosted, since it just calls the
`check-overdue` edge function directly via `curl` on a schedule. It needs
two **GitHub repository secrets** (**Settings → Secrets and variables →
Actions**), separate from the Cloudflare environment variables above:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`

This is used instead of Supabase's `pg_cron` because it doesn't require
enabling a Postgres extension via the dashboard and costs nothing. You can
trigger it manually any time from the Actions tab ("Run workflow").

## Emails

Sent via Resend (see setup step 4 above). Two paths, both going through the
same `supabase/functions/_shared/resend.ts` wrapper:

- **Browser-triggered** (registration welcome, borrow confirmation, return
  confirmation, new-admin welcome) — `src/lib/email.ts` calls the
  `send-email` edge function. A failed send is logged to the browser
  console but never blocks the flow, since the underlying database action
  has already succeeded by the time the email goes out.
- **Scheduled** (due-tomorrow reminder, 1-day-overdue, 7-day-overdue) — sent
  directly from the `check-overdue` edge function on its daily run.

If `RESEND_API_KEY`/`RESEND_FROM_EMAIL` aren't set, sends fail with a clear
error visible in Supabase's **Edge Functions → Logs**, but this never
breaks borrowing, returning, or registration in the app itself.

## Deferred to a future version

- "Need help choosing a book?" — a future AI chat feature to help children
  pick a book.
- Barcode/QR scanning, book search for children, member self-service,
  reservations, multi-language support, analytics.

## Registering staff

New admins/volunteers are invited from **More → Invite a volunteer or admin**
by an administrator. There is no registration code: the real check is server-side —
the `create-staff-account` function only accepts a signed-in, active
administrator. Registering someone sends them an invite email; they choose
their own password from its link.
