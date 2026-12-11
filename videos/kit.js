// Explainer kit: a seekable timeline for the 90-second demo explainers.
//
// A film is a list of scenes. Each scene has narration lines and a build(s)
// function that declares what happens and when, in seconds from the scene start.
// Nothing here reads the wall clock: the page is a pure function of the time
// passed to seek(), so the renderer can step through it frame by frame.

export const W = 1920;
export const H = 1080;
export const FPS = 30;
export const TOTAL = 90;
export const EASE = "cubic-bezier(.22, 1, .36, 1)";
export const EASE_IN_OUT = "cubic-bezier(.65, 0, .35, 1)";

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

// Entrances use the individual translate/scale properties so they never fight
// with a transform the element's own CSS sets.
export const ENTER = {
  fade: [{ opacity: 0 }, { opacity: 1 }],
  up: [{ opacity: 0, translate: "0 44px" }, { opacity: 1, translate: "0 0" }],
  down: [{ opacity: 0, translate: "0 -44px" }, { opacity: 1, translate: "0 0" }],
  left: [{ opacity: 0, translate: "70px 0" }, { opacity: 1, translate: "0 0" }],
  right: [{ opacity: 0, translate: "-70px 0" }, { opacity: 1, translate: "0 0" }],
  pop: [{ opacity: 0, scale: "0.6" }, { opacity: 1, scale: "1.04", offset: 0.7 }, { opacity: 1, scale: "1" }],
  zoom: [{ opacity: 0, scale: "0.92", translate: "0 60px" }, { opacity: 1, scale: "1", translate: "0 0" }],
};
export const EXIT = {
  fade: [{ opacity: 1 }, { opacity: 0 }],
  up: [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -40px" }],
  down: [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 40px" }],
  shrink: [{ opacity: 1, scale: "1" }, { opacity: 0, scale: "0.94" }],
};

// Wraps each word of an element in a span so a headline can arrive word by word.
export function splitWords(el) {
  const walk = (node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === 3) {
        const parts = child.textContent.split(/(\s+)/);
        const frag = document.createDocumentFragment();
        for (const part of parts) {
          if (!part) continue;
          if (/^\s+$/.test(part)) frag.append(" ");
          else {
            const span = document.createElement("span");
            span.className = "w";
            span.textContent = part;
            frag.append(span);
          }
        }
        child.replaceWith(frag);
      } else if (child.nodeType === 1 && child.tagName !== "BR") walk(child);
    }
  };
  walk(el);
  return $$(".w", el);
}

// A browser-style window. Put the recreated interface inside.
export const browser = (url, inner, cls = "") => `
  <div class="win ${cls}">
    <div class="win-bar"><i></i><i></i><i></i><span class="win-url">${url}</span></div>
    <div class="win-body">${inner}</div>
  </div>`;

const easeOut = (p) => 1 - (1 - p) ** 3;
const easings = { out: easeOut, linear: (p) => p, inOut: (p) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2) };
const estimate = (text) => text.length / 15 + 0.35; // seconds of speech when no clip exists yet

// Splits a narration line into caption-sized pieces, preferring punctuation.
function captionChunks(text, limit = 58) {
  const words = text.split(/\s+/);
  const chunks = [];
  let current = [];
  const flush = () => {
    if (current.length) chunks.push(current);
    current = [];
  };
  for (const word of words) {
    const length = current.join(" ").length + word.length + 1;
    if (length > limit && current.length) flush();
    current.push(word);
    if (/[.!?;:]$/.test(word) && current.join(" ").length > limit * 0.45) flush();
  }
  flush();
  return chunks;
}

