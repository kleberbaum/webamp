// Tauri-event-based IPC contract between Webamp's main window (which owns
// the real Redux store + audio engine) and the equalizer / playlist
// satellite windows.
//
// Design summary:
//   - Main window installs a custom redux middleware that publishes every
//     action it processes via `ACTION_FROM_MAIN`. This is how satellite
//     windows learn about state changes.
//   - On boot, each satellite emits `HELLO` so main can reply with a one-
//     shot `STATE_SNAPSHOT` to hydrate the mirror store.
//   - User input in a satellite (e.g., dragging an EQ slider) emits
//     `ACTION_TO_MAIN`. Main applies it to its own store; the resulting
//     action is then re-broadcast through `ACTION_FROM_MAIN`, which
//     completes the round-trip and updates the satellite's mirror.
//
// We keep payloads as plain `unknown` here; the typed adapters in the
// caller cast to Webamp's `Action` / `AppState`. Tauri serialises through
// serde-json, so anything the redux store stores must already be JSON-
// safe (Webamp's reducers happen to be — non-serialisable bits like
// HTMLAudioElement live in the media singleton, not in state).

import { emit, listen, type UnlistenFn } from "@tauri-apps/api/event";

export const IPC_EVENTS = {
  /** Satellite → main: "I just mounted, please send me a snapshot." */
  HELLO: "webamp://hello",
  /** Main → satellite: full hydration payload, replayed on every HELLO. */
  STATE_SNAPSHOT: "webamp://state-snapshot",
  /** Main → satellites: a redux action that just ran on the canonical store. */
  ACTION_FROM_MAIN: "webamp://action-from-main",
  /** Satellite → main: a redux action triggered by user input over there. */
  ACTION_TO_MAIN: "webamp://action-to-main",
} as const;

export type HelloPayload = { label: string };
export type StateSnapshotPayload = unknown;
export type ActionPayload = { type: string; [k: string]: unknown };

export async function sendHello(label: string): Promise<void> {
  await emit(IPC_EVENTS.HELLO, { label } satisfies HelloPayload);
}

export async function sendActionToMain(action: ActionPayload): Promise<void> {
  await emit(IPC_EVENTS.ACTION_TO_MAIN, action);
}

export async function broadcastActionFromMain(
  action: ActionPayload,
): Promise<void> {
  await emit(IPC_EVENTS.ACTION_FROM_MAIN, action);
}

export async function broadcastSnapshot(
  state: StateSnapshotPayload,
): Promise<void> {
  await emit(IPC_EVENTS.STATE_SNAPSHOT, state);
}

export function onHello(
  cb: (payload: HelloPayload) => void,
): Promise<UnlistenFn> {
  return listen<HelloPayload>(IPC_EVENTS.HELLO, (e) => cb(e.payload));
}

export function onActionFromMain(
  cb: (action: ActionPayload) => void,
): Promise<UnlistenFn> {
  return listen<ActionPayload>(IPC_EVENTS.ACTION_FROM_MAIN, (e) =>
    cb(e.payload),
  );
}

export function onActionToMain(
  cb: (action: ActionPayload) => void,
): Promise<UnlistenFn> {
  return listen<ActionPayload>(IPC_EVENTS.ACTION_TO_MAIN, (e) =>
    cb(e.payload),
  );
}

export function onStateSnapshot(
  cb: (state: StateSnapshotPayload) => void,
): Promise<UnlistenFn> {
  return listen<StateSnapshotPayload>(IPC_EVENTS.STATE_SNAPSHOT, (e) =>
    cb(e.payload),
  );
}

/**
 * Action types we deliberately drop on the floor when forwarding state
 * across windows. These fire many times per second (animation frames,
 * marquee tick, time-elapsed) and would saturate the IPC bus without
 * adding any user-visible value to satellite windows. Mirror keeps
 * "good-enough" sub-second accuracy because a coarser-grained action
 * (e.g., PLAY/PAUSE) brackets each chatty burst.
 */
export const NOISY_ACTION_TYPES: ReadonlySet<string> = new Set([
  "UPDATE_TIME_ELAPSED",
  "STEP_MARQUEE",
]);
