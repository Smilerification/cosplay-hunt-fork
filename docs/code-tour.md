# Code tour

Start here if you're new to the code. It explains the main ideas, and then
follows one action through all the files it touches.

Read [How the game works](../README.md#how-the-game-works) first, as the code
uses the same words.

## Words used in the code

| Word | Meaning |
|---|---|
| Hunter, player | The same person. The database says `players`, most of the site says Hunter |
| Target | A Hunter that someone else has to find |
| Capture | Entering the code of a target. Saved as a row in `captures` |
| Code | The 4 digits that a Hunter shows to whoever finds them |
| Recovery code | The 10 digits to log in again. Works like a password |
| Pool | Everyone who can still become a target of a Hunter |
| Admin | Anyone with an account in Supabase Auth |

## The pages

| Address | Who | Starts in |
|---|---|---|
| `/` | Everyone | `app/page.js` |
| `/c/[conventionId]/player/[playerUid]` | That Hunter | `app/c/[conventionId]/player/[playerUid]/page.js` |
| `/admin/login` | Everyone | `app/admin/login/page.js` |
| `/admin` | Admins | `app/admin/page.js` |
| `/admin/conventions/[id]` | Admins | `app/admin/conventions/[id]/page.js` |
| `/admin/conventions/[id]/display` | Admins, on the big screen | `app/admin/conventions/[id]/display/page.js` |

There are also two routes that return an image instead of a page: the
convention logo (`.../logo/route.js`) and the Hunter photo (`.../photo/route.js`).

Folder names in square brackets are filled in from the address. This is the
[App Router](https://nextjs.org/docs/app) of Next.js.

## Server and browser

Every file runs in one of these places:

- **Server components** load the first data of a page. The `page.js` files of
  the home page, the Hunter page and the convention pages do this.
- **Client components** start with `"use client"`. They handle clicks, forms and
  everything that changes on screen. Most components here are client components.
- **Server actions** are the functions in `app/actions`. A client component
  imports and calls them like a normal function, but they run on the server.

```mermaid
flowchart LR
  subgraph Browser
    C[Client component]
  end
  subgraph Server
    A["Server action<br/>app/actions"]
    G["Login check<br/>lib/auth"]
    D["Data helper<br/>lib/data"]
  end
  S[(Supabase)]
  C -->|calls| A
  A --> G
  A --> D
  D --> S
  A -->|result| C
```

The browser only talks to Supabase directly for the Admin login and to download
image files. All other data goes through the server.

## Follow one action: capturing a target

This touches most parts of the code, so it's a good one to read along with.

1. `HunterPage.js` shows the targets. The **Capture** button on a `TargetCard`
   opens `CaptureModal.js`.
2. The Hunter enters four digits. The modal calls `onCapture`, which is
   `handleCapture` in `HunterPage.js`.
3. `handleCapture` calls the server action `performCapture` in
   `app/actions/target.js`. From here on, the code runs on the server.
4. `requireHunter` checks the login cookie. The browser sends the Hunter's ID,
   and anyone could change that.
5. `checkPlayerCode` compares the code with the one of the target.
6. `insertCapture` saves the capture. The database refuses the same pair twice,
   so a double click or a second tab can't score twice.
7. `incrementScore` adds the points, and `replaceCapturedTarget` puts a new
   target in the open slot.
8. The action returns the new score and target list. `HunterPage.js` puts them in
   its state, and the modal shows the result.

## Other flows, in short

**Joining.** `JoinModal.js` makes the photo smaller in the browser
(`preparePhotoForUpload`) and calls `createPlayer`. That saves the photo and the
player, logs the Hunter in (`landPlayer`), fills the target list, and returns the
address of their page.

**Approving.** `AdminPage.js` lists everyone who is pending. **Approve** in
`TargetInfoModal.js` calls `updatePlayerApproval`. When a Hunter edits their
profile, `updatePlayer` sets them back to pending.

**Target lists.** All rules are in `lib/data/targets.js`. There are three ways to
get new targets, which are easy to mix up:

| Function | When | Cooldown |
|---|---|---|
| `fillTargetList` | On joining, and with the "Request new targets" card. Only fills open slots | No |
| `refreshTargets` | With the button below the cards. Replaces the whole list | 60 minutes |
| `replaceUnavailableTargets` | By itself, when a target can't be hunted anymore | No |

## Keeping pages up to date

Open pages ask the server for news every few seconds, with the `usePolling` hook:

| Page | How often | Loads with |
|---|---|---|
| Hunter page | 20 seconds, and only while the page is in view | `loadHunterUpdates` |
| Convention page for Admins | 5 seconds | `loadAdminPlayers` |
| Big screen | 20 seconds | `loadDisplayData` |

If loading fails, the page keeps showing the last data and tries again later.

## Next

- [Data and security](data-and-security.md): the database, logins and photos.
- [Making changes](making-changes.md): where to change what, and our habits.
