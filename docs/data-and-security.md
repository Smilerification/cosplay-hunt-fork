# Data and security

What we store, who may see it, and what to watch out for. Read this before you
change anything in `app/actions`, `lib/auth` or `lib/data`.

## The tables

The full definition is in [`supabase/schema.sql`](../supabase/schema.sql).

```mermaid
erDiagram
  conventions ||--o{ players : has
  conventions ||--o{ captures : has
  players ||--o{ captures : "hunter_id, target_id"
```

- **`conventions`**: name, dates, location and logo. Anyone may read these.
- **`players`**: the Hunters of a convention. Someone who joins two conventions
  has two rows.
- **`captures`**: who captured whom, and when.

Some things that aren't obvious:

- **A player has two IDs.** `app_uid` is the one used almost everywhere: in the
  address, the login cookie, target lists and captures. `id` is only the primary
  key. Of the server actions, only `updatePlayerRejection` uses `id`, even though
  its parameter is called `playerUid`.
- **`targets` is text.** It holds the `app_uid`s of the targets with commas in
  between. Always read and write it with the functions in `lib/data/targetList.js`.
- **`approved` is a number**: 0 is pending, 1 is approved and 2 is rejected. Use
  `approvalStatuses` from `lib/constants.js`.
- **`image_url` and `logo_url` aren't addresses.** They hold the name of the file
  in the storage bucket.
- **`next_reset` isn't used** by the code.
- **Dates are saved in UTC.** The times in the convention form are read as
  Amsterdam time, by `lib/format/convertTime.js`.

The current convention is the first one that hasn't ended yet. That is decided in
`getCurrentConvention`, and there is no switch for it in the admin pages.

## Two ways to talk to Supabase

| File | Key | For |
|---|---|---|
| `lib/supabase/client.js` | anon key, which is public | The Admin login in the browser |
| `lib/supabase/server.js` | service_role key, which is secret | All data, on the server |

The service_role key **skips all row-level security**. So on the server, the
database doesn't protect anything: our own login checks do. Never import
`lib/supabase/server.js` in a client component.

## Logins

**Hunters** have no account. When they join, the server gives them a cookie,
`hunter_app_session`, with their `app_uid` and convention. It is signed with
`RECOVERY_SECRET`, so changing it makes it invalid. It expires at 04:00, in the
time zone of the server. After that they need their recovery code.

**Admins** log in with Supabase Auth. Supabase keeps that login in the browser's
local storage, which the server can't see. `syncAdminTokenCookie` therefore
copies the token to a cookie, `admin_access_token`, and the server checks it with
Supabase.

`useAdminSession` sends visitors without a login to the login page. That is only
for convenience. The real check is `requireAdmin` in each server action.

## The most important rule

**Anyone can call any function that is exported from `app/actions`**, with any
arguments, also without opening our site. So every action starts with a check:

```js
// Only for Admins
await requireAdmin();

// Only for this Hunter. Checks the cookie, not just the ID that was sent
await requireHunter(hunterId, conventionId);
```

Only three actions are public on purpose: `createPlayer`, `recoverPlayer` and
`loadConventions`.

Helpers without a check belong in `lib/data`, never in a file with
`"use server"`.

Also check what you send back. A Hunter may only see the name, character, series,
description and photo of a target. Never send their code: it is the proof that
they met. `getTargetInformation` in `lib/data/targets.js` picks these fields.

## Photos

1. The browser makes the photo at most 1000 pixels high and converts it to WebP,
   or to JPEG if it can't make WebP (`lib/photos/preparePhotoForUpload.js`).
2. The server checks the size and the first bytes of the file, as the name and
   type can be faked (`lib/photos/photoFormat.js`).
3. The file goes to the private bucket `hunter-photos`, under a new name each
   time. That way a browser never shows an old photo from its cache.
4. To show it, the page uses our own address, `.../player/[playerUid]/photo`. That
   route checks the login and forwards to a link that works for 10 minutes.

Any Hunter of the same convention can open a photo if they know the `app_uid`,
not only those who have that person as a target.

Logos work in a similar way, but are public.

## Secrets

`.env.local` is never committed. Variables that start with `NEXT_PUBLIC_` end up
in the browser, so never put a secret in one.

Don't put real player data, codes or recovery codes in the repo, an issue or a
screenshot.
