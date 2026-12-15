// The site's background music: calm loops that play without a seam for as long as the page
// is open. There is one piece for the welcome screen and one for the site itself; the page
// crossfades between them. Browsers only let a page make sound after the visitor's first
// click, tap or key press, so the music starts at the page load where the browser allows
// it and at that first gesture everywhere else. The visitor can switch it off; the choice
// is remembered.
//
// Each file holds its loop with a little of its own end before it and a little of its own
// start after it (`loopStart` seconds each side), so the loop points sit inside the sound
// and the join is exact whatever a decoder adds at the edges.

const KEY = "dd-sound";
const store = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* nothing to remember */ } },
};

/** pieces: { name: { url, loopStart, loopLength, level } }, first: the name to start on. */
export function createAmbient(pieces, first) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  let on = store.get(KEY) !== "off";
  let ctx = null;
  let master = null;
  let current = first;
  const loaded = {};       // name → { gain } once its sound is running
  const loading = {};
  const ducks = {};        // reasons to be quieter: name → 0…1
  const listeners = [];

  const ramp = (param, value, seconds) => {
    const now = ctx.currentTime;
    param.cancelScheduledValues(now);
    param.setValueAtTime(param.value, now);
    param.linearRampToValueAtTime(value, now + Math.max(0.05, seconds));
  };
  const masterTarget = () => (on ? Object.values(ducks).reduce((v, k) => v * k, 1) : 0);
  const rampMaster = (seconds) => { if (master) ramp(master.gain, masterTarget(), seconds); };
  function context() {
    if (!ctx) {
      ctx = new Ctx();
      master = ctx.createGain();
      master.gain.value = masterTarget();
      master.connect(ctx.destination);
    }
    return ctx;
  }
  function load(name) {
    return (loading[name] ??= (async () => {
      const piece = pieces[name];
      context();
      const data = await (await fetch(piece.url)).arrayBuffer();
      const buffer = await new Promise((resolve, reject) => ctx.decodeAudioData(data, resolve, reject));
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = piece.loopStart;
      source.loopEnd = piece.loopStart + piece.loopLength;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      source.connect(gain);
      gain.connect(master);
      source.start(0, piece.loopStart);
      loaded[name] = { gain };
    })().catch((err) => { console.info("David Demos: no background music —", err?.message ?? err); }));
  }
  // bring the current piece up and the others down
  function mix(seconds) {
    for (const [name, piece] of Object.entries(loaded)) ramp(piece.gain.gain, name === current ? pieces[name].level : 0, seconds);
  }
  function play(seconds) {
    if (!on) return Promise.resolve();
    const name = current;
    return load(name).then(() => { if (name === current && loaded[name]) mix(seconds); });
  }
  // every gesture is a chance to start, or to carry on after the system interrupted the sound
  function unlock() {
    if (!on) return;
    play(2.5).then(() => { if (ctx && ctx.state !== "running" && !document.hidden) ctx.resume().catch(() => {}); });
  }
  for (const type of ["pointerdown", "keydown", "touchend"]) window.addEventListener(type, unlock, { capture: true, passive: true });
  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend().catch(() => {}); else if (on) ctx.resume().catch(() => {});
  });
  if (on) play(2.5);   // sounds at once where the browser already trusts the site with sound

  return {
    get on() { return on; },
    get current() { return current; },
    get playing() { return Boolean(ctx && ctx.state === "running" && loaded[current] && masterTarget() > 0); },
    unlock,
    /** Crossfade to another piece over some seconds. */
    use(name, seconds = 3) {
      if (!pieces[name] || name === current) return;
      current = name;
      if (ctx) mix(seconds);   // the old piece starts to leave at once; the new one joins when it has loaded
      play(seconds);
    },
    setOn(value) {
      on = Boolean(value);
      store.set(KEY, on ? "on" : "off");
      if (on) { play(0.8).then(() => { ctx?.resume().catch(() => {}); rampMaster(0.8); }); } else rampMaster(0.5);
      for (const fn of listeners) fn(on);
    },
    onChange(fn) { listeners.push(fn); },
    /** Turn the music down (0 silent … 1 normal) for a named reason, over some seconds. */
    duck(name, amount, seconds = 1.2) {
      if (amount >= 1) delete ducks[name]; else ducks[name] = Math.max(0, amount);
      rampMaster(seconds);
    },
  };
}
