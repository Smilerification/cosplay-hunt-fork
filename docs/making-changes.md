# Making changes

Where to find things, how we write code, and how to get a change merged.

## Where do I change...?

| What | Where |
|---|---|
| Number of targets, points, cooldown, photo size | `lib/constants.js` |
| Text on the home page and the game rules | `app/components/sections/` |
| The form to join | `app/components/modals/JoinModal.js` |
| The form to edit a profile | `EditProfileModal.js`, in the Hunter page folder |
| Which targets someone gets | `lib/data/targets.js` |
| Steps, address and QR code on the big screen | `HowToPlaySection.js` |
| Colors and fonts | `tailwind.config.js` |
| Buttons, inputs and cards | `app/globals.css`, such as `.btn-primary` |
| Tables, buckets and database rules | `supabase/schema.sql`, and the live database |

Some limits are in two places. If you change `MAX_PHOTO_MB`, also check
`file_size_limit` in `schema.sql` and `bodySizeLimit` in `next.config.mjs`.

## Example: add a field to the profile

Say that Hunters can also enter their pronouns:

1. Add the column to `players` in `supabase/schema.sql`, and to your database.
2. Add it to `readPlayerFields` in `app/actions/player.js`. Joining and editing
   both use this.
3. Add an input to `JoinModal.js`: in the `form` state, in `payload`, and as a
   `FormField`.
4. Add an `InputRow` to `EditProfileModal.js`.
5. Show it to Admins: add it to the `select` of `loadAdminPlayers`, and to
   `TargetInfoModal.js`.
6. Should other Hunters see it? Then add it to `getTargetInformation` in
   `lib/data/targets.js` too. Leave it out if you're not sure.

## Example: add a server action

```js
// In a file in app/actions, which has "use server" at the top
export async function renameHunter(hunterId, formData) {
    try {
        await requireHunter(hunterId);

        const name = getTrimmedString(formData, "name");
        if (!name) throw new UserFacingError("Please enter a name.");

        const { error } = await updatePlayerRow(hunterId, { name });
        throwOnError(error, "Could not rename the Hunter");

        return { ok: true };
    } catch (err) {
        return toActionFailure(err);
    }
}
```

This one doesn't exist, but it shows the usual parts:

- **The login check comes first.** See
  [the most important rule](data-and-security.md#the-most-important-rule).
- **Use `UserFacingError` for messages that the user may read.** The live site
  hides the text of all other errors. `toActionFailure` turns it into
  `{ ok: false, error }`.
- **Always look at `error`.** Supabase returns it, and doesn't throw it. If you
  skip it, a failed query looks like an empty result.

In the browser, forms call an action through `FormSubmission` in `lib/forms`. It
builds the form data and always returns `{ ok, error, result }`.

## Habits

- **Components** used by one route go in the `components` folder of that route.
  Move them to the top-level `components` once a second route needs them.
- **Import with `@/`** from another folder, such as `@/lib/constants`. It points
  to the root of the project.
- **Reuse before you build.** Look in `components/ui` and `components/modals`
  first, for example for `Modal`, `ConfirmationModal`, `FormField` and `Toggle`.
- **Show that something is loading.** Use `LoadingDots` in a button that waits,
  and `LinkLabel` in a button that opens another page.
- **Comments say why**, not what the code already shows.

## Trying it out

There are no automatic tests, so try your change in the browser:

1. Run `npm run dev` and create a convention that is going on now.
2. Join with a few players. Each needs its own private window or browser, as the
   cookie remembers one Hunter at a time.
3. Approve them at `/admin`. Without approved players, nobody gets targets.
4. Also check on a phone, as that is what Hunters use. Open the address of your
   computer, such as `http://192.168.1.20:3000`, on the same Wi-Fi.

Your `.env.local` decides which database you use. Check that it isn't the live
one before you create or delete anything.

Run `npm run build` before you open a pull request. It finds broken imports.

## If something doesn't work

| What you see | Likely reason |
|---|---|
| "No Convention found" | There is no convention that ends in the future |
| No button to join, but a countdown | The convention hasn't started yet |
| "Hunter login required" | You're logged in as another Hunter, or the cookie expired |
| A Hunter gets no targets | Nobody else is approved and visible, or all are captured |
| "RECOVERY_SECRET environment variable is missing" | It isn't in `.env.local`. Restart the server after adding it |
| "Something went wrong" on the live site | The real error is in the logs of the server |

## Getting it merged

1. Make a branch from `dev`.
2. Open a pull request to `dev`, not to `main`.
3. Write `Closes #12` in the description to close that issue when it's merged. A
   small [workflow](../.github/workflows/close-issues.yml) does this for `dev`.
4. `dev` is merged into `main` later.
