/**
 * The capture app's consumer registry: the ONE code seam `icon-consumer.yaml`
 * names (doc 118 §4.3; platform v1.9.0).
 *
 * The manifest owns structure; the app owns logic. Every AGS slot is a LITERAL
 * variant (camera/video/pause/play/stop), so this phase has no state-key
 * function. `trigger.open` is a registered open flag, so it lives in the states
 * bucket beside any state functions — the same shape the bar uses for its
 * `settingsOpen` family.
 *
 * `scripts/gen-icon-consumer.mjs` writes the keys to `consumer-registry.json`,
 * and the tests run the platform's `lintConsumerNames` over the manifest +
 * registry — a typo is a test failure, not a blank glyph.
 *
 * The Python notifier is not routed through this registry: its three variants
 * are declared in the manifest's `scripts:` section and the Python keeps its
 * own constants.
 *
 * PURE: no `gi://*`, no `ags/*`, no I/O.
 */

/** A registered state function: snapshot → icon state key. */
export type StateFn = (state: never) => string

/** A registered value function: snapshot → the element's live value. */
export type ValueFn = (state: never) => string | number | boolean

/** A registered condition: snapshot → visibility. */
export type ConditionFn = (state: never) => boolean

/** A registered action. */
export type ActionFn = () => void

/** The state-key functions the manifest's `state` fields name (none: all slots are variants). */
export const STATE_FNS: Readonly<Record<string, StateFn>> = Object.freeze({})

/** The open-state flags a panel trigger/visibility reads. */
export const OPEN_FLAGS = Object.freeze(["captureOpen"] as const)

/** The value functions the manifest's `value` fields name (none yet). */
export const VALUE_FNS: Readonly<Record<string, ValueFn>> = Object.freeze({})

/** The condition functions the manifest's `condition`/`visibleWhen` fields name. */
export const CONDITION_FNS: Readonly<Record<string, ConditionFn>> = Object.freeze({})

/** The action handlers the manifest's `action` fields name (none yet). */
export const ACTION_FNS: Readonly<Record<string, ActionFn>> = Object.freeze({})
