// PaperD Films Survival Week 15 · "Drowning Looks Quiet. Reach, Don't Jump."
// Red Cross / CDC: asal doobna khamosh hota hai; kinare se reach ya throw,
// trained rescuer + flotation baghair paani mein nahi jana.
// Character FINAL lock: gol face + wahi torso, patli kaali lakir tangen/baazu,
// chhote haath 0.48. Lifeguard laal top + cap left deck par; bachcha right
// pool mein alag — mixup bilkul nahi. Background neela pool (purple nahi),
// caption Style 8, hook pehle 5s, camera continuously TEZ subject par.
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
const STARTS = ["That child is quiet", "Movies lie", "No screaming", "Look closer",
  "His body is upright", "His eyes look glassy", "That is drowning",
  "That quiet struggle", "So shout for help", "Then help from the edge",
  "Reach with a pole", "Or throw something", "Keep talking to him",
  "Jumping in untrained", "A panicking person", "Only trained rescuers",
  "Prevention is quieter", "Keep small children", "And if a child goes missing",
  "Quiet means danger", "Swim lessons help", "Even strong swimmers",
  "Watching closely is", "Would you notice"].map(seqF);
export const BOUNDS = [0, ...STARTS.slice(1).map((f) => Math.max(1, f - 5)), FRAMES];
const NSC = 24;
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < NSC; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };
const ease = (q: number) => q * q * (3 - 2 * q);

const heroStyle: Style3 = {
  stripeA: "#dc2626", stripeB: "#991b1b", bandana: "#7f1d1d", dots: "#fee2e2",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  hat: { t: "cap", color: "#dc2626", visor: "#7f1d1d", band: "#ffffff" },
  hair: { color: "#14100c", theta: 0.92, amp: 0.035, spikes: 3, tufts: 0, vol: 0.02 },
  clothes: [
    { t: "plain", color: "#dc2626" },
    { t: "band", s0: 0.52, s1: 0.64, color: "#ffffff" },
    { t: "buttons", ang: 0.3, s0: 0.3, s1: 0.9, n: 3, r: 0.035, color: "#fef3c7" },
  ],
};
const childStyle: Style3 = {
  stripeA: "#f59e0b", stripeB: "#b45309", bandana: "#78350f", dots: "#fef3c7",
  skin: "#F5C99B", skinShade: [0.9, 0.68, 0.5], width: 1.2, size: 0.94,
  hat: null,
  hair: { color: "#2b1a0e", theta: 0.95, amp: 0.06, spikes: 5, tufts: 0, vol: 0.04 },
  clothes: [
    { t: "plain", color: "#f59e0b" },
    { t: "band", s0: 0.5, s1: 0.62, color: "#0ea5e9" },
  ],
};

