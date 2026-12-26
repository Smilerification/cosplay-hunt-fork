# Cosplay Hunt — spot-the-cosplay bingo

A small webapp for running a "Cosplay Hunt" bingo challenge at conventions.
Attendees log the character they're cosplaying and play a bingo card of
characters expected at the con. Admins create conventions, add characters
(with reference photos), and build bingo cards.

Stack: **Next.js (App Router)** + **Supabase** (Postgres, Auth, Storage) +
**Tailwind CSS**, deployable to **Vercel**.

## 1. Create a Supabase project

1. Go to [supabase.com](https://supabase.com) and create a new project.
2. In the SQL editor, paste and run the contents of `supabase/schema.sql`.
   This creates the tables, sets up row-level security, and creates the
   `hunter-photos` and `convention-logos` storage buckets.
3. Under **Project Settings → API**, copy your **Project URL**,
   **anon public key** and **service_role key**. The service_role key
   bypasses all security rules, so never share or commit it.
4. Under **Authentication → Users**, click **Add user** to create your
   first Admin login (email + password). Anyone with a login here is an
   Admin — there's no separate role flag, so only invite people you trust.

`schema.sql` is only for new projects, so don't run it on an existing one.
If you change something in the live database, change it in `schema.sql` too.

## 2. Configure the app

```bash
cp .env.example .env.local
```

Fill in the values from step 1, and set `RECOVERY_SECRET` to a long random
string. Players can't join without it.

## 3. Run it locally

```bash
npm install
npm run dev
```

Visit `http://localhost:3000` for the public site, and
`http://localhost:3000/admin` to sign in and manage conventions.

## 4. Deploy

Push this to a GitHub repo and import it into
[Vercel](https://vercel.com/new). Add the same environment variables
in the Vercel project settings, then deploy. The free tier is plenty for
convention-scale traffic.

## How it's organized

```
app/                             Routes, with the components only they use
  page.js                        Home: the current convention, join and recover
  actions/                       Server actions, which anyone can call directly
  admin/                         Admin sign-in and dashboard
  admin/conventions/[id]/        Manage one convention
  admin/conventions/[id]/display/   Big-screen display of a convention
  c/[conventionId]/logo/         Serves the convention logo
  c/[conventionId]/player/[playerUid]/   A player's own page, and their photo
components/                      Components shared between routes
  ui/                            Small building blocks, such as Avatar
  modals/                        Generic modals
  hunters/                       Hunter details, for both players and Admins
hooks/                           Shared React hooks
lib/                             Code without UI
  constants.js                   Game rules and limits
  auth/                          Admin and Hunter sessions, login checks
  data/                          Database and storage access, server only
  errors/                        Error logging and errors shown to players
  format/                        Dates, codes and initials
  forms/                         Reading and submitting forms
  photos/                        Photo URLs, formats and resizing
  supabase/                      Browser and server Supabase clients
supabase/
  schema.sql                     Tables, RLS policies, storage buckets
```

A component that only one route uses goes in the `components` folder of that
route. Move it to the top-level `components` once another route needs it.

Everything exported from `app/actions` can be called by anyone, so each action
has to check the login itself. Put helpers without a check in `lib/data`.

## Notes on the current scope

- **Bingo progress is local-only.** A visitor's tapped/"spotted" squares
  are saved in their browser's `localStorage`, not the database. There's
  no visitor accounts, and no server-side tracking of who's found what —
  matches what was asked for "for now." If you later want a leaderboard
  or synced progress across devices, that would mean adding a
  `bingo_progress` table and either visitor accounts or a per-card share
  code.
- **Every Supabase Auth user is an Admin.** Simple and fine for a small
  trusted group; if the group grows, consider adding a `profiles` table
  with a `role` column and checking that in the RLS policies instead of
  just `auth.role() = 'authenticated'`.
- **Bingo cards are built from a dropdown per square**, with a "Shuffle
  from characters" button to auto-fill randomly and then hand-adjust.
