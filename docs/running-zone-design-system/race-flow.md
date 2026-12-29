# Race flow: implementation plan

This plan defines the race-first version of Running Zone. It **replaces the volunteer and lead flows in [screens.md](screens.md)**. Join, Results, and Day setup keep their screens from screens.md except where this plan changes them.

Sources of truth, in order:
1. **This plan:** behaviour, data and rules.
2. **The mockups:** use the local files for layout and copy. The [`mockups/`](mockups/README.md) folder beside this file contains each screen as a PNG and exact HTML. The same mockups are on the "Running Zone style directions" canvas, page **New race flow** (https://claude.ai/artifact/QATypwSYJ5fNyQcBUxjh7p). Each section below names its screen. For example, artboard `N6-FinishLine` is `mockups/N6-FinishLine.png` and `mockups/html/N6-FinishLine.html`. If a mockup disagrees with this plan, follow the plan.
3. **The design system:** [README.md](README.md), `tokens.json` / `tokens.css` and `components/bundle.css`. Reuse its components and tokens; the new patterns are specified in "New components" below.

Before writing code, inspect the existing models, routes, and realtime or refresh mechanism. Fit this plan to them; do not create parallel models. If a requirement has no place in the current data, stop and ask instead of inventing a backend.

## Goals and non-goals

**Goals**
- Home is the list of races. A volunteer picks a race and does their one job on it.
- Anyone can create a race. Jumping between heats of the same event and section is one tap, from the list or from inside a race.
- Each person sees only their own step. Zone leads see every step.
- Every place in a heat can be recorded, and a full heat fits on one phone screen.
- Simple: four volunteer screens (Join, Races, Race, plus sheets) instead of 19.

**Non-goals (this phase)**
- **Results and Day setup.** Keep their behaviour; only their entry point moves (see "Zone lead").
- **Any visual restyle** beyond what this plan and the design system specify.

## Concepts and data

| Concept | Meaning | Notes |
|---|---|---|
| Event type | Races, Hurdles, Relays | What kind of event it is, stored with it. Home's tab follows from it: races and hurdles on Races, relays on Relays. |
| Event | A distance within a type: 60m, 200m, 400m (Races); 60m Hurdles (Hurdles); 4x50m Relay and 4x100m Relay (Relays) | Comes from Day setup's Events; New race only offers switched-on events. |
| Section | Boy Beavers … Girl Scouts, with a code per event (R1-R6 for 60m; other events have their own codes, such as R16) | Use the existing code data. |
| Event group | One event × one section ("60m · Girl Cubs · R4") | One card on Home. Holds its races. |
| Race | One run of an event group: Heat *n* or the Final | The next heat is the highest live heat + 1 (decision 4). Every event type uses "Heat": 200m and 400m runs that today's app calls "Race 1" become "Heat 1". Chips read "H1", "H2"; everywhere else write "Heat 1". |
| Step | Runners, Finishing order or Times, per race | Status is derived; see below. |
| Role | Start line, Finish line, Timer, or Zone lead | Belongs to the person, not the race. |

**Steps and status (per race)**
- **Runners:** wristbands checked in. Done when the start line taps "That's everyone".
- **Finishing order:** wristband → place. Done when the finish line taps "Save the order".
- **Times:** place → time. Done when the timer finishes the last place or taps "No more finishers".
- **Finishing order and Times are independent.** Times are keyed by place, the finishing order by wristband, and the two are joined by place for results and the lead view. Both can be worked on at the same time by different people. Neither waits for the other.
- **Runners is not a hard prerequisite either.** The finish line can add a runner who wasn't checked in on a heat ("+ Runner not on the list"); a final's runners are added at its start line. Finishing order just has no tiles to show until at least one runner exists.
- **Per race, per step, keep:** status (not started / in progress / done), count done, count expected, last editor, last updated time.

**Finals**
- Only events whose rules have finals get one. Per the rulebook that is **60m** and the **relays**. 60m Hurdles, 200m and 400m are decided by fastest overall time, with no final.
- The Final becomes available on an event group once **every heat has Times done**. Only a lead (Zone lead role) makes it, behind a confirm (see RaceCard).
- On creation, the final's runners are pre-filled with the fastest 6 across the heats (on a relay, the fastest 6 teams). Ties at 6th are resolved by the existing tie flow before creation; a tie at 6th blocks the final with a lead issue.
- One final per event group.

**Role**
- Chosen on Join and stored for the person on this device. It is restored on reload and survives sign-out of the race, not of the day.
- Switching role from any race changes the role everywhere until changed again.
- Zone lead needs the lead code once per day. After that the person can switch freely between lead and volunteer roles.

## Screens

### 1. Join (artboard `N1-Join`)
- Fields: Full name, Password (the Olympics password, shown as typed), "What's your job today?" as three radio cards (Start line / Finish line / Timer), each with its job star and one-line description.
- Copy under the cards: "You can switch job on any race. Zone lead? Type your lead code as the password."
- Typing the lead code as the password signs in as Zone lead and skips the job choice.
- A wrong password shows "That password isn't right. Check it with a lead and try again." in the amber warning callout under the Password box. Join with no job stays on the form with "Choose your job" in amber under the cards. The keyboard's Go key joins.
- A signed-in phone with no job yet (a name tapped under Welcome back, or a lead's access ended) shows only the job cards: one tap opens Races; Zone lead asks for the lead code first.
- Display-primary "Join" goes to Races.

### 2. Races: Home (artboard `N2-Races`)

**App bar** (compact, navy, star pattern): eyebrow "MSF Olympics" and title "Running Zone" ("Zone" in `--zone`). On the right is the avatar. Directly below the bar is the **JobBand**.

**EventTabs:** Races · Relays. Races holds races and hurdles events; a hurdles card is told apart by its event name only ("60m Hurdles · Girl Cubs"), with no tag.
- Remember the last tab per device. Default to Races; a phone that remembered the Hurdles tab of an older build opens on Races, with no message.
- Relays lists the relay cards the same way (see "9. Relays").

**List**, grouped into sections. Hide a section that is empty.
1. **Ready for you:** event groups with at least one race whose step for *my role* can be worked on now and isn't done. For a zone lead the section is **Action required** instead (same cards): groups with an open issue (see "Zone lead"), and groups whose medals wait on the lead's **Confirm the medals** (see "Medals waiting on the lead" below).
2. **In progress:** every other group with a race that isn't fully done, or a final ready to create.
3. **Done:** collapsed Disclosure, "Done (4)", listing groups whose medals are decided (Event complete, Final complete or Results without a final); until then a group stays in progress, even with every race saved. A lead's card in Done reads "Medals decided".

**Ordering**
- Within every section (Ready for you or a lead's Action required, In progress, Done): the day's programme (60m, 60m Hurdles, 200m, 400m; then the relays), for every role.

**RaceCard**, one per event group:
- Title "60m · Girl Cubs", a code tag (R4), and one status line in words written for my role ("Heats 3 and 4 need times · Heats 1 and 2 done", "Heat 1 checked in", "Heats 1 and 2 and the final done").
- Then the **HeatChips** row: one chip per race in order, then "+" (add the next heat).
- When it applies, a lead (Zone lead role) gets a "+ Final" chip; tapping it opens a confirm sheet ("Have all Girl Cubs heats run? 3 heats saved. The final takes the fastest 6, and no more heats can be added." with Make the final and Not yet; on a relay "the fastest 6 teams"). A volunteer sees "A lead makes the final once every heat has run." under the chips instead. A locked final isn't shown on the card.
- Tapping a chip opens that race.

**Medals waiting on the lead** (every tab, Zone lead role only)
- A lead's card waits once every race so far is saved and its medals wait on the lead's Confirm in Results: a final saved (Final complete), or a timed event (200m, 400m, 60m Hurdles: Event complete). Results without a final never waits: the lead's call decides the medals at once.
- A waiting card sits in the lead's **Action required**. Its status line reads:
  - "Final saved · confirm the medals" for a saved final;
  - "Every race saved · confirm the medals after the last race" for a timed event;
  - the event's To check line instead, while it has anything to check. The confirm wording comes only once To check is clear.
- Under the status line, while To check is clear, a primary **Confirm the medals** button opens the Confirm the medals screen (`/results/<code>/confirm-the-medals`). The back arrow returns to Races, and so does Confirm, with the toast.
- Once the Confirm is recorded the card moves to Done and reads "Medals decided".
- Volunteers' cards keep their wording and sections.

**Footer**: one row. "Updated at" over the time at the left (no Refresh button; a pull down refreshes), and the display-primary "+ New race" (on Relays, "+ New relay") in the rest of the row. A lead has the lead's bar below the row.

**After saving any step**, return here and show the **Toast**: "Times saved" with **Undo**.
- The toast lasts 3 seconds. It fades and rises in and fades out (about 150 ms each way); the fade-out is inside the 3 seconds. A phone that asks for reduced motion shows no animation.
- **Undo reverses only this person's own save**, the local change they just made. It restores the step to exactly how it was before that save and reopens the race at that step. It never touches other steps or other people's edits. Other steps don't depend on it: times are keyed by place and the finishing order by wristband.
- **If someone else has changed the same step since the save**, Undo would wipe out their work. So the toast shows "Tom Barker changed this" with an "Open race" button instead of Undo.

**Empty state** (no races in the tab): "No races yet. Tap New race when a race lines up."

### 3. New race (artboard `N3-NewRace`)

A Sheet over Races:
- **Event:** choice buttons for every races and hurdles event, one list in the day's programme with no Races or Hurdles headings. On Relays, + New relay lists only the relays; on a day with no relay switched on it holds only a status callout, "This day has no relays. A zone lead can switch them on in Day setup, Events."
- **Section:** a 2-column grid with codes.
- **Race:** "Heat *n*" (the next number for that event group, pre-selected) and "Final".
  - Final is disabled until every heat has times. It is absent for events with no final.
  - Under the choice, a line of explanation: "Girl Cubs already has heats 1 to 4. The final opens when every heat has times, with the fastest 6 filled in."
- **Button:** display-primary "Create heat 5", wording following the choice.
- **Opening it from a card's "+" chip** pre-selects that event and section and goes straight to the race on create. Opening it from "+ New race" pre-selects nothing.
- **On create**, open the new race in my role's view.
- **Anyone can create.** If someone else created the same next heat number a moment ago, open theirs rather than making a duplicate. Heat numbers must be unique among the event group's live races server-side (decision 4).

### 4. Switch job (artboard `N4-Role`)

A Sheet opened by the JobBand on Races or a race:
- A radio group of Start line / Finish line / Timer. Tapping one switches immediately and closes the sheet; on a race, the race stays open in the new view.
- Below, separated, a "Zone lead" row. It asks for the lead code once per day, then switches.
- Copy: "This changes what you see on every race. Switch back any time."

### 5–8. The race screen

One route per race (`/races/:raceId`), the same shell for every role.

**Shell, top to bottom**
1. **Compact app bar:** back to Races; the h1 "60m · Girl Cubs" with its code tag after the last word, wrapping onto a second line rather than cutting off (so "4x100m Relay · Girl Scouts" shows its section at 360px); the avatar, and the JobBand below the bar, then the NeedsBand: what the race still needs to reach Results, the same sentence for every role ("Not in Results yet. Finish line: tap Save the order.", "In Results."). Zone leads also get a "⋯" button for race actions.
2. **HeatChips** for this event group. The current race is the gold chip (`aria-current="page"`); the others link to their race in the same role. "+" opens New race on the next heat ("Create heat 3"), as a Races card's "+" does. Swiping left or right on the body also moves between heats.
3. **StepStrip:** three read-only cells (Runners · Finishing order · Times). Each shows its status in words ("5 checked in", "2 of 8", "Not started"). My step is outlined in navy and starts with "You ·", kept short ("You · not yet", "You · 2 of 8", "You · done"). Each label and status stays on one line, labels top-aligned, at 360px and 390px. For zone leads the strip becomes tabs (see 8).
4. **The body for my role.** Only my step's controls render; nothing from other steps.
5. **ActionFooter** for my step.

**Live updates**
- The StepStrip and HeatChips update live from other people's work (use the app's existing realtime or polling).
- On volunteer race screens the Updated-at line is dropped; it stays on Races and the lead view.

**Two people on the same step:**
- Don't lock.
- Save per action (each wristband, each place, each time), not per screen.
- If an incoming change touches what I'm editing, show a banner: "Tom Barker changed this a moment ago." with "Show latest". Never overwrite silently.

#### 5. Start line: check in runners (artboard `N5-StartLine`)
- **Prompt (compact):** meta "Heat 5 · 3 runners so far", question "Runner *n*: wristband number?".
- **WristbandChips** for runners added; tap one to remove. Below them, the numeric TextField.
- **Changing a number:** tap a chip to put it in the box. The footer is Cancel and a wide Save; a small red "Remove 2041" pill sits under the box, away from the thumb.
- **Footer pair:** "That's everyone" (marks Runners done and returns to Races) and "Next" (adds the number).
- **Keep the existing warnings** (wrong section, unknown, already raced) as the WarningCallout with Fix number / Keep.
- **Soft capacity warning at 6 runners.** Specified in "Soft warning: usual heat size" below.

#### 6. Finish line: record the finishing order (artboard `N6-FinishLine`)

**PlacesBoard**
- A 4-column grid with **one slot for every runner in the race** (1st … *n*th).
- Placed slots are navy: gold ordinal plus wristband. Tap one to empty it: its runner is among the runner buttons again. Any number of slots can be empty, and each keeps its time.
- The current place is the lowest empty one, gold: "3RD ?", `aria-current="step"`.
- Empty slots are dashed: "4TH -".
- The grid grows with the runner count; 9-12 runners make 3 rows.

**Prompt (compact):** meta "Heat 4 · 8 runners · 6 to place", question "Who came *3rd?*".

**RunnerButtons**
- A 3-column grid of every unplaced runner, in check-in order.
- Tapping one places that runner in the current place, removes the button, and advances the current place.
- **Every place must be recordable**: keep offering places until all runners are placed, and allow extra places when "+ Runner not on the list" adds someone.

**Footer**
- Display-primary "Nobody else crossed the line" (goes to 6b).
- Secondary "+ Runner not on the list" (the numeric field and warnings from 5). This also triggers the soft capacity warning when it takes the race above 6.

**When the last runner is placed**, go to 6b automatically.

#### 6b. Finish line: check the order (artboard `N6b-CheckOrder`)
- **Prompt:** meta "Heat 4 · drag a handle to move a runner", question "Check the order".
- **OrderRows** (44px): place, wristband, a small "No place" button ("No place for 2033") and the drag handle labelled "Move 2033". Arrow keys also move the focused row. Places renumber on drop. No place takes the runner out of the order: the runners below move up, the removed place loses its time, and the runner joins the not placed rows. It works until the race is saved, before and after Save the order.
- **"2 not placed"** heading, below the order and just above the footer, with a small "+ Runner not on the list" button. Each unplaced runner is a dashed row with two pill buttons, Did not finish and Didn't run (`aria-pressed`), neither chosen at the start.
- **Footer:** display-primary "Save the order". It marks Finishing order done, returns to Races and shows the toast. While any unplaced runner is unanswered it saves nothing, shows the amber callout "Say what happened to 2 runners first." above the rows, and scrolls to the first unanswered row.
- **Back** returns to 6 without losing anything.

#### 7. Timer: enter times (artboard `N7-Timer`)
- Same behaviour as today's time entry.
- **Prompt (compact):** meta "Heat 3 · 5 runners", question "3rd place time?".
- **PlaceTimeGrid**, one slot per place.
  - The number of places is the larger of the runner count and the number of places recorded so far.
  - The current slot is gold with a navy ring; tap any slot to retype it.
  - Over 9 places the grid is compact: 4 across, 44px tall.
- **Time box** (numeric TextField): it shows the time itself, filling from the right as the timer's digits are typed ("13.05"), with the hint "Type the digits on the timer. They fill from the right: 1 2 3 4 shows 12.34." under it.
- **Footer trio:** Previous (named "Previous place" for a screen reader) / No more finishers / Next, on one row. Next is the primary button and takes the free width: the Timer taps it after every time.
- **A wrong time is held** (Fix time / Keep), its WarningCallout directly above the time box, for a time faster than the place before ("Faster than 2nd place") or slower than 1.5 m/s for the race ("Slow for 200m": "The 3rd place time, 3:10.22, looks slow for 200m."). While it waits, the footer says "Fix or keep the 3rd place time first" above its buttons.
- **One time too many.** More times than the race can have (its finishers once Finishing order is done, before that its runners; an emptied place counts) show a WarningCallout above the time box, "3 times for 2 finishers." ("3 times for 2 runners." before the order is done), with one button, "Delete 3rd place time", that deletes the last time. The question reads "One time too many" ("2 times too many") in place of "Every place has a time". A lead working the unsaved race sees the same.
- **A refused time** (seconds over 59, 0.00, faster than 10 m/s for the race) shows in the amber callout under the box, the digits selected so the next digit replaces them; nothing is saved.
- **HeatChips for a timer:** a heat that needs times but isn't current gets a navy ring and a small gold dot.

#### 8. Zone lead (artboard `N8-Lead`)
- **A race not in Results yet only.** For a lead a saved race is its race page (screen 28), which takes this screen's place: from a heat chip, a toast or the Race screen's address, and when the race saves itself while the lead has it open. The record, its pencils and the problems with "It's right" are on the race page.
- **Shell differences**
  - The JobBand reads "Your role is ZONE LEAD" on a `jumping` fill.
  - "⋯" opens a Sheet of race actions: Delete race. The corrections and Re-run are on the saved race's race page.
- **StepStrip becomes tabs:** Runners ✓ / Finishing order ✓ / Times (`role="tablist"`). The selected tab is navy.
- **Each tab is that step's own body,** as the role that owns it works it.
- **No To-check screen.** Issues live on races. On Home, a lead's "Action required" section is the groups with open issues (and those whose medals wait on the lead), and each card shows them as large buttons in the shape of Confirm the medals, in place of its status line: "Decide the tie" opens the tie (the event in Results when there is more than one), "Check Heat 3 · 1 time" that race's page. A race has one button: with more than one kind of problem it counts them, "Check Heat 3 · 2 problems". Two buttons at most, then a line ("1 more") that opens the event in Results. The reason beside a greyed "+ Final" is not shown when one of these buttons says it.
- **Avatar menu:** the avatar is at the top right of Races, the Race screen and every lead screen. It opens a menu with Log out only, for a lead as for a volunteer.
- **The lead's bar:** on a lead's phone, Races, Results, Day setup and each screen below them end with a bar of three tabs (Races, Results, Day setup), below New race on Races. The Race screen has no bar. See "The lead's bar" in [screens.md](screens.md).

### 9. Relays

Relays run in the race flow like Races and Hurdles: a step per role, each step marked done, the race saving itself, Undo on the toast. There is no Submit Race, no hold and no Take over ([ADR 0003](../adr/0003-race-flow-drops-holds.md)); the Runners step of a relay takes taps from anyone ([ADR 0002](../adr/0002-relay-check-in-takes-taps-from-anyone.md)). Anything not named here works as on races. A relay race's entries are teams: "Team 5" with its four children in leg order, the 4th leg being the child the finish line sees cross.

**Relays tab**
- One RaceCard per relay and section ("4x50m Relay · Girl Cubs") with its usual status line ("Heat 1 needs runners") and HeatChips, as on Races. A relay is listed once it has a heat; teams are typed into its heats, so there is no team list, Teams row or teams sheet. A relay with teams typed ahead on an older build but no heats gets no card. With nothing listed: "No relays yet. Tap New relay when a relay lines up."
- The footer holds **+ New relay** (display-primary): New race titled New relay, listing only the relays; it makes the next heat. Several heats of one relay can be open at once.

**Start line on a heat** (TeamCard)
- Like individual check-in: prompt meta "Heat 2 · 2 teams · 7 children here", question "Team 5 · 2nd leg: wristband number?", one number box. Typing a child checks them in: there is no Here per child.
- Above the box, the team being typed as four leg chips in a raised card ("Team 5", "1 of 4"): the leg being typed in `gold`, a typed leg with its wristband, a leg still to come dashed with "-".
- Each leg is checked as at individual check-in, on Next and again on the server at save, in the amber callout under the box:
  - Refused, with **Fix number** only: a child already in this team ("2041 is already in this team.") or in another team of this heat ("2041 is already in Team 3 in this heat. Each child runs for one team.").
  - Warned, with **Fix number** / **Keep**: an unknown number, another section's, a child who ran in another heat of this relay ("2022 already ran in Heat 1, in Team 2."), or a child in a team of another relay. A kept warning is saved with the leg and shows in To check for a lead.
- The footer pairs **That's everyone** and **Next**. Next moves to the next leg; on the 4th leg it reads **Save Team 5** and saves the team, then asks for the next team's 1st leg. With 1-3 legs typed and the box empty, a small **Save Team 5 with 3** under the box saves a short team.
- A part-typed team lives only on its phone: other phones do not see it, a reload loses it, and That's everyone is greyed while one is open.
- The team number is set at save: the prompt's "Team 5" comes from the live read, and if another phone saved Team 5 first this team saves as Team 6, with no refusal. The status line names the number it got: "Team 6 checked in: 2041, 2042, 2043, 2044".
- **Still to run** follows the box when a team is taken off a heat or did not run: each team with its four wristbands ("-" for an empty leg) and **Add**, which puts it in the heat with every child checked in. With none, the section is not shown.
- **In this heat** lists the teams in the heat: "Team 5" with **Take off**, "Runs short · 3 of 4" under the name for a short team (it never blocks the race), then its four leg chips side by side, each with a grip under it. An empty leg reads "-".
- Tapping a leg chip opens the box on that leg: "Change Team 3's 2nd leg", the number in the box, **Cancel** / **Save**. The Save is checked against the team's version: a team someone changed meanwhile is refused, "Aisha Noor changed this a moment ago." with **Show latest**, which puts their number in the box.
- Dragging a grip moves the child to another leg, left or right (arrow keys too). The drop is the team's change with its legs in the new order, every child still checked in. A short team's empty leg drags like a child, so the 4th leg can be a real child. Two drops at once: the second is refused as changed and the phone shows the latest.
- Grips are hidden on a team another phone has open, and on every team while this phone is changing a leg. They stay until the race is saved; a drop after That's everyone keeps Runners done.
- Add on a team already in another heat not yet saved is refused with where it is: "Team 1 is already in Heat 2".
- Every tap (Add, Take off) counts from anyone at once, and the last tap wins. The docked footer holds **That's everyone**, which marks Runners done.

**Start line on a final**
- Prompt meta "Final · 5 of 6 teams here", question "Which teams are here?".
- A card per seeded team (and any team a lead called up or added): "1st fastest · Team 2", then **Here** / **Absent** for the whole team, neither lit at first; tapping a lit mark again clears it. Its four leg chips follow, as on a heat, with no per-child Here. An Absent card is dashed.
- Unless a team is Absent, its leg chips have grips and open the box on that leg, as on a heat: "Change Team 2's 1st leg", **Cancel** / **Save**, the Save checked against the team's version. The team's kept copy in the final takes the new legs, Here or not marked.
- As on a children's final, only teams marked Here run it: the finish line shows no team until the start line marks one Here, and an unmarked or Absent team can't be placed.
- That's everyone with a team unmarked asks first: "Team 4 is not marked. Record them absent?" with Record them absent / Go back.

**Finish line**
- Team tiles (RunnerButton, team tile), two to a row: its 4th leg's wristband "2054" (with no 4th leg, its last leg that has a wristband; "-" with no wristband at all), with no team label: the team number is the lane, and after the line nobody knows the lane. `aria-label="2054 came 1st"` ("no wristband came 1st" for "-").
- The PlacesBoard names a placed team by its 4th leg's wristband, "2054". Prompt meta "Heat 2 · 3 teams · 3 to place", as on races, question "Which team came *1st?*". With no team in it yet: "No team is in this heat yet", on a final "No team is marked Here yet".
- Footer: "No other team crossed the line" and, on a heat, "+ Team not on the list": a sheet of the teams still to run, each with Add ("Add the team whose 4th leg crossed the line. It takes the next place."), never a typed wristband; "Every team is in a heat already." when none is left. A final has no "+ Team not on the list": its teams are its seeds, call-ups and teams added with "+ Team" at the start line.
- **Check the order** rows read the 4th leg's wristband, "2064". A team left over has that number on one line and **Did not finish** / **Didn't run** side by side below; "Say what happened to 2 teams first." until each is answered. Didn't run takes the team off the race, back to still to run.
**Timer**
- As on races, one time per team, to the 4th leg crossing. The prompt meta reads "Heat 2 · time each team's 4th leg" (no finished count). A final has no Times.

**Finals**
- "+ Final" on a relay card is the lead's, behind the same confirm, worded for teams: "Have all Girl Cubs heats run? 3 heats saved. The final takes the fastest 6 teams, and no more heats can be added." Volunteers see "A lead makes the final once every heat has run."

**Zone lead**
- Every step tab shows "Team 5" with its four children in leg order wherever a team appears (Runners chips, Finishing order rows, Times rows, To check callouts; a tie lists each tied team). Relay problems (a team that ran short, a child in two relays, a kept warning, a wrong time) sit on the step they are about, with It's right or the way to settle it. A team that ran short reads "A team ran short".
- "⋯" race actions are a race's, with Correct teams in place of Correct runner list.
- Correct teams is a race-flow screen built on these leg chips (screens.md, 28).

## Soft warning: usual heat size

A heat usually has 6 runners (6 lanes, and the 60m final takes the fastest 6). Warn, don't block.

- **Scope:** heats of Races-type events (60m, 200m, 400m) only. Hurdles, Relays and finals don't show it, though hurdles share the Races tab.
- **Setting:** `usualRunnersPerRace`, default **6**, configurable per event in Day setup if that already supports per-event settings. Otherwise use a constant.
- **Trigger:**
  - On the start line, when the runner count reaches the usual number (the 6th wristband is added).
  - Again at the finish line when "+ Runner not on the list" takes the count above it.
  - Only once per race per person. Never at the 7th, 8th…
- **UI:** a WarningCallout under the chips, with `role="status"` (not `alert`; it isn't an error).
  - Copy: "That's 6 runners, the usual number for a heat. Tap That's everyone, or add more if this heat really has more."
  - Actions: primary "That's everyone", secondary "Add another runner". The field stays usable; typing a number counts as "Add another".
- **After the warning:** the prompt meta keeps saying it in words ("Heat 5 · 7 runners · more than usual").
  - The lead view shows a StatusTag "More than usual" on the Runners tab.
  - It is **not** a lead issue and doesn't appear in Action required.
- **Finals:** no size callout. A final is created with the fastest 6, and "+ Runner" and "+ Team" show only while a place is free, so its start line never goes above 6; its finish line has no "+ Runner not on the list".

## New components

Build these in `components/bundle.css` alongside the existing ones, using only tokens. Each gets a README and preview in the design system. The mockups show exact sizes; the values below are the rules.

| Component | Spec |
|---|---|
| **NeedsBand** | A full-width line directly below the JobBand on a race, for every role: what the race still needs to reach Results. A missing detail first ("Not in Results yet: 6th place has no time."), else the first done button not tapped and its role ("Not in Results yet. Finish line: tap Save the order."), and "In Results." with a `throwing-ink` check once saved. 13px/700 `navy` on `card`, one line at 360px for the done-button sentences. `aria-live="polite"`; not tappable. It replaces the lead's finishers-and-times line on a race not yet saved. |
| **JobBand** | A full-width button directly below the app bar on Races and on a race: "Your role is FINISH LINE" (the job in `display` capitals from CSS, 22px; "Your role is" 16px/800), job icon and chevron-down 20px, `navy` on the job's colour, `size-touch` tall. Start line `running`, Finish line `challenge`, Timer `gold`, Zone lead `jumping` (the JobCard job colours). `aria-label="Your role is Timer. Change job"`. Opens the job sheet, "What's your job today?". |
| **EventTabs** | 2-column segmented control (Races, Relays) on `card` with `shadow-card` and `radius-tab`, 4px inset. Each tab is a link 44px tall, `radius-md`-ish (10px), Saira italic caps 18px. The current tab is a `navy` fill with `on-navy` text and `aria-current="page"`. |
| **RaceCard** | `card`, `shadow-card`, `radius-xl`, padding 12/14. Title in `display-card`; code tag; status line in `meta` + `ink-muted`; HeatChips row. |
| **HeatChips** | An `<ol>` of chips, minimum 52 × 44, `radius-md`, Saira 18px "H1". States are set by the **viewer's step**:<br>• Done: `navy` + tick.<br>• Ready for me: `gold` (on Home).<br>• Current race: `gold` + 2px `navy` ring.<br>• Ready but not current: `card` + 2px `navy` ring + gold dot.<br>• Waiting: `card` + 2px `line`.<br>• Add: 44px dashed `line-strong` with a plus.<br>• Create final: dashed `navy` "+ Final".<br>Every chip's `aria-label` says its state in words ("Heat 3, needs times"). |
| **StepStrip** | 3-column grid of cells at least 48px tall, `radius-md`. Label 13px/800, status 12px.<br>• Mine: `card` + 2px `navy` ring, status starts "You ·".<br>• Others: 1.5px `line` ring; a done step adds a `throwing-ink` tick.<br>Read-only `<li>`s for volunteers; `role="tab"` buttons for leads (selected: `navy` fill, `on-navy` text). |
| **PlacesBoard** | 4-column grid of 44px slots, 10px radius.<br>• Placed: `navy`, gold Saira ordinal + 16px/800 wristband; a button to change it.<br>• Current: `gold` + 2px `navy` ring, "3RD ?".<br>• Empty: 1.5px dashed `line-strong`, `ink-muted`. |
| **RunnerButton** | Compact runner tile: 3-column grid, 72px tall, radius 36/36/12/12 (a shallow arch), `card`, `shadow-tile`, Saira 900 34px tabular. On press, move down 4px and drop to `shadow-card`. `aria-label="2032 came 3rd"`. This **replaces** the 150px RunnerTile on the finish line. |
| **OrderRow** | 44px row, grid `44px 1fr 44px`: Saira ordinal, wristband 18px/800, a drag handle button. `card` + `shadow-card`; while dragging, `shadow-raised`. An unplaced row is dashed `line-strong`, with a DNF StatusTag. |
| **Toast** | Fixed just above whatever is fixed at the foot of the screen (an open sheet, a docked button such as New race, the lead's bar), so it never covers a button; it may cover the "Updated at" line. `navy`, `shadow-raised`. A centred pill as wide as its words (`radius-pill`), 36px tall alone and 44px with a button; a line that wraps to two rows makes it a rounded box (`radius-lg`). Gold tick + 14px/700 message + a gold "Undo" button at least 44px. `role="status"`. 3 seconds, paused while focused; fades and rises in and fades out (150 ms each way), no animation under reduced motion. The "changed since" variant swaps Undo for "Open race" and the message for "Tom Barker changed this" |
| **TeamCard** | A relay team at the start line. Head row (at least 44px): "Team 5" 18px/800 `navy`, a 13px/700 `warn-ink` note ("Runs short · 3 of 4"), then a small Button Take off at the end. On a heat and on a final its legs are four leg chips side by side (variant A): each 44px tall, `card` with a 2px `line` border and `radius-md`, "1st" 12px/700 `ink-muted` over the wristband ("-" dashed for an empty leg), with a grip under it. On a final the whole card is one `card` with "1st fastest · " before the name and Here / Absent pills in the head; an Absent card is dashed `line-strong`. A dragged leg lifts with `shadow-raised`. |
| **RunnerButton, team tile** | The relay variant of RunnerButton: 2 columns, at least 104px tall, one line (32px), its 4th leg's wristband "2054" with no team label. `aria-label="2054 came 1st"`. |

Update existing READMEs where the new flow changes them:
- RunnerTile: superseded by RunnerButton.
- PlaceTrail: superseded by PlacesBoard.
- JobCard: now used only on Join and the role sheet, as radio cards.
- Breadcrumb: no longer used on race screens.
- ActionFooter: Updated-at line dropped on volunteer race screens.

## What happens to today's screens

| Old screen(s) | New home |
|---|---|
| 1 Join | Join (adds the job choice) |
| 2 Home: choose your job | Races (Home); the job lives in the JobBand |
| 3-4, 10, 16 Pick event / section / race | Races list + HeatChips + New race sheet |
| 5-8 Check-in steps | Race · Start line |
| 9 Saved confirmation | Toast with Undo on Races |
| 11-14 Finishing order steps | Race · Finish line (PlacesBoard + RunnerButtons) |
| 15 Check the order | Race · Finish line · check the order |
| 17-19 Times steps | Race · Timer |
| 20-21 Become a zone lead / lead home | The Zone lead row in the role sheet; Races as lead |
| 22-23 Dashboard / To check | Removed: issues show on race cards and in the lead's race tabs |
| 24, 27, 28 Settle tie, runner actions, race detail | The "⋯" race actions sheet and the lead tabs |
| 25-26 Results, leaderboard | Unchanged; reached from the lead's bar |
| 29 Heats complete | Removed: a lead makes the final with "+ Final" on the card, after a confirm |
| 30-32 Day setup | Unchanged; reached from the lead's bar |
| Relay race screen (holds, Take over, Submit Race), the Teams screen and the teams sheet | Relays tab in the race flow, with each team typed into its heat (see "9. Relays") |

## Build order

Ship each milestone behind the existing app; each one is usable on its own.

1. **Data and routes.**
   - Event groups, races with heat numbers (unique per group), derived step status, and the per-person role.
   - The `/races` and `/races/:raceId` routes.
   - *Done when:* the API returns every group with its races and step statuses for a given role.
2. **Races (Home) and New race.**
   - EventTabs, RaceCard, HeatChips, sections and ordering, the New race sheet, the duplicate-heat guard, the empty states.
   - *Done when:* two phones creating "Girl Cubs heat 5" at once end up with one race.
3. **Race shell and the role sheet.**
   - App bar, HeatChips with swipe, StepStrip with live updates, JobBand, Switch job.
   - *Done when:* switching role on a race swaps the body without leaving the race.
4. **Start line body**, with the existing warnings and the 6-runner soft warning.
5. **Finish line body and check the order.**
   - PlacesBoard, RunnerButtons, auto-advance to review, OrderRows with keyboard moves, DNF toggles, save.
   - *Done when:* a 12-runner heat can be fully placed and saved on a 390 × 844 screen with no horizontal scroll.
6. **Timer body**, moved onto the shell. Behaviour unchanged.
7. **Zone lead.**
   - Tabs, editable steps, the "⋯" actions, the avatar menu, Action required for leads. A saved race's problems are on its race page, each with "It's right" where it can be accepted.
   - Remove the Dashboard and To-check screens.
8. **Finals:** "+ Final" on the card and in the sheet, the fastest 6 pre-filled, the tie block.
9. **Toast with Undo**, and removal of the Saved screen.
10. **Design system update:** the new component CSS, READMEs and previews; rewrite screens.md for the new flow.

## Checks before calling it done

- **Each role on a phone (390 × 844)** can do their step on a 6-runner and a 12-runner heat without scrolling past the footer, and every target is at least 44px.
- **Two volunteers at once:** a finish-line phone and a timer phone work on the same heat at the same time. Both saves land, and the lead's Times tab shows wristband + time joined by place.
- **Accessibility:** the WCAG checks in [accessibility.md](accessibility.md) pass on every new component. In particular, every HeatChip and StepStrip state is readable in words without colour.
- **Soft warning:** shows once at the 6th runner on a Races-type heat, never on Hurdles, and never blocks. It reappears for a 7th runner added at the finish line only if it hasn't been shown to that person on that race.
- **Undo:** each step's save can be undone from the toast. It restores exactly the person's own change and leaves no orphaned data. If someone else edited the same step in between, the toast offers "Open race" instead, and nothing is undone.

## Decisions already made

1. **Heat naming is the same for every event type.** All runs are "Heat *n*" (chips "H1"), including 200m and 400m.
2. **The 6-runner soft warning applies to the Races tab only** (60m, 200m, 400m), with 6 as the default for all of them.
3. **Undo reverses only the person's own, local save**, and steps aside if someone else has changed the same step since.
4. **Heat numbers follow the live heats** (#239). The next heat, and the "Heat N is next" check behind "+", is the highest heat number not in Deleted races + 1, or 1, so deleting the newest heat frees its number; a deleted middle heat leaves its gap. Finals follow the same rule, so a final made after a deleted final is "Final". A re-run keeps the number of the race it replaces. A restored race whose number a live race now has comes back with the next number, and Notes say so ("Asem restored Heat 1 as Heat 2"). A number is unique among an event group's live races only.
