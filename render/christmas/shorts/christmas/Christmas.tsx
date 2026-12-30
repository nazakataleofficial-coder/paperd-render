// PaperD Films Survival Week 26 · "In Cold Water, Float for One Minute." slot 3 Jan 2027 22:00 PKT
// 1-10-1: ~1 minute saans control float, ~10 minute meaningful movement (kashti/pakdo/ishara),
// ~1 ghanta hosh. CAVEAT SAAF: numbers ANDAZA hain, timer ka waada NAHI, thanda paani waqt
// tez churata hai, plan life jacket pehne hue ke liye hai. Door kinara teerna mana, kashti sath raho.
// Character FINAL lock: gol face + wahi torso, patli kaali lakir tangen/baazu, chhote haath 0.48,
// geelay chipke kaale baal + narangi life jacket + neeli jacket LEFT bara saaf, prop FAR RIGHT bara,
// character/prop overlap mixup bilkul nahi. Background gehra neela jheel + barf kinara (PURPLE NAHI),
// caption Style 8, hook pehle 5s, camera continuously TEZ subject par, asal character movement.
import React, { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { AbsoluteFill, continueRender, delayRender, registerRoot, Composition, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { buildCharacter, disposeCharacter, type Env, type Style3 } from "../../kit/character/build";
import { type Pose3, type V3, type Face } from "../../kit/character/skeleton";
import { Builder } from "../../kit/builder";
import { INK } from "../../kit/ink";
import { applySiteLight } from "../../kit/character/paint";
import { mountLights } from "./lights";
import { mix, clamp, blinkAt, talk } from "../../kit/character/motion";
import { WORDS } from "./words";

export const FPS = 30, WIDTH = 1080, HEIGHT = 1920;
const D = 0.5;
export const FRAMES = WORDS[WORDS.length - 1].f1 + 60;
const norm = (s: string) => s.replace(/[^a-z0-9]/gi, "").toLowerCase();
let seqCursor = 0;
const seqF = (seq: string) => {
  const want = seq.split(" ").map(norm);
  for (let i = seqCursor; i + want.length <= WORDS.length; i++)
    if (want.every((w, k) => norm(WORDS[i + k].t) === w)) { seqCursor = i + want.length; return WORDS[i].f0; }
  return 0;
};
const wf = (word: string, k = 0) => WORDS.filter((w) => norm(w.t) === norm(word))[k]?.f0 ?? 0;
// 18 beats: float+munh ek, kashti charhna ek, recap+sawal ek
const STARTS = ["You just fell", "That first swim", "Cold water makes",
  "So your first", "Wearing a life", "Float on your",
  "Do not thrash", "Then you have", "Use them for",
  "Do not waste", "Most capsized boats", "Stay with it",
  "After that one", "Slow your heat", "But hear the",
  "Colder water steals", "So wear it", "Float first Move"].map(seqF);
export const BOUNDS = [0, ...STARTS.slice(1).map((f) => Math.max(1, f - 5)), FRAMES];
const NSC = 18;
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < NSC; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };
const ease = (q: number) => q * q * (3 - 2 * q);

const heroStyle: Style3 = {
  stripeA: "#f97316", stripeB: "#ea580c", bandana: "#0f766e", dots: "#ffffff",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  hat: null,
  hair: { color: "#0a0a0a", theta: 0.92, amp: 0.02, spikes: 2, tufts: 1, vol: 0.04 }, // geelay chipke baal
  clothes: [
    { t: "plain", color: "#f97316" },              // narangi life jacket
    { t: "band", s0: 0.28, s1: 0.34, color: "#fef08a" }, // reflective patti
    { t: "band", s0: 0.5, s1: 0.56, color: "#111827" }, // strap
    { t: "band", s0: 0.86, s1: 0.96, color: "#1d4ed8" }, // neeli jacket neeche
  ],
};

function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// gehra neela jheel: oopar thanda aasmaan, door barf pahar, kinare barf — purple bilkul nahi
const wallTex = tex(1024, 1024, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 1024);
  gr.addColorStop(0, "#7dd3fc"); gr.addColorStop(0.38, "#38bdf8"); gr.addColorStop(0.62, "#0369a1"); gr.addColorStop(1, "#082f49");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = "#fef9c3"; g.beginPath(); g.arc(856, 130, 62, 0, 7); g.fill(); // thanda suraj
  // door barf pahar
  for (const [x, w, h] of [[40, 340, 190], [350, 420, 240], [690, 380, 200]] as [number, number, number][]) {
    g.fillStyle = "#155e75"; g.beginPath(); g.moveTo(x, 640); g.lineTo(x + w / 2, 640 - h); g.lineTo(x + w, 640); g.closePath(); g.fill();
    g.fillStyle = "#f0f9ff"; g.beginPath(); g.moveTo(x + w / 2 - 62, 640 - h + 92); g.lineTo(x + w / 2, 640 - h); g.lineTo(x + w / 2 + 62, 640 - h + 92);
    g.lineTo(x + w / 2 + 24, 640 - h + 66); g.lineTo(x + w / 2 - 8, 640 - h + 88); g.lineTo(x + w / 2 - 34, 640 - h + 62); g.closePath(); g.fill();
  }
  // cheed ke darakht kinaron par (darmiyan saaf)
  for (const x of [36, 104, 884, 952]) {
    g.fillStyle = "#3f2d1d"; g.fillRect(x + 18, 700, 16, 90);
    g.fillStyle = "#14532d";
    for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(x - 8 + i * 10, 720 - i * 62); g.lineTo(x + 26, 600 - i * 62); g.lineTo(x + 60 - i * 10, 720 - i * 62); g.closePath(); g.fill(); }
    g.fillStyle = "rgba(240,249,255,0.85)"; g.beginPath(); g.ellipse(x + 26, 606, 30, 12, 0, 0, 7); g.fill();
  }
  // barf ke tukde paani par door
  for (let i = 0; i < 26; i++) {
    g.fillStyle = "rgba(224,242,254,0.75)";
    g.beginPath(); g.ellipse((i * 211) % 1024, 700 + ((i * 89) % 260), 34 + (i % 4) * 12, 9, 0, 0, 7); g.fill();
  }
});
const floorTex = tex(1024, 512, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, "#075985"); gr.addColorStop(0.5, "#0c4a6e"); gr.addColorStop(1, "#082f49");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
  g.strokeStyle = "rgba(125,211,252,0.55)"; g.lineWidth = 7; g.lineCap = "round";
  for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) {
    g.beginPath(); g.arc(90 + j * 270 + (i % 2) * 80, 46 + i * 56, 52, 0.25, Math.PI - 0.25); g.stroke();
  }
  for (let i = 0; i < 40; i++) {
    g.fillStyle = "rgba(240,249,255,0.8)";
    g.beginPath(); g.ellipse((i * 173) % 1024, (i * 97) % 480, 20, 6, 0, 0, 7); g.fill();
  }
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(2, 1);
const chipTex = (lines: string[], accent = "#fde047") => tex(640, 320, (g) => {
  g.clearRect(0, 0, 640, 320);
  g.beginPath(); g.roundRect(14, 14, 612, 292, 46);
  g.fillStyle = "rgba(8,47,73,0.97)"; g.fill();
  g.lineWidth = 12; g.strokeStyle = "#38bdf8"; g.stroke();
  g.textAlign = "center";
  const n = lines.length;
  lines.forEach((ln, i) => {
    const size = ln.length > 17 ? 44 : ln.length > 14 ? 52 : ln.length > 11 ? 62 : ln.length > 8 ? 76 : 100;
    g.font = `900 ${size}px Arial`;
    g.fillStyle = i === 0 ? accent : "#ffffff";
    g.fillText(ln, 320, 160 + (i - (n - 1) / 2) * 100 + size * 0.36);
  });
});
const iconTex = (kind: "x" | "tick") => tex(320, 320, (g) => {
  g.clearRect(0, 0, 320, 320);
  g.beginPath(); g.arc(160, 160, 140, 0, 7);
  g.fillStyle = kind === "x" ? "#dc2626" : "#16a34a"; g.fill();
  g.lineWidth = 16; g.strokeStyle = "#ffffff"; g.stroke();
  g.lineWidth = 44; g.lineCap = "round"; g.strokeStyle = "#ffffff";
  g.beginPath();
  if (kind === "x") { g.moveTo(100, 100); g.lineTo(220, 220); g.moveTo(220, 100); g.lineTo(100, 220); }
  else { g.moveTo(88, 168); g.lineTo(142, 222); g.lineTo(238, 96); }
  g.stroke();
});
const M = (color: string, rough = 0.85) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.05 });
const MT = (t: THREE.Texture, rough = 0.95) => new THREE.MeshStandardMaterial({ map: t, roughness: rough, metalness: 0 });
const EM = (color: string, i = 1.3) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: i, roughness: 0.5 });
function chip(lines: string[], w: number, accent?: string) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 2),
    new THREE.MeshBasicMaterial({ map: chipTex(lines, accent), transparent: true, depthWrite: false }));
  m.userData.noInk = true; m.renderOrder = 5;
  return m;
}
function icon(kind: "x" | "tick", w: number) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w),
    new THREE.MeshBasicMaterial({ map: iconTex(kind), transparent: true, depthWrite: false }));
  m.userData.noInk = true; m.renderOrder = 6;
  return m;
}
const board = (B: Builder) => B.box(1.7, 2.2, 0.12, M("#e0f2fe", 0.6), 0, 1.62, 0, 0.08);
function arrow(B: Builder, x: number, y: number, z: number, rotZ: number, color: string, s = 1) {
  B.box(0.72 * s, 0.2 * s, 0.08, EM(color, 1.05), x, y, z, 0.04, [0, 0, rotZ]);
  const hx = x + Math.cos(rotZ) * 0.48 * s, hy = y + Math.sin(rotZ) * 0.48 * s;
  B.box(0.34 * s, 0.34 * s, 0.08, EM(color, 1.05), hx, hy, z, 0.03, [0, 0, rotZ + Math.PI / 4]);
}
function waves(B: Builder, y: number, z: number, color = "#0284c7") {
  for (let i = 0; i < 4; i++) B.ball(0.24, EM(color, 0.75), -0.62 + i * 0.42, y + (i % 2 ? 0.06 : -0.04), z, [1.3, 0.55, 0.5]);
}
function boatHull(B: Builder, x: number, y: number, z: number, s = 1, flip = false) {
  // ulti kashti: gol penda oopar, kinara neeche
  B.ball(0.85 * s, M("#b45309", 0.7), x, y, z, [1.25, 0.62, 0.72]);
  B.box(1.9 * s, 0.18 * s, 0.9 * s, M("#92400e", 0.7), x, y - 0.34 * s, z, 0.06);
  B.box(1.5 * s, 0.14 * s, 0.7 * s, M("#f59e0b", 0.7), x, y + 0.34 * s, z, 0.05, [0, 0, flip ? 0.06 : -0.06]);
  B.cyl(0.07 * s, 0.8 * s, M("#78350f", 0.7), x + 0.72 * s, y + 0.2 * s, z, [0, 0, 0.5], 10); // chappu
}
function clockFace(B: Builder, x: number, y: number, z: number, r: number, frac: number, color: string) {
  B.cyl(r, 0.1, M("#f8fafc", 0.5), x, y, z, [Math.PI / 2, 0, 0], 32);
  B.cyl(r * 0.86, 0.11, EM(color, 0.55), x, y, z + 0.01, [Math.PI / 2, 0, 0], 32);
  B.cyl(r * 0.62, 0.12, M("#f8fafc", 0.5), x, y, z + 0.02, [Math.PI / 2, 0, 0], 32);
  const a = Math.PI / 2 - frac * Math.PI * 2;
  B.box(0.07, r * 0.78, 0.06, M("#111827", 0.5), x + Math.cos(a) * r * 0.36, y + Math.sin(a) * r * 0.36, z + 0.1, 0.02, [0, 0, a - Math.PI / 2]);
  B.ball(0.09, M("#dc2626", 0.5), x, y, z + 0.12);
}
function numSign(txt: string, w: number, bg = "#082f49", fg = "#ffffff") {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w),
    new THREE.MeshBasicMaterial({ map: tex(320, 320, (g) => {
      g.fillStyle = bg; g.beginPath(); g.roundRect(10, 10, 300, 300, 52); g.fill();
      g.lineWidth = 14; g.strokeStyle = "#38bdf8"; g.stroke();
      g.fillStyle = fg; g.textAlign = "center"; g.font = `900 ${txt.length > 1 ? 170 : 220}px Arial`;
      g.fillText(txt, 160, 238);
    }), transparent: true, depthWrite: false }));
  m.userData.noInk = true; m.renderOrder = 6;
  return m;
}