export async function createPlayer(film, stage, { voiceBase = `audio/${film.id}/`, silent = false } = {}) {
  stage.innerHTML = `
    <div class="backdrop"><i class="blob b1"></i><i class="blob b2"></i><i class="blob b3"></i><i class="gridlines"></i></div>
    <div class="scenes"></div>
    <div class="hud">
      <div class="hud-brand"><i></i><b>David Demos</b><span>${film.name}</span></div>
      <div class="hud-num">${film.number || ""}</div>
      <div class="hud-progress"></div>
    </div>
    <div class="caption"></div>
    <svg class="cursor" viewBox="0 0 28 28"><path d="M5 3l16 9.2-7 1.9-3.3 6.7z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
  stage.style.setProperty("--accent", film.accent || "#2f6bff");
  stage.style.setProperty("--accent-2", film.accent2 || film.accent || "#2f6bff");
  stage.style.setProperty("--bg-1", film.bg?.[0] || "#f6f6f7");
  stage.style.setProperty("--bg-2", film.bg?.[1] || "#dfe1e6");
  stage.style.setProperty("--ink", film.ink || "#0b1220");
  stage.classList.add(`film-${film.id}`);
  if (film.dark) stage.classList.add("dark");

  const scenesEl = $(".scenes", stage);
  const captionEl = $(".caption", stage);
  const cursorEl = $(".cursor", stage);
  const progressEl = $(".hud-progress", stage);

  /* ---------- Voice clips: decode to learn their length ---------- */
  const clips = {}; // "<scene>-<n>" -> { buffer, duration }
  if (!silent) {
    try {
      const manifest = await (await fetch(`${voiceBase}manifest.json`, { cache: "no-store" })).json();
      const ac = new OfflineAudioContext(1, 1, 44100);
      await Promise.all(
        Object.entries(manifest.clips || {}).map(async ([key, clip]) => {
          const data = await (await fetch(`${voiceBase}${clip.file}?v=${clip.hash}`)).arrayBuffer();
          const buffer = await ac.decodeAudioData(data);
          clips[key] = { buffer, duration: buffer.duration, hash: clip.hash };
        }),
      );
    } catch {
      // No narration generated yet: timings fall back to estimates.
    }
  }

  /* ---------- Lay the scenes out on the clock ---------- */
  const GAP = 0.28; // breath between two narration lines
  const TAIL = 0.45; // silence after the last line of a scene
  const scenes = film.scenes.map((def) => {
    const lines = (Array.isArray(def.say) ? def.say : def.say ? [def.say] : []).map((line, index) => {
      const item = typeof line === "string" ? { text: line } : { ...line };
      const key = `${def.id}-${index + 1}`;
      const text = item.text;
      const clip = clips[key];
      return { key, text, at: item.at ?? null, after: item.after ?? 0, clip, duration: clip ? clip.duration : estimate(text) };
    });
    return { def, lines };
  });
  let clock = 0;
  const fill = scenes.find((scene) => scene.def.dur === "fill");
  const layout = (scene, fillTo) => {
    let cursor = 0.35;
    let previous = -Infinity;
    for (const line of scene.lines) {
      // at: earliest scene time. after: earliest time since the previous line began.
      line.rel = Math.max(line.at ?? 0, cursor, previous + line.after);
      previous = line.rel;
      cursor = line.rel + line.duration + GAP;
    }
    const spoken = scene.lines.length ? cursor - GAP + (scene.def.tail ?? TAIL) : 0;
    const wanted = scene.def.dur === "fill" ? fillTo : scene.def.dur;
    scene.dur = Math.max(wanted || 0, spoken);
  };
  for (const scene of scenes) if (scene !== fill) layout(scene);
  if (fill) layout(fill, Math.max(fill.def.min ?? 4, TOTAL - scenes.reduce((sum, scene) => sum + (scene === fill ? 0 : scene.dur), 0)));
  for (const scene of scenes) {
    scene.start = clock;
    clock += scene.dur;
    scene.end = clock;
    for (const line of scene.lines) {
      line.start = scene.start + line.rel;
      line.end = line.start + line.duration;
    }
  }
  const duration = clock;

  /* ---------- Timeline state ---------- */
  const anims = []; // { anim, at, end }
  const events = []; // { t, fn, order }
  const tweens = []; // { t0, dur, fn, ease, done }
  const sfx = []; // { t, kind }
  const foreign = new WeakMap(); // CSS transitions/animations -> virtual start
  let eventIndex = 0;
  let eventCount = 0;
  let now = -1;
  const stageScale = () => stage.getBoundingClientRect().width / W;
  const toStage = (rect) => {
    const frame = stage.getBoundingClientRect();
    const unit = frame.width / W;
    return { x: (rect.left - frame.left) / unit, y: (rect.top - frame.top) / unit, w: rect.width / unit, h: rect.height / unit };
  };

  function addAnim(el, keyframes, at, dur, options = {}) {
    if (!el) return null;
    const anim = el.animate(keyframes, { easing: EASE, fill: "both", ...options, duration: Math.max(1, dur * 1000) });
    anim.pause();
    const item = { anim, at, end: at + dur, settled: false };
    anims.push(item);
    // A negative time keeps the animation in its "before" phase, so fill decides what shows.
    anim.currentTime = (Math.max(now, 0) - at) * 1000;
    return anim;
  }
  function addEvent(t, fn) {
    const item = { t, fn, order: eventCount++ };
    // Keep the list sorted; events added while running always land after the pointer.
    let index = events.length;
    while (index > eventIndex && (events[index - 1].t > t || (events[index - 1].t === t && events[index - 1].order > item.order))) index -= 1;
    events.splice(index, 0, item);
  }

  /* ---------- The scene API handed to build() ---------- */
  function makeScene(scene, root) {
    const t0 = scene.start;
    const resolve = (target) => (typeof target === "string" ? $$(target, root) : Array.isArray(target) ? target : target ? [target] : []);
    const camera = { x: 0, y: 0, k: 1 };
    const overlay = document.createElement("div");
    overlay.className = "overlay";
    let cursorAt = null;

    const s = {
      root,
      overlay,
      dur: scene.dur,
      /** Seconds (scene-relative) when narration line `index` starts and ends. */
      cue: (index = 0) => scene.lines[index]?.rel ?? 0,
      cueEnd: (index = 0) => (scene.lines[index] ? scene.lines[index].rel + scene.lines[index].duration : 0),
      $: (selector) => $(selector, root),
      $$: (selector) => $$(selector, root),

      /** Runs fn once when the scene reaches `at`. Use for class and text changes. */
      at(at, fn) {
        addEvent(t0 + at, fn);
        return s;
      },
      /** Web animation on one element, a selector, or a list (with stagger). */
      anim(target, keyframes, { at = 0, dur = 0.6, stagger = 0, ease = EASE, ...rest } = {}) {
        resolve(target).forEach((el, index) => addAnim(el, keyframes, t0 + at + index * stagger, dur, { easing: ease, ...rest }));
        return s;
      },
      /** Entrance: from = fade | up | down | left | right | pop | zoom. */
      in(target, { at = 0, dur = 0.7, from = "up", stagger = 0.07, ease = EASE } = {}) {
        return s.anim(target, ENTER[from] || ENTER.up, { at, dur, stagger, ease });
      },
      /** Exit: to = fade | up | down | shrink. */
      out(target, { at = 0, dur = 0.4, to = "fade", stagger = 0.03 } = {}) {
        // Forwards only: an exit must not show its first frame before it starts.
        return s.anim(target, EXIT[to] || EXIT.fade, { at, dur, stagger, ease: "ease-in", fill: "forwards" });
      },
      /** Adds a class at `at`, and removes it at `until` if given. */
      cls(target, name, at, until) {
        addEvent(t0 + at, () => resolve(target).forEach((el) => el.classList.add(name)));
        if (until != null) addEvent(t0 + until, () => resolve(target).forEach((el) => el.classList.remove(name)));
        return s;
      },
      uncls(target, name, at) {
        addEvent(t0 + at, () => resolve(target).forEach((el) => el.classList.remove(name)));
        return s;
      },
      /** Replaces text (or HTML with html:true) at `at`. */
      text(target, value, at, { html = false } = {}) {
        addEvent(t0 + at, () => resolve(target).forEach((el) => (html ? (el.innerHTML = value) : (el.textContent = value))));
        return s;
      },
      /** Rolls an element's content over to new HTML. */
      swap(target, html, at) {
        addEvent(t0 + at, () => resolve(target).forEach((el) => addAnim(el, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -18px" }], t0 + at, 0.22, { easing: "ease-in" })));
        addEvent(t0 + at + 0.22, () =>
          resolve(target).forEach((el) => {
            el.innerHTML = html;
            addAnim(el, [{ opacity: 0, translate: "0 18px" }, { opacity: 1, translate: "0 0" }], t0 + at + 0.22, 0.4);
          }),
        );
        return s;
      },
      /** Types text into an element. Returns the time typing ends. */
      type(target, text, { at = 0, cps = 26, sound = true } = {}) {
        const [el] = resolve(target);
        const dur = text.length / cps;
        if (!el) return at + dur;
        let shown = -1;
        addEvent(t0 + at, () => el.classList.add("typing"));
        tweens.push({
          t0: t0 + at,
          dur,
          ease: easings.linear,
          fn: (p) => {
            const count = Math.round(p * text.length);
            if (count !== shown) {
              shown = count;
              el.textContent = text.slice(0, count);
            }
          },
        });
        addEvent(t0 + at + dur + 0.5, () => el.classList.remove("typing"));
        if (sound) for (let index = 0; index < text.length; index += 3) sfx.push({ t: t0 + at + index / cps, kind: "key" });
        return at + dur;
      },
      /** Counts a number from -> to. format(value) turns it into text. */
      count(target, from, to, { at = 0, dur = 1, format = (value) => String(Math.round(value)) } = {}) {
        const els = resolve(target);
        tweens.push({ t0: t0 + at, dur, ease: easeOut, fn: (p) => els.forEach((el) => (el.textContent = format(from + (to - from) * p))) });
        return s;
      },
      /** Calls fn(progress 0..1) every frame between at and at + dur. */
      tween(at, dur, fn, ease = "out") {
        tweens.push({ t0: t0 + at, dur, fn, ease: easings[ease] || easeOut });
        return s;
      },
      /** Marks a sound for the mix: key | tick | pop | whoosh | done | soft. */
      sfx(kind, at) {
        sfx.push({ t: t0 + at, kind });
        return s;
      },

      /**
       * Moves the pointer to an element and (by default) clicks it.
       * The click lands at at + dur; `then` runs at that moment.
       */
      cursor(target, { at = 0, dur = 0.8, click = true, then, ax = 0.5, ay = 0.55, press = true } = {}) {
        addEvent(t0 + at, () => {
          const [el] = resolve(target);
          if (!el) return;
          const box = toStage(el.getBoundingClientRect());
          const to = { x: box.x + box.w * ax, y: box.y + box.h * ay };
          const from = cursorAt || { x: Math.min(W - 60, to.x + 300), y: Math.min(H - 40, to.y + 260) };
          addAnim(
            cursorEl,
            [
              { opacity: cursorAt ? 1 : 0, translate: `${from.x}px ${from.y}px` },
              { opacity: 1, translate: `${to.x}px ${to.y}px` },
            ],
            t0 + at,
            dur,
            { easing: EASE_IN_OUT },
          );
          cursorAt = to;
          if (!click) return;
          addEvent(t0 + at + dur, () => {
            const ring = document.createElement("i");
            ring.className = "click-ring";
            ring.style.left = `${to.x}px`;
            ring.style.top = `${to.y}px`;
            overlay.append(ring);
            addAnim(ring, [{ opacity: 0.9, scale: "0.2" }, { opacity: 0, scale: "1" }], t0 + at + dur, 0.55, { easing: "ease-out" });
            addAnim(cursorEl, [{ scale: "1" }, { scale: "0.82", offset: 0.4 }, { scale: "1" }], t0 + at + dur, 0.28, { easing: "ease-out", fill: "none" });
            if (press) {
              el.classList.add("pressed");
              addEvent(t0 + at + dur + 0.16, () => el.classList.remove("pressed"));
            }
            then?.(el);
          });
        });
        if (click) sfx.push({ t: t0 + at + dur, kind: "tick" });
        return s;
      },
      cursorHide(at) {
        addEvent(t0 + at, () => {
          if (!cursorAt) return;
          addAnim(cursorEl, [{ opacity: 1 }, { opacity: 0 }], t0 + at, 0.3, { easing: "ease-in", fill: "forwards" });
          cursorAt = null;
        });
        return s;
      },

      /**
       * Zooms the scene's .cam layer so `target` sits at (ax, ay) of the frame.
       * Pass null to return to the full view.
       */
      camera(target, { at = 0, dur = 1.3, scale = 1.5, ax = 0.5, ay = 0.5 } = {}) {
        addEvent(t0 + at, () => {
          const cam = $(".cam", root);
          if (!cam) return;
          const next = { x: 0, y: 0, k: 1 };
          const [el] = resolve(target);
          if (el) {
            const unit = stageScale() * camera.k;
            const frame = cam.getBoundingClientRect();
            const box = el.getBoundingClientRect();
            const lx = (box.left + box.width / 2 - frame.left) / unit;
            const ly = (box.top + box.height / 2 - frame.top) / unit;
            next.k = scale;
            next.x = W * ax - lx * scale;
            next.y = H * ay - ly * scale;
          }
          addAnim(
            cam,
            [{ transform: `translate(${camera.x}px, ${camera.y}px) scale(${camera.k})` }, { transform: `translate(${next.x}px, ${next.y}px) scale(${next.k})` }],
            t0 + at,
            dur,
            { easing: EASE_IN_OUT },
          );
          Object.assign(camera, next);
        });
        sfx.push({ t: t0 + at, kind: "whoosh" });
        return s;
      },

      /**
       * A label that points at an element. side = right | left | top | bottom.
       * It is placed when it appears, so show it while the camera is still.
       */
      callout(target, text, { at = 0, dur = 3, side = "right", gap = 26, tone = "" } = {}) {
        addEvent(t0 + at, () => {
          const [el] = resolve(target);
          if (!el) return;
          const box = toStage(el.getBoundingClientRect());
          const note = document.createElement("div");
          note.className = `callout ${side} ${tone}`;
          note.innerHTML = `<i></i><span>${text}</span>`;
          const place = {
            right: [box.x + box.w + gap, box.y + box.h / 2],
            left: [box.x - gap, box.y + box.h / 2],
            top: [box.x + box.w / 2, box.y - gap],
            bottom: [box.x + box.w / 2, box.y + box.h + gap],
          }[side];
          note.style.left = `${place[0]}px`;
          note.style.top = `${place[1]}px`;
          overlay.append(note);
          addAnim(note, ENTER.pop, t0 + at, 0.5);
          addAnim(note, EXIT.fade, t0 + at + dur, 0.3, { easing: "ease-in", fill: "forwards" });
          addEvent(t0 + at + dur + 0.32, () => note.remove());
        });
        sfx.push({ t: t0 + at, kind: "pop" });
        return s;
      },
      /** A highlight frame drawn around an element for `dur` seconds. */
      ring(target, { at = 0, dur = 2.2, pad = 10, radius = 14 } = {}) {
        addEvent(t0 + at, () => {
          const [el] = resolve(target);
          if (!el) return;
          const box = toStage(el.getBoundingClientRect());
          const ring = document.createElement("i");
          ring.className = "focus-ring";
          Object.assign(ring.style, { left: `${box.x - pad}px`, top: `${box.y - pad}px`, width: `${box.w + pad * 2}px`, height: `${box.h + pad * 2}px`, borderRadius: `${radius}px` });
          overlay.append(ring);
          addAnim(ring, [{ opacity: 0, scale: "1.08" }, { opacity: 1, scale: "1" }], t0 + at, 0.45);
          addAnim(ring, EXIT.fade, t0 + at + dur, 0.3, { easing: "ease-in", fill: "forwards" });
          addEvent(t0 + at + dur + 0.32, () => ring.remove());
        });
        return s;
      },
    };
    return s;
  }

  /* ---------- Build every scene up front ---------- */
  scenes.forEach((scene, index) => {
    const root = document.createElement("section");
    root.className = `scene scene-${scene.def.id}`;
    root.style.visibility = "hidden";
    scenesEl.append(root);
    scene.root = root;
    const s = makeScene(scene, root);
    scene.def.build(s);
    root.append(s.overlay);
    if (scene.def.enter !== false && index > 0) addAnim(root, [{ opacity: 0 }, { opacity: 1 }], scene.start, 0.45, { easing: "ease-out" });
    if (scene.def.exit !== false && index < scenes.length - 1) addAnim(root, [{ opacity: 1, scale: "1" }, { opacity: 0, scale: "0.985" }], scene.end - 0.34, 0.34, { easing: "ease-in", fill: "forwards" });
    addEvent(scene.end - 0.34, () => s.cursorHide(scene.end - 0.34 - scene.start));
    const seg = document.createElement("i");
    seg.style.flexGrow = String(scene.dur);
    seg.innerHTML = "<u></u>";
    progressEl.append(seg);
    scene.seg = seg.firstChild;
  });

  /* ---------- Captions ---------- */
  const captions = [];
  for (const scene of scenes) {
    for (const line of scene.lines) {
      const chunks = captionChunks(line.text);
      const weight = (words) => words.reduce((sum, word) => sum + word.length + (/[.,:;!?]$/.test(word) ? 5 : 2), 0);
      const total = chunks.reduce((sum, words) => sum + weight(words), 0);
      let used = 0;
      for (const words of chunks) {
        const start = line.start + (line.duration * used) / total;
        used += weight(words);
        const end = line.start + (line.duration * used) / total;
        captions.push({ start, end, words, hold: words === chunks.at(-1) ? 0.3 : 0 });
      }
    }
  }
  let captionNow = null;
  function drawCaption(t) {
    const active = captions.find((item) => t >= item.start - 0.05 && t < item.end + item.hold) || null;
    if (active !== captionNow) {
      captionNow = active;
      captionEl.innerHTML = active ? active.words.map((word) => `<span>${word}</span>`).join(" ") : "";
      captionEl.classList.toggle("on", Boolean(active));
    }
    if (!active) return;
    const lengths = active.words.map((word) => word.length + (/[.,:;!?]$/.test(word) ? 5 : 2));
    const sum = lengths.reduce((a, b) => a + b, 0);
    const p = (t - active.start) / (active.end - active.start);
    let acc = 0;
    active.words.forEach((_, index) => {
      captionEl.children[index].classList.toggle("said", acc / sum <= p);
      acc += lengths[index];
    });
  }

  /* ---------- The clock ---------- */
  function step(t) {
    now = t;
    for (const scene of scenes) {
      const visible = t >= scene.start && t < scene.end + (scene === scenes.at(-1) ? 1 : 0);
      if (scene.visible !== visible) {
        scene.visible = visible;
        scene.root.style.visibility = visible ? "visible" : "hidden";
      }
      scene.seg.style.width = `${Math.min(1, Math.max(0, (t - scene.start) / scene.dur)) * 100}%`;
    }
    while (eventIndex < events.length && events[eventIndex].t <= t) {
      const event = events[eventIndex];
      eventIndex += 1;
      event.fn();
    }
    for (const tween of tweens) {
      if (tween.done || t < tween.t0) continue;
      const p = Math.min(1, (t - tween.t0) / Math.max(tween.dur, 1e-6));
      tween.fn(tween.ease(p));
      if (p >= 1) tween.done = true;
    }
    for (const item of anims) {
      if (item.settled) continue;
      item.anim.currentTime = (t - item.at) * 1000;
      if (t > item.end + 0.05) item.settled = true;
    }
    // CSS transitions and keyframe animations: put them on the same clock.
    const mine = new Set(anims.map((item) => item.anim));
    for (const anim of document.getAnimations()) {
      if (mine.has(anim)) continue;
      let base = foreign.get(anim);
      if (base === undefined) {
        base = t - (Number(anim.currentTime) || 0) / 1000;
        foreign.set(anim, base);
        anim.pause();
      }
      anim.currentTime = Math.max(0, (t - base) * 1000);
    }
    drawCaption(t);
  }

  /** Moves the film forward to `t`. Going backwards needs a fresh player. */
  function seek(t) {
    const target = Math.min(t, duration);
    if (target < now) throw new Error("The explainer timeline only runs forwards. Reload to go back.");
    // Walk in frame steps so events and transitions fire in order.
    let at = now < 0 ? 0 : now;
    if (now < 0) step(0);
    while (at + 1 / FPS < target - 1e-9) {
      at += 1 / FPS;
      step(at);
    }
    if (target > now) step(target);
  }

  /* ---------- Sound: narration, score and effects, mixed offline ---------- */
  async function renderAudio() {
    const rate = 48000;
    const ac = new OfflineAudioContext(2, Math.ceil(rate * duration), rate);
    const master = ac.createDynamicsCompressor();
    master.threshold.value = -9;
    master.ratio.value = 3;
    master.attack.value = 0.004;
    master.release.value = 0.2;
    master.connect(ac.destination);

    const voice = ac.createGain();
    voice.gain.value = 1.15;
    voice.connect(master);
    for (const scene of scenes) {
      for (const line of scene.lines) {
        if (!line.clip) continue;
        const source = ac.createBufferSource();
        source.buffer = line.clip.buffer;
        source.connect(voice);
        source.start(line.start);
      }
    }

    const { scoreInto } = await import("./score.js");
    const levels = scenes.map((scene) => ({ t: scene.start, level: scene.def.music ?? 1 }));
    const ducks = scenes.flatMap((scene) => scene.lines.filter((line) => line.clip).map((line) => [line.start, line.end]));
    scoreInto(ac, master, { duration, levels, ducks, ...(film.score || {}) });

    const fx = ac.createGain();
    fx.gain.value = 0.55;
    fx.connect(master);
    const shapes = {
      key: ["triangle", 1700, 900, 0.02, 0.018, 0.035],
      tick: ["triangle", 1500, 700, 0.03, 0.05, 0.06],
      soft: ["sine", 520, 640, 0.06, 0.04, 0.14],
      pop: ["sine", 420, 900, 0.09, 0.08, 0.18],
      whoosh: ["sine", 180, 520, 0.5, 0.035, 0.65],
      done: ["sine", 660, 990, 0.12, 0.09, 0.45],
    };
    for (const { t, kind } of sfx) {
      if (t < 0 || t > duration - 0.1) continue;
      const [type, from, to, glide, peak, length] = shapes[kind] || shapes.tick;
      const gain = ac.createGain();
      gain.connect(fx);
      const osc = ac.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(from, t);
      osc.frequency.exponentialRampToValueAtTime(to, t + glide);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(peak, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
      osc.connect(gain);
      osc.start(t);
      osc.stop(t + length + 0.02);
    }

    const rendered = await ac.startRendering();
    const frames = rendered.length;
    const wav = new DataView(new ArrayBuffer(44 + frames * 4));
    const put = (offset, text) => [...text].forEach((char, index) => wav.setUint8(offset + index, char.charCodeAt(0)));
    put(0, "RIFF");
    wav.setUint32(4, 36 + frames * 4, true);
    put(8, "WAVEfmt ");
    wav.setUint32(16, 16, true);
    wav.setUint16(20, 1, true);
    wav.setUint16(22, 2, true);
    wav.setUint32(24, rate, true);
    wav.setUint32(28, rate * 4, true);
    wav.setUint16(32, 4, true);
    wav.setUint16(34, 16, true);
    put(36, "data");
    wav.setUint32(40, frames * 4, true);
    const left = rendered.getChannelData(0);
    const right = rendered.getChannelData(1);
    for (let index = 0; index < frames; index += 1) {
      wav.setInt16(44 + index * 4, Math.max(-1, Math.min(1, left[index])) * 32767, true);
      wav.setInt16(46 + index * 4, Math.max(-1, Math.min(1, right[index])) * 32767, true);
    }
    return new Blob([wav.buffer], { type: "audio/wav" });
  }

  return {
    duration,
    seek,
    renderAudio,
    get now() {
      return now;
    },
    /** What the checker reads: scene and line timings, and whether voice exists. */
    report: () => ({
      id: film.id,
      duration,
      // Films with a fill scene aim for TOTAL; the others are as long as their narration.
      target: fill ? TOTAL : null,
      voiced: scenes.every((scene) => scene.lines.every((line) => line.clip)),
      scenes: scenes.map((scene) => ({
        id: scene.def.id,
        start: +scene.start.toFixed(2),
        dur: +scene.dur.toFixed(2),
        authored: scene.def.dur,
        lines: scene.lines.map((line) => ({ key: line.key, start: +line.start.toFixed(2), duration: +line.duration.toFixed(2), voiced: Boolean(line.clip), text: line.text })),
      })),
    }),
  };
}
