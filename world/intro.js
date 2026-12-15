// The intro film. A first-time visitor lands on a still starfield with a slowly hovering
// camera and the line "Welcome, sound on for intro". Their click starts the film: picture
// and sound together. At the handoff time the picture gives way to the live island
// (main.js does the camera work), while the voice carries on and a few tags and a contact
// line appear over the island. Opening a village ends the narration.
//
// Media and timings come from the video team's handoff in assets/intro/; cues.json is the
// source of truth for every time used here. The sound is the clock: the picture is kept in
// step with it and every cue fires from it.

const FILES = {
  cues: new URL("../assets/intro/cues.json", import.meta.url).href,
  idleAv1: new URL("../assets/intro/idle_loop_1080.av1.webm", import.meta.url).href,
  idle1080: new URL("../assets/intro/idle_loop_1080.mp4", import.meta.url).href,
  idle720: new URL("../assets/intro/idle_loop_720.mp4", import.meta.url).href,
  filmAv1: new URL("../assets/intro/intro_1080.av1.webm", import.meta.url).href,
  film1080: new URL("../assets/intro/intro_1080.mp4", import.meta.url).href,
  film720: new URL("../assets/intro/intro_720.mp4", import.meta.url).href,
  voice: new URL("../assets/intro/intro_voice.m4a", import.meta.url).href,
  bed: new URL("../assets/intro/intro_bed.m4a", import.meta.url).href,
  mix: new URL("../assets/intro/intro_mix.mp3", import.meta.url).href,
};
const AV1 = 'video/webm; codecs="av01.0.08M.08"';
const CC_KEY = "dd-intro-cc";
const PREROLL = 4;                 // seconds before the handoff at which the island starts drawing
export const LETTERBOX = "(max-aspect-ratio: 29/20)";   // the same query is in world.css

// Used until cues.json has loaded, and if it cannot be loaded at all.
const FALLBACK_CUES = {
  handoff: 93, video_duration: 94.5, audio_duration: 125.3,
  camera: {
    film_fov_vertical_deg_at_16x9: 32.27,
    handoff: { t: 93, three: { position: [53.984, 23.26, 78.268], target: [0, -8.539, 0] } },
    end_of_video: { t: 94.5, three: { position: [55.132, 23.215, 76.604], target: [0, -8.52, 0] } },
  },
  captions: [],
  after_handoff: { tags: [], contact_line: { appear: Infinity }, tags_and_contact_hide: Infinity },
};

const store = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* private mode: nothing to remember */ } },
};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix3 = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const noop = () => {};

// The film brings its own music today: the effects are mixed into the music stem. When the
// video team delivers a voice-and-effects track without music, list that one file in
// `tracks` below and set this to false: the site's looping music (world/sound.js) then
// simply keeps playing under the film, with nothing to start or stop.
export const FILM_HAS_OWN_MUSIC = true;

