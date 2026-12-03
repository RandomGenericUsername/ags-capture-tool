---
id: OPS-016
title: "Load the runtime consumer manifest with a bundled fallback"
kind: ops-task
status: in-progress
lane: direct
links:
  openspec: none
  bmad: none
worktree: .worktrees/OPS-016/
branch: ticket/OPS-016-runtime-consumer-manifest
---

# Load the runtime consumer manifest with a bundled fallback

> `ops-task` MAY be read as `chore` (Shortcut mapping); the file MUST still declare `kind: ops-task`.
> An `ops-task` SHALL NOT declare a `parent:`. Trivial ops tasks may skip OpenSpec/BMAD ceremony but never skip git discipline (main-clean check + worktree + ticket branch).

## Work

Platform v1.9.1 adds the shared runtime consumer-manifest loader (REQ-155):
`loadRuntimeConsumerManifest(id, bundled)` reads
`$XDG_DATA_HOME/dotfiles/icon-consumers/<id>.json`, validates it and returns
`{ manifest, source: "runtime" | "bundled", issue? }`, falling back to the
bundled copy. Provisioning writes the projection; the bench can write it to
apply an edit live; the app applies it on restart.

- `ui/shared/consumer.ts`: replace the bundled-only load with
  `loadRuntimeConsumerManifest("capture", manifestData)`; bind the returned
  manifest everywhere (`CONSUMER_MANIFEST`, `captureGlyphSlot`). Keep the
  bundled JSON as the fallback.
- `lib/consumer.ts` (pure): add `selectConsumerManifest`, which lints the loaded
  manifest's code names against the build registry (`lintConsumerNames`) and
  returns the bundled manifest when they do not match. Startup stays
  non-fatal.
- Log the `issue` once at module load when a present runtime file is unusable;
  a missing file is normal and silent.
- Bump `AGS_PLATFORM_VERSION` to `v1.9.1` (Makefile, CI ref/path, conformance
  pin test, README/AGENTS comments).
- Tests: runtime preferred, missing → bundled, invalid → bundled, registry
  mismatch → bundled, and slots still resolve through the selected manifest.

## Done-when

`make gates` is green, the runtime loader + pure selection seam are committed,
the annotated patch tag `v0.8.1` is pushed and the pin is reported (no
composition edit here).

## Files changed

- `ui/shared/consumer.ts` — runtime-first load through
  `loadRuntimeConsumerManifest`; manifest from the loader; one issue log;
  bundled fallback.
- `lib/consumer.ts` — pure `selectConsumerManifest` (registry lint + bundled
  fallback); slot lookup unchanged.
- `tests/ts/consumer-manifest.test.ts` — runtime preferred, missing, invalid,
  registry mismatch, slot resolution through the selected manifest, source
  binding.
- `Makefile` / `.github/workflows/ci.yml` / `tests/app-contract.test.mjs` /
  `README.md` / `CHANGELOG.md` — pin `v1.9.1`, runtime manifest docs.
- `tickets/INDEX.md` + this ticket.

## Evidence

- Pending: `make gates` on the fresh worktree.

## Commits

| Commit | Subject |
| --- | --- |
| pending | `docs(OPS-016): file the runtime consumer-manifest ticket` |
| pending | `feat(OPS-016): load the runtime consumer manifest with a bundled fallback` |
| pending | `docs(OPS-016): record the runtime consumer-manifest evidence` |

## Deviations / notes

- The bundled-only load lives in `ui/shared/consumer.ts` (the GLib-facing
  binding), not in `lib/consumer.ts`; the pure registry selection seam was
  added to `lib/consumer.ts` so the stock Node suite can exercise it without
  GLib.
- No composition pin edit here: the `apps.yaml` capture pin is reported, not
  edited.

## Status

In progress on `ticket/OPS-016-runtime-consumer-manifest`; worktree
`.worktrees/OPS-016/`, base `3d78506` (main, `v0.8.0`). Only this repository is
modified.
