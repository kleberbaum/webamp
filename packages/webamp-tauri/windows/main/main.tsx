// Phase 2 entry point for the *main* OS window: the canonical Webamp
// runtime. It owns the Redux store, the audio engine, and the network of
// IPC handlers that keep the equalizer / playlist satellites in sync.
//
// The Webamp UI itself still renders MainWindow + EqualizerWindow +
// PlaylistWindow into this window (just like in the browser) until the
// satellite renderers come online in a follow-up commit. That keeps the
// app usable at every step of the migration: as soon as a satellite is
// rendering its component for real, we can hide the in-page version
// from this window's `<App />` without changing audio behavior.

import WebampLazy from "webamp-src/js/webampLazy";
import {
  bridgeMiddleware,
  installSatelliteActionListener,
  installSnapshotResponder,
} from "../../shared/main-bridge";

const SKIN_URL = new URL(
  "../../../webamp/demo/skins/base-2.91.wsz",
  import.meta.url,
).href;

const INITIAL_TRACKS = [
  {
    metaData: { artist: "DJ Mike Llama", title: "Llama Whippin' Intro" },
    url: new URL("../../../webamp/demo/mp3/llama-2.91.mp3", import.meta.url)
      .href,
    duration: 5.322286,
  },
];

async function bootstrap() {
  if (!WebampLazy.browserIsSupported()) {
    document.body.textContent =
      "This browser engine is missing features Webamp needs.";
    return;
  }

  const webamp = new WebampLazy({
    initialTracks: INITIAL_TRACKS,
    initialSkin: { url: SKIN_URL },
    // Webamp pulls these heavy deps lazily on first use so the demo
    // page stays small. They're not optional: skin loading dies with
    // "Webamp has not been configured to support custom skins" if
    // requireJSZip is missing, and track metadata reads need
    // music-metadata. The webamp workspace package declares both, so
    // the dynamic imports resolve through the monorepo's hoisted
    // node_modules.
    requireJSZip: () =>
      import("jszip/dist/jszip").then((m) => m.default ?? m),
    requireMusicMetadata: () => import("music-metadata"),
    // Inject our IPC bridge as a Redux middleware. Webamp's emitter +
    // mediaMiddleware run *before* this in the chain (per store.ts),
    // which is what we want — by the time bridgeMiddleware sees an
    // action, the canonical media side-effects have already been
    // dispatched, so satellites observe the post-effect view.
    __customMiddlewares: [bridgeMiddleware],
  });

  const root = document.getElementById("app");
  if (!root) throw new Error("missing #app");

  await webamp.renderWhenReady(root);

  // Now that Webamp is mounted (and its store exists), wire up the
  // satellite-facing handlers. The store is intentionally typed as
  // any/never on these calls; the IPC layer treats actions as opaque
  // JSON.
  await installSnapshotResponder(webamp.store);
  await installSatelliteActionListener(webamp.store);

  (window as unknown as { __webamp: unknown }).__webamp = webamp;
}

bootstrap().catch((err) => {
  console.error("[webamp-tauri] main bootstrap failed", err);
});
