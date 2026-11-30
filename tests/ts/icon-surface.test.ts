// ---------------------------------------------------------------------------
// Surface-aware icon consumption (REQ-149 slice 7.2).
//
// This executes the platform's one chain against the PINNED corpus manifest
// (`ags-platform/icons.json`, the runtime-emitted artifact's `schemaVersion: 2`
// projection) — it does not restate the app's own source text. It pins the two
// facts the migration depends on:
//
//   1. the `capture-tool` group is declared on the `dark-glass` surface and is
//      SINGLE-surface, so its artifact names stay unprefixed
//      (`capture-tool-<variant>.svg`) and the runtime path the app loads does
//      not move;
//   2. every variant the app draws resolves on that surface, and the same ref
//      asked for another surface blanks LOUDLY (`wrong-surface`) instead of
//      borrowing another surface's ink.
//
// A fake provider supplies the artifact name so the test stays desktop-free:
// the real registry binds the same chain to `GLib` + the runtime icons dir.
// ---------------------------------------------------------------------------

import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import {
  explainIconSource,
  iconArtifactName,
  iconByVariant,
  iconGroupSurfaces,
  iconVariantServes,
  type IconGroup,
  type IconProvider,
  type IconSurface,
} from "ags-platform/ports/icon-source"
import { readIconGroup, readIconManifest } from "ags-platform/ports/icon-manifest"

const manifest = readIconManifest(
  JSON.parse(
    readFileSync(
      fileURLToPath(new URL("icons.json", import.meta.resolve("ags-platform"))),
      "utf8",
    ),
  ),
)
const GROUP_NAME = "capture-tool"
const SURFACE: IconSurface = "dark-glass"

const group: IconGroup = readIconGroup(
  manifest.groups[GROUP_NAME],
  GROUP_NAME,
)

/** The platform registry's naming behavior, without GTK or a runtime dir. */
const provider: IconProvider = {
  barMappings: () => null,
  group: (name) => (name === GROUP_NAME ? group : null),
  resolve: (name, surface, variant) => {
    if (name !== GROUP_NAME) return null
    const row = group.variants.find((entry) => entry.name === variant)
    if (!row || !iconVariantServes(group, row, surface)) return null
    return {
      kind: "file",
      path: `/runtime/icons/${iconArtifactName(group, row, surface)}`,
    }
  },
}

/** Every variant the capture tool draws (rail/page glyphs + cluster glyphs). */
const DRAWN_VARIANTS = [
  "camera",
  "video",
  "region",
  "monitor",
  "window",
  "clipboard",
  "save",
  "speaker",
  "mic",
  "info",
  "pause",
  "play",
  "stop",
] as const

const captureIcon = iconByVariant<string>(GROUP_NAME, SURFACE, (variant) => variant)

test("the pinned manifest is the schemaVersion 2 artifact", () => {
  assert.equal(manifest.schemaVersion, 2)
})

test("the capture-tool group is declared on dark-glass and is single-surface", () => {
  assert.equal(group.surface, SURFACE)
  assert.deepEqual(iconGroupSurfaces(group), [SURFACE])
})

test("the group carries no retired system-* rows", () => {
  const stale = group.variants
    .map((variant) => variant.name)
    .filter((name) => name.startsWith("system-"))
  assert.deepEqual(stale, [], "the surface lives on the ref now, not in a variant name")
})

test("every drawn variant resolves on dark-glass with an unprefixed artifact", () => {
  for (const variant of DRAWN_VARIANTS) {
    const resolution = explainIconSource(provider, captureIcon, variant)
    assert.equal(resolution.ok, true, `${variant} must resolve on ${SURFACE}`)
    if (!resolution.ok) continue
    assert.equal(resolution.key, variant)
    assert.equal(resolution.source.kind, "file")
    if (resolution.source.kind !== "file") continue
    const file = resolution.source.path.split("/").pop()
    assert.equal(file, `capture-tool-${variant}.svg`)
  }
})

test("a wrong-surface request blanks loudly and never borrows another surface", () => {
  const wallpaperRef = iconByVariant<string>(GROUP_NAME, "wallpaper", (variant) => variant)
  const resolution = explainIconSource(provider, wallpaperRef, "pause")
  assert.equal(resolution.ok, false)
  if (resolution.ok) return
  assert.equal(resolution.reason, "wrong-surface")
  assert.equal(resolution.source, null)
  assert.equal(resolution.key, "pause")
})