/* ---------- props FAR RIGHT bare saaf ---------- */
function buildSplash() { // bara chhapaka + ulti kashti
  const g = new THREE.Group(); const B = new Builder(); board(B);
  boatHull(B, 0, 1.15, 0.18, 0.78);
  for (let i = 0; i < 9; i++) {
    const a = (i / 8) * Math.PI;
    B.ball(0.13, EM("#bae6fd", 1.0), Math.cos(a) * 0.72, 1.72 + Math.sin(a) * 0.62, 0.34, [0.8, 1.5, 0.6]);
  }
  waves(B, 0.72, 0.3);
  g.add(B.done()); return g;
}
function buildShoreSwim() { // door kinara, teerna mana
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.ball(0.55, M("#166534", 0.8), 0.45, 2.25, 0.16, [1.3, 0.75, 0.5]); // door kinara
  B.ball(0.3, M("#f0f9ff", 0.7), 0.45, 2.62, 0.2, [1.4, 0.5, 0.5]);
  arrow(B, -0.35, 1.55, 0.32, 0.5, "#dc2626", 1.15); // teerne ka teer kata
  B.box(1.15, 0.14, 0.07, EM("#dc2626", 1.1), -0.3, 1.55, 0.42, 0.03, [0, 0, -0.7]);
  waves(B, 0.85, 0.28);
  g.add(B.done()); return g;
}
function buildGasp() { // munh close-up, saans khinchti, boondein
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.ball(0.62, M("#FFD9B3", 0.7), 0, 1.95, 0.16); // bara gol chehra
  B.ball(0.2, M("#7f1d1d", 0.6), 0, 1.62, 0.68, [0.85, 1.15, 0.5]); // khula munh gasp
  B.ball(0.09, M("#111827", 0.5), -0.26, 2.22, 0.72); B.ball(0.09, M("#111827", 0.5), 0.26, 2.22, 0.72);
  for (const [x, y] of [[-0.62, 1.5], [0.62, 1.5], [-0.45, 1.15], [0.45, 1.15], [0, 1.02]] as [number, number][])
    B.ball(0.11, EM("#38bdf8", 1.0), x, y, 0.5, [0.75, 1.5, 0.6]); // boondein munh taraf
  g.add(B.done()); return g;
}
function buildBreath() { // saans ka daira aahista
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.ball(0.38, M("#FFD9B3", 0.7), 0, 2.45, 0.16);
  B.box(0.78, 0.85, 0.12, M("#f97316", 0.75), 0, 1.68, 0.14, 0.2); // life jacket seena
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    B.ball(0.09, EM(i % 2 ? "#7dd3fc" : "#e0f2fe", 1.1), Math.cos(a) * 0.58, 1.72 + Math.sin(a) * 0.58, 0.44, [1, 1, 0.6]);
  }
  B.ball(0.16, EM("#ffffff", 1.1), -0.16, 1.82, 0.5, [1.35, 0.6, 0.5]);
  B.ball(0.13, EM("#ffffff", 1.1), 0.2, 1.58, 0.5, [1.35, 0.6, 0.5]);
  g.add(B.done()); return g;
}
function buildNumbers() { // 1 - 10 - 1 bare number
  const g = new THREE.Group(); const B = new Builder(); board(B);
  waves(B, 0.78, 0.26);
  g.add(B.done());
  const n1 = numSign("1", 0.78, "#082f49", "#7dd3fc"); n1.position.set(-0.55, 2.25, 0.3); g.add(n1);
  const n10 = numSign("10", 0.92, "#14532d", "#bbf7d0"); n10.position.set(0.42, 2.2, 0.3); g.add(n10);
  const n1b = numSign("1", 0.78, "#713f12", "#fde68a"); n1b.position.set(-0.08, 1.28, 0.3); g.add(n1b);
  return g;
}
function buildFloat() { // peeth bal float, munh naak oopar
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.ball(0.34, M("#FFD9B3", 0.7), -0.55, 1.95, 0.24); // sar oopar
  B.box(1.05, 0.42, 0.14, M("#f97316", 0.75), 0.18, 1.82, 0.2, 0.18, [0, 0, -0.1]); // life jacket jism satah par
  B.box(0.7, 0.16, 0.08, M("#111827", 0.6), 0.18, 1.98, 0.32, 0.04, [0, 0, -0.1]); // strap
  arrow(B, -0.55, 2.5, 0.34, Math.PI / 2, "#16a34a", 0.8); // munh oopar teer
  waves(B, 1.32, 0.3); waves(B, 0.95, 0.26, "#0ea5e9");
  g.add(B.done()); return g;
}
function buildThrash() { // haath marna mana, lehren shaant
  const g = new THREE.Group(); const B = new Builder(); board(B);
  for (const [x, r] of [[-0.42, 0.7], [0.42, -0.7]] as [number, number][]) {
    B.box(0.16, 0.85, 0.09, M("#111827", 0.6), x, 2.0, 0.24, 0.05, [0, 0, r]); // baazu lakir
    B.ball(0.17, M("#FFC4A3", 0.7), x + Math.sin(r) * -0.42, 2.42, 0.28); // chhota haath
  }
  B.box(1.2, 0.15, 0.07, EM("#dc2626", 1.1), 0, 2.05, 0.42, 0.03, [0, 0, -0.55]);
  waves(B, 1.25, 0.3, "#38bdf8"); waves(B, 0.92, 0.26, "#7dd3fc");
  g.add(B.done()); return g;
}
function buildClock10() { // 10 minute ghadi hara zone
  const g = new THREE.Group(); const B = new Builder(); board(B);
  clockFace(B, 0, 1.95, 0.2, 0.72, 10 / 60, "#22c55e");
  waves(B, 0.85, 0.28);
  g.add(B.done());
  const n = numSign("10", 0.62, "#14532d", "#bbf7d0"); n.position.set(0.52, 1.08, 0.34); g.add(n);
  return g;
}
function buildClimb() { // kashti par charhna + seeti
  const g = new THREE.Group(); const B = new Builder(); board(B);
  boatHull(B, -0.12, 1.05, 0.16, 0.85);
  B.ball(0.3, M("#FFD9B3", 0.7), 0.42, 2.05, 0.34); // charhta sar
  B.box(0.55, 0.62, 0.12, M("#f97316", 0.75), 0.3, 1.55, 0.32, 0.16, [0, 0, 0.35]); // jism kashti kinare
  arrow(B, -0.55, 1.95, 0.36, Math.PI / 2, "#16a34a", 0.95); // oopar charho teer
  B.cyl(0.13, 0.34, EM("#facc15", 0.9), -0.55, 1.32, 0.4, [0, 0, Math.PI / 2], 14); // seeti
  waves(B, 0.68, 0.28);
  g.add(B.done()); return g;
}
function buildBoatSpot() { // kashti bari, sar chhota nuqta, rescue nazar
  const g = new THREE.Group(); const B = new Builder(); board(B);
  boatHull(B, -0.18, 1.35, 0.16, 0.95);
  B.ball(0.17, M("#FFD9B3", 0.7), 0.68, 1.02, 0.3); // chhota sar nuqta
  B.cyl(0.42, 0.07, EM("#facc15", 0.9), -0.18, 2.35, 0.3, [Math.PI / 2, 0, 0], 28); // nazar daira kashti gird
  B.cyl(0.3, 0.08, EM("#fef9c3", 0.8), -0.18, 2.35, 0.31, [Math.PI / 2, 0, 0], 28);
  waves(B, 0.72, 0.28);
  g.add(B.done()); return g;
}
function buildBoots() { // bootay kapde tairte, utarna mana
  const g = new THREE.Group(); const B = new Builder(); board(B);
  for (const x of [-0.4, 0.4]) {
    B.box(0.34, 0.85, 0.16, M("#1e3a8a", 0.75), x, 1.95, 0.2, 0.1, [0, 0, x < 0 ? 0.14 : -0.14]); // tang kapda
    B.box(0.62, 0.3, 0.2, EM("#111827", 0.55), x, 1.42, 0.28, 0.1); // bara boot
    B.ball(0.13, EM("#bae6fd", 1.0), x - 0.2, 1.12, 0.36, [1, 1.3, 0.6]); // hawa bulbula
    B.ball(0.1, EM("#e0f2fe", 1.0), x + 0.22, 1.05, 0.36, [1, 1.3, 0.6]);
  }
  waves(B, 0.82, 0.28, "#38bdf8");
  g.add(B.done()); return g;
}
function buildClockHour() { // 1 ghanta ghadi peela zone
  const g = new THREE.Group(); const B = new Builder(); board(B);
  clockFace(B, 0, 1.95, 0.2, 0.72, 0.92, "#f59e0b");
  waves(B, 0.85, 0.28);
  g.add(B.done());
  const n = numSign("1h", 0.62, "#713f12", "#fde68a"); n.position.set(0.52, 1.08, 0.34); g.add(n);
  return g;
}
function buildHelp() { // HELP position simta jism
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.ball(0.34, M("#FFD9B3", 0.7), -0.48, 2.15, 0.24);
  B.ball(0.58, M("#f97316", 0.75), 0.1, 1.78, 0.18, [1.2, 0.95, 0.6]); // simta life-jacket jism
  B.box(0.68, 0.24, 0.1, M("#1e3a8a", 0.75), 0.34, 1.32, 0.36, 0.08, [0, 0, -0.5]); // ghutne seenay taraf
  B.cyl(0.5, 0.08, EM("#38bdf8", 0.85), 0.05, 1.82, 0.44, [Math.PI / 2, 0, 0], 28); // garmi daira
  B.cyl(0.38, 0.09, EM("#e0f2fe", 0.7), 0.05, 1.82, 0.45, [Math.PI / 2, 0, 0], 28);
  waves(B, 0.85, 0.28);
  g.add(B.done()); return g;
}
function buildEstimate() { // numbers dhundlay, barf, waada nahi
  const g = new THREE.Group(); const B = new Builder(); board(B);
  for (let i = 0; i < 12; i++)
    B.ball(0.12, EM("#e0f2fe", 1.0), -0.65 + (i % 4) * 0.44, 2.5 - Math.floor(i / 4) * 0.5, 0.42, [1, 1, 0.55]); // barf
  B.box(1.25, 0.15, 0.07, EM("#dc2626", 1.1), 0, 1.0, 0.4, 0.03, [0, 0, -0.18]); // waada kata lakeer
  waves(B, 0.72, 0.26);
  g.add(B.done());
  const n = numSign("~1·10·1", 1.05, "#334155", "#cbd5e1"); n.position.set(0, 1.95, 0.28); g.add(n);
  return g;
}
function buildJacket() { // life jacket pehle pehno, strap band
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.15, 1.5, 0.42, M("#f97316", 0.75), 0, 1.6, 0, 0.3);
  B.box(0.16, 1.3, 0.1, M("#111827", 0.6), 0, 1.6, 0.26, 0.04); // zip/strap darmiyan
  B.box(0.95, 0.18, 0.1, EM("#fef08a", 0.8), 0, 2.05, 0.27, 0.04); // reflective patti
  B.box(0.95, 0.2, 0.1, M("#111827", 0.6), 0, 1.32, 0.27, 0.04); // kamar strap
  B.box(0.3, 0.3, 0.12, EM("#facc15", 0.9), 0, 1.32, 0.34, 0.06); // buckle
  B.ball(0.34, M("#f97316", 0.75), -0.62, 2.2, 0, [1, 1.25, 0.8]);
  B.ball(0.34, M("#f97316", 0.75), 0.62, 2.2, 0, [1, 1.25, 0.8]);
  g.add(B.done()); return g;
}
function buildRecap() { // teen icons float / kashti / jacket
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.box(0.85, 0.34, 0.12, M("#f97316", 0.75), -0.42, 2.3, 0.24, 0.14, [0, 0, -0.08]); // float jism
  B.ball(0.24, M("#FFD9B3", 0.7), -0.95, 2.42, 0.28);
  boatHull(B, 0.45, 1.78, 0.18, 0.52); // kashti
  B.box(0.62, 0.78, 0.24, M("#f97316", 0.75), -0.45, 1.22, 0.22, 0.16); // jacket
  B.box(0.5, 0.12, 0.07, EM("#fef08a", 0.8), -0.45, 1.42, 0.38, 0.03);
  arrow(B, 0.42, 1.05, 0.34, 0, "#16a34a", 1.0);
  g.add(B.done()); return g;
}

