// Equalizer satellite window.
//
// Mounts Webamp's `EqualizerWindow` component against a satellite-side
// mirror Redux store. The mirror is hydrated via the `STATE_SNAPSHOT`
// IPC payload from the main window and kept fresh by replaying every
// `ACTION_FROM_MAIN` event.
//
// User-input dispatches (e.g., dragging a band slider) get diverted by
// the mirror store's `forwardingMiddleware` to `ACTION_TO_MAIN` instead
// of running locally — so main remains authoritative and the canonical
// store is the only place an action ever runs for real. The resulting
// state delta loops back through `ACTION_FROM_MAIN` to update this
// window's view.
//
// We render Webamp's `<Skin />` here too, scoped to a `#webamp` wrapper,
// so the skin sprite CSS rules apply to `#equalizer-window` exactly the
// way they do in the canonical browser build.

import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
// @ts-expect-error — `?inline` is a Vite query suffix; treated as string at build.
import cssText from "webamp-src/css/webamp.css?inline";
import EqualizerWindow from "webamp-src/js/components/EqualizerWindow";
import Skin from "webamp-src/js/components/Skin";
import Css from "webamp-src/js/components/Css";

import {
  onActionFromMain,
  onStateSnapshot,
  sendHello,
  type ActionPayload,
} from "../../shared/ipc";
import { createMirrorStore, hydrate } from "../../shared/mirror-store";
import { WINDOW_LABELS } from "../../shared/windows";

const store = createMirrorStore();

function Satellite() {
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let unlistenSnapshot: (() => void) | undefined;
    let unlistenAction: (() => void) | undefined;
    let cancelled = false;

    void (async () => {
      let received = false;
      unlistenSnapshot = await onStateSnapshot((state) => {
        received = true;
        store.dispatch(hydrate(state));
        if (!cancelled) setHydrated(true);
      });
      unlistenAction = await onActionFromMain((action: ActionPayload) => {
        // Actions arriving from main carry `__fromMain: true`; the
        // mirror's forwardingMiddleware looks for that flag to know it
        // shouldn't bounce them straight back up the IPC channel.
        store.dispatch(action as never);
      });
      // The main window may not have finished bootstrapping Webamp by
      // the time we get here — its HELLO listener is registered only
      // after `webamp.renderWhenReady(...)` resolves. Resending HELLO
      // every 250 ms covers that startup race; we stop as soon as the
      // first snapshot lands.
      let attempts = 0;
      while (!cancelled && !received && attempts < 40) {
        await sendHello(WINDOW_LABELS.equalizer);
        attempts++;
        await new Promise((r) => setTimeout(r, 250));
      }
    })();

    return () => {
      cancelled = true;
      unlistenSnapshot?.();
      unlistenAction?.();
    };
  }, []);

  if (!hydrated) return null; // boot-placeholder div in the HTML keeps the OS window non-blank.

  return (
    <div id="webamp">
      <Css id="webamp-base-css">{cssText as unknown as string}</Css>
      <Skin />
      <EqualizerWindow />
    </div>
  );
}

const rootEl = document.getElementById("root");
if (!rootEl) throw new Error("missing #root");
// Wipe the boot-placeholder; React will own the subtree from here.
rootEl.innerHTML = "";

createRoot(rootEl).render(
  <StrictMode>
    <Provider store={store}>
      <Satellite />
    </Provider>
  </StrictMode>,
);
