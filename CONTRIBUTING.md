# Contributing to PILEHEADS

PILEHEADS is a public-view, independently developed product. Public visibility is not an open-source license; the rights statement in the [README](README.md) applies.

## Local development

Use Node.js 24 and npm. Run `npm run ci:install` for locked root and web installs; `npm run ci:fast` for the established fast checks; use `npm run ci:full` for production-build and browser acceptance when relevant. See [CI guidance](docs/CI.md) for exact workflow gates and [repository maintenance](docs/repository.md) for source/generated boundaries.

## Change boundaries

- Preserve authoritative game rules, room revision semantics, privacy, existing public URLs and persistence keys unless an intentional migration is part of the change.
- Edit the canonical engine, not its generated browser bundle; synchronize it and verify parity.
- Keep generated output and local credentials out of Git. Do not publish private player data or unverified production claims.
- Prefer focused PRs. Add behavior-level regression coverage when behavior changes, and use the existing CI workflow rather than adding duplicate runners.
- Update the [documentation index](docs/README.md) when adding a document. Mark plans and historical evidence explicitly.

Report security problems privately using [SECURITY.md](SECURITY.md).