const F_ = (p: Partial<Face>): Face => ({ eyes: "O", mouth: "line", brows: { ang: 0.05, height: 0.01 }, ...p });
const panic = F_({ mouth: "o", mouthOpen: 0.9, brows: { ang: -0.32, height: 0.09 } });
const smile = F_({ mouth: "smile", mouthOpen: 0.7, brows: { ang: 0.1, height: 0.03 } });
const stern = F_({ mouth: "teeth", brows: { ang: 0.34, height: -0.02 } });
const calm = F_({ mouth: "smile", mouthOpen: 0.35, brows: { ang: 0.06, height: 0.02 } });
const standFeet = { footR: { p: [-0.35, -1.18, 0.08] as V3, heading: 0 }, footL: { p: [0.35, -1.18, 0.08] as V3, heading: 0 } };
// hero poses har beat: subject wahi jis ki VO baat kare
const HPOSES: Partial<Pose3>[] = [
  { handR: [1.05, 2.0, 0.6], handL: [-1.0, 1.9, 0.6], head: { turn: 0.35, tilt: 0.12 }, face: panic },     // 0 gira, chhapaka
  { handR: [1.15, 1.7, 0.66], handL: [0.45, 1.4, 0.66], head: { turn: 0.5, tilt: 0.05 }, face: stern },    // 1 kinara teerna rok
  { handR: [0.55, 1.75, 0.72], handL: [-0.55, 1.75, 0.72], head: { turn: 0.3, tilt: 0.14 }, face: panic }, // 2 gasp
  { handR: [0.42, 1.55, 0.74], handL: [-0.42, 1.55, 0.74], head: { turn: 0.35, tilt: 0.02 }, face: calm },  // 3 saans sambhalo
  { handR: [1.1, 1.95, 0.66], handL: [-0.6, 1.35, 0.62], head: { turn: 0.5, tilt: 0.03 }, face: calm },     // 4 numbers ishara
  { handR: [1.05, 1.55, 0.6], handL: [-1.05, 1.55, 0.6], head: { turn: 0.2, tilt: 0.06 }, face: calm },     // 5 float baazu phailay
  { handR: [0.85, 1.85, 0.66], handL: [-0.85, 1.85, 0.66], head: { turn: 0.35, tilt: 0.04 }, face: stern }, // 6 thrash mana
  { handR: [1.1, 1.9, 0.66], handL: [-0.6, 1.35, 0.62], head: { turn: 0.5, tilt: 0.03 }, face: calm },      // 7 ghadi ishara
  { handR: [1.15, 2.05, 0.66], handL: [-0.55, 1.4, 0.62], head: { turn: 0.55, tilt: 0.02 }, face: smile },  // 8 kashti/seeti ishara
  { handR: [0.9, 1.9, 0.66], handL: [-0.9, 1.9, 0.66], head: { turn: 0.3, tilt: -0.05 }, face: stern },     // 9 door kinara mana
  { handR: [1.05, 2.1, 0.6], handL: [-0.7, 1.4, 0.62], head: { turn: 0.5, tilt: 0.02 }, face: smile },      // 10 kashti par haath hilata
  { handR: [0.55, 1.45, 0.7], handL: [-0.55, 1.45, 0.7], head: { turn: 0.35, tilt: 0.06 }, face: calm },    // 11 bootay kapde
  { handR: [1.1, 1.9, 0.66], handL: [-0.6, 1.35, 0.62], head: { turn: 0.5, tilt: 0.03 }, face: calm },      // 12 ghanta ishara
  { handR: [0.38, 1.6, 0.74], handL: [-0.38, 1.6, 0.74], head: { turn: 0.25, tilt: 0.14 }, face: calm },    // 13 simat jao
  { handR: [0.9, 1.85, 0.66], handL: [-0.85, 1.5, 0.62], head: { turn: 0.45, tilt: 0.06 }, face: stern },   // 14 andaza, waada nahi
  { handR: [0.5, 1.55, 0.74], handL: [-0.5, 1.55, 0.74], head: { turn: 0.4, tilt: 0.04 }, face: stern },    // 15 jacket strap pakde
  { handR: [0.55, 1.5, 0.76], handL: [-0.55, 1.5, 0.76], head: { turn: 0.4, tilt: 0.02 }, face: smile },    // 16 strap kheenchta
  { handR: [1.1, 1.95, 0.66], handL: [-0.65, 1.35, 0.62], head: { turn: 0.5, tilt: 0.02 }, face: smile },    // 17 recap ishara
];
const BLINKS = [95, 185, 289, 397, 490, 582, 673, 783, 892, 1003, 1090, 1196, 1295, 1375, 1456, 1555, 1647, 1740, 1854, 1955, 2048, 2155, 2266, 2379, 2461]; // natural blink every 2.5-3.8s (Ali 26 Dec)
function heroPose(sc: number, F: number): Pose3 {
  const t = F / FPS, q = sceneQ(F);
  const pose: Pose3 = JSON.parse(JSON.stringify({ hips: [0, 0, 0], turn: 0, ...standFeet, face: smile, ...HPOSES[sc] }));
  const breath = Math.sin(t * 2.6);
  pose.hips[1] += breath * 0.016 + Math.abs(Math.sin(t * 3.4)) * 0.025;
  if (pose.head) { pose.head.tilt = (pose.head.tilt ?? 0) + Math.sin(t * 1.7) * 0.03;
    pose.head.turn = (pose.head.turn ?? 0) + Math.sin(t * 1.2) * 0.045; }
  pose.handL[1] += breath * 0.02 + Math.sin(F * 2.6 + 1.4) * 0.015;
  pose.handR[1] += Math.sin(F * 2.9) * 0.015;
  pose.face.blink = Math.max(pose.face.blink ?? 0, blinkAt(F, BLINKS));
  pose.face.eyesY = Math.sin(t * 0.9) * 0.012;
  const tk = talk(F, WORDS);
  if (tk.talking) { pose.face.mouth = "talk"; pose.face.talk = tk.mouth; }
  if (sc === 0) { pose.handR[1] += Math.sin(F * 3.2) * 0.2; pose.handL[1] += Math.cos(F * 3.2) * 0.2;
    pose.lean = [Math.sin(t * 3.8) * 0.1, 0]; } // chhapaka, haath paani marte
  if (sc === 1) { pose.handR[0] += Math.sin(F * 2.6) * 0.13; pose.lean = [0.08, 0]; }
  if (sc === 2) { pose.hips[1] += Math.sin(t * 6.0) * 0.025; pose.handR[1] += Math.sin(F * 3.4) * 0.1;
    pose.handL[1] += Math.cos(F * 3.4) * 0.1; } // gasp jhatka
  if (sc === 3) { pose.hips[1] += Math.sin(t * 1.6) * 0.03; } // saans aahista gehri
  if (sc === 4 || sc === 7 || sc === 12) { pose.handR[1] += Math.sin(t * 4.4) * 0.09; } // number/ghadi ishara
  if (sc === 5) { pose.lean = [Math.sin(t * 1.8) * 0.05, 0]; pose.hips[1] += Math.sin(t * 1.8) * 0.02; } // float lehron par
  if (sc === 6) { pose.handR[0] += Math.sin(F * 2.8) * 0.12; pose.handL[0] -= Math.sin(F * 2.8) * 0.12;
    if (pose.head) pose.head.turn = (pose.head.turn ?? 0) + Math.sin(F * 1.6) * 0.13; } // sar mana
  if (sc === 8) { pose.hips[1] += ease(Math.min(1, q * 1.4)) * 0.05; pose.handR[1] += Math.sin(F * 3.0) * 0.1; }
  if (sc === 9) { pose.handR[0] += Math.sin(F * 2.8) * 0.14; pose.handL[0] -= Math.sin(F * 2.8) * 0.14;
    if (pose.head) pose.head.turn = (pose.head.turn ?? 0) + Math.sin(F * 1.6) * 0.14; }
  if (sc === 10) { pose.handR[0] += Math.sin(F * 3.4) * 0.2; } // haath hilata rescue ko
  if (sc === 11) { pose.hips[1] += Math.sin(t * 2.2) * 0.025; } // booton sath tairta
  if (sc === 13) { pose.lean = [0.12 + Math.sin(t * 2.0) * 0.03, 0]; pose.hips[1] -= 0.03; } // simta
  if (sc === 14) { pose.hips[0] += Math.sin(F * 5.2) * 0.018; } // thand se kaanpta
  if (sc === 15 || sc === 16) { pose.handR[0] += Math.sin(t * 3.6) * 0.06; pose.handL[0] -= Math.sin(t * 3.6) * 0.06; }
  return pose;
}

