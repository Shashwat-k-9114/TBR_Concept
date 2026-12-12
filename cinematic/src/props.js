/* Live props: the real TBR emblem in gold relief, and every printed thing in the venue
   (offer letter, certificates, feedback card, nameplates, door signs, podium signs, LED wall, hall-of-fame plates). */
import * as THREE from "three";

const GOLD = "#d9a64a", GOLD_HI = "#f6dc9a", PLUM = "#1d0a2a", INK = "#22152b", PAPER = "#f6f0e4";
const SERIF = '"Bodoni Moda", "Bodoni 72", Didot, Georgia, serif';
const SANS = 'Manrope, "Helvetica Neue", Arial, sans-serif';

/* ---------------------------------------------------------------- the emblem */
export async function createEmblem({ base, loader, height = 3 }) {
  const [shapesJson, map, nmap] = await Promise.all([
    fetch(base + "logo/shapes.json").then((r) => r.json()),
    loader.loadAsync(base + "logo/emblem.webp"),
    loader.loadAsync(base + "logo/emblem-n.webp"),
  ]);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const { w, h, shapes } = shapesJson;
  const s = 1 / h; // unit height; the group is scaled later
  const toV = ([x, y]) => new THREE.Vector2((x - w / 2) * s, (h / 2 - y) * s);
  const shapeObjs = shapes.map(({ outer, holes }) => {
    const sh = new THREE.Shape(outer.map(toV));
    (holes || []).forEach((hl) => sh.holes.push(new THREE.Path(hl.map(toV))));
    return sh;
  });
  const depth = 0.055;
  const geo = new THREE.ExtrudeGeometry(shapeObjs, { depth, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.006, bevelSegments: 3, curveSegments: 4, steps: 1 });
  geo.translate(0, 0, -depth / 2);
  // project the artwork straight onto the faces
  const p = geo.attributes.position, uv = geo.attributes.uv;
  const sw = w * s, shh = h * s;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / sw + 0.5, p.getY(i) / shh + 0.5);
  geo.computeVertexNormals();
  const face = new THREE.MeshStandardMaterial({ map, normalMap: nmap, normalScale: new THREE.Vector2(1.4, 1.4), metalness: 0.85, roughness: 0.38, envMapIntensity: 1.2, color: 0xd8d0c4 });
  const side = new THREE.MeshStandardMaterial({ color: 0xc8913a, metalness: 1, roughness: 0.26, envMapIntensity: 1.6 });
  const mesh = new THREE.Mesh(geo, [face, side]);
  mesh.castShadow = true;
  const group = new THREE.Group();
  group.name = "Emblem";
  group.add(mesh);
  group.scale.setScalar(height);
  return { group, mesh, aspect: w / h };
}

/* ---------------------------------------------------------------- canvas helpers */
function canvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return [c, c.getContext("2d")];
}
function tex(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function goldGrad(g, x0, y0, x1, y1) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  gr.addColorStop(0, "#8a5a17"); gr.addColorStop(0.3, "#e6bb63"); gr.addColorStop(0.5, "#fff0c2"); gr.addColorStop(0.7, "#d9a64a"); gr.addColorStop(1, "#7a4c12");
  return gr;
}
function guilloche(g, x, y, w, h, color) {
  g.save(); g.strokeStyle = color; g.globalAlpha = 0.16; g.lineWidth = 1;
  for (let k = 0; k < 46; k++) {
    g.beginPath();
    for (let t = 0; t <= Math.PI * 2 + 0.01; t += 0.02) {
      const r = 1 + 0.12 * Math.sin(7 * t + k * 0.35);
      const px = x + w / 2 + Math.cos(t) * (w * 0.36) * r * (0.6 + k / 120), py = y + h / 2 + Math.sin(t) * (h * 0.36) * r * (0.6 + k / 120);
      t === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
    }
    g.stroke();
  }
  g.restore();
}
function wrap(g, text, x, y, maxW, lh) {
  const words = text.split(" ");
  let line = "";
  for (const w of words) {
    const t = line ? line + " " + w : w;
    if (g.measureText(t).width > maxW && line) { g.fillText(line, x, y); line = w; y += lh; } else line = t;
  }
  if (line) g.fillText(line, x, y);
  return y + lh;
}
function stamp(g, emblem, x, y, size, alpha = 1) {
  if (!emblem) return;
  g.save(); g.globalAlpha = alpha;
  const r = emblem.width / emblem.height;
  g.drawImage(emblem, x - (size * r) / 2, y - size / 2, size * r, size);
  g.restore();
}
function sampleMark(g, W, H) {
  g.save(); g.translate(W - 70, 70); g.rotate(Math.PI / 4);
  g.fillStyle = "rgba(120,40,40,.75)"; g.font = `700 22px ${SANS}`; g.textAlign = "center";
  g.fillText("SAMPLE", 0, 8); g.restore();
}

