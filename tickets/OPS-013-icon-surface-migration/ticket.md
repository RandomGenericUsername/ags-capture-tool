---
id: OPS-013
title: "Migrate the capture-tool icon call sites to the surface-aware platform chain"
kind: ops-task
status: in-progress
lane: direct
links:
  openspec: none
  bmad: none
worktree: .worktrees/OPS-013/
branch: ticket/OPS-013-icon-surface-migration
---

# Migrate the capture-tool icon call sites to the surface-aware platform chain

> `ops-task` MAY be read as `chore` (Shortcut mapping); the file MUST still declare `kind: ops-task`.
> An `ops-task` SHALL NOT declare a `parent:`. Trivial ops tasks may skip OpenSpec/BMAD ceremony but never skip git discipline (main-clean check + worktree + ticket branch).

## Work

Slice 7.2 of the `dotfiles-v3` OpenSpec change `add-icon-workbench`
(`tasks.md` §7.2) against `ags-platform` v1.4.0 (surface-aware icon chain,
`iconByStateKey(group, surface, key)` / `iconByVariant(group, surface, fn)`,
`schema_major 2` manifest gate) and `dotfiles-runtime` v1.7.1 (per-surface
artifacts plus the runtime-emitted manifest at
`$XDG_STATE_HOME/dotfiles/current/icons/icons.json`, `schemaVersion: 2`).

The corpus declares the `capture-tool` group on the `dark-glass` surface
(single-surface group, so artifacts keep the unprefixed `<stem>.svg` name).
The app consumes that group in two places, both still on the retired
two-argument API:

- `ui/shared/icons.ts` — `registryProvider.resolve("capture-tool", variant)`
  (the classic window's ten variant glyphs).
- `ui/shared/recording-cluster.tsx` — `registry.resolve("capture-tool",
  variant)` (the pause/play/stop panel glyphs).

Move both to one declarative `IconRef` each (`iconByVariant("capture-tool",
"dark-glass", …)`) resolved through the platform's one chain
(`resolveIcon`), so the surface is declared once, a wrong-surface request
blanks loudly, and the app never navigates the manifest by hand. Draw the
tagged `IconSource` (`file` | `name`, or blank) instead of a bare path.

Pin the dev tuple to `ags-platform` v1.4.0 (`contracts` stays v0.12.0) in
the `Makefile`, the CI workflow, the pin conformance test, the README and
the CHANGELOG. No composition pin edit here: the `apps.yaml` capture pin is
reported, not edited.

## Done-when

Both icon call sites resolve the `capture-tool` group through a
`dark-glass` `IconRef` on the platform chain, `make gates` is green against
`ags-platform` v1.4.0, and the release tag is annotated and pushed.
