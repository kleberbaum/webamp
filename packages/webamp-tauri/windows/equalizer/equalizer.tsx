// Phase-2 placeholder. The OS window spawns from tauri.conf.json so we can
// validate that multi-window mode actually opens three borderless+transparent
// surfaces under WebKitGTK. Phase 3 replaces the placeholder body with the
// real EqualizerWindow component, fed by an IPC-mirrored Redux slice.
//
// Keeping this as a real .tsx entry (vs plain HTML) so the same Vite
// pipeline + HMR applies once we wire the actual component in.

import { WINDOW_LABELS } from "../../shared/windows";

console.info("[webamp-tauri] booted window:", WINDOW_LABELS.equalizer);
