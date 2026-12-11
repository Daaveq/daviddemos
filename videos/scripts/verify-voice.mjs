// Listens back to the narration clips with ElevenLabs speech-to-text and compares what was
// said with what the film's line says. It catches audio tags read aloud, dropped or garbled
// words and stray extra speech. It cannot judge tone.
//
//   node videos/scripts/verify-voice.mjs            every film
//   node videos/scripts/verify-voice.mjs stay dora  only these

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
for (const line of readFileSync(join(root, ".env"), "utf8").split(/\r?\n/)) {
  const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
  if (match && !process.env[match[1]]) process.env[match[1]] = match[2];
}
const wanted = process.argv.slice(2);
const ids = (wanted.length ? wanted : readdirSync(join(root, "films")).filter((name) => name.endsWith(".js")).map((name) => name.slice(0, -3))).sort();
const NUMBERS = { 3: "three", 5: "five", 8: "eight", 18: "eighteen", 40: "forty", 70: "seventy", 100: "hundred" };
const words = (text) =>
  text
    .toLowerCase()
    .replace(/\([^)]*\)|\[[^\]]*\]/g, " ")
    .replace(/[’']/g, "")
    .replace(/\b(\d+)\b/g, (match) => NUMBERS[match] || match)
    .replace(/[^a-z0-9åäö]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
// Word-level edit distance.
const distance = (a, b) => {
  const row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const current = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = current;
    }
  }
  return row[b.length];
};

let bad = 0;
for (const id of ids) {
  const film = (await import(pathToFileURL(join(root, "films", `${id}.js`)).href)).default;
  const manifest = JSON.parse(readFileSync(join(root, "audio", id, "manifest.json"), "utf8"));
  const lines = film.scenes.flatMap((scene) => (Array.isArray(scene.say) ? scene.say : scene.say ? [scene.say] : []).map((line, index) => ({ key: `${scene.id}-${index + 1}`, text: typeof line === "string" ? line : line.text })));
  const flagged = [];
  await Promise.all(
    lines.map(async (line) => {
      const clip = manifest.clips[line.key];
      const path = clip && join(root, "audio", id, clip.file);
      if (!path || !existsSync(path)) return flagged.push(`${line.key}: no clip`);
      const form = new FormData();
      form.append("model_id", process.env.ELEVENLABS_STT_MODEL || "scribe_v1");
      form.append("language_code", "en");
      form.append("tag_audio_events", "false");
      form.append("file", new Blob([readFileSync(path)]), clip.file);
      const response = await fetch("https://api.elevenlabs.io/v1/speech-to-text", { method: "POST", headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY }, body: form });
      if (!response.ok) throw new Error(`speech-to-text: HTTP ${response.status} ${(await response.text()).slice(0, 300)}`);
      const heard = (await response.json()).text || "";
      const off = distance(words(line.text), words(heard));
      if (off > 0) flagged.push(`${line.key} (${off} word${off > 1 ? "s" : ""} off)\n      wanted: ${line.text}\n      heard:  ${heard}`);
    }),
  );
  bad += flagged.length;
  console.log(`${id}: ${lines.length - flagged.length}/${lines.length} lines heard exactly as written`);
  for (const item of flagged.sort()) console.log(`  ${item}`);
}
process.exit(bad ? 2 : 0);
