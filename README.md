<div align="center">

<img src="public/icons/icon-512.png" alt="Running Zone logo" width="112" />

# Running Zone

**Run race day from the phones volunteers carry.**

[![verify](https://github.com/Zazai840/MSF-Game-Management/actions/workflows/verify.yml/badge.svg)](https://github.com/Zazai840/MSF-Game-Management/actions/workflows/verify.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Fastify 5](https://img.shields.io/badge/Fastify-5-000000?logo=fastify&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-installable-5A0FC8?logo=pwa&logoColor=white)

</div>

---

## Built for race day

| **1,400** | **40+** | **0** |
| :---: | :---: | :---: |
| participants | volunteers on each race day | results retyped afterwards |

## Why it exists

Volunteers used to record each race on paper. The sheets could smudge, tear, or blow away. After the last race, someone had to type the results into the scoring workbook.

Most volunteers have not done this job before. Each volunteer gets one role on a phone: check runners in, record the finishing order, or enter times. Zone leads review problems and download the day's results for the scoring team.

## What it does

- **One phone, one job.** The start line enters wristband numbers. The finish line records the order. The timer enters each place's time from a photo finish or stopwatch.
- **Phones share race updates.** Volunteers working on the same race see each other's saved entries.
- **Changes save to the server.** Phones refresh their data when they reconnect.
- **Warnings help catch mistakes.** A suspicious wristband number or time gets an amber warning. The volunteer can fix it or keep it; some kept warnings appear for the zone lead to review.
- **Leads review results.** Zone leads can check problems, settle ties, confirm medals, and see qualifiers and medal places. Race records include notes and saved versions.
- **The export avoids retyping.** The day export uses the workbook layout the scoring team already uses.
- **The screens work outdoors.** Large buttons, strong contrast, and a home-screen icon help volunteers use the app on a phone.
- **Children stay anonymous.** The app identifies each runner by wristband number, not by name.

## Access

Running Zone is for MSF Olympics volunteers and zone leads. Sign-in details are private.

**Email [zazenquiries@gmail.com](mailto:zazenquiries@gmail.com) to request access.**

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
| Tests | Vitest, and Playwright on iPhone, Android, and desktop |
| Hosting | Railway |

## Get in touch

One author builds and runs Running Zone. Email [zazenquiries@gmail.com](mailto:zazenquiries@gmail.com) with questions, access requests, or ideas.
