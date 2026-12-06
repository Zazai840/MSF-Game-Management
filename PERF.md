# Performance ledger

Every speed experiment on this app, kept or reverted, with the numbers that decided it. Read it before proposing a new
one. The rule (`.claude/skills/performance-optimization`): measure, fix one thing, measure the same way, keep only what
beats run-to-run noise, guard what is kept.

## How it is measured

A local load harness (not in the repo) seeds a full event day through the HTTP API of a production build (798 children,
28 events, 326 heats, 12 finals, 198 relay teams), holds 40 phones on live streams (10 on the Races list, 30 on race
pages) and 8 leads polling, then runs a burst of 176 tap-by-tap changes as fast as the server answers. Node 22, local
Postgres. The burst runs far above the real peak (about 3 changes a second), so its times show headroom, not what a
volunteer feels.

## Baseline - 14 Nov 2026, `integration/perf-after-event` at 0551eac (4 runs)

| Measure | Value | Run-to-run range |
|---|---|---|
| Live stream bytes pushed per change, all 40 phones | 683 KB | 560-685 KB (reconnect timing) |
| Races-list frame (each list phone, each change) | 218 KB raw, 20 KB if gzipped | fixed |
| Race-page frame | 16 KB raw (relay heat 101 KB) | fixed |
| Live stream encoding | none | - |
| Server CPU per change | 70 ms | 62-76 ms |
| Postgres CPU per change | 61 ms | 56-64 ms |
| Changes a second the server keeps up with | 13 | 10.9-16.7 |
| Tap to saved in the burst, p50 / p95 | 300 / 990 ms | p50 224-418, p95 682-1034 |
| Lead's one-event results read (end of day) | 799 KB raw, 27 KB gzip | fixed |
| Lead's Results list read | 11 KB, 41-62 ms server CPU | - |
| Phone's `/api/home` poll | 222 bytes, 1.5-2.8 ms CPU | - |
| Volunteer first load | 407 KB gzip (fonts 268 KB, script 126 KB, styles 12 KB), budget 1.5 MB | fixed |

Railway's edge gzips ordinary reads and files but not the live stream (measured on production, 13 Nov).

## Attempts

| Idea | Baseline -> result | Verdict | Why |
|---|---|---|---|
| Gzip the live stream in the server (level 3, one compressor per connection, flushed per frame) - `perf/sse-gzip` | Live stream bytes per change, all 40 phones: 641-715 KB -> 62-70 KB (5 runs against 3 baseline runs at the same machine load). Server CPU per change 82-96 ms against 82-102 ms; tap to saved p50 499-796 ms against 452-887 ms (busy machine, both builds) | kept | Ten times fewer bytes, far outside the noise; CPU and times inside it. Level 6 was not built: 17.5 ms per Races-list frame against 1.4 ms at level 3, for 20 KB against 24 KB. Guard: `tests/live-gzip.test.ts`. A review found that waiting for each stream to close at shutdown hung when a phone dropped its stream during the first read; fixed, with a test of 20 dropped streams. Memory: each open stream holds about 256 KB of compressor state (a phone can hold 2-3 streams), so roughly 30-50 MB at 60 phones; peak memory in the harness 201-218 MB against 190-215 MB. Not yet checked: how Railway's edge passes an already-gzipped stream - check on a test deployment and a real iPhone before `main`. Checked locally in WebKit (Playwright, 14 Nov): the gzipped races list stream showed each of four heats on a second phone 8-166 ms after it was made. |
| Send the races list only its changed event groups after the first frame (whole groups, applied only onto the exact revision they were made from; anything else reconnects for the whole list) - `perf/races-list-changes` | Measured on top of gzip, 3 runs each, alternated. Live stream bytes per change, all 40 phones: 60-69 KB -> 21.7-23.2 KB. Races-list part: 53-60 KB -> 14.7-14.9 KB. List frame in the burst: 218 KB raw / 20 KB gzip -> 55-68 KB raw / 5.5-6.8 KB gzip (3-4 groups a frame, six stations at once; one group is about 15.6 KB raw). Server CPU per change 85-92 ms -> 76-88 ms. All 10 list phones ended on the server's list in every run, 0 reconnects | kept | Three times fewer bytes, far outside the noise; CPU not higher. Under 1 KB a frame would need changes per race, not built. Guards: `tests/live-changes.test.ts` (rules and a seeded model with lost, repeated and reordered frames), `tests/live-races-changes.test.ts`, `e2e/live.spec.ts`. A looser rule (apply onto any revision inside the frame's window) was tried in the model and shows a wrong list when a group changes and changes back: do not relax it. After review: only a phone that asks (`?changes=1`) gets changes frames, so a page still on an older build during a deploy keeps getting whole lists; a second frame in a row that cannot be applied backs off like any failure. Re-measured after that: 55.6 KB -> 21.5 KB per change, list phones 10 of 10 correct. |
| A race seen before opens from memory (like Races), and the app opens the races stream (or the race an address names) beside `/api/home` instead of after it - `integration/latency` | Worked out, not measured: reopening a seen race drops from about 2.7 round trips (798 ms at 300 ms) to no waiting; a first open or reload drops from about 2.7 round trips to the stream's connection plus its first frame, since it no longer waits for home | kept | A remembered race is a snapshot that may be out of date, so a lead's redirect to the race page (a saved race) waits for the stream to confirm it. Guards: `e2e/opens-at-once.spec.ts` (race reopened with its stream held; stream request out while home is held and opened once). Not done: the stream still opens its own connection when the warm one fails; nothing is remembered across a reload. |

