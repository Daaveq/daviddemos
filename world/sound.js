// The site's background music: one short piece of music that loops without a seam for as
// long as the page is open. Browsers only let a page make sound after the visitor's first
// click, tap or key press, so the music starts at the page load where the browser allows
// it and at that first gesture everywhere else. The visitor can switch it off; the choice
// is remembered.
//
// The file holds the loop with a little of its own end before it and a little of its own
// start after it (`loopStart` seconds each side), so the loop points sit inside the sound
// and the join is exact whatever a decoder adds at the edges.

const KEY = "dd-sound";
const store = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* nothing to remember */ } },
};

export function createAmbient({ url, loopStart, loopLength, level = 0.5 }) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  let on = store.get(KEY) !== "off";
  let ctx = null;
  let gain = null;
  let loading = null;
  const ducks = {};        // reasons to be quieter: name → 0…1
  const listeners = [];

  const target = () => (on ? Object.values(ducks).reduce((v, k) => v * k, level) : 0);
  function ramp(seconds) {
    if (!gain) return;
    const now = ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(target(), now + Math.max(0.05, seconds));
  }
  function load() {
    return (loading ??= (async () => {
      ctx = new Ctx();
      gain = ctx.createGain();
      gain.gain.value = 0;
      gain.connect(ctx.destination);
      const data = await (await fetch(url)).arrayBuffer();
      const buffer = await new Promise((resolve, reject) => ctx.decodeAudioData(data, resolve, reject));
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = loopStart;
      source.loopEnd = loopStart + loopLength;
      source.connect(gain);
      source.start(0, loopStart);
      ramp(2.5);
    })().catch((err) => { console.info("David Demos: no background music —", err?.message ?? err); }));
  }
  // every gesture is a chance to start, or to carry on after the system interrupted the sound
  function unlock() {
    if (!on) return;
    load().then(() => { if (ctx && ctx.state !== "running" && !document.hidden) ctx.resume().catch(() => {}); });
  }
  for (const type of ["pointerdown", "keydown", "touchend"]) window.addEventListener(type, unlock, { capture: true, passive: true });
  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend().catch(() => {}); else if (on) ctx.resume().catch(() => {});
  });
  if (on) load();   // plays at once where the browser already trusts the site with sound

  return {
    get on() { return on; },
    get playing() { return Boolean(ctx && ctx.state === "running" && gain && target() > 0); },
    unlock,
    setOn(value) {
      on = Boolean(value);
      store.set(KEY, on ? "on" : "off");
      if (on) { load().then(() => { ctx?.resume().catch(() => {}); ramp(0.8); }); } else ramp(0.5);
      for (const fn of listeners) fn(on);
    },
    onChange(fn) { listeners.push(fn); },
    /** Turn the music down (0 silent … 1 normal) for a named reason, over some seconds. */
    duck(name, amount, seconds = 1.2) {
      if (amount >= 1) delete ducks[name]; else ducks[name] = Math.max(0, amount);
      ramp(seconds);
    },
  };
}
