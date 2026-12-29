# Phones report their role

A person's role (Start line, Finish line, Timer, or Zone lead) used to live only on their phone. During the 9 November demonstration, a lead could not tell who was responsible for a late step because the app did not know each person's role (spec #290).

Now each phone reports its role to the server when someone joins and whenever they switch roles. The server stores the role on that person's signed-in record for the Olympics day. It clears the role on Log out, when a lead removes the person, and when a new day starts. Each home read tells the phone which role the server has. If that role differs from the one on the phone, the phone reports again. A report that did not arrive is sent again without anyone doing anything.

The role is information only. It is not a hold and does not limit writes. Anyone can still write to any race step ([ADR 0003](0003-race-flow-drops-holds.md)). The server refuses a role that does not exist, or Zone lead from someone who is not a lead.

The server stores the last role the phone reported. It does not track whether the phone is open, in a pocket, or switched off. Two people can report the same role. The app shows both and does not warn about it.

Only leads see other people's names and roles, in Signed in today and on the lead's Race screens. A volunteer's requests include only that volunteer's own role.

## Consequences

- Reporting a role does not change the day, raise a revision, write an audit note, or make the day export out of date. It does wake live streams, so an open lead Race screen shows a role switch at once. The stream sends a different snapshot at the same revision.
- A role can be stale. Someone who puts the phone away without logging out keeps the last reported role until Log out, Remove, or a new day.
- When a lead becomes a volunteer, the app stops showing them as Zone lead. Their phone asks them to choose a job and reports the new role.
- A signed-in phone with no role has none on the server. Signed in today shows no role for that person.
