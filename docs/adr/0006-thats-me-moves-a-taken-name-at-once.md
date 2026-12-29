# That's me moves a taken name at once

Supersedes ADR 0005 ("A taken name joins numbered").

ADR 0005 numbered a name held on another phone, such as "Tom Barker 2", because a lead had to approve That's me and the race flow had removed the screen for that approval. Numbered names split one volunteer across two profiles. No lead screen could restore the approval flow.

Join now asks, "Is this you on a new phone?" when the name belongs to a profile held on another phone. This applies to both the Olympics password and today's lead code. The choices are That's me and "No, I'm someone else". That's me moves the profile to this phone at once. The profile gets a new secret, starts today's session with the role assigned by the code just entered, and the other phone's session ends as moved. The owner accepted the password as enough proof on 29 Oct 2026: "they know the password". "No, I'm someone else" asks for a middle name or initial. A name already held on this phone signs in again, as before.

This also narrows ADR 0004. A lead who joins with the lead code and a name held on another phone gets the same question instead of a numbered name. Owner sign-in and the older Lead sign-in route still number a taken name.

## Consequences

- Join no longer creates numbered copies of one person's name. Results and the Day export show one name across phones.
- Someone who knows the password could knowingly take another volunteer's name. The owner accepted this as low risk because the old phone shows Join without the name at once, and its owner can take the name back the same way.
- The old phone forgets the name on its next request and shows Join.
- The app no longer has lead approve and decline routes, status and cancel routes, the request route, or the waiting screen. It also no longer counts waiting requests in To check.
