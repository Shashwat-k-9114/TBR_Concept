/* The Believing Room: the venue, played live.
   The venue (auditorium, stage, panel desk, cine camera rig, hall of fame, foyer doors) was built in Blender
   and exported as glTF. This file lights it, dresses it, runs the curtain, and flies the scripted camera. */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { createCurtain } from "./curtain.js";
import { createEmblem, drawOfferLetter, drawCertificate, drawFeedback, drawPlate, createLed, createMonitorOverlay, drawPartnerPlate, drawCV } from "./props.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (v) => { v = clamp01(v); return v * v * (3 - 2 * v); };
const ease = (t) => { const v = clamp01((t - 0.12) / 0.76); return v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2; };

/* ------------------------------------------------------------------ the shot list (see SCRIPT.md) */
const L = (o) => ({ house: 0.15, stage: 0, follow: 0, followAt: 1, spec: 0, gal: 0, foot: 0, led: 1, haze: 1, exposure: 1, ...o });
export const SHOTS = [
  { id: "cold-open", pos: V(0, 2.75, 10.5), look: V(0, 4.25, -5.6), fov: 38, light: L({ house: 0.3, follow: 0.34, followAt: 0, foot: 1 }) },
  { id: "curtain-up", pos: V(0, 2.55, 5.2), look: V(0, 3.9, -9), fov: 42, light: L({ house: 0.1, stage: 1, follow: 0.6, followAt: 1, foot: 0.3 }) },
  { id: "rolling", pos: V(-0.66, 2.0, 5.25), look: V(-0.04, 1.62, 3.3), fov: 38, via: V(-1.6, 2.4, 6.2), light: L({ house: 0.1, stage: 1, follow: 0.8 }) },
  { id: "the-house", pos: V(10.2, 8.2, 14.2), look: V(-1, 0.6, 1), fov: 46, via: V(4.5, 5.5, 10), light: L({ house: 1, stage: 0.8, follow: 0.4, exposure: 1.05 }) },
  { id: "the-difference", pos: V(0, 1.22, -0.88), look: V(0, 1.6, -7.6), fov: 44, via: V(3, 3.2, 3), light: L({ house: 0.12, stage: 0.6, follow: 0.55 }) },
  { id: "act-apply", pos: V(-7.3, 2.7, -9.4), look: V(1.5, 2.1, -5.2), fov: 46, via: V(-6, 6, -1), light: L({ house: 0.35, stage: 0.8, follow: 0.8 }) },
  { id: "act-stage", pos: V(0.42, 2.78, -8.5), look: V(0.1, 2.0, 6), fov: 54, light: L({ house: 0.3, stage: 0.9, follow: 0.8 }) },
  { id: "act-pitch", pos: V(1.6, 1.32, 0.9), look: V(-0.2, 2.1, -7.6), fov: 40, via: V(2.6, 2.6, -2.5), light: L({ house: 0.06, stage: 1, follow: 1 }) },
  { id: "act-verdict", pos: V(0, 2.05, 0.35), look: V(0, 1.25, -1.75), fov: 42, light: L({ house: 0.22, stage: 0.45, follow: 0.15 }) },
  { id: "your-seat", pos: V(0.35, 2.75, -8.4), look: V(0, 2.1, 6), fov: 56, via: V(1.5, 3.4, -4), light: L({ house: 0.45, stage: 0.8, follow: 0.6 }) },
  { id: "disciplines", pos: V(0, 2.5, 0.2), look: V(0, 0.75, -10.5), fov: 44, light: L({ house: 0.04, stage: 0.15, follow: 0.1, spec: 1 }) },
  { id: "hall-of-fame", pos: V(-9.2, 3.5, 7.5), look: V(-30, 3.1, 7.5), fov: 46, via: V(-5, 4.2, 5.5), light: L({ house: 0.5, stage: 0.2, gal: 1 }) },
  { id: "the-exhibits", pos: V(-15.4, 2.75, 9.9), look: V(-21.5, 2.1, 7.3), fov: 46, light: L({ house: 0.3, gal: 1 }) },
  { id: "five-doors", pos: V(0, 3.2, 6.8), look: V(0, 1.55, 16), fov: 62, via: V(-11, 3.9, 8.2), light: L({ house: 0.85, stage: 0.2, gal: 0.4 }) },
  { id: "coming-next", pos: V(0, 3.3, 6.5), look: V(0, 5.6, -14.8), fov: 34, light: L({ house: 0.1, stage: 0.25 }) },
  { id: "finale", pos: V(0, 2.5, 0.4), look: V(0, 1.7, -7.6), fov: 32, light: L({ house: 0, stage: 0.04, follow: 1.1, haze: 1.3, led: 0.0 }) },
];

export const SI = Object.fromEntries(SHOTS.map((s, i) => [s.id, i]));
// "Whose seat?": the same room from each audience's chair
export const POVS = {
  candidate: { pos: V(0.35, 2.75, -8.4), look: V(0, 2.1, 6), fov: 56 },
  recruiter: { pos: V(-0.9, 1.3, -0.62), look: V(-1.6, 2.3, -7.6), fov: 42 },
  college: { pos: V(7.8, 5.4, 14.9), look: V(-0.6, 1.3, -3.4), fov: 46 },
  sponsor: { pos: V(0, 3.3, 2.4), look: V(-3.4, 5.3, -14.8), fov: 38 },
  // the pitch practice borrows the camera from the mic scene: the panel's view of the stage and the screen
  practice: { pos: V(0, 1.95, 1.6), look: V(0, 3.3, -10), fov: 46, shot: "act-stage" },
};

/* ------------------------------------------------------------------ post */
const SanitizeShader = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
    void main(){ vec4 c = texture2D(tDiffuse, vUv);
      if (c.r != c.r || c.g != c.g || c.b != c.b) c.rgb = vec3(0.0);
      gl_FragColor = vec4(clamp(c.rgb, vec3(0.0), vec3(32.0)), 1.0); }`,
};
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uVignette: { value: 0.38 }, uGrain: { value: 0.016 }, uFlash: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uLift: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uTime, uVignette, uGrain, uFlash, uLift; uniform vec2 uRes; varying vec2 vUv;
    void main(){
      vec2 d = vUv - 0.5; float r = dot(d, d);
      // a touch of lens chromatic fringe toward the edges
      vec2 off = d * r * 0.006;
      vec3 c = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
      c *= 1.0 - uVignette * smoothstep(0.1, 0.75, r * 1.7);
      c += vec3(0.012, 0.004, 0.02) * uLift;
      float g = fract(sin(dot(vUv * uRes + fract(uTime) * 91.7, vec2(12.9898, 78.233))) * 43758.5453);
      c += (g - 0.5) * uGrain;
      c += uFlash * vec3(1.0, 0.88, 0.66);
      gl_FragColor = vec4(c, 1.0);
    }`,
};

/* volumetric beam: an additive cone that fades along its length and at its rim */
function beamMaterial(color) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color(color) }, uStrength: { value: 0 }, uTime: { value: 0 } },
    vertexShader: `varying float vY; varying vec3 vN; varying vec3 vV;
      void main(){ vY = uv.y; vec4 mv = modelViewMatrix * vec4(position,1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uStrength, uTime; varying float vY; varying vec3 vN; varying vec3 vV;
      void main(){ float rim = pow(abs(dot(vN, vV)), 1.6); float a = rim * pow(vY, 1.4) * uStrength * 0.16;
        a *= 0.85 + 0.15 * sin(vY * 40.0 - uTime * 0.8);
        gl_FragColor = vec4(uColor * a, a); }`,
  });
}


/* Merge every static mesh of the venue that shares a material (and shadow flags and vertex layout) into one mesh.
   Meshes that move, blink or are picked keep their own draw: doors live outside the venue by now, and the rest
   have unique materials or are passed in `keep`. */
