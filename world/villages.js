// The four villages, and the check for 3D support. Kept apart from scene.js so the page
// can decide what to show before it downloads three.js and the 3D world.

export const VILLAGE_IDS = ["about", "demos", "articles", "tools"];

export const VILLAGE_COLORS = {
  about: "#ff9a6b",
  demos: "#d07bff",
  articles: "#7db4ff",
  tools: "#6fe0a8",
};

export function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGL2RenderingContext && c.getContext("webgl2"));
  } catch {
    return false;
  }
}
