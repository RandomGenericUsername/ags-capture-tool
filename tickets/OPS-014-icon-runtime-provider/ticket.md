---
id: OPS-014
title: "Resolve capture icons from the live runtime manifest and declare the consumer"
kind: ops-task
status: done
lane: direct
links:
  openspec: none
  bmad: none
worktree: .worktrees/OPS-014/
branch: ticket/OPS-014-icon-runtime-provider
---

# Resolve capture icons from the live runtime manifest and declare the consumer

> `ops-task` MAY be read as `chore` (Shortcut mapping); the file MUST still declare `kind: ops-task`.
> An `ops-task` SHALL NOT declare a `parent:`. Trivial ops tasks may skip OpenSpec/BMAD ceremony but never skip git discipline (main-clean check + worktree + ticket branch).

## Work

`ags-platform` v1.8.1 adds the live-manifest icon provider (REQ-153) and the
tool-side consumer declaration (REQ-152, BUG-004/BUG-005). The app still
resolves through the PLATFORM'S BUNDLED `icons.json` projection
(`resolveIcon` / `registryProvider`), which goes stale the moment the corpus
adds a group (BUG-003: 207 blank resolutions). Move the app to the source every
app is meant to read.

- `ui/shared/icons.ts` and `ui/shared/recording-cluster.tsx` resolve their
  existing `iconByVariant("capture-tool", "dark-glass", …)` refs through
  `runtimeResolveIcon` (`ags-platform/adapters/icon-runtime`), which reads
  `$XDG_STATE_HOME/dotfiles/current/icons/icons.json` with the bundled
  projection only as the pre-converge fallback. Ref constructors and
  `IconRef`/`IconSource` types come from the pure
  `ags-platform/ports/icon-source`; the text-label fallback stays.
- Add `icon-consumers.yaml` (version 1, `id: capture`, `surfaces:
  [dark-glass]`, `groups: [capture-tool]`, one `Capture tool` / `window`
  category). The category omits `surface` because `window` already defaults to
  `dark-glass`; the group is shared with the Python notifier, which draws
  `camera-accent`, `video-accent`, `warning-caution` through the rendered
  manifest.
- Add `tests/ts/icon-consumers.test.ts`: `readIconConsumerDeclaration` on the
  real file (id, resolved-surface union, group union, category shape) plus
  `lintIconConsumers` against the pinned corpus manifest.
- Bump the dev tuple to `ags-platform` v1.8.1 (`contracts` stays v0.12.0) in
  the `Makefile`, the CI tag checkout, the conformance pin test and the README.

No composition pin edit here: the `apps.yaml` capture pin is reported, not
edited.

## Done-when

Both icon consumers resolve through the live runtime provider,
`icon-consumers.yaml` passes the shape + lint test, `make gates` is green
against `ags-platform` v1.8.1, and the release tag is annotated and pushed.

## Changes

- `ui/shared/icons.ts:10-22,101` — `runtimeResolveIcon` import + call; ref
  types/constructor from `ags-platform/ports/icon-source`.
- `ui/shared/recording-cluster.tsx:11-22,113,119` — same swap for the
  toggle/stop glyphs.
- `icon-consumers.yaml` (new) — the version-1 declaration.
- `tests/ts/icon-consumers.test.ts` (new) — shape + corpus lint.
- `tests/ts/platform-consumption.test.ts:86-146` — pins the runtime provider
  import and refuses the bundled-projection facade in both consumers.
- `Makefile:3-14,34-35,83-92`, `.github/workflows/ci.yml:7-9,31-32`,
  `tests/app-contract.test.mjs:272-276` — tuple `ags-platform` v1.8.1 /
  `contracts` v0.12.0; `make deps` also installs `yaml@2` for the
  declaration test.
- `README.md`, `CHANGELOG.md` — v0.7.4 record.

## Evidence

| Claim | Command / file | Result |
| --- | --- | --- |
| No bundled-projection call site survives | `grep -rn "resolveIcon\\|registryProvider" ui/ lib/ domain/ ports/ adapters/ app.tsx` | only `runtimeResolveIcon` matches |
| Declaration shape + corpus lint | `node --import ./tests/ts/resolve-hooks.mjs --test tests/ts/icon-consumers.test.ts` | 6 pass / 0 fail |
| Unit + validation + TS suites | `make test` | 416 tests pass (`tsc -p tests/tsconfig.tests.json` 0 errors), exit 0 |
| Conformance | `make conformance` | 17/17, exit 0 |
| Backend | `make backend` | 114 passed, exit 0 |
| Bundle | `make bundle` | `build/capture.js` 2,264,100 bytes |
| Desktop typecheck | `make typecheck` | 0 errors in-tree (28 tolerated `/usr/share/ags/js`, 0 platform), exit 0 |

Gates command (worktree root, foreground):

```sh
AGS_PLATFORM_DEV=/home/inumaki/Development/dotfiles/ags-platform \
CONTRACTS_ROOT=/home/inumaki/Development/dotfiles/contracts make gates
```

## Dangling variant references

`capture-tool` carries 17 corpus variants (`ags-platform/icons.json`). What
draws what:

| Drawn by | Variants |
| --- | --- |
| AGS UI (`ui/shared/icons.ts` rail/page glyphs) | `camera`, `video` |
| AGS UI (`ui/shared/recording-cluster.tsx`) | `pause`, `play`, `stop` |
| Python notifier (`bin/capture-tool`, `NOTIFY_VARIANTS`) | `camera-accent`, `video-accent`, `warning-caution` |

Dangling, reported here and deliberately NOT deleted (corpus art is not this
repo's to remove):

- `warning` — corpus variant no consumer draws (the notifier uses the tinted
  `warning-caution` instead).
- `region`, `monitor`, `window`, `clipboard`, `save`, `speaker`, `mic`, `info`
  — declared in the `IconVariant` union but never passed to `captureIcon` /
  `withIcon`; `save`/`clipboard` appear elsewhere only as screenshot-output
  setting values, and `region`/`window`/`monitor` as capture-target
  vocabulary, not icon variants.
- The three notifier variants are Python-owned constants outside the
  TypeScript union by design; they are covered by the shared group
  declaration, not by `IconVariant`.

## Release

- Annotated tag `v0.7.4`; `main` merged and pushed with the tag.
- Composition consumer value to report (not edited here):
  `dotfiles/provisioning/apps.yaml` capture `repo`/`tag` → `ags-capture-tool`
  `v0.7.4`.
