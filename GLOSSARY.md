# MSF Olympics Running Zone

The running events of the MSF (Muslim Scout Fellowship) Olympics, where volunteers run races and record who finished where, and the scoring team turns results into finalists and medals.

## Language

### Competition

**Olympics day**:
One independent competition day with its own wristbands, events and results; nothing carries over between days. 2026 has three: South day 1, South day 2 and North. A day is labelled by Year, Region (North, South or National) and Day number, set under This day in Day setup.
_Avoid_: Event day, session

**Day export**:
The Excel file of an Olympics day's results (running and jumping), laid out the way the scoring team uses, and the lasting record of that day. Its Input - Running sheet and its last sheet, Input - Jumping, have the same columns, one row per event with its medals. Its Day details tab names the day (Year, Region, Day) and who downloaded it when. Once an event's medals are confirmed, its Final tab (the Heats tab on a timed event or results without a final) shows the Day export line: the 1st, 2nd and 3rd its Input - Running row holds ("1st 2014 · 2nd 2003 · 3rd 2021", on a relay "1st Team 3 · 2nd Team 1 · 3rd Team 2"). A Jumping Zone event shows it on its own Results screen.
_Avoid_: Backup, archive, dump

**Added mark**:
The scoring team's shared mark, on an event whose medals are confirmed, that those medals are in the scoring database: "Mark as added" sets it and "Take off Added mark" removes it. Every lead's phone shows "Added by" the lead's name and the time, on the event's results, and the event sits under Added in the Results list instead of To add. If the medals are corrected, or reopened and confirmed again, the event reads "Changed since added" and sits under To add until marked again, whether or not the places turn out the same: the scoring database may hold the old ones. The Day export's Input - Running and Input - Jumping sheets show "Yes" in their Added column. Setting or removing the mark by hand is an audit note; reopening the medals is its own audit note and leaves the mark as Changed since added.
_Avoid_: Uploaded, imported, sent

**Running Zone**:
The area of an Olympics day where all running events take place.
_Avoid_: Race section, running section

**Jumping Zone**:
The area of an Olympics day where the jumping events (J1 to J12: Speed Bounce, Long Jump, High Jump) take place. A phone works one zone at a time: Join asks which, and a lead can switch it from the job sheet. Every event belongs to a zone and has a measure: a time (running), a count of jumps, a distance in cm or a cleared height in cm. A jumping event has no heats or final: its Results screen ranks the children by their best (the highest wins), a lead settles any tie that touches 1st, 2nd or 3rd by putting the tied children in order with a comment, then confirms the medals and marks them Added, as for a timed running event.
_Avoid_: Jump section, field events

**Beta**:
The strip every Jumping Zone screen carries while the zone is new: "Jumping Zone is in beta. Tell a lead if something looks wrong." It says the zone's screens are still being proven, and is never used for a test build (the Test build avoids it).
_Avoid_: Preview, experimental

**Recorder**:
The Jumping Zone's one volunteer job: typing each child's tries. Running's volunteer jobs are the Start line, the Finish line and the Timer.
_Avoid_: Scorer, judge, marker

**Bar** (High Jump):
The height a High Jump event's children are jumping now, in whole cm. The Recorder sets it first, taps Cleared or Failed for each child's try, and raises it once every child still in has cleared it; it never goes down. A child is out after 2 fails in a row (a clear starts the count again), and their best is the highest height they cleared. Each child's tries show on the event's list as chips (115 ✓, 120 ✗ ✗); a Recorder can take back a child's last try while it is at the bar now, and an older one is a lead's to change: a lead's Change on a child flips or takes back any try, with a comment and an audit note, and the server works out who is out again. Once a lead confirms an event's medals, recording stops until they reopen them; a lead's correction that would open a tie for a medal place is refused until then.
_Avoid_: Level, rung, ladder

**Try**:
One jump a child makes at a Speed Bounce or Long Jump event, recorded as a count of jumps, a distance in cm, or a Foul. Each child has 2 tries and the best try counts; the highest best try wins, and the top 3 are shown live as tries come in. A recorder types the wristband number, then each try; a lead can correct a try, which leaves an audit note.
_Avoid_: Attempt

