// PaperD Films Survival Week 11 · "Grease Fire? Never Pour Water on It."
// USFA/FEMA: paani kabhi nahi; sirf chhoti pan-ke-andar aag par mitt pehen kar
// metal lid/baking sheet SIDE se slide, burner band agar mehfooz pohanch ho,
// lid poora thanda honay tak; aag phailay/shak ho to bahar + 911 bahar se.
// Character FINAL lock: gol face + wahi torso, bandhe baal, safed shirt +
// teal apron, patli kaali lakir tangen/baazu, chhote haath 0.48.
// Background garam narangi kitchen (purple nahi), caption Style 8, hook 5s,
// camera continuously TEZ, asal movement har scene.
// Mixup bilkul nahi: character LEFT, pan/stove RIGHT alag, lid side se slide
// hota hua saaf, paani wala glass alag aur mana wala X usi par.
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
const STARTS = ["Your pan", "That instinct", "Water sinks", "Carrying the pan",
  "Burning oil spills", "For a small fire", "Put on an oven mitt",
  "Slide it from the side", "A flat baking sheet", "Then turn the burner",
  "Never reach", "Now leave the lid", "Hot oil can flare", "Wait until",
  "And never throw flour", "But if flames", "If smoke fills", "Take everyone",
  "Lid on", "Keep a lid", "The lid starves", "Would you grab"].map(seqF);
export const BOUNDS = (() => { const raw = [0, ...STARTS.slice(1).map((f) => Math.max(1, f - 5)), FRAMES]; const out = [0]; for (let i = 1; i < raw.length; i++) out.push(Math.max(raw[i], out[i - 1] + 1)); return out; })();
const NSC = 22;
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < NSC; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };
const ease = (q: number) => q * q * (3 - 2 * q);

const cookStyle: Style3 = {
  stripeA: "#0f766e", stripeB: "#134e4a", bandana: "#042f2e", dots: "#ccfbf1",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  hat: null,
  hair: { color: "#1f130c", theta: 0.98, amp: 0.03, spikes: 2, tufts: 0, vol: 0.02 },
  clothes: [
    { t: "plain", color: "#f8fafc" },
    { t: "band", s0: 0.34, s1: 0.86, color: "#0f766e" },
    { t: "band", s0: 0.86, s1: 0.94, color: "#f59e0b" },
    { t: "buttons", ang: 0.3, s0: 0.42, s1: 0.8, n: 2, r: 0.035, color: "#ccfbf1" },
  ],
};

