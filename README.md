# Cosplay Hunt

A web app for running a Cosplay Hunt at conventions. Players ("Hunters") sign
up with a photo of their cosplay and get a list of other Hunters to find. When
they meet a target, they enter that person's 4-digit code to score a point.

Admins create conventions, approve players, and can show a leaderboard with the
latest captures on a big screen.

Built with **Next.js (App Router)**, **Supabase** (Postgres, Auth, Storage) and
**Tailwind CSS**. We host it on **Vercel**, but it can run on any host that
supports Next.js.

**New to the code?** Set it up with the steps below, and then read the docs:

- [Code tour](docs/code-tour.md): the pages, the main ideas, and one action
  followed through all its files.
- [Data and security](docs/data-and-security.md): the database, logins and photos.
- [Making changes](docs/making-changes.md): where to change what, how to try it
  out, and how to get it merged.

## How the game works

- A Hunter has up to 5 targets at a time. A captured target is replaced by a new
  one, and each target can be captured only once per convention.
- Only approved, visible players can be a target. New players start as pending,
  and go back to pending when they edit their profile. They can hunt meanwhile.
- Invisible players don't need a photo or character. They can hunt, but are
  never a target.
- A target who turns invisible, pending or rejected is replaced by a new one. If
  nobody is available the slot stays open, until the Hunter requests new targets.
- Hunters can swap their whole target list once every 60 minutes, unless there
  are too few possible targets left or they already have all of them.
- An open player page checks for these changes every 20 seconds, and also updates
  the player's own approval status.
- Players are logged out every night. They get back in with their recovery code,
  which Admins can look up in the player's details.
- Admins can remove a single player from the Submissions tab. This also deletes
  their photo and every capture they were part of, but others keep their points.

The number of targets, points and cooldown are set in `lib/constants.js`.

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

You need Node.js 22.19 or newer.

```bash
npm install
npm run dev
```

Go to `http://localhost:3000/admin` first, sign in and create a convention.
The public site at `http://localhost:3000` shows the current or next
convention, and stays empty without one.

New players need your approval before others can hunt them. To test with more
players, see [Trying it out](docs/making-changes.md#trying-it-out).

## 4. Deploy

Every host needs the four environment variables from `.env.example`. Set them
before building, as the `NEXT_PUBLIC_` ones are built into the site.

The big-screen display shows the address and QR code of the live site. For your
own copy, change them in `HowToPlaySection.js`.

### Vercel

Import the GitHub repo into [Vercel](https://vercel.com/new), add the
environment variables in the project settings, and deploy.

### Other hosts

- **Your own server:** run `npm run build`, then `npm start`.
- **Cloudflare Workers:** `wrangler.jsonc` and `open-next.config.ts` are set up
  for this. Change `name` in `wrangler.jsonc`, and `service` under `services` to
  the same name. Then run `npx wrangler login` and `npm run deploy`. This copies
  the values from `.env.local` into the Worker, including the secret ones, so
  never share the `.open-next` build folder.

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
docs/                            Explains the code to newcomers
```

A component that only one route uses goes in the `components` folder of that
route. Move it to the top-level `components` once another route needs it.

Everything exported from `app/actions` can be called by anyone, so each action
has to check the login itself. Put helpers without a check in `lib/data`. See
[Data and security](docs/data-and-security.md#the-most-important-rule).

## Good to know

- **Every Supabase Auth user is an Admin.** That's fine for a small trusted
  group. If it grows, consider a `profiles` table with a `role` column, and
  check it in `isAdminRequest` and in the RLS policies.
- **The server skips the RLS policies.** It uses the service_role key, so the
  login checks in the code are what protects player data.
- **Changing `RECOVERY_SECRET` logs out all players.** Existing recovery codes
  keep working, as they are stored in the database.
