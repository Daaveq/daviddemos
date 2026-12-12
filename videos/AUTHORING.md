# Writing an explainer film

Each demo gets a 1920x1080 explainer paced to its narration (about 65 to 80 seconds): motion graphics around a recreated
interface, narrated in David's voice (first person). `films/stay.js` + `films/stay.css`
are the reference; read them and `kit.js` before writing a film.

## Files

- `films/<id>.js` default-exports the film: `{ id, name, number, accent, accent2, bg: [inner, outer], ink, dark?, score: { bpm, transpose }, scenes }`.
- `films/<id>.css` holds every style for that film, each rule prefixed `.film-<id>`.
- `films/assets/<id>-*` for images. Fonts go in `fonts/` with their `@font-face` in the film's own CSS (`url("../fonts/x.woff2")`).
- Do not name your own classes `stage`, `scene`, `cam`, `overlay`, `win`, `caption`, `cursor`, `callout`, `hud` or `backdrop`: the kit uses them.
- Do not edit `kit.js`, `base.css`, `score.js`, `index.html` or another film's files.

## Scenes and narration

A scene is `{ id, dur, say, music?, tail?, min?, build(s) }` (`tail`: silence after the last line; `min`: shortest length of the fill scene).

- `say` is a list of narration lines. Each line becomes one voice clip, and `s.cue(n)` is the
  scene time when line n starts, `s.cueEnd(n)` when it ends. **Anchor actions to cues**, never
  to fixed guesses about speech: the real clips will be a little longer or shorter than the
  estimates used before the voice exists. Use short lines where the picture must hit a word.
- A line may be `{ text, at, after }`: `at` is the earliest scene time, `after` the earliest
  time since the previous line began (the room the previous beat's animation needs).
- `dur` is the scene's minimum length; narration stretches it. Exactly one scene (the end card)
  has `dur: "fill"` and absorbs the remainder so the film is 90.00 s. Leave the end card 6 to 10 s.
- `music`: 0 pads only, 1 adds plucks (default), 2 adds drums and bass. Use 0 for the opening, 2 for the walkthrough.
- Scenes cross-fade automatically. Keep one window alive across several beats by making it one
  long scene with many lines, as the reference does.
- Aim for 165 to 185 narrated words in total. `--check` prints the count and the timings.

## The scene API (times are seconds from the scene start)

`s.root`, `s.$`, `s.$$`, `s.cue(n)`, `s.cueEnd(n)`, `s.dur`
`s.in(target, { at, from: fade|up|down|left|right|pop|zoom, dur, stagger })`, `s.out(target, { at, to })`
`s.anim(target, keyframes, { at, dur, ease, stagger, fill })` (Web Animations keyframes)
`s.cls(target, name, at, until?)`, `s.uncls(target, name, at)`, `s.text(target, value, at)`, `s.swap(target, html, at)`
`s.type(target, text, { at, cps })` returns the end time, `s.count(target, from, to, { at, dur, format })`, `s.tween(at, dur, fn)`
`s.at(time, fn)` for anything else that changes the page at a moment
`s.cursor(target, { at, dur, then })` moves the pointer and clicks at `at + dur`; `s.cursorHide(at)`
`s.camera(target | null, { at, dur, scale, ax, ay })` zooms the scene's `.cam` layer
`s.callout(target, text, { at, dur, side })`, `s.ring(target, { at, dur, pad, radius })`
`s.sfx(kind, at)` with key | tick | pop | whoosh | done | soft
From `kit.js`: `browser(url, html, cls)` (window chrome), `splitWords(el)`.
From `base.css`: `.center`, `.kicker`, `.headline`, `.subhead`, `.topline`, `.step-chip`, `.endcard`, `.end-url`, `.end-note`.

## Rules that keep the render correct

- The page must be a pure function of time. No `setTimeout`, `Date`, `Math.random`,
  `requestAnimationFrame` or network calls. CSS transitions and keyframe animations are fine:
  the kit puts them on its clock.
- The timeline only runs forwards. Elements used by `s.in` must exist when `build` runs, or be
  animated from inside an `s.at` callback.
- `s.out` and exits must not be used on something that has not entered yet in a way that
  relies on its first keyframe; hide things with CSS (`opacity: 0`) until their entrance.
- Entrances use `translate`/`scale`/`opacity`, so an element's own CSS `transform` is safe.
- Place callouts and rings while the camera is still, and remove them before it moves.
- There are no system or emoji fonts on the render host. Use the vendored fonts
  (Manrope, Inter, JetBrains Mono, Space Mono, Press Start 2P) and draw icons as inline SVG.
  Plain Latin text only: no emoji, no arrows or check marks as characters.
- Keep clear of the frame furniture: labels top-left and top-right (y < 80), captions and the
  progress bar (y > 930). Avoid `filter: blur` and `backdrop-filter` on large areas: the render is software-only.

## Content rules

- Recreate the look of the real interface (layout, colours, type, wording of its own labels),
  but with invented sample content. Never copy sample data, names, prices or figures from the source project.
- No client names, client logos or brand assets. Say only what the demo really does: read the
  source before claiming a feature. No invented metrics, customers or production claims.
- Narration is David speaking: plain, practical, no buzzwords.

## Checking your work

    node videos/scripts/render.mjs <id> --check                      timings, word count, page errors
    node videos/scripts/render.mjs <id> --shot 3,12,20.5 --sheet     contact sheet in videos/out/shots/

Look at the sheets. Check every beat: nothing clipped, nothing overlapping the caption,
text readable at 1080p, the cursor landing on what it clicks.