/* ---------------------------------------------------------------- documents */
export function drawOfferLetter(emblem) {
  const W = 1240, H = 1754, [c, g] = canvas(W, H);
  g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
  paperGrain(g, W, H);
  g.fillStyle = PLUM; g.fillRect(0, 0, W, 210);
  g.fillStyle = goldGrad(g, 0, 0, W, 0); g.fillRect(0, 210, W, 6);
  stamp(g, emblem, 140, 105, 150);
  g.fillStyle = GOLD_HI; g.font = `600 54px ${SERIF}`; g.fillText("The Believing Room", 240, 102);
  g.font = `500 22px ${SANS}`; g.fillStyle = "#cdb6e0"; g.fillText("WHERE OPPORTUNITY MEETS BELIEF", 242, 146);
  g.fillStyle = INK; g.font = `500 24px ${SANS}`;
  g.fillText("Live on stage · Season 01 · New Delhi NCR", 110, 320);
  g.font = `italic 600 78px ${SERIF}`; g.fillStyle = "#3b1650"; g.fillText("Offer of Internship", 110, 460);
  g.fillStyle = goldGrad(g, 110, 0, 600, 0); g.fillRect(110, 490, 300, 4);
  g.fillStyle = INK; g.font = `400 32px ${SERIF}`;
  let y = 590;
  g.fillText("Dear Candidate,", 110, y); y += 80;
  g.font = `400 30px ${SERIF}`;
  y = wrap(g, "On the strength of the pitch you gave live on The Believing Room stage, and your answers to the panel, we are pleased to offer you an internship with our team.", 110, y, W - 220, 50);
  y += 26;
  y = wrap(g, "The panel believed in what you showed them in the room: how you think, how you build, and how you handle a hard question. Your offer letter, stipend and start date follow from the company directly.", 110, y, W - 220, 50);
  y += 26;
  y = wrap(g, "Welcome aboard. The stage was only the beginning.", 110, y, W - 220, 50);
  y += 120;
  g.font = `italic 400 54px ${SERIF}`; g.fillStyle = "#2a2a6a"; g.fillText("Hiring Partner", 110, y);
  g.fillStyle = INK; g.fillRect(110, y + 22, 380, 2);
  g.font = `500 22px ${SANS}`; g.fillText("FOR THE RECRUITING COMPANY", 110, y + 60);
  g.font = `400 21px ${SANS}`; g.fillStyle = "#6b5a72";
  g.fillText("Illustrative sample. Offers are made only by the recruiting company; taking part does not guarantee one.", 110, H - 90);
  sampleMark(g, W, H);
  return tex(c);
}
export function drawCertificate(emblem, kind) {
  const W = 1754, H = 1240, [c, g] = canvas(W, H);
  g.fillStyle = "#fbf6ea"; g.fillRect(0, 0, W, H);
  paperGrain(g, W, H);
  guilloche(g, 0, 0, W, H, "#7a3b9a");
  g.strokeStyle = goldGrad(g, 0, 0, W, H); g.lineWidth = 22; g.strokeRect(40, 40, W - 80, H - 80);
  g.strokeStyle = PLUM; g.lineWidth = 3; g.strokeRect(78, 78, W - 156, H - 156);
  stamp(g, emblem, W / 2, 230, 200);
  g.textAlign = "center";
  g.fillStyle = PLUM; g.font = `500 30px ${SANS}`; g.fillText("THE BELIEVING ROOM · SEASON 01", W / 2, 390);
  g.font = `italic 600 104px ${SERIF}`; g.fillStyle = "#3b1650";
  g.fillText(kind === "audience" ? "Certificate of Attendance" : "Certificate of Participation", W / 2, 520);
  g.font = `400 34px ${SERIF}`; g.fillStyle = INK; g.fillText("is presented to", W / 2, 610);
  g.font = `italic 400 88px ${SERIF}`; g.fillStyle = "#2a2a6a"; g.fillText("Your Name Here", W / 2, 730);
  g.fillStyle = goldGrad(g, W / 2 - 380, 0, W / 2 + 380, 0); g.fillRect(W / 2 - 380, 760, 760, 3);
  g.font = `400 34px ${SERIF}`; g.fillStyle = INK;
  g.fillText(kind === "audience" ? "for sitting in the house and watching talent meet belief, live." : "for pitching live on stage to a panel of hiring companies.", W / 2, 840);
  g.font = `500 24px ${SANS}`; g.fillStyle = "#6b5a72";
  g.fillText("1 NOVEMBER 2026 · BIT NOIDA AUDITORIUM", W / 2, 920);
  g.fillText("VERIFY AT THEBELIEVINGROOM.COM/VERIFY", W / 2, 1110);
  // seal
  g.save(); g.translate(W - 300, H - 290);
  g.fillStyle = goldGrad(g, -110, -110, 110, 110); g.beginPath();
  for (let k = 0; k < 48; k++) { const a = (k / 48) * Math.PI * 2, r = k % 2 ? 110 : 122; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  g.fill(); g.fillStyle = "#b07a24"; g.beginPath(); g.arc(0, 0, 86, 0, Math.PI * 2); g.fill();
  stamp(g, emblem, 0, 0, 120, 0.95); g.restore();
  g.textAlign = "left"; sampleMark(g, W, H);
  return tex(c);
}
export function drawFeedback(emblem) {
  const W = 1240, H = 1754, [c, g] = canvas(W, H);
  g.fillStyle = "#fffaf0"; g.fillRect(0, 0, W, H); paperGrain(g, W, H);
  g.fillStyle = PLUM; g.fillRect(0, 0, W, 150);
  stamp(g, emblem, 100, 75, 100);
  g.fillStyle = GOLD_HI; g.font = `600 44px ${SERIF}`; g.fillText("Panel feedback", 175, 92);
  g.font = `500 22px ${SANS}`; g.fillStyle = "#cdb6e0"; g.fillText("FOR EVERY CANDIDATE, WHATEVER THE RESULT", 640, 88);
  const rows = [["Clarity of the pitch", 0.86], ["Depth behind the demo", 0.74], ["Answers under questions", 0.68], ["Delivery and presence", 0.81], ["Potential the panel sees", 0.9]];
  let y = 270;
  g.fillStyle = INK; g.font = `500 26px ${SANS}`;
  for (const [label, v] of rows) {
    g.fillStyle = INK; g.fillText(label, 100, y);
    g.fillStyle = "#e9e0ef"; g.fillRect(100, y + 22, W - 200, 22);
    g.fillStyle = goldGrad(g, 100, 0, 100 + (W - 200) * v, 0); g.fillRect(100, y + 22, (W - 200) * v, 22);
    y += 120;
  }
  y += 30;
  g.fillStyle = "#3b1650"; g.font = `italic 600 46px ${SERIF}`; g.fillText("What the panel said", 100, y); y += 70;
  g.fillStyle = INK; g.font = `italic 400 32px ${SERIF}`;
  y = wrap(g, "“The demo was strong and you clearly built it yourself. Open with the problem, not the stack. When we pushed on scale you paused, then reasoned it out. That is exactly what we hire for.”", 100, y, W - 200, 52);
  y += 40;
  g.font = `600 26px ${SANS}`; g.fillStyle = "#3b1650"; g.fillText("Next step", 100, y); y += 46;
  g.font = `400 28px ${SERIF}`; g.fillStyle = INK;
  wrap(g, "Tighten the first thirty seconds, keep the live demo, and bring one number that proves impact.", 100, y, W - 200, 46);
  g.font = `400 21px ${SANS}`; g.fillStyle = "#6b5a72"; g.fillText("Illustrative sample of the feedback format.", 100, H - 80);
  sampleMark(g, W, H);
  return tex(c);
}
function paperGrain(g, W, H) {
  const img = g.getImageData(0, 0, W, H), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 9; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(img, 0, 0);
}

/* ---------------------------------------------------------------- signs */
export function drawPlate(lines, { w = 1024, h = 256, bg = PLUM, fg = null, kicker = null, color = null } = {}) {
  const [c, g] = canvas(w, h);
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#2a1038"); gr.addColorStop(1, bg); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.strokeStyle = goldGrad(g, 0, 0, w, 0); g.lineWidth = h * 0.05; g.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h * 0.1 > 0 ? h - h * 0.1 : h);
  g.textAlign = "center"; g.textBaseline = "middle";
  if (color) { g.fillStyle = color; g.fillRect(w / 2 - h * 0.6, h * 0.2, h * 1.2, h * 0.025); }
  if (kicker) { g.fillStyle = "#cdb6e0"; g.font = `600 ${h * 0.11}px ${SANS}`; g.fillText(kicker.toUpperCase().split("").join(" "), w / 2, h * 0.31); }
  g.fillStyle = fg || goldGrad(g, 0, 0, w, h);
  const main = Array.isArray(lines) ? lines : [lines];
  const size = h * (kicker ? 0.3 : 0.42) / Math.max(1, main.length * 0.85);
  g.font = `600 ${size}px ${SERIF}`;
  main.forEach((ln, i) => g.fillText(ln, w / 2, h * (kicker ? 0.62 : 0.52) + (i - (main.length - 1) / 2) * size * 1.1, w * 0.9));
  return tex(c);
}

/* ---------------------------------------------------------------- LED wall: a live, redrawn canvas */
export function createLed(emblem) {
  const W = 1536, H = 792, [c, g] = canvas(W, H);
  const t = tex(c);
  const msgs = [
    ["Season 02", "is being cast"],
    ["More stages", "across NCR"],
    ["Your hiring", "partner"],
    ["Something", "backstage"],
  ];
  let last = -1;
  function draw(mode, k, time, extra = {}) {
    const key = mode + ":" + k + ":" + Math.floor(time * 4) + ":" + (extra.brand || "") + ":" + (extra.secs ?? "") + ":" + (extra.prompt || "") + ":" + (extra.done ? 1 : 0);
    if (key === last) return; last = key;
    const gr = g.createRadialGradient(W / 2, H * 0.4, 50, W / 2, H / 2, W * 0.7);
    gr.addColorStop(0, "#3a1658"); gr.addColorStop(1, "#0b0412");
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // pixel grid, like a real LED panel
    g.fillStyle = "rgba(0,0,0,.28)";
    for (let x = 0; x < W; x += 6) g.fillRect(x, 0, 1, H);
    for (let y = 0; y < H; y += 6) g.fillRect(0, y, W, 1);
    g.textAlign = "center"; g.textBaseline = "middle";
    if (mode === "logo") {
      stamp(g, emblem, W / 2, H * 0.43, H * 0.58);
      g.fillStyle = goldGrad(g, W * 0.25, 0, W * 0.75, 0); g.font = `600 64px ${SERIF}`;
      g.fillText("The Believing Room", W / 2, H * 0.83);
    } else if (mode === "rec") {
      stamp(g, emblem, W / 2, H * 0.4, H * 0.5);
      g.fillStyle = "#ff3b30"; g.beginPath(); g.arc(W / 2 - 150, H * 0.82, 16, 0, Math.PI * 2); if (Math.floor(time * 2) % 2) g.fill();
      g.fillStyle = "#fff"; g.font = `600 52px ${SANS}`; g.fillText("LIVE · ON AIR", W / 2 + 20, H * 0.82);
    } else if (mode === "brand") {
      // a sponsor's name in lights: typed live by the visitor
      g.fillStyle = "#cdb6e0"; g.font = `600 34px ${SANS}`; g.fillText("P R E S E N T E D   B Y", W / 2, H * 0.23);
      const name = (extra.brand || "Your brand").slice(0, 32);
      let size = 190;
      g.font = `italic 600 ${size}px ${SERIF}`;
      while (g.measureText(name).width > W * 0.84 && size > 60) { size -= 6; g.font = `italic 600 ${size}px ${SERIF}`; }
      g.fillStyle = goldGrad(g, W * 0.12, 0, W * 0.88, 0); g.fillText(name, W / 2, H * 0.48);
      g.fillStyle = "rgba(245,220,147,.55)"; g.fillRect(W / 2 - 200, H * 0.66, 400, 2);
      stamp(g, emblem, W / 2 - 250, H * 0.8, 74);
      g.textAlign = "left"; g.fillStyle = "#f6dc9a"; g.font = `500 44px ${SERIF}`; g.fillText("The Believing Room", W / 2 - 200, H * 0.805); g.textAlign = "center";
    } else if (mode === "timer") {
      // the pitch practice clock
      g.fillStyle = "#ff3b30"; g.beginPath(); g.arc(W / 2 - 210, H * 0.14, 12, 0, Math.PI * 2); if (Math.floor(time * 2) % 2) g.fill();
      g.fillStyle = "#cdb6e0"; g.font = `600 32px ${SANS}`; g.fillText("L I V E   ·   P I T C H   P R A C T I C E", W / 2 + 20, H * 0.14);
      g.fillStyle = goldGrad(g, W * 0.25, 0, W * 0.75, 0); g.font = `italic 600 ${extra.done ? 230 : 280}px ${SERIF}`;
      g.fillText(extra.done ? "Time." : `0:${String(Math.max(0, Math.ceil(extra.secs || 0))).padStart(2, "0")}`, W / 2, H * 0.46);
      g.fillStyle = "#f8f2e7"; g.font = `500 46px ${SANS}`;
      const words = String(extra.prompt || "").split(" "); let line = "", y = H * 0.76; const lines = [];
      for (const w of words) { const t2 = line ? line + " " + w : w; if (g.measureText(t2).width > W * 0.8 && line) { lines.push(line); line = w; } else line = t2; }
      if (line) lines.push(line);
      lines.slice(0, 2).forEach((ln, i) => g.fillText(ln, W / 2, y + i * 58));
    } else {
      const [a, b] = msgs[k % msgs.length];
      g.fillStyle = "#cdb6e0"; g.font = `600 34px ${SANS}`; g.fillText("COMING NEXT", W / 2, H * 0.22);
      g.fillStyle = goldGrad(g, W * 0.2, 0, W * 0.8, 0); g.font = `italic 600 140px ${SERIF}`;
      g.fillText(a, W / 2, H * 0.46); g.fillText(b, W / 2, H * 0.7);
    }
    t.needsUpdate = true;
  }
  draw("logo", 0, 0);
  return { texture: t, draw };
}

/* ---------------------------------------------------------------- camera monitor overlay */
export function createMonitorOverlay() {
  const W = 512, H = 288, [c, g] = canvas(W, H);
  const t = tex(c);
  let lastSec = -1;
  return {
    texture: t,
    draw(time) {
      const f = Math.floor(time * 25);
      if (f === lastSec) return; lastSec = f;
      g.clearRect(0, 0, W, H);
      g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 1;
      g.strokeRect(W / 3, 0, 0.01, H); g.strokeRect((2 * W) / 3, 0, 0.01, H); g.strokeRect(0, H / 3, W, 0.01); g.strokeRect(0, (2 * H) / 3, W, 0.01);
      g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = 2;
      const m = 18;
      [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]].forEach(([x, y, sx, sy]) => { g.beginPath(); g.moveTo(x + 24 * sx, y); g.lineTo(x, y); g.lineTo(x, y + 24 * sy); g.stroke(); });
      g.fillStyle = "#ff3b30"; if (Math.floor(time * 1.5) % 2) { g.beginPath(); g.arc(34, 38, 7, 0, 7); g.fill(); }
      g.font = "600 17px ui-monospace, Menlo, monospace"; g.fillStyle = "#fff";
      g.fillText("REC", 48, 44);
      const s = Math.floor(time), tc = `00:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}:${String(f % 25).padStart(2, "0")}`;
      g.fillText(tc, W - 150, 44);
      g.fillText("4K  25P  ISO 800  5600K", 30, H - 26);
      g.fillText("T2.1  35mm", W - 120, H - 26);
      t.needsUpdate = true;
    },
  };
}

