// The 3D side of the site: loads the Blender-built world, lights it, animates the
// small moving parts, and flies the camera between the island and each old screen.

import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { Pass, FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";

import { VILLAGE_IDS, VILLAGE_COLORS, webglAvailable } from "./villages.js";

export { VILLAGE_IDS, VILLAGE_COLORS, webglAvailable };

const FOV = 38;
const DEFAULT_PHI = 1.1; // camera angle from straight up, in the island view
const EXPOSURE = 1.1;
// Lighting is baked in Blender (Cycles) into one lightmap per object; see blender/lib.py.
const LIGHT_RANGE = 4.0;
const LIGHTMAPPED = [
  "Island_Top", "Island_Rock", "Nature", "Tufts", "Spin_Windmill",
  ...["about", "demos", "articles", "tools"].flatMap((v) => [`Village_${v}`, `Device_${v}`]),
  ...Array.from({ length: 8 }, (_, i) => `Float_${i}`),
];
const ORBIT_TARGET = new THREE.Vector3(0, -4.5, 0);
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ---------------------------------------------------------------------------
// Idle pictures shown on the big screens while you are looking at the island.
// ---------------------------------------------------------------------------
function drawScreen(id, ctx, w, h, t) {
  const blink = Math.floor(t * 1.6) % 2 === 0;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (id === "about") {
    const bars = ["#f4f4f0", "#f2e24a", "#4fe3e0", "#55d965", "#e25be0", "#e8524a", "#4a63e8"];
    bars.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect((i * w) / 7, 0, w / 7 + 1, h * 0.68);
    });
    ctx.fillStyle = "#15131d";
    ctx.fillRect(0, h * 0.68, w, h * 0.32);
    ctx.fillStyle = "#ffffff";
    ctx.font = `${h * 0.17}px "Press Start 2P", monospace`;
    ctx.fillText("ABOUT", w / 2, h * 0.845);
    ctx.fillStyle = "#63ff7a";
    ctx.font = `${h * 0.09}px "VT323", monospace`;
    ctx.textAlign = "right";
    ctx.fillText("CH 01", w * 0.95, h * 0.09);
  } else if (id === "demos") {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#1a0b3d");
    g.addColorStop(1, "#3d0f5e");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(79,240,255,.55)";
    ctx.lineWidth = 2;
    for (let i = 0; i <= 8; i++) {
      const y = h * 0.62 + Math.pow(i / 8, 2) * h * 0.38;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    for (let i = -6; i <= 6; i++) {
      ctx.beginPath(); ctx.moveTo(w / 2 + i * w * 0.05, h * 0.62); ctx.lineTo(w / 2 + i * w * 0.2, h); ctx.stroke();
    }
    ctx.fillStyle = "#ffe14f";
    ctx.font = `${h * 0.2}px "Press Start 2P", monospace`;
    ctx.fillText("DEMOS", w / 2, h * 0.3);
    if (blink) {
      ctx.fillStyle = "#ffffff";
      ctx.font = `${h * 0.065}px "Press Start 2P", monospace`;
      ctx.fillText("PRESS START", w / 2, h * 0.5);
    }
  } else if (id === "articles") {
    ctx.fillStyle = "#170c02";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#ffb347";
    ctx.textAlign = "left";
    ctx.font = `${h * 0.11}px "VT323", monospace`;
    ctx.fillText("ISLAND TERMINAL 0.1", w * 0.07, h * 0.16);
    ctx.fillText("A:\\> cd articles", w * 0.07, h * 0.3);
    ctx.font = `${h * 0.3}px "VT323", monospace`;
    ctx.fillText("ARTICLES" + (blink ? "_" : ""), w * 0.07, h * 0.6);
  } else {
    ctx.fillStyle = "#a9c79a";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(31,42,28,.16)";
    for (let x = 0; x < w; x += 6) ctx.fillRect(x, 0, 1, h);
    for (let y = 0; y < h; y += 6) ctx.fillRect(0, y, w, 1);
    ctx.fillStyle = "#1f2a1c";
    ctx.font = `${h * 0.3}px "VT323", monospace`;
    ctx.fillText("TOOLS", w / 2, h * 0.4);
    ctx.lineWidth = h * 0.025;
    ctx.strokeStyle = "#1f2a1c";
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const x = w * 0.1 + (i / 40) * w * 0.8;
      const y = h * 0.78 - Math.sin(i / 40 * Math.PI * 2 + t * 0.9) * h * 0.09 - (i / 40) * h * 0.06;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.stroke();
  }
}

