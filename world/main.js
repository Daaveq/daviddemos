// Page logic: boots the 3D world, glues each HTML "screen" onto its 3D device,
// and handles navigation between the island and the four villages.

import { VILLAGE_IDS, VILLAGE_COLORS, webglAvailable } from "./villages.js";
import { createIntro, FILM_HAS_OWN_MUSIC } from "./intro.js";
import { createAmbient } from "./sound.js";

const doc = document.documentElement;
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const params = new URLSearchParams(location.search);
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

const TITLES = { about: "About", demos: "Demos", articles: "Articles", tools: "Tools" };
const DEVICE = { about: "tv", demos: "arcade", articles: "computer", tools: "calculator" };

const loader = $(".loader");
const loaderBar = $(".loader-bar span");
const loaderNote = $(".loader-note");
const deck = $(".deck");
const labelsEl = $(".labels");
const sections = Object.fromEntries(VILLAGE_IDS.map((id) => [id, document.getElementById(id)]));

// ---- a demo's explainer film on the Demos screen ----
// Each demo card links to its live site; with scripting, a click plays the demo's short
// film on the screen instead, with a "Go visit" button under it. The films are build
// results of videos/ (see videos/README.md) and are published next to the page.
function setupPlayer() {
  const section = sections.demos;
  const box = $(".arc-player", section);
  const video = box && $("video", box);
  const cards = Object.fromEntries($$("a.arc-card[data-film]", section).map((a) => [a.dataset.film, a]));
  if (!video || !video.canPlayType?.("video/mp4")) return { current: null, has: () => false, open() {}, close() {} };
  doc.classList.add("can-play");
  const scroller = $(".screen-scroll", section);
  const player = { current: null, has: (id) => Boolean(cards[id]), open, close };
  let listScroll = 0;

  function open(id, { autoplay = true } = {}) {
    const card = cards[id];
    if (!card || player.current === id) return;
    if (!player.current) listScroll = scroller.scrollTop;
    player.current = id;
    const name = $("strong", card).textContent, product = $(".arc-product", card).textContent;
    const title = $("[data-film-title]", box);
    title.replaceChildren(Object.assign(document.createElement("small"), { textContent: product }), name);
    $("[data-film-num]", box).textContent = `${$(".arc-num", card).textContent} / 0${Object.keys(cards).length}`;
    $("[data-film-note]", box).textContent = $(".arc-note", card)?.textContent ?? "";
    const visit = $("[data-film-visit]", box);
    visit.href = card.href;
    visit.setAttribute("aria-label", `Go visit ${name}`);
    video.poster = `videos/out/${id}.jpg`;
    video.src = `videos/out/${id}.mp4`;
    video.setAttribute("aria-label", `${name}: a short walkthrough film with narration`);
    box.hidden = false;
    section.classList.add("is-watching");
    scroller.scrollTop = 0;
    title.focus({ preventScroll: true });
    if (autoplay) video.play().catch(() => {});   // if the browser refuses, the controls are right there
  }

  function close({ focus = true } = {}) {
    const id = player.current;
    if (!id) return;
    player.current = null;
    video.pause();
    video.removeAttribute("src");   // stop downloading a film nobody is watching
    video.removeAttribute("poster");
    video.load();
    box.hidden = true;
    section.classList.remove("is-watching");
    scroller.scrollTop = listScroll;
    if (focus) {
      const card = cards[id];
      card.focus({ preventScroll: true });
      // going back to "#demos" makes the browser focus the section itself a moment later
      setTimeout(() => { if (!player.current && document.activeElement === section) card.focus({ preventScroll: true }); }, 0);
    }
  }

  return player;
}
const player = setupPlayer();
const filmClick = (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return null;   // let "open in a new tab" through
  const card = e.target.closest("a.arc-card[data-film]");
  return card && player.has(card.dataset.film) ? card.dataset.film : null;
};