/* ---- Background style v4 (Ali PASS 27 Dec): 3 layers, rang-bandiyan,
   converging zameen lakeerein, kata hua foreground prop ---- */
function bgStyleLayer(): THREE.Group {
  const g = new THREE.Group();
  const flat = (w: number, h: number, c: string, x: number, y: number, z: number, rz = 0, op = 1) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: c, transparent: op < 1, opacity: op, depthWrite: op >= 1 }));
    m.position.set(x, y, z); m.rotation.z = rz; m.userData.noInk = true; g.add(m); return m;
  };
  const box = (w: number, h: number, d: number, c: string, x: number, y: number, z: number, rz = 0, ry = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(c, 0.7));
    m.position.set(x, y, z); m.rotation.z = rz; m.rotation.y = ry; return m;
  };
  const cyl = (r0: number, r1: number, h: number, c: string, x: number, y: number, z: number, rz = 0) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 20), M(c, 0.65));
    m.position.set(x, y, z); m.rotation.z = rz; return m;
  };
  const shadow = (x: number, z: number, sx: number, c = "#1c1917", op = 0.3) => {
    const sh = new THREE.Mesh(new THREE.CircleGeometry(1.2, 28),
      new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; sh.scale.set(sx, 0.2, 1); sh.position.set(x, 0.02, z);
    sh.userData.noInk = true; return sh;
  };
  // horizontal rang-bandiyan topic rang par (thanda pani: gehri neeli strip, neeli bandiyan), purple nahi
  flat(28, 0.42, "#0369a1", 0, 7.95, -3.55);
  flat(28, 1.5, "#0284c7", 0, 4.9, -3.56, 0, 0.35);
  flat(28, 0.9, "#082f49", 0, 2.15, -3.56, 0, 0.45);
  // converging zameen lakeerein subject/vanishing point ki taraf
  for (const sx of [-2.6, -1.3, 0, 1.3, 2.6]) {
    const len = 7.5, ang = Math.atan2(-sx, 7.5);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.02, len),
      new THREE.MeshBasicMaterial({ color: "#bae6fd", transparent: true, opacity: 0.55, depthWrite: false }));
    m.position.set(sx * 0.62, 0.015, 0.4); m.rotation.y = ang; m.userData.noInk = true; g.add(m);
  }
  // kata foreground: barf/pani kinara neeche-left se kata, barf pani se judi, saaya right
  const fg = new THREE.Group(); fg.name = "bgFg";
  fg.add(shadow(-2.0, 2.55, 1.4, "#082f49", 0.4));
  const iceChunk = (x: number, y: number, z: number, sx: number, sy: number, c: string) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 14), M(c, 0.55));
    m.scale.set(sx, sy, 0.55); m.position.set(x, y, z); fg.add(m); return m;
  };
  iceChunk(-3.05, 0.02, 2.42, 1.25, 0.34, "#e0f2fe");                 // barf kinara kata, neeche pani mein
  iceChunk(-2.05, 0.0, 2.52, 1.05, 0.28, "#f0f9ff");
  iceChunk(-1.35, -0.04, 2.62, 0.72, 0.2, "#bae6fd");
  // barf par daraar lakeerein (satah par chipki hui)
  fg.add(box(1.15, 0.03, 0.06, "#0284c7", -2.55, 0.3, 2.62, 0.1, 0.35));
  fg.add(box(0.8, 0.03, 0.05, "#0369a1", -1.95, 0.22, 2.72, -0.06, -0.3));
  // pani kinara: barf ke saamne translucent neeli satah zameen/pani se judi
  const water = new THREE.Mesh(new THREE.CircleGeometry(1.5, 28),
    new THREE.MeshBasicMaterial({ color: "#0ea5e9", transparent: true, opacity: 0.4, depthWrite: false }));
  water.rotation.x = -Math.PI / 2; water.scale.set(1.3, 0.3, 1); water.position.set(-1.55, 0.035, 2.85);
  water.userData.noInk = true; fg.add(water);
  // dusra kata prop right kinare: chhota barf tukra pani mein
  fg.add(shadow(2.25, 2.55, 0.7, "#082f49", 0.38));
  iceChunk(2.3, -0.02, 2.45, 0.85, 0.3, "#e0f2fe");
  iceChunk(1.78, -0.06, 2.6, 0.55, 0.18, "#f0f9ff");
  g.add(fg);
  return g;
}

