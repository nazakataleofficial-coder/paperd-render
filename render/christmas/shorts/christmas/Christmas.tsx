// PaperD Films Survival Week 10 · "He Collapsed. Push Hard, Push Fast."
// Medical (AHA/Red Cross): sirf girna shart nahi — jawab na de + saans normal
// na ho tab push; 100-120/min seenay ke darmiyan; AED on karke awaz follow;
// hands-only teen/adult sudden collapse, bachay/doobna par breaths bhi.
// Character FINAL lock: gol face + wahi torso, patli kaali lakir tangen/baazu,
// chhote haath 0.48. Rescuer neeli gym t-shirt chhote kaale baal; gira hua
// narangi shirt leta hua alag; bystander hari shirt sirf madad wale scenes mein.
// Background safed-neela gym + laal AED box (purple nahi), caption Style 8,
// hook pehle 5s, camera continuously TEZ, asal movement har scene.
// Mixup bilkul nahi: victim leta hua neeche, rescuer left ghutno par, haath
// seenay ke center par saaf, bystander right kinare alag khada.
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
const STARTS = ["He collapsed", "Waiting is the mistake", "And hunting for a pulse",
  "First check the two signs", "That is when you push", "Shout for help",
  "You bring the AED", "Then push hard", "One hundred to one hundred",
  "That is the beat", "Push down let the chest", "Do not stop to check",
  "When the AED arrives", "It will tell you when", "Do not fear the machine",
  "Keep pushing until help", "Hands only is for a teen", "For a child",
  "So remember the split", "Your hands become his heartbeat",
  "That is why starting fast", "Would you start"].map(seqF);
export const BOUNDS = [0, ...STARTS.slice(1).map((f) => Math.max(1, f - 5)), FRAMES];
const NSC = 22;
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < NSC; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };
const ease = (q: number) => q * q * (3 - 2 * q);

const rescuerStyle: Style3 = {
  stripeA: "#1d4ed8", stripeB: "#1e3a8a", bandana: "#172554", dots: "#dbeafe",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  hat: null,
  hair: { color: "#14100c", theta: 0.92, amp: 0.035, spikes: 3, tufts: 0, vol: 0.02 },
  clothes: [
    { t: "plain", color: "#1d4ed8" },
    { t: "band", s0: 0.52, s1: 0.64, color: "#f8fafc" },
    { t: "buttons", ang: 0.3, s0: 0.3, s1: 0.9, n: 3, r: 0.035, color: "#dbeafe" },
  ],
};
const victimStyle: Style3 = {
  stripeA: "#ea580c", stripeB: "#9a3412", bandana: "#7c2d12", dots: "#ffedd5",
  skin: "#F5C99B", skinShade: [0.9, 0.68, 0.5], width: 1.32, size: 1.06,
  hat: null,
  hair: { color: "#4a2c14", theta: 0.9, amp: 0.05, spikes: 4, tufts: 0, vol: 0.03 },
  clothes: [
    { t: "plain", color: "#ea580c" },
    { t: "band", s0: 0.52, s1: 0.64, color: "#fdba74" },
    { t: "buttons", ang: 0.3, s0: 0.3, s1: 0.9, n: 3, r: 0.035, color: "#ffedd5" },
  ],
};
const bystanderStyle: Style3 = {
  stripeA: "#15803d", stripeB: "#14532d", bandana: "#052e16", dots: "#dcfce7",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  hat: null,
  hair: { color: "#2b1a0e", theta: 0.95, amp: 0.04, spikes: 3, tufts: 0, vol: 0.02 },
  clothes: [
    { t: "plain", color: "#15803d" },
    { t: "band", s0: 0.52, s1: 0.64, color: "#facc15" },
    { t: "buttons", ang: 0.3, s0: 0.3, s1: 0.9, n: 3, r: 0.035, color: "#dcfce7" },
  ],
};

