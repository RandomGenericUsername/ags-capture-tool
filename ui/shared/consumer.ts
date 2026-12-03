/**
 * The app's manifest binding (doc 118 §4; OPS-015; REQ-155).
 *
 * The AUTHORED source is `icon-consumer.yaml`; the build generates
 * `icon-consumer.json` + `consumer-registry.json` from it (`make consumer`) and
 * the bundled JSON is the always-available fallback. Provisioning (and the
 * bench) also writes the validated projection to
 * `<XDG_DATA_HOME>/dotfiles/icon-consumers/capture.json`; the app reads that
 * runtime copy FIRST through the platform loader and falls back to the bundled
 * JSON when it is missing, invalid or names code this build does not register.
 *
 * A runtime file that exists but is unusable is logged once at module load and
 * never crashes startup. The Python notifier is deliberately NOT wired here:
 * its three variants are declared in the manifest's `scripts:` section and it
 * keeps its own constants.
 */

import manifestData from "../../icon-consumer.json"
import registryData from "../../consumer-registry.json"
import { loadRuntimeConsumerManifest } from "ags-platform/adapters/consumer-runtime"
import {
  readConsumerRegistry,
  type ConsumerManifest,
  type ConsumerRegistry,
} from "ags-platform/ports/consumer-manifest"
import {
  captureGlyph,
  selectConsumerManifest,
  type CaptureGlyph,
  type CaptureSlotId,
} from "../../lib/consumer"

/** The consumer id provisioning writes the runtime projection under. */
export const CONSUMER_ID = "capture"

/** The build-time code registry this build ships. */
export const CONSUMER_REGISTRY: ConsumerRegistry = readConsumerRegistry(registryData)

let manifest: ConsumerManifest | null = null
try {
  const loaded = selectConsumerManifest(
    loadRuntimeConsumerManifest(CONSUMER_ID, manifestData),
    manifestData,
    CONSUMER_REGISTRY,
    CONSUMER_ID,
  )
  manifest = loaded.manifest
  // The platform loader already logs a present-but-unusable runtime file once
  // (and a missing file is silent). Only the app-owned registry mismatch adds
  // its own log, once, at module load.
  if (loaded.registryMismatch === true) {
    console.error(`capture-tool: ${loaded.issue}`)
  }
} catch (error) {
  console.error(
    `capture-tool: consumer manifest is unusable; keeping fallback addresses: ${error}`,
  )
}

/**
 * The validated manifest this build binds; null only when even the bundled
 * manifest is a build bug (the slot lookup then answers the fallbacks).
 */
export const CONSUMER_MANIFEST = manifest

/** The manifest slot's address/size for a capture widget (fallback on absence). */
export function captureGlyphSlot(id: CaptureSlotId): CaptureGlyph {
  return captureGlyph(manifest, id)
}

export type { CaptureSlotId }
