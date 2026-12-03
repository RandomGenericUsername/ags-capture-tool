# ags-capture-tool

Standalone AGS screenshot/recording app: an AGS/GTK4 GUI over the preserved
Python backend CLI (`bin/capture-tool`). The repo root **is** the app package.
A recorder backend is selected behind an abstraction, so `gpu-screen-recorder`
and `wf-recorder` are swappable without redesigning the UI.

| Field | Value |
| --- | --- |
| Repo | `ags-capture-tool` |
| App id | `capture` |
| AGS instance | `capture` |
| Config dir | `ags-capture` |
| Window | `capture-window` |
| Launcher | `capture-ui` |
| Keybind description | Open capture UI |
| Manifest mode | `live` (`holdsUnsavedState: false`) |

`app.manifest.json` is the single identity source. The runtime discovers the
deployed config link, requires `manifest.instance == app.tsx instanceName ==
ags list`, and requires `manifest.configDir == the deployed link basename`
(`~/.config/ags-capture`).

The backend keeps its own deployed binary link name `capture-tool` and its
backend-owned config under `$XDG_CONFIG_HOME/capture-tool/config.json`; those
are backend contracts, not the AGS app identity.

## Repo layout

```text
app.tsx                  AGS entry point (instance capture)
app.manifest.json        identity tuple
icon-consumer.yaml       the authored consumer manifest (slots/panels/scripts)
icon-consumer.json       generated from the YAML by `make consumer` (the app import)
consumer-registry.json   generated code seam (state/value/condition/action names)
lib/                     pure appearance/refresh core
ui/appearance.ts         the process-wide per-window appearance registry
ui/classic/              ClassicWindow + screenshot/recording/settings pages
ui/shared/               row/group/icon builders (icon slots are refreshable)
domain/                  PURE: settings, UI state, monitor planning, argv
ports/                   interfaces only: no implementation, no I/O
adapters/                all GTK/GLib/process I/O (stores, launcher, monitors)
bin/capture-tool         preserved Python backend CLI (stdlib only)
tests/                   Node unit + copied app tests + Python backend pytest
templates/ags-app/       frozen copyable template for the next app repo
```

`domain/` and `ports/` remain pure by rule: no `ags/*` or `gi://*` imports.
`lib/` is also desktop-free, which is why the refresh core executes under plain
Node in the stock-runner gates.

## Appearance plane

The app consumes the Generations v3 Appearance plane (`contracts` v0.12.0 /
`ags-platform` v1.9.1). Palette, skin and mode are ONE immutable generation
behind `$XDG_STATE_HOME/dotfiles/current`. One module-level
`createAppearance({ configDir: "ags-capture" })` watches that one hop, verifies
`current/manifest.json`, reads `current/appearance/ags-capture.css` plus
`current/appearance/tokens.json`, and installs the composed sheet as one
USER-priority provider. `main()` calls `appearance.apply()`; there is no split
`theme.apply()` / `skin.apply()` and no `$XDG_CONFIG_HOME` appearance read.

The settings panel width is CSS-owned: `style.css` remains the bundled glass
fallback and its `min-width: 560px` governs the panel. The app reads no capture
layout token.

## Icons

The generated capture glyphs are the corpus `capture-tool` group, which the
`schema_major 2` manifest declares on the `dark-glass` surface (a single-surface
group, so its artifacts keep the unprefixed `capture-tool-<variant>.svg` name).
Both consumers — the classic window's rail/page glyphs and the recording
cluster's pause/play/stop panel glyphs — bind a SLOT from the app's
`icon-consumer.yaml` (`capture-camera`/`capture-video`/`capture-pause`/
`capture-play`/`capture-stop`) and resolve it through the platform's LIVE
manifest chain (`runtimeResolveIcon`, `ags-platform/adapters/icon-runtime`).
The group/surface come from the slot, so no widget repeats them. The app never
reads the corpus manifest or builds an artifact path by hand: the chain reads
the manifest the runtime emits at
`$XDG_STATE_HOME/dotfiles/current/icons/icons.json` (the platform's bundled
projection is only the pre-converge fallback), maps the variant to the
runtime-emitted artifact under that directory, blanks a wrong-surface request
loudly, and answers with a tagged `IconSource` (`file` | `name`) or blank. A
symbolic `name` degrades to the button's text label.

