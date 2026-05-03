// Playlist satellite window. See equalizer.tsx for the bridge contract;
// this file is essentially the same shape with two playlist-specific
// wrinkles:
//
//   1. PlaylistWindow expects an AnalyserNode for its scope-style visualiser.
//      That node lives on main's AudioContext and isn't transferable over
//      IPC, so we hand it a silent stub here. Streaming actual analyser
//      data across IPC could be a future enhancement; for now the vis
//      strip just draws a flatline.
//
//   2. The DropTarget in PlaylistWindow listens for dropped files. In the
//      satellite, drops still produce file URLs but the actual `loadMedia`
//      action will be forwarded to main by the mirror store's
//      `forwardingMiddleware`, which is exactly what we want — main owns
//      the media subsystem.

import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
// @ts-expect-error — `?inline` is a Vite query suffix; the import becomes a string at build time.
import cssText from "webamp-src/css/webamp.css?inline";
import PlaylistWindow from "webamp-src/js/components/PlaylistWindow";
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

function makeStubAnalyser(): AnalyserNode {
  const ctx = new (window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext })
      .webkitAudioContext)();
  return ctx.createAnalyser();
}

const stubAnalyser = makeStubAnalyser();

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
        store.dispatch(action as never);
      });
      let attempts = 0;
      while (!cancelled && !received && attempts < 40) {
        await sendHello(WINDOW_LABELS.playlist);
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

  if (!hydrated) return null;

  return (
    <div id="webamp">
      <Css id="webamp-base-css">{cssText as unknown as string}</Css>
      <Skin />
      <PlaylistWindow analyser={stubAnalyser} />
    </div>
  );
}

const rootEl = document.getElementById("root");
if (!rootEl) throw new Error("missing #root");
rootEl.innerHTML = "";

createRoot(rootEl).render(
  <StrictMode>
    <Provider store={store}>
      <Satellite />
    </Provider>
  </StrictMode>,
);