**Foul**:
A try recorded with no value, because the child fouled: it uses up the try and counts for nothing. A child with two fouls has no mark and no place.
_Avoid_: Fault, miss

**Section**:
The competition category a child competes in: Boy Beavers, Girl Beavers, Boy Cubs, Girl Cubs, Boy Scouts or Girl Scouts.
_Avoid_: Age group, category, division

**Event**:
One running competition for one section, such as 60m for Girl Cubs. Races shows each as a card with its races (the race flow plan calls it an event group).
_Avoid_: Competition, discipline

**Event code**:
The scoring team's identifier for an event (R1, R2, ...). It shows only in the Zone lead role; volunteers never see it.
_Avoid_: Event ID, event number

**Event format**:
How an event decides its medals: either heats then a final (60m and relays), unless a zone lead calls results without a final; or timed, where the fastest times across all its races win (60m hurdles, 200m, 400m). Those are the defaults: a lead can switch any event, relays too, from its chip on Events until its final is made or its medals are decided, and the races already run keep their times. Switch all events to Timed (or back to Heats then final) on Events does it for every event not yet locked, in one save; the chips still switch one event.
_Avoid_: Race type

**Event type**:
What kind of event it is: Races, Hurdles or Relays. It is stored with the event, never read from its name: a new day's events come with theirs, and a lead adding an event chooses Races or Hurdles. Relays are the relay events. (An event's distance, for a time's limits, is the one thing read from its name: "60m Hurdles" is 60 m, "4x100m Relay" 400 m.) Home's tab follows from it: races and hurdles events are on the Races tab, relays on Relays. Hurdles skip the usual heat size note.
_Avoid_: Category, kind

**Relay**:
An event run by relay teams instead of single children: the 4x50m Relay for Beavers and Cubs and the 4x100m Relay for Scouts. Like the 60m it has heats then a final, and every child of a medal-winning team gets the team's medal.
_Avoid_: Relay race (a race is one run), team event

### Races

**Race**:
One run of one event: one or more children or relay teams who line up and run together, with no upper limit. Heats and finals are both races.
_Avoid_: Run, round

**Heat**:
A race of an event that is not its final, formed at the start line from whoever is there, numbered Heat 1, Heat 2 and so on. Every event type names its runs this way, with or without a final, including a 200m or 400m decided by time alone (race-flow.md decision 1).
_Avoid_: Qualifier, preliminary

**Final**:
The single deciding race of an event that has heats, unless a zone lead calls results without a final. It starts with the 6 qualifiers from the heats. Until it starts, its start line can fill a free place with a call-up, an Added runner or an Added team, and can give a finalist's place to another child (a Replaced runner); each change but a call-up asks for a Reason. Once it is saved, only a lead changes who ran, with Correct runner list or Correct teams and a comment; a child added that way reads "Added at the finish". Only a lead makes it, after confirming that every heat has run; making it completes the heats, so no more heats can be added (a final made too early is undone by reopening the heats in Results).
_Avoid_: Final heat, medal race

**Finals line-up**:
The 6 qualifiers for a final, fastest heat time first, produced when a lead makes the final with + Final. Runners added to the final afterwards are not part of the line-up.
_Avoid_: Finalists list, running heats sheet, start list

**Update the line-up**:
The Final tab's one button after a heat fix (a disqualification, or a fixed time, order or wristband) changes who is in the fastest 6 of a final already made. Its callout names who leaves and who joins; the button removes the leavers (with their Here or Absent mark) and adds the joiners with no mark. Finalists who stay keep their marks, and a runner called up stays while their heat result still ranks. It is offered until the final's finishing order is recorded, and writes an audit note.
_Avoid_: Refresh the final, remake the final

**Fix the finishing order**:
The button on a heat's Correct number when the new number is already in that heat (two children's times mixed up). It opens a sheet that swaps the two children's places, each taking the other's time, and writes an audit note; both need a place. The Final tab then offers Update the line-up if the fastest 6 changed.
_Avoid_: Swap numbers, swap times

**Results without a final**:
A zone lead's call, on an event with heats, to award its medals to the 3 fastest heat times instead of running its final.
_Avoid_: Skip final, cancel final, no final, heat-time medals

