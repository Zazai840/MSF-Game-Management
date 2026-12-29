# The race flow drops holds

ADR 0001 gave each job on an event one holder, with Take over, to prevent two phones from creating different race versions. The race flow (docs/running-zone-design-system/race-flow.md) assigns each person one step on a race based on their role. It also requires that two people on the same step are never locked out.

The race flow has no holds, including for relays. Anyone can write to any race step. The only exception is the Runners step of a relay race. Its taps follow [ADR 0002](0002-relay-check-in-takes-taps-from-anyone.md).

The version check from ADR 0001 remains. Every write includes the version of the step the phone last saw. The server refuses a write based on an older version, with "Tom Barker changed this a moment ago" and Show latest. The app never stores two versions for a lead to choose between.

Submit Race is also gone. Each step is marked done by its own action: That's everyone, Save the order, or No more finishers. A race saves itself when all steps are done and agree. When steps disagree, the race waits for a lead. Undo reverses only the person's own done mark. Undo is refused if anyone has changed the step since.

Relays use the race flow too. The old relay race screen, its routes, Submit Race, and Take over are gone. Relay teams have no holds. Volunteers create a team by typing it into a heat, and two people can type different teams into the same heat at once (ADR 0002). Anyone can save a whole team change, such as editing a child's number or dragging a leg, against the version the phone last saw. A Save based on an older version is refused.

## Consequences

- When two people write to the same step at once, the server refuses the write based on an older version instead of overwriting the newer one.
- When two people save the same team at once, the server refuses the second save. The phone shows who changed the team, and the volunteer can start again from the latest version with Show latest.
- A step marked done can still change. Adding a runner at the finish changes Runners after That's everyone. Dragging a relay team's legs after That's everyone leaves Runners marked done.
