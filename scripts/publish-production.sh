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
install -m 0644 "$repo_root/assets/David-bg.png" "$deploy_root/assets/David-bg.png"
install -m 0644 "$repo_root/assets/david-pixel-friendly.png" "$deploy_root/assets/david-pixel-friendly.png"

# the 3D world: page modules, Blender-built assets, vendored three.js
install -m 0644 -t "$deploy_root/world" "$repo_root"/world/*.js "$repo_root"/world/*.css
install -m 0644 -t "$deploy_root/assets/world" \
  "$repo_root/assets/world/world.glb" "$repo_root/assets/world/sky.jpg" \
  "$repo_root/assets/world/env.hdr" "$repo_root/assets/world/poster.jpg"
install -m 0644 -t "$deploy_root/assets/world/lm" "$repo_root"/assets/world/lm/*.jpg
(cd "$repo_root" && find vendor/three -type f -print0) | while IFS= read -r -d '' file; do
  install -D -m 0644 "$repo_root/$file" "$deploy_root/$file"
done

# The CDN caches scripts, styles and images for hours; stamp references with this publish time.
stamp=$(date +%s)
sed -i -E \
  -e "s#(href|src)=\"(world/world\.css|world/main\.js)\"#\\1=\"\\2?v=$stamp\"#g" \
  -e "s#(three\.module\.min\.js)\"#\\1?v=$stamp\"#" \
  "$deploy_root/index.html"
sed -i -E "s#from \"\./scene\.js\"#from \"./scene.js?v=$stamp\"#" "$deploy_root/world/main.js"
sed -i -E \
  -e "s#(world\.glb|sky\.jpg|env\.hdr)\"#\\1?v=$stamp\"#g" \
  -e "s#(assets/world/\\$\{name\})\`#\\1?v=$stamp\`#" \
  "$deploy_root/world/scene.js"
sed -i -E "s#(poster\.jpg)\"#\\1?v=$stamp\"#g" "$deploy_root/world/world.css"

printf 'Published to %s\n' "$deploy_root"
