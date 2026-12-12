# Demo explainers

Seven explainer videos of about 65 to 80 seconds, one per demo in `demos.html`: motion graphics around a
recreation of each demo's interface, with narration, a synthesised score and sound effects.

| Film | id | Demo |
|---|---|---|
| 01 | `stay` | Stay a little |
| 02 | `claims` | Claims Copilot |
| 03 | `storia` | Storia (Writer MVP) |
| 04 | `dora` | Dora the GEO Explorer |
| 05 | `glossary` | AI Glossary |
| 06 | `campus` | AI Agent Campus |
| 07 | `capacity` | Capacity |

## How it works

- `films/<id>.js` and `films/<id>.css` describe a film: scenes, narration lines and what happens when. `AUTHORING.md` is the guide.
- `kit.js` is a timeline that makes the page a pure function of time; `index.html?film=<id>&t=<seconds>` shows any moment, `&play` runs it silently in real time.
- `scripts/voice.mjs` turns each narration line into a clip in `audio/<id>/`. Scene lengths follow the clips, so each film is as long as its narration plus short tails. (A scene with `dur: "fill"` would pad a film to exactly 90 s; no film uses one now, because David asked for the animation to keep the pace of the voice.)
- `scripts/render.mjs` steps a headless browser through 2,700 frames, pipes them to ffmpeg, has the page mix narration, score (`score.js`) and effects offline, and writes `out/<id>.mp4` plus a poster.
- `watch.html` plays the seven finished files.

## Commands (from the repository root)

    npm run voice:videos                         narration for all films (ElevenLabs, David's cloned voice)
    npm run voice:videos -- --voices             list the voices on the ElevenLabs account
    npm run voice:videos -- claims --tempo 1.05  speed one film up slightly
    npm run render:video -- stay --check         timings; exit code 2 if the film is not 90.00 s
    npm run render:video -- stay --shot 5,20,40 --sheet
    npm run render:video -- stay                 one film
    npm run render:videos                        all seven, two at a time (about 30 minutes each on the VPS; run it detached)

ElevenLabs needs `ELEVENLABS_API_KEY` (and `ELEVENLABS_VOICE_ID` if the account has several cloned voices)
in the git-ignored `videos/.env`. The script uses the `eleven_v4` model at the voice's natural speed and
asks for uncompressed 48 kHz audio. `direction.js` holds each line again with audio tags
(`[warmly]`, `[sighs]`, ...) that shape the delivery; captions never show them.

    npm run voice:videos -- stay --only app-4,recap-2   a new take of single lines
    node videos/scripts/verify-voice.mjs                listen back with speech-to-text (key needs that permission)

After changing the voice, run `--check` and a contact sheet for every film: actions hang off the spoken lines, so they move with the clips, but check that nothing is cut off mid-move.

Tools the scripts expect: ffmpeg and playwright-core under `~/tools/ffmpeg/node_modules`, and a
headless Chromium in `~/.cache/ms-playwright` (override with `EXPLAINER_TOOLS`, `FFMPEG`, `CHROMIUM`).
`out/` is git-ignored: the mp4 files are build results.

## Content rules

Every interface is a recreation with invented sample content. No client names, logos or brand
assets, no access codes, and nothing narrated that the demo does not do.