// ---- the article list on the Articles screen ----
// The list in the page is written by scripts/fetch-articles.mjs. The live site keeps a
// fresher articles.json next to the page, so a new article shows up without a release.
async function refreshArticles() {
  const list = $(".term-files", sections.articles);
  if (!list) return;
  let data;
  try {
    const response = await fetch("articles.json", { cache: "no-cache" });
    if (!response.ok) return;
    data = await response.json();
  } catch { return; }   // offline or missing: the list in the page stands
  const articles = (data?.articles ?? []).filter((a) => typeof a?.title === "string" && typeof a?.url === "string" && a.url.startsWith("https://certifiedrubbish.substack.com/p/"));
  if (!articles.length) return;
  const el = (tag, className, text) => Object.assign(document.createElement(tag), { className, textContent: text ?? "" });
  list.replaceChildren(...articles.map((a) => {
    const link = el("a", "term-file");
    link.href = a.url;
    const name = el("span", "term-name");
    name.append(el("b", "", a.title));
    if (a.subtitle) name.append(el("span", "term-sub", a.subtitle));
    link.append(el("span", "term-date", String(a.date ?? "")), name);
    const item = document.createElement("li");
    item.append(link);
    return item;
  }));
  const count = $(".term-count", sections.articles);
  if (count) count.textContent = `${articles.length} file(s)`;
}
refreshArticles();

function staticMode(reason) {
  // No WebGL (or it failed): the page stays a readable document with the Blender still behind it.
  doc.classList.add("is-static");
  doc.classList.remove("has-world");
  loader.remove();
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-go]");
    if (b) document.getElementById(b.dataset.go)?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth" });
    const film = filmClick(e);
    if (film) { e.preventDefault(); player.open(film); sections.demos.scrollIntoView({ block: "nearest" }); }
    if (e.target.closest("[data-film-close]")) player.close();
  });
  window.addEventListener("keydown", (e) => { if (e.key === "Escape") player.close(); });
  if (reason) console.info("David Demos: showing the static page —", reason);
}

// CSS matrix3d that maps a w×h box at the page origin onto four screen points.
function quadMatrix(w, h, p) {
  const [p0, p1, p2, p3] = p; // tl, tr, br, bl
  const dx1 = p1.x - p2.x, dx2 = p3.x - p2.x, dx3 = p0.x - p1.x + p2.x - p3.x;
  const dy1 = p1.y - p2.y, dy2 = p3.y - p2.y, dy3 = p0.y - p1.y + p2.y - p3.y;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / den;
  const hh = (dx1 * dy3 - dx3 * dy1) / den;
  const a = p1.x - p0.x + g * p1.x, b = p3.x - p0.x + hh * p3.x, c = p0.x;
  const d = p1.y - p0.y + g * p1.y, e = p3.y - p0.y + hh * p3.y, f = p0.y;
  return `matrix3d(${a / w},${d / w},0,${g / w},${b / h},${e / h},0,${hh / h},0,0,1,0,${c},${f},0,1)`;
}