function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// garam narangi kitchen: tiles, khirki kinare, cabinet lakeerein, darmiyan saaf
const wallTex = tex(1024, 1024, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 1024);
  gr.addColorStop(0, "#fff7ed"); gr.addColorStop(0.55, "#fed7aa"); gr.addColorStop(1, "#fdba74");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  g.strokeStyle = "rgba(194,65,12,0.18)"; g.lineWidth = 4;
  for (let x = 0; x <= 1024; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 1024); g.stroke(); }
  for (let y = 0; y <= 1024; y += 128) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }
  g.fillStyle = "#ffffff"; g.fillRect(52, 150, 180, 300);
  g.fillStyle = "#bae6fd"; g.fillRect(64, 162, 156, 276);
  g.fillStyle = "#c2410c"; g.fillRect(134, 162, 12, 276); g.fillRect(64, 292, 156, 12);
  g.lineWidth = 10; g.strokeStyle = "#9a3412"; g.strokeRect(52, 150, 180, 300);
  g.fillStyle = "rgba(154,52,18,0.85)"; g.fillRect(790, 120, 190, 16); g.fillRect(790, 300, 190, 16);
  for (const [x, c] of [[815, "#dc2626"], [865, "#16a34a"], [915, "#f59e0b"]] as [number, string][]) {
    g.fillStyle = c; g.beginPath(); g.roundRect(x, 52, 38, 68, 8); g.fill();
    g.beginPath(); g.roundRect(x + 4, 232, 30, 68, 8); g.fill();
  }
  g.fillStyle = "rgba(255,255,255,0.18)";
  g.beginPath(); g.moveTo(430, 0); g.lineTo(545, 0); g.lineTo(700, 1024); g.lineTo(485, 1024); g.fill();
});
const floorTex = tex(1024, 512, (g) => {
  g.fillStyle = "#92400e"; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? "rgba(120,53,15,0.5)" : "rgba(217,119,6,0.4)";
    g.fillRect(0, i * 86, 1024, 80); }
  g.fillStyle = "rgba(255,247,237,0.5)";
  g.beginPath(); g.ellipse(512, 268, 470, 108, 0, 0, 7); g.fill();
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(2, 1);
const chipTex = (lines: string[], accent = "#fde047") => tex(640, 320, (g) => {
  g.clearRect(0, 0, 640, 320);
  g.beginPath(); g.roundRect(14, 14, 612, 292, 46);
  g.fillStyle = "rgba(67,20,7,0.94)"; g.fill();
  g.lineWidth = 12; g.strokeStyle = "#fb923c"; g.stroke();
  g.textAlign = "center";
  const n = lines.length;
  lines.forEach((ln, i) => {
    const size = ln.length > 14 ? 48 : ln.length > 11 ? 58 : ln.length > 9 ? 70 : 96;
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
function buildPan() { // bara pan, handle left ki taraf
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.78, 0.16, M("#1f2937", 0.45), 0, 0, 0, [0, 0, 0], 36);
  B.cyl(0.68, 0.05, M("#f59e0b", 0.35), 0, 0.09, 0, [0, 0, 0], 36); // tel
  B.box(0.95, 0.09, 0.16, M("#111827", 0.5), -1.05, 0.02, 0, 0.04);
  g.add(B.done()); return g;
}
function buildFlames(big = 1) {
  const g = new THREE.Group();
  const cols = ["#dc2626", "#f97316", "#facc15"];
  for (let i = 0; i < 7; i++) {
    const h = (0.75 + (i % 3) * 0.28) * big;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24 * big, h, 12), EM(cols[i % 3], 1.5));
    cone.position.set((i - 3) * 0.2 * big, h / 2, (i % 2 ? 0.14 : -0.12));
    cone.userData.ph = i * 1.3;
    g.add(cone);
  }
  return g;
}
function buildLid() { // metal lid, knob oopar
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.82, 0.07, M("#cbd5e1", 0.3), 0, 0, 0, [0, 0, 0], 36);
  B.cyl(0.6, 0.1, M("#94a3b8", 0.35), 0, 0.06, 0, [0, 0, 0], 36);
  B.ball(0.13, M("#111827", 0.5), 0, 0.18, 0, [1, 0.8, 1]);
  g.add(B.done()); return g;
}
function buildGlass() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.2, 0.62, M("#bae6fd", 0.3), 0, 0, 0, [0, 0, 0], 20);
  B.cyl(0.17, 0.44, M("#0284c7", 0.3), 0, -0.07, 0, [0, 0, 0], 20);
  g.add(B.done()); return g;
}
function buildMitt() {
  const g = new THREE.Group(); const B = new Builder();
  B.ball(0.34, M("#dc2626", 0.85), 0, 0.1, 0, [0.85, 1.25, 0.55]);
  B.ball(0.16, M("#dc2626", 0.85), 0.3, -0.05, 0, [0.8, 1.1, 0.5]);
  B.box(0.52, 0.3, 0.3, M("#f8fafc", 0.9), 0, -0.42, 0, 0.06);
  g.add(B.done()); return g;
}
function buildSheet() { // baking sheet
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.35, 0.06, 0.95, M("#94a3b8", 0.35), 0, 0, 0, 0.03);
  B.box(1.2, 0.05, 0.8, M("#cbd5e1", 0.35), 0, 0.05, 0, 0.02);
  g.add(B.done()); return g;
}
function buildGlassLid() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.62, 0.06, M("#a5f3fc", 0.25), 0, 0, 0, [0, 0, 0], 32);
  B.ball(0.11, M("#111827", 0.5), 0, 0.13, 0, [1, 0.8, 1]);
  B.box(0.05, 0.5, 0.03, M("#0e7490", 0.5), 0.18, 0.02, 0.05, 0.01);
  B.box(0.4, 0.05, 0.03, M("#0e7490", 0.5), -0.1, 0.04, 0.05, 0.01);
  g.add(B.done()); return g;
}
function buildKnob() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.42, 0.16, M("#111827", 0.5), 0, 0, 0, [Math.PI / 2, 0, 0], 28);
  B.box(0.09, 0.34, 0.06, EM("#facc15", 0.8), 0, 0.16, 0.1, 0.02);
  B.ball(0.07, EM("#dc2626", 1.2), 0.3, 0.3, 0.06, [1, 1, 0.6]);
  g.add(B.done()); return g;
}
function buildFlour() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(0.72, 0.95, 0.42, M("#fef3c7", 0.9), 0, 0, 0, 0.05);
  B.box(0.72, 0.3, 0.44, M("#d97706", 0.85), 0, 0.18, 0, 0.03);
  B.ball(0.2, M("#ffffff", 0.95), 0, 0.58, 0, [1.4, 0.5, 1]);
  g.add(B.done()); return g;
}
function buildPhone() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(0.52, 0.95, 0.08, M("#111827", 0.6), 0, 0, 0, 0.06);
  B.box(0.42, 0.78, 0.03, EM("#dc2626", 0.55), 0, 0.02, 0.05, 0.03);
  B.ball(0.09, M("#ffffff", 0.5), 0, 0.18, 0.09, [1, 1, 0.5]);
  g.add(B.done()); return g;
}
function buildClock() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.5, 0.1, M("#ffffff", 0.6), 0, 0, 0, [Math.PI / 2, 0, 0], 36);
  B.cyl(0.54, 0.06, M("#0f766e", 0.7), 0, 0, -0.03, [Math.PI / 2, 0, 0], 36);
  B.box(0.07, 0.4, 0.04, M("#111827", 0.6), 0.1, 0.13, 0.08, 0.02);
  B.box(0.05, 0.32, 0.04, M("#dc2626", 0.6), -0.13, -0.05, 0.08, 0.02);
  g.add(B.done()); return g;
}
function buildDoor() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.15, 2.5, 0.12, M("#7c2d12", 0.8), 0, 0, 0, 0.04);
  B.box(0.85, 0.9, 0.05, M("#9a3412", 0.8), 0, 0.55, 0.07, 0.03);
  B.box(0.85, 0.9, 0.05, M("#9a3412", 0.8), 0, -0.6, 0.07, 0.03);
  B.ball(0.09, EM("#facc15", 0.7), 0.42, 0, 0.12, [1, 1, 0.7]);
  g.add(B.done()); return g;
}
function buildDroplets() { // uchhalte tel ke qatray
  const g = new THREE.Group();
  for (let i = 0; i < 12; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), EM("#f97316", 1.1));
    d.userData.a = (i / 12) * Math.PI * 2;
    g.add(d);
  }
  return g;
}

