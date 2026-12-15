#!/usr/bin/env bash
# Publishes the landing page (the 3D island), the demos directory and everything
# they load into the isolated production web root. The retired classic page is
# deliberately not published. Set DEPLOY_ROOT to publish a copy somewhere else
# (used for temporary previews).

set -euo pipefail

script_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
repo_root=$(cd -- "$script_dir/.." && pwd)
deploy_root="${DEPLOY_ROOT:-$repo_root/.production}"

install -d -m 0755 "$deploy_root/assets/world/lm" "$deploy_root/world"
install -m 0644 "$repo_root/index.html" "$deploy_root/index.html"
install -m 0644 "$repo_root/demos.html" "$deploy_root/demos.html"
# the article list: keep a fresher copy if the hourly refresh already put one there
if [ ! -f "$deploy_root/articles.json" ] || [ "$repo_root/articles.json" -nt "$deploy_root/articles.json" ]; then
  install -m 0644 "$repo_root/articles.json" "$deploy_root/articles.json"
fi
install -m 0644 "$repo_root/assets/david-pixel-peace.webp" "$deploy_root/assets/david-pixel-peace.webp"

# the 3D world: page modules, Blender-built assets, vendored three.js
install -m 0644 -t "$deploy_root/world" "$repo_root"/world/*.js "$repo_root"/world/*.css "$repo_root"/world/*.svg
install -m 0644 -t "$deploy_root/assets/world" \
  "$repo_root/assets/world/world.glb" "$repo_root/assets/world/sky.webp" \
  "$repo_root/assets/world/env.hdr" "$repo_root/assets/world/poster.jpg"
install -m 0644 -t "$deploy_root/assets/world/lm" "$repo_root"/assets/world/lm/*.webp
(cd "$repo_root" && find vendor/three -type f -print0) | while IFS= read -r -d '' file; do
  install -D -m 0644 "$repo_root/$file" "$deploy_root/$file"
done

# the explainer films the Demos screen plays: build results of videos/ (npm run render:videos)
install -d -m 0755 "$deploy_root/videos/out"
for film in stay claims storia dora glossary campus capacity; do
  for ext in mp4 jpg; do
    [ -f "$repo_root/videos/out/$film.$ext" ] || { echo "Missing videos/out/$film.$ext: render it with npm run render:video -- $film" >&2; exit 1; }
    install -m 0644 "$repo_root/videos/out/$film.$ext" "$deploy_root/videos/out/$film.$ext"
  done
done

# the intro film in front of the island (assets/intro/, from the video team's handoff).
# The videos are large, so they are linked when the deploy root is on the same disk.
install -d -m 0755 "$deploy_root/assets/intro"
for file in "$repo_root"/assets/intro/*; do
  case "$file" in *.md) continue ;; esac   # the video team's notes stay in the repository
  # only the big videos are linked: a linked file changes on the live site the moment the
  # repository's copy is rewritten in place, so everything small is copied
  if [ "$(stat -c %s "$file")" -gt 5000000 ] && ln -f "$file" "$deploy_root/assets/intro/" 2>/dev/null; then continue; fi
  rm -f "$deploy_root/assets/intro/$(basename "$file")"
  install -m 0644 "$file" "$deploy_root/assets/intro/"
done

# The CDN caches scripts, styles, images and videos for hours; stamp references with this publish time.
stamp=$(date +%s)
sed -i -E \
  -e "s#(href|src)=\"(world/world\.css|world/main\.js)\"#\\1=\"\\2?v=$stamp\"#g" \
  -e "s#(three\.module\.min\.js)\"#\\1?v=$stamp\"#" \
  "$deploy_root/index.html"
sed -i -E "s#\"\./(scene|villages|intro|sound)\.js\"#\"./\\1.js?v=$stamp\"#g" "$deploy_root"/world/*.js
sed -i -E "s#(assets/intro/[A-Za-z0-9_.]+)\"#\\1?v=$stamp\"#g" "$deploy_root/world/intro.js" "$deploy_root/world/main.js"
sed -i -E "s#(videos/out/\\$\{id\}\.(mp4|jpg))\`#\\1?v=$stamp\`#g" "$deploy_root/world/main.js"
sed -i -E "s#const FILM_V = \"\"#const FILM_V = \"?v=$stamp\"#" "$deploy_root/demos.html"
sed -i -E \
  -e "s#(world\.glb|sky\.webp|env\.hdr)\"#\\1?v=$stamp\"#g" \
  -e "s#(assets/world/\\$\{name\})\`#\\1?v=$stamp\`#" \
  "$deploy_root/world/scene.js"
sed -i -E "s#(poster\.jpg|poster\.webp|scratches\.svg|wear\.svg|static\.svg)\"#\\1?v=$stamp\"#g" "$deploy_root/world/world.css"

printf 'Published to %s\n' "$deploy_root"