**Absent finalist**:
A child (or relay team) in a final's line-up who is not at the start line when the final is checked in. They keep their heat result but get no final place, and the Start line or a lead can fill the place with a call-up, an Added runner or an Added team. A final's check-in starts with every finalist unmarked; each is marked Here or Absent, and That's everyone asks before recording the unmarked absent. Only those Here run the final; an Added runner or Added team is Here at once, and one marked Absent (a wrong add) frees its place again, its audit note kept. A relay team is Absent as a whole.
_Avoid_: Didn't run, no-show, scratched

**Call-up**:
Bringing the next-ranked heat runner or relay team (7th, then 8th) into a final in place of an absent finalist, while a place is free: a finalist is Absent and fewer than 6 entries are not Absent. "Call up next fastest" shows only then. Anyone signed in can do it: the Start line or a lead at the final's check-in ("Call up next fastest: 2011 (7th)"), or a lead on the Final tab. The entry called up is Here at once. It needs no Reason. Only the next-ranked entry can be called up; without a call-up, an Added runner or an Added team, the final runs short.
_Avoid_: Reserve, substitute, wildcard

**Added runner**:
A child put into a final at its start line with "+ Runner" while a place is free: a finalist is Absent and fewer than 6 entries are not Absent (an entry not yet marked takes a place). Any wristband number can be added, with a Reason, until the final starts. The child is Here at once, last in the list with no seed, and the Finals sheet of the Day export shows "Added". A tap on an Added runner corrects the number in place: still one Added row, with an audit note such as "corrected 2050 to 2052 (Final) - Wrong number". A child a lead adds to a saved final with Correct runner list is not an Added runner: it reads "Added at the finish".
_Avoid_: Extra runner, late entry, guest runner

**Added team**:
A relay team put into a final at its start line with "+ Team" while a place is free (the same rule as an Added runner), with a Reason, until the final starts. The volunteer types one child's wristband number: the relay's team that holds it joins whole, and a number in no team opens the new team view, whose team then joins. The team is Here at once, and the Finals sheet shows its four children as "Added". A team a lead adds to a saved final with Correct teams is not an Added team.
_Avoid_: Extra team, late team

**Replaced runner**:
A qualified finalist, Here or not marked, whose place at an individual final's start line goes to another child: a tap on the finalist, the new wristband number, then a Reason. No free place is needed. The finalist stays in the list as Absent ("Absent; Qualifier" on the Finals sheet) and the new child is an Added runner, whose "Replaces" cell names the finalist as a call-up's does ("2006 (seed 6)"). On a relay final a tap on one leg replaces that child only, also with a Reason: the team stays a Qualifier, and the Finals sheet shows the new wristband number with the heat's in "Original heat wristband".
_Avoid_: Swapped runner, substituted runner

**Reason**:
Why a final's runners or teams were changed by hand, chosen with one tap under "Why the change?": Did not want to run, Hurt, Not found, Wrong number or Other, with words under "More (optional)" that Other needs. It is asked for each Added runner, Added team and Replaced runner (a relay leg too) at the start line, and for a lead's Correct number on a final; Wrong number is offered only on a replace and on Correct number, not on an add. The Reason ends the change's audit note ("replaced 2006 with 2051 (Final) - Hurt"), so it shows in the runner's Notes, the event's Notes tab, the Day export's Note column and its Audit notes sheet. A call-up and every change on a heat have none. It is not a disqualification's reason.
_Avoid_: Justification, excuse

**Check-in**:
Recording, at the start line and before the whistle, which children or relay teams are running in a race. On a relay heat, anyone on the start line puts in the teams that run; every child of a team in the heat is checked in, with no Here per child.
_Avoid_: Registration, sign-in, line-up, tick

**Take off**:
Taking a relay team back out of a heat at check-in. The team is still to run again.
_Avoid_: Untick, remove, drop

**Relay team**:
Four children who run one relay together, known as Team 1, Team 2 and so on within their relay, with their wristband numbers in leg order. A team is made only by typing it into a heat at its start line, leg by leg. Teams are numbered within the relay in the order they are saved, across heats, and never renumbered. A team belongs to its relay, not to a race; each race keeps the four children who actually ran in it.
_Avoid_: Squad, relay entry, team registration

