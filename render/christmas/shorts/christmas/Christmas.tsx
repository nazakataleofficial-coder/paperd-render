// PaperD Films Survival Week 06 · "He's Choking and Can't Speak. Act Fast."
// Medical: Red Cross 5 back blows + 5 abdominal thrusts, zor ki khansi ho to
// khansne do, baby under 1 par abdominal kabhi nahi, pregnancy chest thrusts,
// behosh ho to CPR. Character FINAL lock: gol face + wahi torso, patli kaali
// lakir tangen/baazu, chhote haath 0.48. Waiter bandhe baal + safed shirt +
// kaala apron; choking wala teal shirt. Background garam cream restaurant
// (purple nahi), caption Style 8, hook pehle 5s, camera continuously TEZ,
// asal movement har scene. Dono character alag alag, mixup bilkul nahi —
// medical haath ki position har scene mein saaf dikhayi gayi hai.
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
const STARTS = ["He can't speak", "Eating then silence", "That is choking", "Do not give him water",
  "Do not just pat his back", "If he can cough forcefully", "That cough may clear it", "But if he cannot speak",
  "Point at someone", "Then bend him forward", "Give five firm back blows", "Heel of your hand",
  "Still blocked", "Thumb side in", "Cover it with your other hand", "Five abdominal thrusts",
  "If not repeat", "Keep going until", "If he becomes unresponsive", "Never use abdominal thrusts",
  "Babies get back blows", "And for pregnancy", "Would you know"].map(seqF);
// monotonic guard: match fail ho to scene chipke ga nahi (Tornado wali ghalti)
export const BOUNDS = (() => { const b = [0]; let prev = 0;
  for (const f of STARTS.slice(1)) { const v = f > prev + 20 ? f - 5 : prev + Math.floor(FRAMES / 23); b.push(v); prev = v; }
  b.push(FRAMES); return b; })();
const NSC = 23;
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < NSC; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };
const ease = (q: number) => q * q * (3 - 2 * q);

const waiterStyle: Style3 = {
  stripeA: "#f8fafc", stripeB: "#1f2937", bandana: "#111827", dots: "#f8fafc",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  hat: null,
  hair: { color: "#1f130c", theta: 0.95, amp: 0.04, spikes: 3, tufts: 0, vol: 0.02 },
  clothes: [
    { t: "plain", color: "#f8fafc" },
    { t: "panel", s0: 0.18, s1: 1.3, a: 0.62, color: "#1f2937" },
    { t: "band", s0: 0.5, s1: 0.6, color: "#dc2626" },
    { t: "buttons", ang: 0.3, s0: 0.3, s1: 0.9, n: 3, r: 0.035, color: "#374151" },
  ],
};
const victimStyle: Style3 = {
  stripeA: "#0f766e", stripeB: "#115e59", bandana: "#134e4a", dots: "#f0fdfa",
  skin: "#F5C99B", skinShade: [0.9, 0.68, 0.5], width: 1.32, size: 1.06,
  hat: null,
  hair: { color: "#4a2c14", theta: 0.9, amp: 0.05, spikes: 4, tufts: 0, vol: 0.03 },
  clothes: [
    { t: "plain", color: "#0f766e" },
    { t: "band", s0: 0.52, s1: 0.64, color: "#14b8a6" },
    { t: "buttons", ang: 0.3, s0: 0.3, s1: 0.9, n: 3, r: 0.035, color: "#ccfbf1" },
  ],
};

