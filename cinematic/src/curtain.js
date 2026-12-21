/* House curtain: two velvet halves on a traveller track.
   Each row of cloth is a damped spring that chases the rail: the top moves first, the lower cloth lags,
   overshoots and settles, the hem drags, and the folds deepen as the fabric gathers into the wings.
   Stable at any frame rate, so phones get the same physics as desktops. */
import * as THREE from "three";

export function createCurtain({ tier, reducedMotion, maps }) {
  const NX = tier === "high" ? 64 : 40;  // columns per half
  const NY = tier === "high" ? 40 : 26;  // rows
  const HALF_W = 8.4, TOP = 8.95, BOTTOM = 1.1, Z = -5.65;
  const H = TOP - BOTTOM;
  const PLEATS = 15; // folds per half
  const group = new THREE.Group();
  group.name = "Curtain";

  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0.2, 0.025, 0.2),
    map: maps.velvet || null,
    normalMap: maps.velvetN || null,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.78,
    sheen: 1,
    sheenRoughness: 0.32,
    sheenColor: new THREE.Color(0.75, 0.32, 0.72),
    side: THREE.DoubleSide,
  });
  const trim = new THREE.MeshStandardMaterial({ color: 0xd9a64a, metalness: 1, roughness: 0.3 });

  // per-row spring state: o = how open this row is, v = its velocity
  const rows = Array.from({ length: NY }, (_, j) => {
    const d = j / (NY - 1);
    return { o: 0, v: 0, k: 70 / (1 + d * 3.2), c: 2 * Math.sqrt(70 / (1 + d * 3.2)) * (0.42 + 0.25 * (1 - d)) };
  });

  const halves = [-1, 1].map((side) => {
    const n = NX * NY;
    const pos = new Float32Array(n * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    const uv = new Float32Array(n * 2), idx = [];
    for (let j = 0; j < NY; j++) for (let k = 0; k < NX; k++) {
      const i = j * NX + k;
      uv[i * 2] = (k / (NX - 1)) * HALF_W * 1.3 / 1.6; uv[i * 2 + 1] = (1 - j / (NY - 1)) * H / 1.6;
      if (k < NX - 1 && j < NY - 1) idx.push(i, i + NX, i + 1, i + 1, i + NX, i + NX + 1);
    }
    geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    geo.setIndex(side < 0 ? idx : idx.map((v, q) => idx[q - (q % 3) + [0, 2, 1][q % 3]]));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
    group.add(mesh);
    return { side, pos, geo, mesh };
  });
  // a gold fringe ribbon instead of a 1px line
  halves.forEach((h) => {
    const g = new THREE.BufferGeometry();
    const p = new Float32Array(NX * 2 * 3), id = [];
    for (let k = 0; k < NX - 1; k++) { const a = k * 2; id.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setAttribute("position", new THREE.BufferAttribute(p, 3).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(id);
    h.fringe = new THREE.Mesh(g, trim);
    h.fringe.frustumCulled = false;
    group.add(h.fringe);
  });

  let open = 0, time = 0, idle = 0;
  function layout() {
    for (const h of halves) {
      const { pos, side } = h;
      for (let j = 0; j < NY; j++) {
        const d = j / (NY - 1);
        const o = THREE.MathUtils.clamp(rows[j].o, -0.05, 1.08);
        const gather = 1 - o * 0.84;                   // share of the rail this row still covers
        const width = HALF_W * gather;
        const depth = 0.07 + (1 - gather) * 0.34;      // folds deepen as the cloth bunches
        const y = TOP - d * H + (d > 0.97 ? 0 : 0);
        const lift = o * o * d * 0.35;                  // the hem rises a little as it is swept into the wings
        const sway = Math.sin(time * 0.9 + d * 2.4 + side) * 0.035 * d + Math.sin(time * 0.37 + d * 5) * 0.02 * d;
        for (let k = 0; k < NX; k++) {
          const s = k / (NX - 1);                       // 0 = centre seam, 1 = outer edge
          // the seam edge leads, the outer edge is fixed in the wing
          const x = side * (HALF_W - (1 - s) * width);
          const phase = s * PLEATS * Math.PI * 2;
          const fold = Math.sin(phase) * depth * (0.75 + 0.25 * Math.sin(phase * 0.5 + d * 3));
          // the leading edge rolls back slightly, like heavy velvet
          const roll = (1 - s) < 0.04 ? -0.05 * (1 - (1 - s) / 0.04) : 0;
          const i = (j * NX + k) * 3;
          pos[i] = x + side * Math.sin(phase) * depth * 0.18;
          pos[i + 1] = Math.max(BOTTOM, y + lift * (1 - s * 0.6));
          pos[i + 2] = Z + fold + roll + sway * (1 - s * 0.7) - d * d * 0.04 * o;
        }
      }
      h.geo.attributes.position.needsUpdate = true;
      h.geo.computeVertexNormals();
      const fp = h.fringe.geometry.attributes.position;
      for (let k = 0; k < NX; k++) {
        const i = ((NY - 1) * NX + k) * 3;
        fp.setXYZ(k * 2, pos[i], pos[i + 1] + 0.06, pos[i + 2] + 0.01);
        fp.setXYZ(k * 2 + 1, pos[i], pos[i + 1] - 0.005, pos[i + 2] + 0.01);
      }
      fp.needsUpdate = true;
    }
  }
  layout();

  return {
    group,
    setOpen(v) { open = THREE.MathUtils.clamp(v, 0, 1); },
    get openAmount() { return rows[0].o; },
    /** Advances the cloth. Returns true while the springs are still travelling (shadows need redrawing). */
    update(dt) {
      dt = Math.min(dt, 0.1);
      time += dt;
      let moving = false;
      if (reducedMotion) { rows.forEach((r) => { r.o = open; r.v = 0; }); }
      else {
        // integrate each row's spring in small fixed steps
        const n = Math.ceil(dt / (1 / 120));
        const h = dt / n;
        for (let s = 0; s < n; s++) {
          for (let j = 0; j < NY; j++) {
            const r = rows[j];
            // each row is pulled by the rail and by the row above it (cloth is connected)
            const above = j === 0 ? open : rows[j - 1].o;
            const goal = j === 0 ? open : above * 0.55 + open * 0.45;
            const a = r.k * (goal - r.o) - r.c * r.v;
            r.v += a * h; r.o += r.v * h;
          }
        }
        moving = rows.some((r) => Math.abs(r.v) > 1e-4 || Math.abs(r.o - open) > 1e-4);
      }
      idle = moving ? 0 : idle + dt;
      // fully parked in the wings and still: nothing to draw differently
      if (!moving && open > 0.999 && idle > 1) return false;
      layout();
      return moving;
    },
  };
}