// ---------------------------------------------------------------------------
export async function createWorld({ canvas, onProgress = () => {}, reducedMotion = false, quality = "auto" }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.AgXToneMapping; // same film response as the Blender renders
  renderer.toneMappingExposure = EXPOSURE;

  const coarse = matchMedia("(pointer: coarse)").matches;

  // Quality tiers, best first. The viewer starts on a tier that suits the device and
  // steps down while frames stay slow, so weaker computers trade polish for smoothness.
  const TIERS = [
    { px: 1.5, msaa: 4, dof: true, bloom: true },
    { px: 1.25, msaa: 4, dof: true, bloom: true },
    { px: 1.0, msaa: 2, dof: false, bloom: true },
    { px: 1.0, msaa: 0, dof: false, bloom: false },
    { px: 0.75, msaa: 0, dof: false, bloom: false },
  ];
  let tier = 0;
  if (quality === "low") tier = 3;
  else if (quality === "auto") {
    let gpu = "";
    try {
      const gl = renderer.getContext();
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      gpu = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "");
    } catch { /* not available */ }
    if (/swiftshader|llvmpipe|software/i.test(gpu)) tier = 3;
    else if (coarse || (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4) tier = 1;
  }
  let pixelRatio = Math.min(window.devicePixelRatio || 1, TIERS[tier].px);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#06041a");
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.3, 2500);

  // ---- load model, sky, reflection environment and lightmaps together ----
  const manager = new THREE.LoadingManager();
  const assetUrl = (name) => new URL(`../assets/world/${name}`, import.meta.url).href;
  let glbPart = 0;
  let others = 0;
  const otherCount = 2 + LIGHTMAPPED.length;
  const report = () => onProgress(glbPart * 0.6 + (others / otherCount) * 0.4);
  const draco = new DRACOLoader(manager).setDecoderPath(new URL("../vendor/three/draco/", import.meta.url).href);
  const gltfLoader = new GLTFLoader(manager).setDRACOLoader(draco);
  const texLoader = new THREE.TextureLoader(manager);
  const loadTex = (name) => new Promise((res) =>
    texLoader.load(assetUrl(name), (t) => { others++; report(); res(t); }, undefined, () => { others++; report(); res(null); }));

  const [gltf, sky, env, ...lmList] = await Promise.all([
    new Promise((res, rej) =>
      gltfLoader.load(new URL("../assets/world/world.glb", import.meta.url).href, res,
        (e) => { if (e.total) { glbPart = e.loaded / e.total; report(); } }, rej)),
    new Promise((res) =>
      texLoader.load(new URL("../assets/world/sky.webp", import.meta.url).href,
        (t) => { others++; report(); res(t); }, undefined, () => { others++; report(); res(null); })),
    new Promise((res) =>
      new HDRLoader(manager).load(new URL("../assets/world/env.hdr", import.meta.url).href,
        (t) => { others++; report(); res(t); }, undefined, () => { others++; report(); res(null); })),
    ...LIGHTMAPPED.map((name) => loadTex(`lm/${name}.webp`)),
  ]);
  glbPart = 1;
  report();
  draco.dispose();

  if (sky) {
    sky.mapping = THREE.EquirectangularReflectionMapping;
    sky.colorSpace = THREE.SRGBColorSpace;
    scene.background = sky;
    scene.backgroundIntensity = 0.9;
  }
  if (env) {
    env.mapping = THREE.EquirectangularReflectionMapping;
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromEquirectangular(env).texture;
    scene.environmentIntensity = 1.0;
    env.dispose();
    pmrem.dispose();
  }
  const lightmaps = {};
  LIGHTMAPPED.forEach((name, i) => {
    const t = lmList[i];
    if (!t) return;
    t.flipY = false;
    t.colorSpace = THREE.SRGBColorSpace;
    t.channel = 1;
    t.anisotropy = 4;
    lightmaps[name] = t;
  });

  const root = gltf.scene;
  scene.add(root);
  root.updateMatrixWorld(true);

  // ---- materials ----
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  glowMat.color.setScalar(1.7); // brighter than this and the film curve bleaches neon to white
  const waterMat = new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vWorld;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; varying vec2 vUv; varying vec3 vWorld;
      void main() {
        float fall = smoothstep(-1.0, -3.5, vWorld.y);
        float speed = mix(0.9, 3.2, fall);
        float flow = vUv.y * mix(26.0, 9.0, fall) - uTime * speed;
        float streak = sin(vUv.x * 15.0 + sin(flow) * 1.8) * 0.5 + 0.5;
        float foam = smoothstep(0.72, 1.0, sin(flow * 2.0 + vUv.x * 7.0) * 0.5 + 0.5);
        vec3 deep = vec3(0.07, 0.36, 0.72);
        vec3 light = vec3(0.42, 0.86, 1.0);
        vec3 col = mix(deep, light, streak * 0.45 + foam * 0.7);
        col += vec3(0.6, 0.9, 1.0) * foam * fall * 0.5;
        float alpha = mix(0.9, 0.0, smoothstep(-5.0, -17.5, vWorld.y));
        gl_FragColor = vec4(col * 1.15, alpha);
      }`,
  });

  const villages = {};
  const pickables = [];
  const spinners = [];
  const floaters = [];
  const clouds = [];
  const screens = {};
  let satellite = null;
  let dimmed = null; // village whose 3D glass is covered by its HTML screen
  let islandTop = null;

  // the object directly under the model root that a mesh belongs to
  const topName = (o) => {
    while (o.parent && o.parent !== root) o = o.parent;
    return o.name;
  };
  // baked materials: lightmap supplies all diffuse light, the environment only adds reflections
  const bakedChunk = THREE.ShaderChunk.lights_fragment_maps.replace("iblIrradiance += getIBLIrradiance( geometryNormal );", "");
  const bakedMats = new Map();
  const ENV_BY_CLASS = { M_plastic: 1.0, M_metal: 1.2, M_veneer: 0.9, M_paint: 0.5 };
  const bakedMaterial = (src, top) => {
    const key = `${src.uuid}:${top}`;
    if (!bakedMats.has(key)) {
      const m = src.clone();
      m.lightMap = lightmaps[top];
      m.lightMapIntensity = LIGHT_RANGE * Math.PI;
      m.envMapIntensity = ENV_BY_CLASS[src.name] ?? 0.35;
      if (m.normalScale && src.name === "M_grass") m.normalScale.setScalar(1.3);
      m.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace("#include <lights_fragment_maps>", bakedChunk);
      };
      m.customProgramCacheKey = () => "baked";
      bakedMats.set(key, m);
    }
    return bakedMats.get(key);
  };

  root.traverse((o) => {
    if (!o.isMesh) return;
    const mat = o.material?.name || "";
    const top = topName(o);
    if (mat === "M_glow") {
      o.material = glowMat;
    } else if (mat === "M_water") {
      o.material = waterMat;
    } else if (mat === "M_cloud") {
      o.material.roughness = 1;
      o.material.emissive = new THREE.Color("#8d84c8");
      o.material.emissiveIntensity = 0.5;
    } else if (!mat.startsWith("M_screen_") && lightmaps[top]) {
      o.material = bakedMaterial(o.material, top);
    }
    if (top === "Island_Top") islandTop = o;
    if (/^(Device|Village|Screen|Island_Top)/.test(top)) pickables.push(o);
  });

  for (const o of root.children.slice()) {
    if (o.name.startsWith("Spin_")) spinners.push(o);
    else if (/^Float_\d+$/.test(o.name)) floaters.push({ o, y: o.position.y, p: Math.random() * 6.28, r: o.rotation.y });
    else if (o.name.startsWith("Cloud_")) clouds.push(o);
    else if (o.name === "Orbit_Satellite") satellite = o;
  }
  const cloudRing = new THREE.Group();
  scene.add(cloudRing);
  clouds.forEach((c) => cloudRing.attach(c));

  // ---- villages: screen rectangle, label anchor, idle screen picture ----
  for (const id of VILLAGE_IDS) {
    const mesh = root.getObjectByName(`Screen_${id}`);
    const anchorObj = root.getObjectByName(`Anchor_${id}`);
    const pos = mesh.geometry.attributes.position;
    const uv = mesh.geometry.attributes.uv;
    const c = {};
    for (let i = 0; i < pos.count; i++) {
      const p = new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      const key = (uv.getY(i) < 0.5 ? "t" : "b") + (uv.getX(i) < 0.5 ? "l" : "r");
      c[key] = p;
    }
    const center = new THREE.Vector3().add(c.tl).add(c.tr).add(c.br).add(c.bl).multiplyScalar(0.25);
    const right = c.tr.clone().sub(c.tl).normalize();
    const up = c.tl.clone().sub(c.bl).normalize();
    const normal = new THREE.Vector3().crossVectors(right, up).normalize();
    const w = c.tr.distanceTo(c.tl);
    const h = c.tl.distanceTo(c.bl);

    const cv = document.createElement("canvas");
    cv.width = 512;
    cv.height = Math.round((512 * h) / w);
    const tex = new THREE.CanvasTexture(cv);
    tex.flipY = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const lit = id === "tools" ? 0.95 : 1.5;
    mesh.material = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
    mesh.material.color.setScalar(lit);
    screens[id] = { cv, ctx: cv.getContext("2d"), tex, mesh, lit, dim: 0 };

    const anchor = anchorObj.getWorldPosition(new THREE.Vector3());
    const marker = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42, 0),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(VILLAGE_COLORS[id]).multiplyScalar(1.9), toneMapped: false }),
    );
    marker.position.copy(anchor);
    marker.scale.set(1, 1.5, 1);
    scene.add(marker);

    const ground = new THREE.Vector3(anchor.x, 0.35, anchor.z);
    villages[id] = {
      id, anchor, marker, ground, hover: 0,
      screen: { corners: [c.tl, c.tr, c.br, c.bl], center, right, up, normal, w, h, aspect: w / h },
    };
  }

  const redrawScreens = (t) => {
    for (const id of VILLAGE_IDS) {
      const s = screens[id];
      s.ctx.setTransform(1, 0, 0, 1, 0, 0);
      drawScreen(id, s.ctx, s.cv.width, s.cv.height, t);
      if (id !== "tools") {   // picture noise; the LCD stays clean
        for (let i = 0; i < 260; i++) {
          s.ctx.fillStyle = i % 2 ? "rgba(255,255,255,.16)" : "rgba(0,0,0,.2)";
          s.ctx.fillRect(Math.random() * s.cv.width, Math.random() * s.cv.height, 2, 2);
        }
      }
      s.tex.needsUpdate = true;
    }
  };
  redrawScreens(0);
  document.fonts?.ready.then(() => redrawScreens(0));

  // ---- twinkling stars ----
  {
    const n = 1400;
    const p = new Float32Array(n * 3);
    const a = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(900);
      p.set([v.x, v.y, v.z], i * 3);
      a.set([Math.random() * 6.28, 1.2 + Math.pow(Math.random(), 3) * 3.2], i * 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    g.setAttribute("seed", new THREE.BufferAttribute(a, 2));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uPx: { value: pixelRatio } },
      vertexShader: /* glsl */ `
        attribute vec2 seed; uniform float uTime; uniform float uPx; varying float vA;
        void main() {
          vA = 0.55 + 0.45 * sin(uTime * (0.6 + fract(seed.x) * 1.8) + seed.x * 7.0);
          gl_PointSize = seed.y * uPx;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          gl_FragColor = vec4(vec3(1.0, 0.96, 0.9) * 1.6, smoothstep(0.5, 0.0, d) * vA);
        }`,
    });
    const stars = new THREE.Points(g, m);
    stars.frustumCulled = false;
    stars.userData.mat = m;
    scene.add(stars);
    scene.userData.stars = m;
  }

  // ---- mist where the waterfall dissolves, fireflies over the island ----
  const sprites = [];
  {
    const dot = document.createElement("canvas");
    dot.width = dot.height = 64;
    const dctx = dot.getContext("2d");
    const grad = dctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    dctx.fillStyle = grad;
    dctx.fillRect(0, 0, 64, 64);
    const dotTex = new THREE.CanvasTexture(dot);
    const mistAt = root.getObjectByName("Anchor_mist")?.getWorldPosition(new THREE.Vector3());
    const make = (color, opacity) => new THREE.Sprite(new THREE.SpriteMaterial({
      map: dotTex, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    }));
    if (mistAt) {
      for (let i = 0; i < 14; i++) {
        const s = make("#9fdcff", 0.2);
        s.userData = { kind: "mist", base: mistAt.clone().add(new THREE.Vector3(0, 4, 0)), p: Math.random() };
        sprites.push(s);
        scene.add(s);
      }
    }
    for (let i = 0; i < 46; i++) {
      const s = make(i % 3 ? "#ffe9a0" : "#aef7ff", 0.9);
      const a = Math.random() * 6.28;
      const r = 3 + Math.random() * 15;
      s.userData = { kind: "fly", base: new THREE.Vector3(Math.cos(a) * r, 1.6 + Math.random() * 3.2, Math.sin(a) * r), p: Math.random() * 6.28, sp: 0.4 + Math.random() };
      s.scale.setScalar(0.22);
      sprites.push(s);
      scene.add(s);
    }
  }

  // ---- post-processing ----
  const size = new THREE.Vector2(1, 1);
  const makeTarget = (samples) => {
    const t = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples });
    t.depthTexture = new THREE.DepthTexture(1, 1); // read by the depth-of-field pass
    return t;
  };
  const composer = new EffectComposer(renderer, makeTarget(TIERS[tier].msaa));
  composer.addPass(new RenderPass(scene, camera));

  // Depth of field: the island reads as a photographed miniature. One 16-tap pass
  // that reuses the depth the scene already rendered.
  class DofPass extends Pass {
    constructor() {
      super();
      this.uniforms = {
        tColor: { value: null }, tDepth: { value: null },
        focus: { value: 70 }, aperture: { value: 0.00006 }, maxblur: { value: 0.006 },
        cameraNear: { value: 0.3 }, cameraFar: { value: 2500 }, aspect: { value: 1 },
      };
      this.material = new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `
          #include <packing>
          uniform sampler2D tColor; uniform sampler2D tDepth;
          uniform float focus, aperture, maxblur, cameraNear, cameraFar, aspect;
          varying vec2 vUv;
          void main() {
            float dist = - perspectiveDepthToViewZ(texture2D(tDepth, vUv).x, cameraNear, cameraFar);
            // the far sky stays crisp
            float r = dist > 240.0 ? 0.0 : min(abs(dist - focus) * aperture, maxblur);
            vec4 col = texture2D(tColor, vUv);
            if (r > 0.0005) {
              vec2 asp = vec2(1.0, aspect);
              for (int i = 0; i < 16; i++) {
                float fi = float(i) + 0.5;
                float a = fi * 2.39996323;
                col += texture2D(tColor, vUv + vec2(cos(a), sin(a)) * sqrt(fi / 16.0) * r * asp);
              }
              col /= 17.0;
            }
            gl_FragColor = col;
          }`,
      });
      this.quad = new FullScreenQuad(this.material);
    }
    render(r, writeBuffer, readBuffer) {
      this.uniforms.tColor.value = readBuffer.texture;
      this.uniforms.tDepth.value = readBuffer.depthTexture;
      this.uniforms.cameraNear.value = camera.near;
      this.uniforms.cameraFar.value = camera.far;
      this.uniforms.aspect.value = camera.aspect;
      r.setRenderTarget(this.renderToScreen ? null : writeBuffer);
      this.quad.render(r);
    }
  }
  const bokeh = new DofPass();
  composer.addPass(bokeh);
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.36, 0.7, 0.98);
  composer.addPass(bloom);
  // final pass: tone mapping, then a light film grade and lens vignette in the same shader
  const output = new OutputPass();
  output.material.fragmentShader = output.material.fragmentShader.replace(/\}\s*$/, `
      vec3 graded = mix(vec3(dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722))), gl_FragColor.rgb, 1.15);
      graded = (graded - 0.5) * 1.12 + 0.5;
      vec2 vq = (vUv - vec2(0.5, 0.54)) * vec2(1.0, 1.12);
      graded *= 1.0 - 0.5 * smoothstep(0.42, 0.98, length(vq));
      gl_FragColor.rgb = clamp(graded, 0.0, 1.0);
    }`);
  composer.addPass(output);

  function applyTier() {
    const t = TIERS[tier];
    bokeh.enabled = t.dof;
    bloom.enabled = t.bloom;
    if (composer.renderTarget1.samples !== t.msaa) composer.reset(makeTarget(t.msaa));
    pixelRatio = Math.min(window.devicePixelRatio || 1, t.px);
  }
  applyTier();

  // ---- camera rig ----
  const orbit = { theta: -0.62, phi: DEFAULT_PHI, zoom: 1, vTheta: 0, radius: 60, auto: !reducedMotion };
  const view = { shift: 0, shiftTarget: 0, y: 0, yTarget: 0 };
  const pose = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
  const pointer = { x: 0, y: 0 };
  const parallax = { x: 0, y: 0 };
  const state = { mode: "world", target: null, progress: 1, flight: null };
  let layoutFor = () => ({ cx: size.x / 2, cy: size.y / 2, w: 100, h: 75, immersive: false });
  let introShift = 0;
  let introShiftY = 0;
  let fitScale = 1;
  // While the intro film hands over to the live island, the page pins the camera to the
  // film camera's pose and lens (state.mode "film"); see world/intro.js and main.js.
  const film = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), fov: FOV };

  const tmpM = new THREE.Matrix4();
  const tmpV = new THREE.Vector3();

  function orbitRadius() {
    const aspect = size.x / size.y;
    const half = THREE.MathUtils.degToRad(FOV / 2);
    const hHalf = Math.atan(Math.tan(half) * aspect);
    const fitW = (aspect < 1 ? 23.5 : 36) / Math.tan(hHalf);
    return Math.max(74, fitW) * fitScale * orbit.zoom;
  }

  // Frame the island inside a band of the window: its signs stay below topPx (the title
  // block), its grassy edge above rimPx (the village buttons) and the rock tip above tipPx.
  // Works for every rotation, because the signs are tested all the way round.
  const fitCam = new THREE.PerspectiveCamera(FOV, 1, 0.3, 2500);
  const fitPoint = new THREE.Vector3();
  function fitIsland(topPx, rimPx, tipPx) {
    let signR = 0;
    let signY = 0;
    for (const id of VILLAGE_IDS) {
      const a = villages[id].anchor;
      signR = Math.max(signR, Math.hypot(a.x, a.z));
      signY = Math.max(signY, a.y + 0.35);
    }
    const py = (x, y, z) => (-fitPoint.set(x, y, z).project(fitCam).y * 0.5 + 0.5) * size.y;
    const zoom = orbit.zoom;
    orbit.zoom = 1;
    fitScale = 1;
    let shift = 0;
    for (let pass = 0; pass < 5; pass++) {
      const r = orbitRadius();
      fitCam.aspect = size.x / size.y;
      fitCam.updateProjectionMatrix();
      fitCam.position.set(0, Math.cos(DEFAULT_PHI) * r, Math.sin(DEFAULT_PHI) * r).add(ORBIT_TARGET);
      fitCam.lookAt(ORBIT_TARGET);
      fitCam.updateMatrixWorld();
      let top = Infinity;
      let rim = -Infinity;
      for (let i = 0; i < 32; i++) {
        const a = (i / 32) * Math.PI * 2;
        top = Math.min(top, py(Math.cos(a) * signR, signY, Math.sin(a) * signR));
        rim = Math.max(rim, py(Math.cos(a) * 21.5, 0, Math.sin(a) * 21.5));
      }
      const tip = py(1.4, -25, 0.8);
      const over = Math.max((rim - top) / Math.max(60, rimPx - topPx), (tip - top) / Math.max(60, tipPx - topPx));
      if (over > 1.001 && pass < 4) {
        fitScale *= over * 1.01;   // too tall for the band: step the camera back
        continue;
      }
      const slack = Math.max(0, Math.min(rimPx - topPx - (rim - top), tipPx - topPx - (tip - top)));
      shift = topPx - top + slack * 0.5;
      break;
    }
    orbit.zoom = zoom;
    introShift = 0;
    introShiftY = shift / size.y;
  }

  function orbitPose(out) {
    const r = (orbit.radius = orbitRadius());
    const sp = Math.sin(orbit.phi);
    out.pos.set(Math.sin(orbit.theta) * sp * r, Math.cos(orbit.phi) * r, Math.cos(orbit.theta) * sp * r).add(ORBIT_TARGET);
    tmpM.lookAt(out.pos, ORBIT_TARGET, THREE.Object3D.DEFAULT_UP);
    out.quat.setFromRotationMatrix(tmpM);
    return out;
  }

  function devicePose(id, out) {
    const s = villages[id].screen;
    const L = layoutFor(id);
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const d = (s.h * size.y) / (2 * tanHalf * L.h);
    const upp = (2 * d * tanHalf) / size.y; // world units per CSS pixel at the screen
    out.pos.copy(s.center).addScaledVector(s.normal, d)
      .addScaledVector(s.right, -(L.cx - size.x / 2) * upp)
      .addScaledVector(s.up, (L.cy - size.y / 2) * upp);
    tmpM.makeBasis(s.right, s.up, s.normal);
    out.quat.setFromRotationMatrix(tmpM);
    return out;
  }

  const from = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
  const to = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };

  function goTo(id, { instant = false, duration: fixedDuration = 0, lift: fixedLift = null } = {}) {
    if (state.flight) state.flight.resolve(false);
    from.pos.copy(camera.position);
    from.quat.copy(camera.quaternion);
    const previous = state.target;
    state.target = id;
    state.mode = "flying";
    state.progress = 0;
    if (!id && previous) {
      // come back out on the side of the island we were just visiting
      const g = villages[previous].ground;
      orbit.theta = Math.atan2(g.x, g.z);
      orbit.vTheta = 0;
    }
    const dist = from.pos.distanceTo((id ? devicePose(id, to) : orbitPose(to)).pos);
    const duration = instant || reducedMotion ? 0.001 : fixedDuration || clamp(1.5 + dist * 0.016, 1.7, 2.6);
    const lift = fixedLift ?? (previous && id ? clamp(dist * 0.42, 3, 13) : clamp(dist * 0.07, 0, 5));
    return new Promise((resolve) => {
      state.flight = { t: 0, duration, lift, resolve, fromFov: camera.fov };
    });
  }

  function updateCamera(dt) {
    view.shiftTarget = state.target ? 0 : introShift;
    view.yTarget = state.target ? 0 : introShiftY;
    let fov = FOV;
    if (state.mode === "film") {
      pose.pos.copy(film.pos);
      pose.quat.copy(film.quat);
      fov = film.fov;
      view.shift = view.shiftTarget = 0;   // the film frames the island its own way
      view.y = view.yTarget = 0;
    } else if (state.mode === "world") {
      if (orbit.auto && !dragging) orbit.theta += dt * 0.035;
      orbit.theta += orbit.vTheta * dt;
      orbit.vTheta *= Math.exp(-dt * 3.2);
      orbitPose(pose);
    } else if (state.mode === "flying") {
      const f = state.flight;
      f.t += dt / f.duration;
      const e = ease(clamp(f.t, 0, 1));
      state.progress = clamp(f.t, 0, 1);
      state.target ? devicePose(state.target, to) : orbitPose(to);
      pose.pos.lerpVectors(from.pos, to.pos, e);
      pose.pos.y += Math.sin(Math.PI * e) * f.lift;
      pose.quat.slerpQuaternions(from.quat, to.quat, e);
      fov = f.fromFov + (FOV - f.fromFov) * e;
      if (f.t >= 1) {
        state.mode = state.target ? "screen" : "world";
        state.flight = null;
        state.progress = 1;
        f.resolve(true);
      }
    } else {
      devicePose(state.target, pose);
    }

    camera.position.copy(pose.pos);
    camera.quaternion.copy(pose.quat);
    if (Math.abs(camera.fov - fov) > 1e-4) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }

    // gentle parallax while sitting in front of a screen
    const want = state.mode === "screen" && !reducedMotion && !coarse && !layoutFor(state.target).immersive ? 1 : 0;
    parallax.x += (pointer.x * want - parallax.x) * Math.min(1, dt * 4);
    parallax.y += (pointer.y * want - parallax.y) * Math.min(1, dt * 4);
    if (state.target && (Math.abs(parallax.x) > 1e-4 || Math.abs(parallax.y) > 1e-4)) {
      const s = villages[state.target].screen;
      const q = new THREE.Quaternion().setFromAxisAngle(s.up, -parallax.x * 0.035)
        .multiply(new THREE.Quaternion().setFromAxisAngle(s.right, parallax.y * 0.02));
      camera.position.sub(s.center).applyQuaternion(q).add(s.center);
      camera.quaternion.premultiply(q);
    }

    // focus: on the island centre from afar, on the glass when visiting a device
    const focusPoint = state.target ? villages[state.target].screen.center : ORBIT_TARGET;
    const wantFocus = camera.position.distanceTo(focusPoint) * (state.target ? 1 : 0.94);
    const wantAperture = THREE.MathUtils.clamp(0.0045 / Math.max(wantFocus, 1), 0.00006, 0.0008);
    bokeh.uniforms.focus.value += (wantFocus - bokeh.uniforms.focus.value) * Math.min(1, dt * 6);
    bokeh.uniforms.aperture.value += (wantAperture - bokeh.uniforms.aperture.value) * Math.min(1, dt * 4);

    view.shift += (view.shiftTarget - view.shift) * Math.min(1, dt * 2.6);
    view.y += (view.yTarget - view.y) * Math.min(1, dt * 2.6);
    if (Math.abs(view.shift) > 1e-3 || Math.abs(view.y) > 1e-3) {
      camera.setViewOffset(size.x, size.y, -view.shift * size.x, -view.y * size.y, size.x, size.y);
    } else if (camera.view) {
      camera.clearViewOffset();
    }
    camera.updateMatrixWorld();
  }

  // ---- pointer: orbit, zoom, hover, pick ----
  let dragging = false;
  let moved = 0;
  let downAt = 0;
  const active = new Map();
  let pinch = 0;
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let hoverId = null;
  let onPick = () => {};
  let onHover = () => {};

  function pick(clientX, clientY) {
    ndc.set((clientX / size.x) * 2 - 1, -(clientY / size.y) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(pickables, false)[0];
    if (!hit) return null;
    const m = /^(?:Device|Village|Screen)_([a-z]+)/.exec(topName(hit.object));
    if (m) return m[1];
    let best = null;
    let bestD = 7.2;
    for (const id of VILLAGE_IDS) {
      const g = villages[id].ground;
      const d = Math.hypot(hit.point.x - g.x, hit.point.z - g.z);
      if (d < bestD) { bestD = d; best = id; }
    }
    return best;
  }

  function setHover(id) {
    if (id === hoverId) return;
    hoverId = id;
    canvas.style.cursor = id ? "pointer" : "";
    onHover(id);
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (state.mode !== "world") return;
    active.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvas.setPointerCapture(e.pointerId);
    dragging = true;
    moved = 0;
    downAt = performance.now();
    orbit.auto = false;
    orbit.vTheta = 0;
    pinch = 0;
  });
  canvas.addEventListener("pointermove", (e) => {
    pointer.x = (e.clientX / size.x) * 2 - 1;
    pointer.y = (e.clientY / size.y) * 2 - 1;
    if (state.mode !== "world") return;
    const prev = active.get(e.pointerId);
    if (prev && dragging) {
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      active.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (active.size >= 2) {
        const [a, b] = [...active.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) orbit.zoom = clamp(orbit.zoom * (pinch / d), 0.5, 1.35);
        pinch = d;
        moved += 10;
        return;
      }
      moved += Math.abs(dx) + Math.abs(dy);
      const k = 0.0052;
      orbit.theta -= dx * k;
      orbit.vTheta = (-dx * k) / Math.max(0.008, 1 / 60);
      orbit.phi = clamp(orbit.phi - dy * k * 0.7, 0.62, 1.42);
      canvas.style.cursor = "grabbing";
    } else if (e.pointerType === "mouse") {
      setHover(pick(e.clientX, e.clientY));
    }
  });
  const release = (e) => {
    const wasDown = active.has(e.pointerId);
    active.delete(e.pointerId);
    if (!active.size) dragging = false;
    pinch = 0;
    if (state.mode !== "world" || !wasDown) return;
    canvas.style.cursor = hoverId ? "pointer" : "";
    if (e.type === "pointerup" && moved < 7 && performance.now() - downAt < 500) {
      const id = pick(e.clientX, e.clientY);
      if (id) onPick(id);
    }
  };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
  canvas.addEventListener("pointerleave", () => setHover(null));
  canvas.addEventListener("wheel", (e) => {
    if (state.mode !== "world") return;
    e.preventDefault();
    orbit.auto = false;
    orbit.zoom = clamp(orbit.zoom * Math.exp(e.deltaY * 0.0011), 0.5, 1.35);
  }, { passive: false });
  window.addEventListener("pointermove", (e) => {
    pointer.x = (e.clientX / size.x) * 2 - 1;
    pointer.y = (e.clientY / size.y) * 2 - 1;
  }, { passive: true });

  // ---- sizing ----
  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    size.set(w, h);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(pixelRatio);
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    scene.userData.stars.uniforms.uPx.value = pixelRatio;
  }
  resize();
  window.addEventListener("resize", resize);

  // ---- per-frame ----
  const frameCbs = [];
  const timer = new THREE.Timer();
  timer.connect(document);
  let elapsed = 0;
  let lastScreenDraw = 0;
  let frames = 0;
  let spent = 0;
  let lastAvg = 0;
  let adapting = true;
  let running = true;
  let raf = 0;
  let tick = 0;

  function animate(dt) {
    elapsed += dt;
    waterMat.uniforms.uTime.value = elapsed;
    scene.userData.stars.uniforms.uTime.value = elapsed;
    for (const s of spinners) s.rotation.z += dt * 0.9;
    for (const f of floaters) {
      f.o.position.y = f.y + Math.sin(elapsed * 0.45 + f.p) * 0.55;
      f.o.rotation.y = f.r + Math.sin(elapsed * 0.12 + f.p) * 0.25;
    }
    cloudRing.rotation.y = elapsed * 0.012;
    if (satellite) {
      const a = elapsed * 0.11;
      satellite.position.set(Math.cos(a) * 33, 15 + Math.sin(a * 2) * 5, Math.sin(a) * 33);
      satellite.rotation.y = -a;
      satellite.rotation.z = 0.3;
    }
    for (const id of VILLAGE_IDS) {
      const v = villages[id];
      const want = hoverId === id && state.mode === "world" ? 1 : 0;
      v.hover += (want - v.hover) * Math.min(1, dt * 8);
      const hidden = state.target ? 1 : 0;
      v.markerFade = (v.markerFade ?? 0) + (hidden - (v.markerFade ?? 0)) * Math.min(1, dt * 5);
      const s = (1 + v.hover * 0.6) * (1 - v.markerFade);
      v.marker.visible = s > 0.02;
      v.marker.scale.set(s, s * 1.5, s);
      v.marker.position.y = v.anchor.y + Math.sin(elapsed * 1.6 + v.anchor.x) * 0.28;
      v.marker.rotation.y = elapsed * 0.9;
      const sc = screens[id];
      sc.dim += ((dimmed === id ? 1 : 0) - sc.dim) * Math.min(1, dt * 9);
      sc.mesh.material.color.setScalar(sc.lit * (1 + v.hover * 0.35) * (1 - sc.dim * 0.95));
    }
    for (const s of sprites) {
      const u = s.userData;
      if (u.kind === "mist") {
        u.p = (u.p + dt * 0.16) % 1;
        s.position.set(u.base.x + Math.sin(u.p * 20 + u.base.z) * 1.2, u.base.y - u.p * 7, u.base.z + Math.cos(u.p * 17) * 1.2);
        s.scale.setScalar(2 + u.p * 5);
        s.material.opacity = 0.22 * Math.sin(Math.PI * u.p);
      } else {
        s.position.set(
          u.base.x + Math.sin(elapsed * 0.3 * u.sp + u.p) * 1.2,
          u.base.y + Math.sin(elapsed * 0.5 * u.sp + u.p * 2) * 0.6,
          u.base.z + Math.cos(elapsed * 0.27 * u.sp + u.p) * 1.2,
        );
        s.material.opacity = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(elapsed * 1.7 * u.sp + u.p * 5));
      }
    }
    if (elapsed - lastScreenDraw > 0.3 && state.mode !== "screen") {
      lastScreenDraw = elapsed;
      redrawScreens(elapsed);
    }
  }

  function loop() {
    raf = 0;
    if (!running) return;
    raf = requestAnimationFrame(loop);
    timer.update();
    const rawDt = timer.getDelta();
    const dt = Math.min(rawDt, 0.1);
    animate(reducedMotion ? dt * 0.35 : dt);
    updateCamera(dt);
    for (const cb of frameCbs) cb(dt, elapsed);
    bloom.strength += ((state.target ? 0.2 : 0.34) - bloom.strength) * Math.min(1, dt * 3);
    // behind an open screen the scene is mostly hidden: draw it at half rate
    tick++;
    if (state.mode === "screen" && tick % 2 && Math.abs(parallax.x - pointer.x) < 0.02) return;
    composer.render(dt);

    // step quality down while the device cannot keep up (never back up, to avoid flicker)
    if (quality === "auto" && adapting && rawDt < 0.25) {
      frames++;
      if (frames > 30) spent += rawDt;           // skip the first frames: shaders are still compiling
      if (frames === 120) {
        const avg = spent / 90;
        if (lastAvg && avg > lastAvg * 0.92) {
          // the last step did not help (the screen itself may refresh slowly): undo it and stop
          tier = Math.max(0, tier - 1);
          adapting = false;
          applyTier();
          resize();
        } else if (avg > 1 / 44 && tier < TIERS.length - 1) {
          lastAvg = avg;
          tier++;
          applyTier();
          resize();
        } else {
          adapting = avg > 1 / 44 ? false : adapting;
          lastAvg = 0;
        }
        frames = 0;
        spent = 0;
      }
    }
  }

  // ---- projection helpers for the HTML layer ----
  function toScreen(v, out = {}) {
    tmpV.copy(v).project(camera);
    out.x = (tmpV.x * 0.5 + 0.5) * size.x;
    out.y = (-tmpV.y * 0.5 + 0.5) * size.y;
    out.visible = tmpV.z < 1;
    out.depth = tmpV.z;   // smaller is nearer to the camera
    return out;
  }

  return {
    villages,
    state,
    size,
    start() { running = true; timer.reset(); if (!raf) loop(); },
    stop() { running = false; },
    /** Stop drawing while something covers the whole view (the intro film), and carry on after. */
    setPaused(paused) {
      if (running === !paused) return;
      running = !paused;
      if (running && !raf) loop();
    },
    /** Pin the camera to a pose from the intro film: position, look-at point, vertical field of view. */
    filmCamera(position, target, fov) {
      film.pos.fromArray(position);
      tmpM.lookAt(film.pos, tmpV.fromArray(target), THREE.Object3D.DEFAULT_UP);
      film.quat.setFromRotationMatrix(tmpM);
      film.fov = fov;
      if (state.flight) { state.flight.resolve(false); state.flight = null; }
      state.mode = "film";
      state.target = null;
      state.progress = 1;
    },
    /** Ease from the film's last pose to the normal island view, on the side the film ended on. */
    leaveFilm(duration = 3.2) {
      orbit.theta = Math.atan2(camera.position.x, camera.position.z);
      orbit.phi = DEFAULT_PHI;
      orbit.zoom = 1;
      orbit.vTheta = 0;
      orbit.auto = !reducedMotion;
      return goTo(null, { duration, lift: 0 });
    },
    /** A point in the world, as window coordinates. */
    project(x, y, z, out) { return toScreen(tmpV.set(x, y, z), out); },
    /** A thin ring of light lying flat around a point; the intro's tags ride on it. */
    addRing(centre, radius) {
      const points = Array.from({ length: 192 }, (_, i) => {
        const a = (i / 192) * Math.PI * 2;
        return new THREE.Vector3(centre[0] + Math.cos(a) * radius, centre[1], centre[2] + Math.sin(a) * radius);
      });
      const material = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
      const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points), material);
      ring.visible = false;
      scene.add(ring);
      return {
        setOpacity(v) { material.opacity = v; ring.visible = v > 0.004; },
        remove() { scene.remove(ring); ring.geometry.dispose(); material.dispose(); },
      };
    },
    goTo,
    onFrame(cb) { frameCbs.push(cb); },
    onPick(cb) { onPick = cb; },
    onHover(cb) { onHover = cb; },
    setHover,
    setDimmed(id) { dimmed = id; },
    setLayout(fn) { layoutFor = fn; },
    fitIsland,
    labelPoint(id, out) { return toScreen(villages[id].marker.position, out); },
    screenCorners(id) { return villages[id].screen.corners.map((c) => toScreen(c)); },
    /** Fly in from far away when the page first opens. */
    openingShot() {
      orbit.theta = -1.5;
      orbitPose(pose);
      camera.position.copy(pose.pos).multiplyScalar(2.3).add(new THREE.Vector3(0, -26, 0));
      camera.quaternion.copy(pose.quat);
      orbit.theta = -0.62;
      return goTo(null);
    },
    snapshotPose() { orbitPose(pose); camera.position.copy(pose.pos); camera.quaternion.copy(pose.quat); },
    render() { composer.render(0); },
    get tier() { return tier; },
    /** Force a quality tier (0 best). Stops automatic adjustment. */
    setTier(n) { tier = Math.max(0, Math.min(TIERS.length - 1, n)); adapting = false; applyTier(); resize(); },
  };
}
