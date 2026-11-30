---
id: OPS-013
title: "Migrate the capture-tool icon call sites to the surface-aware platform chain"
kind: ops-task
status: done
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

## Changes

- `ui/shared/icons.ts:26-69` — one `CAPTURE_ICON_REF`
  (`iconByVariant("capture-tool", "dark-glass", …)`) and `resolveIcon` in
  `captureIcon`; `registryProvider.resolve` gone.
- `ui/shared/recording-cluster.tsx:11-84` — one `CLUSTER_ICON` ref, a local
  `applyIconSource` that draws the tagged `IconSource` (blank clears), and
  `resolveIcon` for the toggle/stop glyphs; `registry.resolve` gone.
- `tests/ts/icon-surface.test.ts` — executes the platform chain against the
  pinned `ags-platform/icons.json` (`schemaVersion 2`): the group is
  `dark-glass` + single-surface, all 13 drawn variants resolve to the
  unprefixed `capture-tool-<variant>.svg`, no `system-*` rows, and a
  `wallpaper` ref blanks with `wrong-surface`.
- `tests/ts/platform-consumption.test.ts` — pins the surface-aware call shape
  and the absence of the retired calls / `"system-"` convention.
- `Makefile:9`, `.github/workflows/ci.yml:31-32`, `tests/app-contract.test.mjs`
  and `README.md` — the dev tuple is `ags-platform` v1.4.0 / `contracts`
  v0.12.0.
- `CHANGELOG.md` — v0.7.3 entry.

## Evidence

Runtime-manifest consumption goes through the platform seam: the group view and
the one chain come from `ags-platform/adapters/icon` + `ports/icon-manifest`
(the `schemaVersion: 2` gate), and the artifact path is derived by the registry
under `$XDG_STATE_HOME/dotfiles/current/icons`; the app reads no `icons.json`
itself. No platform change was required, so nothing in `ags-platform` was
edited.

| Claim | Command / file | Result |
| --- | --- | --- |
| Pre-migration break against v1.4.0 | `make typecheck` (worktree, baseline) | exit 1: `ui/shared/icons.ts(72,35): TS2554 Expected 3 arguments, but got 2`; `ui/shared/recording-cluster.tsx(58,19): TS2554` |
| Corpus surface | `ags-platform/icons.json` group `capture-tool` | `"surface": "dark-glass"`, no `serves` (single-surface), 13 variants incl. `pause`/`play`/`stop`, no `bar_mappings` |
| Chain on the pinned manifest | `node --import ./tests/ts/resolve-hooks.mjs --test tests/ts/icon-surface.test.ts` | 5 pass / 0 fail: v2 artifact, `dark-glass` + single-surface, no `system-*`, all 13 variants → `capture-tool-<variant>.svg`, wrong-surface blank |
| Unit + validation + TS suites | `make test` | unit 10/10, validation 2/2, TS 410/410, `tsc -p tests/tsconfig.tests.json` 0 errors, exit 0 |
| Conformance | `make conformance` | 17/17, exit 0 |
| Backend | `make backend` | 114 passed, exit 0 |
| Bundle | `make bundle` | `build/capture.js` 2,220,800 bytes; decoded payload has `capture-tool`/`dark-glass`/`dotfiles/current/icons`, zero `registryProvider.resolve` |
| Desktop typecheck | `make typecheck` | 0 errors in-tree (28 tolerated `/usr/share/ags/js`, 0 platform), exit 0 |
| All gates | `make gates` | exit 0 |
| Scope stayed in this repo | `git diff --name-only main..HEAD` | `Makefile`, `.github/workflows/ci.yml`, `README.md`, `CHANGELOG.md`, `ui/shared/{icons.ts,recording-cluster.tsx}`, `tests/...`, `tickets/...` only |

Gates command (worktree root, foreground):

```sh
AGS_PLATFORM_DEV=/home/inumaki/Development/dotfiles/ags-platform \
CONTRACTS_ROOT=/home/inumaki/Development/dotfiles/contracts make gates
```

Log: `/tmp/opencode/ops-013/gates.log`.

## Release

- Annotated tag `v0.7.3` on the closeout commit; `main` fast-forward merged and
  pushed with the tag.
- Composition consumer value to report (not edited here):
  `dotfiles/provisioning/apps.yaml` capture `repo`/`tag` → `ags-capture-tool`
  `v0.7.3`.