function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// neela pool: safed tile kinara, halki lehren, darmiyan saaf — purple nahi
const wallTex = tex(1024, 1024, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 1024);
  gr.addColorStop(0, "#bae6fd"); gr.addColorStop(0.55, "#7dd3fc"); gr.addColorStop(1, "#38bdf8");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = "rgba(255,255,255,0.55)";
  for (let i = 0; i < 7; i++) { g.beginPath(); g.ellipse(120 + i * 140, 120 + (i % 3) * 70, 64, 20, 0, 0, 7); g.fill(); }
  g.strokeStyle = "rgba(255,255,255,0.35)"; g.lineWidth = 5;
  for (let y = 560; y < 1024; y += 92) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }
  for (let x = 0; x < 1024; x += 92) { g.beginPath(); g.moveTo(x, 560); g.lineTo(x, 1024); g.stroke(); }
  // kinare par life ring nishan, subject se alag oopar left
  g.lineWidth = 34; g.strokeStyle = "#ffffff"; g.beginPath(); g.arc(96, 430, 58, 0, 7); g.stroke();
  g.strokeStyle = "#dc2626";
  for (const a of [0.4, 1.9, 3.5, 5.1]) { g.beginPath(); g.arc(96, 430, 58, a, a + 0.75); g.stroke(); }
});
const floorTex = tex(1024, 512, (g) => {
  g.fillStyle = "#e0f2fe"; g.fillRect(0, 0, 1024, 512);
  g.strokeStyle = "rgba(2,132,199,0.4)"; g.lineWidth = 5;
  for (let x = 0; x <= 1024; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke(); }
  for (let y = 0; y <= 512; y += 128) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }
  g.fillStyle = "rgba(14,165,233,0.35)"; g.fillRect(512, 0, 512, 512);
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(2, 1);
const chipTex = (lines: string[], accent = "#fde047") => tex(640, 320, (g) => {
  g.clearRect(0, 0, 640, 320);
  g.beginPath(); g.roundRect(14, 14, 612, 292, 46);
  g.fillStyle = "rgba(8,47,73,0.95)"; g.fill();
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
function buildRing() { // life ring: safed + laal hisse
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.2, 14, 40), M("#ffffff", 0.55));
  g.add(ring);
  const B = new Builder();
  for (const a of [0.5, 2.0, 3.6, 5.2])
    B.ball(0.21, M("#dc2626", 0.55), Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0, [1, 1, 0.8]);
  g.add(B.done()); return g;
}
function buildPole() { // lamba reach pole, neela sira
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.09, 3.1, M("#f97316", 0.5), 0, 0, 0, [0, 0, Math.PI / 2], 12);
  B.ball(0.13, M("#0284c7", 0.5), 1.58, 0, 0);
  B.ball(0.11, M("#dc2626", 0.5), -1.58, 0, 0);
  g.add(B.done()); return g;
}
function buildPhone() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(0.52, 0.95, 0.08, M("#111827", 0.6), 0, 0, 0, 0.06);
  B.box(0.42, 0.78, 0.03, EM("#38bdf8", 0.55), 0, 0.02, 0.05, 0.03);
  B.ball(0.09, M("#ffffff", 0.5), 0, 0.18, 0.09, [1, 1, 0.5]);
  g.add(B.done()); return g;
}
function buildClock() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.56, 0.06, M("#dc2626", 0.7), 0, 0, -0.03, [Math.PI / 2, 0, 0], 36);
  B.cyl(0.52, 0.1, M("#ffffff", 0.6), 0, 0, 0, [Math.PI / 2, 0, 0], 36);
  B.box(0.07, 0.42, 0.04, M("#111827", 0.6), 0.1, 0.14, 0.08, 0.02);
  B.box(0.05, 0.34, 0.04, M("#dc2626", 0.6), -0.14, -0.05, 0.08, 0.02);
  g.add(B.done()); return g;
}
function buildSlate() { // film slate (movies lie)
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.25, 0.85, 0.09, M("#111827", 0.6), 0, -0.18, 0, 0.05);
  B.box(1.25, 0.24, 0.1, M("#f8fafc", 0.6), 0, 0.38, 0.02, 0.04);
  for (let i = 0; i < 4; i++) B.box(0.16, 0.24, 0.04, M("#111827", 0.6), -0.45 + i * 0.3, 0.38, 0.08, 0.02);
  B.ball(0.16, EM("#fde047", 0.7), 0, -0.18, 0.09, [1.4, 0.8, 0.4]);
  g.add(B.done()); return g;
}
function buildWhistle() {
  const g = new THREE.Group(); const B = new Builder();
  B.ball(0.3, M("#dc2626", 0.5), 0, 0, 0, [1.25, 0.85, 0.7]);
  B.box(0.55, 0.16, 0.18, M("#991b1b", 0.55), 0.42, 0.12, 0, 0.05);
  B.ball(0.1, M("#ffffff", 0.5), -0.1, 0.16, 0.16);
  g.add(B.done()); return g;
}
function buildChair() { // lifeguard chair, kinare par alag
  const g = new THREE.Group(); const B = new Builder();
  B.box(0.95, 0.16, 0.7, M("#ffffff", 0.6), 0, 1.55, 0, 0.05);
  B.box(0.95, 0.85, 0.14, M("#dc2626", 0.6), 0, 2.05, -0.3, 0.05);
  for (const x of [-0.4, 0.4]) for (const z of [-0.26, 0.26])
    B.cyl(0.055, 1.6, M("#e2e8f0", 0.55), x, 0.78, z, [0, 0, x > 0 ? -0.1 : 0.1], 10);
  B.box(0.85, 0.1, 0.5, M("#f59e0b", 0.6), 0, 0.85, 0.05, 0.04);
  g.add(B.done()); return g;
}
function buildTube() { // flotation rescue tube
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.24, 1.35, M("#dc2626", 0.55), 0, 0, 0, [0, 0, Math.PI / 2], 16);
  B.ball(0.24, M("#991b1b", 0.55), 0.68, 0, 0); B.ball(0.24, M("#991b1b", 0.55), -0.68, 0, 0);
  B.box(0.9, 0.1, 0.08, M("#ffffff", 0.6), 0, 0.2, 0.12, 0.03);
  g.add(B.done()); return g;
}

