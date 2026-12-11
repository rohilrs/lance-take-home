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
