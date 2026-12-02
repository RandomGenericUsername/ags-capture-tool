// ---------------------------------------------------------------------------
// Platform-consumption acceptance tests.
//
// These make the standalone app's platform contract executable rather than
// prose:
//
//   1. no app-local icon-registry copy; the platform IconProvider is used
//      (spine AD-7);
//   2. theming routes through the platform Appearance plane; no direct
//      `app.apply_css` call survives (spine AD-13/AD-27);
//   3. no app -> app imports (spine AD-1): every relative import stays inside
//      this repo; the app depends on `ags-platform` and `contracts`, never on a
//      sibling app directory;
//   4. no bespoke event reader (spine AD-5).
//
// Source-text assertions, labelled as such: they pin wiring (which module a
// symbol is imported from), which is exactly what the acceptance criteria
// name. They do not execute the app.
// ---------------------------------------------------------------------------

import { test } from "node:test"
import assert from "node:assert/strict"
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { dirname, resolve, relative } from "node:path"

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, "../..")

const SKIP_DIRECTORIES = new Set([
  ".git",
  ".dev",
  ".worktrees",
  "@girs",
  "build",
  "dist",
  "node_modules",
  "templates",
  "tests",
])

/** Every app source file (`.ts`/`.tsx`), excluding generated/copied trees. */
function appSources(): string[] {
  const out: string[] = []
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir)) {
      if (SKIP_DIRECTORIES.has(entry)) continue
      const full = resolve(dir, entry)
      const st = statSync(full)
      if (st.isDirectory()) {
        walk(full)
      } else if (entry.endsWith(".ts") || entry.endsWith(".tsx")) {
        out.push(full)
      }
    }
  }
  walk(ROOT)
  return out.sort()
}

function read(path: string): string {
  return readFileSync(path, "utf8")
}

function rel(path: string): string {
  return relative(ROOT, path)
}

// ---------------------------------------------------------------------------
// 1. The icon-registry copy is gone; the platform provider is used
// ---------------------------------------------------------------------------

test("no app-local icon-registry copy survives", () => {
  assert.equal(
    existsSync(resolve(ROOT, "lib/icon-registry.ts")),
    false,
    "lib/icon-registry.ts must be gone — the platform IconProvider (AD-7) replaces it",
  )
  assert.equal(
    existsSync(resolve(ROOT, "lib/theme.ts")),
    false,
    "lib/theme.ts must not exist — theming routes through the platform Theme port (AD-13)",
  )
})

test("the capture icons resolve through the live runtime provider", () => {
  const icons = read(resolve(ROOT, "ui/shared/icons.ts"))
  assert.match(
    icons,
    /from "ags-platform\/adapters\/icon-runtime"/,
    "ui/shared/icons.ts must import the LIVE manifest chain (REQ-153)",
  )
  assert.match(
    icons,
    /runtimeResolveIcon\(captureSlotRef\(id\), id\)/,
    "captureIcon must resolve the manifest slot through runtimeResolveIcon",
  )
  assert.match(
    icons,
    /import \{ captureGlyphSlot, type CaptureSlotId \} from "\.\/consumer"/,
    "the group/surface/variant come from the consumer manifest slot",
  )
  assert.match(
    icons,
    /iconByVariant\(glyph\.group, glyph\.surface,/,
    "the ref is built from the slot's declared group/surface",
  )
  assert.doesNotMatch(
    icons,
    /from "ags-platform\/adapters\/icon"/,
    "the bundled-projection facade is the fallback, not the app's source (REQ-153)",
  )
  assert.doesNotMatch(
    icons,
    /[^a-zA-Z]resolveIcon\(/,
    "the bundled-projection resolveIcon must not be called by the app",
  )
  assert.doesNotMatch(
    icons,
    /registryProvider\.resolve\(/,
    "the retired two-argument provider call must not survive",
  )
})

test("the recording-cluster panel glyphs use the same surface-aware chain", () => {
  const cluster = read(resolve(ROOT, "ui/shared/recording-cluster.tsx"))
  assert.match(
    cluster,
    /import \{ captureSlotRef, type CaptureSlotId \} from "\.\/icons"/,
    "the cluster binds manifest slots, not a hardcoded group/surface",
  )
  assert.match(
    cluster,
    /runtimeResolveIcon\(captureSlotRef\(id\), id\)/,
    "the cluster resolves each slot via the live manifest chain",
  )
  assert.doesNotMatch(
    cluster,
    /iconByVariant/,
    "the cluster no longer declares its own group/surface ref",
  )
  assert.doesNotMatch(
    cluster,
    /from "ags-platform\/adapters\/icon"/,
    "the cluster must not read the bundled projection facade (REQ-153)",
  )
  assert.doesNotMatch(
    cluster,
    /[^a-zA-Z]resolveIcon\(/,
    "the bundled-projection resolveIcon must not be called by the cluster",
  )
  assert.doesNotMatch(
    cluster,
    /registry\.resolve\(/,
    "the retired two-argument registry call must not survive",
  )
  assert.doesNotMatch(cluster, /"system-/, 'no "system-" variant convention may survive')
})

// ---------------------------------------------------------------------------
// 2. Theming through the platform Appearance plane
// ---------------------------------------------------------------------------

test("the app applies its appearance through the platform Appearance adapter", () => {
  const app = read(resolve(ROOT, "app.tsx"))
  assert.match(
    app,
    /from "ags-platform\/adapters\/appearance"/,
    "app.tsx must import the platform Appearance adapter (AD-13/AD-27)",
  )
  assert.match(
    app,
    /createAppearance\(\{\s*configDir: "ags-capture",?\s*\}\)/,
    "the appearance must be scoped to the ags-capture config dir",
  )
  assert.match(app, /appearance\.apply\(\)/, "app.tsx must call appearance.apply()")
  assert.doesNotMatch(app, /theme\.apply\(\)|skin\.apply\(\)/)
})

test("no direct app.apply_css call survives in the app", () => {
  for (const path of appSources()) {
    assert.equal(
      /app\.apply_css\(/.test(read(path)),
      false,
      `${rel(path)} still calls app.apply_css directly — theming must route through the Theme port`,
    )
  }
})

// ---------------------------------------------------------------------------
// 3. No app -> app imports (AD-1)
// ---------------------------------------------------------------------------

const IMPORT_RE = /(?:from|import)\s+["']([^"']+)["']/g

test("every relative import stays inside this repo (AD-1)", () => {
  const offenders: string[] = []
  for (const path of appSources()) {
    const text = read(path)
    for (const m of text.matchAll(IMPORT_RE)) {
      const spec = m[1]
      // Bare specifiers (ags-platform, ags, gi://) are the allowed dependencies.
      if (!spec.startsWith(".")) continue
      const target = resolve(dirname(path), spec)
      if (target !== ROOT && !target.startsWith(ROOT + "/")) {
        offenders.push(`${rel(path)} -> ${spec}`)
      }
    }
  }
  assert.deepEqual(
    offenders,
    [],
    `the app must depend only on ags-platform/contracts, never on a sibling repo (AD-1):\n${offenders.join("\n")}`,
  )
})

// ---------------------------------------------------------------------------
// 4. No bespoke event reader (AD-5)
// ---------------------------------------------------------------------------

test("no app-local event client survives", () => {
  const offenders = appSources().filter((p) => /(?:event-bus|events)\.ts$/.test(p))
  assert.deepEqual(
    offenders.map(rel),
    [],
    "the app must not carry its own event client — the platform's shared client is the one (AD-5)",
  )
})
