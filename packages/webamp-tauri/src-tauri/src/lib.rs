// Phase 1: a thin Tauri shell. The window itself is declared in
// tauri.conf.json; everything else lives in the webview. Phase 2 will move
// to programmatic multi-window construction so we can wire IPC for state
// sync between MainWindow / EqualizerWindow / PlaylistWindow.

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .run(tauri::generate_context!())
        .expect("error while running webamp-tauri");
}
