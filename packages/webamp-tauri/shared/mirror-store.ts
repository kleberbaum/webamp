// A read-only Redux store for satellite windows.
//
// Webamp's components are written against a real Redux store; rewriting
// them to consume props or context would mean forking dozens of files.
// Instead we run a *mirror* of the canonical store on the satellite side:
//
//   - Initial state arrives as a `STATE_SNAPSHOT` IPC payload and is
//     installed verbatim via the `@@HYDRATE` meta-action.
//   - Subsequent `ACTION_FROM_MAIN` events are dispatched into this
//     mirror so its reducers track the canonical store's evolution.
//   - Local user-input dispatches inside a satellite are intercepted by
//     `forwardingMiddleware` and shipped to main via `ACTION_TO_MAIN`
//     instead of running locally — main is the single source of truth,
//     and the resulting state delta loops back through ACTION_FROM_MAIN.
//
// The implementation deliberately reuses Webamp's own `combineReducers`
// root so reducers stay co-located with the rest of the codebase.

import {
  legacy_createStore as createStore,
  applyMiddleware,
  compose,
} from "redux";
import type {
  Middleware as ReduxMiddleware,
  Reducer,
  Action as ReduxAction,
} from "redux";
import webampReducer from "webamp-src/js/reducers";
import type { ActionPayload } from "./ipc";
import { sendActionToMain } from "./ipc";

const HYDRATE_TYPE = "@@webamp-tauri/HYDRATE" as const;

type HydrateAction = { type: typeof HYDRATE_TYPE; state: unknown };

export type MirrorAction = HydrateAction | ActionPayload;

export function hydrate(state: unknown): HydrateAction {
  return { type: HYDRATE_TYPE, state };
}

// Wrap webamp's root reducer so we can install a snapshot atomically.
// Anything other than HYDRATE just delegates to the underlying reducer
// chain, so satellite-side selectors keep working unchanged.
const wrappedReducer: Reducer<unknown, MirrorAction & ReduxAction> = (
  state,
  action,
) => {
  if ((action as HydrateAction).type === HYDRATE_TYPE) {
    return (action as HydrateAction).state;
  }
  // The cast is safe: webampReducer accepts Webamp's Action union, and
  // the only foreign action we inject (HYDRATE) is short-circuited above.
  return (webampReducer as unknown as Reducer<unknown, ReduxAction>)(
    state,
    action,
  );
};

/**
 * Middleware installed on satellite mirror stores. Any user-input action
 * dispatched locally is forwarded to main; we DON'T pass it through the
 * local reducer, because the canonical store on main will replay it back
 * via `ACTION_FROM_MAIN` and the mirror will update then. This avoids
 * double-applying actions and keeps the canonical store authoritative.
 */
const forwardingMiddleware: ReduxMiddleware =
  () => (next) => (action: unknown) => {
    const a = action as MirrorAction;
    if (a && (a as HydrateAction).type === HYDRATE_TYPE) {
      return next(action);
    }
    if (
      a &&
      typeof (a as ActionPayload).type === "string" &&
      !(a as ActionPayload).__fromMain
    ) {
      void sendActionToMain(a as ActionPayload);
      return action;
    }
    return next(action);
  };

export function createMirrorStore() {
  const enhancer = compose(applyMiddleware(forwardingMiddleware));
  return createStore(wrappedReducer, undefined, enhancer);
}

export type MirrorStore = ReturnType<typeof createMirrorStore>;