The group is shared with the preserved Python notifier (`bin/capture-tool`),
which draws three tinted variants (`camera-accent`, `video-accent`,
`warning-caution`) through the same rendered manifest and keeps its own
constants. The AGS app authors ONE `icon-consumer.yaml` (version 1, id
`capture`, doc 118 §4): the `capture-window` panel with the slots
`capture-camera`, `capture-video`, `capture-pause`, `capture-play`,
`capture-stop` (group `capture-tool`, surface `dark-glass`, literal variants),
plus a `scripts:` section declaring the notifier's three variants for the
engine/bench. `make consumer` builds `icon-consumer.json` +
`consumer-registry.json`; the widgets resolve slots from the JSON, not from a
hardcoded group/surface. At startup `ui/shared/consumer.ts` reads the
provisioned/bench-written projection at
`$XDG_DATA_HOME/dotfiles/icon-consumers/capture.json` first
(`loadRuntimeConsumerManifest`, platform v1.9.1), checks its code names against
the build registry and falls back to the bundled JSON when the file is missing,
invalid or unmatched. A present-but-unusable file is logged once; startup stays
non-fatal.

## Runtime contract: `appearance-refresh`

The runtime invokes `ags request appearance-refresh <genHash> -i capture` after
a generation is committed. The app:

1. resolves and installs the requested generation through
   `createAppearanceRefreshHandler(appearance, work)` — palette, skin and mode
   from `generations/<genHash>/`, or a verified `current` fallback;
2. the app-owned `work` fans out to **every live per-monitor window** and, in
   order:
   - clears the built icon images (the app's only palette-dependent cache),
   - reloads the generated capture icons from
     `$XDG_STATE_HOME/dotfiles/current/icons` and rebuilds each `Gtk.Image`,
   - re-measures/re-asserts the layer-surface size;
3. answers with exactly one JSON string: `{"applied":"<genHash>"}`,
   `{"deferred":"reason","genHash":"<genHash>"}` or
   `{"failed":"reason","retryable":true|false,"genHash":"<genHash>"}`.

The per-monitor windows are **updated in place, never destroyed or recreated**.
The active screenshot/recording/settings surface, the mode switch, the open
inline path editor, the selected option groups and the one shared
`createUiState()` object all survive. Overlapping requests answer
`{"deferred":"busy","genHash":"<genHash>"}` rather than queueing.

The refresh is idempotent by generation hash. A stale pointer is deferred with
the requested hash and installs nothing; a throw is not recorded as applied, so
the next trigger retries the same generation.

### Residual (explicit)

A full window teardown/rebuild is deliberately not used: it cannot preserve the
active view/focus, the open inline path editor and the pages' captured group
lists safely. The safe refresh therefore rebuilds **icon widgets and CSS** in
place. The structural widget tree is not recreated; a future palette-dependent
non-icon widget must add its own step to `AppearanceSurface`. Capture has no
such widget today — palette colour lives in `style.css`, which the composed
appearance provider reloads.

## Local development

The program tuple is `ags-platform` `v1.9.1` / `contracts` `v0.12.0`, local-only
in this run. The local gates symlink both under `.dev/` (gitignored): the
platform from `../ags-platform`, and contracts from `../contracts` via `make
conformance`.

```sh
ln -s ../../../ags-platform .dev/ags-platform/v1.9.1   # or use AGS_PLATFORM_DEV
make test          # pure unit + copied app tests (Node only)
make consumer      # regenerate icon-consumer.json + consumer-registry.json
make consumer-check  # fail when the generated consumer artifacts are stale
make conformance   # manifest + handler + template gate
make backend       # Python backend pytest suite (uv)
make typecheck     # LOCAL desktop stack: ags + GIR declarations
make bundle        # LOCAL: ags bundle app.tsx build/capture.js
make gates         # all of the above
```

`make test`, `make conformance` and `make backend` are the stock-runner gates.
Typecheck is local and authoritative; CI deliberately has no self-hosted job.

Run the app:

```sh
ags run -d .
ags request toggle -i capture   # or the provisioned capture-ui launcher
```

## Creating the next app repo

Copy `templates/ags-app/` to the new repo root, fill the placeholders declared
in `templates/ags-app/template.json`, then run `make test` and `make
conformance`. No generator is required. Keep the template frozen per release
(AD-33).

## Consumer surfaces

`dotfiles-v3`/`dotfiles-provision` own the app list, install tag, config link
and launcher; `dotfiles-assets` owns the keybind described as **Open capture
UI**. This repo does not provision or edit those repos; it proves only the
app-side contract.
