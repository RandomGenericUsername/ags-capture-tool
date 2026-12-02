---
id: OPS-015
title: "Adopt the authored consumer manifest (icon-consumer.yaml)"
kind: ops-task
status: in-progress
lane: direct
links:
  openspec: none
  bmad: none
worktree: .worktrees/OPS-015/
branch: ticket/OPS-015-icon-consumer-manifest
---

# Adopt the authored consumer manifest (icon-consumer.yaml)

> `ops-task` MAY be read as `chore` (Shortcut mapping); the file MUST still declare `kind: ops-task`.
> An `ops-task` SHALL NOT declare a `parent:`. Trivial ops tasks may skip OpenSpec/BMAD ceremony but never skip git discipline (main-clean check + worktree + ticket branch).

## Work

Program REQ-149 (doc 118 §4) replaces the tool-side `icon-consumers.yaml`
declaration with ONE authored `icon-consumer.yaml`: slots, panels, scripts,
plus a build-time `consumer-registry.json`. The app resolves its glyphs from
the manifest (through the build-generated JSON) instead of hardcoding the
group/surface at the call site.

- Add `icon-consumer.yaml` (version 1, `id: capture`): panel `capture-window`
  with slots `capture-camera`, `capture-video`, `capture-pause`,
  `capture-play`, `capture-stop` (group `capture-tool`, surface `dark-glass`,
  literal variants); a `scripts:` section declaring the preserved Python
  notifier's three variants (`camera-accent`, `video-accent`,
  `warning-caution`) as `notify-camera`, `notify-video`, `notify-warning`.
- Add `scripts/gen-icon-consumer.mjs` (the bar's YAML→JSON bridge): converts
  the YAML with host `python3` + PyYAML, validates with the platform v1.9.0
  readers and lints the corpus, writes `icon-consumer.json` +
  `consumer-registry.json`; `--check` is the drift gate. `make consumer` /
  `make consumer-check`, with consumer-check in `make ci`.
- Add `lib/consumer.ts` (pure slot lookup with fallbacks) and
  `lib/consumer-registry.ts`; `ui/shared/icons.ts` builds its refs from the
  manifest slot (group/surface/variant) and `ui/shared/recording-cluster.tsx`
  picks the pause/play/stop slot. Text-label fallbacks stay.
- The Python notifier keeps its constants: the `scripts:` section declares
  the usage for the engine/bench; the Python does not read the manifest.
- Bump `AGS_PLATFORM_VERSION` to `v1.9.0` (Makefile, CI ref/path, conformance
  pin test, README); add tests for the manifest shape/corpus lint, the
  registry, and slot lookup.

## Done-when

`make gates` is green, `icon-consumer.yaml` / `icon-consumer.json` /
`consumer-registry.json` are committed, the annotated patch tag is pushed and
the pin is reported (no composition edit here).
