/**
 * The manifest slot lookup, PURE (doc 118 §4; platform v1.9.0).
 *
 * The app loads `icon-consumer.json` (built from the authored
 * `icon-consumer.yaml`) and resolves its glyphs by SLOT, not by repeating
 * `("capture-tool", "dark-glass")` at every widget. Keeping the lookup pure
 * means the tests resolve exactly the slots the live widgets do, with no GLib
 * or AGS import.
 *
 * A slot is the ONLY place an icon is bound. A missing/malformed slot answers
 * the pre-manifest address and size, so the window keeps painting instead of
 * blanking; a wrong-surface request still blanks loudly in the platform chain
 * (that is a corpus bug, not a fallback case).
 */

import type {
  ConsumerManifest,
  ConsumerSlot,
} from "ags-platform/ports/consumer-manifest"
import type { IconSurface } from "ags-platform/ports/icon-source"

/** The group every capture glyph is drawn from. */
export const CAPTURE_GROUP = "capture-tool"

/** The one surface the `capture-tool` group serves in the corpus. */
export const CAPTURE_SURFACE: IconSurface = "dark-glass"

/** The facts a widget needs to resolve one slot. */
export interface CaptureGlyph {
  readonly group: string
  readonly surface: IconSurface
  readonly variant: string
  readonly size: number
}

/**
 * The slot ids the AGS UI binds, with the pre-manifest address/size. This is
 * the degraded path only; the manifest is authoritative when present.
 */
export const FALLBACK_GLYPHS = Object.freeze({
  "capture-camera": {
    group: CAPTURE_GROUP,
    surface: CAPTURE_SURFACE,
    variant: "camera",
    size: 18,
  },
  "capture-video": {
    group: CAPTURE_GROUP,
    surface: CAPTURE_SURFACE,
    variant: "video",
    size: 18,
  },
  "capture-pause": {
    group: CAPTURE_GROUP,
    surface: CAPTURE_SURFACE,
    variant: "pause",
    size: 16,
  },
  "capture-play": {
    group: CAPTURE_GROUP,
    surface: CAPTURE_SURFACE,
    variant: "play",
    size: 16,
  },
  "capture-stop": {
    group: CAPTURE_GROUP,
    surface: CAPTURE_SURFACE,
    variant: "stop",
    size: 16,
  },
} satisfies Readonly<Record<string, CaptureGlyph>>)

/** The slots the capture window declares. */
export type CaptureSlotId = keyof typeof FALLBACK_GLYPHS

/** A declared slot by id, or `undefined` when the manifest does not carry it. */
export function findSlot(
  manifest: ConsumerManifest | null,
  id: string,
): ConsumerSlot | undefined {
  return manifest?.slots.find((slot) => slot.id === id)
}

/**
 * The address and size of a capture slot. Group/surface/variant/size come from
 * the MANIFEST when the slot exists; a state slot (none today) has no literal
 * variant, so the fallback's variant is used. A missing manifest/slot answers
 * the fallback unchanged.
 */
export function captureGlyph(
  manifest: ConsumerManifest | null,
  id: CaptureSlotId,
): CaptureGlyph {
  const fallback = FALLBACK_GLYPHS[id]
  const slot = findSlot(manifest, id)
  if (slot === undefined) return fallback
  return {
    group: slot.group,
    surface: slot.surface,
    variant: slot.variant ?? fallback.variant,
    size: slot.size ?? fallback.size,
  }
}
