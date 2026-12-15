# DavidDemos intro: website handoff

This folder holds everything needed to run the intro film on the landing page of daviddemos.com. It is written for the agent (or person) building the site. The film is the approved cut, V4.

All times below are seconds from the moment the visitor clicks to start. `cues.json` holds the same numbers in machine-readable form and is the source of truth.

## What the visitor should experience

1. **Idle.** The page opens on a still, dark starfield with a slowly hovering camera. A small line of text says "Welcome, sound on for intro", with a small sound icon. Nothing else moves.
2. **Click.** The film starts: picture and sound together. The click is the user gesture that lets the browser play sound.
3. **Film, 0 to 93 s.** Stars, three constellations, then everything collapses into the island.
4. **Handoff at 93 s.** The film picture gives way to the live 3D island. From here the visitor can move around and open pages.
5. **After the handoff, 93 to 125 s.** The voice keeps talking and three tags and a contact line still appear over the live island, to nudge the visitor to explore. If the visitor opens a page, the voice and these overlays stop.

## Files

| File | Use |
| --- | --- |
| `poster.jpg`, `poster.webp` | First paint. Identical to frame 0 of the idle loop and of the film. |
| `idle_loop_1080.mp4`, `idle_loop_720.mp4`, `idle_loop_1080.av1.webm` | The idle state. 10 s, seamless loop, no sound. |
| `intro_1080.mp4`, `intro_720.mp4`, `intro_1080.av1.webm` | The film picture from 0 to 94.5 s (handoff plus a 1.5 s tail for the crossfade). No sound, no captions, no burned-in text. |
| `intro_mix.m4a`, `intro_mix.mp3` | Full sound, 0 to 125.3 s: voice, music and effects. |
| `intro_voice.m4a`, `intro_bed.m4a` | The same sound split in two: voice only, and music plus effects. Played together they equal the mix. |
| `captions_en.vtt` | English captions for the whole voice-over. |
| `cues.json` | Every time, text, colour and camera position referred to here. |

Video is 1920×1080 (and 1280×720), 24 fps, H.264 with an AV1 alternative. Offer the AV1 file first and fall back to H.264:

```html
<video muted playsinline preload="auto" poster="poster.webp">
  <source src="intro_1080.av1.webm" type='video/webm; codecs="av01.0.08M.08"'>
  <source src="intro_1080.mp4" type="video/mp4">
</video>
```

Use the 720 files on small screens and slow connections.

## How to build it

### Idle

- Paint `poster` at once, then play `idle_loop` muted, looping, `playsinline`, covering the viewport (`object-fit: cover`). Page background `#06041a`.
- Start loading the film and the sound in the background as soon as the idle loop is playing, so the click does not wait. Do not enable the click prompt until both can play through (`canplaythrough`), or show a brief loading state on the prompt.
- Load the 3D island in the background during the film, not before the click, so the idle state stays light. It has 93 seconds to get ready.

### Click to start

- On click: start the sound and the film video in the same handler, and crossfade from the idle loop to the film over about 0.6 s. Frame 0 of the film is frame 0 of the loop, so the crossfade is invisible; a hard cut is only clean when the loop is at its first frame.
- Treat the sound as the clock. Keep the video within about 0.1 s of `audio.currentTime` (nudge `video.currentTime` if it drifts), and fire every cue in `cues.json` from the audio time.
- Give the visitor a small "Skip intro" control from the first second, and a captions toggle. Captions should be on by default when the page cannot play sound.

### Handoff at 93 s

- At 93 s place the live camera exactly where the film camera is, then crossfade from the video to the live canvas over 1.0 to 1.5 s (the video runs to 94.5 s for this). After the fade, hand control to the visitor and ease to the site's normal orbit view.
- Film camera at 93 s is in `cues.json` under `camera.handoff`, both in Blender coordinates and converted to three.js (x, z, −y). The film used a 35 mm lens on a 36 mm sensor: 32.3° vertical field of view at 16:9. The site's own camera is 38°, so set 32.3° for the handoff and ease to 38° afterwards.
- The film was rendered from `blender/world.blend` on the `feat/3d-world` branch with the same AgX look, but in Blender, with more bloom and depth of field than the live scene. Colours will be close, not identical. The crossfade is there to hide that; do not hard-cut.
- If the 3D scene is not ready at 93 s, hold the last film frame (the video ends on the island) and fade when it is.

### After the handoff

These are not in the video. Build them as live overlays, timed from `cues.json` → `after_handoff`:

- **Three tags**, each appearing on its word in the voice-over: "AI EDUCATION & AI 1:1s", "AGENT BUILDING", "WORKFLOW AUTOMATION". In the film they ride a thin ring above the island as small glowing stars with pixel-font labels (Press Start 2P). The ring's size and height are in `cues.json`. Rebuilding them in the 3D scene is the closest match; simple screen-space labels are an acceptable fallback.
- **Contact line** "> GET IN TOUCH", with a soft pulse, linking to wherever contact lives on the site.
- **Captions** keep running to the end.
- Hide tags and contact line at the time given in `tags_and_contact_hide`, or leave them as part of the page if that reads better.

### When the visitor opens a page before the film ends

- Stop the voice and remove the overlays and captions.
- This is what the two stems are for: play `intro_voice` and `intro_bed` together instead of `intro_mix`, fade the voice out over about 0.3 s, and let the bed fade over 2 to 3 s so the music does not cut off.

## States to handle

- **Skip:** jump straight to the live island with the normal camera; stop all sound.
- **Returning visitors:** remember that the intro has been seen (local storage) and open on the live island, with a small "Replay intro" control.
- **Reduced motion** (`prefers-reduced-motion`): show the poster, not the loop; offer the film behind the same click, never automatically.
- **Tab hidden:** pause sound and video together; resume together.
- **Sound blocked or muted:** the film still works silently with captions on.
- **Video fails to load:** go to the live island.
- **Phones in portrait:** the film is 16:9. With `object-fit: cover` on a tall screen the sides are cut off and parts of the constellations fall outside the frame. Until a portrait version exists, letterbox the film on portrait screens (`object-fit: contain` on the `#06041a` background) and switch to full-bleed at the handoff.

## Not included

- The site address "daviddemos.com" and the final camera dive that appear in the standalone film are left out here: the visitor is already on the site, and the page itself takes over.
- No portrait (9:16) version of the film.
