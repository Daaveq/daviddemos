#!/usr/bin/env node
// Lists David's Substack articles on the Articles screen.
//
//   node scripts/fetch-articles.mjs            read the feed, update articles.json and the
//                                              list baked into index.html
//   node scripts/fetch-articles.mjs --out F    only write the JSON to F (used by the timer
//                                              that keeps the live site current)
//
// The public RSS feed carries the newest posts only, so articles already in the JSON are
// kept when they drop off the feed. Nothing is written if the feed cannot be read.
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const SITE = "https://certifiedrubbish.substack.com";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const outFlag = args.indexOf("--out");
const out = outFlag >= 0 ? path.resolve(args[outFlag + 1]) : path.join(root, "articles.json");
const bake = outFlag < 0;

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (text) => text
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
  .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
  .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
  .replace(/&([a-z]+);/g, (whole, name) => ENTITIES[name] ?? whole)
  .replace(/\s+/g, " ").trim();
const field = (xml, tag) => {
  const match = xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`));
  return match ? decode(match[1]) : "";
};
const escapeHtml = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

async function fromFeed() {
  const response = await fetch(`${SITE}/feed`, { headers: { "User-Agent": "Mozilla/5.0 (compatible; feed-reader)" }, signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`the feed answered ${response.status}`);
  const xml = await response.text();
  const items = xml.split(/<item>/).slice(1).map((chunk) => chunk.split("</item>")[0]);
  if (!xml.includes("<rss") || !items.length) throw new Error("the feed has no articles in it");
  return items.map((item) => {
    const date = new Date(field(item, "pubDate"));
    return { title: field(item, "title"), subtitle: field(item, "description"), url: field(item, "link"), date: Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10) };
  });
}

const valid = (a) => a && typeof a.title === "string" && a.title && typeof a.url === "string" && a.url.startsWith(`${SITE}/p/`) && /^\d{4}-\d{2}-\d{2}$/.test(a.date);

let known = [];
try { known = JSON.parse(await readFile(out, "utf8")).articles ?? []; } catch { /* first run */ }

let fresh;
try {
  fresh = (await fromFeed()).filter(valid);
  if (!fresh.length) throw new Error("no article in the feed passed the checks");
} catch (error) {
  console.error(`Articles not updated: ${error.message}`);
  process.exit(1);
}

const byUrl = new Map(known.filter(valid).map((a) => [a.url, a]));
for (const a of fresh) byUrl.set(a.url, { title: a.title, subtitle: a.subtitle || "", url: a.url, date: a.date });
const articles = [...byUrl.values()].sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
const json = `${JSON.stringify({ source: SITE, articles }, null, 2)}\n`;

let before = "";
try { before = await readFile(out, "utf8"); } catch { /* new file */ }
if (before !== json) await writeFile(out, json);

if (bake) {
  const page = path.join(root, "index.html");
  const html = await readFile(page, "utf8");
  const START = "<!-- articles:start (written by scripts/fetch-articles.mjs; edit articles there, not here) -->";
  const END = "<!-- articles:end -->";
  const from = html.indexOf(START), to = html.indexOf(END);
  if (from < 0 || to < from) { console.error("index.html has no articles block to fill in"); process.exit(1); }
  const pad = "          ";
  const list = articles.map((a) => `${pad}  <li><a class="term-file" href="${escapeHtml(a.url)}"><span class="term-date">${a.date}</span><span class="term-name"><b>${escapeHtml(a.title)}</b>${a.subtitle ? `<span class="term-sub">${escapeHtml(a.subtitle)}</span>` : ""}</span></a></li>`).join("\n");
  const block = `${START}\n${pad}<ol class="term-files">\n${list}\n${pad}</ol>\n${pad}<p class="term-line term-dim term-count">${articles.length} file(s)</p>\n${pad}`;
  const next = html.slice(0, from) + block + html.slice(to);
  if (next !== html) await writeFile(page, next);
}

console.log(`${articles.length} article(s), newest ${articles[0].date}: ${before === json ? "no change" : "updated"} (${path.relative(process.cwd(), out) || out})`);
