# A taken name joins numbered

Superseded by ADR 0006 ("That's me moves a taken name at once").

Join with the Olympics password used to refuse a name held on another phone, with a message such as "Tom Barker already has a profile". The phone offered That's me and waited for a lead to approve moving the profile. A lead approved the move from To check. The race flow removed To check (`race-flow.md`, Zone lead), so no lead could approve the move. A phone that chose That's me would wait indefinitely.

Join now handles the Olympics password the way it already handled the lead code (ADR 0004). A name held on another phone joins as the lowest free number, such as "Tom Barker 2". The phone explains, "Tom Barker is already taken, so you're signed in as Tom Barker 2". The owner made this decision on 27 Oct 2026 and left a lead approval flow for That's me as a future option.

## Consequences

- Join does not refuse a name or make a person wait for an approval. Two phones with the same name create two profiles, and one gets a number.
- Results and the Day export show the numbered name, so a lead can tell the profiles apart.
- The app no longer offers That's me or its waiting screen. The server's That's me routes remain unused by the app until a lead has a screen to approve the move again.
