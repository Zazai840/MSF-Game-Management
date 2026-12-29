# RaceCard

On Races, use a RaceCard for one event and section. Show its title, code, status for the viewer's role, and HeatChips. See "New components" in race-flow.md and the rules in `components/bundle.css`.

**Markup** (icon paths from [Icon](../Icon/README.md))

```html
<article class="rz-racecard">
  <div class="rz-racecard__head"><h3 class="rz-racecard__title">60m · Girl Cubs</h3><span class="rz-code-tag">R4</span></div>
  <p class="rz-racecard__status">Heats 3 and 4 need times · Heats 1 and 2 done</p>
  <ol class="rz-heats" aria-label="Heats">…</ol>
</article>
```

**Rules**
- `card`, `shadow-card`, `radius-xl`, padding 12/14; title in `display-card`; status in `meta` + `ink-muted`.
- The status line is written for the viewer's role; a lead's card with open To check problems shows them as primary block buttons in its place ("Check Heat 3 · 1 time", "Decide the tie"; two at most, then a "1 more" line).
- Over 700px wide, cards flow into columns of at least 320px.
- A relay's card is the same as any event's: its teams are typed into its heats, so it has no Teams row.
