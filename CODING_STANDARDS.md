# Coding standards

Reviewers use these rules to judge a diff. Add anything a linter, type checker, or test can catch to `npm run verify` instead.

## One wording, in `src/shared`

Define wording that people see in one function under `src/shared`. Have every view that uses it call the same function. This includes the lead screens, race screens, and Day export. Examples include `flagText` and `signOffText` in `src/shared/runner-rulings.ts`, `toCheckWording` in `src/shared/to-check.ts`, and `runnersText` in `src/shared/races.ts`.

Reject a diff that builds the same sentence again in a component or the export, even if both copies match now. The copies can drift.

## One rule for one fact

Decide a fact shown by both the server and a screen in one shared function. Have the badge, sheet, and export use its result. For example, `resultNotes` and `hasNotes` in `src/shared/result-notes.ts` drive the note badge, the actions sheet's Notes, and the export's Note column.

Reject a diff that recalculates such a fact in a component instead of calling the shared function. This includes filtering, pairing, or counting. Reject a diff that splits one rule between shared code and a component.

## Glossary words on screen

Use the terms from `GLOSSARY.md` in screen text and code names. Each glossary entry's _Avoid_ line lists words to replace. Add a glossary entry when a change introduces a domain concept.
