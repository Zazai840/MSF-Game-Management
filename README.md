<div align="center">

<img src="public/icons/icon-512.png" alt="Running Zone logo" width="112" />

# Running Zone

**Race day, run from the phones in volunteers' pockets.**

[![verify](https://github.com/Zazai840/MSF-Game-Management/actions/workflows/verify.yml/badge.svg)](https://github.com/Zazai840/MSF-Game-Management/actions/workflows/verify.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Fastify 5](https://img.shields.io/badge/Fastify-5-000000?logo=fastify&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-installable-5A0FC8?logo=pwa&logoColor=white)

### [Open the live app &rarr;](https://msfolympics.app)

</div>

---

## Built for race day

| **1,400** | **40+** | **0** |
| :---: | :---: | :---: |
| participants | volunteers on each race day | results retyped afterwards |

## Why it exists

Picture the field on race day. A child crosses the line. A volunteer squints at a wristband in the sun. Another holds a stopwatch and a clipboard. Most of them have never done this job before.

Paper used to carry the whole day. Paper smudges, tears and blows away. After the last race, someone had to type every sheet in by hand.

Running Zone puts the day on the phones volunteers already carry. Each person does one job. Every tap reaches the server at once. Zone leads catch mistakes while the runners are still on the field. When the last race ends, one download gives the scoring team the whole day in their own spreadsheet.

## What it does

- **One phone, one job.** The start line types wristbands. The finish line taps the order. The timer types the times.
- **Phones work together.** Several phones share a race and see each other's entries within seconds.
- **Nothing gets lost.** Every tap saves straight away. A dropped signal or a flat battery costs nothing.
- **Mistakes get caught, not punished.** A wrong wristband or an odd time turns amber. One tap fixes it.
- **Leads see everything.** Live leaderboards show the qualifiers, the medals and every correction.
- **No retyping.** The day downloads as the exact workbook the scoring team already uses.
- **It suits a sunny field.** Big buttons, strong contrast, and an icon on the home screen.
- **Children stay anonymous.** The app knows each runner by wristband number alone.

## Access

Running Zone serves MSF Olympics volunteers and zone leads. We keep sign-in details private.

**Email [zazenquiries@gmail.com](mailto:zazenquiries@gmail.com) to get access.**

## Screenshots

### For volunteers

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/join.png" width="220" alt="Join screen" /><br /><sub><b>Join</b></sub></td>
    <td align="center"><img src="docs/screenshots/races.png" width="220" alt="Races home" /><br /><sub><b>Races</b></sub></td>
    <td align="center"><img src="docs/screenshots/start-line.png" width="220" alt="Start line" /><br /><sub><b>Start line</b></sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/finish-line.png" width="220" alt="Finish line" /><br /><sub><b>Finish line</b></sub></td>
    <td align="center"><img src="docs/screenshots/timer.png" width="220" alt="Timer" /><br /><sub><b>Timer</b></sub></td>
    <td align="center"><img src="docs/screenshots/relays.png" width="220" alt="Relays" /><br /><sub><b>Relays</b></sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/relay-race.png" width="220" alt="Relay teams" /><br /><sub><b>Relay teams</b></sub></td>
    <td></td>
    <td></td>
  </tr>
</table>

### For zone leads

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/lead-races.png" width="220" alt="Races for a lead" /><br /><sub><b>Races</b></sub></td>
    <td align="center"><img src="docs/screenshots/lead-race.png" width="220" alt="A race for a lead" /><br /><sub><b>A race</b></sub></td>
    <td align="center"><img src="docs/screenshots/results.png" width="220" alt="Results" /><br /><sub><b>Results</b></sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/leaderboard.png" width="220" alt="Leaderboard" /><br /><sub><b>Leaderboard</b></sub></td>
    <td align="center"><img src="docs/screenshots/day-setup.png" width="220" alt="Day setup" /><br /><sub><b>Day setup</b></sub></td>
    <td align="center"><img src="docs/screenshots/events.png" width="220" alt="Events" /><br /><sub><b>Events</b></sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/signed-in-today.png" width="220" alt="Signed in today" /><br /><sub><b>Signed in today</b></sub></td>
    <td></td>
    <td></td>
  </tr>
</table>

<sub>The screenshots use sample data and invented names.</sub>

## Built with

| Part | Tools |
| --- | --- |
| Screens | React 19, Vite, TypeScript |
| Server | Fastify 5 on Node.js 22 |
| Data | PostgreSQL |
| Live updates | Server-sent events |
| Export | Excel workbook |
| Tests | Vitest, and Playwright on iPhone, Android and desktop |
| Hosting | Railway |

## Get in touch

One author builds and runs Running Zone. Email [zazenquiries@gmail.com](mailto:zazenquiries@gmail.com) with questions, access requests or ideas.
