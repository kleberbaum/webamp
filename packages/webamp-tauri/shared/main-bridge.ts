// The main-window side of the IPC bridge. It exposes:
//
//   1. `bridgeMiddleware` — pluggable into Webamp's `__customMiddlewares`,
//      it broadcasts every (non-noisy) action over `ACTION_FROM_MAIN` so
//      satellite mirror stores can replay them.
//   2. `installSnapshotResponder` — listens for satellite `HELLO` events
//      and replies with a fresh `STATE_SNAPSHOT` so newly-mounted
//      satellites can hydrate their mirror.
//   3. `installSatelliteActionListener` — listens for user-input actions
//      from satellites (`ACTION_TO_MAIN`), tags them with `__fromMain` to
//      prevent forwarding loops, and dispatches them into the canonical
//      store.

import type { Middleware as ReduxMiddleware, Store } from "redux";
import {
  broadcastActionFromMain,
  broadcastSnapshot,
  NOISY_ACTION_TYPES,
  onActionToMain,
  onHello,
  type ActionPayload,
} from "./ipc";

export const bridgeMiddleware: ReduxMiddleware =
  () => (next) => (action: unknown) => {
    const result = next(action);
    const a = action as ActionPayload | undefined;
    if (!a || typeof a.type !== "string") return result;
    if (NOISY_ACTION_TYPES.has(a.type)) return result;
    // Only plain JSON-serialisable actions can survive the IPC hop.
    // Thunks (functions) won't reach this point — redux-thunk has
    // already unwrapped them earlier in the middleware chain.
    void broadcastActionFromMain({ ...a, __fromMain: true }).catch(() => {
      // Tauri may not be ready yet during very early bootstrap; a missed
      // event is fine because the satellite asks for a snapshot via
      // HELLO once it mounts.
    });
    return result;
  };

export async function installSnapshotResponder(
  store: Store,
): Promise<() => void> {
  return onHello(() => {
    void broadcastSnapshot(store.getState()).catch(() => {});
  });
}

export async function installSatelliteActionListener(
  store: Store,
): Promise<() => void> {
  return onActionToMain((action) => {
    // Tag with `__fromMain` is added on rebroadcast in bridgeMiddleware,
    // so the satellite that originated it will still see the canonical
    // version and can re-apply via its mirror store.
    store.dispatch(action as never);
  });
}