**Leg**:
One child's part of a relay race. A team's wristband numbers are in leg order: the first runs the 1st leg, and the fourth crosses the finish line.
_Avoid_: Runner 1-4, lap, stage

**Still to run**:
A relay team that no race of its relay holds, apart from deleted races: a team taken off a heat, or one that did not run. They are listed under the number box at a heat's check-in, each with its number and Add, which puts the team in the heat with every child checked in. Teams typed ahead on a day saved before teams were made in the heat are still to run too.
_Avoid_: Pool, waiting teams, unassigned

**Deleted race**:
A race removed from an event's results but kept so it can be restored, for example one created by mistake. Heat numbers follow the live races only: deleting the newest heat frees its number for the next heat, and a deleted race may share its number with a live one. A restored race whose number a live race now has comes back with the next number. In Results, an event's tabs are Heats, Final (only where the event has one) and Notes: Heats has the scoreboard, then a row for each heat under a Heats heading, then the deleted races, which show only when the event has one; the final's own row is on the Final tab.
_Avoid_: Cancelled race, deleted game, void race

**Saved race**:
A race whose results count: every step is done and nothing blocks it, so it saved itself. The screens say it is "In Results", and "Not in Results yet" until then, never "not saved": every tap is saved. Only saved races reach results, To check and the day export, and only a lead can change one.
_Avoid_: Finished race, complete race, closed race

**Finishing order**:
The order in which a race's children crossed the line, recorded as wristband numbers from 1st to last; on a relay, the teams in the order their 4th leg crossed. It gives each child who finished their place in the race.
_Avoid_: Results, placings, positions list

**Time**:
How long a place in a race took, to a hundredth of a second, read from the photo finish in place order. A child's time is the time of the place the finishing order gives them, so a new finishing order re-pairs them. A place removed from the finishing order (its child taken off the race, given No place, Did not finish or Didn't run, or the place left empty when the Finish line taps "Nobody else crossed the line") loses its time, and the times below move up with their children, so no child takes another child's time. A place the Finish line only empties keeps its time, for the child who takes it next. A race not yet saved can still hold one time too many (a time typed for a child who then did not finish without ever having a place): the Timer's screen says "3 times for 2 finishers." and "Delete 3rd place time" deletes the last time, so the race can save. A relay team has one time, from the start until its 4th leg crosses the line.
_Avoid_: Result, score, split

**Tie**:
Two or more children (or relay teams) of the same event with exactly the same time from different races. Equal times within one race are not a tie: the finishing order separates them.
_Avoid_: Dead heat, draw

**Run-off**:
A short extra run between tied children, held at the zone lead's call, whose order breaks the tie. It is not a race: the zone lead records its outcome against the tie.
_Avoid_: Tie-break race, decider

**Re-run**:
Running a whole race again with the same children because its record can't be trusted or recovered, called by the zone lead as a last resort. The first race becomes a deleted race that cannot be restored, and the re-run is a new race of the same event with the first race's number (the re-run of Heat 2 is Heat 2). It is not a run-off.
_Avoid_: Rerace, restart, repeat race

**Disqualification**:
The zone lead's ruling, with a reason, that a child (or relay team) is out of an event's ranking because of something they did in a race, such as two false starts or obstruction. The child stays shown in the race.
_Avoid_: DQ, ban, removal

**Did not finish**:
A child (or relay team) who started a race but did not cross the line, for example after a fall or a lost baton. They stay in the race with no time and no place.
_Avoid_: DNF, retired, dropped out

**Didn't run**:
A child (or relay team) who was checked in to a race but never started it. They are taken off that race, so they can still run in a later race of the event; a relay team goes back to its relay's teams still to run. A finalist missing before a final starts is an absent finalist instead.
_Avoid_: DNS, no-show, absent, scratched

**No finisher**:
A place at the bottom of a saved race's times that no child holds, marked by a lead when a correction leaves more times than finishers. It names no child: who did not finish or didn't run comes from the finishing order, and the race counts once both agree on how many finished. Volunteers never mark it, since every place in the finishing order needs a time.
_Avoid_: Blank time, empty place, DNF time

**Wrong time**:
A time that looks wrong for its race: a later place faster than an earlier one, or slower than 1.5 m/s for the event's distance (over 40.00 for 60m), as a doubled digit makes it. It is saved, shown in amber wherever times appear, and held: the Timer moves on only once it is retyped (Fix time) or kept as typed (Keep). A kept faster time goes to To check for a lead; a kept slow time does not.
_Avoid_: Error, invalid time, bad time