function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// garam cream restaurant: kinaron par khirkiyan/tasveerein/lamp, darmiyan saaf
const wallTex = tex(1024, 1024, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 1024);
  gr.addColorStop(0, "#f7e3c3"); gr.addColorStop(0.6, "#eed3ac"); gr.addColorStop(1, "#dfbd8d");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = "rgba(146,64,14,0.16)"; g.fillRect(0, 800, 1024, 224);
  for (const x of [70, 800]) { // khirkiyan kinaron par
    g.fillStyle = "#fff7e6"; g.fillRect(x, 190, 160, 300);
    g.fillStyle = "#fde68a"; g.fillRect(x + 12, 202, 136, 276);
    g.fillStyle = "#b45309"; g.fillRect(x + 74, 202, 12, 276); g.fillRect(x + 12, 332, 136, 12);
    g.lineWidth = 10; g.strokeStyle = "#92400e"; g.strokeRect(x, 190, 160, 300);
  }
  for (const x of [310, 610]) { // latke lamp oopar kinaron ki taraf
    g.strokeStyle = "#78350f"; g.lineWidth = 7;
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 120); g.stroke();
    g.fillStyle = "#b45309"; g.beginPath(); g.moveTo(x - 58, 190); g.lineTo(x, 112); g.lineTo(x + 58, 190); g.fill();
    g.fillStyle = "rgba(253,224,71,0.9)"; g.beginPath(); g.arc(x, 202, 26, 0, 7); g.fill();
  }
  g.fillStyle = "rgba(255,255,255,0.10)";
  g.beginPath(); g.moveTo(400, 0); g.lineTo(530, 0); g.lineTo(700, 1024); g.lineTo(470, 1024); g.fill();
});
const floorTex = tex(1024, 512, (g) => {
  g.fillStyle = "#9a6a3f"; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? "rgba(120,72,30,0.35)" : "rgba(190,135,80,0.3)";
    g.fillRect(0, i * 64, 1024, 60); }
  g.fillStyle = "rgba(254,243,199,0.4)";
  g.beginPath(); g.ellipse(512, 270, 460, 105, 0, 0, 7); g.fill();
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(2, 1);
const chipTex = (lines: string[], accent = "#fde047") => tex(640, 320, (g) => {
  g.clearRect(0, 0, 640, 320);
  g.beginPath(); g.roundRect(14, 14, 612, 292, 46);
  g.fillStyle = "rgba(69,26,3,0.94)"; g.fill();
  g.lineWidth = 12; g.strokeStyle = "#f59e0b"; g.stroke();
  g.textAlign = "center";
  const n = lines.length;
  lines.forEach((ln, i) => {
    const size = ln.length > 13 ? 52 : ln.length > 10 ? 64 : ln.length > 8 ? 76 : 104;
    g.font = `900 ${size}px Arial`;
    g.fillStyle = i === 0 ? accent : "#ffffff";
    g.fillText(ln, 320, 160 + (i - (n - 1) / 2) * 104 + size * 0.36);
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
const M = (color: string, rough = 0.9) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 });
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

/* ---------- props: har prop alag, character se mixup nahi ---------- */
function buildTable() { // kinare par mez + plate + glass
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.7, 0.09, 0.95, M("#7c4a21", 0.85), 0, 1.02, 0, 0.03);
  for (const [x, z] of [[-0.72, -0.36], [0.72, -0.36], [-0.72, 0.36], [0.72, 0.36]] as [number, number][])
    B.cyl(0.05, 1.0, M("#5b3413", 0.9), x, 0.5, z, [0, 0, 0], 10);
  B.cyl(0.34, 0.05, M("#ffffff", 0.6), -0.25, 1.1, 0.05, [0, 0, 0], 28);
  B.ball(0.2, M("#d97706", 0.9), -0.25, 1.16, 0.05, [1, 0.45, 1]); // khana
  B.cyl(0.11, 0.34, M("#bae6fd", 0.35), 0.42, 1.24, -0.1, [0, 0, 0], 18);
  B.cyl(0.095, 0.24, M("#38bdf8", 0.3), 0.42, 1.2, -0.1, [0, 0, 0], 18); // paani
  g.add(B.done()); return g;
}
function buildPhone() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(0.52, 0.95, 0.08, M("#111827", 0.6), 0, 0, 0, 0.06);
  B.box(0.42, 0.78, 0.03, EM("#dc2626", 0.55), 0, 0.02, 0.05, 0.03);
  B.ball(0.09, M("#ffffff", 0.5), 0, 0.18, 0.09, [1, 1, 0.5]);
  g.add(B.done()); return g;
}
function buildThroat() { // gale ka cross-section: nali + phansi cheez
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.62, 0.16, M("#f5c99b", 0.9), 0, 0, 0, [Math.PI / 2, 0, 0], 36);
  B.cyl(0.3, 0.2, M("#fda4af", 0.85), 0, 0, 0.02, [Math.PI / 2, 0, 0], 28);
  B.ball(0.21, M("#d97706", 0.9), 0, 0.02, 0.16, [1, 0.9, 0.8]); // phansi cheez
  g.add(B.done()); return g;
}
function buildBaby() { // kambal mein lipta bachcha (icon prop)
  const g = new THREE.Group(); const B = new Builder();
  B.ball(0.34, M("#FFD9B3", 0.9), -0.42, 0.22, 0, [1, 1, 0.9]);
  B.ball(0.13, M("#1f130c", 0.95), -0.5, 0.48, 0.05, [1, 0.7, 0.8]);
  B.ball(0.55, M("#38bdf8", 0.95), 0.28, 0, 0, [1.45, 0.72, 0.9]);
  B.ball(0.4, M("#7dd3fc", 0.95), 0.42, 0.12, 0.12, [1.3, 0.6, 0.8]);
  g.add(B.done()); return g;
}
function buildBellyIcon() { // pregnancy: gol pait + seene par nishan
  const g = new THREE.Group(); const B = new Builder();
  B.ball(0.52, M("#f9a8d4", 0.9), 0, -0.28, 0, [1, 1.05, 0.85]);
  B.ball(0.34, M("#FFD9B3", 0.9), 0, 0.62, 0, [1, 1, 0.9]);
  B.ball(0.16, EM("#16a34a", 0.9), 0, 0.18, 0.42, [1.4, 0.55, 0.5]); // seena nishan
  g.add(B.done()); return g;
}
function buildArrow() { // andar-oopar teer
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.07, 0.72, EM("#16a34a", 0.9), 0, 0, 0, [0, 0, -0.5], 12);
  B.cyl(0.001, 0.34, EM("#16a34a", 0.9), 0.24, 0.42, 0, [0, 0, -0.5], 14, 0.2);
  g.add(B.done()); return g;
}