export function createIntro({ reducedMotion = false, onStart = noop, onPreroll = noop, onWindDown = noop, onSkip = noop, onEnd = noop } = {}) {
  const doc = document.documentElement;
  const $ = (sel) => document.querySelector(sel);
  const root = $(".film");
  const ui = $(".film-ui");
  const after = $(".after");
  if (!root || !ui || !after) return null;
  const idle = $(".film-idle");
  const picture = $(".film-main");
  const startBtn = $(".film-start");
  const enterBtn = $(".film-enter");
  const caption = $(".film-caption");
  const ccBtn = $(".film-cc");
  const skipBtn = $(".film-skip");
  const tagBox = $(".after-tags");
  const contact = $(".after-contact");
  const h264 = Boolean(picture.canPlayType?.("video/mp4"));
  if (!h264 && !picture.canPlayType?.(AV1)) return null;

  let cues = FALLBACK_CUES;
  fetch(FILES.cues).then((r) => (r.ok ? r.json() : null)).then((c) => { if (c?.handoff) cues = c; }).catch(noop);

  let phase = "off";        // off → idle → film → after → done
  let world = null;         // the 3D world, once main.js has it; places the tags
  let captionsOn = store.get(CC_KEY) !== "off";   // on unless the visitor switched them off
  let shownCaption = null;
  let raf = 0;

  // ---- which files this device gets ----
  // AV1 is the smallest; use it where the device says it will play smoothly (and, on small
  // screens, without draining the battery). Otherwise H.264: 720p on phones and slow lines.
  const small = matchMedia("(max-width: 820px), (max-height: 500px)").matches;
  const slow = Boolean(navigator.connection?.saveData) || /(^|-)[23]g$/.test(navigator.connection?.effectiveType ?? "");
  let av1 = !h264;
  const av1Known = (async () => {
    try {
      if (!h264 || !picture.canPlayType(AV1)) return;
      const info = await navigator.mediaCapabilities.decodingInfo({
        type: "file",
        video: { contentType: AV1, width: 1920, height: 1080, bitrate: 1_000_000, framerate: 24 },
      });
      av1 = info.supported && info.smooth && (!small || info.powerEfficient);
    } catch { /* stay on H.264 */ }
  })();
  const setSources = (video, list) => {
    if (video.childElementCount) return;
    video.preload = "auto";
    for (const [src, type] of list) video.append(Object.assign(document.createElement("source"), { src, type }));
    video.load();
  };
  const loadPicture = () => setSources(picture, [
    ...(av1 ? [[FILES.filmAv1, AV1]] : []),
    [small || slow ? FILES.film720 : FILES.film1080, "video/mp4"],
  ]);
  const loadIdle = () => setSources(idle, [
    ...(av1 ? [[FILES.idleAv1, AV1]] : []),
    [small || slow ? FILES.idle720 : FILES.idle1080, "video/mp4"],
  ]);

  // ---- sound: voice and music as two stems, so the voice can stop while the music fades ----
  // Where a page cannot change the volume (iPhones) nothing can fade, so one file does the job.
  const probe = new Audio();
  probe.volume = 0.5;
  const canFade = probe.volume === 0.5;
  const aac = probe.canPlayType('audio/mp4; codecs="mp4a.40.2"') !== "";
  const stems = aac && canFade;
  const tracks = (stems ? [FILES.voice, FILES.bed] : [FILES.mix]).map((src) => ({ el: new Audio(), src, live: false, fading: 0 }));
  let audioOk = true;
  const loadSound = () => {
    for (const track of tracks) {
      if (track.el.src) continue;
      track.el.preload = "auto";
      track.el.src = track.src;
      track.el.addEventListener("error", dropSound);
    }
  };
  function fade(track, ms) {
    track.live = false;
    clearInterval(track.fading);
    const a = track.el;
    if (!canFade || a.paused || ms <= 0) { a.pause(); return; }
    const from = a.volume;
    const began = performance.now();
    track.fading = setInterval(() => {
      const k = (performance.now() - began) / ms;
      if (k >= 1) { clearInterval(track.fading); a.pause(); a.volume = 1; } else a.volume = from * (1 - k) * (1 - k);
    }, 30);
  }
  function dropSound() {
    if (!audioOk) return;
    audioOk = false;   // the film still works silently, with captions
    for (const track of tracks) { track.live = false; track.el.pause(); }
    setCaptions(true, false);
  }

  // ---- captions ----
  function setCaptions(on, remember = true) {
    captionsOn = on;
    if (remember) store.set(CC_KEY, on ? "on" : "off");
    ccBtn.setAttribute("aria-pressed", String(on));
    if (!on) showCaption(null);
  }
  function showCaption(text) {
    if (text === shownCaption) return;
    shownCaption = text;
    caption.textContent = text ?? "";
    caption.hidden = !text;
  }
  function captionAt(t) {
    let text = null;
    for (const c of cues.captions) if (t >= c.start && t < c.end) text = c.text;   // where two overlap, the later one
    return text;
  }

  // ---- the clock ----
  const clock = { t: 0, at: 0 };
  let soundOn = false;
  let pictureOn = false;
  let fired = {};
  let startedAt = 0;
  let waiters = [];
  let syncTick = 0;
  let held = false;         // checks can stop the film on a frame

  // Sound and picture wait for each other while one of them is buffering, and both stop
  // while the tab is hidden.
  function applyRun() {
    if (phase !== "film" && phase !== "after") return;
    const primary = tracks[0].el;
    const hidden = document.hidden || held;
    const settled = clock.t > 1;   // at the very start everything is still loading; let it come
    const pictureWaits = phase === "film" && settled && !picture.ended && picture.readyState < 3;
    const soundWaits = audioOk && tracks[0].live && settled && !primary.ended && primary.readyState < 3;
    const wantSound = !hidden && !pictureWaits;
    if (wantSound !== soundOn) {
      soundOn = wantSound;
      for (const track of tracks) {
        if (!track.live || track.el.ended) continue;
        if (wantSound) track.el.play().catch(noop); else track.el.pause();
      }
    }
    const wantPicture = !hidden && !soundWaits;
    if (wantPicture !== pictureOn) {
      pictureOn = wantPicture;
      if (!picture.ended) { if (wantPicture) picture.play().catch(noop); else picture.pause(); }
    }
    root.classList.toggle("is-buffering", pictureWaits || soundWaits || (phase === "film" && clock.t < 0.05 && performance.now() - startedAt > 900));
  }

  function tick(now) {
    raf = 0;
    if (phase !== "film" && phase !== "after") return;
    raf = requestAnimationFrame(tick);
    applyRun();
    const primary = tracks[0].el;
    const dt = Math.min(0.25, (now - clock.at) / 1000);
    clock.at = now;
    if (audioOk && tracks[0].live) {
      let t = clock.t + (soundOn ? dt : 0);
      const a = primary.currentTime;
      if (Math.abs(a - t) > 0.12) t = a;   // the sound is the clock; between its updates, run on the frame time
      clock.t = t;
      // sound that never starts (blocked, or no connection to it): carry on without
      if (t < 0.05 && !document.hidden && now - startedAt > 6000) dropSound();
    } else if (!document.hidden && !held && !(phase === "film" && clock.t > 1 && !picture.ended && picture.readyState < 3)) {
      clock.t += dt;
    }
    const t = clock.t;

    // keep the picture in step: small errors by playing a touch faster or slower, big ones by jumping
    if (phase === "film" && pictureOn && !picture.ended && picture.readyState >= 3 && !picture.seeking && t < cues.video_duration - 0.3) {
      const drift = picture.currentTime - t;
      if (Math.abs(drift) > 1.2) { picture.currentTime = t; picture.playbackRate = 1; }
      else if (Math.abs(drift) > 0.08) picture.playbackRate = drift > 0 ? 0.92 : 1.08;
      else if (Math.abs(drift) < 0.03 && picture.playbackRate !== 1) picture.playbackRate = 1;
    }
    if (held && phase === "film" && !picture.seeking && Math.abs(picture.currentTime - t) > 0.05) picture.currentTime = Math.min(t, cues.video_duration - 0.05);
    if (stems && audioOk && ++syncTick % 30 === 0 && tracks[0].live && tracks[1].live) {
      const voice = tracks[0].el, bed = tracks[1].el;
      if (!bed.ended && !voice.ended && Math.abs(bed.currentTime - voice.currentTime) > 0.25) bed.currentTime = voice.currentTime;
    }

    if (captionsOn) showCaption(captionAt(t));
    if (phase === "film" && !fired.preroll && t >= cues.handoff - PREROLL) { fired.preroll = true; onPreroll(); }
    // the film's music is about to fade: time for the site's own to come back
    if (!fired.windDown && t >= (cues.after_handoff.music_fades_out_by ?? cues.audio_duration) - 5) { fired.windDown = true; onWindDown(); }
    if (phase === "after") {
      updateAfter(t);
      if (t >= cues.audio_duration - 0.05 || (audioOk && tracks[0].live && primary.ended)) return finish();
    }
    if (waiters.length) {
      const due = waiters.filter((w) => t >= w.t);
      waiters = waiters.filter((w) => t < w.t);
      for (const w of due) w.resolve(true);
    }
  }
  document.addEventListener("visibilitychange", () => { clock.at = performance.now(); applyRun(); });

  // ---- after the handoff: three tags on a ring above the island, and a contact line ----
  let tags = [];
  let ring = null;
  let ringOpacity = 0;
  const pt = {};
  function buildAfter() {
    const A = cues.after_handoff;
    tagBox.replaceChildren();
    tags = (A.tags ?? []).map((tag) => {
      const el = document.createElement("p");
      el.className = "after-tag";
      el.style.setProperty("--c", tag.color);
      el.append(Object.assign(document.createElement("i"), { className: "after-star" }), Object.assign(document.createElement("span"), { textContent: tag.text }));
      tagBox.append(el);
      return { ...tag, el };
    });
    contact.textContent = A.contact_line?.text ?? contact.textContent;
    contact.classList.remove("is-on");
    after.hidden = false;
    const orbit = A.tag_orbit?.three;
    if (world && orbit && tags.length) ring = world.addRing(orbit.centre, orbit.radius);
  }
  function updateAfter(t) {
    const A = cues.after_handoff;
    const hide = t >= A.tags_and_contact_hide;
    for (const tag of tags) tag.el.classList.toggle("is-on", t >= tag.appear && !hide);
    contact.classList.toggle("is-on", t >= (A.contact_line?.appear ?? Infinity) && !hide);
    const want = tags.length && t >= tags[0].appear - 0.6 && !hide ? 0.34 : 0;
    ringOpacity += (want - ringOpacity) * 0.06;
    ring?.setOpacity(ringOpacity);
  }
  // Called by main.js after every drawn frame of the island, so the tags sit still on their ring.
  function place() {
    if (phase !== "after" || !world || !tags.length) return;
    const A = cues.after_handoff;
    const orbit = A.tag_orbit;
    const c = orbit?.three?.centre ?? [0, 12.5, 0];
    const r = orbit?.three?.radius ?? 27;
    const turn = (orbit?.blender?.first_tag_start_angle_deg ?? -108) + (orbit?.blender?.degrees_per_second ?? 11) * (clock.t - tags[0].appear);
    tags.forEach((tag, i) => {
      const a = ((turn + (i * 360) / tags.length) * Math.PI) / 180;
      world.project(c[0] + Math.cos(a) * r, c[1], c[2] - Math.sin(a) * r, pt);   // Blender's y is three's −z
      // on a narrow window the ring is wider than the view: keep each label readable at the edge
      tag.half ??= tag.el.lastElementChild.offsetWidth / 2 + 8;
      const x = window.innerWidth > tag.half * 2 ? clamp(pt.x, tag.half, window.innerWidth - tag.half) : pt.x;
      tag.el.style.transform = `translate(${x.toFixed(1)}px, ${pt.y.toFixed(1)}px)`;
      tag.el.style.visibility = pt.visible ? "visible" : "hidden";
    });
  }
  function clearAfter() {
    for (const tag of tags) tag.el.classList.remove("is-on");
    contact.classList.remove("is-on");
    const old = ring;
    ring = null;
    ringOpacity = 0;
    old?.remove();
    setTimeout(() => { if (phase !== "after") { after.hidden = true; tagBox.replaceChildren(); tags = []; } }, 700);
  }

  // ---- states ----
  function setPhase(next) {
    phase = next;
    ui.dataset.phase = next;
    doc.classList.toggle("intro-sound", next === "film" || next === "after");
  }
  function hidePicture(delay) {
    root.dataset.state = "out";
    setTimeout(() => {
      if (phase === "idle" || phase === "film") return;   // replayed in the meantime
      root.hidden = true;
      // let go of the videos: they are large, and a replay fetches them from the browser's cache
      idle.classList.remove("is-playing");
      for (const video of [idle, picture]) {
        video.pause();
        video.replaceChildren();
        video.load();
      }
    }, delay);
  }
  function settle(result) {
    const due = waiters;
    waiters = [];
    for (const w of due) w.resolve(result);
  }

  /** The idle state: the starfield, the hovering camera and the invitation to click. */
  async function showGate() {
    setPhase("idle");
    root.dataset.state = "idle";
    root.hidden = false;
    ui.hidden = false;
    doc.classList.add("intro-gate");
    await av1Known;
    if (phase !== "idle") return;
    if (!reducedMotion) {   // reduced motion: the still frame stands in for the loop
      loadIdle();
      idle.play().catch(noop);
    }
    // start fetching the film and its sound now, so the click does not have to wait
    loadPicture();
    loadSound();
  }

  /** Start the film. Must be called from a click or key press, or the browser will refuse the sound. */
  function play() {
    if (phase === "film") return;
    if (phase === "after") finish();
    loadPicture();
    loadSound();
    audioOk = true;
    fired = {};
    clock.t = 0;
    clock.at = startedAt = performance.now();
    showCaption(null);
    for (const track of tracks) {
      clearInterval(track.fading);
      track.live = true;
      track.el.volume = 1;
      if (track.el.currentTime > 0) track.el.currentTime = 0;
    }
    if (picture.currentTime > 0) picture.currentTime = 0;
    picture.playbackRate = 1;
    setPhase("film");
    root.dataset.state = "film";
    root.hidden = false;
    ui.hidden = false;
    doc.classList.add("intro-gate");
    skipBtn.textContent = "Skip intro";
    setCaptions(captionsOn, false);
    soundOn = pictureOn = true;
    Promise.all(tracks.map((track) => track.el.play())).catch(dropSound);
    picture.play().catch(noop);   // muted, so always allowed; a broken file reports through "error"
    if (!raf) raf = requestAnimationFrame(tick);
    setTimeout(() => { if (phase !== "idle") idle.pause(); }, 800);   // once the film has faded in over it
    skipBtn.focus({ preventScroll: true });
    onStart();
  }

  /** Fade the picture out over the live island; the sound and the cues carry on. */
  function reveal(ms = 1300) {
    if (phase !== "film") return Promise.resolve(false);
    setPhase("after");
    skipBtn.textContent = "Stop intro";
    buildAfter();
    root.style.setProperty("--fade", `${ms}ms`);
    hidePicture(ms + 60);
    return new Promise((resolve) => setTimeout(() => resolve(true), ms));
  }

  function finish() {
    if (phase !== "film" && phase !== "after") return;
    const wasFilm = phase === "film";
    setPhase("done");
    for (const track of tracks) { track.live = false; track.el.pause(); }
    showCaption(null);
    clearAfter();
    ui.hidden = true;
    if (wasFilm) hidePicture(700);
    settle(false);
    onEnd();
  }

  /** The visitor went to read something: the voice stops, the music bows out. */
  function stopNarration({ quick = false } = {}) {
    if (phase !== "after") return;
    setPhase("done");
    if (stems) { fade(tracks[0], 300); fade(tracks[1], quick ? 900 : 2600); } else fade(tracks[0], 700);
    showCaption(null);
    clearAfter();
    ui.hidden = true;
    settle(false);
    onEnd();
  }

  function skip() {
    if (phase === "after") return stopNarration({ quick: true });
    if (phase !== "idle" && phase !== "film") return;
    setPhase("done");
    for (const track of tracks) fade(track, 300);
    picture.pause();
    showCaption(null);
    ui.hidden = true;
    hidePicture(700);
    settle(false);
    onSkip();
  }

  startBtn.addEventListener("click", play);
  enterBtn.addEventListener("click", skip);
  skipBtn.addEventListener("click", skip);
  ccBtn.addEventListener("click", () => setCaptions(!captionsOn));
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && (phase === "idle" || phase === "film")) { e.stopImmediatePropagation(); skip(); }
  }, true);
  // a film that cannot be played at all: go to the island
  picture.addEventListener("error", () => {
    if (picture.networkState === HTMLMediaElement.NETWORK_NO_SOURCE && (phase === "idle" || phase === "film")) skip();
  }, true);
  idle.addEventListener("playing", () => idle.classList.add("is-playing"));

  return {
    showGate, play, reveal, finish, skip, stopNarration, place,
    attachWorld(w) { world = w; },
    /** Jump to a time in the film and, with hold, stay there (for checks and debugging). */
    seek(t, hold = false) {
      held = hold;
      for (const track of tracks) if (track.live) track.el.currentTime = t;
      clock.t = t;
      applyRun();
    },
    get silent() { return !audioOk; },
    get phase() { return phase; },
    get time() { return clock.t; },
    get handoffAt() { return cues.handoff; },
    /** Resolves true when the film reaches time t, false if it is skipped or ends first. */
    until(t) {
      if (phase !== "film" && phase !== "after") return Promise.resolve(false);
      if (clock.t >= t) return Promise.resolve(true);
      return new Promise((resolve) => waiters.push({ t, resolve }));
    },
    /** Where the film's camera is around the handoff, in the 3D world's coordinates. */
    cameraAt(t) {
      const a = cues.camera.handoff, b = cues.camera.end_of_video;
      const k = clamp((t - a.t) / (b.t - a.t), 0, 1);
      return { position: mix3(a.three.position, b.three.position, k), target: mix3(a.three.target, b.three.target, k) };
    },
    /** The vertical field of view that makes the live camera match the film as it is shown in a w×h window. */
    fovFor(w, h) {
      const filmAspect = 16 / 9, aspect = w / h;
      const v = (cues.camera.film_fov_vertical_deg_at_16x9 * Math.PI) / 180;
      // filling a narrower window, the film keeps its height; letterboxed or in a wider window, its width
      if (aspect < filmAspect && !matchMedia(LETTERBOX).matches) return cues.camera.film_fov_vertical_deg_at_16x9;
      return (2 * Math.atan((Math.tan(v / 2) * filmAspect) / aspect) * 180) / Math.PI;
    },
  };
}
