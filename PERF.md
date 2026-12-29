# Performance ledger

This ledger records every speed experiment on this app, whether we kept or reverted it. Read it before proposing another experiment. The `.claude/skills/performance-optimization` rule is to measure, change one thing, repeat the measurement, keep only changes beyond run-to-run noise, and guard each change we keep.

## How it is measured

A local load harness, not stored in this repository, seeds a full event day through the HTTP API of a production build. The fixture has 798 children, 28 events, 326 heats, 12 finals, and 198 relay teams. The harness connects 40 phones to live streams: 10 to the Races list and 30 to race pages. Eight leads poll for updates. It then sends a burst of 176 tap-by-tap changes as fast as the server can answer.

The harness uses Node 22 and local Postgres. The burst is much higher than the real peak of about 3 changes per second. Its timings show spare capacity, not the wait a volunteer experiences.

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

Railway's edge gzips ordinary reads and files, but not the live stream. This was measured on production on 13 Nov.

## Attempts

| Idea | Baseline -> result | Verdict | Why |
|---|---|---|---|
| Gzip the live stream in the server (level 3, one compressor per connection, flushed per frame) - `perf/sse-gzip` | Live stream bytes per change, all 40 phones: 641-715 KB -> 62-70 KB (5 runs against 3 baseline runs at the same machine load). Server CPU per change 82-96 ms against 82-102 ms. Tap to saved p50 499-796 ms against 452-887 ms (busy machine, both builds). | kept | The change cut bytes tenfold, beyond the noise. CPU and timings stayed within the noise. Level 6 was not built: it took 17.5 ms per Races-list frame, compared with 1.4 ms at level 3, for 20 KB instead of 24 KB. `tests/live-gzip.test.ts` guards the change. A review found that waiting for each stream to close at shutdown hung when a phone dropped its stream during the first read. That was fixed, with a test for 20 dropped streams. Each open stream holds about 256 KB of compressor state. A phone can hold 2-3 streams, so 60 phones use roughly 30-50 MB. Harness peak memory was 201-218 MB, compared with 190-215 MB. Still unchecked: how Railway's edge handles an already-gzipped stream. Check on a test deployment and a real iPhone before `main`. In local WebKit tests on 14 Nov, the gzipped races list stream showed each of four heats on a second phone 8-166 ms after it was made. |
| Send the races list only its changed event groups after the first frame (whole groups, applied only onto the exact revision they were made from; otherwise reconnect for the whole list) - `perf/races-list-changes` | Measured on top of gzip, 3 runs each, alternated. Live stream bytes per change, all 40 phones: 60-69 KB -> 21.7-23.2 KB. Races-list portion: 53-60 KB -> 14.7-14.9 KB. List frame in the burst: 218 KB raw and 20 KB gzip -> 55-68 KB raw and 5.5-6.8 KB gzip (3-4 groups per frame, six stations at once; one group is about 15.6 KB raw). Server CPU per change: 85-92 ms -> 76-88 ms. All 10 list phones matched the server list in every run, with 0 reconnects. | kept | The change cut bytes threefold, beyond the noise, without raising CPU. Frames below 1 KB would need per-race changes, which were not built. Guards: `tests/live-changes.test.ts` (rules and a seeded model with lost, repeated, and reordered frames), `tests/live-races-changes.test.ts`, and `e2e/live.spec.ts`. A looser rule, applying onto any revision inside the frame's window, was tried in the model. It produced a wrong list when a group changed and changed back, so do not relax the exact-revision rule. After review, only a phone that asks (`?changes=1`) receives changes frames. A page still on an older build during a deploy keeps receiving whole lists. A second consecutive frame that cannot be applied backs off like any failure. After that change, the measured bytes per change fell from 55.6 KB to 21.5 KB, and all 10 list phones were correct. |

## Checked: the first list after going back to Races (14 Nov)

The shutdown fix above also stopped a leak on `main`. A stream dropped during its first read left its day listener in place for the life of the process. Each leaked listener read on every change. By accident, the leak kept the shared races read warm.

The measurements below time how long a phone takes to get its first whole list after it opens the races-list stream. The list is read 1 second after a change. The test uses an event-size day, runs locally, tries each setup 5 times, and runs each build 2 times.

| Situation | `main` (7f617b4) | This branch (18119ea) |
|---|---|---|
| Another phone holds Races open (the event-day case) | 2-10 ms | 4-12 ms |
| Nobody else on Races, no stream dropped before | 68-131 ms (one 350) | 64-165 ms |
| Nobody else on Races, after 20 streams dropped mid-read | 3-16 ms (the leak answers) | 74-135 ms (one 397) |

A volunteer waits about the same on both builds, except when `main` has leaked listeners and no one has Races open. In that case, the branch takes about 0.1 seconds longer. That is the cost of one races read. We did not fix the faster case. It came from the leak. End-to-end helpers that return to Races now wait for the list from the stream, not for the remembered list.

## Measured and left alone

| Idea | Numbers | Why not |
|---|---|---|
| Answer "no change" to a lead's polled read (ETag, 304) | One event's results: 799 KB raw but 27 KB on the network (the edge gzips it), every 5 seconds | The owner declined it on 14 Nov. A lead does not notice 27 KB every 5 seconds. The edge may drop the marker. |
| Fetch the latin-ext font files only when a name needs them | First visit: 407 KB -> 294 KB | The owner declined it on 14 Nov. It is a one-time cost. An offline phone would show such a name in a fallback font. |
| Share each race page's read between its phones | 30 reads per change, Postgres 61 ms per change | The server handles four times the real peak. Nobody feels the read cost. |
| Keep the Results list read per revision | 41-62 ms CPU per poll | Eight leads polling cost less than a tenth of one core. |
