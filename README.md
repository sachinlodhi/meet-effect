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
| **Anime Body Flicker (*Shunshin*)** | `Ctrl+Shift+3` | Manga speedlines + cel-shaded smoke poof + swirling sakura/autumn leaves + bouncing *Kawarimi* wooden log |
| **DBZ Instant Transmission** | `Ctrl+Shift+8` | Roaring Super Saiyan golden aura + cyan bio-lightning + *Shunkan Ido* shockwave zip |
| **Kamui Spacetime Vortex** | `Alt+Shift+1` | Mangekyō Sharingan focal glint + concentric spacetime spiral warp pulling you into Kamui |
| **Itachi Crow Genjutsu** | `Alt+Shift+2` | Tsukuyomi crimson blood moon + Mangekyō flare + 52 multi-depth swooping crows & fluttering feathers |
| **JJK Hollow Purple** | `Alt+Shift+3` | Lapse Blue + Reversal Red collide into Gojo's *Murasaki* violet erasure blast & black-flash lightning |
| **Katana Dimensional Slash** | `Alt+Shift+4` | 4 blazing cyan Judgment Cut slashes + tense pause + sliced body strips slide cleanly apart |
| **Hinokami Kagura Flame** | `Alt+Shift+5` | Ufotable ukiyo-e brush-painted fire dragon ribbons cyclone up around you |
| **Thunderclap & Flash** | `Alt+Shift+6` | Zenitsu lightning charge + black-and-gold impact frame + horizontal thunderbolt dash |
| **SAO Polygon Logout** | `Alt+Shift+7` | Holographic `LINK END // LOGOUT` anime HUD + ascending 3D cyan crystal polygons |
| **Flying Thunder God (*Hiraishin*)** | `Alt+Shift+8` | Minato 3-prong sealed kunai lands + glowing shinobi seal + blazing Yellow Flash streaks |

### Sci-Fi & Cinema Pack (8)
| Effect | Hotkey | Visual |
| --- | --- | --- |
| **Thanos Snap** | `Ctrl+Shift+1` | Real-pixel silhouette burns away along a glowing amber edge into drifting ash dust |
| **Power Ranger Morph** | `Ctrl+Shift+2` | Electric lightning surge + 5-color vertical plasma teleport beam (Red / Blue / Gold / Green / Pink) |
| **Matrix Data Stream** | `Ctrl+Shift+4` | RGB glitch tear + cascading emerald katakana/hex code rain |
| **CRT Power-Off** | `Ctrl+Shift+5` | Retro scanlines collapse into a blazing horizontal white beam → pinpoint phosphor dot → black |
| **Doctor Strange Portal** | `Ctrl+Shift+6` | Fiery Eldritch sling-ring with sacred-geometry runes pulls you into a vortex & snaps shut |
| **Mirror Glass Shatter** | `Ctrl+Shift+7` | Crystal spiderweb cracks + pre-baked 60 FPS 3D-tumbling specular mirror shards |
| **Star Trek Transporter** | `Ctrl+Shift+9` | Volumetric light shafts, horizontal scan wave & 460 twinkling stardust glints |
| **Black Hole Singularity** | `Ctrl+Shift+0` | Interstellar Gargantua accretion disk Kepler-spirals & spaghettifies you into the void |

---

## Hand Gesture Triggers (9 Built-In Signs)

Default mode is **`Snap + V-Sign + Clap (Safe)`** — zero accidental triggers while talking:
- **Real Finger Snap:** Holding thumb + middle finger pinched shows **`Poised — SNAP now!`** and waits patiently until you actually flick/snap your fingers downward.
- **V-Sign / Shinobi Seal (`✌️`):** Hold steady for ~0.65s.
- **2-Hand Jutsu Clap (`🙏`):** Clap both palms together or hold a prayer seal.

Switch to **Per-Effect Signs** in the Meet HUD or Test Studio to map all 9 signs individually:

| Hand Sign | Per-Effect Target |
| --- | --- |
| Finger Snap (true flick release) | Thanos Snap |
| 2-Hand Jutsu Clap / Prayer Seal | JJK Hollow Purple |
| V-Sign / Shinobi 2-Finger Seal | Anime Body Flicker (*Shunshin*) |
| 1-Finger Point Up | DBZ Instant Transmission |
| 3 Fingers Up | Kamui Spacetime Vortex |
| Closed Fist | Thunderclap & Flash |
| Open Palm | Power Ranger Morph |
| Shaka (Thumb + Pinky) | Doctor Strange Portal |
| Rock-On / Horns | Matrix Data Stream |

### Reappear Gestures & Animated Return!
Once vanished (when **Auto-leave** is OFF), MeetVanish quietly watches for your return — no need to touch your keyboard or re-arm:
- **Snap again** (*"The Blip!"*), **2-Hand Clap**, or **hold an Open Palm (`🖐️`)** for `0.55s` (or press `Ctrl+Shift+R`) to **cinematically materialize back into frame** with a matching entrance animation (Anime Smoke Poof, Converging Stardust Materialize, or CRT Power-ON!).

### Utility Shortcuts
- `Ctrl+Shift+V` — Trigger active effect
- `Ctrl+Shift+B` — Capture 3-second Clean Plate (empty chair background)
- `Ctrl+Shift+G` — Arm / Disarm hand gesture trigger
- `Ctrl+Shift+R` — Reappear / Reset camera feed
- `Ctrl+Shift+P` — Master Pause / Enable MeetVanish (0% ML bypass mode)
- `Ctrl+Shift+H` — Hide / Show the floating MeetVanish HUD pill

---

## Architecture & GPU / CPU Support
- **Works With OR Without a GPU (4 Compute Modes):**
  - **Auto (Default):** Probes WebGL hardware renderer — uses **GPU (WebGL)** on dedicated/Apple/Iris GPUs, and automatically switches to **CPU (XNNPACK SIMD)** on software WebGL (`SwiftShader`/`llvmpipe`) or integrated/VM machines instead of stalling.
  - **GPU (WebGL):** Full 720p, 15Hz ML inference, full particle density.
  - **CPU Only (XNNPACK SIMD):** Runs MediaPipe TFLite XNNPACK SIMD on CPU at ~9Hz, caps processing to crisp 540p, replaces software Gaussian blur with fast bilinear upsampling, scales particle budgets gracefully, and only runs Hand Tracking while gestures are Armed (saving ~65% CPU).
  - **Lite Fast (Zero ML):** Disables ML completely (0% ML CPU overhead) and uses 60 FPS Clean-Plate YCbCr chroma/luma segmentation — runs smoothly even on older laptops & Chromebooks.
- **CSP & Trusted-Types Safe on `meet.google.com`:** Intercepts `getUserMedia` at `document_start` in `"world": "MAIN"` with zero `innerHTML`/`eval`/external fetches, while running local bundled MediaPipe WASM/GPU/CPU models inside an MV3 offscreen document (`offscreen.html`).
- **Clean-Plate + Smart Auto-Plate:** Capture a 3-second empty-chair snapshot for seamless vanishes, with smooth dilated scanline inpainting as fallback.
- **Procedural WebAudio SFX + Mic Mixer:** Synthesizes all 18 sound effects on the fly and optionally mixes them directly into your outgoing Meet microphone stream.

## License
MIT © [Sachin Lodhi](https://github.com/sachinlodhi)
