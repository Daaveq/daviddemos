#!/usr/bin/env bash
# Renders every explainer (or the ones named), two at a time.
set -euo pipefail
cd "$(dirname "$0")/../.."
films=("$@")
[ ${#films[@]} -eq 0 ] && films=(stay claims storia dora glossary campus capacity)
printf '%s\n' "${films[@]}" | xargs -P "${JOBS:-2}" -I{} node videos/scripts/render.mjs {}
