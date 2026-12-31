# Kinetic Studio

A 100% client-side, serverless video & audio editing workbench inspired by Descript's editor—running entirely in your browser with WebCodecs, OPFS local storage, WASM speech-to-text, and WASM text-to-speech.

---

## Interface & Sidebars Guide

When you open Kinetic Studio, you land directly on the **Guide** page and navigate through the workflow using the **Left Tool Rail**.

### 1. Top Header
- **Project Title** (`Kinetic Studio / Untitled Project`): Click to rename your active project.
- **OPFS Storage Meter:** Shows total local browser storage used by your project files.
- **Minimalist Theme Toggles:** Monochrome icon buttons for System, Light, and Dark modes.
- **Context-Aware Exports:** Export MP4 and Audio (M4A) directly inside the dedicated workflow tabs (`Ingest`, `Transcript`, `Script`, `Editor`, and `Color` for MP4).

### 2. Canvas & Scene Tools
- **Preview Canvas:** Supports `9:16 Vertical`, `16:9 Wide`, and `1:1 Square`. Click or drag words directly on the canvas to reposition them.
- **Canvas Scene Tools (below preview):** Quick controls for `▶ Play`, `↺ Beat`, `Align (⌘J)`, and toggling the `Files` drawer.

### 3. Left Project Files Drawer (`📁 Project`)
- **Compositions:** Shows your active composition, scene count, and duration.
- **Local Storage (OPFS Vault):** Every video or audio file you drop or add (`+ Add Files`) is stored locally in browser OPFS (`ks-vault`). Search by filename, click any file to load it into the editor, or remove it to free space.

### 4. Left Vertical Tool Rail
- `Guide` — In-app Quick Guide & Project Files drawer.
- `Ingest` — Raw Ingest (compress MP4 or extract M4A audio).
- `Transcript` — Transcript Clipper (word-level cutting + MP4 / M4A / `.srt` / `.xml` export).
- `Script` — Script & Voiceover (TTS / recording + M4A export).
- `Editor` — Kinetic Canvas & Timeline (MP4 & M4A export).
- `Color` — Color & Mix (`.cube` LUTs, 3-band EQ, compressor, fades + MP4 render).

---

## Keyboard Shortcuts

| Action | Shortcut |
| :--- | :--- |
| Play / Pause | `Space` |
| Align Beat Nudges | `⌘J` / `Ctrl+J` |
| Range Select Words (Transcript) | `Shift + Click` |
| Undo Cut (Transcript) | `⌘Z` / `Ctrl+Z` |