/* ---------------------------------------------------------------- partner plates for the hall of fame */
export async function drawPartnerPlate(src, name) {
  const W = 1024, H = 790, [c, g] = canvas(W, H);
  g.fillStyle = "#f7f1e3"; g.fillRect(0, 0, W, H); paperGrain(g, W, H);
  g.strokeStyle = "rgba(160,120,60,.5)"; g.lineWidth = 3; g.strokeRect(40, 40, W - 80, H - 80);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
    const maxW = W * 0.62, maxH = H * 0.42, r = Math.min(maxW / img.width, maxH / img.height);
    const dw = img.width * r, dh = img.height * r;
    if (/campusgarh/i.test(src)) { g.fillStyle = "#1d0a2a"; g.fillRect(W / 2 - dw / 2 - 30, H * 0.42 - dh / 2 - 24, dw + 60, dh + 48); }
    g.drawImage(img, W / 2 - dw / 2, H * 0.42 - dh / 2, dw, dh);
  } catch { /* logo missing: the name plate still reads */ }
  g.textAlign = "center"; g.fillStyle = "#3b1650"; g.font = `italic 600 52px ${SERIF}`; g.fillText(name, W / 2, H * 0.8);
  g.fillStyle = "#8a6a2a"; g.font = `600 20px ${SANS}`; g.fillText("HIRED IN THE ROOM · SEASON 01", W / 2, H * 0.88);
  return tex(c);
}

/* ---------------------------------------------------------------- a generic CV, for the pile */
export function drawCV() {
  const W = 512, H = 724, [c, g] = canvas(W, H);
  g.fillStyle = "#f4f1ea"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#3b3b44"; g.fillRect(40, 44, 210, 22);
  g.fillStyle = "#9a9aa6"; g.fillRect(40, 78, 150, 9); g.fillRect(40, 94, 120, 9);
  g.fillStyle = "#c9c9d2"; g.fillRect(W - 130, 40, 90, 90);
  let y = 160;
  for (let sct = 0; sct < 4; sct++) {
    g.fillStyle = "#55556a"; g.fillRect(40, y, 120, 12); y += 30;
    for (let l = 0; l < 5; l++) { g.fillStyle = "#b9b9c4"; g.fillRect(40, y, W - 80 - Math.random() * 120, 7); y += 17; }
    y += 22;
  }
  return tex(c);
}