function mergeStatic(root, scene, keep) {
  root.updateMatrixWorld(true);
  const groups = new Map();
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || keep.has(o) || Array.isArray(o.material) || !o.visible) return;
    const g = o.geometry;
    if (g.morphAttributes && Object.keys(g.morphAttributes).length) return;
    const attrs = Object.keys(g.attributes).sort().map((k) => `${k}:${g.attributes[k].itemSize}:${g.attributes[k].normalized}:${g.attributes[k].array.constructor.name}`).join(",");
    // keep merges local (a 16 m grid) so the camera still skips what is behind it or through a wall
    if (!g.boundingSphere) g.computeBoundingSphere();
    const c = g.boundingSphere.center.clone().applyMatrix4(o.matrixWorld);
    const cell = `${Math.floor(c.x / 16)},${Math.floor(c.y / 16)},${Math.floor(c.z / 16)}`;
    const key = `${o.material.uuid}|${o.castShadow}|${o.receiveShadow}|${!!g.index}|${attrs}|${o.renderOrder}|${cell}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(o);
  });
  let before = 0, after = 0;
  for (const list of groups.values()) {
    before += list.length;
    if (list.length < 2) { after += list.length; continue; }
    const geos = list.map((o) => {
      const g = o.geometry.clone();
      // quantised attributes (meshopt) are fine to merge as floats once baked into world space
      for (const k of Object.keys(g.attributes)) {
        const a = g.attributes[k];
        if (a.isInterleavedBufferAttribute || a.normalized || !(a.array instanceof Float32Array)) {
          const f = new Float32Array(a.count * a.itemSize);
          for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) f[i * a.itemSize + c] = a.getComponent ? a.getComponent(i, c) : a.array[i * a.itemSize + c];
          g.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize));
        }
      }
      g.applyMatrix4(o.matrixWorld);
      g.clearGroups();
      return g;
    });
    const merged = mergeGeometries(geos, false);
    if (!merged) { after += list.length; continue; }
    const m = new THREE.Mesh(merged, list[0].material);
    m.name = `merged:${list[0].material.name}`;
    m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow; m.renderOrder = list[0].renderOrder;
    scene.add(m);
    list.forEach((o) => o.removeFromParent());
    geos.forEach((g) => g.dispose());
    after += 1;
  }
  return { before, after };
}


/* ------------------------------------------------------------------ baked light
   The venue file carries the show's light cues baked into the architecture's vertices (blender/bake_lightmaps.py):
   _lm0 = house, wash, follow on the mic, follow on the emblem; _lm1 = occlusion, gallery, doors, footlights;
   _lm2 = the four coloured specials. Values are stored as sqrt(v / scale). The page mixes them with the cue levels,
   so these surfaces need no live lights at all. */
const BAKE_BASIC = new Set(["Carpet", "Velvet", "SeatVelvet", "WallJacquard", "Plaster", "PlumPaint", "BlackVelvet", "SignPlate", "Walnut"]);
const BAKE_STD = new Set(["StageFloor", "Marble", "Gold", "Brass"]);
const bakedUniform = { value: Array.from({ length: 9 }, () => new THREE.Vector3()) };
const BAKED_VERT_PARS = `attribute vec4 _lm0; attribute vec4 _lm1; attribute vec4 _lm2; uniform vec3 uK[9]; varying vec3 vBaked;`;
const BAKED_VERT = `
  vec4 la = _lm0 * _lm0; vec4 lb = _lm1 * _lm1; vec3 lc = _lm2.rgb * _lm2.rgb;
  vBaked = la.x * uK[0] + la.y * uK[1] + la.z * uK[2] + la.w * uK[3] + lb.x * uK[4] + lb.y * uK[5] + lb.z * uK[6] + lb.w * uK[7] + lc * uK[8];`;
function bakeMaterial(src, cache) {
  const base = src.name.split(".")[0];
  if (!BAKE_BASIC.has(base) && !BAKE_STD.has(base)) return null;
  if (cache.has(src.uuid)) return cache.get(src.uuid);
  let m;
  if (BAKE_BASIC.has(base)) {
    m = new THREE.MeshBasicMaterial({ name: src.name, map: src.map, color: src.color.clone(), side: src.side, transparent: src.transparent, opacity: src.opacity });
  } else {
    m = src.clone();
    // a little diffuse on the metals, so the baked spots still land on gold and brass
    if (m.metalness > 0.8) m.metalness = 0.78;
  }
  m.userData.baked = true;
  m.userData.src = src;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uK = bakedUniform;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n" + BAKED_VERT_PARS).replace("#include <begin_vertex>", "#include <begin_vertex>" + BAKED_VERT);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vBaked;");
    if (m.isMeshBasicMaterial) sh.fragmentShader = sh.fragmentShader.replace("reflectedLight.indirectDiffuse += vec3( 1.0 );", "reflectedLight.indirectDiffuse += vBaked;");
    else sh.fragmentShader = sh.fragmentShader.replace("#include <lights_fragment_maps>", "#include <lights_fragment_maps>\n\tirradiance += vBaked * PI;");
  };
  m.customProgramCacheKey = () => "baked-" + (m.isMeshBasicMaterial ? "b" : "s");
  cache.set(src.uuid, m);
  return m;
}

/* ------------------------------------------------------------------ build */
export async function createExperience(canvas, { tier, reducedMotion, base, onProgress, onFirstFrame, onDoor, onLink, onFrame }) {
  const high = tier === "high";
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", stencil: false });
  // phones: touch devices with small screens. Five full-screen passes at 1.25x was the main cost of a phone frame.
  const touch = !matchMedia("(hover: hover) and (pointer: fine)").matches;
  const phone = touch && Math.min(innerWidth, innerHeight) < 760;
  let dpr = Math.min(devicePixelRatio || 1, high ? 1.5 : phone ? 1 : 1.25);
  renderer.setPixelRatio(dpr);
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = high ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07030b);
  scene.fog = new THREE.FogExp2(0x140a1c, 0.011);
  const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.05, 120);

  const manager = new THREE.LoadingManager();
  manager.onProgress = (_u, done, total) => onProgress && onProgress(done / Math.max(total, 1));
  const texLoader = new THREE.TextureLoader(manager);
  const gltfLoader = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder);

  // environment for reflections: the theatre panorama
  const pmrem = new THREE.PMREMGenerator(renderer);
  const venuePromise = gltfLoader.loadAsync(base + "venue/venue.gltf");
  const lmPromise = fetch(base + "venue/lm.json").then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const envPromise = texLoader.loadAsync(base + "env/theatre-1k.jpg");
  const emblemImgPromise = new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = base + "logo/emblem.webp"; });
  // reflections are a nicety: if the panorama fails, the venue still opens
  const envTex = await envPromise.catch((e) => { console.warn("Environment map unavailable", e); return null; });
  if (envTex) {
    envTex.mapping = THREE.EquirectangularReflectionMapping; envTex.colorSpace = THREE.SRGBColorSpace;
    scene.environment = pmrem.fromEquirectangular(envTex).texture;
    scene.environmentIntensity = 0.32;
    envTex.dispose();
  }

  const loadTex = async (p, srgb = true, rep = 1) => {
    const t = await texLoader.loadAsync(base + p);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 8;
    return t;
  };
  const [gltf, velvet, velvetN, jacq, jacqN, emblemObj] = await Promise.all([
    venuePromise,
    loadTex("tex/velvet.webp"), loadTex("tex/velvet-n.webp", false), loadTex("tex/jacquard.webp"), loadTex("tex/jacquard-n.webp", false),
    createEmblem({ base, loader: texLoader, height: 3.2 }),
  ]);
  const emblemImg = await emblemImgPromise;

  const venue = gltf.scene;
  scene.add(venue);
  const lm = await lmPromise;
  let baked = false;
  venue.traverse((o) => { if (o.isMesh && o.geometry.attributes._lm0) baked = true; });
  baked = baked && !!lm && !/[?&]live/.test(location.search);
  // baked light replaces the shadow map: the stage's shadows are in the bake
  if (baked) renderer.shadowMap.enabled = false;
  const byName = {};
  venue.traverse((o) => { byName[o.name] = o; });
  const get = (n) => byName[n];

  /* --- dress the materials --- */
  const mats = new Map();
  venue.traverse((o) => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => mats.set(m.name, m)); });
  const velvetLike = (m, color, sheenColor, map = velvet, nmap = velvetN) => {
    const p = high
      ? new THREE.MeshPhysicalMaterial({ name: m.name, color, map, normalMap: nmap, normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.86, sheen: 1, sheenRoughness: 0.42, sheenColor })
      : new THREE.MeshStandardMaterial({ name: m.name, color: color.clone().lerp(sheenColor, 0.12), map, normalMap: nmap, normalScale: new THREE.Vector2(0.4, 0.4), roughness: 0.82 });
    return p;
  };
  const replace = new Map();
  const tint = {
    Carpet: () => velvetLike(mats.get("Carpet"), new THREE.Color(0.06, 0.012, 0.05), new THREE.Color(0.2, 0.06, 0.16)),
    Velvet: () => velvetLike(mats.get("Velvet"), new THREE.Color(0.16, 0.02, 0.17), new THREE.Color(0.7, 0.3, 0.68)),
    SeatVelvet: () => velvetLike(mats.get("SeatVelvet"), new THREE.Color(0.16, 0.012, 0.075), new THREE.Color(0.42, 0.1, 0.22)),
    WallJacquard: () => velvetLike(mats.get("WallJacquard"), new THREE.Color(0.14, 0.05, 0.15), new THREE.Color(0.6, 0.4, 0.55), jacq, jacqN),
  };
  for (const [name, fn] of Object.entries(tint)) {
    if (!mats.get(name)) continue;
    const t = fn();
    [velvet, jacq].forEach((x) => x.repeat.set(1, 1));
    replace.set(name, t);
  }
  venue.traverse((o) => {
    if (!o.isMesh) return;
    o.receiveShadow = true;
    if (Array.isArray(o.material)) o.material = o.material.map((m) => replace.get(m.name) || m);
    else if (replace.has(o.material.name)) o.material = replace.get(o.material.name);
  });
  const M = (n) => replace.get(n) || mats.get(n);
  const set = (n, f) => { const m = M(n); if (m) f(m); };
  set("Walnut", (m) => { m.color.setRGB(0.3, 0.17, 0.1); m.roughness = 0.38; });
  set("Plaster", (m) => { m.color.setRGB(0.55, 0.45, 0.4); });
  set("PlumPaint", (m) => { m.color.setRGB(0.09, 0.03, 0.12); m.roughness = 0.7; });
  set("Gold", (m) => { m.color.setRGB(0.84, 0.6, 0.27); m.roughness = 0.24; m.metalness = 1; m.envMapIntensity = 1.6; });
  set("Brass", (m) => { m.envMapIntensity = 1.4; });
  set("StageFloor", (m) => { m.color.setRGB(0.36, 0.26, 0.22); m.roughness = 0.46; m.envMapIntensity = 0.7; });
  set("Marble", (m) => { m.roughness = 0.12; m.envMapIntensity = 1.2; });
  set("BlackVelvet", (m) => { m.color.setRGB(0.008, 0.006, 0.01); });
  set("SignPlate", (m) => { m.color.setRGB(0.07, 0.025, 0.1); });
  // chandelier lamps glow
  mats.forEach((m) => { if (/lamps_classic_chandelier/.test(m.name)) { m.emissive = new THREE.Color(1, 0.72, 0.42); m.emissiveIntensity = 2; m.userData.lamp = true; } });
  const chandelierLamps = [...mats.values()].filter((m) => m.userData.lamp);

  // stage items cast shadows; the house just receives
  const box = new THREE.Box3();
  venue.traverse((o) => {
    if (!o.isMesh) return;
    box.setFromObject(o);
    const c = box.getCenter(new THREE.Vector3());
    if (c.z < -3.4 && c.z > -16 && Math.abs(c.x) < 9) o.castShadow = true;
    if (/PanelChair|Desk|Nameplate|Mic|Plinth|Podium/.test(o.name) || /PanelChair/.test(o.parent && o.parent.name)) o.castShadow = true;
  });

  /* --- the curtain and the emblem --- */
  const curtain = createCurtain({ tier, reducedMotion, maps: { velvet, velvetN } });
  scene.add(curtain.group);
  const emblem = emblemObj.group;
  scene.add(emblem);
  const EMB_A = { pos: V(0, 5.75, -5.05), s: 3.0 }, EMB_B = { pos: V(0, 9.93, -4.36), s: 1.28 };

  /* --- the microphone head (gold, on the stand built in Blender) --- */
  const micGold = new THREE.MeshStandardMaterial({ color: 0xd9a64a, metalness: 1, roughness: 0.3, envMapIntensity: 1.8 });
  const grille = new THREE.MeshStandardMaterial({ color: 0x6e5530, metalness: 1, roughness: 0.62, envMapIntensity: 0.8 });
  const mic = new THREE.Group();
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.048, 24, 18), grille);
  head.position.y = 0.2;
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.017, 0.19, 18), micGold);
  handle.position.y = 0.08;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.007, 8, 24), micGold);
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.17;
  mic.add(head, handle, ring);
  mic.position.set(0, 2.33, -7.6);
  mic.rotation.x = 0.45;
  mic.traverse((o) => (o.castShadow = true));
  scene.add(mic);

  /* --- lights --- */
  const hemi = new THREE.HemisphereLight(0xc9b2e6, 0x1a0a20, 0.4);
  scene.add(hemi);
  const houseLights = [10, 1.5].map((z) => {
    const l = new THREE.PointLight(0xffc98a, 0, 24, 1.6);
    l.position.set(0, 9.3, z);
    scene.add(l);
    return l;
  });
  const spot = (color, from, to, angle, penumbra = 0.55, dist = 40) => {
    const s = new THREE.SpotLight(color, 0, dist, angle, penumbra, 1.4);
    s.position.copy(from); s.target.position.copy(to);
    scene.add(s, s.target);
    return s;
  };
  const wash = spot(0xffe2c4, V(0, 9.6, 5.5), V(0, 1.1, -8.5), 0.62, 0.7, 50);
  wash.castShadow = true;
  wash.shadow.mapSize.set(high ? 2048 : 1024, high ? 2048 : 1024);
  wash.shadow.bias = -0.0004; wash.shadow.normalBias = 0.02;
  wash.shadow.camera.near = 4; wash.shadow.camera.far = 30;
  wash.shadow.focus = 1.2; // keep the shadow map's border outside the lit cone
  // colour from the wings now comes from the wash and the environment: two fewer lights to shade
  const sideL = { intensity: 0 }, sideR = sideL;
  const follow = spot(0xfff4e0, V(0, 8.6, 15.6), V(0, 2.2, -7.6), 0.085, 0.35, 60);
  const specials = [[-4.8, 0x8e6bff], [-1.6, 0xffb43c], [1.6, 0xff7a64], [4.8, 0xd35bff]].map(([x, c]) => spot(c, V(x * 0.8, 9.45, -10.6), V(x, 1.1, -10.5), 0.22, 0.45, 20));
  // with the bake, the four specials fall only on baked surfaces: their live lights go (four fewer lights on every pixel)
  if (baked) specials.forEach((s) => { s.removeFromParent(); s.target.removeFromParent(); s.target.updateMatrixWorld(); s.updateMatrixWorld(); });
  const galLights = [-17, -24.4].map((x) => { const l = new THREE.PointLight(0xffd6a0, 0, 16, 1.4); l.position.set(x, 6.3, 7.5); scene.add(l); return l; });
  const galWash = { intensity: 0 };
  const doorLight = new THREE.PointLight(0xffd29a, 0, 14, 1.6); doorLight.position.set(0, 7.2, 12.5); scene.add(doorLight);
  // footlights: a warm wash from the stage lip, up the face of the curtain
  const foots = [spot(0xffb070, V(0, 1.2, -3.6), V(0, 6.2, -5.7), 1.25, 1, 11)];
  const sconces = [], aisles = [];
  mats.forEach((m) => { if (m.name === "SconceGlow") sconces.push(m); if (m.name === "AisleGlow") aisles.push(m); });

  // beams
  const beams = [];
  const beam = (light, len, rTop, rBot, color) => {
    const g = new THREE.CylinderGeometry(rTop, rBot, len, 32, 1, true);
    g.translate(0, -len / 2, 0); g.rotateX(-Math.PI / 2);
    // uv.y: 1 at the lamp, 0 at the far end
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i));
    const m = new THREE.Mesh(g, beamMaterial(color));
    m.position.copy(light.position); m.lookAt(light.target.position);
    m.renderOrder = 10; m.frustumCulled = false;
    scene.add(m); beams.push({ m, light, dir: new THREE.Vector3() });
    return m;
  };
  const followBeam = beam(follow, 26, 0.06, 1.2, 0xfff2da);
  const washBeam = beam(wash, 15, 0.25, 4.5, 0xffe9cc);
  const specBeams = specials.map((s, i) => beam(s, 8.4, 0.08, 1.9, s.color));

  /* --- dust in the light --- */
  const dustN = high ? 1400 : 600;
  const dGeo = new THREE.BufferGeometry();
  const dPos = new Float32Array(dustN * 3);
  for (let i = 0; i < dustN; i++) dPos.set([(Math.random() - 0.5) * 18, 1 + Math.random() * 8.5, -12 + Math.random() * 26], i * 3);
  dGeo.setAttribute("position", new THREE.BufferAttribute(dPos, 3));
  const dMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uA: { value: 0.6 }, uPR: { value: dpr } },
    vertexShader: `uniform float uTime, uPR; varying float vF;
      void main(){ vec3 p = position; p.y += sin(uTime*0.1 + position.x*1.3)*0.25; p.x += sin(uTime*0.07 + position.z)*0.35;
        vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv; gl_PointSize = uPR * 26.0 / -mv.z; vF = fract(position.x*7.13); }`,
    fragmentShader: `uniform float uA; varying float vF; void main(){ float d = length(gl_PointCoord-.5); float a = smoothstep(.5,0.,d)*uA*(0.35+0.65*vF); gl_FragColor = vec4(vec3(1.,.9,.75)*a, a); }`,
  });
  const dust = new THREE.Points(dGeo, dMat);
  dust.frustumCulled = false;
  scene.add(dust);

  /* --- applause: phone flashes across the house --- */
  const flashN = high ? 220 : 120;
  const fGeo = new THREE.BufferGeometry();
  const fPos = new Float32Array(flashN * 3), fA = new Float32Array(flashN);
  for (let i = 0; i < flashN; i++) {
    const r = Math.floor(Math.random() * 10), side = Math.random() < 0.5 ? -1 : 1;
    fPos.set([side * (1.4 + Math.random() * 9.6), 0.18 * r + 1.25 + Math.random() * 0.25, 1.9 + r * 1.05 + Math.random() * 0.4], i * 3);
  }
  fGeo.setAttribute("position", new THREE.BufferAttribute(fPos, 3));
  fGeo.setAttribute("aA", new THREE.BufferAttribute(fA, 1).setUsage(THREE.DynamicDrawUsage));
  const fMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uPR: { value: 1 } },
    vertexShader: `attribute float aA; uniform float uPR; varying float vA;
      void main(){ vA = aA; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = uPR * (10.0 + 50.0 * aA) / -mv.z; }`,
    fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, 0., d) * vA; gl_FragColor = vec4(vec3(1., .97, .92) * a * 3.0, a); }`,
  });
  const flashes = new THREE.Points(fGeo, fMat);
  flashes.frustumCulled = false;
  scene.add(flashes);
  let applause = 0, applauseS = 0;

  /* --- signs, plates, screens --- */
  const planeOn = (name, texture, { pad = 0.92, face = "+z", glow = 0, offset = 0.004 } = {}) => {
    const o = get(name); if (!o) return null;
    const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3());
    const wide = face.includes("x") ? s.z : s.x;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(wide * pad, s.y * pad), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.45, metalness: 0.1, emissive: glow ? 0xffffff : 0x000000, emissiveMap: glow ? texture : null, emissiveIntensity: glow }));
    const sign = face[0] === "-" ? -1 : 1;
    if (face.includes("z")) { m.position.set(c.x, c.y, c.z + sign * (s.z / 2 + offset)); if (sign < 0) m.rotation.y = Math.PI; }
    else { m.position.set(c.x + sign * (s.x / 2 + offset), c.y, c.z); m.rotation.y = sign * Math.PI / 2; }
    scene.add(m);
    return m;
  };
  for (let i = 0; i < 4; i++) planeOn(`Nameplate${i}`, drawPlate("Hiring Partner", { kicker: "The panel", w: 1024, h: 230 }), { face: "-z", glow: 0.15 });
  const DISC = [["IT & Technology", "#9b7bff"], ["Finance & Accounting", "#ffc04d"], ["Sales & Marketing", "#ff8a7a"], ["Animation & Multimedia", "#d16bff"]];
  DISC.forEach(([t, c], i) => planeOn(`PodiumSign${i}`, drawPlate(t.split(" & ").length > 1 ? [t.split(" & ")[0] + " &", t.split(" & ")[1]] : t, { w: 760, h: 580, kicker: `Discipline 0${i + 1}`, color: c }), { face: "+z", glow: 0.2 }));
  const DOORS = [["candidate", "Candidates", "Pitch your talent"], ["audience", "Audience", "Watch it happen"], ["recruiter", "Recruiters", "Hire with us"], ["college", "Colleges", "Bring your campus"], ["sponsor", "Sponsors", "Back the show"]];
  DOORS.forEach(([k, t, sub]) => planeOn(`DoorSign_${k}`, drawPlate(t, { w: 1024, h: 360, kicker: sub }), { face: "-z", glow: 0.35 }));
  const crest = get("ProscCrest");

  // LED wall
  const led = createLed(emblemImg);
  set("LEDScreen", (m) => { m.color.setRGB(0, 0, 0); m.emissive = new THREE.Color(1, 1, 1); m.emissiveMap = led.texture; m.emissiveIntensity = 1.1; m.map = null; });
  // fix LED UV orientation: replace with a clean plane
  const ledMesh = get("LEDScreen");
  let ledPlane = null;
  if (ledMesh) {
    ledMesh.visible = false;
    ledPlane = planeOn("LEDScreen", led.texture, { pad: 1, face: "+z", glow: 1.25, offset: 0.002 });
    ledPlane.material.color.setRGB(0, 0, 0);
    ledMesh.visible = true; ledMesh.material = new THREE.MeshBasicMaterial({ color: 0x000000 });
  }

  // cine camera monitor: a live feed from the lens + overlay
  const feedRT = new THREE.WebGLRenderTarget(high ? 640 : 384, high ? 360 : 216, { samples: 0 });
  feedRT.texture.colorSpace = THREE.SRGBColorSpace;
  const feedCam = new THREE.PerspectiveCamera(22, 16 / 9, 0.1, 80);
  feedCam.position.set(0, 1.63, 3.72); feedCam.lookAt(0, 2.4, -7.6);
  const overlay = createMonitorOverlay();
  const monitorMat = new THREE.ShaderMaterial({
    uniforms: { tFeed: { value: feedRT.texture }, tOver: { value: overlay.texture }, uOn: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform sampler2D tFeed, tOver; uniform float uOn; varying vec2 vUv;
      void main(){ vec3 c = texture2D(tFeed, vUv).rgb * 1.35; vec4 o = texture2D(tOver, vUv); c = mix(c, o.rgb, o.a);
        float sl = 0.92 + 0.08 * sin(vUv.y * 600.0); gl_FragColor = vec4(c * sl * uOn * 2.2, 1.0); }`,
  });
  const monitorPlane = planeOn("CamMonitor", null, { pad: 1, face: "+z", offset: 0.002 });
  if (monitorPlane) { monitorPlane.material = monitorMat; monitorPlane.toneMapped = false; }
  const tally = get("TallyLight");

  // belief lamps: one material each so they light one at a time
  const lamps = [0, 1, 2, 3].map((i) => {
    const o = get(`BeliefLamp${i}`); if (!o) return null;
    o.material = o.material.clone(); o.material.emissive = new THREE.Color(1, 0.72, 0.32); o.material.emissiveIntensity = 0;
    // the lamp's glow is emissive + bloom; a point light per lamp cost more than it showed
    const l = { intensity: 0 };
    return { o, l };
  }).filter(Boolean);

  // doors swing on their hinges
  const doors = {};
  DOORS.forEach(([k]) => {
    const leaf = get(`Door_${k}`); if (!leaf) return;
    const b = new THREE.Box3().setFromObject(leaf);
    const pivot = new THREE.Group();
    pivot.position.set(b.min.x, 0, (b.min.z + b.max.z) / 2);
    scene.add(pivot);
    const parts = [leaf, get(`DoorHandle_${k}`)];
    venue.traverse((o) => { if (o.name.startsWith(`DoorInlay_${k}`)) parts.push(o); });
    parts.filter(Boolean).forEach((p) => pivot.attach(p));
    const glow = get(`DoorVoid_${k}`);
    if (glow) { glow.material = glow.material.clone(); glow.material.emissiveIntensity = 1.2; }
    doors[k] = { pivot, glow, open: 0, target: 0, hover: 0, hit: parts.filter(Boolean) };
  });

  // hall of fame: partner plates in the gilded frames
  const PARTNERS = [
    ["manacle", "Manacle", "https://www.manacle.in/"], ["immverse", "Immverse AI", "https://immverse.ai/"], ["mahanadaya", "Mahanadaya", "https://mahanadaya.com/"],
    ["galvanic", "Galvanic", "https://baliniot.in/"], ["edurachna", "EduRachna", "https://www.edurachana.com/"], ["pinaqtech", "Pinaqtech", "https://pinaqtech.com/"],
    ["campusgarh", "CampusGarh", "https://campusgarh.com/"], ["kashti-educare", "Kashti Educare", "https://kashtieducare.com/"], ["kashti-adventures", "Kashti Adventures", "https://kashtiadventures.com/"],
    ["kribble", "Kribble", "https://kribblecare.com/"], ["kshemya", "Kshemya", "https://www.linkedin.com/company/kshemya/home/"],
  ];
  const frameKeys = ["N0", "S0", "N1", "S1", "N2", "S2", "N3", "S3", "N4", "S4", "E0"];
  const frames = [];
  frameKeys.forEach((fk, i) => {
    const root = get(`Frame_${fk}`); if (!root) return;
    const [file, name, url] = PARTNERS[i];
    root.traverse((o) => {
      if (!o.isMesh || !/canvas/.test(o.material.name)) return;
      const m = new THREE.MeshStandardMaterial({ roughness: 0.75, color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.06 });
      o.material = m;
      // the frame model's canvas UVs cover the full picture
      drawPartnerPlate(base + `partners/${file}.webp`, name).then((t) => { t.flipY = false; m.map = t; m.emissiveMap = t; m.needsUpdate = true; });
      frames.push({ mesh: o, url, name, mat: m });
    });
  });

  /* --- documents: on the desk (Act IV) and on the gallery plinths --- */
  const docTex = { offer: drawOfferLetter(emblemImg), cert: drawCertificate(emblemImg, "candidate"), aud: drawCertificate(emblemImg, "audience"), feedback: drawFeedback(emblemImg) };
  const paperBack = new THREE.MeshStandardMaterial({ color: 0xefe6d6, roughness: 0.9 });
  function paper(tex, w, h) {
    const g = new THREE.PlaneGeometry(w, h, 12, 12);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) / w; p.setZ(i, -0.012 * Math.cos(x * Math.PI) - 0.004 * Math.sin(p.getY(i) * 9)); }
    g.computeVertexNormals();
    const front = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ map: tex, color: 0xd9d2c6, roughness: 0.8, sheen: 0.25, sheenColor: new THREE.Color(1, 0.95, 0.85), emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.03 }));
    const back = new THREE.Mesh(g, paperBack); back.rotation.y = Math.PI; back.position.z = -0.0015;
    const grp = new THREE.Group(); grp.add(front, back);
    front.castShadow = true;
    return grp;
  }
  // wax seal for the offer letter
  function waxSeal() {
    const g = new THREE.CylinderGeometry(0.045, 0.048, 0.008, 40, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)); const r = 1 + 0.06 * Math.sin(a * 7) + 0.03 * Math.sin(a * 13); p.setX(i, p.getX(i) * r); p.setZ(i, p.getZ(i) * r); }
    g.computeVertexNormals();
    const s = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: 0x5a1238, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.3 }));
    s.rotation.x = Math.PI / 2;
    const dec = new THREE.Mesh(new THREE.CircleGeometry(0.034, 32), new THREE.MeshStandardMaterial({ map: emblemObj.mesh.material[0].map, transparent: true, metalness: 0.9, roughness: 0.3, color: 0xffd88a }));
    dec.position.z = 0.0045;
    const grp = new THREE.Group(); grp.add(s, dec);
    return grp;
  }
  const A4 = [0.297 * 1.2, 0.42 * 1.2];
  const deskDocs = [
    // at rest they are one neat stack between the panelists; the offer sits on top and rises first
    { key: "offer", obj: paper(docTex.offer, A4[0], A4[1]), rest: V(-0.5, 0.806, -1.86), restRot: 0.04, show: V(0, 1.72, -0.72), rot: 0, delay: 0 },
    { key: "feedback", obj: paper(docTex.feedback, A4[0], A4[1]), rest: V(-0.53, 0.801, -1.85), restRot: -0.06, show: V(-0.46, 1.62, -0.88), rot: 0.32, delay: 0.25 },
    { key: "cert", obj: paper(docTex.cert, A4[1], A4[0]), rest: V(-0.49, 0.797, -1.86), restRot: Math.PI / 2 + 0.05, show: V(0.5, 1.6, -0.9), rot: -0.32, delay: 0.45 },
  ];
  const seal = waxSeal(); seal.position.set(0.1, -0.16, 0.006); deskDocs[0].obj.add(seal);
  deskDocs.forEach((d) => { d.obj.position.copy(d.rest); d.obj.rotation.set(-Math.PI / 2, 0, d.restRot); scene.add(d.obj); d.cur = 0; });
  // the pile: applications waiting on the panel desk
  const cvMat = new THREE.MeshStandardMaterial({ map: drawCV(), color: 0xd8d2c6, roughness: 0.88 });
  const cvGeo = new THREE.PlaneGeometry(0.21 * 1.2, 0.297 * 1.2);
  const pile = new THREE.Group();
  for (let i = 0; i < 22; i++) {
    const m = new THREE.Mesh(cvGeo, cvMat);
    m.rotation.set(-Math.PI / 2, 0, (Math.random() - 0.5) * (i > 18 ? 1.4 : 0.45));
    m.position.set((Math.random() - 0.5) * (i > 18 ? 0.22 : 0.05), 0.793 + i * 0.0024, (Math.random() - 0.5) * (i > 18 ? 0.16 : 0.05));
    m.receiveShadow = true; m.castShadow = i > 16;
    pile.add(m);
  }
  pile.position.set(0.5, 0, -1.72);
  scene.add(pile);

  const plinthDocs = ["offer", "cert", "aud", "feedback"].map((k, i) => {
    const pl = get(`PlinthCap${i}`); if (!pl) return null;
    const c = new THREE.Box3().setFromObject(pl).getCenter(new THREE.Vector3());
    const land = k === "cert" || k === "aud";
    const o = paper(docTex[k], land ? A4[1] * 1.3 : A4[0] * 1.3, land ? A4[0] * 1.3 : A4[1] * 1.3);
    if (k === "offer") { const s2 = waxSeal(); s2.scale.setScalar(1.3); s2.position.set(0.13, -0.2, 0.008); o.add(s2); }
    o.position.copy(c).add(V(0, 0.36, 0));
    o.rotation.set(-0.5, Math.PI / 2, 0, "YXZ"); // tilted like a lectern, facing the camera coming down the gallery
    o.rotation.order = "YXZ"; o.rotation.y = Math.PI / 2; o.rotation.x = -0.55;
    // brass easel
    const easel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.4, 0.04), new THREE.MeshStandardMaterial({ color: 0xc8913a, metalness: 1, roughness: 0.3 }));
    easel.position.copy(c).add(V(-0.14, 0.2, 0)); easel.rotation.z = 0.5;
    scene.add(o, easel);
    return { key: k, obj: o, home: { p: o.position.clone(), q: o.quaternion.clone() } };
  }).filter(Boolean);

  /* --- post --- */
  const size = new THREE.Vector2();
  renderer.getDrawingBufferSize(size);
  const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: high ? 4 : 0 });
  const composer = new EffectComposer(renderer, rt);
  let ao = null;
  // the static, baked room is its own scene with no lights; the moving pieces and their lights draw over it
  const stat = new THREE.Scene();
  if (high && !baked) {
    const { N8AOPass } = await import("n8ao");
    ao = new N8AOPass(scene, camera, size.x, size.y);
    Object.assign(ao.configuration, { aoRadius: 1.4, distanceFalloff: 0.8, intensity: 2.4, aoSamples: 12, denoiseSamples: 6, denoiseRadius: 10, halfRes: true, gammaCorrection: false });
    ao.configuration.color.setRGB(0.02, 0.0, 0.03);
    composer.addPass(ao);
  }
  const statPass = new RenderPass(stat, camera);
  const basePass = new RenderPass(scene, camera);
  basePass.enabled = !ao;
  if (baked) { composer.addPass(statPass); basePass.clear = false; }
  composer.addPass(basePass);
  composer.addPass(new ShaderPass(SanitizeShader));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.42, 0.55, 0.86);
  // bloom is a blur: half resolution looks the same and costs a quarter
  const bloomSize = bloom.setSize.bind(bloom);
  bloom.setSize = (w, h) => bloomSize(Math.max(1, Math.round(w / 2)), Math.max(1, Math.round(h / 2)));
  composer.addPass(bloom);
  const grade = new ShaderPass(GradeShader);
  composer.addPass(grade);
  composer.addPass(new OutputPass());

  function resize() {
    const w = innerWidth, h = innerHeight;
    camera.aspect = w / h;
    if (w / h < 0.95) camera.setViewOffset(w, h, 0, h * 0.2, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(dpr);
    composer.setSize(w, h);
    grade.uniforms.uRes.value.set(w * dpr, h * dpr);
    dMat.uniforms.uPR.value = dpr * (h / 900);
    fMat.uniforms.uPR.value = dpr * (h / 900);
  }
  resize();
  addEventListener("resize", resize);

  /* ------------------------------------------------------------------ the dolly */
  let u = 0, uTarget = 0;
  const pointer = new THREE.Vector2(), pointerS = new THREE.Vector2();
  const cur = { pos: SHOTS[0].pos.clone(), look: SHOTS[0].look.clone(), fov: SHOTS[0].fov, light: { ...SHOTS[0].light } };
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
  function sample(uu) {
    const n = SHOTS.length - 1;
    const i = Math.min(n - 1, Math.max(0, Math.floor(uu)));
    const f = uu <= 0 ? 0 : uu >= n ? 1 : uu - i;
    const t = reducedMotion ? (f < 0.5 ? 0 : 1) : ease(f);
    const a = SHOTS[i], b = SHOTS[i + 1];
    if (b.via) {
      // quadratic bezier through the 'via' handle, so moves arc around walls instead of through them
      const it = 1 - t;
      cur.pos.set(0, 0, 0).addScaledVector(a.pos, it * it).addScaledVector(b.via, 2 * it * t).addScaledVector(b.pos, t * t);
    } else cur.pos.lerpVectors(a.pos, b.pos, t);
    cur.look.lerpVectors(a.look, b.look, t);
    cur.fov = a.fov + (b.fov - a.fov) * t;
    for (const k in a.light) cur.light[k] = a.light[k] + (b.light[k] - a.light[k]) * t;
    return { i, f, t };
  }

  /* ------------------------------------------------------------------ directed moments */
  let povKey = null, brand = "", practice = null, diffD = 0, diffS = 0, cueW = 0, snapNext = 0;
  const pov = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 50, w: 0, init: false };
  const stackLook = V(0.5, 0.8, -1.8);
  const projV = new THREE.Vector3();
  const frameApi = {
    u: 0,
    project(v) {
      projV.copy(v).project(camera);
      return { x: (projV.x * 0.5 + 0.5) * innerWidth, y: (-projV.y * 0.5 + 0.5) * innerHeight, visible: projV.z > -1 && projV.z < 1 && Math.abs(projV.x) < 1.05 && Math.abs(projV.y) < 1.05 };
    },
  };

  /* ------------------------------------------------------------------ interaction */
  const ray = new THREE.Raycaster();
  let hover = null, inspect = null;
  function pick(x, y) {
    const ndc = new THREE.Vector2((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const cands = [];
    Object.entries(doors).forEach(([k, d]) => d.hit.forEach((o) => cands.push([o, { type: "door", key: k }])));
    frames.forEach((f) => cands.push([f.mesh, { type: "frame", f }]));
    deskDocs.forEach((d) => cands.push([d.obj, { type: "doc", d }]));
    plinthDocs.forEach((d) => cands.push([d.obj, { type: "plinth", d }]));
    const hits = ray.intersectObjects(cands.map((c) => c[0]), true);
    if (!hits.length || hits[0].distance > 28) return null;
    let o = hits[0].object;
    while (o) { const c = cands.find((cc) => cc[0] === o); if (c) return c[1]; o = o.parent; }
    return null;
  }
  function setHover(h) {
    hover = h;
    Object.entries(doors).forEach(([k, d]) => (d.hover = h && h.type === "door" && h.key === k ? 1 : 0));
    frames.forEach((f) => (f.mat.emissiveIntensity = h && h.type === "frame" && h.f === f ? 0.22 : 0.06));
  }
  function click(x, y) {
    if (inspect) { inspect = null; return true; }
    const h = pick(x, y);
    if (!h) return false;
    if (h.type === "door") {
      const d = doors[h.key]; d.target = 1; flash(0.25);
      setTimeout(() => onDoor && onDoor(h.key), reducedMotion ? 0 : 650);
      setTimeout(() => (d.target = 0), 2600);
      return true;
    }
    if (h.type === "frame") { onLink && onLink(h.f.url, h.f.name); return true; }
    if (h.type === "doc" || h.type === "plinth") { inspect = h.type === "doc" ? h.d.obj : h.d.obj; inspect.userData.inspectT = 0; return true; }
    return false;
  }

  /* ------------------------------------------------------------------ loop */
  let paused = false, flashV = 0, raf = 0, last = performance.now(), time = 0, frame = 0, first = true, inspectK = 1, stillFrames = 0;
  // keep the frame rate: trade resolution first, then ambient occlusion
  const adapt = !/[?&](debug|nofps)/.test(location.search);
  const maxDpr = dpr, minDpr = high ? 0.85 : 0.7;
  let steppedDown = false; // once a device has shown it can't hold the rate, don't climb back up and hitch again
  let perfAcc = 0, perfN = 0, lastAdapt = 0;
  function flash(v) { flashV = Math.max(flashV, v); }
  const look = new THREE.Vector3(), camDir = new THREE.Vector3(), ambCol = new THREE.Color(), warmAmb = new THREE.Color(1, 0.82, 0.66);
  const q = new THREE.Quaternion(), m4 = new THREE.Matrix4();
  const inspectPos = new THREE.Vector3();

  function tick(now) {
    raf = requestAnimationFrame(tick);
    const rawDt = (now - last) / 1000;
    const dt = Math.min(0.05, rawDt); last = now;
    if (paused) return;
    time += dt; frame++;
    // On touch the camera keeps up with the finger; a slow follow there reads as the page resisting the swipe.
    u += (uTarget - u) * (reducedMotion ? 1 : 1 - Math.exp(-dt * (touch ? 9 : 4.2)));
    const { i: si } = sample(u);
    const Lt = cur.light;
    const kGlide = reducedMotion || snapNext > 0 ? 1 : 1 - Math.exp(-dt * 2.4);
    if (snapNext > 0) snapNext--;

    // "Whose seat?": glide to the chosen audience's chair
    const seatTarget = povKey && POVS[povKey] && Math.abs(u - SI[POVS[povKey].shot || "your-seat"]) < 0.5 ? POVS[povKey] : null;
    if (seatTarget) {
      if (!pov.init) { pov.pos.copy(cur.pos); pov.look.copy(cur.look); pov.fov = cur.fov; pov.init = true; }
      pov.pos.lerp(seatTarget.pos, kGlide); pov.look.lerp(seatTarget.look, kGlide); pov.fov += (seatTarget.fov - pov.fov) * kGlide;
    }
    pov.w += ((seatTarget ? 1 : 0) - pov.w) * (reducedMotion || kGlide === 1 ? 1 : 1 - Math.exp(-dt * 3));
    if (!seatTarget && pov.w < 0.002) pov.init = false;
    if (pov.w > 0.002) { cur.pos.lerp(pov.pos, pov.w); cur.look.lerp(pov.look, pov.w); cur.fov += (pov.fov - cur.fov) * pov.w; }
    if (povKey === "recruiter") Lt.follow = Math.max(Lt.follow, pov.w);

    // the difference: tilt from the pile of CVs on the desk up to the mic
    diffS += (diffD - diffS) * kGlide;
    const dw = 1 - smooth(Math.abs(u - SI["the-difference"]) / 0.5);
    if (dw > 0) {
      tmpA.lerpVectors(stackLook, cur.look, diffS);
      cur.look.lerp(tmpA, dw);
      Lt.follow = Lt.follow * (1 - dw) + dw * (0.15 + diffS * 1.0);
      Lt.stage = Lt.stage * (1 - dw) + dw * (0.25 + diffS * 0.6);
    }

    // pitch practice: the house goes down, the follow spot finds the mic
    cueW += ((practice ? 1 : 0) - cueW) * (1 - Math.exp(-dt * 3));
    if (cueW > 0.002) { Lt.house *= 1 - cueW * 0.75; Lt.follow = Lt.follow + (1.15 - Lt.follow) * cueW; }

    // applause: a gentle shake and a brighter room
    applauseS += (applause - applauseS) * (1 - Math.exp(-dt * (applause > applauseS ? 8 : 2.5)));
    if (applauseS > 0.002) Lt.house = Math.min(1, Lt.house + applauseS * 0.25);

    // camera, with a camera operator's breath and the reader's pointer
    pointerS.lerp(pointer, 1 - Math.exp(-dt * 3));
    const br = reducedMotion ? 0 : 1;
    camera.position.copy(cur.pos);
    camera.position.x += Math.sin(time * 0.5) * 0.012 * br;
    camera.position.y += Math.sin(time * 0.37 + 1) * 0.01 * br;
    look.copy(cur.look);
    const dist = camera.position.distanceTo(look);
    tmpA.subVectors(look, camera.position).normalize();
    tmpB.crossVectors(tmpA, camera.up).normalize();
    look.addScaledVector(tmpB, pointerS.x * dist * 0.035).addScaledVector(camera.up, pointerS.y * dist * 0.025);
    if (applauseS > 0.01 && !reducedMotion) { look.x += Math.sin(time * 37) * 0.004 * applauseS; look.y += Math.sin(time * 41 + 1) * 0.004 * applauseS; }
    camera.lookAt(look);
    // portrait screens: widen the lens and lift the subject above the caption card
    const asp = camera.aspect;
    const widen = asp < 1.5 ? Math.pow(1.5 / asp, 0.5) : 1;
    const fovEff = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(cur.fov) / 2) * widen));
    if (Math.abs(camera.fov - fovEff) > 0.01) { camera.fov = fovEff; camera.updateProjectionMatrix(); }

    // curtain and emblem
    const open = smooth((u - 0.12) / 0.7);
    curtain.setOpen(open);
    const curtainMoving = curtain.update(dt);
    const fly = smooth((u - 0.3) / 0.55);
    emblem.position.lerpVectors(EMB_A.pos, EMB_B.pos, fly);
    emblem.position.y += Math.sin(fly * Math.PI) * 0.6;
    emblem.scale.setScalar(EMB_A.s + (EMB_B.s - EMB_A.s) * fly);
    emblem.rotation.y = Math.sin(time * 0.35) * 0.06 * (1 - fly) + Math.sin(fly * Math.PI) * 0.5;

    // light cues
    const house = Lt.house;
    hemi.intensity = 0.06 + house * 0.3 + Lt.gal * 0.22;
    houseLights.forEach((l) => (l.intensity = house * 64));
    chandelierLamps.forEach((m) => (m.emissiveIntensity = 0.4 + house * 3.2 + Lt.gal * 1.5));
    wash.intensity = Lt.stage * 205;
    sideL.intensity = sideR.intensity = Lt.stage * 70;
    follow.intensity = Lt.follow * 520;
    // follow spot moves from the emblem (cold open) to the mic
    const fa = clamp01(Lt.followAt);
    follow.target.position.set(0, 5.5 * (1 - fa) + 2.15 * fa, -5.3 * (1 - fa) - 7.6 * fa);
    followBeam.lookAt(follow.target.position);
    specials.forEach((s, k) => (s.intensity = Lt.spec * 420 * (0.85 + 0.15 * Math.sin(time * 2 + k))));
    galLights.forEach((l) => (l.intensity = Lt.gal * 24));
    galWash.intensity = Lt.gal * 16;
    foots.forEach((f) => (f.intensity = Lt.foot * 70));
    sconces.forEach((m) => (m.emissiveIntensity = 1.5 + house * 7));
    aisles.forEach((m) => (m.emissiveIntensity = 2.5 + house * 2));
    const D = SI["five-doors"];
    doorLight.intensity = smooth((u - (D - 1.4)) / 0.8) * (1 - smooth((u - (D + 0.4)) / 0.6)) * 12;
    if (baked) {
      const K = bakedUniform.value, g = lm.gain, sc = lm.scale;
      const put = (i, col, v, key) => K[i].set(col.r, col.g, col.b).multiplyScalar(v * (g[key] ?? 1) * (sc[key] ?? 1));
      put(0, houseLights[0].color, houseLights[0].intensity, "house");
      put(1, wash.color, wash.intensity, "wash");
      put(2, follow.color, follow.intensity * fa, "followMic");
      put(3, follow.color, follow.intensity * (1 - fa), "followEmb");
      // the live room's ambient also carries warm reflections of the house lights: a warmer ambient matches it better
      ambCol.copy(hemi.groundColor).lerp(hemi.color, 0.55).lerp(warmAmb, 0.45);
      put(4, ambCol, hemi.intensity + 0.32 * (lm.env ?? 1), "ao");
      put(5, galLights[0].color, galLights[0].intensity, "gal");
      put(6, doorLight.color, doorLight.intensity, "door");
      put(7, foots[0].color, foots[0].intensity, "foot");
      K[8].setScalar(Lt.spec * 420 * (g.spec ?? 1) * (sc.spec ?? 1));
    }
    camera.getWorldDirection(camDir);
    beams.forEach(({ m, light, dir }) => {
      dir.subVectors(light.target.position, light.position).normalize();
      const headOn = 1 - smooth((Math.abs(camDir.dot(dir)) - 0.55) / 0.35); // never stare straight down a beam
      m.material.uniforms.uStrength.value = Math.min(2.2, light.intensity / (light === follow ? 520 : light === wash ? 170 : 190)) * Lt.haze * headOn;
      m.material.uniforms.uTime.value = time;
    });
    washBeam.material.uniforms.uStrength.value *= 0.5;
    dMat.uniforms.uTime.value = time;
    dMat.uniforms.uA.value = 0.25 + Lt.follow * 0.4 + Lt.stage * 0.2;
    inspectK += ((inspect ? 0.8 : 1) - inspectK) * (1 - Math.exp(-dt * 6));
    renderer.toneMappingExposure = 1.32 * Lt.exposure * inspectK;
    grade.uniforms.uLift.value = house;

    // belief lamps, one at a time during Act III
    const P = SI["act-pitch"], VD = SI["act-verdict"];
    const lit = clamp01((u - (P - 0.65)) / 0.8) * 4 * (1 - smooth((u - (VD + 1.2)) / 0.6));
    const docsUp = smooth((u - (VD - 0.6)) / 0.5) * (1 - smooth((u - (VD + 0.6)) / 0.5));
    lamps.forEach(({ o, l }, k) => { const v = smooth(lit - k); o.material.emissiveIntensity = v * 6; l.intensity = v * 2.2 * (1 - docsUp * 0.75); });

    // the verdict: documents lift off the desk and turn to camera
    deskDocs.forEach((d) => {
      const s = smooth((u - (VD - 0.65) - d.delay * 0.5) / 0.55) * (1 - smooth((u - (VD + 0.55)) / 0.5));
      d.cur += (s - d.cur) * (1 - Math.exp(-dt * 6));
      const v = d.cur;
      if (inspect === d.obj) return;
      d.obj.position.lerpVectors(d.rest, d.show, v);
      d.obj.position.y += Math.sin(time * 1.1 + d.delay * 6) * 0.008 * v;
      d.obj.rotation.set(-Math.PI / 2 + v * (Math.PI / 2 - 0.12), d.rot * v * 0.6, d.restRot * (1 - v) + d.rot * 0.2 * v);
    });
    plinthDocs.forEach((d) => {
      if (inspect === d.obj) return;
      d.obj.position.lerp(d.home.p, 1 - Math.exp(-dt * 6));
      d.obj.quaternion.slerp(d.home.q, 1 - Math.exp(-dt * 6));
    });
    if (inspect) {
      // bring the document up to the lens
      inspectPos.copy(camera.position).add(tmpA.set(0, 0, -1).applyQuaternion(camera.quaternion).multiplyScalar(0.78));
      inspect.position.lerp(inspectPos, 1 - Math.exp(-dt * 7));
      q.copy(camera.quaternion);
      inspect.quaternion.slerp(q, 1 - Math.exp(-dt * 7));
      if (Math.abs(uTarget - (inspect.userData.u ?? (inspect.userData.u = uTarget))) > 0.25) inspect = null;
    }

    // doors
    Object.values(doors).forEach((d) => {
      const goal = d.target ? 1 : d.hover * 0.08;
      d.open += (goal - d.open) * (1 - Math.exp(-dt * (d.target ? 3.5 : 6)));
      d.pivot.rotation.y = -d.open * 1.35;
      if (d.glow) d.glow.material.emissiveIntensity = 1.2 + d.hover * 2.5 + d.open * 6;
    });

    // LED wall
    const sponsorView = povKey === "sponsor" && pov.w > 0.05;
    if (ledPlane) ledPlane.material.emissiveIntensity = 1.25 * Math.max(Lt.led, practice || sponsorView ? 1 : 0);
    const C = SI["coming-next"], R = SI["rolling"];
    if (practice) led.draw("timer", 0, time, practice);
    else if (sponsorView) led.draw("brand", 0, time, { brand });
    else if (u > C - 0.6 && u < C + 0.8) led.draw("next", Math.min(3, Math.floor(clamp01((u - (C - 0.4)) / 1.1) * 4)), time);
    else if (u > R - 0.5 && u < R + 1) led.draw("rec", 0, time);
    else led.draw("logo", 0, 0);

    // applause: phones flash across the house
    if (applauseS > 0.002 || fA.some((v) => v > 0)) {
      for (let i = 0; i < flashN; i++) {
        fA[i] *= Math.exp(-dt * 9);
        if (Math.random() < applauseS * dt * 2.2) fA[i] = 0.6 + Math.random() * 0.4;
      }
      fGeo.attributes.aA.needsUpdate = true;
    }
    // the monitor shows what the lens sees
    const feedOn = u > SI["rolling"] - 0.8 && u < SI["rolling"] + 1.2;
    if (tally) tally.visible = Math.floor(time * 1.5) % 2 === 0;
    if (feedOn && frame % (high ? 2 : phone ? 8 : 4) === 0) {
      overlay.draw(time);
      const vis = [dust.visible, monitorPlane && monitorPlane.visible];
      if (monitorPlane) monitorPlane.visible = false;
      renderer.setRenderTarget(feedRT);
      if (baked) { renderer.render(stat, feedCam); const ac = renderer.autoClear; renderer.autoClear = false; renderer.render(scene, feedCam); renderer.autoClear = ac; }
      else renderer.render(scene, feedCam);
      renderer.setRenderTarget(null);
      if (monitorPlane) monitorPlane.visible = vis[1];
    }

    camera.updateMatrixWorld();
    if (onFrame) { frameApi.u = u; onFrame(frameApi); }
    flashV *= Math.exp(-dt * 4);
    grade.uniforms.uFlash.value = flashV;
    grade.uniforms.uTime.value = time;
    // the camera moving doesn't change shadows; the curtain, the papers and the doors do
    // The curtain only needs fresh shadows while it is travelling; its gentle idle sway is refreshed every few frames.
    const doorsMove = Object.values(doors).some((d) => Math.abs(d.open - (d.target ? 1 : d.hover * 0.08)) > 0.002);
    const castersMove = curtainMoving || Math.abs(u - SI["act-verdict"]) < 1.3 || doorsMove;
    if (castersMove || (u < 1.6 && frame % 6 === 0) || frame % 45 === 0 || frame < 3) renderer.shadowMap.needsUpdate = true;
    // Nothing moving (no scroll, no pointer drift, no cloth or doors, no flash or applause): after half a second of
    // stillness draw every third frame. The ambient shimmer still reads at 20 fps and the GPU gets two thirds of the work back.
    const still = !castersMove && Math.abs(uTarget - u) < 5e-4 && pointer.distanceToSquared(pointerS) < 1e-5 && flashV < 0.01 && applauseS < 0.01
      && (!seatTarget || pov.pos.distanceToSquared(seatTarget.pos) < 1e-6);
    stillFrames = still ? stillFrames + 1 : 0;
    if (stillFrames > 30 && frame % 3 !== 0 && !first) return;
    composer.render(dt);
    if (first) { first = false; onFirstFrame && onFirstFrame(); }
    if (adapt && time > 2.5 && rawDt < 0.5) {
      perfAcc += rawDt; perfN++;
      if (perfN >= 50) {
        const avg = perfAcc / perfN; perfAcc = 0; perfN = 0;
        if (time - lastAdapt > 2.5) {
          if (avg > 1 / 36) {
            if (dpr > minDpr + 0.01) { dpr = Math.max(minDpr, dpr - 0.2); lastAdapt = time; steppedDown = true; resize(); }
            else if (ao && ao.enabled) { ao.enabled = false; basePass.enabled = true; lastAdapt = time; }
          } else if (avg < 1 / 58 && dpr < maxDpr - 0.01 && !(steppedDown && !high)) { dpr = Math.min(maxDpr, dpr + 0.1); lastAdapt = time; resize(); }
        }
      }
    }
  }

  /* --- baked light: the architecture swaps to unlit (or light-free) materials that read the baked cues --- */
  if (baked) {
    const cache = new Map();
    venue.traverse((o) => {
      if (!o.isMesh || !o.geometry.attributes._lm0) return;
      if (Array.isArray(o.material)) o.material = o.material.map((m) => bakeMaterial(m, cache) || m);
      else o.material = bakeMaterial(o.material, cache) || o.material;
      o.castShadow = o.receiveShadow = false;
    });
  }

  /* --- one draw per material: the venue's static pieces are merged, so the GPU gets a few dozen draw calls instead of hundreds --- */
  mergeStatic(venue, scene, new Set([tally].filter(Boolean)));
  if (baked) {
    stat.background = scene.background; scene.background = null;
    stat.fog = scene.fog; stat.environment = scene.environment; stat.environmentIntensity = scene.environmentIntensity;
    const move = [];
    scene.traverse((o) => { if (o.isMesh && [].concat(o.material).every((m) => m.userData.baked)) move.push(o); });
    move.forEach((o) => stat.attach(o));
  }

  // compile everything before the first frame so nothing hitches mid-scroll
  sample(0);
  camera.position.copy(cur.pos); camera.lookAt(cur.look);
  try { await renderer.compileAsync(scene, camera); if (baked) await renderer.compileAsync(stat, camera); } catch { /* older drivers */ }
  raf = requestAnimationFrame(tick);

  const api = {
    shots: SHOTS,
    setProgress(v) { uTarget = Math.max(0, Math.min(SHOTS.length - 1, v)); },
    setPointer(x, y) { pointer.set(x, y); },
    hover(x, y) { const h = pick(x, y); setHover(h); return h ? h.type : null; },
    click,
    flash,
    pause(v) { paused = v; if (!v) { last = performance.now(); perfAcc = 0; perfN = 0; } },
    get progress() { return u; },
    setPOV(k) { povKey = k && POVS[k] ? k : null; },
    setBrand(t) { brand = String(t || "").replace(/\s+/g, " ").trim(); },
    setPractice(p) { practice = p; },
    setDiff(v) { diffD = clamp01(v); },
    setApplause(v) { applause = clamp01(v); },
    shotIndex: (id) => SI[id],
    dispose() { cancelAnimationFrame(raf); renderer.dispose(); },
  };
  if (/[?&]debug/.test(location.search)) window.__exp = { api, camera, scene, stat, renderer, composer, baked, lm, bakedUniform, lights: { house: houseLights, wash: [wash], follow: [follow], gal: galLights, door: [doorLight], foot: foots, hemi: [hemi], specials }, THREE, SHOTS, jump: (v) => { if (v === undefined) u = uTarget; else u = uTarget = v; }, snap: () => { snapNext = 30; } };
  return api;
}