// Loads the 3D world and wires the page to it. Returns the running app, or nothing when
// the page fell back to the static document. Nothing is drawn until app.open().
async function boot() {
  if (params.has("static") || !webglAvailable()) return staticMode("WebGL 2 is not available");

  doc.classList.add("has-world");
  let world;
  try {
    // three.js and the world are fetched here, not with the page: the intro's still
    // frame stays light, and the island loads while the film plays
    const { createWorld } = await import("./scene.js");
    world = await createWorld({
      canvas: $("#world"),
      reducedMotion,
      quality: ["high", "low"].includes(params.get("q")) ? params.get("q") : "auto",
      onProgress: (p) => { loaderBar.style.transform = `scaleX(${Math.max(0.04, p)})`; },
    });
  } catch (err) {
    console.error(err);
    return staticMode("the 3D world could not be loaded");
  }
  window.__world = world; // handy for debugging and automated checks

  // ---- layout of the HTML screen for each village ----
  const layoutCache = {};
  function layoutFor(id) {
    const W = window.innerWidth, H = window.innerHeight;
    const key = `${id}:${W}x${H}`;
    if (layoutCache.key === key) return layoutCache.value;
    const a = world.villages[id].screen.aspect;
    const top = 70, bottom = 118, side = Math.max(28, W * 0.05);
    const availW = W - side * 2, availH = H - top - bottom;
    // a little short of filling the space, so the device around the screen stays in view
    const w = Math.min(availW, availH * a) * 0.88, h = w / a;
    let value;
    if (w < 580 || h < 390) {
      const hh = Math.max(H * 1.1, (W * 1.1) / a); // fill the whole view with the glass
      value = { cx: W / 2, cy: H / 2, w: hh * a, h: hh, immersive: true };
    } else {
      value = { cx: W / 2, cy: top + availH / 2, w, h, immersive: false };
    }
    layoutCache.key = key;
    layoutCache.value = value;
    return value;
  }
  world.setLayout(layoutFor);
  // The island is framed between the title block and the village buttons, with room
  // for the signs that float above the villages, whatever the window size.
  const SIGN_ROOM = 66;   // a sign's height plus its gap above the marker
  const frameIsland = () => {
    const intro = $(".intro");
    const dock = $(".dock");
    world.fitIsland(intro.offsetTop + intro.offsetHeight + 14 + SIGN_ROOM, dock.offsetTop - 12, window.innerHeight - 6);
  };
  frameIsland();
  document.fonts?.ready.then(frameIsland);

  // ---- floating labels over the villages ----
  const labels = {};
  for (const id of VILLAGE_IDS) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "label";
    b.tabIndex = -1;
    b.dataset.go = id;
    b.style.setProperty("--c", VILLAGE_COLORS[id]);
    b.innerHTML = `<b>${TITLES[id]}</b>`;
    b.addEventListener("pointerenter", () => world.setHover(id));
    b.addEventListener("pointerleave", () => world.setHover(null));
    labelsEl.append(b);
    labels[id] = b;
  }

  // ---- navigation state ----
  let current = null;   // village we are at or heading to
  let shown = null;     // village whose HTML screen is switched on
  let leaving = null;   // village whose screen is still switching off
  let token = 0;

  function sizeScreen(id) {
    const el = sections[id];
    const L = layoutFor(id);
    el.classList.toggle("is-immersive", L.immersive);
    if (L.immersive) {
      el.style.width = el.style.height = el.style.transform = "";
    } else {
      el.style.width = `${Math.round(L.w)}px`;
      el.style.height = `${Math.round(L.h)}px`;
    }
  }

  // pin a screen's HTML onto the four corners of its 3D glass
  function glue(id) {
    if (!id) return;
    const el = sections[id];
    if (el.classList.contains("is-immersive")) return;
    const L = layoutFor(id);
    el.style.transform = quadMatrix(Math.round(L.w), Math.round(L.h), world.screenCorners(id));
  }

  function switchOn(id) {
    if (shown === id) return;
    switchOff();
    shown = id;
    if (leaving === id) leaving = null;
    world.setDimmed(id);
    sizeScreen(id);
    glue(id);   // before it becomes visible, so it never flashes where it stood last time
    const el = sections[id];
    el.classList.remove("is-off");
    el.classList.add("is-on");
    $(".screen-scroll", el).scrollTop = 0;
  }

  function switchOff() {
    if (!shown) return;
    const el = sections[shown];
    el.classList.remove("is-on");
    el.classList.add("is-off");
    // while it switches off it must stay on its machine, even as the camera leaves
    const id = shown;
    leaving = id;
    setTimeout(() => {
      el.classList.remove("is-off");
      if (leaving === id) leaving = null;
    }, 260);
    shown = null;
    world.setDimmed(null);
  }

  function setChrome(id) {
    doc.dataset.view = id ? "screen" : "world";
    if (id) doc.dataset.device = DEVICE[id]; else delete doc.dataset.device;
    deck.hidden = !id;
    for (const b of $$("[data-go]", deck)) {
      const on = b.dataset.go === id;
      b.classList.toggle("is-current", on);
      if (on) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current");
    }
    for (const b of $$(".dock [data-go]")) b.tabIndex = id ? -1 : 0;
    document.title = id ? `${TITLES[id]} — David Demos` : "David Demos — AI doesn’t have to be so scary";
  }

  async function go(id, { push = true, instant = false, focus = true } = {}) {
    if (id && !VILLAGE_IDS.includes(id)) id = null;
    if (id === current && world.state.mode !== "flying") return;
    const mine = ++token;
    current = id;
    if (id) introFilm?.stopNarration();   // the intro's voice makes way for the page
    if (id !== "demos") player.close({ focus: false });
    world.setHover(null);
    if (push) {
      const url = id ? `#${id}` : location.pathname + location.search;
      if (history.state?.village !== id) history.pushState({ village: id }, "", url);
    }
    switchOff();
    setChrome(id);
    doc.classList.add("is-flying");
    const arrived = await world.goTo(id, { instant });
    if (!arrived || mine !== token) return;
    doc.classList.remove("is-flying");
    if (id) {
      switchOn(id);
      if (focus) {
        const el = sections[id];
        el.focus({ preventScroll: true });
        // the screen may still be switching on; make sure focus really lands
        setTimeout(() => { if (mine === token && document.activeElement !== el) el.focus({ preventScroll: true }); }, 80);
      }
    } else if (focus && document.activeElement && document.activeElement !== document.body) {
      document.activeElement.blur?.();
    }
  }

  const step = (dir) => {
    const i = VILLAGE_IDS.indexOf(current);
    go(VILLAGE_IDS[(i + dir + VILLAGE_IDS.length) % VILLAGE_IDS.length]);
  };

  // ---- films: "#demos/<film>" is a film playing on the Demos screen ----
  const route = () => {
    const [village, film] = location.hash.slice(1).split("/");
    if (!VILLAGE_IDS.includes(village)) return { village: null, film: null };
    return { village, film: village === "demos" && player.has(film) ? film : null };
  };
  function watch(film) {
    player.open(film);
    if (history.state?.film) history.replaceState({ village: "demos", film }, "", `#demos/${film}`);
    else history.pushState({ village: "demos", film, back: true }, "", `#demos/${film}`);
  }
  function unwatch() {
    if (!player.current) return;
    if (history.state?.film && history.state.back) history.back();   // the list is one step back
    else { player.close(); history.replaceState({ village: "demos" }, "", "#demos"); }
  }

  // ---- wiring ----
  document.addEventListener("click", (e) => {
    const film = filmClick(e);
    if (film) { e.preventDefault(); watch(film); return; }
    if (e.target.closest("[data-film-close]")) { unwatch(); return; }
    const goBtn = e.target.closest("[data-go]");
    if (goBtn) { e.preventDefault(); go(goBtn.dataset.go); return; }
    const stepBtn = e.target.closest("[data-step]");
    if (stepBtn) { step(Number(stepBtn.dataset.step)); return; }
    if (e.target.closest("[data-exit]")) { go(null); return; }
    const brand = e.target.closest(".brand");
    if (brand && current) { e.preventDefault(); go(null); }
  });
  const filming = () => doc.classList.contains("intro-gate") || doc.classList.contains("intro-film");
  world.onPick((id) => go(id));
  world.onHover((id) => {
    for (const k of VILLAGE_IDS) labels[k].classList.toggle("is-hover", k === id);
  });
  window.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (filming()) return;   // the intro film covers the island
    if (player.current) {   // while a film is up, Esc returns to the list and the other keys belong to the film
      if (e.key === "Escape") unwatch();
      return;
    }
    if (e.key === "Escape" && current) { go(null); return; }
    if (current && e.key === "ArrowRight") { step(1); return; }
    if (current && e.key === "ArrowLeft") { step(-1); return; }
    const n = Number(e.key);
    if (n >= 1 && n <= VILLAGE_IDS.length) go(VILLAGE_IDS[n - 1]);
  });
  window.addEventListener("popstate", () => {
    const { village, film } = route();
    go(village, { push: false });
    if (film) player.open(film, { autoplay: false }); else player.close();
  });
  window.addEventListener("resize", () => {
    frameIsland();
    if (shown) sizeScreen(shown);
  });

  // the pane of glass in front of a screen slides a few pixels against the pointer
  const glass = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener("pointermove", (e) => {
    glass.tx = (e.clientX / window.innerWidth - 0.5) * -14;
    glass.ty = (e.clientY / window.innerHeight - 0.5) * -10;
  }, { passive: true });

  // ---- every frame: stick labels and the active screen to the 3D scene ----
  const pt = {};
  const labelDepth = {};
  let labelOrder = "";
  const app = { world, go, opened: false, pin: null, open };
  let frameWaits = [];
  app.frames = (n) => new Promise((resolve) => frameWaits.push({ n, resolve }));
  world.onFrame(() => {
    app.pin?.();      // the intro film holds the camera during its handoff
    introFilm?.place();    // and places its tags over the island afterwards
    if (frameWaits.length) {
      for (const w of frameWaits) if (--w.n <= 0) w.resolve();
      frameWaits = frameWaits.filter((w) => w.n > 0);
    }
    const st = world.state;
    const showLabels = st.mode === "world" || (st.mode === "flying" && !st.target && st.progress > 0.55);
    labelsEl.classList.toggle("is-visible", showLabels && !doc.classList.contains("is-loading") && !filming());
    if (showLabels) {
      for (const id of VILLAGE_IDS) {
        world.labelPoint(id, pt);
        labels[id].style.transform = `translate(-50%, -100%) translate(${pt.x.toFixed(1)}px, ${(pt.y - 26).toFixed(1)}px)`;
        labels[id].style.visibility = pt.visible ? "visible" : "hidden";
        labelDepth[id] = pt.depth;
      }
      // stack the buttons by distance: the village nearest to you gets its button on top
      const order = [...VILLAGE_IDS].sort((a, b) => labelDepth[b] - labelDepth[a]).join();
      if (order !== labelOrder) {
        labelOrder = order;
        order.split(",").forEach((id, i) => { labels[id].style.zIndex = String(i + 1); });
      }
    }
    // the screen switches on during the last part of the approach
    if (st.mode === "flying" && st.target && st.progress > 0.8 && shown !== st.target) switchOn(st.target);
    if (shown) {
      const el = sections[shown];
      if (!reducedMotion && (Math.abs(glass.tx - glass.x) > 0.05 || Math.abs(glass.ty - glass.y) > 0.05)) {
        glass.x += (glass.tx - glass.x) * 0.12;
        glass.y += (glass.ty - glass.y) * 0.12;
        el.style.setProperty("--gx", `${glass.x.toFixed(2)}px`);
        el.style.setProperty("--gy", `${glass.y.toFixed(2)}px`);
      }
    }
    // glue the open screen, and one that is still switching off, to their 3D glass
    glue(shown);
    if (leaving !== shown) glue(leaving);
  });

  // ---- go ----
  // fromFilm: the intro film is about to hand over, so the camera is the film's and the
  // page opens on the island whatever the address says.
  async function open({ fromFilm = false } = {}) {
    if (app.opened) return;
    app.opened = true;
    doc.classList.add("is-loading");
    setChrome(null);
    world.start();
    await document.fonts?.ready;
    loaderNote.textContent = "Ready.";
    doc.classList.remove("is-loading");
    doc.classList.add("is-ready");
    setTimeout(() => loader.remove(), 900);
    if (introFilm) $(".replay").hidden = false;
    if (ambient) $(".sound-toggle").hidden = false;

    if (fromFilm) {
      history.replaceState({ village: null, film: null }, "", location.pathname + location.search);
      return;
    }
    const first = route();
    history.replaceState({ village: first.village, film: first.film }, "");
    if (first.village) {
      world.snapshotPose();
      go(first.village, { push: false, focus: false });
      if (first.film) player.open(first.film, { autoplay: false });
    } else if (reducedMotion) {
      world.snapshotPose();
    } else {
      world.openingShot();
    }
  }

  return app;
}

