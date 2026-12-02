// ---------------------------------------------------------------------------
// The consumer manifest gate (doc 118 §4; platform v1.9.0; OPS-015).
//
// `icon-consumer.yaml` is the ONE authored source: the capture window's panel,
// its five AGS slots and the preserved Python notifier's `scripts:` section.
// The build generates `icon-consumer.json` + `consumer-registry.json` from it;
// these tests read the BUILT JSON the app ships and validate it with the
// platform readers, so a hand edit cannot pass (`make consumer-check` is the
// drift gate).
//
// Asserted here:
//   1. the manifest is version 1, answers for THIS app, and carries the five
//      truthful slots, the panel and the three notifier script variants;
//   2. every slot/script binds a real corpus group/variant that serves the
//      slot's surface (`lintConsumerManifest`);
//   3. every code name is registered (`lintConsumerNames`);
//   4. the pure slot lookup resolves the manifest address/size, with the
//      pre-manifest fallback for a missing slot/manifest;
//   5. the widgets resolve through the slot (no hardcoded group/surface ref),
//      the Python notifier keeps its own constants and does not read the
//      manifest, and the retired `icon-consumers.yaml` is gone.
// ---------------------------------------------------------------------------

import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import {
  lintConsumerManifest,
  lintConsumerNames,
  readConsumerManifest,
  readConsumerRegistry,
} from "ags-platform/ports/consumer-manifest"
import { readIconGroup } from "ags-platform/ports/icon-manifest"
import { captureGlyph, FALLBACK_GLYPHS, type CaptureSlotId } from "../../lib/consumer.ts"

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, "..", "..")

function read(...parts: string[]): string {
  return readFileSync(join(ROOT, ...parts), "utf8")
}

const MANIFEST = readConsumerManifest(JSON.parse(read("icon-consumer.json")))
const REGISTRY = readConsumerRegistry(JSON.parse(read("consumer-registry.json")))

/** The pinned corpus projection the platform ships (dotfiles-assets v1.5.0). */
function corpus(): Record<string, ReturnType<typeof readIconGroup>> {
  const path = fileURLToPath(new URL("icons.json", import.meta.resolve("ags-platform")))
  const artifact = JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>
  const names = new Set<string>()
  for (const slot of MANIFEST.slots) names.add(slot.group)
  for (const panel of MANIFEST.panels) {
    for (const element of panel.elements) {
      const group = (element as { readonly group?: string }).group
      if (group !== undefined) names.add(group)
    }
  }
  for (const script of MANIFEST.scripts ?? []) names.add(script.group)
  const groups: Record<string, ReturnType<typeof readIconGroup>> = {}
  for (const name of names) groups[name] = readIconGroup(artifact[name], name)
  return groups
}

test("the manifest is the capture app's, version 1, with the five UI slots", () => {
  assert.equal(MANIFEST.version, 1)
  assert.equal(MANIFEST.id, "capture")
  assert.equal(MANIFEST.id, JSON.parse(read("app.manifest.json")).app)
  assert.deepEqual(
    MANIFEST.slots.map((slot) => ({
      id: slot.id,
      group: slot.group,
      surface: slot.surface,
      variant: slot.variant,
      size: slot.size,
    })),
    [
      { id: "capture-camera", group: "capture-tool", surface: "dark-glass", variant: "camera", size: 18 },
      { id: "capture-video", group: "capture-tool", surface: "dark-glass", variant: "video", size: 18 },
      { id: "capture-pause", group: "capture-tool", surface: "dark-glass", variant: "pause", size: 16 },
      { id: "capture-play", group: "capture-tool", surface: "dark-glass", variant: "play", size: 16 },
      { id: "capture-stop", group: "capture-tool", surface: "dark-glass", variant: "stop", size: 16 },
    ],
  )
  assert.deepEqual(
    MANIFEST.panels.map((panel) => ({
      id: panel.id,
      label: panel.label,
      trigger: panel.trigger,
      elements: panel.elements.map((element) => element.id),
    })),
    [
      {
        id: "capture-window",
        label: "Capture window",
        trigger: { slot: "capture-camera", open: "captureOpen" },
        elements: [
          "capture-window-camera",
          "capture-window-video",
          "capture-window-pause",
          "capture-window-play",
          "capture-window-stop",
        ],
      },
    ],
  )
});

test("the scripts section declares the Python notifier's three variants", () => {
  assert.deepEqual(MANIFEST.scripts, [
    { id: "notify-camera", group: "capture-tool", variant: "camera-accent" },
    { id: "notify-video", group: "capture-tool", variant: "video-accent" },
    { id: "notify-warning", group: "capture-tool", variant: "warning-caution" },
  ])
});

test("every slot and script binds a real corpus group/variant/surface", () => {
  assert.deepEqual(lintConsumerManifest(MANIFEST, corpus()), [])
});

test("every code name the manifest uses is registered", () => {
  assert.deepEqual(lintConsumerNames(MANIFEST, REGISTRY), [])
  assert.deepEqual(Object.keys(REGISTRY).sort(), ["actions", "conditions", "states", "values"])
  assert.ok(REGISTRY.states.includes("captureOpen"), "the trigger open flag")
});

test("the slot lookup resolves the manifest address and size, with the fallback intact", () => {
  for (const slot of MANIFEST.slots) {
    const id = slot.id as CaptureSlotId
    const glyph = captureGlyph(MANIFEST, id)
    assert.deepEqual(glyph, {
      group: slot.group,
      surface: slot.surface,
      variant: slot.variant,
      size: slot.size,
    })
    assert.deepEqual(captureGlyph(null, id), FALLBACK_GLYPHS[id])
  }
});

test("the AGS widgets resolve through the slot, not a hardcoded group/surface ref", () => {
  const icons = read("ui", "shared", "icons.ts")
  assert.match(icons, /import \{ captureGlyphSlot, type CaptureSlotId \} from "\.\/consumer"/)
  assert.match(icons, /captureGlyphSlot\(id\)/)
  assert.doesNotMatch(icons, /iconByVariant\(\s*"capture-tool"/, "no hardcoded group ref")

  const cluster = read("ui", "shared", "recording-cluster.tsx")
  assert.match(cluster, /import \{ captureSlotRef, type CaptureSlotId \} from "\.\/icons"/)
  assert.match(cluster, /clusterIcon\(paused \? "capture-play" : "capture-pause"\)/)
  assert.match(cluster, /clusterIcon\("capture-stop"\)/)
  assert.doesNotMatch(cluster, /iconByVariant/)
});

test("the Python notifier keeps its constants and does not read the manifest", () => {
  const python = read("bin", "capture-tool")
  assert.match(python, /NOTIFY_ICON_GROUP = "capture-tool"/)
  assert.match(python, /"screenshot": "camera-accent"/)
  assert.match(python, /"recording": "video-accent"/)
  assert.match(python, /"failure": "warning-caution"/)
  assert.doesNotMatch(python, /icon-consumer/);
});

test("the legacy declaration is retired", () => {
  assert.throws(() => read("icon-consumers.yaml"), "icon-consumers.yaml must be deleted")
});