const F_ = (p: Partial<Face>): Face => ({ eyes: "O", mouth: "line", brows: { ang: 0.05, height: 0.01 }, ...p });
const panic = F_({ mouth: "o", mouthOpen: 0.85, brows: { ang: -0.32, height: 0.09 } });
const blank = F_({ mouth: "o", mouthOpen: 0.55, brows: { ang: -0.22, height: 0.06 } });
const smile = F_({ mouth: "smile", mouthOpen: 0.7, brows: { ang: 0.1, height: 0.03 } });
const proud = F_({ mouth: "smile", mouthOpen: 0.55, brows: { ang: 0.16, height: 0.02 } });
const stern = F_({ mouth: "teeth", brows: { ang: 0.34, height: -0.02 } });
const standFeet = { footR: { p: [-0.35, -1.18, 0.08] as V3, heading: 0 }, footL: { p: [0.35, -1.18, 0.08] as V3, heading: 0 } };
const throatHands = { handR: [0.34, 1.52, 0.62] as V3, handL: [-0.34, 1.52, 0.62] as V3 };
// waiter (rescuer) poses — haath hamesha saamne saaf, patli lakir nazar aye
const WPOSES: Partial<Pose3>[] = [
  { handR: [0.95, 1.8, 0.6], handL: [-0.85, 1.25, 0.6], head: { turn: 0.45, tilt: -0.05 }, face: panic },
  { handR: [0.85, 1.35, 0.62], handL: [-0.8, 1.1, 0.6], head: { turn: 0.5, tilt: 0.05 }, face: panic },
  { handR: [1.0, 1.65, 0.6], handL: [-0.9, 1.4, 0.6], head: { turn: 0.3, tilt: 0 }, face: stern },
  { handR: [0.9, 1.9, 0.6], handL: [-0.9, 1.9, 0.6], head: { turn: 0.25, tilt: 0 }, face: stern },
  { handR: [0.9, 1.85, 0.6], handL: [-0.85, 1.3, 0.6], head: { turn: 0.4, tilt: 0 }, face: stern },
  { handR: [0.95, 1.55, 0.62], handL: [-0.8, 1.15, 0.6], head: { turn: 0.48, tilt: 0.04 }, face: proud },
  { handR: [0.95, 1.5, 0.62], handL: [-0.8, 1.15, 0.6], head: { turn: 0.48, tilt: 0.04 }, face: smile },
  { handR: [1.05, 1.75, 0.62], handL: [-0.9, 1.4, 0.6], head: { turn: 0.45, tilt: -0.04 }, face: stern },
  { handR: [1.2, 1.7, 0.62], handL: [-0.85, 1.2, 0.6], head: { turn: -0.35, tilt: 0 }, face: stern },
  { handR: [0.95, 0.45, 0.45], handL: [0.2, 0.0, 0.3], head: { turn: 0.2, tilt: 0.1 }, face: stern },
  { handR: [0.95, 0.45, 0.45], handL: [0.2, 0.0, 0.3], head: { turn: 0.2, tilt: 0.05 }, face: stern },
  { handR: [0.95, 0.45, 0.45], handL: [0.2, 0.0, 0.3], head: { turn: 0.2, tilt: 0.05 }, face: stern },
  { handR: [0.54, 0.41, 0.78], handL: [-0.55, 0.35, 0.4], head: { turn: 0.2, tilt: 0.06 }, face: stern },
  { handR: [0.54, 0.41, 0.78], handL: [-0.55, 0.35, 0.4], head: { turn: 0.2, tilt: 0.08 }, face: stern },
  { handR: [0.54, 0.41, 0.78], handL: [0.4, 0.46, 0.82], head: { turn: 0.2, tilt: 0.08 }, face: stern },
  { handR: [0.54, 0.41, 0.78], handL: [0.4, 0.46, 0.82], head: { turn: 0.2, tilt: 0.05 }, face: stern },
  { handR: [0.95, 0.45, 0.45], handL: [0.2, 0.0, 0.3], head: { turn: 0.2, tilt: 0 }, face: stern },
  { handR: [0.9, 1.55, 0.62], handL: [-0.85, 1.3, 0.6], head: { turn: 0.45, tilt: 0 }, face: proud },
  { handR: [0.7, 0.75, 0.7], handL: [-0.55, 0.75, 0.7], head: { turn: 0.45, tilt: 0.15 }, face: stern },
  { handR: [0.95, 1.85, 0.6], handL: [-0.9, 1.85, 0.6], head: { turn: 0.25, tilt: 0 }, face: stern },
  { handR: [0.95, 1.5, 0.62], handL: [-0.8, 1.2, 0.6], head: { turn: 0.35, tilt: 0.03 }, face: proud },
  { handR: [0.9, 1.45, 0.66], handL: [-0.8, 1.15, 0.6], head: { turn: 0.4, tilt: 0.03 }, face: proud },
  { handR: [1.0, 1.85, 0.58], handL: [-0.72, 0.62, 0.62], head: { turn: 0.3, tilt: 0.03 }, face: smile },
];
// choking wala poses
const VPOSES: Partial<Pose3>[] = [
  { ...throatHands, head: { turn: -0.3, tilt: -0.08 }, face: panic },
  { handR: [0.7, 1.15, 0.62], handL: [-0.7, 1.15, 0.62], head: { turn: -0.35, tilt: 0.18 }, face: blank },
  { ...throatHands, head: { turn: -0.3, tilt: -0.06 }, face: panic },
  { ...throatHands, head: { turn: -0.3, tilt: -0.06 }, face: panic },
  { handR: [0.85, 1.2, 0.6], handL: [-0.85, 1.2, 0.6], head: { turn: -0.3, tilt: 0.1 }, face: blank },
  { handR: [0.7, 1.05, 0.62], handL: [-0.7, 1.05, 0.62], head: { turn: -0.35, tilt: 0.3 }, face: blank },
  { handR: [0.75, 1.1, 0.62], handL: [-0.75, 1.1, 0.62], head: { turn: -0.35, tilt: 0.22 }, face: blank },
  { ...throatHands, head: { turn: -0.3, tilt: -0.08 }, face: panic },
  { ...throatHands, head: { turn: -0.3, tilt: -0.08 }, face: panic },
  { handR: [0.65, 0.8, 0.62], handL: [-0.65, 0.8, 0.62], head: { turn: -0.3, tilt: 0.38 }, face: blank },
  { handR: [0.65, 0.8, 0.62], handL: [-0.65, 0.8, 0.62], head: { turn: -0.3, tilt: 0.38 }, face: blank },
  { handR: [0.65, 0.8, 0.62], handL: [-0.65, 0.8, 0.62], head: { turn: -0.3, tilt: 0.38 }, face: blank },
  { handR: [0.62, 0.55, 0.35], handL: [-0.62, 0.55, 0.35], head: { turn: -0.32, tilt: 0.12 }, face: panic },
  { handR: [0.62, 0.55, 0.35], handL: [-0.62, 0.55, 0.35], head: { turn: -0.32, tilt: 0.12 }, face: panic },
  { handR: [0.62, 0.55, 0.35], handL: [-0.62, 0.55, 0.35], head: { turn: -0.32, tilt: 0.12 }, face: panic },
  { handR: [0.62, 0.55, 0.35], handL: [-0.62, 0.55, 0.35], head: { turn: -0.32, tilt: 0.05 }, face: blank },
  { handR: [0.65, 0.8, 0.62], handL: [-0.65, 0.8, 0.62], head: { turn: -0.3, tilt: 0.35 }, face: blank },
  { handR: [0.9, 1.5, 0.6], handL: [-0.9, 1.5, 0.6], head: { turn: -0.3, tilt: -0.05 }, face: smile },
  { handR: [0.95, 0.55, 0.55], handL: [-0.95, 0.55, 0.55], head: { turn: -0.2, tilt: 0.3 }, face: blank },
  { handR: [0.8, 1.2, 0.6], handL: [-0.8, 1.2, 0.6], head: { turn: -0.3, tilt: 0.05 }, face: smile },
  { handR: [0.85, 1.35, 0.6], handL: [-0.85, 1.35, 0.6], head: { turn: -0.3, tilt: 0 }, face: smile },
  { handR: [0.85, 1.35, 0.6], handL: [-0.85, 1.35, 0.6], head: { turn: -0.3, tilt: 0 }, face: smile },
  { handR: [0.95, 1.9, 0.6], handL: [-0.9, 1.6, 0.6], head: { turn: -0.28, tilt: -0.03 }, face: smile },
];
const BLINKS = [104, 196, 309, 423, 526, 603, 704, 794, 873, 963, 1077, 1182, 1294, 1396, 1472, 1569, 1680, 1787, 1886, 1961, 2036, 2140, 2229, 2331, 2417, 2518, 2607, 2708]; // natural blink every 2.5-3.8s (Ali 26 Dec)
function basePose(list: Partial<Pose3>[], sc: number, F: number, talkOn: boolean): Pose3 {
  const t = F / FPS;
  const pose: Pose3 = JSON.parse(JSON.stringify({ hips: [0, 0, 0], turn: 0, ...standFeet, face: smile, ...list[sc] }));
  const breath = Math.sin(t * 2.6);
  pose.hips[1] += breath * 0.016 + Math.abs(Math.sin(t * 3.4)) * 0.025;
  if (pose.head) { pose.head.tilt = (pose.head.tilt ?? 0) + Math.sin(t * 1.7) * 0.03;
    pose.head.turn = (pose.head.turn ?? 0) + Math.sin(t * 1.2) * 0.045; }
  pose.handL[1] += breath * 0.02 + Math.sin(F * 2.6 + 1.4) * 0.015;
  pose.handR[1] += Math.sin(F * 2.9) * 0.015;
  pose.face.blink = Math.max(pose.face.blink ?? 0, blinkAt(F, BLINKS));
  pose.face.eyesY = Math.sin(t * 0.9) * 0.012;
  if (talkOn) { const tk = talk(F, WORDS);
    if (tk.talking) { pose.face.mouth = "talk"; pose.face.talk = tk.mouth; } }
  return pose;
}
function waiterPose(sc: number, F: number): Pose3 {
  const t = F / FPS, pose = basePose(WPOSES, sc, F, true);
  if (sc === 0 || sc === 7) { pose.hips[1] += Math.abs(Math.sin(t * 6.4)) * 0.05;
    pose.handR[0] += Math.sin(F * 1.9) * 0.16; pose.handR[1] += Math.cos(F * 1.9) * 0.13; }
  if (sc === 3 || sc === 19) { // dono haath mana: naa naa lehrana
    pose.handR[0] = 0.9 + Math.sin(F * 2.2) * 0.22; pose.handL[0] = -0.9 + Math.cos(F * 2.2) * 0.22;
    if (pose.head) pose.head.turn += Math.sin(t * 5.2) * 0.14; }
  if (sc === 8) { pose.handR = [1.22, 1.72 + Math.sin(F * 2.4) * 0.06, 0.62]; // ungli ishara
    pose.footR.p[0] = -0.5; pose.footL.p[0] = 0.5; }
  if (sc === 9) { pose.lean = [0.18, 0]; pose.hips[1] -= 0.05; // peeche se sambhal kar aage jhukana
    pose.handR[1] += Math.sin(t * 3.0) * 0.04; }
  if (sc === 10 || sc === 11 || sc === 16) { // back blows: hatheli waar, har waar alag jhatka
    const hit = Math.max(0, Math.sin(t * 7.2));
    // hatheli kandhon ke darmiyan peeth par: oopar uth kar waar, strike par target (0.81,0.51)
    pose.handR = [0.95 - (1 - hit) * 0.2, 0.45 + (1 - hit) * 0.65, 0.45];
    pose.lean = [0.16 + hit * 0.08, 0]; pose.hips[1] += hit * 0.03;
    pose.footR.p[0] = -0.5; pose.footL.p[0] = 0.5; }
  if (sc === 12) { pose.handR = [0.54, 0.41 + Math.sin(t * 3.4) * 0.03, 0.78]; } // peeche khada, mutthi naaf ke oopar
  if (sc === 13 || sc === 14) { pose.lean = [0.14, 0]; }
  if (sc === 15) { // thrusts: andar-oopar jhatka
    const pu = Math.max(0, Math.sin(t * 7.2));
    // mutthi naaf ke oopar, dusra haath oopar dhaka; jhatka andar (+z kam) aur oopar
    pose.handR = [0.54, 0.41 + pu * 0.13, 0.78 - pu * 0.1];
    pose.handL = [0.4, 0.46 + pu * 0.13, 0.82 - pu * 0.1];
    pose.lean = [0.14 + pu * 0.1, 0]; pose.hips[1] += pu * 0.035; }
  if (sc === 18) { // CPR dabao taal mein
    const pu = Math.max(0, Math.sin(t * 6.6));
    pose.hips[1] -= 0.3 + pu * 0.09; pose.lean = [0.3, 0];
    pose.handR = [1.05, 0.72 - pu * 0.1, 0.72]; pose.handL = [0.72, 0.72 - pu * 0.1, 0.72];
    pose.footR.p[0] = -0.55; pose.footL.p[0] = 0.55; }
  if (sc === 22) { pose.handR[0] = 1.0 + Math.sin(F * 2.2) * 0.2;
    pose.handR[1] = 1.88 + Math.cos(F * 2.2) * 0.08;
    pose.handL = [-0.72, 0.6 + Math.sin(t * 3.4) * 0.07, 0.64];
    pose.hips[1] += Math.abs(Math.sin(t * 3.6)) * 0.045; }
  return pose;
}
function victimPose(sc: number, F: number): Pose3 {
  const t = F / FPS, pose = basePose(VPOSES, sc, F, false);
  if ([0, 2, 3, 7, 8].includes(sc)) { // gale par haath, bechaini
    pose.handR[0] = 0.34 + Math.sin(F * 2.6) * 0.05; pose.handL[0] = -0.34 + Math.cos(F * 2.6) * 0.05;
    pose.hips[1] += Math.abs(Math.sin(t * 5.6)) * 0.04; }
  if (sc === 5 || sc === 6) { // zor ki khansi: jism jhatke
    const c = Math.max(0, Math.sin(t * 6.8));
    pose.lean = [0.34 + c * 0.22, 0]; pose.hips[1] -= 0.12 + c * 0.06;
    if (pose.head) pose.head.tilt = 0.3 + c * 0.18; }
  if ([9, 10, 11, 16].includes(sc)) { // kamar se aage jhuka (back blows position)
    pose.lean = [0.52, 0]; pose.hips[1] -= 0.22;
    pose.footR.p[0] = -0.44; pose.footL.p[0] = 0.44;
    if (sc === 10 || sc === 11 || sc === 16) pose.hips[1] += Math.max(0, Math.sin(t * 7.2)) * 0.045; }
  if ([12, 13, 14].includes(sc)) { pose.lean = [0.1, 0]; }
  if (sc === 15) { const pu = Math.max(0, Math.sin(t * 7.2)); // thrust par jhatka
    pose.lean = [0.1 + pu * 0.16, 0]; pose.hips[1] += pu * 0.05; }
  if (sc === 17 || sc === 22) { pose.hips[1] += Math.abs(Math.sin(t * 3.8)) * 0.05;
    pose.handR[1] += Math.sin(F * 2.2) * 0.1; pose.handL[1] += Math.cos(F * 2.2) * 0.1; }
  if (sc === 18) { pose.lean = [0.62, 0]; pose.hips[1] -= 0.68; // behosh, neeche lita diya
    pose.footR.p[0] = -0.6; pose.footL.p[0] = 0.6; }
  return pose;
}

