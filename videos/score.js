// The score for the explainers: the same warm four-chord loop as the work films,
// scheduled ahead of time so it can be rendered offline into the video's sound.
// Each film can shift the key and tempo so the seven do not sound identical.

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

// D major: Dmaj9, Bm7, Gmaj7, A6. One bar each.
const CHORDS = [
  { bass: 38, pad: [62, 66, 69, 73], arp: [74, 78, 81, 85, 81, 78, 76, 78] },
  { bass: 47, pad: [59, 62, 66, 69], arp: [74, 78, 81, 86, 81, 78, 74, 78] },
  { bass: 43, pad: [55, 59, 62, 66], arp: [74, 79, 83, 86, 83, 79, 78, 79] },
  { bass: 45, pad: [57, 61, 64, 66], arp: [73, 76, 81, 85, 81, 76, 78, 76] },
];

// levels: [{ t, level }] where 0 = pads only, 1 = plus plucks, 2 = plus drums and bass.
// ducks: [[start, end]] spans where the narrator speaks.
export function scoreInto(ac, destination, { duration, levels = [], ducks = [], bpm = 104, transpose = 0, volume = 0.5 }) {
  const STEP = 60 / bpm / 4;
  const bus = ac.createGain();
  bus.gain.setValueAtTime(0.0001, 0);
  bus.gain.exponentialRampToValueAtTime(volume, 1.2);
  bus.gain.setValueAtTime(volume, Math.max(1.3, duration - 3));
  bus.gain.linearRampToValueAtTime(0.0001, duration - 0.05);
  bus.connect(destination);

  const duck = ac.createGain();
  duck.gain.setValueAtTime(1, 0);
  for (const [start, end] of ducks) {
    duck.gain.setTargetAtTime(0.36, Math.max(0, start - 0.08), 0.09);
    duck.gain.setTargetAtTime(1, end, 0.4);
  }
  duck.connect(bus);

  const echo = ac.createDelay(1);
  echo.delayTime.value = STEP * 3;
  const feedback = ac.createGain();
  feedback.gain.value = 0.34;
  const wet = ac.createGain();
  wet.gain.value = 0.3;
  echo.connect(feedback).connect(echo);
  echo.connect(wet).connect(duck);

  const noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const data = noise.getChannelData(0);
  let seed = 7;
  for (let index = 0; index < data.length; index += 1) {
    seed = (seed * 16807) % 2147483647;
    data[index] = (seed / 2147483647) * 2 - 1;
  }

  const env = (peak, at, attack, release) => {
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(peak, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + attack + release);
    return gain;
  };
  const tone = (type, frequency, at, length, out, detune = 0) => {
    const osc = ac.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, at);
    osc.detune.value = detune;
    osc.connect(out);
    osc.start(at);
    osc.stop(at + length);
    return osc;
  };
  const note = (midi) => hz(midi + transpose);

  function pad(chord, at) {
    const length = STEP * 16;
    const filter = ac.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 0.6;
    filter.frequency.setValueAtTime(620, at);
    filter.frequency.linearRampToValueAtTime(1500, at + length * 0.6);
    filter.frequency.linearRampToValueAtTime(700, at + length + 0.6);
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.03, at + 0.45);
    gain.gain.setValueAtTime(0.03, at + length - 0.1);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length + 0.7);
    filter.connect(gain).connect(duck);
    for (const midi of chord.pad) {
      tone("sawtooth", note(midi), at, length + 0.8, filter, -7);
      tone("sawtooth", note(midi), at, length + 0.8, filter, 7);
    }
    tone("sine", note(chord.bass), at, length + 0.8, filter);
  }
  function pluck(midi, at) {
    const gain = env(0.05, at, 0.006, 0.3);
    gain.connect(duck);
    gain.connect(echo);
    tone("triangle", note(midi), at, 0.36, gain);
    tone("sine", note(midi) * 2, at, 0.36, gain).detune.value = 4;
  }
  function bass(midi, at) {
    const gain = env(0.2, at, 0.01, 0.34);
    gain.connect(duck);
    tone("sine", note(midi), at, 0.4, gain);
    tone("triangle", note(midi), at, 0.4, gain);
  }
  function kick(at) {
    const gain = env(0.3, at, 0.004, 0.2);
    gain.connect(duck);
    const osc = tone("sine", 130, at, 0.24, gain);
    osc.frequency.exponentialRampToValueAtTime(46, at + 0.12);
  }
  function noiseHit(at, type, frequency, peak, release, offset) {
    const source = ac.createBufferSource();
    source.buffer = noise;
    const filter = ac.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    const gain = env(peak, at, 0.002, release);
    source.connect(filter).connect(gain).connect(duck);
    source.start(at, offset);
    source.stop(at + release + 0.05);
  }

  const sorted = [...levels].sort((a, b) => a.t - b.t);
  const levelAt = (t) => {
    let level = 1;
    for (const item of sorted) if (item.t <= t + 0.01) level = item.level;
    return level;
  };

  for (let index = 0, at = 0.1; at < duration - 0.2; index += 1, at += STEP) {
    const chord = CHORDS[Math.floor(index / 16) % CHORDS.length];
    const beat = index % 16;
    const level = levelAt(at);
    if (beat === 0 && at < duration - 2) pad(chord, at);
    if (level >= 1 && beat % 2 === 0) pluck(chord.arp[(index / 2) % chord.arp.length], at);
    if (level >= 2) {
      if (beat % 4 === 0) kick(at);
      if (beat % 4 === 2) noiseHit(at, "highpass", 7500, 0.03, 0.04, (index % 7) * 0.07);
      if (beat === 4 || beat === 12) noiseHit(at, "bandpass", 1900, 0.05, 0.13, (index % 5) * 0.09);
      if (beat === 0 || beat === 6 || beat === 10) bass(chord.bass, at);
      if (beat === 14) bass(chord.bass + 7, at);
    }
  }
}
