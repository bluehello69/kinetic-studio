# Kinetic Studio — Application Architecture

**Kinetic Studio** is a 100% client-side, serverless video & audio editing workbench that runs entirely in the browser. It combines media transcoding (**WebCodecs** + **OPFS**), local speech-to-text (**WASM ASR**), local text-to-speech (**WASM TTS**), a real-time 2D Canvas kinetic typography NLE, and WebGL/Canvas color & audio mastering into a single static web application (`index.html` + `app.js`).

---

## 1. Repository Structure

```text
Kinetic Studio/
├── index.html          # Single-page UI shell, CSS theme system (light-dark), and 5 stage views
├── app.js              # Core application state, media pipeline, Canvas NLE, and WebAudio/WebCodecs orchestration
├── mediabunny.js       # Browser-native demuxer, decoder, encoder, and MP4/M4A/WAV muxer (WebCodecs)
├── asr/                # In-browser WebAssembly speech-to-text engine
│   ├── api.js
│   ├── core.js         # Worker / fallback main-thread runner (window.KS_ASR)
│   ├── engine.js
│   ├── engine.wasm
│   └── model-0..2.bin  # ~85 MB English ASR weights
├── tts/                # In-browser WebAssembly text-to-speech engine
│   ├── api.js
│   ├── core.js
│   ├── engine.js
│   ├── engine.wasm
│   └── model-0..3.bin
└── ARCHITECTURE.md     # This document
```

---

## 2. High-Level Data Flow

```mermaid
flowchart LR
    File["Local Video / Audio File"] --> Open["openMedia() (Mediabunny)"]
    Open --> Raw["1. Raw Ingest\n(Compress MP4 / Convert M4A)"]
    Open --> Clip["2. Transcript Clipper\n(WASM ASR + Word Cut/Keep)"]
    Open --> Tune["5. Color & Master\n(LUT, EQ, Speed, Fades)"]
    Raw -->|"Open in Clipper / Color"| Clip
    Clip -->|"Send to Timeline"| Time["4. Kinetic Timeline\n(Canvas NLE + MP4 Render)"]
    Script["3. Script & Voice\n(WASM TTS or Own Recording)"] -->|"fit() + build()"| Time
    Time -->|"Open in Color"| Tune
```

---

## 3. Core Subsystems (`app.js`)

### A. Media I/O & Storage (`mediabunny.js` + OPFS)
- **`openMedia(f)`**: Inspects any dropped or picked video/audio file (`MP4`, `MOV`, `MKV`, `WebM`, `MP3`, `M4A`, `WAV`) via `MB.Input` + `MB.BlobSource`, extracting resolution, FPS, video/audio codecs, bitrate, and duration into global state `M`.
- **`sink(ext, type)`**: Streams large encoded outputs to the browser's Origin Private File System (`navigator.storage.getDirectory()`, prefixed `ks-*`) via `MB.StreamTarget` to keep RAM usage low, falling back to `MB.BufferTarget` when OPFS is unavailable.
- **`save(name, data)`**: Exports files via browser Blob download (or `claude.use("downloads")` when hosted inside a Claude artifact sandbox).

### B. Worker & Speech Engine Bridge (`engine`, `hear`)
- **`engine(name, msg, on, signal)`**: Spawns a Web Worker from `asr/core.js` or `tts/core.js` (with a `Blob` `importScripts` fallback and a main-thread `KS_ASR` fallback if workers are blocked).
- **`mono16(file, say, signal)`**: Uses `MB.Conversion` to resample any video or audio file down to mono 16 kHz `pcm-s16` `Float32Array` for WASM ASR.

---

## 4. The Five Stages

### Stage 1: Raw Ingest (`#s-raw`)
- **Video & Audio Support**: Accepts both video and audio-only files.
  - For **video**: Configurable resolution (`Original`, `1080p`, `720p`), codec (`avc` H.264 / `hevc` H.265), CRF (`14–32`), bitrate cap, encoding preset, and audio mode (`copy` vs `aac` 192 kbps), plus live output size estimation (`plan()`, `estimate()`).
  - For **audio-only**: Displays audio codec and estimated M4A size; disables video-only compression and switches `#extract` to **Convert / Compress Audio (M4A)** (`192 kbps` AAC).
- **Outputs**: `<name>-compressed.mp4` or `<name>-audio.m4a`, with one-click handoff to **Clipper** or **Color**.

### Stage 2: Transcript Clipper (`#s-clip`)
- **Video & Audio Support**: Works identically on video files or standalone voiceover audio files (when audio-only, `#v1` collapses cleanly to a `54px` audio player bar and `#x-video` is disabled).
- **Word-Level Editing**:
  - `W` array stores `{ t, s, e, x }` (`text`, `start`, `end`, `cut` flag) with undo history (`hist`).
  - Users can click words to seek, `Shift+click` ranges to cut/restore, double-click to fix a word's text, or click/double-click 4-word grouped **beats** (`#beats`).
  - **Skip Cut Preview** (`follow()`): Skips over cut ranges during playback and highlights the active word and beat.
