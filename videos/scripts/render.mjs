// Renders an explainer to videos/out/<id>.mp4 by stepping the page frame by frame.
//
//   node videos/scripts/render.mjs stay                 full render with sound
//   node videos/scripts/render.mjs stay --check         print scene and narration timings
//   node videos/scripts/render.mjs stay --shot 2,14.5   stills to videos/out/shots/ (add --sheet for one contact sheet)
//   node videos/scripts/render.mjs stay --from 20 --to 30 --name clip   part of the film, no sound
//
// Needs a headless Chromium, playwright-core and ffmpeg. On the VPS they live in
// ~/tools and ~/.cache/ms-playwright; override with EXPLAINER_TOOLS, CHROMIUM, FFMPEG.

import { spawn } from "node:child_process";
import { createReadStream, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const home = homedir();
const tools = process.env.EXPLAINER_TOOLS || join(home, "tools/ffmpeg/node_modules");
const require = createRequire(join(tools, "x.js"));
const { chromium } = require("playwright-core");
const ffmpeg = process.env.FFMPEG || require("ffmpeg-static");

function findChromium() {
  if (process.env.CHROMIUM) return process.env.CHROMIUM;
  const cache = join(home, ".cache/ms-playwright");
  const dir = readdirSync(cache).filter((name) => name.startsWith("chromium_headless_shell")).sort().at(-1);
  return join(cache, dir, "chrome-headless-shell-linux64/chrome-headless-shell");
}
// The VPS has no system copies of the libraries Chromium links against.
const libs = [join(home, "tools/chromium-libs/usr/lib/x86_64-linux-gnu"), join(home, "tools/blender-libs/usr/lib/x86_64-linux-gnu")].filter(existsSync);

const args = process.argv.slice(2);
const id = args.find((arg) => !arg.startsWith("--"));
const flag = (name) => args.includes(`--${name}`);
const option = (name, fallback) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback);
if (!id || !existsSync(join(root, "films", `${id}.js`))) {
  console.error("Usage: node videos/scripts/render.mjs <film id> [--check | --shot t1,t2 [--sheet] | --from s --to s]");
  process.exit(1);
}
const FPS = 30;
const outDir = join(root, "out");
mkdirSync(join(outDir, "shots"), { recursive: true });

