# MeetVanish (`meet-effect`)

Cinematic & anime exit effects for **Google Meet** and **WhatsApp Web** in Chrome — powered by local GPU/CPU MediaPipe person segmentation, one-hand & two-hand gesture triggers, clean-plate empty-chair reveals, animated reappear entrances, synthesized microphone SFX, and optional auto-leave.

## Quick Install (Chrome Extension)

### Option A — One-Click Pre-Built Zip (Recommended)
1. Download **`meet-vanish-extension.zip`** from the [Latest Release](https://github.com/sachinlodhi/meet-effect/releases/latest) and unzip it.
2. Open `chrome://extensions` in Chrome and turn on **Developer mode** (top-right).
3. Click **Load unpacked** and select the unzipped folder.
4. Open [meet.google.com](https://meet.google.com) or [web.whatsapp.com](https://web.whatsapp.com):
   - On **Google Meet**, the draggable **MeetVanish** pill appears at top-left immediately.
   - On **WhatsApp Web**, MeetVanish stays completely hidden with 0% ML overhead while you chat, and **automatically activates & shows the pill** as soon as you start/join a WhatsApp Web video call (press `Ctrl+Shift+H` anytime to show/hide manually).

### Option B — Build From Source
```bash
git clone https://github.com/sachinlodhi/meet-effect.git
cd meet-effect
npm install
npm run build
```
> `npm run build` automatically fetches the official MediaPipe `selfie_segmenter_landscape.tflite` and `hand_landmarker.task` models and builds the ready-to-load extension into `dist/`.

To launch the standalone **Interactive Test Studio** (Live Webcam + Demo Avatar):
```bash
npm run dev
# Open http://127.0.0.1:4173/playground.html
```

---

## All 18 Exit Effects

### Anime Pack (10)
| Effect | Hotkey | Visual |
| --- | --- | --- |
| **Shinobi Body Flicker** | `Ctrl+Shift+3` | Speedlines + cel-shaded smoke poof + swirling sakura/autumn leaves + bouncing wooden substitution log |
| **Super Aura Warp** | `Ctrl+Shift+8` | Roaring golden battle aura + cyan bio-lightning + shockwave sonic zip |
| **Crimson Spiral Vortex** | `Alt+Shift+1` | Crimson focal glint + concentric spacetime spiral warp |
| **Blood Moon Crow Swarm** | `Alt+Shift+2` | Crimson blood moon eclipse + red flash + 52 multi-depth swooping crows & fluttering feathers |
| **Violet Singularity** | `Alt+Shift+3` | Blue & red energy orbs collide into a blazing violet erasure blast & dark lightning |
| **Katana Dimensional Cut** | `Alt+Shift+4` | 4 blazing cyan blade arcs + tense pause + sliced silhouette strips slide cleanly apart |
| **Sun Dance Flame Vortex** | `Alt+Shift+5` | Ink-brushed crimson & gold fire ribbons cyclone up around you |
| **Thunderbolt Flash Dash** | `Alt+Shift+6` | Electric storm charge + high-contrast impact frame + horizontal thunderbolt dash |
| **VR Polygon Logout** | `Alt+Shift+7` | Holographic `LINK END // LOGOUT` HUD + ascending 3D cyan crystal polygons |
| **Golden Kunai Flash** | `Alt+Shift+8` | 3-prong kunai lands + glowing seal + blinding golden flash streaks |

### Sci-Fi & Cinema Pack (8)
| Effect | Hotkey | Visual |
| --- | --- | --- |
| **Cosmic Dust Snap** | `Ctrl+Shift+1` | Real-pixel silhouette burns away along a glowing amber edge into drifting ash dust |
| **Morph Teleport Beam** | `Ctrl+Shift+2` | Electric lightning surge + 5-color vertical plasma teleport beam (Red / Blue / Gold / Green / Pink) |
| **Digital Code Rain** | `Ctrl+Shift+4` | RGB glitch tear + cascading emerald katakana/hex code rain |
| **CRT Power-Off** | `Ctrl+Shift+5` | Retro scanlines collapse into a blazing horizontal white beam → pinpoint phosphor dot → black |
| **Eldritch Spark Portal** | `Ctrl+Shift+6` | Fiery rotating ring portal with arcane geometry runes & tangential spark shower |
| **Mirror Glass Shatter** | `Ctrl+Shift+7` | Crystal spiderweb cracks + pre-baked 60 FPS 3D-tumbling specular mirror shards |
| **Starlight Transporter** | `Ctrl+Shift+9` | Volumetric light shafts, horizontal scan wave & 460 twinkling stardust glints |
| **Black Hole Singularity** | `Ctrl+Shift+0` | Spinning accretion disk spirals & warps you into the void |

---

## Hand Gesture Triggers (9 Built-In Signs)

Default mode is **`Snap + V-Sign (Safe)`** (armed on demand, never pre-armed on load) — zero accidental triggers while talking:
- **Real Finger Snap:** Hold an upright pinch for ~160ms (`Poised — SNAP now!`), then flick downward cleanly.
- **V-Sign / 2-Finger Upright Seal (`✌️`):** Hold steady for ~0.9s.

Switch to **Per-Effect Signs** in the floating HUD or Test Studio to map all 9 signs individually:

| Hand Sign | Per-Effect Target |
| --- | --- |
| Finger Snap (flick release) | Cosmic Dust Snap |
| 2-Hand Clap / Seal | Violet Singularity |
| V-Sign / 2-Finger Upright Seal | Shinobi Body Flicker |
| 1-Finger Point Up | Super Aura Warp |
| 3 Fingers Up | Crimson Spiral Vortex |
| Closed Fist | Thunderbolt Flash Dash |
| Open Palm | Morph Teleport Beam |
| Shaka (Thumb + Pinky) | Eldritch Spark Portal |
| Rock-On / Horns | Digital Code Rain |

### Reappear Gestures & Animated Return!
Once vanished (when **Auto-leave** is OFF), MeetVanish quietly watches for your return — no need to touch your keyboard or re-arm:
- **Snap again**, **2-Hand Clap**, or **hold an Open Palm (`🖐️`)** for `0.75s` (or press `Ctrl+Shift+R`) to **cinematically materialize back into frame** with a matching entrance animation (Smoke Poof, Converging Stardust Materialize, or CRT Power-ON).

### Utility Shortcuts
- `Ctrl+Shift+V` — Trigger active effect
- `Ctrl+Shift+B` — Capture 3-second Clean Plate (empty chair background)
- `Ctrl+Shift+G` — Arm / Disarm hand gesture trigger
- `Ctrl+Shift+R` — Reappear / Reset camera feed
- `Ctrl+Shift+P` — Master ON / OFF Bypass (0% ML, gestures & hotkeys paused)
- `Ctrl+Shift+H` — Hide / Show the floating MeetVanish HUD pill

---

## Architecture, Privacy & Store Packaging
- **100% Local & Private:** Read our [Privacy Policy](./PRIVACY.md) — zero frames, audio, or telemetry ever leave your browser.
- **Chrome Web Store Submission Kit:** Run `npm run pack:cws` to build `meet-vanish-cws.zip`, and see [store/CHROME_WEB_STORE.md](./store/CHROME_WEB_STORE.md) for listing copy, graphic assets, and permission justifications.
- **Works With OR Without a GPU (4 Compute Modes):**
  - **Auto (Default):** Probes WebGL hardware renderer — uses **GPU (WebGL)** on dedicated/Apple/Iris GPUs, and automatically switches to **CPU (XNNPACK SIMD)** on software WebGL (`SwiftShader`/`llvmpipe`) or integrated/VM machines instead of stalling.
  - **GPU (WebGL):** Full 720p, 15Hz ML inference, full particle density.
  - **CPU Only (XNNPACK SIMD):** Runs MediaPipe TFLite XNNPACK SIMD on CPU at ~9Hz, caps processing to crisp 540p, replaces software Gaussian blur with fast bilinear upsampling, scales particle budgets gracefully, and only runs Hand Tracking while gestures are Armed (saving ~65% CPU).
  - **Lite Fast (Zero ML):** Disables ML completely (0% ML CPU overhead) and uses 60 FPS Clean-Plate YCbCr chroma/luma segmentation — runs smoothly even on older laptops & Chromebooks.
- **CSP & Trusted-Types Safe on `meet.google.com` & `web.whatsapp.com`:** Intercepts `getUserMedia` at `document_start` in `"world": "MAIN"` with zero `innerHTML`/`eval`/external fetches, while running local bundled MediaPipe WASM/GPU/CPU models inside an MV3 offscreen document (`offscreen.html`).
- **Clean-Plate + Smart Auto-Plate:** Capture a 3-second empty-chair snapshot for seamless vanishes, with smooth dilated scanline inpainting as fallback.
- **Procedural WebAudio SFX + Mic Mixer:** Synthesizes all 18 sound effects on the fly and optionally mixes them directly into your outgoing call microphone stream.
- **Disclaimer:** Independent open-source project; not affiliated with Google LLC (Google Meet) or Meta Platforms, Inc. (WhatsApp).

## License
MIT © [Sachin Lodhi](https://github.com/sachinlodhi)
