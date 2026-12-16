# Chrome Web Store & Edge Add-ons Submission Kit — MeetVanish v1.4.0

Everything below is ready to **copy and paste directly** into the [Chrome Web Store Developer Console](https://chrome.google.com/webstore/devconsole) (and Microsoft Edge Add-ons).

---

## 1. Package to Upload

Build a fresh store-ready `.zip` anytime with:

```bash
npm run pack:cws
```

Upload **`meet-vanish-cws.zip`** from the project root (manifest at archive root, ~15 MB, 100% local MV3 bundle).

---

## 2. Store Listing Tab

### Title (from `manifest.json`, 45 chars)
```text
MeetVanish — Exit Effects for Meet & WhatsApp
```

### Summary (from `manifest.json`, 121 / 132 chars)
```text
18 cinematic & anime video-call exit effects for Google Meet & WhatsApp Web — local GPU/CPU segmentation, gestures & SFX.
```

### Detailed Description
```text
Turn ordinary video-call sign-offs into unforgettable cinematic & anime exits — right inside Google Meet and WhatsApp Web.

MeetVanish intercepts your local webcam feed in real time, separates your silhouette from your background using on-device MediaPipe AI, and lets you vanish into an empty room (or reappear with an animated entrance) using 18 handcrafted visual effects, procedural sound effects, and optional hand-gesture triggers.

✨ 18 BUILT-IN VISUAL EXIT EFFECTS
Cinema & Sci-Fi (8):
• Cosmic Dust Snap — disintegrate into glowing ash and cosmic dust
• Morph Teleport Beam — electric surge and 5-color vertical teleport light beam
• Digital Code Rain — glitch tear and dissolve into falling emerald code
• CRT Power-Off — retro television collapse into a glowing phosphor dot
• Eldritch Spark Portal — fiery rotating spark ring vortex
• Mirror Glass Shatter — crystal fracture lines and 3D tumbling glass shards
• Starlight Transporter — shimmering golden-cyan stardust dematerialization
• Black Hole Singularity — spinning accretion disk spirals you into the void

Anime Pack (10):
• Shinobi Body Flicker — smoke poof, swirling petals, and optional substitution log
• Super Aura Warp — golden battle aura, lightning, and sonic zip vanish
• Crimson Spiral Vortex — dimensional focal spiral warp
• Blood Moon Crow Swarm — crimson moon eclipse and 52 swooping crows
• Violet Singularity — colliding blue & red energy orbs into a purple blast
• Katana Dimensional Cut — four blazing blade arcs slice your silhouette apart
• Sun Dance Flame Vortex — ink-brushed crimson & gold fire cyclone
• Thunderbolt Flash Dash — storm charge and horizontal lightning dash
• VR Polygon Logout — holographic LINK END HUD and ascending cyan polygons
• Golden Kunai Flash — 3-prong kunai seal and blinding golden flash

🎬 KEY FEATURES
• Clean-Plate Empty Room Reveal: Capture a 3-second reference background (or use automatic clean-plate estimation) so everyone sees your empty chair after you vanish.
• Animated Reappear Entrances: Snap, clap, hold an open palm, or press Ctrl+Shift+R to materialize back into frame.
• Safe Hand-Gesture Triggers (Opt-In): Arm on demand so normal hand movements never trigger accidentally. Supports Finger Snap and upright 2-Finger Seal by default.
• GPU, CPU & Zero-ML Lite Modes: Automatically detects your hardware and runs smoothly on GPU (WebGL), CPU-only laptops (MediaPipe XNNPACK), or Zero-ML Lite mode.
• 1-Click Master ON / OFF Switch: Toggle MeetVanish OFF anytime from the popup, the draggable in-call HUD, or Ctrl+Shift+P for instant raw camera pass-through (0% ML overhead).
• Procedural WebAudio SFX: Built-in synthesized sound effects for every exit (optionally mixed into your call mic).
• Optional Auto-Leave Call: Automatically clicks "Leave call" / "End call" right after your vanish finishes.
• Built-In Interactive Test Studio: Preview and customize all 18 effects with a Demo Avatar or live webcam before joining any call.

🔒 100% LOCAL & PRIVATE
All video segmentation, hand tracking, visual rendering, and audio synthesis happen strictly inside your browser. Zero video frames, audio, or analytics ever leave your machine.

⌨️ QUICK SHORTCUTS
• Ctrl+Shift+1..0 — Trigger Cinema / Core Effects
• Alt+Shift+1..8 — Trigger Anime Pack Effects
• Ctrl+Shift+R — Animated Reappear
• Ctrl+Shift+P — Master ON / OFF Bypass
• Ctrl+Shift+H — Hide / Show Floating HUD

Disclaimer: MeetVanish is an independent open-source extension and is not affiliated with, endorsed by, or sponsored by Google LLC (Google Meet) or Meta Platforms, Inc. (WhatsApp).
```

### Category & Language
- **Category:** `Fun` (or `Communication`)
- **Language:** `English`
- **Official URL / Homepage:** `https://github.com/sachinlodhi/meet-effect`
- **Support URL:** `https://github.com/sachinlodhi/meet-effect/issues`

---

## 3. Graphic Assets (Generated in `store/`)

Upload these exact files from the `store/` directory:

| CWS Field | File | Exact Dimensions |
|---|---|---|
| **Store Icon** | `store/icon-128.png` | `128 × 128` PNG (96×96 art + 16px margin) |
| **Screenshot 1** | `store/screenshot-1-cosmic-snap.png` | `1280 × 800` PNG |
| **Screenshot 2** | `store/screenshot-2-crow-swarm.png` | `1280 × 800` PNG |
| **Screenshot 3** | `store/screenshot-3-spark-portal.png` | `1280 × 800` PNG |
| **Screenshot 4** | `store/screenshot-4-violet-blast.png` | `1280 × 800` PNG |
| **Screenshot 5** | `store/screenshot-5-controls-hud.png` | `1280 × 800` PNG |
| **Small Promo Tile** | `store/promo-small-440x280.png` | `440 × 280` PNG |
| **Marquee Promo Tile** | `store/promo-marquee-1400x560.png` | `1400 × 560` PNG |

---

## 4. Privacy Practices Tab (Copy-Paste Justifications)

### Single Purpose Description
```text
MeetVanish applies real-time local visual exit effects, optional hand-gesture triggers, and synthesized sound effects to the user's webcam feed during Google Meet and WhatsApp Web video calls.
```

### Permission Justifications

- **`offscreen`:**
```text
Used to run the locally bundled MediaPipe WebAssembly image segmentation and hand-tracking models inside an isolated MV3 offscreen document, avoiding Content Security Policy conflicts on Google Meet and WhatsApp Web without executing any remote code.
```

- **`storage`:**
```text
Used to save the user's local preferences (Master ON/OFF state, selected exit effect, beam color, compute mode, audio SFX toggle, and auto-leave toggle) in chrome.storage.local on the user's device.
```

- **Host permissions (`https://meet.google.com/*` and `https://web.whatsapp.com/*`):**
```text
Required to inject the local canvas video-effect pipeline into getUserMedia video calls, display the user's private floating control HUD on those two sites only, and sync settings from the extension popup to active call tabs.
```

- **Are you using remote code?**
  - Select: **`No, I am not using remote code`**
  - All scripts, MediaPipe WASM binaries, and `.tflite` / `.task` model weights are packaged inside the extension `.zip`.

### Data Usage Disclosures
- **Does your extension collect or use user data?**
  - Leave **all** data-collection checkboxes **unchecked** (MeetVanish collects zero user data and sends zero network requests).
- **Certify all three compliance declarations** (Limited Use / No selling / No creditworthiness or lending).
- **Privacy Policy URL:**
```text
https://github.com/sachinlodhi/meet-effect/blob/main/PRIVACY.md
```

---

## 5. Reviewer Testing Instructions (Paste in "Notes for Reviewer" if asked)

```text
No login or external account is required to test MeetVanish:
1. Click the MeetVanish toolbar icon to open the popup.
2. Notice the Master ON/OFF switch at the top (turning it OFF adds an "OFF" badge and pauses all ML/effects).
3. Click "Open Interactive Test Studio" at the bottom of the popup to open playground.html.
4. Click "Demo Avatar" (no physical webcam required), pick any of the 18 effects on the right, and click "VANISH NOW" (or press Ctrl+Shift+1..0 / Alt+Shift+1..8), then "Reappear" (Ctrl+Shift+R).
5. On https://meet.google.com or https://web.whatsapp.com, a draggable floating pill ("MeetVanish") appears on call pages (on WhatsApp Web it stays hidden until a video call starts) with the same 18 effects, Master ON/OFF toggle, and 3-second Clean Plate capture.
```

---

## 6. Microsoft Edge Add-ons (Bonus — $0 Fee)

1. Go to https://partner.microsoft.com/dashboard/microsoftedge
2. Upload the exact same **`meet-vanish-cws.zip`**.
3. Reuse the exact title, description, `PRIVACY.md` URL, `1280×800` screenshots, and `440×280` tile above.
