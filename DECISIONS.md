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

## Start, done and undo

- **Start and Done are one tap each on the home screen.** The current app needs a detail screen for both; that is four taps and two page loads per room, fifty times a shift.
- **No confirmation dialogs; every change shows a toast with Undo for 6 seconds.** A dialog taxes every correct tap to protect against the rare wrong one. Undo costs nothing until it is needed.
- **Undo is a snapshot of the rooms before the change.** Putting the old list back is exact by construction, with no per-action reverse logic to get wrong.
- **Undo never rewinds the clock.** Undoing a mistaken Done resumes the timer as if it had never stopped, so the time she spent is not lost.
- **The toast sits at the bottom, above the tab bar.** The current app puts it at the top; Undo has to be under her thumb.
- **The toast says what happens next ("101 is clean · Up next: 106").** She can pocket the phone without reading the list.
- **A thin bar drains across the toast.** It shows how long Undo is still available without a number to read.
- **The main button ignores taps for 0.6 s after it changes meaning.** Start and Done share one spot, so a double tap on Start would otherwise finish the room.
- **Tapping a "Then" row opens a bottom sheet, not a page.** The list stays visible behind it and she keeps her place.
- **One room at a time: the sheet shows "Finish 101 first" where Start would be.** Two running timers would make both times meaningless, and the button says why it is unavailable.
- **Starting a room from the list scrolls the big card back into view.** The Done button is always found in the same place.
- **Sheets close three ways: ✕, the dimmed area, Escape.** The screen behind is inert while a sheet is open, so nothing underneath can be tapped by mistake.
- **Which sheet is open and the current toast live in the same reducer as the rooms.** One place to look for all state, as the brief asks.

## Can't clean (the new feature)

- **"Can't get in / can't clean" is the second button on every room, not under "More actions".** It happens several times a shift; today it ends as a typed note that nobody acts on.
- **Four large tiles in a 2×2 grid, no typing.** The four cases cover nearly every blocked room, and each tile is big enough to hit without aiming.
- **Each tile carries a one-line hint of what will happen ("Back in 30 min").** She knows the result before tapping, which is what makes skipping the confirmation safe.
- **Do Not Disturb is one tap: snooze 30 minutes.** A sign on the door needs no decision from her; a fixed, short retry is what a supervisor would say anyway.
- **Guest is inside asks one more question: 30 min, 1 hour, or last thing before I leave.** She has just spoken to the guest and knows which it is. Each option shows the clock time it means.
- **"Last thing before I leave" is 12:30 PM, 30 minutes before the shift ends.** It leaves time for one stayover refresh; the option is hidden once 12:30 has passed.
- **Guest said no moves the room to Done as "Guest declined service".** It counts toward her progress, because she is finished with it, but is labelled differently from a cleaned room.
- **The toast names the supervisor ("Jordan notified").** She does not have to radio or message anyone, and knows she does not have to.
- **Snoozed rooms sit in their own "Come back later" list with the reason and the return time.** She can see nothing was lost, and why each room is there.
- **"Try now" opens the room's sheet with Start and Can't clean; it changes nothing by itself.** She is at the door and needs both answers one tap away, whichever way the knock goes.
- **A room snoozed mid-clean keeps the minutes already spent.** The timer resumes from there, so the recorded time is honest.
- **Every sheet has a back arrow and an ✕.** Back goes one step back (time options → tiles → room sheet); on a first step it closes the sheet.

## Report a problem

- **Reporting never stops the clean.** The timer keeps running behind the sheet and after sending; a broken TV should not cost her the room she is halfway through.
- **Six icon tiles, no typing, no category tree.** Maintenance needs to know which trade to send; the six tiles cover that, and "Something else" catches the rest.
- **One question decides everything else: "Can a guest still stay in this room?"** It is the only judgement she is better placed to make than anyone, and it replaces a priority picker.
- **"Yes, send" leaves the room exactly where it was.** A usable room with a dripping tap is still a room to clean.
- **"No, block room & send" takes the room off her list as "Blocked · maintenance called".** It also stops a running timer; she cannot finish a room nobody can stay in.
- **The photo is optional and one tap.** Requiring it would block the report when her hands are full; the demo uses a pretend thumbnail.
- **The toast names the work order and the person ("WO-1042 sent · Sam (maintenance) notified").** She can quote the number if front desk asks, and knows the loop is closed.
- **A wrench chip follows the room everywhere: the big card, the lists, Done today.** Anyone looking at the room later sees it has an open problem.
- **"Guest came back" lives on the same sheet, only while a room is being cleaned.** It is the other reason to stop mid-clean, and it sits under "Nothing broken?" so it is not mistaken for a fault.
- **Work-order numbers are derived from the rooms, not from a counter.** Undo gives the number back, so "exact previous state" holds for the number too.
- **"Something's broken" under Can't clean opens the same report flow.** One flow to learn, reachable from both places a fault is found.

## Demo controls and deploy

- **The ⋯ menu holds only two demo controls, labelled "For the walkthrough only · not part of the app".** A reviewer needs to see a snoozed room return without waiting 30 minutes; nobody should mistake it for product.
- **Skip ahead moves the simulated clock, nothing else.** Rooms come back and chips change colour because the same pure functions are asked about a later time.
- **Skip and Reset show a plain toast with no Undo.** They are not housekeeper actions; Reset is the way back.
- **The skip toast names the rooms that came back ("106 back in your list").** It points the eye at what just changed.
- **GitHub Pages through an Actions workflow that runs the tests before publishing.** A push that breaks the ordering rule cannot reach the live demo.
- **The walkthrough script is run against the production build as well as the dev server.** "No console errors" is a claim about what is deployed.
