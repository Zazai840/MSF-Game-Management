# One writer per job replaces clashes

Superseded by [ADR 0003](0003-race-flow-drops-holds.md): the race flow has no holds.

Before the race screen, any volunteer could save a race part (runners, finishing order, or times) from their phone. Two volunteers could save different versions without seeing each other's changes. The app kept both versions as a clash, and a zone lead chose which one to keep.

We replaced clashes with one writer per job. Each job (check-in, finishing order, or times) for an event has at most one hold. Every phone sees each entry live. A saved race can be changed only by a lead who has its current version. The server refuses any other write, such as "Ali took over the times" or "Not saved - check your entries and enter it again", instead of saving it. With no way to create two versions, we removed clash records, the lead's version chooser, the volunteers' clash notice, and the clash To check item.

The trade-off is that a volunteer must hold a job or take it over after a confirmation. In return, volunteers never see two versions, and leads never have to choose between them.

## Consequences

- To bring clashes back, restore the stored competing versions (`race_part_saves`, removed in the race-screen build) and the lead screen for choosing between them.
- Entries typed on a phone without a signal are not saved or replayed. The server refuses a write that arrives after someone took over or after the race moved on, rather than storing it for a lead.
- A phone that loses power while holding a job blocks no one. Anyone can take over. A lead can save a race that is stuck waiting for someone's Submit Race.