function mountWorld(scene: THREE.Scene, gl: THREE.WebGLRenderer) {
  gl.shadowMap.enabled = false; gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.18;
  const L = mountLights(scene, gl);
  const root = new THREE.Group(); scene.add(root);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(26, 18), MT(wallTex, 0.98));
  wall.position.set(0, 4.2, -3.6); wall.userData.noInk = true; root.add(wall);
  const key = new THREE.PointLight("#ffffff", 18, 20, 1.6); key.position.set(-1.8, 4.6, 3.4); root.add(key);
  const ice = new THREE.PointLight("#7dd3fc", 10, 18, 1.7); ice.position.set(2.6, 4.8, 2.6); root.add(ice);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 15), MT(floorTex, 0.95));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -0.02, 1.6); floor.receiveShadow = true; floor.userData.noInk = true; root.add(floor);
  root.add(bgStyleLayer()); // bg v4: props se pehle
  const props: Record<string, THREE.Group> = {
    splash: buildSplash(), shore: buildShoreSwim(), gasp: buildGasp(), breath: buildBreath(),
    numbers: buildNumbers(), float: buildFloat(), thrash: buildThrash(), clock10: buildClock10(),
    climb: buildClimb(), spot: buildBoatSpot(), boots: buildBoots(), clockhour: buildClockHour(),
    help: buildHelp(), estimate: buildEstimate(), jacket: buildJacket(), recap: buildRecap(),
  };
  // shore prop scene 1 aur 9 dono mein (door kinara), jacket scene 15 aur 16 dono mein
  Object.values(props).forEach((p) => root.add(p));
  const chipAt = (lines2: string[], w: number, accent?: string) => {
    const c = chip(lines2, w, accent); c.position.set(0.1, 5.42, 0.25); root.add(c); return c;
  };
  const chips: Record<string, THREE.Mesh> = {
    swim: chipAt(["THAT FIRST SWIM", "CAN DROWN YOU"], 3.6, "#fca5a5"),
    gasp: chipAt(["COLD SHOCK", "YOU GASP"], 3.1, "#7dd3fc"),
    breath: chipAt(["FIRST JOB:", "BREATHING"], 3.1, "#a3e635"),
    numbers: chipAt(["REMEMBER", "1 · 10 · 1"], 3.2, "#7dd3fc"),
    float: chipAt(["FLOAT ON YOUR BACK", "MOUTH CLEAR"], 3.7, "#a3e635"),
    thrash: chipAt(["DON'T THRASH", "LET IT PASS"], 3.3, "#fca5a5"),
    clock10: chipAt(["ABOUT 10 MINUTES", "TO MOVE"], 3.6, "#a3e635"),
    climb: chipAt(["CLIMB BACK", "OR SIGNAL"], 3.2, "#fde047"),
    shore: chipAt(["DON'T SWIM TO", "A DISTANT SHORE"], 3.7, "#fca5a5"),
    spot: chipAt(["RESCUERS SPOT", "A BOAT EASIER"], 3.6, "#fde047"),
    boots: chipAt(["KEEP BOOTS", "AND CLOTHES ON"], 3.5, "#7dd3fc"),
    hour: chipAt(["ABOUT 1 HOUR", "OF CONSCIOUSNESS"], 3.8, "#fde68a"),
    help: chipAt(["KNEES TO CHEST", "ARMS TIGHT"], 3.5, "#a3e635"),
    estimate: chipAt(["ESTIMATES ONLY", "NOT A TIMER PROMISE"], 3.9, "#fca5a5"),
    jacket: chipAt(["COLDER WATER", "STEALS TIME FASTER"], 3.8, "#fde047"),
    wear: chipAt(["WEAR IT BEFORE", "YOU FALL IN"], 3.5, "#a3e635"),
    recap: chipAt(["FLOAT FIRST", "STAY WITH THE BOAT"], 3.8, "#a3e635"),
  };
  const waterBand = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.25),
    new THREE.MeshBasicMaterial({ color: "#0369a1", transparent: true, opacity: 0.52, depthWrite: false }));
  waterBand.position.set(0, 0.62, 1.15); waterBand.userData.noInk = true; waterBand.renderOrder = 3; root.add(waterBand);
  const xIcon = icon("x", 1.2); root.add(xIcon);
  const tickIcon = icon("tick", 1.2); root.add(tickIcon);
  const chars = new THREE.Group(); chars.scale.setScalar(D); root.add(chars);
  const PROP_SCENE = ["splash", "shore", "gasp", "breath", "numbers", "float", "thrash", "clock10",
    "climb", "shore", "spot", "boots", "clockhour", "help", "estimate", "jacket", "jacket", "recap"];
  const apply = (sc: number, F: number) => {
    const t = F / FPS;
    for (const [name, g] of Object.entries(props)) {
      const on = PROP_SCENE[sc] === name;
      g.visible = on;
      if (on) { g.scale.setScalar(name === "jacket" ? 0.92 : 0.8); g.position.set(1.92, 0.5, -0.7);
        g.rotation.z = Math.sin(t * 3.4) * 0.025; }
    }
    const show = (c: THREE.Mesh, on: boolean) => { c.visible = on;
      if (on) c.scale.setScalar(0.94 + Math.sin(t * 3.6) * 0.035); };
    show(chips.swim, sc === 1); show(chips.gasp, sc === 2); show(chips.breath, sc === 3);
    show(chips.numbers, sc === 4); show(chips.float, sc === 5); show(chips.thrash, sc === 6);
    show(chips.clock10, sc === 7); show(chips.climb, sc === 8); show(chips.shore, sc === 9);
    show(chips.spot, sc === 10); show(chips.boots, sc === 11); show(chips.hour, sc === 12);
    show(chips.help, sc === 13); show(chips.estimate, sc === 14); show(chips.jacket, sc === 15);
    show(chips.wear, sc === 16); show(chips.recap, sc === 17);
    waterBand.visible = sc !== 16;
    const xOn = [1, 6, 9, 14].includes(sc), tickOn = [3, 5, 8, 10, 16, 17].includes(sc);
    xIcon.visible = xOn; tickIcon.visible = tickOn;
    const popS = 1 + Math.sin(t * 4.2) * 0.06;
    xIcon.position.set(-1.62, 4.35, -0.6); xIcon.scale.setScalar(popS * 0.82);
    tickIcon.position.set(-1.62, 4.35, -0.6); tickIcon.scale.setScalar(popS * 0.82);
  };
  return {
    root, chars, apply,
    load: async () => { /* gehra neela jheel hi background hai */ },
    update: (sc: number, cam: THREE.PerspectiveCamera) => {
      const e = L.blend("afternoon", "afternoon", 0);
      e.character.color = "#ffffff"; e.character.ambient = "#e0f2fe";
      L.light.fit(cam, 40, 26); scene.userData.camera = cam;
      INK.color.set("#082f49");
      void sc;
      return e;
    },
    siteLight: (group: THREE.Object3D, e: { character: { color: string; ambient: string } }) =>
      applySiteLight(group, { color: e.character.color, ambient: e.character.ambient, lamps: [] }),
  };
}