const F_ = (p: Partial<Face>): Face => ({ eyes: "O", mouth: "line", brows: { ang: 0.05, height: 0.01 }, ...p });
const panic = F_({ mouth: "o", mouthOpen: 0.85, brows: { ang: -0.32, height: 0.09 } });
const smile = F_({ mouth: "smile", mouthOpen: 0.7, brows: { ang: 0.1, height: 0.03 } });
const proud = F_({ mouth: "smile", mouthOpen: 0.55, brows: { ang: 0.16, height: 0.02 } });
const stern = F_({ mouth: "teeth", brows: { ang: 0.34, height: -0.02 } });
const standFeet = { footR: { p: [-0.35, -1.18, 0.08] as V3, heading: 0 }, footL: { p: [0.35, -1.18, 0.08] as V3, heading: 0 } };
// cook poses (22 scenes) — haath pan ki taraf ishara, jism left alag
const POSES: Partial<Pose3>[] = [
  { handR: [1.0, 1.55, 0.6], handL: [-0.85, 1.2, 0.6], head: { turn: 0.45, tilt: 0.08 }, face: panic },
  { handR: [0.85, 1.95, 0.6], handL: [-0.9, 1.9, 0.6], head: { turn: 0.4, tilt: -0.05 }, face: panic },
  { handR: [1.15, 1.15, 0.64], handL: [-0.75, 1.0, 0.6], head: { turn: 0.45, tilt: 0.18 }, face: stern },
  { handR: [0.95, 0.95, 0.64], handL: [-0.85, 0.95, 0.6], head: { turn: 0.4, tilt: 0.14 }, face: panic },
  { handR: [1.05, 0.7, 0.64], handL: [-0.8, 1.1, 0.6], head: { turn: 0.45, tilt: 0.22 }, face: panic },
  { handR: [1.0, 1.45, 0.62], handL: [-0.8, 1.25, 0.6], head: { turn: 0.4, tilt: 0.05 }, face: smile },
  { handR: [1.15, 1.25, 0.66], handL: [-0.7, 1.35, 0.6], head: { turn: 0.45, tilt: 0.1 }, face: stern },
  { handR: [1.2, 1.2, 0.66], handL: [-0.72, 1.3, 0.6], head: { turn: 0.45, tilt: 0.08 }, face: stern },
  { handR: [1.05, 1.5, 0.62], handL: [-0.85, 1.25, 0.6], head: { turn: 0.35, tilt: 0.03 }, face: proud },
  { handR: [1.1, 0.95, 0.66], handL: [-0.75, 1.15, 0.6], head: { turn: 0.45, tilt: 0.16 }, face: stern },
  { handR: [1.15, 1.35, 0.64], handL: [-0.85, 1.5, 0.6], head: { turn: 0.4, tilt: 0.05 }, face: stern },
  { handR: [0.9, 1.15, 0.62], handL: [-0.8, 1.15, 0.6], head: { turn: 0.4, tilt: 0.12 }, face: stern },
  { handR: [1.05, 1.4, 0.62], handL: [-0.85, 1.3, 0.6], head: { turn: 0.4, tilt: 0.08 }, face: panic },
  { handR: [0.55, 1.05, 0.62], handL: [-0.55, 1.05, 0.62], head: { turn: 0.3, tilt: 0.05 }, face: smile },
  { handR: [1.0, 1.7, 0.6], handL: [-0.85, 1.4, 0.6], head: { turn: 0.35, tilt: 0.03 }, face: stern },
  { handR: [1.0, 1.85, 0.6], handL: [-0.9, 1.6, 0.6], head: { turn: 0.45, tilt: 0 }, face: panic },
  { handR: [1.1, 1.6, 0.62], handL: [-0.95, 1.35, 0.6], head: { turn: -0.35, tilt: 0.03 }, face: stern },
  { handR: [0.75, 1.9, 0.62], handL: [-0.9, 1.3, 0.6], head: { turn: 0.3, tilt: 0.03 }, face: stern },
  { handR: [1.0, 1.65, 0.62], handL: [-0.85, 1.35, 0.6], head: { turn: 0.35, tilt: 0.03 }, face: proud },
  { handR: [1.05, 1.35, 0.64], handL: [-0.8, 1.2, 0.6], head: { turn: 0.4, tilt: 0.1 }, face: proud },
  { handR: [0.95, 1.75, 0.6], handL: [-0.85, 1.3, 0.6], head: { turn: 0.3, tilt: 0.03 }, face: proud },
  { handR: [1.0, 1.9, 0.58], handL: [-0.72, 0.62, 0.62], head: { turn: 0.3, tilt: 0.03 }, face: smile },
];
const BLINKS = [103, 190, 292, 401, 503, 581, 677, 781, 878, 958, 1070, 1184, 1289, 1383, 1491, 1601, 1712, 1805, 1880, 1972, 2087, 2202, 2285, 2361, 2454]; // natural blink every 2.5-3.8s (Ali 26 Dec)
function cookPose(sc: number, F: number): Pose3 {
  const t = F / FPS;
  const pose: Pose3 = JSON.parse(JSON.stringify({ hips: [0, 0, 0], turn: 0, ...standFeet, face: smile, ...POSES[sc] }));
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
  if (sc === 1 || sc === 15) { pose.lean = [-0.14, 0]; pose.hips[1] += Math.abs(Math.sin(t * 5.4)) * 0.05; }
  if (sc === 3) { pose.handR[1] += Math.sin(F * 3.1) * 0.05; pose.handL[1] += Math.cos(F * 3.1) * 0.05; pose.lean = [0.1, 0]; }
  if (sc === 6 || sc === 7) { const q = ease(sceneQ(F)); // lid slide ke sath haath
    pose.handR = [0.55 + q * 0.75, 1.28, 0.68]; pose.lean = [0.06 + q * 0.08, 0]; }
  if (sc === 9) { pose.handR[0] += Math.sin(t * 4.2) * 0.07; pose.handR[1] += Math.cos(t * 4.2) * 0.07; }
  if (sc === 10) { const q = sceneQ(F); pose.handR[0] = 1.15 - Math.min(1, q * 2) * 0.45;
    if (pose.head) pose.head.turn += Math.sin(t * 5.2) * 0.13; }
  if (sc === 11) { const q = Math.sin(Math.min(1, sceneQ(F)) * Math.PI);
    pose.lean = [q * 0.16, 0]; if (pose.head) pose.head.tilt += q * 0.12; }
  if (sc === 13) { pose.hips[1] += Math.sin(t * 1.8) * 0.02; }
  if (sc === 14) { pose.handR[0] = 1.0 + Math.sin(F * 2.4) * 0.2; }
  if (sc === 16 || sc === 17) { pose.hips[1] += Math.abs(Math.sin(t * 7.0)) * 0.06; }
  if (sc === 18) { pose.handR[1] += Math.abs(Math.sin(t * 4.6)) * 0.09; }
  if (sc === 21) { pose.handR[0] = 1.0 + Math.sin(F * 2.2) * 0.2;
    pose.handR[1] = 1.92 + Math.cos(F * 2.2) * 0.08;
    pose.handL = [-0.72, 0.6 + Math.sin(t * 3.4) * 0.07, 0.64];
    pose.hips[1] += Math.abs(Math.sin(t * 3.6)) * 0.045; }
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
  // horizontal rang-bandiyan topic rang par (kitchen narangi, gehra laal strip)
  flat(28,0.42,"#b91c1c",0,7.95,-3.52);
  flat(28,1.5,"#f59e0b",0,4.9,-3.53,0,0.45);
  flat(28,0.9,"#9a3412",0,2.15,-3.53,0,0.42);
  // converging zameen lakeerein subject/vanishing point ki taraf
  for (const sx of [-2.6,-1.3,0,1.3,2.6]) {
    const len=7.5, ang=Math.atan2(3.2, sx===0?0.001:-sx)*0+Math.atan2(-sx,7.5);
    const m=new THREE.Mesh(new THREE.BoxGeometry(0.07,0.02,len),
      new THREE.MeshBasicMaterial({color:"#fff7ed",transparent:true,opacity:0.4,depthWrite:false}));
    m.position.set(sx*0.62,0.015,0.4); m.rotation.y=ang; m.userData.noInk=true; g.add(m);
  }
  // kata hua foreground prop: kitchen counter kinara neeche-left kinare se kata, cabinet zameen par
  const fg=new THREE.Group(); fg.name="bgFg";
  const cab=new THREE.Mesh(new THREE.BoxGeometry(2.8,0.78,0.9),M("#7c2d12",0.85));
  cab.position.set(-2.9,-0.08,2.25); fg.add(cab);
  const cabTop=new THREE.Mesh(new THREE.BoxGeometry(3.0,0.14,1.02),M("#431407",0.65));
  cabTop.position.set(-2.85,0.37,2.25); fg.add(cabTop);
  const cabDoor=new THREE.Mesh(new THREE.BoxGeometry(1.05,0.52,0.05),M("#9a3412",0.8));
  cabDoor.position.set(-2.05,-0.08,2.72); fg.add(cabDoor);
  const knobF=new THREE.Mesh(new THREE.SphereGeometry(0.07,12,10),M("#fbbf24",0.45));
  knobF.position.set(-1.68,0.02,2.78); fg.add(knobF);
  // dusra kata prop right kinare: kata stool, tangen zameen par
  const stoolTop=new THREE.Mesh(new THREE.CylinderGeometry(0.42,0.42,0.12,20),M("#92400e",0.7));
  stoolTop.position.set(2.15,0.42,2.2); fg.add(stoolTop);
  for (const px of [1.92,2.38]) {
    const leg=new THREE.Mesh(new THREE.BoxGeometry(0.11,0.78,0.11),M("#78350f",0.8));
    leg.position.set(px,0.0,2.2); fg.add(leg);
  }
  const sh=new THREE.Mesh(new THREE.CircleGeometry(1.0,28),
    new THREE.MeshBasicMaterial({color:"#431407",transparent:true,opacity:0.42,depthWrite:false}));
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
  const key = new THREE.PointLight("#fff7ed", 18, 20, 1.6); key.position.set(-1.8, 4.6, 3.4); root.add(key);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 15), MT(floorTex, 0.95));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -0.02, 1.6); floor.receiveShadow = true; floor.userData.noInk = true; root.add(floor);
  root.add(bgStyleLayer());
  // counter + stove right taraf, character se alag
  const counter = new THREE.Group(); const CB = new Builder();
  CB.box(3.4, 1.35, 1.5, M("#9a3412", 0.85), 0, 0.68, 0, 0.05);
  CB.box(3.6, 0.14, 1.7, M("#431407", 0.7), 0, 1.42, 0, 0.04);
  CB.cyl(0.62, 0.06, M("#111827", 0.5), 0.35, 1.52, 0, [0, 0, 0], 32); // burner
  CB.cyl(0.45, 0.05, M("#374151", 0.5), -1.15, 1.52, 0, [0, 0, 0], 28);
  counter.add(CB.done()); counter.position.set(1.15, 0, -0.55); root.add(counter);
  const pan = buildPan(); root.add(pan);
  const flames = buildFlames(1); root.add(flames);
  const bigFlames = buildFlames(1.9); root.add(bigFlames);
  const lid = buildLid(); root.add(lid);
  const glass = buildGlass(); root.add(glass);
  const mitt = buildMitt(); root.add(mitt);
  const sheet = buildSheet(); root.add(sheet);
  const glassLid = buildGlassLid(); root.add(glassLid);
  const knob = buildKnob(); knob.position.set(2.05, 2.2, -0.4); knob.scale.setScalar(1.15); root.add(knob);
  const flour = buildFlour(); flour.position.set(1.35, 3.45, -0.9); root.add(flour);
  const phone = buildPhone(); phone.position.set(1.55, 3.7, -0.8); root.add(phone);
  const clock = buildClock(); clock.position.set(1.5, 3.85, -1.1); root.add(clock);
  const door = buildDoor(); door.position.set(1.75, 2.45, -1.6); root.add(door);
  const drops = buildDroplets(); root.add(drops);
  const smoke = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10),
      new THREE.MeshStandardMaterial({ color: "#6b7280", transparent: true, opacity: 0.55, roughness: 1 }));
    s.userData.i = i; smoke.add(s);
  }
  root.add(smoke);
  const chipAt = (lines2: string[], w: number, accent?: string) => {
    const c = chip(lines2, w, accent); c.position.set(0.05, 5.42, 0.25); root.add(c); return c;
  };
  const chips: Record<string, THREE.Mesh> = {
    fireball: chipAt(["WATER =", "FIREBALL"], 2.6, "#fca5a5"),
    steam: chipAt(["STEAM THROWS", "BURNING OIL"], 2.9, "#fca5a5"),
    carry: chipAt(["DON'T CARRY", "THE PAN"], 2.8, "#fca5a5"),
    spill: chipAt(["OIL SPILLS", "EVERYWHERE"], 2.8, "#fca5a5"),
    small: chipAt(["SMALL FIRE?", "DO THIS"], 2.7, "#a3e635"),
    mittLid: chipAt(["MITT ON", "SLIDE THE LID"], 2.9, "#a3e635"),
    side: chipAt(["FROM THE SIDE", "NOT THROUGH FLAMES"], 3.1, "#a3e635"),
    sheetGlass: chipAt(["BAKING SHEET ✓", "GLASS CAN SHATTER"], 3.1, "#fde047"),
    burner: chipAt(["BURNER OFF", "IF SAFE"], 2.7, "#a3e635"),
    reach: chipAt(["NEVER REACH", "THROUGH FIRE"], 2.9, "#fca5a5"),
    leave: chipAt(["LEAVE THE LID", "DON'T PEEK"], 2.9, "#a3e635"),
    flare: chipAt(["FRESH AIR =", "FLARE AGAIN"], 2.9, "#fca5a5"),
    cool: chipAt(["WAIT UNTIL", "COMPLETELY COOL"], 3.0, "#a3e635"),
    flour: chipAt(["NEVER", "FLOUR"], 2.4, "#fca5a5"),
    spread: chipAt(["FLAMES SPREAD?", "RULE CHANGES"], 3.0, "#fca5a5"),
    getOut: chipAt(["SMOKE OR DOUBT?", "GET OUT"], 3.0, "#fca5a5"),
    call: chipAt(["OUTSIDE", "CALL 911"], 2.6, "#fde047"),
    recap: chipAt(["LID ON · HEAT OFF", "NEVER WATER"], 3.1, "#a3e635"),
    beside: chipAt(["KEEP A LID", "BESIDE THE PAN"], 3.0, "#a3e635"),
    habit: chipAt(["ONE HABIT", "BUYS SECONDS"], 2.9, "#a3e635"),
    grab: chipAt(["WATER OR", "THE LID?"], 2.6, "#a3e635"),
  };
  const xIcon = icon("x", 1.15); root.add(xIcon);
  const tickIcon = icon("tick", 1.15); root.add(tickIcon);
  const chars = new THREE.Group(); chars.scale.setScalar(D); root.add(chars);
  const PAN: V3 = [1.5, 1.68, -0.55];

  const apply = (sc: number, F: number) => {
    const t = F / FPS, q = ease(sceneQ(F));
    // pan: scene 3 mein uthaya hua (mana), 4 mein jhuka hua, baqi stove par
    if (sc === 3) pan.position.set(0.55, 2.15 + Math.sin(F * 3.1) * 0.03, -0.3);
    else if (sc === 4) { pan.position.set(0.75, 2.0, -0.3); }
    else pan.position.set(PAN[0], PAN[1], PAN[2]);
    pan.rotation.z = sc === 4 ? -0.32 : sc === 3 ? Math.sin(F * 3.1) * 0.05 : 0;
    // sholay: lid lagne ke baad band, flare scene mein dobara, phailne par bare
    const flameOn = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 16].includes(sc);
    flames.visible = flameOn && sc !== 1 && sc !== 15;
    flames.position.set(pan.position.x, pan.position.y + 0.14, pan.position.z); flames.scale.setScalar(1.4);
    flames.children.forEach((c, i) => {
      const s = 0.85 + Math.sin(t * 13 + i * 1.7) * 0.22;
      c.scale.set(1, s * (sc === 12 ? 0.4 + q : 1), 1);
      c.rotation.z = Math.sin(t * 9 + i) * 0.09;
    });
    bigFlames.visible = sc === 1 || sc === 15 || sc === 16;
    bigFlames.position.set(sc === 1 ? PAN[0] : 1.45, PAN[1] + 0.14, PAN[2]);
    bigFlames.children.forEach((c, i) => {
      c.scale.set(1, (0.8 + Math.sin(t * 12 + i * 1.4) * 0.25) * (sc === 1 ? 0.5 + q * 0.9 : 1), 1);
      c.rotation.z = Math.sin(t * 8 + i) * 0.1;
    });
    // lid: 6-7 mein SIDE se slide (left se right pan par), baad mein pan par
    lid.visible = [6, 7, 11, 12, 13, 18, 19, 20, 21].includes(sc);
    if (sc === 6) lid.position.set(-0.15 + q * 0.9, 2.05, -0.35);
    else if (sc === 7) lid.position.set(0.75 + q * 0.75, 1.98 - q * 0.14, -0.45);
    else if (sc === 12) lid.position.set(PAN[0] - 0.35 * Math.sin(q * Math.PI), PAN[1] + 0.2 + Math.sin(q * Math.PI) * 0.22, PAN[2]);
    else if (sc === 19 || sc === 20) lid.position.set(0.35, 1.62, -0.35); // pan ke paas rakha
    else lid.position.set(PAN[0], PAN[1] + 0.18, PAN[2]);
    lid.rotation.z = sc === 12 ? Math.sin(q * Math.PI) * 0.35 : 0;
    glass.visible = [0, 1, 2, 21].includes(sc);
    if (sc === 0) { glass.position.set(-0.05, 2.5, -0.2); glass.rotation.z = 0.15; }
    if (sc === 1) { glass.position.set(0.45, 2.85, -0.3); glass.rotation.z = -1.9 * q; }
    if (sc === 2) { glass.position.set(0.2, 3.1, -0.5); glass.rotation.z = -1.2; }
    if (sc === 21) { glass.position.set(1.85, 2.15, -0.35); glass.rotation.z = 0; }
    mitt.visible = sc === 6 || sc === 7;
    if (mitt.visible) mitt.position.set(lid.position.x - 0.82, lid.position.y + 0.1, -0.15);
    sheet.visible = sc === 8;
    if (sheet.visible) { sheet.position.set(0.45, 2.95, -0.7); sheet.scale.setScalar(1.35); sheet.rotation.x = -0.5; sheet.rotation.z = Math.sin(t * 3) * 0.04; }
    glassLid.visible = sc === 8;
    if (glassLid.visible) { glassLid.position.set(1.85, 2.95, -0.7); glassLid.scale.setScalar(1.3); glassLid.rotation.z = Math.sin(t * 6) * 0.05; }
    knob.visible = sc === 9 || sc === 10 || sc === 18;
    if (sc === 9) knob.rotation.z = -q * 1.9;
    flour.visible = sc === 14;
    if (flour.visible) flour.rotation.z = Math.sin(t * 5) * 0.05;
    phone.visible = sc === 17;
    if (phone.visible) { phone.position.y = 3.7 + Math.sin(t * 4.4) * 0.06; phone.rotation.z = 0.12 + Math.sin(t * 6) * 0.05; }
    clock.visible = sc === 13 || sc === 20;
    if (clock.visible) clock.rotation.z = Math.sin(t * 6) * 0.06;
    door.visible = sc === 16 || sc === 17;
    drops.visible = sc === 2 || sc === 4;
    if (drops.visible) drops.children.forEach((d) => {
      const a = d.userData.a as number, r = 0.55 + ((t * 0.9 + a) % 1) * 0.85;
      d.position.set(pan.position.x + Math.cos(a) * r, pan.position.y + 0.55 + Math.sin(a * 2 + t * 6) * 0.3, pan.position.z + 0.25);
    });
    smoke.visible = sc === 16 || sc === 17;
    if (smoke.visible) smoke.children.forEach((s) => {
      const i = s.userData.i as number;
      s.position.set(1.1 + (i % 3) * 0.55, 3.5 + Math.floor(i / 3) * 0.55 + Math.sin(t * 2 + i) * 0.08, -1.1);
      s.scale.setScalar(1 + Math.sin(t * 2.4 + i) * 0.15);
    });
    const show = (c: THREE.Mesh, on: boolean) => { c.visible = on;
      if (on) c.scale.setScalar(0.94 + Math.sin(t * 3.6) * 0.035); };
    show(chips.fireball, sc === 1); show(chips.steam, sc === 2); show(chips.carry, sc === 3);
    show(chips.spill, sc === 4); show(chips.small, sc === 5); show(chips.mittLid, sc === 6);
    show(chips.side, sc === 7); show(chips.sheetGlass, sc === 8); show(chips.burner, sc === 9);
    show(chips.reach, sc === 10); show(chips.leave, sc === 11); show(chips.flare, sc === 12);
    show(chips.cool, sc === 13); show(chips.flour, sc === 14); show(chips.spread, sc === 15);
    show(chips.getOut, sc === 16); show(chips.call, sc === 17); show(chips.recap, sc === 18);
    show(chips.beside, sc === 19); show(chips.habit, sc === 20); show(chips.grab, sc === 21);
    const xOn = [1, 3, 10, 14].includes(sc), tickOn = [5, 6, 7, 9, 11, 13, 18, 19].includes(sc);
    xIcon.visible = xOn; tickIcon.visible = tickOn;
    const popS = 1 + Math.sin(t * 4.2) * 0.06;
    xIcon.position.set(-1.62, 4.35, -0.6); xIcon.scale.setScalar(popS * 0.85);
    tickIcon.position.set(1.72, 4.35, -0.6); tickIcon.scale.setScalar(popS * 0.85);
  };
  return {
    root, chars, apply,
    load: async () => { /* narangi kitchen hi background hai */ },
    update: (sc: number, cam: THREE.PerspectiveCamera) => {
      const e = L.blend("afternoon", "afternoon", 0);
      e.character.color = "#ffffff"; e.character.ambient = "#ffedd5";
      L.light.fit(cam, 40, 26); scene.userData.camera = cam;
      INK.color.set("#431407");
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
  target: [0.05, 2.62, -0.9] as V3, fov: 58,
}));
const PUNCH: [string, number][] = [["fire", 0], ["water", 0], ["fireball", 0], ["steam", 0],
  ["dangerous", 0], ["spills", 0], ["small", 0], ["mitt", 0], ["slide", 1], ["side", 0],
  ["sheet", 0], ["shatter", 0], ["burner", 0], ["never", 0], ["leave", 0], ["flare", 0],
  ["cool", 0], ["flour", 0], ["spread", 0], ["smoke", 0], ["outside", 0], ["never", 1],
  ["beside", 0], ["seconds", 0], ["lid", 3]];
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
const cookAt = (sc: number, F: number): { pos: V3; scale: number } => {
  const t = F / FPS, bob = Math.abs(Math.sin(t * 3.4)) * 0.035;
  if (sc === 16 || sc === 17) return { pos: [-1.35, 1.12 + bob, 0.05], scale: 1.86 };
  return { pos: [-1.18, 1.12 + bob, 0.05], scale: 1.86 };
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
    const S = cookAt(sc, F);
    const wrap = new THREE.Group();
    wrap.position.set(S.pos[0] / D, S.pos[1] / D, S.pos[2] / D);
    wrap.scale.setScalar(S.scale);
    const localCam = camD.clone().sub(wrap.position).divideScalar(S.scale);
    const env: Env = { cam: [localCam.x, localCam.y, localCam.z], light: [keyD.x, keyD.y, keyD.z],
      shadow: e.character.shadow, shadowStrength: e.character.shadowStrength, shadowLength: e.character.shadowLength };
    const g = buildCharacter(cookPose(sc, F), cookStyle, env);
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
        <div style={{ fontSize: 80, whiteSpace: "nowrap" }}>WATER ON</div>
        <div style={{ fontSize: 96, whiteSpace: "nowrap" }}><span style={{ color: "#fca5a5" }}>GREASE FIRE?</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#fed7aa" }}>
    <ThreeCanvas width={WIDTH} height={HEIGHT} gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 60, near: 0.05, far: 400 }}>
      <Inner />
    </ThreeCanvas>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 82% 72% at 50% 46%, rgba(0,0,0,0) 58%, rgba(67,20,7,0.30) 100%)", pointerEvents: "none" }} />
    <Hook />
    <Captions />
  </AbsoluteFill>
);

const Root: React.FC = () => (
  <Composition id="ChristmasFilm" component={Film} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);
registerRoot(Root);
