# Product

<!-- impeccable:product-schema 1 -->

## Platform

Web app

Running Zone is a phone-first web app that you can install on the home screen (`public/manifest.webmanifest`). It uses a portrait layout and opens in standalone mode. Zone lead screens also work on wider screens.

## Users

- **Volunteers** work in the Running or Jumping Zone during an MSF Olympics day. A phone joins one zone. In the Jumping Zone, the Recorder enters each child's attempts. In the Running Zone, each phone has one job at a time: Start line checks runners in by wristband number, Finish line records the finishing order, or Timer enters each place's time from the photo finish or stopwatch. Most volunteers have not used the app before and receive no training.
- **Zone leads** settle problems such as ties, wrong times, absent finalists, and disqualifications. They make finals, confirm medals, and download the day export.
- **The owner** starts the day, keeps the owner password, and gives volunteers the Olympics password and leads the lead code.
- **The scoring team** does not use the app. They receive the day export and use it to produce finalists and medals.

Children appear by wristband number only. The app does not show a child's name, photo, or age. Adults appear by their full name.

## Product Purpose

Running Zone lets volunteers run each race on their own phones. It gives the scoring team a complete, correct record of the day in the layout they already use. The day export needs no retyping. Each race is recorded once, and a lead catches and settles every problem on the day.

## Positioning

Running Zone replaces paper score sheets and stopwatch notes on the field. Its output uses the scoring team's existing Excel workbook layout: Input - Running, Input - Jumping, Finals, All results, Audit notes, and Day details. The app fits the scoring process instead of changing it.

Several phones can work on the same race at once and see updates live. The app flags suspicious entries as volunteers enter them, rather than after race day.

## Operating Context

- Volunteers use the app outdoors, often in glare, with a stopwatch or clipboard in the other hand.
- Each Olympics day has its own wristbands, events, and results. Data does not carry over between days. In 2026, the three days are South day 1, South day 2, and North.
- A day has about 800 children and 40 to 60 signed-in phones.
- Sections are Boy and Girl Beavers, Cubs, and Scouts. Events include 60m, 60m Hurdles, 200m, 400m, and relays (4x50m and 4x100m). Events use heats followed by a final, or timed results.
- Volunteers join with the Olympics password and their full name. Leads enter the lead code. Railway hosts the app on production `main` and on a staging test build.
- `GLOSSARY.md` defines the domain terms. `docs/adr/` records decisions.

## Capabilities and Constraints

- The app sends each completed action to the server. A team being entered at the relay start line stays on that phone until the volunteer saves it. Phones share saved changes live and keep showing their current data while they reconnect.
- Warn, do not block: a suspicious value gets an amber warning with Fix and Keep. The app refuses only values that cannot be true.
- Only leads can change a saved race, make finals, disqualify runners, or confirm medals. Each change by a lead adds an audit note.
- The day export must keep the scoring team's layout exactly.
- The app must stay fast on low-cost phones over weak field connections. A JavaScript budget runs during the build.
- **Decided:** Add other zones to this app, with Jumping first. Each event belongs to a zone. Throwing and Challenge are not planned yet.
- **Open decision:** Decide whether to add Throwing or Challenge after the 2026 days.

## Brand Commitments

- The name is **MSF Running Zone**, shortened to **Running Zone**, for the **Muslim Scout Foundation** Olympics.
- The visual identity follows the MSF Olympics Rulebook. `docs/running-zone-design-system/` records the existing system, including its README, tokens, components, and accessibility rules.
- Use plain British English and speak to a volunteer who has not used the app. Write in the second person and present tense. Use short sentences and no jargon. Do not use exclamation marks or emoji. Button labels are verbs or plain outcomes. Use ASD-STE100 Simplified Technical English for owner-facing findings and specifications.
- Make the style sporty, not childish. Do not use mascots or cartoons.

## Evidence on Hand

- Rulebooks and scoring templates are in `App-Developers/`. They include the 2025 North and South rulebooks, Olympics database template and sample, and DOB eligibility calculator.
- Customer discovery material is in `Customer-Discovery/`. The private files include real names.
- A 60-phone load test passed on production at about 11 changes per second, with no failures.
- There are no testimonials, case studies, press coverage, or usage statistics. Do not invent any. Do not put volunteers' or testers' real names in public documents.

## Product Principles

1. **Right first time on the field.** Catch a wrong entry when it is typed and give a clear way to fix it, so nobody has to repair the record later.
2. **No training needed.** Give each role one job per screen and tell first-time volunteers what to do next.
3. **The scoring team's record is the product.** The day export must be complete, correct, and in the team's layout, whatever the screens do.
4. **Leads settle, volunteers record.** Volunteers can keep working without waiting for a lead. Leads see and resolve each open problem.
5. **Children stay anonymous.** Use wristband numbers only.

## Accessibility & Inclusion

Meet WCAG 2.2 AA at minimum. For outdoor phone use, use higher contrast, heavier type, and targets at least 44px tall. Do not rely on colour alone for status. Provide a non-drag way to reorder items and respect reduced-motion settings. Set `lang="en-GB"`. See `docs/running-zone-design-system/accessibility.md` for details.
