// ---------------------------------------------------------------------------
// The consumer icon-usage declaration (spine AD-16/AD-21; platform v1.8.1).
//
// `icon-consumers.yaml` at the repo root says WHICH corpus group this app
// paints, on which surface, and from which kind of slot. The runtime does not
// read it (the corpus manifest says what ART exists); it is the workbench/tool
// side of the contract, read with `readIconConsumerDeclaration` and linted
// against the pinned corpus.
//
// These tests execute the platform reader on the real file rather than
// restating its text, and keep the declaration honest against the corpus:
//
//   1. the file parses and passes the version-1 shape gate, answering for THIS
//      app id (the declaration cannot speak for another consumer);
//   2. `surfaces` is exactly the union of the RESOLVED category surfaces and
//      `groups` is exactly the union of the category groups — the two
//      cross-checks the reader enforces, re-derived from the data here;
//   3. `capture-tool` is a corpus group that serves `dark-glass`, so the
//      surface lint is clean. A wallpaper-only group in this window category
//      would fail here, not at paint time.
//
// `window` defaults to `dark-glass` (`ICON_SURFACE_FOR_CONTEXT`), so the
// category omits `surface`; assertion 2 pins the resolved value either way.
// ---------------------------------------------------------------------------

import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { parse as parseYaml } from "yaml"
import {
  iconConsumerCategorySurface,
  lintIconConsumers,
  readIconConsumerDeclaration,
} from "ags-platform/ports/icon-consumers"
import { readIconGroup, readIconManifest } from "ags-platform/ports/icon-manifest"
import { iconGroupSurfaces, type IconGroup } from "ags-platform/ports/icon-source"

const DECLARATION_PATH = fileURLToPath(
  new URL("../../icon-consumers.yaml", import.meta.url),
)
const MANIFEST_PATH = fileURLToPath(
  new URL("icons.json", import.meta.resolve("ags-platform")),
)
const MANIFEST_PATH_APP = fileURLToPath(
  new URL("../../app.manifest.json", import.meta.url),
)

const raw: unknown = parseYaml(readFileSync(DECLARATION_PATH, "utf8"))
const declaration = readIconConsumerDeclaration(raw, "capture")

/** The pinned corpus, the same artifact the runtime emits (schema_major 2). */
const manifest = readIconManifest(
  JSON.parse(readFileSync(MANIFEST_PATH, "utf8")),
)

/** Only the groups this declaration names, read through the corpus gate. */
const corpusGroups: Record<string, IconGroup> = Object.fromEntries(
  declaration.groups.map((group) => [
    group,
    readIconGroup(manifest.groups[group], group),
  ]),
)

test("the declaration is a version 1 record for this app", () => {
  assert.equal(declaration.version, 1)
  assert.equal(declaration.id, "capture")
  assert.equal(
    declaration.id,
    JSON.parse(readFileSync(MANIFEST_PATH_APP, "utf8")).app,
    "the declaration id is the app manifest's app identity",
  )
})

test("a declaration cannot answer for another consumer id", () => {
  assert.throws(
    () => readIconConsumerDeclaration(raw, "bar"),
    /declares id "capture"/,
  )
})

test("surfaces is the union of the resolved category surfaces", () => {
  const resolved = [
    ...new Set(declaration.categories.map(iconConsumerCategorySurface)),
  ].sort()
  assert.deepEqual([...declaration.surfaces].sort(), resolved)
  assert.deepEqual([...declaration.surfaces], ["dark-glass"])
})

test("groups is the union of the category groups", () => {
  const claimed = [...new Set(declaration.categories.flatMap((c) => c.groups))].sort()
  assert.deepEqual([...declaration.groups].sort(), claimed)
  assert.deepEqual([...declaration.groups], ["capture-tool"])
})

test("the one category is the capture-tool window slot on dark-glass", () => {
  assert.equal(declaration.categories.length, 1)
  const [category] = declaration.categories
  assert.equal(category.label, "Capture tool")
  assert.equal(category.context, "window")
  assert.equal(iconConsumerCategorySurface(category), "dark-glass")
  assert.deepEqual([...category.groups], ["capture-tool"])
})

test("the corpus declares capture-tool on dark-glass and the lint is clean", () => {
  const group = corpusGroups["capture-tool"]
  assert.deepEqual(iconGroupSurfaces(group), ["dark-glass"])
  assert.deepEqual(lintIconConsumers([declaration], corpusGroups), [])
})