function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// safed-neela gym: kinaron par khirkiyan + laal AED nishan, darmiyan saaf
const wallTex = tex(1024, 1024, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 1024);
  gr.addColorStop(0, "#eef6ff"); gr.addColorStop(0.6, "#d7e9fb"); gr.addColorStop(1, "#b9d4f2");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = "rgba(29,78,216,0.20)"; g.fillRect(0, 790, 1024, 234);
  g.fillStyle = "#ffffff"; g.fillRect(0, 778, 1024, 12);
  for (const x of [56, 800]) {
    g.fillStyle = "#ffffff"; g.fillRect(x, 170, 168, 310);
    g.fillStyle = "#bae6fd"; g.fillRect(x + 12, 182, 144, 286);
    g.fillStyle = "#1d4ed8"; g.fillRect(x + 78, 182, 12, 286); g.fillRect(x + 12, 320, 144, 12);
    g.lineWidth = 10; g.strokeStyle = "#1e40af"; g.strokeRect(x, 170, 168, 310);
  }
  // laal AED deewar nishan oopar right kinare
  g.fillStyle = "#dc2626"; g.beginPath(); g.roundRect(856, 60, 118, 92, 14); g.fill();
  g.fillStyle = "#ffffff"; g.font = "900 52px Arial"; g.textAlign = "center";
  g.fillText("AED", 915, 122);
  g.fillStyle = "rgba(255,255,255,0.16)";
  g.beginPath(); g.moveTo(420, 0); g.lineTo(540, 0); g.lineTo(700, 1024); g.lineTo(480, 1024); g.fill();
});
const floorTex = tex(1024, 512, (g) => {
  g.fillStyle = "#64748b"; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? "rgba(51,65,85,0.45)" : "rgba(148,163,184,0.35)";
    g.fillRect(0, i * 86, 1024, 80); }
  g.fillStyle = "rgba(224,242,254,0.55)";
  g.beginPath(); g.ellipse(512, 268, 470, 108, 0, 0, 7); g.fill();
  g.strokeStyle = "rgba(255,255,255,0.8)"; g.lineWidth = 8;
  g.beginPath(); g.ellipse(512, 268, 470, 108, 0, 0, 7); g.stroke();
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(2, 1);
const chipTex = (lines: string[], accent = "#fde047") => tex(640, 320, (g) => {
  g.clearRect(0, 0, 640, 320);
  g.beginPath(); g.roundRect(14, 14, 612, 292, 46);
  g.fillStyle = "rgba(12,32,72,0.94)"; g.fill();
  g.lineWidth = 12; g.strokeStyle = "#38bdf8"; g.stroke();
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
function buildBottle() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.17, 0.62, M("#bae6fd", 0.35), 0, 0, 0, [0, 0, 0], 18);
  B.cyl(0.15, 0.44, M("#0284c7", 0.3), 0, -0.07, 0, [0, 0, 0], 18);
  B.cyl(0.07, 0.16, M("#1d4ed8", 0.6), 0, 0.39, 0, [0, 0, 0], 12);
  g.add(B.done()); return g;
}
function buildClock() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.52, 0.1, M("#ffffff", 0.6), 0, 0, 0, [Math.PI / 2, 0, 0], 36);
  B.cyl(0.56, 0.06, M("#dc2626", 0.7), 0, 0, -0.03, [Math.PI / 2, 0, 0], 36);
  B.box(0.07, 0.42, 0.04, M("#111827", 0.6), 0.1, 0.14, 0.08, 0.02);
  B.box(0.05, 0.34, 0.04, M("#dc2626", 0.6), -0.14, -0.05, 0.08, 0.02);
  g.add(B.done()); return g;
}
function buildPhone() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(0.52, 0.95, 0.08, M("#111827", 0.6), 0, 0, 0, 0.06);
  B.box(0.42, 0.78, 0.03, EM("#dc2626", 0.55), 0, 0.02, 0.05, 0.03);
  B.ball(0.09, M("#ffffff", 0.5), 0, 0.18, 0.09, [1, 1, 0.5]);
  g.add(B.done()); return g;
}
function buildAed() { // laal AED box, safed dil + bijli nishan
  const g = new THREE.Group(); const B = new Builder();
  B.box(0.95, 0.78, 0.3, M("#dc2626", 0.55), 0, 0, 0, 0.1);
  B.box(0.7, 0.14, 0.08, M("#991b1b", 0.6), 0, 0.46, 0, 0.04);
  B.ball(0.24, M("#ffffff", 0.5), -0.08, 0.05, 0.17, [1, 1.05, 0.35]);
  B.ball(0.15, M("#ffffff", 0.5), 0.13, 0.16, 0.17, [1, 1, 0.35]);
  B.ball(0.15, M("#ffffff", 0.5), -0.29, 0.16, 0.17, [1, 1, 0.35]);
  B.box(0.1, 0.34, 0.05, EM("#facc15", 0.9), -0.08, 0.02, 0.24, 0.02);
  B.ball(0.09, EM("#22c55e", 1.2), 0.32, -0.26, 0.17, [1, 1, 0.5]); // on button
  g.add(B.done()); return g;
}
function buildMetronome() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(0.72, 0.95, 0.3, M("#78350f", 0.8), 0, 0, 0, 0.05);
  B.box(0.5, 0.72, 0.04, M("#fef3c7", 0.8), 0, 0.02, 0.16, 0.03);
  g.add(B.done());
  const pend = new THREE.Group(); pend.position.set(0, -0.32, 0.22);
  const rod = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.78, 0.03), M("#111827", 0.6));
  rod.position.y = 0.36; pend.add(rod);
  const bob = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 14), EM("#dc2626", 0.7));
  bob.position.y = 0.66; pend.add(bob);
  g.add(pend); g.userData.pend = pend;
  return g;
}
function buildHeart() {
  const g = new THREE.Group(); const B = new Builder();
  B.ball(0.34, EM("#ef4444", 0.55), 0, -0.05, 0, [1, 1.1, 0.55]);
  B.ball(0.22, EM("#ef4444", 0.55), 0.2, 0.2, 0, [1, 1, 0.55]);
  B.ball(0.22, EM("#ef4444", 0.55), -0.2, 0.2, 0, [1, 1, 0.55]);
  g.add(B.done()); return g;
}
function buildChild() { // chhota bachcha icon prop
  const g = new THREE.Group(); const B = new Builder();
  B.ball(0.3, M("#FFD9B3", 0.9), 0, 0.52, 0, [1, 1, 0.9]);
  B.ball(0.13, M("#1f130c", 0.95), 0, 0.76, 0.04, [1, 0.65, 0.8]);
  B.ball(0.42, M("#38bdf8", 0.95), 0, -0.12, 0, [0.95, 1.1, 0.8]);
  g.add(B.done()); return g;
}
function buildWave() {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const w = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.07, 10, 40, Math.PI),
      M(i % 2 ? "#38bdf8" : "#0284c7", 0.5));
    w.position.set((i - 1) * 0.62, 0, 0); g.add(w);
  }
  return g;
}
function buildLightBar() { // ambulance roshni
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.25, 0.3, 0.34, M("#f8fafc", 0.6), 0, 0, 0, 0.08);
  B.ball(0.2, EM("#dc2626", 1.6), -0.36, 0.1, 0.1, [1.3, 0.8, 0.8]);
  B.ball(0.2, EM("#2563eb", 1.6), 0.36, 0.1, 0.1, [1.3, 0.8, 0.8]);
  g.add(B.done()); return g;
}

