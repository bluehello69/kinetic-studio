# Kinetic Studio

A 100% client-side, serverless video & audio editing workbench inspired by Descript's editor—running entirely in your browser with WebCodecs, OPFS local storage, WASM speech-to-text, and WASM text-to-speech.

---

## Interface & Sidebars Guide

When you open Kinetic Studio, you land directly in the **Editor** workspace (no homepage). An in-app **Guide** tab is also available in the top navigation bar.

### 1. Top Breadcrumb Bar
- **Project Title** (`Kinetic Studio / Untitled Project`): Click to rename your active project.
- **View Switcher (Left-to-Right Workflow):** `Guide` · `Ingest` · `Transcript` · `Script & VO` · `Editor` · `Color & Mix`.
- **OPFS Storage Meter:** Shows total local browser storage used by your project files.
- **Theme & Export:** Toggle `System / Light / Dark` or click **Export MP4** to render your timeline.

### 2. Canvas & Scene Tools
- **Preview Canvas:** Supports `9:16 Vertical`, `16:9 Wide`, and `1:1 Square`. Click or drag words directly on the canvas to reposition them.
- **Canvas Scene Tools (below preview):** Quick controls for `▶ Play`, `↺ Beat`, `Align (⌘J)`, and toggling the `Files` drawer.

### 3. Right Project Files Drawer (`📁 Project`)
- **Compositions:** Shows your active composition, scene count, and duration.
- **Local Storage (OPFS Vault):** Every video or audio file you drop or add (`+ Add Files`) is stored locally in browser OPFS (`ks-vault`). Search by filename, click any file to load it into the editor, or remove it to free space.

### 4. Far-Right Vertical Tool Rail
- `📁 Project` — Toggle the Project Files & OPFS drawer.
- `📦 Ingest` — Open Raw Ingest (compress MP4 or extract M4A audio).
- `📝 Transcript` — Open the Transcript Clipper (word-level cutting + `.srt` / `.xml` export).
- `🎛️ Editor` — Jump to the Kinetic Canvas & Timeline.
- `🎨 Color` — Open Color & Mix (`.cube` LUTs, 3-band EQ, compressor, fades).

---

## Keyboard Shortcuts

| Action | Shortcut |
| :--- | :--- |
| Play / Pause | `Space` |
| Align Beat Nudges | `⌘J` / `Ctrl+J` |
| Range Select Words (Transcript) | `Shift + Click` |
| Undo Cut (Transcript) | `⌘Z` / `Ctrl+Z` |
