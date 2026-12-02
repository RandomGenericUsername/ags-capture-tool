import { Gtk } from "ags/gtk4"
// The platform's icon chain (spine AD-4/AD-7) replaces the app-local
// lib/icon-registry.ts copy: the same rendered-icon pipeline the bar and
// hypr-pano consume, so a palette change restyles this window too. A ref
// declares the group AND the surface it sits on — the surface is part of the
// address since REQ-149 — and the chain answers with a tagged `IconSource` (a
// rendered `file` or a symbolic `name`, AD-18) or a blank that renders nothing.
// Only a file is usable here; a `name` degrades to the button's text label.
//
// LIVE MANIFEST (REQ-153). Resolution goes through `runtimeResolveIcon`, which
// reads the manifest the runtime EMITS at
// `$XDG_STATE_HOME/dotfiles/current/icons/icons.json`. The platform's bundled
// `icons.json` projection is only the pre-converge fallback, so a corpus group
// added after a platform tag is visible without a platform release. The ref
// constructors and types are the pure port; only the resolve step is bound to
// GLib.
// The manifest binds the glyphs (doc 118 §4): group, surface, variant and size
// come from the `capture-camera`/`capture-video`/`capture-pause`/`capture-play`/
// `capture-stop` slots in `icon-consumer.yaml`, through the build-generated
// `icon-consumer.json`. The widget names a SLOT; it never repeats the group or
// surface. A missing slot falls back to the pre-manifest address in
// `lib/consumer.ts`, so the rail still paints.
import { runtimeResolveIcon } from "ags-platform/adapters/icon-runtime"
import {
  iconByVariant,
  type IconRef,
  type IconSource,
} from "ags-platform/ports/icon-source"
import { captureGlyphSlot, type CaptureSlotId } from "./consumer"

export type { CaptureSlotId }

// ---------------------------------------------------------------------------
// Icons: resolved through the platform icon provider. Every button keeps its
// text label, so a missing manifest/render degrades to text — never a crash.
//
// LIVE-PALETTE REFRESH (AD-27). The generated capture icons are palette-
// tinted SVG files under `$XDG_STATE_HOME/dotfiles/current/icons`; the runtime
// regenerates them on a palette change. A `Gtk.Image` built from the old file
// keeps the old palette rendering, so each icon-bearing box records a slot
// that can be cleared and rebuilt in place. `IconSlots` is per-window state:
// the window registers `clear` + `refresh` with its appearance surface, and
// the app-level registry fans a palette refresh out to every live window.
//
// Only the image child is replaced. The label, the box, its handlers and the
// surrounding widget tree stay the same object, which is what keeps the active
// surface and focus alive across a refresh.
// ---------------------------------------------------------------------------

// The slot ids (and their variant names) live in `icon-consumer.yaml`; the
// pure lookup in `lib/consumer.ts` is the only place the pre-manifest address
// remains as a fallback.

/**
 * The ref for a manifest slot: the group and surface come from the slot, not
 * from this module. A wrong-surface request still blanks loudly inside the
 * platform chain; the manifest is reviewed against the corpus at build.
 */
export function captureSlotRef(id: CaptureSlotId): IconRef<CaptureSlotId> {
  const glyph = captureGlyphSlot(id)
  return iconByVariant(glyph.group, glyph.surface, () => glyph.variant)
}

/** One icon-bearing box: the image it currently holds, and how to rebuild it. */
export interface IconSlot {
  /** Remove the current image child, leaving the label as the fallback. */
  clear(): void
  /** Clear, then resolve and prepend a fresh image for the new palette. */
  refresh(): void
}

/** The per-window set of icon slots used by its appearance surface. */
export interface IconSlots {
  add(slot: IconSlot): void
  clear(): void
  refresh(): void
}

export function createIconSlots(): IconSlots {
  const slots: IconSlot[] = []
  return {
    add(slot: IconSlot): void {
      slots.push(slot)
    },
    clear(): void {
      for (const slot of slots) slot.clear()
    },
    refresh(): void {
      for (const slot of slots) slot.refresh()
    },
  }
}

export function captureIcon(id: CaptureSlotId): Gtk.Widget | null {
  const glyph = captureGlyphSlot(id)
  // The live-manifest chain returns an `IconSource`; a symbolic `name` (bare
  // desktop, no rendered art) has no path to load here, so it falls back to
  // the text label.
  const source: IconSource | null = runtimeResolveIcon(captureSlotRef(id), id)
  const path = source !== null && source.kind === "file" ? source.path : null
  if (path === null) return null
  try {
    // Gtk.Image + pixel_size (bar precedent): forces the SVG to render at
    // exactly the slot's size. Gtk.Picture + set_size_request is NOT
    // equivalent — the request is only a minimum and the 1024px SVG natural
    // size still drives measurement, inflating every tile to screen scale.
    const image = Gtk.Image.new_from_file(path)
    image.set_pixel_size(glyph.size)
    image.set_halign(Gtk.Align.CENTER)
    image.set_valign(Gtk.Align.CENTER)
    return image
  } catch (error) {
    console.error(`capture-tool: cannot load icon ${path}: ${error}`)
    return null
  }
}

/**
 * Prepend the resolved icon to a button-content box (label stays as fallback)
 * and register the slot for live palette refreshes. The size is the manifest
 * slot's declared size.
 */
export function withIcon(id: CaptureSlotId, slots: IconSlots) {
  return (self: Gtk.Box) => {
    let current: Gtk.Widget | null = null

    const clear = () => {
      if (current === null) return
      self.remove(current)
      current = null
    }

    const refresh = () => {
      clear()
      const icon = captureIcon(id)
      if (icon !== null) {
        self.prepend(icon)
        current = icon
      }
    }

    refresh()
    slots.add({ clear, refresh })
  }
}