const F_ = (p: Partial<Face>): Face => ({ eyes: "O", mouth: "line", brows: { ang: 0.05, height: 0.01 }, ...p });
const panic = F_({ mouth: "o", mouthOpen: 0.85, brows: { ang: -0.32, height: 0.09 } });
const shut = F_({ eyes: "line", mouth: "line", brows: { ang: -0.1, height: 0.03 } });
const smile = F_({ mouth: "smile", mouthOpen: 0.7, brows: { ang: 0.1, height: 0.03 } });
const proud = F_({ mouth: "smile", mouthOpen: 0.55, brows: { ang: 0.16, height: 0.02 } });
const stern = F_({ mouth: "teeth", brows: { ang: 0.34, height: -0.02 } });
const standFeet = { footR: { p: [-0.35, -1.18, 0.08] as V3, heading: 0 }, footL: { p: [0.35, -1.18, 0.08] as V3, heading: 0 } };
const kneelFeet = { footR: { p: [-0.62, -1.18, -0.25] as V3, heading: 0 }, footL: { p: [0.42, -1.18, 0.3] as V3, heading: 0 } };
const pushHands = { handR: [1.22, 0.12, 0.68] as V3, handL: [1.08, 0.3, 0.74] as V3 };
// rescuer poses (22 scenes)
const RPOSES: Partial<Pose3>[] = [
  { handR: [0.95, 1.85, 0.6], handL: [-0.85, 1.3, 0.6], head: { turn: 0.45, tilt: 0.12 }, face: panic },
  { handR: [0.9, 1.9, 0.6], handL: [-0.9, 1.9, 0.6], head: { turn: 0.3, tilt: 0.08 }, face: stern },
  { handR: [1.15, 0.55, 0.66], handL: [-0.7, 1.0, 0.6], head: { turn: 0.45, tilt: 0.22 }, face: stern },
  { handR: [1.05, 0.75, 0.66], handL: [-0.75, 1.25, 0.6], head: { turn: 0.45, tilt: 0.18 }, face: stern },
  { ...pushHands, head: { turn: 0.4, tilt: 0.2 }, face: stern },
  { handR: [1.25, 1.75, 0.62], handL: [-0.85, 1.2, 0.6], head: { turn: -0.4, tilt: 0 }, face: stern },
  { handR: [1.25, 1.7, 0.62], handL: [-0.8, 1.15, 0.6], head: { turn: -0.4, tilt: 0 }, face: stern },
  { ...pushHands, head: { turn: 0.4, tilt: 0.22 }, face: stern },
  { ...pushHands, head: { turn: 0.35, tilt: 0.18 }, face: stern },
  { ...pushHands, head: { turn: 0.35, tilt: 0.18 }, face: proud },
  { ...pushHands, head: { turn: 0.4, tilt: 0.22 }, face: stern },
  { ...pushHands, head: { turn: 0.4, tilt: 0.2 }, face: stern },
  { handR: [1.15, 0.35, 0.7], handL: [-0.55, 0.8, 0.62], head: { turn: 0.5, tilt: 0.2 }, face: stern },
  { handR: [0.95, 2.0, 0.6], handL: [-0.95, 2.0, 0.6], head: { turn: 0.3, tilt: 0.05 }, face: panic },
  { handR: [0.9, 1.55, 0.62], handL: [-0.85, 1.3, 0.6], head: { turn: 0.4, tilt: 0.08 }, face: smile },
  { ...pushHands, head: { turn: 0.4, tilt: 0.22 }, face: stern },
  { handR: [0.95, 1.6, 0.62], handL: [-0.8, 1.2, 0.6], head: { turn: 0.3, tilt: 0.05 }, face: proud },
  { handR: [0.95, 1.6, 0.62], handL: [-0.8, 1.2, 0.6], head: { turn: -0.3, tilt: 0.05 }, face: proud },
  { handR: [1.0, 1.75, 0.62], handL: [-0.85, 1.35, 0.6], head: { turn: 0.3, tilt: 0.03 }, face: stern },
  { ...pushHands, head: { turn: 0.4, tilt: 0.22 }, face: proud },
  { handR: [0.95, 1.8, 0.6], handL: [-0.85, 1.3, 0.6], head: { turn: 0.3, tilt: 0.03 }, face: proud },
  { handR: [1.0, 1.9, 0.58], handL: [-0.72, 0.62, 0.62], head: { turn: 0.3, tilt: 0.03 }, face: smile },
];
const PUSH_SCENES = [4, 7, 8, 9, 10, 11, 15, 19];
const BLINKS = [101, 215, 291, 378, 484, 590, 693, 774, 880, 969, 1066, 1175, 1260, 1346, 1449, 1532, 1623, 1719, 1831, 1921, 2004, 2116, 2228, 2343, 2449, 2524, 2639]; // natural blink every 2.5-3.8s (Ali 26 Dec)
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
function rescuerPose(sc: number, F: number): Pose3 {
  const t = F / FPS, pose = basePose(RPOSES, sc, F, true);
  Object.assign(pose, JSON.parse(JSON.stringify(kneelFeet)));
  if (sc === 0) { pose.hips[1] += Math.abs(Math.sin(t * 6.4)) * 0.05;
    pose.handR[0] += Math.sin(F * 1.9) * 0.16; pose.handR[1] += Math.cos(F * 1.9) * 0.13; }
  if (sc === 1) { pose.handR[0] = 0.9 + Math.sin(F * 2.2) * 0.22; pose.handL[0] = -0.9 + Math.cos(F * 2.2) * 0.22;
    if (pose.head) pose.head.turn += Math.sin(t * 5.2) * 0.14; }
  if (sc === 3) { pose.handR[1] += Math.sin(t * 4.0) * 0.07; } // kandha hilana
  if (PUSH_SCENES.includes(sc)) { // push hard fast: 110/min taal, poora jism
    const pu = Math.max(0, Math.sin(t * 11.5));
    pose.hips[1] -= 0.22 + pu * 0.1; pose.lean = [0.34 + pu * 0.1, 0];
    pose.handR = [1.22, 0.14 - pu * 0.16, 0.68];
    pose.handL = [1.08, 0.32 - pu * 0.16, 0.74];
  }
  if (sc === 5 || sc === 6) { pose.handR = [1.28, 1.76 + Math.sin(F * 2.4) * 0.06, 0.62]; pose.lean = [-0.08, 0]; }
  if (sc === 12) { pose.lean = [0.3, 0]; pose.hips[1] -= 0.18;
    pose.handR[1] += Math.sin(t * 3.6) * 0.05; } // AED on button
  if (sc === 13) { const q = sceneQ(F); // pehle stand clear, phir push
    if (q > 0.55) { const pu = Math.max(0, Math.sin(t * 11.5));
      pose.hips[1] -= 0.22 + pu * 0.1; pose.lean = [0.34 + pu * 0.1, 0];
      pose.handR = [1.22, 0.14 - pu * 0.16, 0.68]; pose.handL = [1.08, 0.32 - pu * 0.16, 0.74]; }
    else { pose.hips[1] += Math.abs(Math.sin(t * 5.0)) * 0.04; } }
  if (sc === 21) { pose.handR[0] = 1.0 + Math.sin(F * 2.2) * 0.2;
    pose.handR[1] = 1.92 + Math.cos(F * 2.2) * 0.08;
    pose.handL = [-0.72, 0.6 + Math.sin(t * 3.4) * 0.07, 0.64];
    pose.hips[1] += Math.abs(Math.sin(t * 3.6)) * 0.045; }
  return pose;
}
function victimPose(sc: number, F: number): Pose3 {
  const t = F / FPS;
  const pose: Pose3 = JSON.parse(JSON.stringify({
    hips: [0, 0, 0], turn: 0, ...standFeet,
    handR: [0.85, 0.35, 0.5], handL: [-0.85, 0.35, 0.5],
    head: { turn: -0.15, tilt: 0.05 }, face: shut,
  }));
  // push par seena dabna: jism halka sa jhatka, aankhein band (jawab nahi)
  if (PUSH_SCENES.includes(sc) || sc === 13) {
    const pu = Math.max(0, Math.sin(t * 11.5));
    pose.hips[1] -= pu * 0.045;
    pose.handR[1] += pu * 0.05; pose.handL[1] += pu * 0.05;
  }
  if (sc === 15 || sc === 21) { // aakhir mein harkat/saans ki umeed: haath halka hila
    pose.handR[1] += Math.max(0, Math.sin(t * 2.2)) * 0.12;
    pose.face = { ...shut, mouth: "o", mouthOpen: 0.35 };
  }
  return pose;
}
function bystanderPose(sc: number, F: number): Pose3 {
  const t = F / FPS;
  const list: Partial<Pose3>[] = Array.from({ length: NSC }, () => ({
    handR: [0.85, 1.35, 0.6], handL: [-0.8, 1.15, 0.6],
    head: { turn: -0.4, tilt: 0.03 }, face: panic,
  }));
  const pose = basePose(list, sc, F, false);
  if (sc === 5) { pose.handR = [0.62, 1.95, 0.66]; pose.hips[1] += Math.abs(Math.sin(t * 5.2)) * 0.04; } // phone kaan par
  if (sc === 6) { pose.handR = [0.7, 0.85, 0.7]; pose.handL = [-0.7, 0.85, 0.7];
    pose.hips[1] += Math.abs(Math.sin(t * 7.0)) * 0.07; } // AED utha kar bhagna
  if (sc === 13) { pose.handR = [0.95, 2.0, 0.6]; pose.handL = [-0.95, 2.0, 0.6]; } // stand clear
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
  // horizontal rang-bandiyan topic rang par (gym safed-neela, laal AED strip)
  flat(28,0.42,"#dc2626",0,7.95,-3.52);
  flat(28,1.5,"#93c5fd",0,4.9,-3.53,0,0.4);
  flat(28,0.9,"#2563eb",0,2.15,-3.53,0,0.32);
  // converging zameen lakeerein subject/vanishing point ki taraf
  for (const sx of [-2.6,-1.3,0,1.3,2.6]) {
    const len=7.5, ang=Math.atan2(3.2, sx===0?0.001:-sx)*0+Math.atan2(-sx,7.5);
    const m=new THREE.Mesh(new THREE.BoxGeometry(0.07,0.02,len),
      new THREE.MeshBasicMaterial({color:"#ffffff",transparent:true,opacity:0.45,depthWrite:false}));
    m.position.set(sx*0.62,0.015,0.4); m.rotation.y=ang; m.userData.noInk=true; g.add(m);
  }
  // kata hua foreground prop: gym farsh/mat kinara neeche-left kinare se kata, zameen par baitha
  const fg=new THREE.Group(); fg.name="bgFg";
  const mat=new THREE.Mesh(new THREE.BoxGeometry(2.9,0.3,0.95),M("#1d4ed8",0.8));
  mat.position.set(-2.85,0.02,2.25); fg.add(mat);
  const matTop=new THREE.Mesh(new THREE.BoxGeometry(2.9,0.09,0.98),M("#60a5fa",0.7));
  matTop.position.set(-2.85,0.21,2.25); fg.add(matTop);
  const matLine=new THREE.Mesh(new THREE.BoxGeometry(2.9,0.07,0.06),EM("#ffffff",0.55));
  matLine.position.set(-2.85,0.08,2.74); fg.add(matLine);
  // dusra kata prop right kinare: lipta hua gym mat khada, zameen se juda
  const roll=new THREE.Mesh(new THREE.CylinderGeometry(0.24,0.24,1.15,18),M("#2563eb",0.8));
  roll.position.set(2.1,0.08,2.15); roll.rotation.z=0.1; fg.add(roll);
  const rollBand=new THREE.Mesh(new THREE.CylinderGeometry(0.26,0.26,0.14,18),M("#dc2626",0.7));
  rollBand.position.set(2.05,0.38,2.15); rollBand.rotation.z=0.1; fg.add(rollBand);
  const sh=new THREE.Mesh(new THREE.CircleGeometry(1.0,28),
    new THREE.MeshBasicMaterial({color:"#1e3a5f",transparent:true,opacity:0.42,depthWrite:false}));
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
  const bottle = buildBottle(); bottle.position.set(-1.7, 3.5, -0.9); bottle.rotation.z = 0.5; root.add(bottle);
  const clock = buildClock(); clock.position.set(1.55, 3.9, -1.2); root.add(clock);
  const phone = buildPhone(); phone.position.set(1.6, 3.75, -0.8); phone.rotation.z = 0.12; root.add(phone);
  const aed = buildAed(); root.add(aed);
  const metro = buildMetronome(); metro.position.set(1.6, 3.55, -1.0); root.add(metro);
  const heart = buildHeart(); heart.position.set(0.1, 3.85, -1.0); root.add(heart);
  const child = buildChild(); child.position.set(-0.75, 3.55, -1.0); root.add(child);
  const wave = buildWave(); wave.position.set(0.95, 3.45, -1.0); root.add(wave);
  const lightBar = buildLightBar(); lightBar.position.set(1.35, 4.35, -1.3); root.add(lightBar);
  // AED pads (sirf AED scenes mein, seenay par alag saaf)
  const pads: THREE.Mesh[] = [];
  for (const [x, y] of [[-0.48, 1.22], [0.08, 0.78]] as [number, number][]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.44),
      new THREE.MeshBasicMaterial({ color: "#ffffff", depthWrite: false }));
    p.position.set(x, y, 0.9); p.userData.noInk = true; p.renderOrder = 4;
    root.add(p); pads.push(p);
  }
  // push teer oopar-neeche (recoil)
  const arrow = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.62, 0.05), EM("#16a34a", 0.9));
  arrow.add(shaft);
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.34, 14), EM("#16a34a", 0.9));
  head.position.y = -0.48; head.rotation.x = Math.PI; arrow.add(head);
  arrow.position.set(-0.05, 2.15, 0.3); root.add(arrow);
  const chipAt = (lines2: string[], w: number, x = 0.1, y = 5.42, accent?: string) => {
    const c = chip(lines2, w, accent); c.position.set(x, y, 0.25); root.add(c); return c;
  };
  const chips: Record<string, THREE.Mesh> = {
    noWait: chipAt(["DON'T", "WAIT"], 2.5, 0.1, 5.42, "#fca5a5"),
    noPulse: chipAt(["PULSE HUNT", "WASTES TIME"], 2.9, 0.1, 5.42, "#fca5a5"),
    twoSigns: chipAt(["NO RESPONSE", "NO BREATHING"], 3.0, 0.1, 5.42, "#fde047"),
    pushNow: chipAt(["THAT'S WHEN", "YOU PUSH"], 2.8, 0.1, 5.42, "#a3e635"),
    shout: chipAt(["SHOUT!", "POINT + CALL 911"], 3.0, 0.1, 5.42, "#fde047"),
    bringAed: chipAt(["YOU — BRING", "THE AED"], 2.8, 0.1, 5.42, "#fde047"),
    hardFast: chipAt(["PUSH HARD", "PUSH FAST"], 2.8, 0.1, 5.42, "#a3e635"),
    rate: chipAt(["100–120", "PER MINUTE"], 2.8, 0.1, 5.42, "#a3e635"),
    beat: chipAt(["FAST SONG", "BEAT"], 2.6, 0.1, 5.42, "#fde047"),
    recoil: chipAt(["PUSH DOWN", "LET IT RISE"], 2.8, 0.1, 5.42, "#a3e635"),
    dontStop: chipAt(["DON'T STOP", "TO CHECK"], 2.8, 0.1, 5.42, "#fca5a5"),
    aedOn: chipAt(["AED ON", "FOLLOW VOICE"], 2.8, 0.1, 5.42, "#a3e635"),
    clear: chipAt(["STAND CLEAR", "THEN PUSH"], 2.8, 0.1, 5.42, "#fde047"),
    noFear: chipAt(["DON'T FEAR", "THE MACHINE"], 2.8, 0.1, 5.42, "#a3e635"),
    keepPush: chipAt(["KEEP PUSHING", "HELP IS COMING"], 3.0, 0.1, 5.42, "#a3e635"),
    handsOnly: chipAt(["TEEN / ADULT", "HANDS ONLY"], 2.8, 0.1, 5.42, "#fde047"),
    breaths: chipAt(["CHILD / DROWNED", "BREATHS TOO"], 3.0, 0.1, 5.42, "#fde047"),
    split: chipAt(["NO RESPONSE", "NO BREATHING → PUSH"], 3.1, 0.1, 5.42, "#a3e635"),
    heartbeat: chipAt(["YOUR HANDS", "HIS HEARTBEAT"], 2.9, 0.1, 5.42, "#a3e635"),
    fastFirst: chipAt(["START FAST", "NOT PERFECT"], 2.8, 0.1, 5.42, "#a3e635"),
    start: chipAt(["START OR", "FREEZE?"], 2.6, 0.1, 5.42, "#a3e635"),
  };
  const xIcon = icon("x", 1.2); root.add(xIcon);
  const tickIcon = icon("tick", 1.2); root.add(tickIcon);
  const chars = new THREE.Group(); chars.scale.setScalar(D); root.add(chars);

  const apply = (sc: number, F: number) => {
    const t = F / FPS;
    bottle.visible = sc === 1;
    if (bottle.visible) bottle.rotation.z = 0.5 + Math.sin(t * 5.0) * 0.08;
    clock.visible = sc === 2 || sc === 20;
    if (clock.visible) clock.rotation.z = Math.sin(t * 6.0) * 0.06;
    phone.visible = sc === 5;
    if (phone.visible) { phone.position.y = 3.75 + Math.sin(t * 4.4) * 0.06; phone.rotation.z = 0.12 + Math.sin(t * 6.0) * 0.05; }
    aed.visible = [6, 12, 13, 14, 15].includes(sc);
    if (sc === 6) { aed.position.set(1.66, 1.62 + Math.abs(Math.sin(t * 7.0)) * 0.08, 0.3); aed.scale.setScalar(0.85); }
    else if (aed.visible) { aed.position.set(1.78, 0.55, 0.35); aed.scale.setScalar(1.0);
      aed.rotation.z = Math.sin(t * 3.0) * 0.03; }
    pads.forEach((p) => { p.visible = [12, 13, 14].includes(sc); });
    metro.visible = sc === 9;
    if (metro.visible) (metro.userData.pend as THREE.Group).rotation.z = Math.sin(t * 11.5) * 0.42;
    heart.visible = sc === 19;
    if (heart.visible) heart.scale.setScalar(1 + Math.max(0, Math.sin(t * 11.5)) * 0.22);
    child.visible = sc === 17; wave.visible = sc === 17;
    if (child.visible) child.position.y = 3.55 + Math.sin(t * 3.2) * 0.05;
    if (wave.visible) wave.position.y = 3.45 + Math.sin(t * 4.0) * 0.06;
    lightBar.visible = sc === 15;
    if (lightBar.visible) lightBar.scale.setScalar(1 + Math.sin(t * 9.0) * 0.06);
    arrow.visible = [7, 8, 10, 11, 15, 19].includes(sc);
    if (arrow.visible) { const pu = Math.max(0, Math.sin(t * 11.5));
      arrow.position.y = 2.3 - pu * 0.34; arrow.scale.setScalar(1 + pu * 0.1); }
    const show = (c: THREE.Mesh, on: boolean) => { c.visible = on;
      if (on) c.scale.setScalar(0.94 + Math.sin(t * 3.6) * 0.035); };
    show(chips.noWait, sc === 1); show(chips.noPulse, sc === 2); show(chips.twoSigns, sc === 3);
    show(chips.pushNow, sc === 4); show(chips.shout, sc === 5); show(chips.bringAed, sc === 6);
    show(chips.hardFast, sc === 7); show(chips.rate, sc === 8); show(chips.beat, sc === 9);
    show(chips.recoil, sc === 10); show(chips.dontStop, sc === 11); show(chips.aedOn, sc === 12);
    show(chips.clear, sc === 13); show(chips.noFear, sc === 14); show(chips.keepPush, sc === 15);
    show(chips.handsOnly, sc === 16); show(chips.breaths, sc === 17); show(chips.split, sc === 18);
    show(chips.heartbeat, sc === 19); show(chips.fastFirst, sc === 20); show(chips.start, sc === 21);
    const xOn = [1, 2, 11].includes(sc), tickOn = [4, 7, 8, 12, 14, 16, 18, 20].includes(sc);
    xIcon.visible = xOn; tickIcon.visible = tickOn;
    const popS = 1 + Math.sin(t * 4.2) * 0.06;
    xIcon.position.set(-1.58, 4.32, -0.6); xIcon.scale.setScalar(popS * 0.82);
    tickIcon.position.set(1.55, 4.32, -0.6); tickIcon.scale.setScalar(popS * 0.82);
  };
  return {
    root, chars, apply,
    load: async () => { /* safed-neela gym hi background hai */ },
    update: (sc: number, cam: THREE.PerspectiveCamera) => {
      const e = L.blend("afternoon", "afternoon", 0);
      e.character.color = "#ffffff"; e.character.ambient = "#dbeafe";
      L.light.fit(cam, 40, 26); scene.userData.camera = cam;
      INK.color.set("#172554");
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
const PUNCH: [string, number][] = [["collapsed", 0], ["wait", 0], ["mistake", 0], ["pulse", 0],
  ["signs", 0], ["push", 0], ["help", 0], ["AED", 0], ["hard", 0], ["hundred", 0],
  ["beat", 0], ["down", 0], ["stop", 0], ["arrives", 0], ["clear", 0], ["fear", 0],
  ["pushing", 0], ["adult", 0], ["child", 0], ["split", 0], ["heartbeat", 0], ["fast", 0], ["freeze", 0]];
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
  if (PUSH_SCENES.includes(sc)) tgt[1] -= 0.3;
  return {
    pos: [mix(a[0], b[0], e) + sway, mix(a[1], b[1], e) + Math.sin(F * 0.1) * 0.02, mix(a[2], b[2], e)],
    target: tgt,
    fov: c.fov + mix(1.0, -1.0, e) - punchAt(F),
  };
};
// rescuer left ghutno par, victim leta hua neeche darmiyan, bystander right kinara
const rescuerAt = (sc: number, F: number): { pos: V3; scale: number; rotZ?: number } => {
  const t = F / FPS, bob = Math.abs(Math.sin(t * 3.4)) * 0.035;
  if (sc === 13 && sceneQ(F) <= 0.55) return { pos: [-1.45, 1.05 + bob, 0.05], scale: 1.86 };
  return { pos: [-1.12, 1.0 + bob, 0.05], scale: 1.86 };
};
const victimAt = (sc: number, F: number): { pos: V3; scale: number; rotZ?: number } => {
  void sc; void F;
  return { pos: [0.42, 0.94, 0.02], scale: 1.72, rotZ: Math.PI / 2 - 0.06 };
};
const bystanderAt = (sc: number, F: number): { pos: V3; scale: number; rotZ?: number } => {
  const t = F / FPS, bob = Math.abs(Math.sin(t * 3.4)) * 0.035;
  if ([5, 6, 13].includes(sc)) return { pos: [1.66, 1.12 + bob, -0.25], scale: 1.6 };
  return { pos: [6.5, 1.2, -0.25], scale: 1.72 }; // frame se bahar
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
    const a = mk(rescuerAt(sc, F), rescuerPose(sc, F), rescuerStyle);
    const b = mk(victimAt(sc, F), victimPose(sc, F), victimStyle);
    const d = mk(bystanderAt(sc, F), bystanderPose(sc, F), bystanderStyle);
    W.siteLight(W.chars, e); invalidate();
    return () => { W.chars.remove(a.wrap); W.chars.remove(b.wrap); W.chars.remove(d.wrap);
      disposeCharacter(a.g); disposeCharacter(b.g); disposeCharacter(d.g); };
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
        <div style={{ fontSize: 80, whiteSpace: "nowrap" }}>WOULD YOU</div>
        <div style={{ fontSize: 96, whiteSpace: "nowrap" }}><span style={{ color: "#fca5a5" }}>WAIT?</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#d7e9fb" }}>
    <ThreeCanvas width={WIDTH} height={HEIGHT} gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 60, near: 0.05, far: 400 }}>
      <Inner />
    </ThreeCanvas>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 82% 72% at 50% 46%, rgba(0,0,0,0) 58%, rgba(12,32,72,0.30) 100%)", pointerEvents: "none" }} />
    <Hook />
    <Captions />
  </AbsoluteFill>
);

const Root: React.FC = () => (
  <Composition id="ChristmasFilm" component={Film} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);
registerRoot(Root);
