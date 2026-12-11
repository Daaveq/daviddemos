// Generates the narration clips for the explainers.
//
//   node videos/scripts/voice.mjs                 every film, new or changed lines only
//   node videos/scripts/voice.mjs stay campus     only these films
//   node videos/scripts/voice.mjs --force         regenerate everything
//   node videos/scripts/voice.mjs --voices        list the voices on the ElevenLabs account
//   node videos/scripts/voice.mjs --provider openai   stand-in voice (not David's)
//   node videos/scripts/voice.mjs claims --tempo 1.08  speak a film a little faster (pitch kept)
//   node videos/scripts/voice.mjs stay --only app-4,app-9   a new take of just these lines
//
// Raw clips are cached in videos/out/voice-raw/, so changing the tempo costs no new requests.
// Every clip has its leading and trailing silence trimmed. The tempo is remembered per film.
//
// ElevenLabs (David's cloned voice) needs ELEVENLABS_API_KEY, from the environment or the
// git-ignored videos/.env. ELEVENLABS_VOICE_ID picks the voice; without it the script uses
// the account's only cloned voice, and stops to ask if there are several.
// Keys are used here only and never reach the page.

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
for (const envPath of [join(root, ".env"), join(root, "..", "applications", "novo", ".env")]) {
  if (!existsSync(envPath)) continue;
  for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (match && !line.trimStart().startsWith("#") && !process.env[match[1]]) process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
  }
}

const ffmpeg = process.env.FFMPEG || createRequire(join(process.env.EXPLAINER_TOOLS || join(homedir(), "tools/ffmpeg/node_modules"), "x.js"))("ffmpeg-static");
const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const option = (name, fallback) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback);
const provider = option("provider", "elevenlabs");
const wanted = args.filter((arg, index) => !arg.startsWith("--") && !["--provider", "--tempo", "--only"].includes(args[index - 1]));
const ids = (wanted.length ? wanted : readdirSync(join(root, "films")).filter((name) => name.endsWith(".js")).map((name) => name.slice(0, -3))).sort();

const eleven = async (path, init = {}) => {
  const response = await fetch(`https://api.elevenlabs.io${path}`, { ...init, headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY, ...(init.headers || {}) } });
  if (!response.ok) throw new Error(`ElevenLabs ${path}: HTTP ${response.status} ${(await response.text()).slice(0, 300)}`);
  return response;
};

