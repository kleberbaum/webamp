// Shared window registry. Each Tauri window is identified by a stable
// `label` that's referenced both by tauri.conf.json on the Rust side and
// by the IPC bridge on the TS side. Phase 2 spawns three OS windows but
// only the main one renders real Webamp UI; equalizer + playlist are
// placeholder shells until the IPC store-mirror lands in phase 3.

export const WINDOW_LABELS = {
  main: "main",
  equalizer: "equalizer",
  playlist: "playlist",
} as const;

export type WindowLabel = (typeof WINDOW_LABELS)[keyof typeof WINDOW_LABELS];

// Default OS-window sizes that match Winamp's bitmap chrome dimensions
// at 1x scale. These map to the size of the corresponding Webamp
// component when shade mode is off.
export const DEFAULT_SIZES: Record<WindowLabel, { w: number; h: number }> = {
  main: { w: 275, h: 116 },
  equalizer: { w: 275, h: 116 },
  playlist: { w: 275, h: 232 },
};
