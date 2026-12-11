# My rooms

A mobile-first MVP for a hotel housekeeper's shift, built as an improvement to the Lance staff app.
It answers one question on one screen: **which room do I clean next?** It also adds one new
feature: a fast path for **"I can't clean this room."**

Everything runs in the browser with hardcoded data. There is no backend.

**Live demo:** https://rohilrs.github.io/lance-take-home/

## Run it

Needs Node 20.19 or newer.

```bash
npm install
npm run dev        # http://localhost:5173
```

Open it at phone size (Chrome DevTools → device toolbar → 390 × 844). On a desktop window the app
shows as a phone-shaped card.

```bash
npm test           # unit tests: ordering, wording, every action and its undo
npm run build      # type-check, then static files in dist/
npm run preview    # serve the built files
```

To re-run the browser walkthrough that takes the screenshots and checks every flow at 390 and
360 px wide:

```bash
npx playwright install chromium-headless-shell   # once
npm run dev                                      # in one terminal
node scripts/shots.mjs                           # in another; pictures land in .shots/
```

## What it covers

The app opens with Maya already signed in, mid-shift at 10:52 AM, with 9 rooms and 2 done.

| Problem in the current app | What this MVP does |
|---|---|
| My work doesn't say which room is next. Every card looks the same and statuses are PMS codes. | One **Up next** room, shown big, with the reason in plain words ("Guest arrives 12:30 PM (early)"). The rest follow in a predictable order. |
| Start and Complete each sit behind a detail screen, with no undo. | **Start** and **Done** are one tap each on the home screen. Every change shows a toast with **Undo** for 6 seconds. No confirmation dialogs. |
| No fast "I can't clean this room" path. | **Can't get in / can't clean**: four tiles (Do Not Disturb, Guest is inside, Guest said no, Something's broken) that also do the follow-up: reschedule the room, tell the supervisor, or open a work order. |

Not covered: sign-on, supervisor and maintenance screens, inspection, the property board, sync,
a real camera, translations, notifications.

## The ordering rule

Simple enough to predict:

1. Checkouts first, soonest guest arrival first. A checkout with no arrival counts as needed by 5 PM.
2. Then stayovers whose guest is out right now.
3. Then the other stayovers.

Ties go to the lower room number. A snoozed room comes back on its own when its time is up, in its
normal place. The rule is one pure function, `orderQueue` in `src/queue.ts`.

## 90-second demo script

Start from a fresh load (or ⋯ → **Reset shift**).

| Time | Do | Say |
|---|---|---|
| 0:00 | Point at the screen. | "This is the whole app for a housekeeper. One room is big: 101, because a guest arrives at 12:30 and is waiting in the lobby. No codes, no detail page." |
| 0:10 | Tap **Start 101**. | "One tap to start. The card turns green and the timer runs. Every action has Undo for six seconds; there are no 'are you sure?' dialogs." |
| 0:20 | Tap **Report a problem** → **AC/heat** → **Add a photo** → **Yes, send to maintenance**. | "The AC is broken. Four taps, no typing. A work order goes to Sam in maintenance, the room gets a wrench chip, and the timer never stopped." |
| 0:40 | Tap **Done — room is clean**. | "Done. 101 is waiting for inspection, and 106 is up next: a VIP arriving at 2." |
| 0:48 | Tap **Can't get in / can't clean** → **Do Not Disturb**. | "There's a Do Not Disturb sign on 106. Two taps: it moves to 'Come back later', returns in 30 minutes, and the supervisor is told. Today this is a typed note." |
| 1:00 | Scroll down to **Come back later**, then back up. | "Nothing is lost: here is 106, why it was skipped, and when it returns. 104 is next in the meantime." |
| 1:08 | Tap **⋯** → **Skip ahead 30 minutes**. | "This menu is only for the demo. Half an hour later, 106 is back on top by itself, with a chip saying why she is being sent there again." |
| 1:18 | Tap **Start 106**, then **Undo** on the toast. | "And if she taps by mistake, Undo puts everything back exactly." |
| 1:25 | Tap a row under **Then**. | "Any other room opens as a sheet with the same two buttons, so she can work out of order when she has to." |

## How it's built

Vite, React and TypeScript, with no UI library.

```
src/
  data.ts        seed rooms and types
  time.ts        times are seconds since midnight; formatting helpers
  queue.ts       ordering and snooze logic (pure functions)
  labels.ts      every word and chip shown about a room (pure functions)
  state.ts       one reducer: rooms, clock, open sheet, toast
  App.tsx        the home screen; wires the reducer to the components
  styles.css     one stylesheet, CSS variables
  components/    UpNextCard, RoomRow, Sheet, Toast, CantCleanSheet, ReportSheet, ...
scripts/
  shots.mjs      Playwright walkthrough: screenshots plus checks at 390 and 360 px
```

- **All state is in one `useReducer`.** Undo is a snapshot of the rooms from before the change, so
  it restores the exact previous state. The clock is kept out of the snapshot: Undo never rewinds time.
- **The queue is derived, never stored.** `orderQueue(rooms, now)` is recomputed from the rooms and
  the clock, so a snoozed room returns because time passed, with no timer to fire.
- **State resets on refresh.** Nothing is saved to `localStorage`, which keeps the demo repeatable.
- `?preview=cleaning|later|waiting|alldone` opens a preset state. It works on the dev server only
  and is not in the production build.

`DECISIONS.md` lists every product and design decision with its reason.

## Deploy

The build is static files with relative paths (`base: './'` in `vite.config.ts`), so the same
`dist/` works on GitHub Pages and on Vercel.

- **GitHub Pages:** `.github/workflows/deploy.yml` tests, builds and publishes on every push to
  `main`. In the repository settings, Pages → Source must be set to "GitHub Actions".
- **Vercel:** import the repository; the defaults (build `npm run build`, output `dist`) work.

## Known gaps

- When a sheet closes, keyboard focus is not returned to the button that opened it.
- If a sheet is opened within 6 seconds of an action, the toast is dimmed behind it and Undo cannot
  be reached until the sheet closes.
- A room holds one work order; a second report replaces the first.
