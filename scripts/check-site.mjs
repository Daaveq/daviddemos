import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import vm from "node:vm";

const pages = ["index.html", "classic.html", "demos.html", "ai-compass.html", "work/index.html"];

for (const page of pages) {
  const html = readFileSync(page, "utf8");

  if (!/^<!doctype html>/i.test(html.trimStart())) {
    throw new Error(`${page}: missing HTML doctype`);
  }

  const inlineScripts = [
    ...html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/gi),
  ];

  for (const [index, match] of inlineScripts.entries()) {
    const type = /type=["']([^"']+)["']/i.exec(match[1])?.[1] ?? "";
    if (type === "importmap") {
      const map = JSON.parse(match[2]);
      for (const target of Object.values(map.imports ?? {})) {
        if (!existsSync(resolve(dirname(page), target))) {
          throw new Error(`${page}: import map points at missing ${target}`);
        }
      }
      continue;
    }
    new vm.Script(match[2], { filename: `${page}:inline-script-${index + 1}` });
  }

  const localReferences = [
    ...html.matchAll(/(?:src|href|content)=["']([^"']+)["']/gi),
  ]
    .map((match) => match[1])
    .filter((reference) => /\.(?:html|css|js|mjs|png|jpe?g|svg|webp|glb|mp3|json)(?:[?#]|$)/i.test(reference) || /^(?:\.\/)?$/.test(reference))
    .filter(
      (reference) =>
        !/^(?:https?:|data:|mailto:|tel:|#|javascript:)/i.test(reference),
    );

  for (const reference of localReferences) {
    const path = resolve(dirname(page), reference.split(/[?#]/, 1)[0]);
    if (!existsSync(path)) {
      throw new Error(`${page}: missing local asset ${reference}`);
    }
  }

  console.log(
    `Checked ${page}: ${inlineScripts.length} inline script(s), ${localReferences.length} local reference(s).`,
  );
}

// The 3D world: modules must parse, and every file they load must exist.
const worldModules = ["world/main.js", "world/scene.js", "world/villages.js", "world/intro.js", "world/sound.js"];
for (const file of worldModules) {
  execFileSync(process.execPath, ["--check", file], { stdio: "inherit" });
  const source = readFileSync(file, "utf8");
  const loaded = [
    ...source.matchAll(/new URL\("([^"]+)", import\.meta\.url\)/g),
    ...source.matchAll(/from "(\.[^"]+)"/g),
    ...source.matchAll(/import\("(\.[^"]+)"\)/g),
  ].map((match) => match[1]);
  for (const reference of loaded) {
    if (!existsSync(resolve(dirname(file), reference))) {
      throw new Error(`${file}: missing ${reference}`);
    }
  }
  for (const addon of source.matchAll(/from "three\/addons\/([^"]+)"/g)) {
    if (!existsSync(resolve("vendor/three/addons", addon[1]))) {
      throw new Error(`${file}: missing vendored three addon ${addon[1]}`);
    }
  }
}
const lightmapped = /const LIGHTMAPPED = \[([\s\S]*?)\];/.exec(readFileSync("world/scene.js", "utf8"))[1];
const lightmapNames = [
  ...[...lightmapped.matchAll(/"([A-Za-z_]+)"/g)].map((m) => m[1]).filter((n) => !["about", "demos", "articles", "tools"].includes(n)),
  ...["about", "demos", "articles", "tools"].flatMap((v) => [`Village_${v}`, `Device_${v}`]),
  ...Array.from({ length: 8 }, (_, i) => `Float_${i}`),
];
for (const name of lightmapNames) {
  if (!existsSync(`assets/world/lm/${name}.webp`)) throw new Error(`missing lightmap assets/world/lm/${name}.webp`);
}
const css = readFileSync("world/world.css", "utf8");
for (const match of css.matchAll(/url\("([^"]+)"\)/g)) {
  if (!existsSync(resolve("world", match[1]))) throw new Error(`world/world.css: missing ${match[1]}`);
}
console.log(`Checked the 3D world: ${worldModules.length} module(s), model, sky and styles.`);