// ---- the intro film in front of the island (world/intro.js) ----
let app = null;
let booting = null;
const startApp = () => (booting ??= boot().then((a) => (app = a ?? null)));
const endGate = () => doc.classList.remove("intro-gate", "intro-film");

// From a few seconds before the film's handoff: draw the island behind the film with the
// camera exactly where the film camera is, dissolve the film into it, then ease to the
// normal view and give the visitor the controls.
async function handover() {
  const a = await startApp();           // if it is still loading, the film holds its last frame
  if (introFilm.phase !== "film") return;    // skipped in the meantime
  if (!a) { endGate(); introFilm.finish(); return; }   // no 3D here: the film ends on the plain page
  introFilm.attachWorld(a.world);
  a.pin = () => {
    const cam = introFilm.cameraAt(introFilm.time);
    a.world.filmCamera(cam.position, cam.target, introFilm.fovFor(window.innerWidth, window.innerHeight));
  };
  a.pin();
  if (a.opened) a.world.setPaused(false); else await a.open({ fromFilm: true });
  await Promise.all([introFilm.until(introFilm.handoffAt), a.frames(24)]);   // on time, and not before the island has really been drawn
  if (introFilm.phase !== "film") return;
  doc.classList.replace("intro-gate", "intro-film");
  // reduced motion: no camera move afterwards, so the film dissolves straight into the normal view
  if (reducedMotion) { a.pin = null; a.world.leaveFilm(); }
  await introFilm.reveal(1300);
  a.pin = null;
  doc.classList.remove("intro-film", "is-flying");
  if (a.world.state.mode === "film") a.world.leaveFilm();
}

