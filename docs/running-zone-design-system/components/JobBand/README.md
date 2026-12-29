# JobBand

Place the full-width JobBand below the AppBar on Races and race screens. It names the current job on that job's colour and opens Switch job. See "New components" in race-flow.md and the rules in `components/bundle.css`.

**Markup** (icon paths from [Icon](../Icon/README.md))

```html
<button type="button" class="rz-jobband rz-jobband--timer" aria-label="Your role is Timer. Change job">
  <svg class="rz-icon" viewBox="0 0 24 24" aria-hidden="true">STOPWATCH</svg>
  <span>Your role is <strong>Timer</strong></span>
  <svg class="rz-icon rz-icon--chevron" viewBox="0 0 24 24" aria-hidden="true">CHEVRON-DOWN</svg>
</button>
```

**Rules**
- Edge to edge, its content on the screen's gutter, at least `size-touch` tall.
- `navy` text on the job's colour, the same colours as the job cards: Start line `running` (`rz-jobband--start`), Finish line `challenge` (`--finish`), Timer `gold` (`--timer`), Zone lead `jumping` (`--lead`).
- "Your role is" is 16px/800; the job is 22px display type, its capitals from CSS. Job icon and chevron 20px.
- The colour never stands alone: the band always says the job in words.
- The label says the job and that it changes: "Your role is Timer. Change job".
- Not on lead screens (Results, Day setup): only a zone lead opens them.