const F_ = (p: Partial<Face>): Face => ({ eyes: "O", mouth: "line", brows: { ang: 0.05, height: 0.01 }, ...p });
const panic = F_({ mouth: "o", mouthOpen: 0.85, brows: { ang: -0.32, height: 0.09 } });
const glassy = F_({ eyes: "line", mouth: "line", brows: { ang: 0.02, height: 0.0 } });
const smile = F_({ mouth: "smile", mouthOpen: 0.7, brows: { ang: 0.1, height: 0.03 } });
const proud = F_({ mouth: "smile", mouthOpen: 0.55, brows: { ang: 0.16, height: 0.02 } });
const stern = F_({ mouth: "teeth", brows: { ang: 0.34, height: -0.02 } });
const standFeet = { footR: { p: [-0.35, -1.18, 0.08] as V3, heading: 0 }, footL: { p: [0.35, -1.18, 0.08] as V3, heading: 0 } };
const kneelFeet = { footR: { p: [-0.62, -1.18, -0.25] as V3, heading: 0 }, footL: { p: [0.42, -1.18, 0.3] as V3, heading: 0 } };
const HPOSES: Partial<Pose3>[] = [
  { handR: [1.05, 1.55, 0.6], handL: [-0.8, 1.15, 0.6], head: { turn: 0.5, tilt: 0.16 }, face: panic },   // 0 hook
  { handR: [0.95, 1.85, 0.6], handL: [-0.9, 1.35, 0.6], head: { turn: 0.35, tilt: 0.06 }, face: stern },  // 1 movies lie
  { handR: [1.1, 1.7, 0.62], handL: [-0.85, 1.7, 0.62], head: { turn: 0.3, tilt: 0.05 }, face: stern },   // 2 no scream
  { handR: [1.15, 1.25, 0.64], handL: [-0.65, 0.95, 0.6], head: { turn: 0.52, tilt: 0.24 }, face: stern },// 3 mouth level
  { handR: [1.05, 1.35, 0.62], handL: [-0.75, 1.05, 0.6], head: { turn: 0.48, tilt: 0.2 }, face: stern }, // 4 upright
  { handR: [1.0, 1.5, 0.62], handL: [-0.8, 1.1, 0.6], head: { turn: 0.5, tilt: 0.14 }, face: panic },     // 5 glassy
  { handR: [1.1, 1.9, 0.6], handL: [-0.9, 1.9, 0.6], head: { turn: 0.35, tilt: 0.05 }, face: panic },      // 6 drowning
  { handR: [1.15, 1.6, 0.62], handL: [-0.8, 1.2, 0.6], head: { turn: 0.45, tilt: 0.1 }, face: panic },     // 7 20-60
  { handR: [1.35, 1.75, 0.62], handL: [-0.85, 1.25, 0.6], head: { turn: -0.4, tilt: 0 }, face: stern },    // 8 shout 911
  { handR: [1.15, 1.7, 0.62], handL: [-0.9, 1.45, 0.62], head: { turn: 0.4, tilt: 0.05 }, face: proud },   // 9 reach/throw
  { handR: [1.35, 0.95, 0.66], handL: [0.85, 0.75, 0.66], head: { turn: 0.5, tilt: 0.18 }, face: stern }, // 10 pole reach
  { handR: [1.2, 1.95, 0.6], handL: [-0.8, 1.2, 0.6], head: { turn: 0.45, tilt: -0.06 }, face: stern },    // 11 throw ring
  { handR: [1.3, 1.05, 0.66], handL: [0.8, 0.85, 0.66], head: { turn: 0.5, tilt: 0.16 }, face: stern },   // 12 pull in
  { handR: [1.0, 1.9, 0.6], handL: [-1.0, 1.9, 0.6], head: { turn: 0.3, tilt: 0.05 }, face: stern },       // 13 second victim
  { handR: [1.05, 1.55, 0.62], handL: [-0.85, 1.25, 0.6], head: { turn: 0.45, tilt: 0.12 }, face: panic }, // 14 panicking
  { handR: [1.05, 1.6, 0.62], handL: [-0.8, 1.15, 0.6], head: { turn: 0.4, tilt: 0.05 }, face: proud },    // 15 trained
  { handR: [1.0, 1.5, 0.62], handL: [-0.85, 1.1, 0.6], head: { turn: 0.35, tilt: 0.04 }, face: proud },    // 16 watch phone away
  { handR: [1.25, 1.2, 0.64], handL: [-0.7, 1.0, 0.6], head: { turn: 0.48, tilt: 0.14 }, face: proud },    // 17 arm reach
  { handR: [1.15, 1.75, 0.6], handL: [-0.9, 1.4, 0.6], head: { turn: 0.5, tilt: 0.1 }, face: panic },      // 18 check water
  { handR: [1.1, 1.8, 0.62], handL: [-0.9, 1.5, 0.62], head: { turn: 0.35, tilt: 0.04 }, face: proud },    // 19 recap
  { handR: [1.0, 1.6, 0.62], handL: [-0.8, 1.15, 0.6], head: { turn: 0.4, tilt: 0.05 }, face: proud },     // 20 lessons
  { handR: [1.05, 1.55, 0.62], handL: [-0.85, 1.2, 0.6], head: { turn: 0.42, tilt: 0.06 }, face: stern },  // 21 strong swimmers
  { handR: [1.05, 1.7, 0.62], handL: [-0.85, 1.3, 0.6], head: { turn: 0.38, tilt: 0.04 }, face: proud },    // 22 watching earliest
  { handR: [1.0, 1.95, 0.58], handL: [-0.72, 0.62, 0.62], head: { turn: 0.3, tilt: 0.03 }, face: smile },  // 23 comment
];
const BLINKS = [100, 202, 277, 366, 449, 531, 637, 737, 833, 923, 1037, 1123, 1220, 1313, 1411, 1518, 1597, 1685, 1773, 1884, 1967, 2067, 2166, 2277, 2375, 2459, 2544, 2653]; // natural blink every 2.5-3.8s (Ali 26 Dec)
function heroPose(sc: number, F: number): Pose3 {
  const t = F / FPS;
  const kneel = sc === 10 || sc === 12;
  const pose: Pose3 = JSON.parse(JSON.stringify({ hips: [0, 0, 0], turn: 0, ...(kneel ? kneelFeet : standFeet), face: smile, ...HPOSES[sc] }));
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
  if (sc === 0) { pose.hips[1] += Math.abs(Math.sin(t * 6.4)) * 0.05;
    pose.handR[0] += Math.sin(F * 1.9) * 0.14; pose.handR[1] += Math.cos(F * 1.9) * 0.11; }
  if (sc === 2 || sc === 13) { pose.handR[0] += Math.sin(F * 2.3) * 0.18; pose.handL[0] += Math.cos(F * 2.3) * 0.18;
    if (pose.head) pose.head.turn += Math.sin(t * 5.0) * 0.13; }
  if (sc === 8) { pose.handR = [1.38 + Math.sin(F * 2.6) * 0.08, 1.78, 0.62]; pose.lean = [-0.06, 0]; }
  if (sc === 10) { const push = Math.max(0, Math.sin(t * 3.0)); // pole aage badhana
    pose.handR = [1.32 + push * 0.18, 0.95, 0.66]; pose.handL = [0.85 + push * 0.12, 0.75, 0.66];
    pose.lean = [0.3, 0]; pose.hips[1] -= 0.14; }
  if (sc === 11) { const th = Math.max(0, Math.sin(t * 4.4)); // phenkne ki harkat
    pose.handR = [1.15 + th * 0.25, 1.95 - th * 0.35, 0.6]; pose.lean = [0.12, 0]; }
  if (sc === 12) { const pull = Math.max(0, Math.sin(t * 3.4)); // rassi kheenchna
    pose.handR = [1.3 - pull * 0.28, 1.05 + pull * 0.1, 0.66];
    pose.handL = [0.8 - pull * 0.2, 0.85 + pull * 0.08, 0.66];
    pose.lean = [-0.14 - pull * 0.1, 0]; pose.hips[1] -= 0.1; }
  if (sc === 16 && pose.head) pose.head.turn += Math.sin(t * 2.2) * 0.22; // nazar ghumana
  if (sc === 18) { pose.hips[1] += Math.abs(Math.sin(t * 7.2)) * 0.06;
    pose.handR[0] += Math.sin(F * 2.0) * 0.16; pose.handL[0] += Math.cos(F * 2.0) * 0.16; }
  if (sc === 23) { pose.handR[0] = 1.0 + Math.sin(F * 2.2) * 0.2;
    pose.handR[1] = 1.97 + Math.cos(F * 2.2) * 0.08;
    pose.handL = [-0.72, 0.6 + Math.sin(t * 3.4) * 0.07, 0.64];
    pose.hips[1] += Math.abs(Math.sin(t * 3.6)) * 0.045; }
  return pose;
}
function childPose(sc: number, F: number): Pose3 {
  const t = F / FPS;
  const safe = sc >= 12;
  const pose: Pose3 = JSON.parse(JSON.stringify({
    hips: [0, 0, 0], turn: 0, ...standFeet,
    handR: [0.95, 0.75, 0.5], handL: [-0.95, 0.75, 0.5],
    head: { turn: -0.2, tilt: 0.06 }, face: safe ? { ...smile, mouthOpen: 0.4 } : glassy,
  }));
  // paani mein halka bob; tangen still (kick nahi) — nishani saaf
  pose.hips[1] += Math.sin(t * 1.9) * 0.035;
  pose.handR[1] += Math.sin(t * 1.9 + 0.6) * 0.045;
  pose.handL[1] += Math.sin(t * 1.9) * 0.045;
  if (sc === 10) { pose.handR = [-1.05, 0.95, 0.55]; pose.face = glassy; } // pole ki taraf haath
  if (sc === 11 || sc === 12) { pose.handR = [0.85, 0.55, 0.6]; pose.handL = [-0.85, 0.55, 0.6]; } // ring pakda
  if (sc === 23) { pose.handR[1] += Math.max(0, Math.sin(t * 2.6)) * 0.22; }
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
  // horizontal rang-bandiyan topic rang par (pool neela, peeli rescue strip)
  flat(28,0.42,"#facc15",0,7.95,-3.52);
  flat(28,1.5,"#38bdf8",0,4.9,-3.53,0,0.45);
  flat(28,0.9,"#0369a1",0,2.15,-3.53,0,0.42);
  // converging zameen lakeerein subject/vanishing point ki taraf
  for (const sx of [-2.6,-1.3,0,1.3,2.6]) {
    const len=7.5, ang=Math.atan2(3.2, sx===0?0.001:-sx)*0+Math.atan2(-sx,7.5);
    const m=new THREE.Mesh(new THREE.BoxGeometry(0.07,0.02,len),
      new THREE.MeshBasicMaterial({color:"#e0f2fe",transparent:true,opacity:0.45,depthWrite:false}));
    m.position.set(sx*0.62,0.015,0.4); m.rotation.y=ang; m.userData.noInk=true; g.add(m);
  }
  // kata hua foreground prop: pool kinara/coping neeche-left kinare se kata, deck par baitha
  const fg=new THREE.Group(); fg.name="bgFg";
  const coping=new THREE.Mesh(new THREE.BoxGeometry(3.0,0.2,1.0),M("#f8fafc",0.55));
  coping.position.set(-2.85,0.3,2.25); fg.add(coping);
  const tileFace=new THREE.Mesh(new THREE.BoxGeometry(2.85,0.55,0.9),M("#0284c7",0.6));
  tileFace.position.set(-2.9,-0.05,2.25); fg.add(tileFace);
  for (const tx of [-3.6,-2.95,-2.3,-1.7]) {
    const grout=new THREE.Mesh(new THREE.BoxGeometry(0.05,0.5,0.05),M("#e0f2fe",0.6));
    grout.position.set(tx,-0.05,2.72); fg.add(grout);
  }
  const laneLine=new THREE.Mesh(new THREE.BoxGeometry(3.0,0.07,0.06),EM("#facc15",0.55));
  laneLine.position.set(-2.85,0.42,2.72); fg.add(laneLine);
  // dusra kata prop right kinare: pool seedhi ka kata handle deck se juda
  for (const px of [1.98,2.42]) {
    const post=new THREE.Mesh(new THREE.CylinderGeometry(0.055,0.055,1.15,12),M("#cbd5e1",0.4));
    post.position.set(px,0.32,2.2); fg.add(post);
    const foot=new THREE.Mesh(new THREE.CylinderGeometry(0.14,0.16,0.08,14),M("#64748b",0.6));
    foot.position.set(px,-0.22,2.2); fg.add(foot);
  }
  const rung=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.05,0.5,12),M("#cbd5e1",0.4));
  rung.rotation.z=Math.PI/2; rung.position.set(2.2,0.72,2.2); fg.add(rung);
  const sh=new THREE.Mesh(new THREE.CircleGeometry(1.0,28),
    new THREE.MeshBasicMaterial({color:"#082f49",transparent:true,opacity:0.42,depthWrite:false}));
  sh.rotation.x=-Math.PI/2; sh.scale.set(1.15,0.2,1); sh.position.set(-2.7,0.02,2.32); sh.userData.noInk=true; fg.add(sh);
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
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 15), MT(floorTex, 0.95));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -0.02, 1.6); floor.receiveShadow = true; floor.userData.noInk = true; root.add(floor);
  root.add(bgStyleLayer());
  // pool ka paani: right hissa, bachchay ki tangen dhakta hai, lifeguard deck par alag
  const water = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.55, 3.4),
    new THREE.MeshStandardMaterial({ color: "#0284c7", transparent: true, opacity: 0.82, roughness: 0.25 }));
  water.position.set(1.35, 0.72, 0.1); water.userData.noInk = true; water.renderOrder = 3; root.add(water);
  const waterTop = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.4),
    new THREE.MeshBasicMaterial({ color: "#7dd3fc", transparent: true, opacity: 0.55, depthWrite: false }));
  waterTop.rotation.x = -Math.PI / 2; waterTop.position.set(1.35, 1.52, 0.1);
  waterTop.userData.noInk = true; waterTop.renderOrder = 4; root.add(waterTop);
  // pool kinara safed patti (deck aur paani ki hadd saaf)
  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.6, 3.4), M("#f8fafc", 0.6));
  edge.position.set(-0.98, 0.78, 0.1); edge.userData.noInk = true; root.add(edge);
  // lehar dairay bachchay ke gird
  const ripples: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.55 + i * 0.3, 0.035, 8, 40),
      new THREE.MeshBasicMaterial({ color: "#e0f2fe", transparent: true, opacity: 0.75 - i * 0.18, depthWrite: false }));
    r.rotation.x = Math.PI / 2; r.position.set(1.35, 1.56, 0.35); r.userData.noInk = true; r.renderOrder = 4;
    root.add(r); ripples.push(r);
  }

  const slate = buildSlate(); slate.position.set(1.5, 3.8, -1.0); root.add(slate);
  const clock = buildClock(); clock.position.set(1.55, 3.85, -1.1); root.add(clock);
  const phone = buildPhone(); phone.position.set(1.6, 3.75, -0.8); phone.rotation.z = 0.12; root.add(phone);
  const ring = buildRing(); root.add(ring);
  const pole = buildPole(); root.add(pole);
  const whistle = buildWhistle(); whistle.position.set(1.55, 3.8, -0.9); root.add(whistle);
  const chair = buildChair(); chair.position.set(-2.05, 0.02, -1.7); root.add(chair);
  const tube = buildTube(); tube.position.set(1.45, 3.7, -1.0); root.add(tube);
  // reach rassi (pull scene): ring se kinare tak lakir
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.5, 8), M("#fef3c7", 0.6));
  rope.rotation.z = Math.PI / 2 - 0.18; rope.position.set(0.15, 1.95, 0.45); rope.userData.noInk = true; root.add(rope);

  const chipAt = (lines2: string[], w: number, x = 0.1, y = 5.42, accent?: string) => {
    const c = chip(lines2, w, accent); c.position.set(x, y, 0.25); root.add(c); return c;
  };
  const chips: Record<string, THREE.Mesh> = {
    silent: chipAt(["REAL DROWNING", "IS SILENT"], 3.0, 0.1, 5.42, "#fca5a5"),
    noScream: chipAt(["NO SCREAMING"], 2.45, -1.62, 5.32, "#fca5a5"),
    noSplash: chipAt(["NO SPLASHING"], 2.45, 0.05, 5.98, "#fca5a5"),
    noWave: chipAt(["NO WAVING"], 2.15, 1.68, 5.32, "#fca5a5"),
    mouth: chipAt(["MOUTH AT", "WATER LEVEL"], 2.9, 0.1, 5.42, "#fde047"),
    upright: chipAt(["BODY UPRIGHT", "LEGS STILL"], 2.9, 0.1, 5.42, "#fde047"),
    glassy: chipAt(["GLASSY EYES", "NO ANSWER"], 2.9, 0.1, 5.42, "#fde047"),
    seconds: chipAt(["SECONDS", "DECIDE IT"], 2.7, 0.1, 5.42, "#fca5a5"),
    counter: chipAt(["20–60 SECONDS", "TO SLIP UNDER"], 3.1, 0.1, 5.42, "#fca5a5"),
    call: chipAt(["YOU — CALL", "911 NOW"], 2.8, 0.1, 5.42, "#fde047"),
    reachThrow: chipAt(["REACH OR THROW", "DON'T GO"], 3.1, 0.1, 5.42, "#a3e635"),
    pole: chipAt(["REACH WITH", "SOMETHING LONG"], 3.0, 0.1, 5.42, "#a3e635"),
    throwIt: chipAt(["THROW WHAT", "FLOATS"], 2.8, 0.1, 5.42, "#a3e635"),
    holdOn: chipAt(["KEEP TALKING", "PULL SLOWLY"], 2.9, 0.1, 5.42, "#a3e635"),
    second: chipAt(["SECOND", "VICTIM"], 2.6, 0.1, 5.42, "#fca5a5"),
    panicking: chipAt(["PANIC PULLS", "YOU UNDER"], 2.9, 0.1, 5.42, "#fca5a5"),
    trained: chipAt(["TRAINED ONLY", "+ FLOTATION"], 3.0, 0.1, 5.42, "#a3e635"),
    watch: chipAt(["ONE ADULT", "WATCHES"], 2.8, 0.1, 5.42, "#a3e635"),
    armReach: chipAt(["ARM'S REACH", "ALWAYS"], 2.8, 0.1, 5.42, "#a3e635"),
    checkWater: chipAt(["MISSING CHILD?", "CHECK WATER FIRST"], 3.2, 0.1, 5.42, "#fde047"),
    quietDanger: chipAt(["QUIET =", "DANGER"], 2.35, -1.62, 5.35, "#fca5a5"),
    recapReach: chipAt(["REACH"], 1.5, 0.1, 5.98, "#a3e635"),
    recapThrow: chipAt(["THROW"], 1.5, 1.72, 5.35, "#a3e635"),
    lessons: chipAt(["LESSONS HELP", "WATCHING SAVES"], 3.0, 0.1, 5.42, "#a3e635"),
    strong: chipAt(["STRONG SWIMMERS", "NEED WATCHING"], 3.1, 0.1, 5.42, "#fde047"),
    earliest: chipAt(["WATCHING IS", "THE FIRST RESCUE"], 3.1, 0.1, 5.42, "#a3e635"),
    notice: chipAt(["NOTICE THE", "SILENCE?"], 2.8, 0.1, 5.42, "#fde047"),
  };
  // VFX: bulbulay bachchay ke gird paani mein neeche se satah tak uthte, lehar dairay pehle se hain
  const bubbles: THREE.Mesh[] = [];
  for (let i = 0; i < 9; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10),
      new THREE.MeshBasicMaterial({ color: "#e0f2fe", transparent: true, opacity: 0.65, depthWrite: false }));
    b.userData.noInk = true; b.renderOrder = 5; root.add(b); bubbles.push(b);
  }
  const xIcon = icon("x", 1.2); root.add(xIcon);
  const tickIcon = icon("tick", 1.2); root.add(tickIcon);
  const chars = new THREE.Group(); chars.scale.setScalar(D); root.add(chars);

  const apply = (sc: number, F: number) => {
    const t = F / FPS, q = sceneQ(F), e = ease(q);
    ripples.forEach((r, i) => { const s = 1 + Math.sin(t * 2.4 + i * 1.1) * 0.12; r.scale.set(s, s, 1); });
    bubbles.forEach((b, i) => {
      b.visible = sc !== 19;
      if (!b.visible) return;
      const u = (t * 0.32 + i / bubbles.length) % 1;
      b.position.set(1.35 + (i % 3 - 1) * 0.34 + Math.sin(t * 3.0 + i * 1.7) * 0.05,
        0.45 + u * 1.02, 1.92 + (i % 2) * 0.1);
      const bs = 0.65 + u * 0.75; b.scale.setScalar(bs);
      (b.material as THREE.MeshBasicMaterial).opacity = 0.7 * Math.sin(Math.min(1, u * 1.15) * Math.PI);
    });
    waterTop.position.y = 1.52 + Math.sin(t * 2.0) * 0.015;
    slate.visible = sc === 1;
    if (slate.visible) slate.rotation.z = Math.sin(t * 4.0) * 0.05;
    clock.visible = sc === 6 || sc === 7;
    if (clock.visible) clock.rotation.z = Math.sin(t * 6.0) * 0.06;
    phone.visible = sc === 8 || sc === 16;
    if (phone.visible) { phone.position.y = 3.75 + Math.sin(t * 4.4) * 0.06; phone.rotation.z = 0.12 + Math.sin(t * 6.0) * 0.05; }
    whistle.visible = sc === 8 || sc === 18;
    if (whistle.visible) whistle.rotation.z = Math.sin(t * 5.0) * 0.1;
    chair.visible = [16, 17, 20, 21, 22, 23].includes(sc);
    tube.visible = sc === 15;
    if (tube.visible) tube.rotation.z = Math.sin(t * 3.4) * 0.06;
    // pole: sirf reach scene, lifeguard ke haath se bachchay ke qareeb tak, overlap nahi
    pole.visible = sc === 10 || sc === 19;
    if (pole.visible) {
      const push = sc === 10 ? Math.max(0, Math.sin(t * 3.0)) * 0.22 : 0;
      pole.position.set(0.05 + push, 1.98, 0.42); pole.rotation.z = -0.1;
    }
    // ring: throw mein hawa se bachchay tak, pull/safe mein bachchay ke gird
    ring.visible = [11, 12, 15, 19, 23].includes(sc);
    if (ring.visible) {
      if (sc === 11) { const arc = Math.sin(Math.min(1, q * 1.15) * Math.PI);
        ring.position.set(mix(-0.35, 1.35, e), 2.25 + arc * 0.75 - e * 0.45, 0.42);
        ring.rotation.z = t * 2.2; }
      else if (sc === 19) { ring.position.set(1.55, 3.75 + Math.sin(t * 3.2) * 0.06, -0.9); ring.rotation.z = Math.sin(t * 3.2) * 0.08; }
      else { ring.position.set(1.35, 1.66 + Math.sin(t * 1.9) * 0.04, 0.42); ring.rotation.z = Math.sin(t * 2.0) * 0.05; }
    }
    rope.visible = sc === 12;
    const show = (c: THREE.Mesh, on: boolean) => { c.visible = on;
      if (on) c.scale.setScalar(0.94 + Math.sin(t * 3.6) * 0.035); };
    show(chips.silent, sc === 1);
    show(chips.noScream, sc === 2); show(chips.noSplash, sc === 2); show(chips.noWave, sc === 2);
    show(chips.mouth, sc === 3); show(chips.upright, sc === 4); show(chips.glassy, sc === 5);
    show(chips.seconds, sc === 6); show(chips.counter, sc === 7); show(chips.call, sc === 8);
    show(chips.reachThrow, sc === 9); show(chips.pole, sc === 10); show(chips.throwIt, sc === 11);
    show(chips.holdOn, sc === 12); show(chips.second, sc === 13); show(chips.panicking, sc === 14);
    show(chips.trained, sc === 15); show(chips.watch, sc === 16); show(chips.armReach, sc === 17);
    show(chips.checkWater, sc === 18);
    show(chips.quietDanger, sc === 19); show(chips.recapReach, sc === 19); show(chips.recapThrow, sc === 19);
    show(chips.lessons, sc === 20); show(chips.strong, sc === 21); show(chips.earliest, sc === 22);
    show(chips.notice, sc === 23);
    const xOn = [1, 2, 13, 14, 16].includes(sc), tickOn = [9, 10, 11, 12, 15, 17, 19, 20, 22].includes(sc);
    xIcon.visible = xOn; tickIcon.visible = tickOn;
    const popS = 1 + Math.sin(t * 4.2) * 0.06;
    xIcon.position.set(-1.58, 4.32, -0.6); xIcon.scale.setScalar(popS * 0.82);
    tickIcon.position.set(1.55, 4.32, -0.6); tickIcon.scale.setScalar(popS * 0.82);
  };
  return {
    root, chars, apply,
    load: async () => { /* neela pool hi background hai */ },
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
const PUNCH: [string, number][] = [["quiet", 0], ["silent", 0], ["screaming", 0], ["closer", 0],
  ["upright", 0], ["glassy", 0], ["drowning", 0], ["sixty", 0], ["shout", 0], ["edge", 0],
  ["pole", 0], ["throw", 0], ["slowly", 0], ["second", 0], ["panicking", 0], ["trained", 0],
  ["watches", 0], ["reach", 2], ["missing", 0], ["danger", 0], ["lessons", 0], ["strong", 0],
  ["earliest", 0], ["silence", 0]];
const punchAt = (F: number) => { let v = 0; for (const [w, k] of PUNCH) { const d = F - wf(w, k);
  if (d >= 0 && d < 22) v = Math.max(v, Math.sin(Math.min(1, d / 22) * Math.PI) * 2.2); } return v; };
const camAt = (F: number): Cam => {
  const sc = sceneOf(F), q = sceneQ(F), e = ease(q), c = CAMS[sc];
  const pan = (sc % 2 ? -1 : 1) * 0.16;
  let a: V3 = [c.pos[0] + pan, c.pos[1] + 0.12, c.pos[2] + 0.42];
  let b: V3 = [c.pos[0] - pan * 0.6, c.pos[1] - 0.03, c.pos[2] - 0.3];
  if (sc === 0) { a = [0.3, 3.35, 8.2]; b = [-0.1, 3.25, 7.7]; }
  const sway = Math.sin(F * 0.085) * 0.028;
  const tgt: V3 = [c.target[0] + Math.sin(F * 0.06) * 0.025, c.target[1] + Math.sin(F * 0.05) * 0.018, c.target[2]];
  return {
    pos: [mix(a[0], b[0], e) + sway, mix(a[1], b[1], e) + Math.sin(F * 0.1) * 0.02, mix(a[2], b[2], e)],
    target: tgt,
    fov: c.fov + mix(1.0, -1.0, e) - punchAt(F),
  };
};
// lifeguard left deck par, bachcha right pool mein — faasla saaf, mixup nahi
const heroAt = (sc: number, F: number): { pos: V3; scale: number; rotZ?: number } => {
  const t = F / FPS, bob = Math.abs(Math.sin(t * 3.4)) * 0.035;
  if (sc === 18) return { pos: [-1.35 + Math.abs(Math.sin(t * 3.6)) * 0.25, 1.12 + bob, 0.05], scale: 1.86 };
  return { pos: [-1.42, 1.12 + bob, 0.05], scale: 1.86 };
};
const childAt = (sc: number, F: number): { pos: V3; scale: number; rotZ?: number } => {
  const t = F / FPS;
  const sink = sc === 7 ? Math.sin(Math.min(1, sceneQ(F)) * Math.PI) * 0.14 : 0;
  const pulled = sc === 12 ? ease(sceneQ(F)) * 0.35 : 0;
  return { pos: [1.35 - pulled, 0.9 - sink + Math.sin(t * 1.9) * 0.03, 0.02], scale: 1.28 };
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
    const mk = (S: { pos: V3; scale: number; rotZ?: number }, pose: Pose3, style: Style3) => {
      const wrap = new THREE.Group();
      wrap.position.set(S.pos[0] / D, S.pos[1] / D, S.pos[2] / D);
      wrap.scale.setScalar(S.scale);
      if (S.rotZ) wrap.rotation.z = S.rotZ;
      const localCam = camD.clone().sub(wrap.position).divideScalar(S.scale);
      const env: Env = { cam: [localCam.x, localCam.y, localCam.z], light: [keyD.x, keyD.y, keyD.z],
        shadow: e.character.shadow, shadowStrength: e.character.shadowStrength, shadowLength: e.character.shadowLength };
      const g = buildCharacter(pose, style, env);
      wrap.add(g); W.chars.add(wrap);
      return { wrap, g };
    };
    const a = mk(heroAt(sc, F), heroPose(sc, F), heroStyle);
    const b = sc === 18 ? null : mk(childAt(sc, F), childPose(sc, F), childStyle);
    W.siteLight(W.chars, e); invalidate();
    return () => { W.chars.remove(a.wrap); if (b) W.chars.remove(b.wrap);
      disposeCharacter(a.g); if (b) disposeCharacter(b.g); };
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
        <div style={{ fontSize: 76, whiteSpace: "nowrap" }}>HE'S QUIET.</div>
        <div style={{ fontSize: 100, whiteSpace: "nowrap" }}><span style={{ color: "#fca5a5" }}>IS HE OKAY?</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#0284c7" }}>
    <ThreeCanvas width={WIDTH} height={HEIGHT} gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 60, near: 0.05, far: 400 }}>
      <Inner />
    </ThreeCanvas>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 82% 72% at 50% 46%, rgba(0,0,0,0) 58%, rgba(8,47,73,0.34) 100%)", pointerEvents: "none" }} />
    <Hook />
    <Captions />
  </AbsoluteFill>
);

const Root: React.FC = () => (
  <Composition id="ChristmasFilm" component={Film} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);
registerRoot(Root);
