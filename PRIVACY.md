# Privacy Policy — MeetVanish

**Last Updated:** December 15, 2026  
**Extension:** MeetVanish — Exit Effects for Meet & WhatsApp  
**Developer:** Sachin Lodhi  
**Source Code:** https://github.com/sachinlodhi/meet-effect

---

## Summary

**MeetVanish does not collect, store, transmit, sell, or share any personal data.**  
All video processing, person segmentation, hand-gesture recognition, visual effects, and synthesized sound effects run **100% locally inside your browser**.

---

## Camera & Microphone Access

- When MeetVanish is **enabled** and you join a call on `https://meet.google.com` or `https://web.whatsapp.com`, MeetVanish intercepts your local `getUserMedia` camera stream in memory to composite your selected exit effect onto an HTML5 Canvas before passing the video track to the call.
- Optional procedural sound effects are synthesized locally via the Web Audio API and mixed into the local microphone stream only when you trigger an effect.
- **No camera frames, clean-plate background snapshots, audio samples, or hand landmark coordinates are ever uploaded, logged, or persisted to disk.** All frames exist strictly in transient RAM for the active tab and are discarded when the tab closes or when MeetVanish is toggled **OFF**.

---

## Local Storage

MeetVanish uses `chrome.storage.local` solely to remember your local user preferences on your own device, such as:
- Master ON / OFF state
- Selected exit effect and beam color
- Compute mode (`Auto`, `GPU`, `CPU`, or `Lite`)
- Sound FX and Auto-Leave toggles
- Floating HUD position (stored in page `localStorage`)

This preference data never leaves your browser.

---

## Permissions Explained

- **`offscreen`:** Runs the bundled local MediaPipe WebAssembly segmentation and hand-tracking models inside an isolated offscreen document so Meet/WhatsApp Content Security Policies are respected without loading any remote code.
- **`storage`:** Saves your local extension preferences.
- **Host access (`https://meet.google.com/*` and `https://web.whatsapp.com/*`):** Injects the local video-effect pipeline and private floating HUD only on Google Meet and WhatsApp Web tabs. MeetVanish does not run on or read any other website.

---

## Third-Party Services & Analytics

- **Zero network requests at runtime:** All JavaScript, WebAssembly binaries, and MediaPipe `.tflite`/`.task` models are packaged locally inside the extension.
- **Zero analytics, telemetry, ads, or third-party trackers.**

---

## Independent Extension Notice

MeetVanish is an independent open-source extension and is **not** affiliated with, endorsed by, or sponsored by Google LLC (Google Meet) or Meta Platforms, Inc. (WhatsApp).

---

## Contact

For questions or privacy inquiries, please open an issue at:  
https://github.com/sachinlodhi/meet-effect/issues