- **Exports**:
  - `Export Cut Video` (`MP4` via `VideoSampleSink` + `AudioBufferSink`)
  - `Export Audio` (`M4A` with `soften()` 240-sample crossfade at cut boundaries)
  - `Export SRT` (`.srt` subtitle file)
  - `Export XML` (Final Cut 7 `xmeml` XML compatible with Premiere Pro & DaVinci Resolve)
  - `Send to Timeline`: Mixes kept audio into a mono `AudioBuffer`, aligns kept words, and opens **4. Kinetic Timeline**.

### Stage 3: Script & Voice (`#s-script`)
- **Tokenization & Beat Grouping**: `tokens()` splits script text and marks sentence-ending punctuation; `beatsOf()` groups words into max-4-word beats.
- **Neural WASM TTS (`#gen`)**: Synthesizes each sentence via `tts/core.js` with selectable voice IDs (`3`, `21`, `10`, `18`) and speed (`1.0x`, `1.15x`, `1.25x`), concatenates PCM into an `AudioBuffer`, runs `hear()` on the generated audio, and uses DP alignment (`fit()`) to lock every script word to its exact spoken timestamp.
- **Custom Recording (`useVoice`)**: Accepts user-recorded audio/video, transcribes via `hear()`, and either aligns to the existing script (`fit()`) or populates `#script` automatically.

### Stage 4: Kinetic Timeline (`#s-time`)
- **Scene Model**: `scenes` array of `{ s, bg, words: [{ t, s, font, size, fg, anim, box, nl, dx, dy }] }`, persisted to `localStorage` (`ks-work`).
- **Canvas Renderer (`layout()`, `frame()`)**:
  - Supports `1080×1920` (9:16), `1920×1080` (16:9), and `1080×1080` (1:1).
  - Supports 4 fonts (`black`, `serif`, `italic`, `mono`), 4 entrance animations (`pop`, `slide`, `slam`, `rise`), dashed keyword borders (`box`), forced line breaks (`nl`), and direct pointer-drag or directional nudge (`dx`, `dy`).
- **Dual-Track Timeline (`drawTrack()`)**: Renders proportional `Scenes` blocks and an `Audio` waveform canvas (`peaks`) with scrubbable playhead (`#head`).
- **MP4 Export (`#render`)**: Renders 30 fps frames from an offscreen `<canvas>` via `MB.CanvasSource` + `OfflineAudioContext` audio track into a downloadable `.mp4`.

### Stage 5: Color & Master (`#s-tune`)
- **Visual Grading**: Exposure, Contrast, Saturation, Gamma, Warmth, Sharpen, Vignette, Zoom, and `.cube` 3D LUT loading with variable **LUT Mix %**.
- **Audio Polish**: Gain (dB), 3-band EQ (`100 Hz` lowshelf, `1 kHz` peaking, `8 kHz` highshelf), and compressor toggle.
- **Timing & Fades**: Speed (`0.5x–2.0x`), Fade In (`s`), Fade Out (`s`).
- **4s Quick Preview & Full Render**: Preview renders a 4-second snippet or full MP4 via WebCodecs + OfflineAudioContext.

---

## 5. Theme & Responsive System
- Uses CSS `light-dark()` tokens (`--bg`, `--panel`, `--card`, `--field`, `--ink`, `--on`, `--mute`, `--line`) controlled by `data-ks="light" | "dark"` (or omitted for `System` `prefers-color-scheme`) and persisted in `localStorage` (`ks-theme`).
- Responsive breakpoints at `1180px` and `820px` stack the two-column grids for tablet/mobile viewports.

---

## 6. Known Constraints & Engineering Roadmap
1. **Language Support**: Bundled `asr/` model is English-only. Supporting multilingual transcripts requires swapping in a multilingual Whisper `.bin` model.
2. **Browser Codec Support**: `MP4` H.264/H.265 encoding depends on WebCodecs support in Chrome, Edge, or Safari; some camera codecs (e.g. ProRes) decode only in Safari.
3. **Timeline Cap**: `Send to Timeline` and `useVoice()` cap audio buffers at 20 minutes (`1200s`) to prevent excessive `AudioBuffer` memory allocation.
4. **Potential Enhancements**:
   - Export/import `.kinetic` project bundles (JSON + audio) for cross-device collaboration.
   - Multi-speaker diarization or custom `.ttf`/`.otf` font uploads via `FontFace` API.
   - WebGL shader acceleration for Stage 5 LUT & unsharp filters on 4K sources.