**Refused time**:
A time the time box does not take, because it cannot be a time for the race: seconds over 59 ("1:92.34"), 0.00, or faster than 10 m/s for the event's distance (under 6.00 for 60m). The refusal shows in the amber callout under the box, with the digits selected so the next digit replaces them, and nothing is saved. The server refuses a too-fast time too.
_Avoid_: Rejected time, impossible time

**Audit note**:
A record kept against an event of a change to its results or to a final's runners, such as a lead settling a tie or a disqualification, or a call-up, add or replace at a final's start line: what, who, when, and any comment (on an add or replace, its Reason).
_Avoid_: Log entry, comment, history

**Warning**:
A note attached to a child in a race when their wristband number looks wrong for it: a number no section uses, a number from another section, a child who already ran in this event, or a child who is also in another relay's team. It never stops the child running; the zone lead checks it, corrects the number or disqualifies.
_Avoid_: Error, alert, validation failure

**Notes**:
What the runner sheet shows about one child or relay team in one race: its warnings, and any addition at the finish, each with who settled it (checked by a lead, settled by disqualification, or not checked yet), then the audit notes about that child or their whole race, oldest first. The Day export's Note column comes from the same notes.
_Avoid_: Participant notes, comments, history

### People

**Wristband number**:
The number on a child's wristband, which identifies them for the whole of one Olympics day and is reused on other days. Its range shows the section, except Beaver boys from Beaver girls.
_Avoid_: Competitor number, attendee number, bib number

**Volunteer**:
A person helping in the Running Zone (running races) or the Jumping Zone (recording jumps), often an Explorer aged 16 to 18.
_Avoid_: Official, marshal, operator

**Zone lead**:
The volunteer in charge of a zone on the day, who settles disputes and exceptions. One lead code leads both zones, and a lead switches zone in the job sheet. More than one person can act as zone lead. Every zone lead is a lead.
_Avoid_: Admin, race manager, supervisor

**Lead**:
Anyone who typed today's lead code (or the owner password), trusted with everything beyond the jobs: the live leaderboard, making rulings on a race's problems, and Day setup. Every lead can do everything. Zone leads are leads, and so are scoring team members.
_Avoid_: Admin, organiser, superuser

**Avatar menu**:
What the avatar opens, at the top right of Races, the Race screen and every lead screen: Log out only, for a lead as for a volunteer. A lead reaches Results and Day setup by the lead's bar. It replaced the Dashboard and the Your profile screen.
_Avoid_: Lead menu, Your details, Your profile, Dashboard, admin panel

**Lead's bar**:
The bar at the bottom of every lead screen on a lead's phone: Races, Results, Day setup and each screen below them (an event, a race page, Deleted races, the Day setup screens). Its three tabs are Races, Results and Day setup. The lit tab is the tab the lead came from: a race page opened from Races lights Races, and the same race page opened from Results lights Results. A screen opened with no history lights the tab it belongs under. One tap on a different tab opens that tab's first screen. On Races the bar sits below New race; on a deeper screen it sits below the footer button. The Race screen has no bar. A deeper lead screen keeps its back arrow; Results and Day setup have no back arrow. A lead in a volunteer role keeps the bar; a volunteer's phone never shows it.
_Avoid_: Lead menu, tab bar, bottom menu

**Log out**:
Ending the session on this phone, at once with no confirmation. The phone keeps its listed names and shows Join.
_Avoid_: Sign out

**To check**:
The race problems that need a lead to decide, such as a tie, a warning or a kept wrong time. They sit on their race: a lead's Action required lists the event cards with one, with a large button per race that has a problem on its card ("Check Heat 1 · 1 time" opens that race's page; "Check Heat 1 · 2 problems" when the race has more than one kind) and one for its ties ("Decide the tie" opens the tie); two buttons at most, then a line such as "1 more" that opens the event in Results. On the event in Results each problem's button is "Check Heat 1", or "Decide the tie". A saved race's problems show at the top of its race page, above the record: each has It's right when a lead can accept it, and a button that opens the correction that fits it (Decide the tie for a tie). The row a problem is about is amber, with its reason. There is no list screen.
_Avoid_: Needs you, inbox, alerts

