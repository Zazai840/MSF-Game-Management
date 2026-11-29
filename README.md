<div align="center">

<img src="public/icons/icon-512.png" alt="Running Zone logo" width="112" />

# Running Zone

**Race-day scoring for the MSF Olympics, run from volunteers' phones.**

Every heat, final and relay recorded live by the people on the field, checked by zone leads, and delivered as the scoring team's own Excel workbook.

[![verify](https://github.com/Zazai840/MSF-Game-Management/actions/workflows/verify.yml/badge.svg)](https://github.com/Zazai840/MSF-Game-Management/actions/workflows/verify.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Fastify 5](https://img.shields.io/badge/Fastify-5-000000?logo=fastify&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-installable-5A0FC8?logo=pwa&logoColor=white)

### [Open the live app &rarr;](https://msfolympics.app)

</div>

---

## Access

Running Zone is a private tool for MSF Olympics volunteers and zone leads. Sign-in details are not published.

**To get access, contact the author at [zazenquiries@gmail.com](mailto:zazenquiries@gmail.com).**

## Highlights

- **One phone, one job.** Start line, Finish line and Timer each get a screen built for that job alone.
- **Live across phones.** Several phones work the same race at once and see each other's entries within seconds.
- **Saved as you tap.** Every entry goes to the server immediately, so a dropped signal or a reload loses nothing.
- **Warn, don't block.** Suspicious wristbands and times get a clear amber warning with a one-tap fix.
- **Leads stay in control.** Live leaderboards, qualifying lines, medals, disqualifications and an audit trail.
- **No retyping afterwards.** The day exports straight into the scoring team's existing workbook.
- **Made for the field.** Large targets, high contrast for outdoor glare, and installable to the home screen.
- **Children stay anonymous.** Runners appear only as wristband numbers.

## Screenshots

### Volunteers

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
    <td align="center"><img src="docs/screenshots/relay-race.png" width="220" alt="Relay start line" /><br /><sub><b>Relay teams</b></sub></td>
    <td></td>
    <td></td>
  </tr>
</table>

### Zone leads

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/lead-races.png" width="220" alt="Lead's Races" /><br /><sub><b>Races, lead view</b></sub></td>
    <td align="center"><img src="docs/screenshots/lead-race.png" width="220" alt="Lead's race" /><br /><sub><b>Race, lead view</b></sub></td>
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

<sub>Screenshots show sample data and invented names.</sub>

## Built with

| Layer | Technology |
| --- | --- |
| Screens | React 19, Vite, TypeScript |
| Server | Fastify 5, Node.js 22 |
| Data | PostgreSQL |
| Live updates | Server-sent events |
| Export | Excel workbook (`write-excel-file`) |
| Tests | Vitest, Playwright on iPhone, Android and desktop |
| Hosting | Railway |

## Project layout

```text
src/
  client/   screens: race flow, lead screens, app frame
  server/   API routes and storage, one folder per area
  shared/   rules and wording used by both sides
tests/      unit and API tests
e2e/        end-to-end tests
docs/       decisions (adr/), design system, app guide
```

## Contributing

This project is maintained by its author. For questions, access or collaboration, email [zazenquiries@gmail.com](mailto:zazenquiries@gmail.com).