/* ---- Background style v4 (Ali PASS 27 Dec): 3 layers, rang-bandiyan,
   converging zameen lakeerein, kata hua foreground prop ---- */
function bgStyleLayer(): THREE.Group {
  const g = new THREE.Group();
  const flat = (w:number,h:number,c:string,x:number,y:number,z:number,rz=0,op=1) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w,h),
      new THREE.MeshBasicMaterial({color:c, transparent:op<1, opacity:op, depthWrite:op>=1}));
    m.position.set(x,y,z); m.rotation.z=rz; m.userData.noInk=true; g.add(m); return m;
  };
  // horizontal rang-bandiyan topic rang par: garam cream kamra, first-aid laal strip
  flat(28,0.42,"#b91c1c",0,7.95,-3.52);
  flat(28,1.5,"#d97706",0,4.9,-3.53,0,0.26);
  flat(28,0.9,"#92400e",0,2.15,-3.53,0,0.3);
  // converging zameen lakeerein subject/vanishing point ki taraf
  for (const sx of [-2.6,-1.3,0,1.3,2.6]) {
    const len=7.5, ang=Math.atan2(3.2, sx===0?0.001:-sx)*0+Math.atan2(-sx,7.5);
    const m=new THREE.Mesh(new THREE.BoxGeometry(0.07,0.02,len),
      new THREE.MeshBasicMaterial({color:"#fde68a",transparent:true,opacity:0.4,depthWrite:false}));
    m.position.set(sx*0.62,0.015,0.4); m.rotation.y=ang; m.userData.noInk=true; g.add(m);
  }
  // kata hua foreground prop neeche kinare par (caption ke oopar nahi), saaya right
  const fg=new THREE.Group(); fg.name="bgFg";
  // kata table kinara left se, ek taang zameen par, plate oopar
  const top=new THREE.Mesh(new THREE.BoxGeometry(3.0,0.14,0.95),M("#92400e",0.65));
  top.position.set(-2.7,0.88,2.25); fg.add(top);
  const edge=new THREE.Mesh(new THREE.BoxGeometry(3.0,0.07,0.97),M("#b45309",0.6));
  edge.position.set(-2.7,0.78,2.25); fg.add(edge);
  const leg=new THREE.Mesh(new THREE.BoxGeometry(0.16,0.85,0.16),M("#78350f",0.75));
  leg.position.set(-1.65,0.38,2.25); fg.add(leg);
  const foot=new THREE.Mesh(new THREE.BoxGeometry(0.42,0.07,0.4),M("#5b2c0d",0.8));
  foot.position.set(-1.65,-0.03,2.25); fg.add(foot);
  const plate=new THREE.Mesh(new THREE.CylinderGeometry(0.36,0.28,0.06,22),M("#ffffff",0.4));
  plate.position.set(-2.0,0.99,2.25); fg.add(plate);
  const food=new THREE.Mesh(new THREE.SphereGeometry(0.17,14,11),M("#f59e0b",0.8));
  food.position.set(-2.0,1.04,2.25); food.scale.set(1.15,0.55,1); fg.add(food);
  // dusra kata prop right kinare: first-aid dabba zameen par
  const kitBox=new THREE.Mesh(new THREE.BoxGeometry(1.0,0.82,0.42),M("#dc2626",0.55));
  kitBox.position.set(2.5,0.37,2.25); kitBox.rotation.z=-0.03; fg.add(kitBox);
  const crossV=new THREE.Mesh(new THREE.BoxGeometry(0.14,0.42,0.03),EM("#ffffff",0.5));
  crossV.position.set(2.5,0.37,2.48); fg.add(crossV);
  const crossH=new THREE.Mesh(new THREE.BoxGeometry(0.42,0.14,0.03),EM("#ffffff",0.5));
  crossH.position.set(2.5,0.37,2.48); fg.add(crossH);
  const sh=new THREE.Mesh(new THREE.CircleGeometry(1.5,28),
    new THREE.MeshBasicMaterial({color:"#5b2c0d",transparent:true,opacity:0.32,depthWrite:false}));
  sh.rotation.x=-Math.PI/2; sh.scale.set(1.25,0.22,1); sh.position.set(-2.05,0.02,2.38); sh.userData.noInk=true; fg.add(sh);
  g.add(fg);
  return g;
}