type Cam = { pos: V3; target: V3; fov: number };
const CAMS: Cam[] = Array.from({ length: NSC }, (_, i) => ({
  pos: [0.02 + (i % 3 - 1) * 0.1, 3.3, 8.65] as V3,
  target: [0, 2.62, -0.9] as V3, fov: 58,
}));
const PUNCH: [string, number][] = [["cold", 0], ["swim", 0], ["drown", 0], ["gasp", 0],
  ["breathing", 0], ["one", 0], ["Float", 0], ["thrash", 0], ["ten", 0], ["boat", 0],
  ["distant", 0], ["capsized", 0], ["boots", 0], ["hour", 0], ["Knees", 0], ["estimates", 0],
  ["wear", 0], ["before", 1], ["float", 0], ["fishes", 0]];
const punchAt = (F: number) => { let v = 0; for (const [w, k] of PUNCH) { const d = F - wf(w, k);
  if (d >= 0 && d < 22) v = Math.max(v, Math.sin(Math.min(1, d / 22) * Math.PI) * 2.2); } return v; };
const camAt = (F: number): Cam => {
  const sc = sceneOf(F), q = sceneQ(F), e = ease(q), c = CAMS[sc];
  const pan = (sc % 2 ? -1 : 1) * 0.2;
  let a: V3 = [c.pos[0] + pan, c.pos[1] + 0.14, c.pos[2] + 0.45];
  let b: V3 = [c.pos[0] - pan * 0.6, c.pos[1] - 0.04, c.pos[2] - 0.32];
  if (sc === 0) { a = [0.32, 3.38, 8.25]; b = [-0.12, 3.24, 7.68]; }
  const sway = Math.sin(F * 0.09) * 0.034;
  const tgt: V3 = [c.target[0] + Math.sin(F * 0.065) * 0.03, c.target[1] + Math.sin(F * 0.055) * 0.02, c.target[2]];
  return {
    pos: [mix(a[0], b[0], e) + sway, mix(a[1], b[1], e) + Math.sin(F * 0.11) * 0.024, mix(a[2], b[2], e)],
    target: tgt,
    fov: c.fov + mix(1.1, -1.1, e) - punchAt(F),
  };
};
// hero LEFT bara saaf paani mein; float scene 5 peeth bal, HELP scene 13 simta
const heroAt = (sc: number, F: number): { pos: V3; scale: number; rotZ?: number } => {
  const t = F / FPS, bob = Math.abs(Math.sin(t * 3.4)) * 0.035, q = sceneQ(F);
  if (sc === 5) { // peeth bal float, munh oopar
    const k = ease(Math.min(1, q * 1.6));
    return { pos: [-1.3, mix(1.0, 0.86, k) + Math.sin(t * 1.8) * 0.02, 0.1], scale: 1.66, rotZ: mix(0, -1.12, k) };
  }
  if (sc === 13) { // HELP simta hua
    return { pos: [-1.24, 0.86 + Math.sin(t * 2.2) * 0.016, 0.1], scale: 1.62, rotZ: -0.5 };
  }
  if (sc === 16) { // kashti par khada jacket band karta (paani se bahar wala beat)
    return { pos: [-1.38, 1.14 + bob, 0.05], scale: 1.72 };
  }
  return { pos: [-1.38, 1.0 + bob, 0.05], scale: 1.72 };
};
const Inner: React.FC = () => {
  const F = useCurrentFrame();
  const sc = sceneOf(F);
  const { camera, scene, gl, advance, invalidate } = useThree(), cam = camera as THREE.PerspectiveCamera;
  const W = useMemo(() => mountWorld(scene, gl), [scene, gl]);
  const [handle] = useState(() => delayRender("skies"));
  useEffect(() => { (async () => { try { await W.load(); } catch (e) { console.error(e); }
    advance(performance.now()); requestAnimationFrame(() => { advance(performance.now()); continueRender(handle); }); })(); }, [W, handle, advance]);
  const c = camAt(F);
  cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(new THREE.Vector3(...c.target));
  cam.fov = c.fov; cam.near = 0.05; cam.far = 400; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  W.root.updateMatrixWorld(true);
  const e = W.update(sc, cam);
  W.apply(sc, F);
  const camD = W.chars.worldToLocal(cam.position.clone());
  const keyD = new THREE.Vector3(...e.character.key.dir);
  useLayoutEffect(() => {
    const S = heroAt(sc, F), pose = heroPose(sc, F);
    const wrap = new THREE.Group();
    wrap.position.set(S.pos[0] / D, S.pos[1] / D, S.pos[2] / D);
    wrap.scale.setScalar(S.scale);
    if (S.rotZ) wrap.rotation.z = S.rotZ;
    const localCam = camD.clone().sub(wrap.position).divideScalar(S.scale);
    const env: Env = { cam: [localCam.x, localCam.y, localCam.z], light: [keyD.x, keyD.y, keyD.z],
      shadow: e.character.shadow, shadowStrength: e.character.shadowStrength, shadowLength: e.character.shadowLength };
    const g = buildCharacter(pose, heroStyle, env);
    wrap.add(g); W.chars.add(wrap);
    W.siteLight(W.chars, e); invalidate();
    return () => { W.chars.remove(wrap); disposeCharacter(g); };
  });
  return null;
};

