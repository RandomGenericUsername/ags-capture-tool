/**
 * The app's manifest binding (doc 118 §4; OPS-015).
 *
 * The AUTHORED source is `icon-consumer.yaml`; the build generates
 * `icon-consumer.json` + `consumer-registry.json` from it (`make consumer`) and
 * the app imports that JSON — no YAML parser, no second reader. The platform
 * validates the shape (`readConsumerManifest`/`readConsumerRegistry`); a shape
 * error is a build bug, so this module logs it and keeps the fallback addresses
 * rather than half-rendering the window.
 *
 * The Python notifier is deliberately NOT wired here: its three variants are
 * declared in the manifest's `scripts:` section and it keeps its own constants.
 */

import manifestData from "../../icon-consumer.json"
import registryData from "../../consumer-registry.json"
import {
  readConsumerManifest,
  readConsumerRegistry,
  type ConsumerManifest,
  type ConsumerRegistry,
} from "ags-platform/ports/consumer-manifest"
import {
  captureGlyph,
  type CaptureGlyph,
  type CaptureSlotId,
} from "../../lib/consumer"

let manifest: ConsumerManifest | null = null
try {
  manifest = readConsumerManifest(manifestData)
} catch (error) {
  console.error(
    `capture-tool: icon-consumer.json is not a valid consumer manifest: ${error}`,
  )
}

/** The validated manifest this build ships; null only on a build bug. */
export const CONSUMER_MANIFEST = manifest

/** The build-time code registry this build ships. */
export const CONSUMER_REGISTRY: ConsumerRegistry = readConsumerRegistry(registryData)

/** The manifest slot's address/size for a capture widget (fallback on absence). */
export function captureGlyphSlot(id: CaptureSlotId): CaptureGlyph {
  return captureGlyph(manifest, id)
}

export type { CaptureSlotId }
