# PlaceTimeGrid

On time entry (screens 17-18), use this grid to show each place, its time, and any warning. For more than 9 places, add `rz-slots--compact`: show four 44px slots per row and omit slot notes. The warning style and WarningCallout still explain the problem, leaving room for the callout and time field above the footer.

**Slot states**
- **Default:** `card`, ordinal (`display-tag`-sized Saira) and time (`label`).
- **Current** (`--current`, `aria-current="step"`): a `gold` fill with a 2px `navy` ring. Exactly one at a time.
- **Warning** (`--warn`): `warn-soft` with a 2px `warn-line` ring, plus `rz-slot__note` saying why ("Faster than 1st place"). A wrong slot keeps this look when it is current.
- **Held** (disabled while a warning waits for Fix time or Keep): looks as before, never faded.
- **Empty** (`--empty`): "-" in `ink-muted`.
- **No finisher** (`--none`): the words "No finisher" in `ink-muted`.

Every slot is a `<button>`; tapping one makes it current so its time can be retyped.

**Tokens:** `card`, `gold`, `warn-soft`, `warn-line`, `radius-md`, `size-field`, `space-8`.

**Don't**
- Show more than one current slot.
- Show times without their place.
- Hide the warning note when the slot is current (the compact grid has no notes at all).

**Markup**

```html
<ol class="rz-slots" aria-label="Place times">
  <li><button class="rz-slot" type="button"><span class="rz-slot__ord">1st</span><span class="rz-slot__time">12.34</span></button></li>
  <li><button class="rz-slot rz-slot--warn" type="button" aria-current="step"><span class="rz-slot__ord">2nd</span><span class="rz-slot__time">11.80</span><span class="rz-slot__note">Faster than 1st place</span></button></li>
  <li><button class="rz-slot rz-slot--current" type="button"><span class="rz-slot__ord">3rd</span><span class="rz-slot__time">-</span></button></li>
  <li><button class="rz-slot rz-slot--empty" type="button"><span class="rz-slot__ord">4th</span><span class="rz-slot__time">-</span></button></li>
  <li><button class="rz-slot rz-slot--none" type="button"><span class="rz-slot__ord">5th</span><span class="rz-slot__time">No finisher</span></button></li>
</ol>
```