const glow = "0 0 16px rgba(88,28,135,0.95), 0 0 40px rgba(76,29,149,0.9), 0 0 74px rgba(59,7,100,0.75), 0 6px 0 rgba(30,5,60,0.55)";
const CHUNKS: { t: string; f0: number; f1: number }[][] = (() => {
  const out: { t: string; f0: number; f1: number }[][] = []; let cur: typeof out[0] = [];
  WORDS.forEach((w, i) => { cur.push(w); const nx = WORDS[i + 1];
    if (!nx || /[.?!,]$/.test(w.t) || nx.f0 - w.f1 > 6 || cur.length >= 3) { out.push(cur); cur = []; } });
  return out;
})();
const Captions: React.FC = () => {
  const F = useCurrentFrame(), i = CHUNKS.findIndex((c, k) => F >= c[0].f0 - 1 && F < (CHUNKS[k + 1]?.[0].f0 ?? c[c.length - 1].f1 + 12) - 1);
  if (i < 0) return null;
  const ch = CHUNKS[i], pop = Math.min(1, (F - ch[0].f0 + 1) / 3);
  const clean = ch.map((w) => w.t.replace(/[.,!?;:]+$/, "").toLowerCase());
  const chars = clean.join(" ").length;
  const fontSize = chars > 19 ? 66 : chars > 16 ? 74 : chars > 13 ? 82 : 92;
  return (
    <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center", paddingTop: 1610, pointerEvents: "none" }}>
      <div style={{ maxWidth: 1020, textAlign: "center", fontFamily: "Arial Black, Arial, sans-serif", fontSize, lineHeight: 1.14, fontWeight: 900, transform: `scale(${0.86 + 0.14 * pop})` }}>
        {ch.map((w, k) => { const cur = F >= w.f0 - 1 && F < w.f1 + 2, wp = cur ? Math.min(1, (F - w.f0 + 1) / 3) : 1;
          return <span key={k} style={{ color: cur ? "#c084fc" : "#ffffff", WebkitTextStroke: "12px #2a0a4a", paintOrder: "stroke",
            marginRight: k < ch.length - 1 ? 42 : 0, display: "inline-block",
            transform: `scale(${cur ? 0.92 + 0.18 * wp : 1})`, textShadow: glow }}>{clean[k]}</span>; })}
      </div>
    </AbsoluteFill>
  );
};
const Hook: React.FC = () => {
  const F = useCurrentFrame();
  if (F >= 150) return null;
  const pop = Math.min(1, F / 6), fade = F > 136 ? Math.max(0, 1 - (F - 136) / 14) : 1;
  return (
    <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center", paddingTop: 76, pointerEvents: "none", opacity: fade }}>
      <div style={{ textAlign: "center", fontFamily: "Arial Black, Arial, sans-serif", fontWeight: 900, lineHeight: 1.1,
        transform: `scale(${0.82 + 0.18 * pop})`,
        color: "#ffffff", WebkitTextStroke: "13px #2a0a4a", paintOrder: "stroke", textShadow: glow }}>
        <div style={{ fontSize: 88, whiteSpace: "nowrap" }}>COLD WATER!</div>
        <div style={{ fontSize: 84, whiteSpace: "nowrap" }}><span style={{ color: "#7dd3fc" }}>SWIM OR FLOAT?</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#082f49" }}>
    <ThreeCanvas width={WIDTH} height={HEIGHT} gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 60, near: 0.05, far: 400 }}>
      <Inner />
    </ThreeCanvas>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 82% 72% at 50% 46%, rgba(0,0,0,0) 58%, rgba(8,47,73,0.4) 100%)", pointerEvents: "none" }} />
    <Hook />
    <Captions />
  </AbsoluteFill>
);

const Root: React.FC = () => (
  <Composition id="ChristmasFilm" component={Film} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);
registerRoot(Root);
