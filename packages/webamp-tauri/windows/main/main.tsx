// Phase 1 entry point: mounts the existing in-browser Webamp shell inside a
// single transparent Tauri window. Webamp keeps managing its own draggable
// sub-windows for now; we'll split them across OS windows in Phase 2.
//
// We import directly from the workspace `webamp` package's source so Vite
// applies the same plugin pipeline Webamp's own demo uses.
import WebampLazy from "webamp-src/js/webampLazy";

const SKIN_URL = new URL(
  "../../../webamp/demo/skins/base-2.91.wsz",
  import.meta.url,
).href;

// Minimal track list for proof-of-life — uses the public sample bundled
// with Webamp's demo so we don't pull in any new audio assets.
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
    // Webamp's "zIndex" defaults are written for embedding inside a host
    // page; we run as the only thing on screen so it doesn't matter.
  });

  const root = document.getElementById("app");
  if (!root) throw new Error("missing #app");

  await webamp.renderWhenReady(root);

  // Park a reference for the devtools console, mirrors what the upstream
  // demo does. Helpful when debugging WebKitGTK Web Audio quirks.
  (window as unknown as { __webamp: unknown }).__webamp = webamp;
}

bootstrap().catch((err) => {
  console.error("[webamp-tauri] bootstrap failed", err);
});
