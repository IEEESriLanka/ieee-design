# Decisions

A running log of design and process decisions. Later tasks append entries here.

## Task 1: secret guard phone-check exemptions

The phone check is skipped for three kinds of file, and only the phone check. Token and credential checks and the dash guard still scan them.

- `package-lock.json`: integrity hashes and sizes contain long digit runs.
- `.svg` files: runs of path coordinates look like a phone number.
- `docs/plans/plan-1-graphics.md`: the approved plan quotes the guard's own fake phone test fixture, and the approved plan must not be edited.
