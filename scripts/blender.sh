#!/usr/bin/env bash
# Runs Blender for the world build. Uses $BLENDER if set, then a `blender` on PATH,
# then the headless copy installed on the VPS under ~/tools.
set -euo pipefail
if [[ -n "${BLENDER:-}" ]]; then exec "$BLENDER" "$@"; fi
if command -v blender >/dev/null 2>&1; then exec blender "$@"; fi
if [[ -x "$HOME/tools/blender" ]]; then exec "$HOME/tools/blender" "$@"; fi
echo "Blender not found. Install Blender 4.2 or newer, or set BLENDER=/path/to/blender." >&2
exit 1