/* ---------- A tiny static server for the videos folder ---------- */
const types = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".mp3": "audio/mpeg", ".flac": "audio/flac", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp" };
let upload = null;
const server = createServer((request, response) => {
  const path = decodeURIComponent(new URL(request.url, "http://x").pathname);
  if (request.method === "POST" && path === "/__audio") {
    const chunks = [];
    request.on("data", (chunk) => chunks.push(chunk));
    request.on("end", () => {
      upload = Buffer.concat(chunks);
      response.end("ok");
    });
    return;
  }
  const file = normalize(join(root, path));
  if (!file.startsWith(root) || !existsSync(file) || statSync(file).isDirectory()) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { "Content-Type": types[extname(file)] || "application/octet-stream", "Cache-Control": "no-store" });
  createReadStream(file).pipe(response);
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch({
  executablePath: findChromium(),
  env: { ...process.env, LD_LIBRARY_PATH: [...libs, process.env.LD_LIBRARY_PATH].filter(Boolean).join(":") },
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--font-render-hinting=none", "--hide-scrollbars", "--autoplay-policy=no-user-gesture-required"],
});
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
const problems = [];
page.on("console", (message) => message.type() === "error" && !message.text().startsWith("Failed to load resource") && problems.push(message.text()));
// A missing narration manifest is fine (timings fall back to estimates); any other missing file is not.
page.on("response", (response) => response.status() >= 400 && !response.url().includes("/manifest.json") && problems.push(`${response.status()} ${response.url()}`));
page.on("pageerror", (error) => problems.push(String(error)));
await page.goto(`${base}/index.html?film=${id}`);
await page.waitForFunction(() => document.documentElement.dataset.ready === "1" || window.__failed, null, { timeout: 60000 }).catch(() => {});
if (!(await page.evaluate(() => Boolean(window.explainer)))) {
  console.error(`The film did not start.\n${problems.join("\n")}`);
  await browser.close();
  server.close();
  process.exit(1);
}
const report = await page.evaluate(() => window.explainer.report());
const cdp = await page.context().newCDPSession(page);
// Stills are JPEG; film frames are lossless PNG so the only lossy step is the final encode.
const grab = async (format = "jpeg") => Buffer.from((await cdp.send("Page.captureScreenshot", { format, quality: 94, optimizeForSpeed: true })).data, "base64");
const finish = async (code = 0) => {
  if (problems.length) console.error(`Page problems:\n  ${[...new Set(problems)].join("\n  ")}`);
  await browser.close();
  server.close();
  process.exit(problems.length ? 1 : code);
};

if (flag("check")) {
  for (const scene of report.scenes) {
    const spoken = scene.lines.length ? scene.lines.at(-1).start + scene.lines.at(-1).duration - scene.start : 0;
    const stretched = typeof scene.authored === "number" && scene.dur > scene.authored + 0.01 ? `  (stretched from ${scene.authored}s by narration)` : "";
    console.log(`${scene.start.toFixed(1).padStart(5)}s  ${scene.id.padEnd(14)} ${scene.dur.toFixed(1).padStart(5)}s  speech ends ${spoken.toFixed(1)}s${stretched}`);
    for (const line of scene.lines) console.log(`        ${line.voiced ? "voice" : "est. "} ${line.duration.toFixed(1).padStart(5)}s @ +${(line.start - scene.start).toFixed(1)}  ${line.text}`);
  }
  const words = report.scenes.flatMap((scene) => scene.lines).reduce((sum, line) => sum + line.text.split(/\s+/).length, 0);
  const speech = report.scenes.flatMap((scene) => scene.lines).reduce((sum, line) => sum + line.duration, 0);
  console.log(`Total ${report.duration.toFixed(2)}s (${report.target ? `target ${report.target.toFixed(2)}` : "paced to the voice"}) · ${speech.toFixed(1)}s of speech · ${words} narrated words · ${report.voiced ? "all lines voiced" : "SOME LINES HAVE NO VOICE CLIP (estimated lengths)"}`);
  await finish(report.target && Math.abs(report.duration - report.target) > 0.05 ? 2 : 0);
}

if (args.includes("--shot")) {
  const times = option("shot", "0").split(",").map(Number).sort((a, b) => a - b);
  const files = [];
  for (const time of times) {
    await page.evaluate((t) => window.explainer.seek(t), time);
    const file = join(outDir, "shots", `${id}-${String(time.toFixed(1)).padStart(5, "0")}.jpg`);
    writeFileSync(file, await grab());
    files.push(file);
    if (!flag("sheet")) console.log(file);
  }
  if (flag("sheet")) {
    // One image with every still, three across, for a quick look.
    const sheet = join(outDir, "shots", `${id}-sheet.jpg`);
    const rows = Math.ceil(files.length / 3);
    await new Promise((resolve) => spawn(ffmpeg, ["-y", "-loglevel", "error", ...files.flatMap((file) => ["-i", file]), "-filter_complex", `${files.map((_, index) => `[${index}:v]scale=800:450[v${index}]`).join(";")};${files.map((_, index) => `[v${index}]`).join("")}xstack=inputs=${files.length}:layout=${files.map((_, index) => `${(index % 3) * 800}_${Math.floor(index / 3) * 450}`).join("|")}:fill=black`, "-q:v", "3", sheet], { stdio: "inherit" }).on("close", resolve));
    console.log(`${sheet} (${rows} rows: ${times.join(", ")})`);
  }
  await finish();
}

const from = Number(option("from", 0));
const to = Math.min(Number(option("to", report.duration)), report.duration);
const partial = from > 0 || to < report.duration;
const name = option("name", id);
const silent = join(outDir, `${name}.video.mp4`);
const encoder = spawn(ffmpeg, // CRF 14 with the slow preset is visually lossless for flat interface graphics; bt709 tags keep colours right in players.
  ["-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "png", "-framerate", String(FPS), "-i", "-", "-c:v", "libx264", "-preset", "slow", "-crf", process.env.CRF || "14", "-tune", "animation", "-pix_fmt", "yuv420p", "-vf", "scale=in_range=full:out_range=tv:out_color_matrix=bt709", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", "-movflags", "+faststart", silent], { stdio: ["pipe", "inherit", "inherit"] });
const encoded = new Promise((resolve) => encoder.on("close", resolve));
const first = Math.round(from * FPS);
const last = Math.round(to * FPS);
const began = Date.now();
for (let frame = first; frame < last; frame += 1) {
  await page.evaluate((t) => window.explainer.seek(t), frame / FPS);
  const image = await grab("png");
  if (!encoder.stdin.write(image)) await new Promise((resolve) => encoder.stdin.once("drain", resolve));
  if ((frame - first) % 150 === 0) console.log(`${id}: frame ${frame - first}/${last - first} (${((Date.now() - began) / 1000).toFixed(0)}s)`);
}
encoder.stdin.end();
await encoded;

if (partial) {
  console.log(silent);
  await finish();
}

// Sound: narration, score and effects are mixed by the page, offline.
await page.evaluate(async () => {
  const blob = await window.explainer.renderAudio();
  await fetch("/__audio", { method: "POST", body: blob });
});
const wav = join(outDir, `${id}.wav`);
writeFileSync(wav, upload);
const final = join(outDir, `${id}.mp4`);
await new Promise((resolve) => spawn(ffmpeg, ["-y", "-loglevel", "error", "-i", silent, "-i", wav, "-c:v", "copy", "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", "48000", "-c:a", "aac", "-b:a", "320k", "-t", String(report.duration), "-movflags", "+faststart", final], { stdio: "inherit" }).on("close", resolve));
const { rmSync } = await import("node:fs");
rmSync(silent);
rmSync(wav);
// A poster for the gallery, taken from the finished file.
await new Promise((resolve) => spawn(ffmpeg, ["-y", "-loglevel", "error", "-ss", String(option("poster", Math.min(20, report.duration / 3))), "-i", final, "-frames:v", "1", "-q:v", "3", "-vf", "scale=960:-1", join(outDir, `${id}.jpg`)], { stdio: "inherit" }).on("close", resolve));
console.log(`${final}  ${(statSync(final).size / 1e6).toFixed(1)} MB  ${report.voiced ? "" : "(no narration clips yet)"}  ${((Date.now() - began) / 1000).toFixed(0)}s`);
await finish();
