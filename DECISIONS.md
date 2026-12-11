# Decisions

One line per product or design decision, and why. Newest at the bottom.

## Scope

- **Covers critique #1 (which room is next), #3 (can't clean) and the start/done half of #2.** These three are the housekeeper's whole loop; supervisor inspection (#4) and the property board (#5) are other users' screens.
- **Sign-on is skipped; the app opens as Maya at 10:52 AM.** The shared-phone PIN flow already works and is not where the seconds are lost.
- **No `localStorage`.** A refresh always returns to the same 10:52 AM state, which makes the demo repeatable; Reset shift covers the rest.

## Ordering

- **Checkouts first, by guest arrival; stayovers after.** A late checkout room costs the hotel a waiting guest; a late stayover does not.
- **A checkout with no arrival counts as needed by 5 PM.** It still has to be sellable tonight, but anything with a real arrival beats it.
- **A stayover whose guest is out right now goes ahead of other stayovers.** It is the one stayover she is sure to get into without knocking twice.
- **That head start ends the minute the guest is due back.** After 1:00 PM "guest out" is no longer true, so the chip and the priority both go.
- **Ties go to the lower room number.** She walks the corridor in order, and the list never reshuffles between two equal rooms.
- **A snoozed room returns to its normal place, not to the end.** A VIP checkout that was Do Not Disturb at 11 is still the most urgent room at 11:30.
- **Snoozed rooms come back because the clock passed their time, with no timer to fire.** The queue is a pure function of the rooms and the time, so it cannot get out of step.
- **The rule has three lines and no scores or weights.** She has to be able to predict it, or she will stop trusting "Up next".

## Build

- **All times are seconds since midnight.** One unit for the timer, the chips and the snoozes, so nothing is converted.
- **Vite `base: './'`.** The same build works under a GitHub Pages sub-path and at a Vercel root.
- **Playwright is a dev dependency used only by `scripts/shots.mjs`.** Every step is checked by looking at 390×844 @2x screenshots, not by trusting the build.

## Home screen

- **One screen, no detail page.** Header, one "Up next" card, then the rest of the list; the current app needs a second screen to start a room.
- **Exactly one room is big.** A 44px room number and one black button answer "what now?" without reading the list.
- **The in-progress room takes over the same card, in green.** Their app already uses a green timer banner for "In progress", and her thumb finds Done where Start was.
- **Chips say why a room is where it is, in words.** "Guest arrives 12:30 PM (early)" replaces "Vacant dirty"; red means under 2 hours, and the text carries the meaning without the colour.
- **Every chip has an icon and text.** Colour is never the only signal.
- **A room back from a snooze carries a "Was: Do Not Disturb" chip.** She knows why she is being sent to that door again.
- **The room's note shows on the big card only.** Notes matter at the door, not while scanning the list.
- **"Then" rows show number, job, chips and planned minutes; no chevron.** The current app's cards have none either, and the space keeps the job on one line at 360px.
- **Done rows are greyed and say "Clean · waiting inspection".** It tells her the room is off her list but not yet sellable, which "Completed" does not.
- **The slot never goes blank.** With only snoozed rooms left it says "Nothing to clean right now · 105 comes back at 11:22 AM"; with none left, "All rooms done".
- **Bottom tab bar kept (Messages / My rooms), Messages inert.** It makes the screen read as their app; the tab is renamed to match the screen title.
- **Main buttons sit in the card, mid-screen, not pinned to the bottom.** The card is always first, so the button is always in the same place and within thumb reach on a 6-inch phone.
- **Simulated clock in the header.** The demo needs a visible time that can be skipped forward.
- **`?preview=cleaning|later|waiting|alldone` in development builds only.** It lets the screenshot script photograph states before the taps that reach them exist.
