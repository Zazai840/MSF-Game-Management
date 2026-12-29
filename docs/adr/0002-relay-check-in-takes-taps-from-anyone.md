# Relay check-in takes taps from anyone

[ADR 0003](0003-race-flow-drops-holds.md) requires each race-flow write to include the version the phone last saw. The server refuses a write based on an older version. The Runners step of a relay race is different.

Anyone at a relay's start line can save a typed team to a heat, take a team off, add a team from Still to run, or mark a whole team Here or Absent in a final. These writes apply to the race as it stands and do not check the version. On a relay start, volunteers send children to separate holding points. On the Scouts track, legs 1 and 3 use one line and legs 2 and 4 use another. On the Beavers and Cubs track, each leg has a separate point. Several volunteers may check in one race at once, and two phones may type teams into one heat at once. Version checks would reject one phone's writes. These actions are never refused because they are out of date.

A relay heat does not mark each child Here. Every child in a team on the heat is checked in with that team. There is no per-child mark for two phones to change at once. Before, volunteers marked each child Here or Not yet, and two volunteers could undo each other's mark. We removed those taps.

The remaining trade-off is that two volunteers can take off and add the same team at once, so the last tap wins. Each phone sees a tap within about a second. The wrong state is visible and can be fixed with another tap.

## Consequences

- The finishing order and times in a relay race follow ADR 0003, as in any other race, not ADR 0001.
- Each tap updates the Runners step's version. A version-checked write elsewhere sees that update.
- Changing a child's number is not a tap. The app writes the whole team against its version, either from a leg chip at the start line or from a drag that reorders the legs. A Save or drop based on an older version is refused with "Aisha Noor changed this a moment ago" and Show latest.