let speak;
let signature;
let extension = "mp3";
let directed = false; // whether the provider understands audio tags
const { DIRECTION } = await import("../direction.js");
const plain = (text) => text.replace(/\[[^\]]*\]\s*/g, "").replace(/\s+/g, " ").trim();
if (provider === "elevenlabs") {
  if (!process.env.ELEVENLABS_API_KEY) {
    console.error("ELEVENLABS_API_KEY is not set. Put it in videos/.env (git-ignored) as ELEVENLABS_API_KEY=... and run this again.");
    process.exit(1);
  }
  const { voices } = await (await eleven("/v1/voices")).json();
  if (flag("voices")) {
    for (const voice of voices) console.log(`${voice.voice_id}  ${voice.category.padEnd(13)} ${voice.name}`);
    process.exit(0);
  }
  let voiceId = process.env.ELEVENLABS_VOICE_ID;
  if (!voiceId) {
    const cloned = voices.filter((voice) => voice.category === "cloned" || voice.category === "professional");
    if (cloned.length !== 1) {
      console.error(`Found ${cloned.length} cloned voices. Set ELEVENLABS_VOICE_ID in videos/.env to one of:`);
      for (const voice of cloned.length ? cloned : voices) console.error(`  ${voice.voice_id}  ${voice.category}  ${voice.name}`);
      process.exit(1);
    }
    voiceId = cloned[0].voice_id;
    console.log(`Using cloned voice "${cloned[0].name}".`);
  }
  // eleven_v4 is the newest speech model (checked against the account on 2026-12-11). It
  // performs audio tags such as [warmly] or [sighs]; see videos/direction.js.
  const model = process.env.ELEVENLABS_MODEL || "eleven_v4";
  // Natural speed: the clone is not slowed down (v4 has no speed or style setting anyway).
  // v4 has no "narration" switch in the API; a steady narrator's read comes from a high
  // stability and plain, untagged text. Films with tags in direction.js get more range.
  const settings = (id) => ({ stability: Number(process.env.ELEVENLABS_STABILITY || (DIRECTION[id] ? 0.4 : 0.8)), similarity_boost: 0.8, use_speaker_boost: true });
  // Uncompressed 48 kHz is the best format the Creator plan allows (44.1 kHz WAV needs Pro).
  const format = process.env.ELEVENLABS_FORMAT || "wav_48000";
  extension = format.startsWith("mp3") ? "mp3" : "wav";
  directed = true;
  signature = (id) => ["elevenlabs", model, voiceId, JSON.stringify(settings(id)), format].join("|");
  speak = async (text, before, after, seed, id) =>
    Buffer.from(
      await (
        await eleven(`/v1/text-to-speech/${voiceId}?output_format=${format}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          // Neighbouring lines give each short clip the intonation of the whole passage.
          body: JSON.stringify({ text, model_id: model, voice_settings: settings(id), previous_text: before || undefined, next_text: after || undefined, seed }),
        })
      ).arrayBuffer(),
    );
} else if (provider === "openai") {
  if (!process.env.OPENAI_API_KEY) {
    console.error("OPENAI_API_KEY is not set.");
    process.exit(1);
  }
  const model = "gpt-4o-mini-tts";
  const voice = "ash";
  const instructions = "A warm, relaxed, plain-spoken man explaining something he built to a friend. Unhurried, natural, no announcer voice.";
  signature = () => ["openai", model, voice, instructions].join("|");
  speak = async (text) => {
    const response = await fetch("https://api.openai.com/v1/audio/speech", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, voice, input: text, instructions, response_format: "mp3" }),
    });
    if (!response.ok) throw new Error(`OpenAI: HTTP ${response.status} ${(await response.text()).slice(0, 300)}`);
    return Buffer.from(await response.arrayBuffer());
  };
} else {
  console.error(`Unknown provider "${provider}".`);
  process.exit(1);
}

for (const id of ids) {
  const film = (await import(pathToFileURL(join(root, "films", `${id}.js`)).href)).default;
  const dir = join(root, "audio", id);
  mkdirSync(dir, { recursive: true });
  const manifestPath = join(dir, "manifest.json");
  let manifest = { clips: {} };
  try {
    manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  } catch {
    // First run for this film.
  }
  const lines = film.scenes.flatMap((scene) => (Array.isArray(scene.say) ? scene.say : scene.say ? [scene.say] : []).map((line, index) => ({ key: `${scene.id}-${index + 1}`, text: typeof line === "string" ? line : line.text })));
  for (const line of lines) {
    const spoken = directed ? DIRECTION[id]?.[line.key] : null;
    if (spoken && plain(spoken) !== plain(line.text)) throw new Error(`${id} ${line.key}: direction.js no longer matches the film's line.\n  film:      ${line.text}\n  direction: ${plain(spoken)}`);
    line.spoken = spoken || line.text;
  }
  const only = option("only", "").split(",").filter(Boolean); // regenerate just these lines, with a new take
  const tempo = Number(option("tempo", manifest.provider === provider ? manifest.tempo || 1 : 1));
  const rawDir = join(root, "out", "voice-raw", id);
  mkdirSync(rawDir, { recursive: true });
  let made = 0;
  let cut = 0;
  for (const [index, line] of lines.entries()) {
    const take = manifest.clips[line.key]?.take || 0;
    const retake = only.includes(line.key);
    const seed = take + (retake ? 1 : 0);
    const source = createHash("sha256").update(`${signature(id)}\n${line.spoken}\n${seed}`).digest("hex").slice(0, 16);
    const hash = `${source}-${tempo}`;
    if (retake) manifest.clips[line.key] = { ...manifest.clips[line.key], hash: "" };
    const file = `${line.key}.${extension === "wav" ? "flac" : "mp3"}`;
    if (!flag("force") && manifest.clips[line.key]?.hash === hash && existsSync(join(dir, file))) continue;
    const raw = join(rawDir, `${source}.${extension}`);
    if (flag("force") || !existsSync(raw)) {
      const before = lines.slice(Math.max(0, index - 2), index).map((item) => item.text).join(" ");
      const after = lines.slice(index + 1, index + 2).map((item) => item.text).join(" ");
      writeFileSync(raw, await speak(line.spoken, before, after, seed, id));
      made += 1;
    }
    const trim = "silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.04";
    const filters = [trim, "areverse", trim, "areverse", ...(tempo !== 1 ? [`atempo=${tempo}`] : [])].join(",");
    // Lossless sources stay lossless (FLAC); mp3 sources are re-encoded once at a high bitrate.
    const codec = file.endsWith(".flac") ? ["-c:a", "flac"] : ["-c:a", "libmp3lame", "-b:a", "192k"];
    const result = spawnSync(ffmpeg, ["-y", "-loglevel", "error", "-i", raw, "-af", filters, ...codec, join(dir, file)], { stdio: "inherit" });
    if (result.status !== 0) throw new Error(`ffmpeg failed on ${line.key}`);
    const previous = manifest.clips[line.key]?.file;
    if (previous && previous !== file) rmSync(join(dir, previous), { force: true });
    manifest.clips[line.key] = { file, hash, take: seed };
    cut += 1;
  }
  for (const key of Object.keys(manifest.clips)) {
    if (lines.some((line) => line.key === key)) continue;
    rmSync(join(dir, manifest.clips[key].file), { force: true });
    delete manifest.clips[key];
  }
  manifest.provider = provider;
  manifest.tempo = tempo;
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
  console.log(`${id}: ${made} requested, ${cut} prepared, ${lines.length} line(s), voice: ${provider}, tempo ${tempo}`);
}