// ---- music: one loop under the whole site (world/sound.js) ----
// Two pieces: a short calm one for the welcome screen (cut from the film's opening) and
// the video team's 80 s ambient track for the site itself. Each file has a quarter of a
// second of its own end before it and of its own start after it (see world/sound.js).
const gated = doc.classList.contains("intro-gate") && !params.has("static") && webglAvailable();
const ambient = !params.has("static") && webglAvailable()
  ? createAmbient({
    welcome: { url: new URL("../assets/intro/welcome_loop.m4a", import.meta.url).href, loopStart: 0.25, loopLength: 16.5, level: 0.9 },
    site: { url: new URL("../assets/intro/music_loop.m4a", import.meta.url).href, loopStart: 0.25, loopLength: 80, level: 0.6 },
  }, gated ? "welcome" : "site")
  : null;
if (ambient) {
  const toggle = $(".sound-toggle");
  const show = (on) => { toggle.setAttribute("aria-pressed", String(on)); toggle.setAttribute("aria-label", on ? "Sound is on. Turn the music off" : "Sound is off. Turn the music on"); };
  show(ambient.on);
  ambient.onChange(show);
  toggle.addEventListener("click", () => ambient.setOn(!ambient.on));
  // a demo's film has its own narration: the music steps aside while one plays
  const playing = new Set();
  const others = (e) => e.target instanceof HTMLVideoElement && !e.target.closest(".film");
  document.addEventListener("play", (e) => { if (others(e) && !e.target.muted) { playing.add(e.target); ambient.duck("video", 0, 0.6); } }, true);
  for (const type of ["pause", "ended", "emptied"]) {
    document.addEventListener(type, (e) => { if (others(e) && playing.delete(e.target) && !playing.size) ambient.duck("video", 1, 1.5); }, true);
  }
}
window.__ambient = ambient;   // for checks, like window.__world
// While the film plays its own music, the loop makes way. When that music ends, or the
// visitor goes straight in, the site's own piece takes over from the welcome one.
const musicBack = (seconds) => { ambient?.use("site", seconds); ambient?.duck("film", 1, seconds); };

const introFilm = createIntro({
  reducedMotion,
  onWindDown: () => musicBack(4),
  onEnd: () => musicBack(3),
  onStart() {
    ambient?.unlock();
    if (FILM_HAS_OWN_MUSIC) ambient?.duck("film", 0, 1.6);
    if (app) { app.pin = null; app.world.setPaused(true); }   // a replay: the island rests under the film
    else setTimeout(startApp, 1500);                          // first the film's own start, then the island
  },
  onPreroll: handover,
  onSkip() {
    musicBack(1.5);
    endGate();
    if (!booting) { startApp().then((a) => a?.open()); return; }
    booting.then((a) => {
      if (!a) return;
      a.pin = null;
      if (!a.opened) { a.open(); return; }
      a.world.setPaused(false);
      if (a.world.state.mode === "film") a.world.leaveFilm(1.8);
    });
  },
});
window.__intro = introFilm;   // handy for debugging and automated checks, like window.__world
document.addEventListener("click", (e) => { if (e.target.closest("[data-intro]")) introFilm?.play(); });

if (introFilm && gated) {
  introFilm.showGate();
} else {
  endGate();
  ambient?.use("site", 0);
  startApp().then((a) => a?.open());
}
