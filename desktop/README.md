# Windows Desktop (.exe)

This app is a Tauri v2 shell for the existing web platform.

## What is scaffolded
- Tauri config with NSIS target and updater endpoint placeholder.
- Intended mode: load the deployed web app URL, with offline read-only cache handled by the web/desktop layer.

## To complete
1. Install Rust + Tauri prerequisites on Windows build machine.
2. Set real server URL / updater endpoint / signing pubkey.
3. Implement offline read-only cache (IndexedDB/SQLite) for activists, events, file metadata.
4. Allow XLSX export from cached event data when offline.
5. Build: `yarn tauri:build`.

## Offline scope (per requirements)
- Online: full functionality.
- Offline: view + XLSX export only. Mutations disabled and queued UI not required.