function mountWorld(scene: THREE.Scene, gl: THREE.WebGLRenderer) {
  gl.shadowMap.enabled = false; gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.18;
  const L = mountLights(scene, gl);
  const root = new THREE.Group(); scene.add(root);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(26, 18), MT(wallTex, 0.98));
  wall.position.set(0, 4.2, -3.6); wall.userData.noInk = true; root.add(wall);
  const warmKey = new THREE.PointLight("#fff2cc", 18, 20, 1.6); warmKey.position.set(-1.8, 4.6, 3.4); root.add(warmKey);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 15), MT(floorTex, 0.95));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -0.02, 1.6); floor.receiveShadow = true; floor.userData.noInk = true; root.add(floor);
  root.add(bgStyleLayer());
  const table = buildTable(); table.position.set(2.75, 0, -2.1); table.scale.setScalar(0.82); root.add(table);
  const phone = buildPhone(); phone.position.set(-1.95, 3.55, -0.9); phone.rotation.z = 0.12; root.add(phone);
  const throat = buildThroat(); throat.position.set(0.15, 4.05, -1.3); throat.scale.setScalar(0.82); root.add(throat);
  const baby = buildBaby(); baby.position.set(0.1, 3.6, -1.0); root.add(baby);
  const belly = buildBellyIcon(); belly.position.set(0.15, 3.75, -1.05); root.add(belly);
  const arrow = buildArrow(); arrow.position.set(0.28, 2.2, -0.55); root.add(arrow);
  // naaf nishan: mutthi is ke bilkul oopar (medical position saaf)
  const navelMark = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.028, 10, 32), EM("#16a34a", 1.1));
  ring.userData.noInk = true; navelMark.add(ring);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), EM("#16a34a", 1.1));
  dot.userData.noInk = true; navelMark.add(dot);
  navelMark.position.set(1.08, 1.46, 0.4); navelMark.renderOrder = 6; root.add(navelMark);
  // khansi ki hawa lehren
  const waves: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const w = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.035, 8, 40, Math.PI * 1.15),
      new THREE.MeshBasicMaterial({ color: "#f59e0b", transparent: true, opacity: 0.8, depthWrite: false }));
    w.rotation.z = Math.PI * 0.42; w.userData.noInk = true; w.renderOrder = 4;
    root.add(w); waves.push(w);
  }
  // cycle teer (5+5 dohrao)
  const cycle = new THREE.Group();
  for (const rz of [0.4, 0.4 + Math.PI]) {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.06, 10, 44, Math.PI * 1.25),
      new THREE.MeshBasicMaterial({ color: "#16a34a", depthWrite: false }));
    arc.rotation.z = rz; arc.userData.noInk = true; arc.renderOrder = 4; cycle.add(arc);
  }
  cycle.position.set(0.1, 3.85, -1.1); root.add(cycle);
  const chipAt = (lines2: string[], w: number, x = 0.1, y = 5.42, accent?: string) => {
    const c = chip(lines2, w, accent); c.position.set(x, y, 0.25); root.add(c); return c;
  };
  const chips: Record<string, THREE.Mesh> = {
    silence: chipAt(["SUDDEN", "SILENCE"], 2.6, 0.1, 5.42, "#fca5a5"),
    choking: chipAt(["THIS IS", "CHOKING"], 2.6, 0.1, 5.42, "#fca5a5"),
    noWater: chipAt(["NO WATER", "NO FINGER"], 2.8, 0.1, 5.42, "#fca5a5"),
    noPat: chipAt(["DON'T JUST", "PAT HIS BACK"], 2.9, 0.1, 5.42, "#fca5a5"),
    cough: chipAt(["CHECK", "THE COUGH"], 2.6, 0.1, 5.42, "#fde047"),
    letCough: chipAt(["LET HIM", "COUGH"], 2.6, 0.1, 5.42, "#a3e635"),
    actNow: chipAt(["CAN'T SPEAK?", "ACT NOW"], 2.8, 0.1, 5.42, "#fca5a5"),
    call: chipAt(["CALL", "EMERGENCY"], 2.7, 0.1, 5.42, "#fde047"),
    bend: chipAt(["BEND HIM", "FORWARD"], 2.7, 0.1, 5.42, "#a3e635"),
    blows: chipAt(["5 BACK", "BLOWS"], 2.5, 0.1, 5.42, "#a3e635"),
    heel: chipAt(["HEEL OF", "YOUR HAND"], 2.7, 0.1, 5.42, "#fde047"),
    fist: chipAt(["MAKE", "A FIST"], 2.5, 0.1, 5.42, "#fde047"),
    navel: chipAt(["ABOVE THE", "NAVEL"], 2.6, 0.1, 5.42, "#fde047"),
    cover: chipAt(["COVER IT.", "PULL IN + UP"], 2.9, 0.1, 5.42, "#a3e635"),
    thrusts: chipAt(["5 ABDOMINAL", "THRUSTS"], 2.9, 0.1, 5.42, "#a3e635"),
    repeat: chipAt(["REPEAT", "5 + 5"], 2.5, 0.1, 5.42, "#fde047"),
    until: chipAt(["UNTIL HE", "CAN BREATHE"], 2.8, 0.1, 5.42, "#a3e635"),
    cpr: chipAt(["UNRESPONSIVE?", "START CPR"], 2.9, 0.1, 5.42, "#fca5a5"),
    babyNo: chipAt(["BABY UNDER 1", "NEVER THIS"], 2.9, 0.1, 5.42, "#fca5a5"),
    babyYes: chipAt(["BACK BLOWS +", "CHEST THRUSTS"], 3.0, 0.1, 5.42, "#a3e635"),
    preg: chipAt(["PREGNANCY:", "CHEST THRUSTS"], 3.0, 0.1, 5.42, "#a3e635"),
    know: chipAt(["WOULD YOU", "KNOW?"], 2.6, 0.1, 5.42, "#a3e635"),
  };
  const xIcon = icon("x", 1.2); root.add(xIcon);
  const tickIcon = icon("tick", 1.2); root.add(tickIcon);
  const chars = new THREE.Group(); chars.scale.setScalar(D); root.add(chars);

  const apply = (sc: number, F: number) => {
    const t = F / FPS, q = sceneQ(F), e = ease(q);
    waves.forEach((w, i) => {
      w.visible = sc === 5 || sc === 6;
      if (!w.visible) return;
      const u = (t * 0.7 + i / 3) % 1;
      w.position.set(mix(0.62, -0.25, u), 2.95 + Math.sin(u * 5) * 0.08, -0.7);
      w.scale.setScalar(0.5 + u * 1.5);
      (w.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - u);
    });
    table.visible = [0, 1, 2, 3, 4].includes(sc);
    phone.visible = sc === 8;
    if (phone.visible) { phone.position.y = 3.55 + Math.sin(t * 4.4) * 0.06; phone.rotation.z = 0.12 + Math.sin(t * 6.0) * 0.05; }
    throat.visible = sc === 2 || sc === 6;
    if (throat.visible) throat.scale.setScalar(1 + Math.sin(t * 4.0) * 0.05);
    baby.visible = sc === 19 || sc === 20;
    if (baby.visible) { baby.position.y = 3.6 + Math.sin(t * 3.2) * 0.05; baby.rotation.z = Math.sin(t * 2.4) * 0.04; }
    belly.visible = sc === 21;
    if (belly.visible) belly.position.y = 3.75 + Math.sin(t * 3.2) * 0.05;
    navelMark.visible = [13, 14, 15].includes(sc);
    if (navelMark.visible) navelMark.scale.setScalar(1 + Math.sin(t * 5.0) * 0.12);
    arrow.visible = sc === 14 || sc === 15;
    if (arrow.visible) { const pu = Math.max(0, Math.sin(t * 7.2));
      arrow.position.set(0.62 + pu * 0.06, 1.95 + pu * 0.12, -0.2); arrow.scale.setScalar(1 + pu * 0.12); }
    cycle.visible = sc === 16;
    if (cycle.visible) cycle.rotation.z = -t * 1.5;
    const show = (c: THREE.Mesh, on: boolean) => { c.visible = on;
      if (on) c.scale.setScalar(0.94 + Math.sin(t * 3.6) * 0.035); };
    show(chips.silence, sc === 1); show(chips.choking, sc === 2); show(chips.noWater, sc === 3);
    show(chips.noPat, sc === 4); show(chips.cough, sc === 5); show(chips.letCough, sc === 6);
    show(chips.actNow, sc === 7); show(chips.call, sc === 8); show(chips.bend, sc === 9);
    show(chips.blows, sc === 10); show(chips.heel, sc === 11); show(chips.fist, sc === 12);
    show(chips.navel, sc === 13); show(chips.cover, sc === 14); show(chips.thrusts, sc === 15);
    show(chips.repeat, sc === 16); show(chips.until, sc === 17); show(chips.cpr, sc === 18);
    show(chips.babyNo, sc === 19); show(chips.babyYes, sc === 20); show(chips.preg, sc === 21);
    show(chips.know, sc === 22);
    const xOn = [3, 4, 19].includes(sc), tickOn = [6, 10, 15, 17, 20, 21].includes(sc);
    xIcon.visible = xOn; tickIcon.visible = tickOn;
    const popS = 1 + Math.sin(t * 4.2) * 0.06;
    xIcon.position.set(-1.58, 4.32, -0.6); xIcon.scale.setScalar(popS * 0.82);
    tickIcon.position.set(0.28, 4.32, -0.6); tickIcon.scale.setScalar(popS * 0.82);
    void e;
  };
  return {
    root, chars, apply,
    load: async () => { /* cream restaurant hi background hai */ },
    update: (sc: number, cam: THREE.PerspectiveCamera) => {
      const e = L.blend("afternoon", "afternoon", 0);
      e.character.color = "#fff6e8"; e.character.ambient = "#f7ead2";
      L.light.fit(cam, 40, 26); scene.userData.camera = cam;
      INK.color.set("#3b2410");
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
const PUNCH: [string, number][] = [["speak", 0], ["silence", 0], ["choking", 0], ["water", 0],
  ["finger", 0], ["cough", 0], ["forcefully", 0], ["weak", 0], ["emergency", 0], ["forward", 0],
  ["five", 0], ["heel", 0], ["blocked", 0], ["navel", 0], ["sharply", 0], ["thrusts", 0],
  ["repeat", 0], ["breathe", 0], ["unresponsive", 0], ["CPR", 0], ["never", 0], ["pregnancy", 0], ["below", 0]];
const punchAt = (F: number) => { let v = 0; for (const [w, k] of PUNCH) { const d = F - wf(w, k);
  if (d >= 0 && d < 22) v = Math.max(v, Math.sin(Math.min(1, d / 22) * Math.PI) * 2.2); } return v; };
const camAt = (F: number): Cam => {
  const sc = sceneOf(F), q = sceneQ(F), e = ease(q), c = CAMS[sc];
  const pan = (sc % 2 ? -1 : 1) * 0.16;
  let a: V3 = [c.pos[0] + pan, c.pos[1] + 0.12, c.pos[2] + 0.42];
  let b: V3 = [c.pos[0] - pan * 0.6, c.pos[1] - 0.03, c.pos[2] - 0.3];
  if (sc === 0) { a = [0.3, 3.35, 8.2]; b = [-0.1, 3.25, 7.7]; }
  if ([9, 10, 11, 12, 13, 14, 15, 16].includes(sc)) { a = [0.75, 3.05, 7.9]; b = [0.45, 2.9, 7.35]; }
  const sway = Math.sin(F * 0.085) * 0.028;
  const tgt: V3 = [c.target[0] + Math.sin(F * 0.06) * 0.025, c.target[1] + Math.sin(F * 0.05) * 0.018, c.target[2]];
  if (sc === 18) tgt[1] -= 0.35;
  if ([9, 10, 11, 12, 13, 14, 15, 16].includes(sc)) { tgt[0] += 0.55; tgt[1] -= 0.25; }
  return {
    pos: [mix(a[0], b[0], e) + sway, mix(a[1], b[1], e) + Math.sin(F * 0.1) * 0.02, mix(a[2], b[2], e)],
    target: tgt,
    fov: c.fov + mix(1.0, -1.0, e) - punchAt(F),
  };
};
// waiter left, choking wala right — har scene saaf faasla, thrusts mein waiter
// peeche qareeb lekin jism alag nazar aye (mixup nahi)
const waiterAt = (sc: number, F: number): { pos: V3; scale: number } => {
  const t = F / FPS, bob = Math.abs(Math.sin(t * 3.4)) * 0.035;
  if ([9, 10, 11, 12, 13, 14, 15, 16].includes(sc)) return { pos: [0.58, 1.2 + bob, -0.38], scale: 1.86 }; // victim ke peeche, sar kandhe ke peeche saaf
  if (sc === 18) return { pos: [-0.38, 0.92 + bob, -0.1], scale: 1.82 };
  return { pos: [-1.32, 1.2 + bob, 0.05], scale: 1.86 };
};
const victimAt = (sc: number, F: number): { pos: V3; scale: number } => {
  const t = F / FPS, bob = Math.abs(Math.sin(t * 3.4)) * 0.035;
  if (sc === 18) return { pos: [1.08, 0.6 + bob * 0.4, 0.05], scale: 1.82 };
  return { pos: [1.08, 1.2 + bob, 0.05], scale: 1.86 };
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
    const mk = (S: { pos: V3; scale: number }, pose: Pose3, style: Style3) => {
      const wrap = new THREE.Group();
      wrap.position.set(S.pos[0] / D, S.pos[1] / D, S.pos[2] / D);
      wrap.scale.setScalar(S.scale);
      const localCam = camD.clone().sub(wrap.position).divideScalar(S.scale);
      const env: Env = { cam: [localCam.x, localCam.y, localCam.z], light: [keyD.x, keyD.y, keyD.z],
        shadow: e.character.shadow, shadowStrength: e.character.shadowStrength, shadowLength: e.character.shadowLength };
      const g = buildCharacter(pose, style, env);
      wrap.add(g); W.chars.add(wrap);
      return { wrap, g };
    };
    const a = mk(waiterAt(sc, F), waiterPose(sc, F), waiterStyle);
    const b = mk(victimAt(sc, F), victimPose(sc, F), victimStyle);
    W.siteLight(W.chars, e); invalidate();
    return () => { W.chars.remove(a.wrap); W.chars.remove(b.wrap);
      disposeCharacter(a.g); disposeCharacter(b.g); };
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
        <div style={{ fontSize: 80, whiteSpace: "nowrap" }}>HE CAN'T</div>
        <div style={{ fontSize: 96, whiteSpace: "nowrap" }}><span style={{ color: "#fca5a5" }}>SPEAK!</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#eed3ac" }}>
    <ThreeCanvas width={WIDTH} height={HEIGHT} gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 60, near: 0.05, far: 400 }}>
      <Inner />
    </ThreeCanvas>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 82% 72% at 50% 46%, rgba(0,0,0,0) 58%, rgba(69,26,3,0.32) 100%)", pointerEvents: "none" }} />
    <Hook />
    <Captions />
  </AbsoluteFill>
);

const Root: React.FC = () => (
  <Composition id="ChristmasFilm" component={Film} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);
registerRoot(Root);