## Checked: the first list after going back to Races (14 Nov)

The shutdown fix above also stopped a leak that is on `main`: a stream dropped during its first read left its day
listener behind for the life of the process, and each leaked listener read on every change. By accident that kept the
shared races read warm. Time from a phone opening the races list stream to its first whole list, 1 s after a change,
event-size day, local, 5 tries each, 2 runs each build:

| Situation | `main` (7f617b4) | This branch (18119ea) |
|---|---|---|
| Another phone holds Races open (the event-day case) | 2-10 ms | 4-12 ms |
| Nobody else on Races, no stream dropped before | 68-131 ms (one 350) | 64-165 ms |
| Nobody else on Races, after 20 streams dropped mid-read | 3-16 ms (the leak answers) | 74-135 ms (one 397) |

So a volunteer waits the same on both, except against a `main` process that has already leaked listeners while nobody
has Races open: there the branch is about 0.1 s later, the cost of one races read. Not fixed: the faster case was the
leak. The e2e helpers that go back to Races now wait for the list from the stream, not the remembered one.

## Measured and left alone

| Idea | Numbers | Why not |
|---|---|---|
| Answer "no change" to a lead's polled read (ETag, 304) | One event's results: 799 KB raw but 27 KB on the network (the edge gzips it), each 5 s | Declined by owner, 14 Nov. A lead does not feel 27 KB each 5 s; the edge may drop the marker. |
| Fetch the latin-ext font files only when a name needs them | First visit 407 KB -> 294 KB | Declined by owner, 14 Nov. One-time cost, and an offline phone would show such a name in a fallback font. |
| Share each race page's read between its phones | 30 reads per change, Postgres 61 ms per change | Left alone on 14 Nov because nobody felt it; done on 6 Dec for round trips, see "Fewer database round trips". |
| Keep the Results list read per revision | 41-62 ms CPU per poll | 8 leads polling cost under a tenth of one core. |

## Fewer database round trips (6 Dec 2026)

Why: a phone far from its database pays one network round trip per query, and a tap made 26-42 queries one after another.
Measured by the server itself (every reply now carries `Server-Timing: total;dur=..., db;dur=...;desc="N queries"`),
one 60m heat through every write, production build, local Postgres, quiet day, same script on both builds
(`tests/race-flow-queries.test.ts` pins the "after" counts). Queries are the trips a tap waits on: the sign-in check and the answer's read are included (no stream open).

| Request | Queries before | Queries after | Server ms before -> after |
|---|---|---|---|
| New heat | 32 | 21 | 7.6 -> 6.3 |
| Check in 3 runners | 29 | 15 | 5.2 -> 4.1 |
| Save the order | 29 | 15 | 11.9 -> 10.7 |
| Save the times | 28 | 14 | 5.2 -> 5.1 |
| Done on a step | 26 | 14 | 5.2 -> 3.4 |
| Done on the last step (saves the race, the final becomes available) | 42 | 26 | 8.8 -> 7.1 |
| Second phone opens or refreshes the same race | 27 | 1 | 5.0 -> 0.4 |
| Races list (first read after a change) | 24 | 9 | 5.4 -> 1.7 |

What changed: a race and its parts and final line-up come back in one query (was 3); starting the transaction, locking
the day and checking the phone is one trip, as is raising the revision and committing; a step write reuses the race it
already read under the lock instead of reading it again; saving a race is one statement (was 4); a read snapshot opens
and checks the day in one trip and hands over the revision; each race's read is made once per change and shared by every
phone and write answer that asks (a lead adds one query for the names in each role); a final's "why not yet" reuses the
event results kept for the revision.

Not reached: the plan hoped for about 5 trips a write. A write is 6-7 trips (sign-in, begin and lock, read the race, the
step's own write, the read that decides whether the race saves itself, raise and commit) and the answer's read is 8 more
the first time after a change (a day with every heat saved reads the event's results: 12 more), then 0 for everyone
else. With three streams open, a write's own queries are 6-8 (a heat's making is a setup step at 21) because a stream
has started the shared answer read, which the tap still waits on: the trips it waits on stay 14-15.

With the database a modelled 6 ms round trip away (a delaying proxy on the Postgres link, 3 ms each way; 3 runs of the
same script on each build, server time as the phone's request saw it):

| Request | Before | After |
|---|---|---|
| Check in 3 runners | 232-240 ms | 130-133 ms |
| Save the order | 244-270 ms | 134-140 ms |
| Save the times | 222-246 ms | 120-126 ms |
| Done on a step | 205-365 ms | 109-121 ms |
| Done on the last step (the race saves) | 338-524 ms | 216-298 ms |
| Second phone opens or refreshes the race | 229-337 ms | 9-11 ms |
| Races list | 198-210 ms | 72-80 ms |

Production: `/api/health` (no query) answered in 167-172 ms median from here, via Railway's `cdg1` edge; where its
database sits is not yet known: read `db;dur` in Server-Timing on any real tap after this ships (its count and `db;dur` leave out an answer read a stream
started first, the usual case on event day: `total;dur` minus the db part shows what is not counted), and scale the table
above by the real round trip.