**Action required**:
A lead's first section of Races and of Results: the events with something To check or whose medals wait on their Confirm the medals. One rule decides it for both screens. The cards are the same as anywhere else on Races; on Results the sections after it are Running, Final to run, To add and Added (the events whose medals are decided, split by the Added mark), then the events with no races under one closed line, "Not started (26)".
_Avoid_: Ready for you (a volunteer's first section), Action needed

**Final to run**:
A section of Results: the heats events whose heats are complete and whose medals are not yet decided, with the final made, waiting or running. An event in Action required stays there until its problem or medals are settled. Its cards keep their Running words, with a gold ring instead of a navy one.
_Avoid_: Finals, final stage

**Ready for you**:
A volunteer's first section of Races: the events with a race whose step for your role can be worked on now.
_Avoid_: Action required (a lead's first section), my races, to do, inbox

**Scoring team**:
The people outside the Running Zone who keep the Olympics scoring workbook and check eligibility. It is not a role: they sign in as leads, like the zone leads.
_Avoid_: Scorers, results team, admin team

**Olympics password**:
The one password for the whole Olympics that lets a phone in, the same on every Olympics day. A phone types it once and stays in until a lead changes it or someone logs out on that phone. It replaces the day code. Volunteers see it as "Password" on Join; only a lead's Day setup calls it the Olympics password.
_Avoid_: Day code, event password, PIN, access code

**Profile**:
A person's lasting identity in the app, made once with their full name and kept across Olympics days. Each phone shows only the profiles made on it. A profile's role (volunteer or lead) starts again as volunteer on each new Olympics day. No two profiles share a full name, so a name is one person across the whole Olympics. Someone whose profile is on another phone gets it back by tapping That's me at Join, once they have typed the password; it moves at once and the old phone forgets it. A profile is never renamed, and removing it from a phone only forgets it there.
_Avoid_: Account, user, login

**That's me**:
Join's answer to "Is this you on a new phone?", asked when the name typed belongs to a profile held on another phone. It moves that profile to this phone at once, with no lead to wait for, and the old phone forgets the name on its next request (ADR 0006). "No, I'm someone else" asks for a middle name or initial instead.
_Avoid_: Claim profile, transfer

**Signed in**:
A profile using the app on the current Olympics day, with its role for that day. The list of them is Signed in today, a row of Day setup and its own screen, where a lead can change anyone else's role or sign them out, though nobody can make the owner a volunteer.
_Avoid_: Joined phone, logged in, online, Phones

**Lead code**:
The secret a person types to make their profile a lead for the current Olympics day: with their full name before signing in, or on its own once signed in. Holding it is trust enough to make a new profile; a name already taken by a profile on another phone gets That's me at Join, as with the Olympics password. Making a new lead code turns every other lead back into a volunteer, except whoever made it and the owner.
_Avoid_: Admin password, lead PIN

**Owner password**:
The app owner's master password, typed where the Olympics password goes, that makes the person a lead marked as the owner, whom nobody can make a volunteer. It never changes, so the owner can always get back in after the Olympics password changes, and it never clears an Olympics day by itself.
_Avoid_: Admin password, master code

**Owner**:
The lead who signed in with the owner password. Nobody can make the owner a volunteer, and making a new lead code keeps them a lead. It is not a role: the owner is a lead.
_Avoid_: Admin, super lead

**Races**:
Home: the event cards of one tab in Ready for you (a lead's Action required), In progress and Done, each section in the day's programme, each card with its heat chips. There are two tabs: Races holds races and hurdles events (60m, 60m Hurdles, 200m, 400m), Relays the relays; a hurdles card is told apart by its event name only. An event reaches Done once its medals are decided (a lead's Event complete, Final complete or Results without a final); until then it stays in progress, even with every race saved. The Relays tab works the same way: a relay is listed once it has a heat, and its teams are typed into its heats. For a lead, the heat chip of a saved race opens its race page; every other chip opens the Race screen. New race on Races is one list of the races and hurdles events in the day's programme, and makes the next heat, or for a lead the final. On Relays, New relay lists only the relays.
_Avoid_: Event list, dashboard

**Race**, as a screen:
One race of the race flow (/races/:raceId): its event's heat chips, its steps, and only the body for your role. A lead sees every step as tabs, on a race not in Results yet only: a lead's saved race is its race page.
_Avoid_: Job screen

**Race page**:
A lead's one page for a race in Results (/results/:code/races/:raceId): its To check problems on top, the current record with places, wristbands and times together, Saved versions (who saved each step), and one button for the corrections. It has no steps and no heat chips. For a lead a saved race always opens as its race page: from a heat chip on Races or on another heat's Race screen, from a toast, and from its Race screen address. The race page takes the Race screen's place, so Back returns to where the lead came from. The Race screen a lead has open changes to it when the race saves itself; Undo on the saved toast brings the Race screen back at that step. A deleted race opens as its race page too. A volunteer never sees it.

**Step**:
One part of a race as the race flow works it: Runners (check-in), Finishing order or Times. A final has no Times. Each step is done when marked (That's everyone, Save the order, No more finishers, or the last place's time); a race whose steps are all done and agree is saved by itself. Steps never wait for each other: times are by place, the finishing order by wristband. On a lead's Race screen each step names the last person who typed in it, or else up to three of the people who have its role today and a count of the rest ("+2"). On the Race screen one band below the job band tells every role what the race still needs to reach Results and which role taps it ("Not in Results yet: 6th place has no time.", "Not in Results yet. Finish line: tap Save the order."), and says "In Results." once the race is saved.
_Avoid_: Job, stage (an event's), Positions

**Role**:
The step a person does on every race, chosen on their phone for the day: Start line (Runners), Finish line (Finishing order), Timer (Times), or Zone lead, who sees every step. In the Jumping Zone the one volunteer job is Recorder (the app keeps it apart from a Role: it has no race step), which Join sets with the zone, asking no job question. Chosen on Join (or, when signing in by a name under Welcome back, on the job cards that follow) and switched from the job band (the full-width band below the top bar on Races and the Race screen, "Your role is FINISH LINE", one colour per role); Zone lead needs the lead code once per day. The screens call it a job on purpose ("What's your job today?", Switch job). The phone reports it to the server on Join and on every switch, so Signed in today shows a lead each person's role; it is the last one reported, cleared on Log out and on a new Olympics day, and it limits nothing (ADR 0007).
_Avoid_: station, position

**Job band**:
The full-width band below the top bar on Races and the Race screen that names the person's role, "Your role is FINISH LINE", in one colour per role. Tapping it changes the role, except a Jumping Zone volunteer's band, which only names Recorder, their one job. It replaced the role chip at the top right.
_Avoid_: Role chip, job chip

**Needs band**:
The line below the job band on the Race screen that says what the race still needs to reach Results: a missing detail ("Not in Results yet: 6th place has no time."), else the first done button not tapped and its role ("Not in Results yet. Finish line: tap Save the order."), and "In Results." once the race is saved. A heat row in Results says the same sentence and opens the race at the step it is about. A volunteer's band starts with whose turn it is instead of "Not in Results yet", so nobody reads another role's missing work as their own mistake: "Your turn · 2 runners have no place" (with a gold dot) for the role whose step it is, "Waiting for Finish line · 2 runners have no place" for the others; a lead's band is the plain sentence.
_Avoid_: Status bar, save banner

**Undo**:
The toast's way to reverse your own save of a step, only while nobody else has changed that step since. It reopens the race at that step, and un-saves a race the save had saved.
_Avoid_: Revert, roll back

**Confirm the medals**:
A lead's Final complete or Event complete, which decides an event's medals. It is a screen, opened from the Races card or the event's Final tab (the Heats tab on a timed event). Its bar names the action: "Confirm the medals", the Reopen's label ("Reopen final"), or "Results without a final". It has Settle first, Worth a look and Medal places, each place with Fix, which opens that place's race on Correct times (Correct finishing order on a final). Until then the event waits in the lead's Action required.
_Avoid_: Sign off, approve, publish

### Testing

**Test build**:
A public deployment of the app for testers to try before an Olympics day. Its header shows the commit it was built from and a Report a bug link; its data may be cleared at any time.
_Avoid_: Staging, demo, beta
