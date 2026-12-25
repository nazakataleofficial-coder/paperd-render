// PaperD Films · "Stare at This, Then Look at a Wall"
// Fact lock: cone cells adapt; afterimage = opposite hue on white (OpenStax
// Psychology 5.3; PMC3501690). Caveat in script: tired red signal stays weak,
// brain reads leftover blue+green as cyan — no magic-paint claim.
// Painted lab, Style-8 captions, hook first 5s, loop ending. Local only.
import React, { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { AbsoluteFill, continueRender, delayRender, registerRoot, Composition, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { buildCharacter, disposeCharacter, type Env, type Style3 } from "../../kit/character/build";
import { type Pose3, type V3, type Face } from "../../kit/character/skeleton";
import { Builder } from "../../kit/builder";
import { inkOutline, INK } from "../../kit/ink";
import { applySiteLight } from "../../kit/character/paint";
import { mountLights, skyUrls } from "./lights";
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
const STARTS = ["What color", "Keep your", "Five more", "Now look", "See that", "That ghost",
  "Inside each", "Staring at red", "Then white", "So your", "Try it"].map(seqF);
export const BOUNDS = [0, ...STARTS.slice(1).map((f) => Math.max(1, f - 5)), FRAMES];
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < 11; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };

// Afterimage lock (Ali 24 Dec 2026 pass variants picture): gol face + wahi torso,
// sirf baal/dressing topic wali — bandhe kaale baal, safed lab coat, teal tie.
const heroStyle: Style3 = {
  stripeA: "#0f766e", stripeB: "#14b8a6", bandana: "#1e3a5f", dots: "#fff7ed",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  mark: { t: "freckles" },
  hat: null,
  hair: { color: "#232733", theta: 0.74, amp: 0.0, spikes: 1, tufts: 0, vol: 0.015 },
  ponytail: { color: "#232733", band: "#0f766e", az: -1.95, length: 0.42 },
  clothes: [
    { t: "plain", color: "#fbfcfe" },
    { t: "panel", s0: 0.04, s1: 1.16, a: 0.17, color: "#0f766e" },
    { t: "buttons", ang: 0.34, s0: 0.3, s1: 0.95, n: 3, r: 0.045, color: "#1f2937" },
    { t: "band", s0: 0.02, s1: 0.1, color: "#dbe7f3" },
  ],
};

function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const wallTex = tex(1024, 1024, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 1024);
  gr.addColorStop(0, "#123a4d"); gr.addColorStop(0.6, "#14532d"); gr.addColorStop(1, "#134e4a");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 90; i++) {
    g.fillStyle = `rgba(153,246,228,${0.1 + (i % 4) * 0.07})`;
    g.beginPath(); g.arc((i * 173) % 1024, (i * 271) % 1024, 2 + (i % 3) * 1.6, 0, 7); g.fill();
  }
  for (let i = 0; i < 36; i++) {
    g.fillStyle = "rgba(45,212,191,0.08)";
    g.beginPath(); g.ellipse((i * 211) % 1024, (i * 307) % 1024, 70 + (i % 5) * 24, 30 + (i % 4) * 10, i, 0, 7); g.fill();
  }
});
const woodTex = tex(1024, 512, (g) => {
  g.fillStyle = "#5b3a1e"; g.fillRect(0, 0, 1024, 512);
  for (let r = 0; r < 6; r++) {
    g.fillStyle = r % 2 ? "#6b4525" : "#4e3018"; g.fillRect(0, r * 86, 1024, 82);
    g.fillStyle = "rgba(24,12,2,0.6)"; g.fillRect(0, r * 86 + 80, 1024, 5);
    g.strokeStyle = "rgba(255,205,150,0.15)"; g.lineWidth = 3;
    for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(0, r * 86 + 14 + k * 15);
      g.bezierCurveTo(300, r * 86 + 8 + k * 15, 700, r * 86 + 22 + k * 15, 1024, r * 86 + 12 + k * 15); g.stroke(); }
  }
});
woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping; woodTex.repeat.set(2, 1);
const chipTex = (lines: string[], accent = "#fde047") => tex(640, 320, (g) => {
  g.clearRect(0, 0, 640, 320);
  g.beginPath(); g.roundRect(14, 14, 612, 292, 46);
  g.fillStyle = "rgba(42,10,74,0.94)"; g.fill();
  g.lineWidth = 12; g.strokeStyle = "#c084fc"; g.stroke();
  g.textAlign = "center";
  const n = lines.length;
  lines.forEach((ln, i) => {
    const size = ln.length > 13 ? 52 : ln.length > 10 ? 64 : ln.length > 8 ? 76 : 104;
    g.font = `900 ${size}px Arial`;
    g.fillStyle = i === 0 ? accent : "#ffffff";
    g.fillText(ln, 320, 160 + (i - (n - 1) / 2) * 104 + size * 0.36);
  });
});
const M = (color: string, rough = 0.85) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 });
const MT = (t: THREE.Texture, rough = 0.9) => new THREE.MeshStandardMaterial({ map: t, roughness: rough, metalness: 0 });
const MB = (color: string, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
const EM = (color: string, i = 1.4) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: i, roughness: 0.45 });
function chip(lines: string[], w: number, accent?: string) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 2),
    new THREE.MeshBasicMaterial({ map: chipTex(lines, accent), transparent: true, depthWrite: false }));
  m.userData.noInk = true; m.renderOrder = 5;
  return m;
}

/* ---------- hero props: red stare circle, white wall, cyan ghost, eye+cones, brain ---------- */
function buildRedCircle() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.98, 0.16, EM("#b91c1c", 0.28), 0, 0, 0, [Math.PI / 2, 0, 0], 48);
  B.cyl(0.8, 0.18, EM("#dc2626", 0.32), 0, 0, 0.01, [Math.PI / 2, 0, 0], 48);
  B.ball(0.13, M("#f87171", 0.6), -0.42, 0.45, 0.1, [1.2, 0.55, 0.35]);
  g.add(B.done());
  const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.2, 24), MB("#111827"));
  dot.rotation.x = Math.PI / 2; dot.position.z = 0.03; dot.userData.noInk = true; g.add(dot);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.045, 10, 64), M("#7f1d1d", 0.6));
  ring.position.z = 0.08; g.add(ring);
  return g;
}
function buildWhiteWall() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(2.15, 2.5, 0.14, M("#f8fafc", 0.92), 0, 0, 0, 0.05);
  B.box(2.3, 0.16, 0.2, M("#0f766e", 0.7), 0, 1.3, 0, 0.03);
  B.box(2.3, 0.16, 0.2, M("#0f766e", 0.7), 0, -1.3, 0, 0.03);
  B.box(0.16, 2.5, 0.2, M("#115e59", 0.7), -1.12, 0, 0, 0.03);
  B.box(0.16, 2.5, 0.2, M("#115e59", 0.7), 1.12, 0, 0, 0.03);
  g.add(B.done());
  const spot = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.06, 18), MB("#334155"));
  spot.rotation.x = Math.PI / 2; spot.position.z = 0.1; spot.userData.noInk = true; g.add(spot);
  return g;
}
function buildGhost() {
  const g = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.06, 48),
    new THREE.MeshBasicMaterial({ color: "#22d3ee", transparent: true, opacity: 0.75, depthWrite: false }));
  disc.rotation.x = Math.PI / 2; disc.userData.noInk = true; disc.renderOrder = 4; g.add(disc);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.07, 10, 56),
    new THREE.MeshBasicMaterial({ color: "#67e8f9", transparent: true, opacity: 0.9, depthWrite: false }));
  halo.position.z = 0.04; halo.userData.noInk = true; halo.renderOrder = 4; g.add(halo);
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.07, 36),
    new THREE.MeshBasicMaterial({ color: "#a5f3fc", transparent: true, opacity: 0.85, depthWrite: false }));
  core.rotation.x = Math.PI / 2; core.position.z = 0.02; core.userData.noInk = true; core.renderOrder = 4; g.add(core);
  g.userData.mats = [disc.material, halo.material, core.material];
  return g;
}
function buildEye() {
  const g = new THREE.Group(); const B = new Builder();
  B.ball(0.72, M("#ffffff", 0.5), 0, 0, 0, [1.15, 0.92, 0.8]);
  B.ball(0.34, EM("#0ea5e9", 0.5), 0, 0, 0.48, [1, 1, 0.55]);
  B.ball(0.17, MB("#111827"), 0, 0, 0.62, [1, 1, 0.5]);
  B.ball(0.07, MB("#ffffff"), -0.12, 0.14, 0.7, [1, 1, 0.5]);
  for (let i = 0; i < 5; i++) {
    const a = -0.7 + i * 0.35;
    B.cyl(0.025, 0.34, M("#1f2937", 0.8), Math.sin(a) * 0.78, Math.cos(a) * 0.62 + 0.12, 0.28, [0, 0, -a], 8);
  }
  g.add(B.done());
  return g;
}
function buildCones() {
  // three cone cells: red / green / blue — red ones droop when tired (scene 7)
  const g = new THREE.Group();
  const cols = ["#ef4444", "#22c55e", "#3b82f6"];
  const cells: THREE.Group[] = [];
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Group(); const B = new Builder();
    B.cyl(0.05, 0.62, EM(cols[i], 0.65), 0, 0.31, 0, [0, 0, 0], 16, 0.3);
    B.ball(0.3, M(cols[i], 0.6), 0, -0.18, 0, [1, 0.85, 0.9]);
    B.ball(0.1, MB("#ffffff"), -0.1, 0.02, 0.24, [0.8, 1, 0.5]);
    B.ball(0.05, MB("#1e1b4b"), -0.1, 0.02, 0.3, [0.8, 1, 0.5]);
    B.ball(0.1, MB("#ffffff"), 0.12, 0.02, 0.24, [0.8, 1, 0.5]);
    B.ball(0.05, MB("#1e1b4b"), 0.12, 0.02, 0.3, [0.8, 1, 0.5]);
    c.add(B.done());
    c.position.set((i - 1) * 0.78, 0, 0);
    g.add(c); cells.push(c);
  }
  g.userData.cells = cells;
  return g;
}
function buildBrain() {
  const g = new THREE.Group(); const B = new Builder();
  const pink = M("#f472b6", 0.75), pinkD = M("#ec4899", 0.8), pinkL = M("#f9a8d4", 0.7);
  for (const sd of [-1, 1]) {
    B.ball(0.56, pink, sd * 0.38, 0.12, 0, [1, 0.92, 0.95]);
    B.ball(0.43, pinkL, sd * 0.5, 0.46, 0.08, [1, 0.9, 0.9]);
    B.ball(0.4, pinkD, sd * 0.56, -0.2, 0.1, [1, 0.9, 0.9]);
    B.ball(0.36, pink, sd * 0.25, 0.6, -0.12, [1, 0.85, 0.9]);
  }
  B.ball(0.3, pinkD, 0, -0.55, -0.1, [1.3, 0.75, 0.9]);
  g.add(B.done());
  const sparks: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    const sp = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), EM("#22d3ee", 2.2));
    sp.position.set(Math.cos(a) * 0.82, Math.sin(a) * 0.58 + 0.12, 0.42);
    sp.userData.noInk = true; g.add(sp); sparks.push(sp);
  }
  g.userData.sparks = sparks;
  return g;
}

const F_ = (p: Partial<Face>): Face => ({ eyes: "O", mouth: "line", brows: { ang: 0.05, height: 0.01 }, ...p });
const blank = F_({ mouth: "o", mouthOpen: 0.55, brows: { ang: -0.22, height: 0.06 } });
const smile = F_({ mouth: "smile", mouthOpen: 0.7, brows: { ang: 0.1, height: 0.03 } });
const proud = F_({ mouth: "smile", mouthOpen: 0.55, brows: { ang: 0.16, height: 0.02 } });
const stare = F_({ mouth: "o", mouthOpen: 0.3, brows: { ang: 0.18, height: 0.05 } });
const standFeet = { footR: { p: [-0.35, -1.18, 0.08] as V3, heading: 0 }, footL: { p: [0.35, -1.18, 0.08] as V3, heading: 0 } };
// Hands always out at the sides / pointing, in front of the torso (z 0.6) so the
// thin black arm line reads shoulder -> hand and never hides behind the lab coat.
const POSES: Partial<Pose3>[] = [
  { handR: [1.05, 1.5, 0.6], handL: [-0.85, 0.85, 0.6], head: { turn: 0.42, tilt: -0.04 }, face: blank },
  { handR: [1.0, 1.35, 0.6], handL: [-0.9, 1.0, 0.6], head: { turn: 0.45, tilt: 0.0 }, face: stare },
  { handR: [1.0, 1.35, 0.6], handL: [-0.9, 1.05, 0.6], head: { turn: 0.45, tilt: 0.02 }, face: stare },
  { handR: [1.05, 1.45, 0.6], handL: [-0.85, 0.9, 0.6], head: { turn: 0.42, tilt: -0.06 }, face: blank },
  { handR: [1.05, 1.6, 0.6], handL: [-0.95, 1.5, 0.6], head: { turn: 0.4, tilt: -0.08 }, face: blank },
  { handR: [1.0, 1.45, 0.6], handL: [-0.9, 1.1, 0.6], head: { turn: 0.42, tilt: -0.04 }, face: proud },
  { handR: [1.0, 1.3, 0.6], handL: [-0.85, 0.85, 0.6], head: { turn: 0.45, tilt: 0.03 }, face: proud },
  { handR: [0.95, 1.15, 0.6], handL: [-0.85, 0.8, 0.6], head: { turn: 0.4, tilt: 0.08 }, face: smile },
  { handR: [1.05, 1.55, 0.6], handL: [-0.9, 0.95, 0.6], head: { turn: 0.42, tilt: -0.1 }, face: proud },
  { handR: [1.05, 1.5, 0.6], handL: [-0.95, 1.4, 0.6], head: { turn: 0.42, tilt: -0.05 }, face: smile },
  { handR: [1.05, 1.75, 0.55], handL: [-0.85, 0.9, 0.6], head: { turn: 0.4, tilt: 0.02 }, face: smile },
];
const BLINKS = [170, 360, 540, 760, 940, 1120, 1300, 1480, 1660];
function animPose(sc: number, F: number): Pose3 {
  const t = F / FPS, q = sceneQ(F);
  const pose: Pose3 = JSON.parse(JSON.stringify({ hips: [0, 0, 0], turn: 0, ...standFeet, face: smile, ...POSES[sc] }));
  const breath = Math.sin(t * 2.6);
  // Ali myar fix (25 Dec): asal harkat nazar aye — bara bob, sar ghumao, dono haath swing
  pose.hips[1] += breath * 0.03 + Math.abs(Math.sin(t * 2.9)) * 0.045;
  pose.hips[0] += Math.sin(t * 1.45) * 0.05;
  if (pose.head) { pose.head.tilt = (pose.head.tilt ?? 0) + Math.sin(t * 1.3) * 0.09;
    pose.head.turn = (pose.head.turn ?? 0) + Math.sin(t * 0.9) * 0.11; }
  pose.handL[1] += breath * 0.05 + Math.sin(t * 2.9 + 1.4) * 0.09;
  pose.handL[0] += Math.cos(t * 2.2) * 0.07;
  pose.handR[1] += Math.sin(t * 2.9) * 0.08;
  pose.handR[0] += Math.sin(t * 1.9 + 0.6) * 0.06;
  pose.face.blink = Math.max(pose.face.blink ?? 0, blinkAt(F, BLINKS));
  // the one real blink the script asks for, on "Blink"
  const bf = wf("Blink");
  if (F >= bf && F < bf + 9) pose.face.blink = Math.sin(((F - bf) / 9) * Math.PI);
  pose.face.eyesY = Math.sin(t * 0.75) * 0.012;
  const tk = talk(F, WORDS);
  if (tk.talking) { pose.face.mouth = "talk"; pose.face.talk = tk.mouth; }
  if (sc === 1 || sc === 2) { // counting on fingers: pointing hand taps each number
    pose.handR[1] += Math.abs(Math.sin(t * 4.4)) * 0.07;
    if (pose.head) pose.head.tilt = (pose.head.tilt ?? 0) + Math.sin(t * 4.4) * 0.02;
  }
  if (sc === 3) { const e = q * q * (3 - 2 * q); pose.handR[0] = mix(1.0, 1.08, e); }
  if (sc === 4) { pose.hips[1] += Math.abs(Math.sin(t * 5.2)) * 0.04;
    pose.handR[1] += Math.sin(F * 1.6) * 0.06; pose.handL[1] += Math.cos(F * 1.6) * 0.06; }
  if (sc === 6) pose.handR[0] += Math.sin(F * 1.2) * 0.08;
  if (sc === 7 && pose.head) pose.head.tilt = (pose.head.tilt ?? 0) + Math.sin(t * 1.8) * 0.04;
  if (sc === 10) pose.handR[0] = 1.05 + Math.sin(F * 1.9) * 0.13; // wave to comments
  return pose;
}

/* ---------- world: painted lab, hero left, stare circle / white wall right, bench fills bottom ---------- */
function mountWorld(scene: THREE.Scene, gl: THREE.WebGLRenderer) {
  gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.18;
  const L = mountLights(scene, gl);
  const root = new THREE.Group(); scene.add(root);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(26, 18), MT(wallTex, 0.95));
  wall.position.set(0, 4.2, -3.4); wall.userData.noInk = true; root.add(wall);
  const warmKey = new THREE.PointLight("#ffe8c0", 18, 20, 1.6); warmKey.position.set(-1.8, 4.6, 3.4); root.add(warmKey);
  const tealGlow = new THREE.PointLight("#2dd4bf", 9, 11, 1.8); tealGlow.position.set(1.4, 3.4, 0.8); root.add(tealGlow);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 15), MT(woodTex, 0.92));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -0.02, 1.6); floor.receiveShadow = true; floor.userData.noInk = true; root.add(floor);
  const RB = new Builder();
  // hanging lab lamps fill upper frame
  for (let i = 0; i < 5; i++) {
    const x = -2.6 + i * 1.3;
    RB.cyl(0.02, 0.7 + (i % 3) * 0.25, M("#1f2937", 0.8), x, 6.1, -2.6);
    RB.ball(0.16, EM(i % 2 ? "#99f6e4" : "#fde047", 1.5), x, 5.65 - (i % 3) * 0.25, -2.6);
  }
  // shelf with flasks, left-back (inside frame)
  RB.box(1.7, 0.1, 0.42, M("#134e4a", 0.85), -1.98, 4.35, -2.7, 0.02);
  RB.box(1.7, 0.1, 0.42, M("#134e4a", 0.85), -1.98, 3.55, -2.7, 0.02);
  const flaskCols = ["#ef4444", "#22c55e", "#3b82f6", "#f59e0b", "#a855f7", "#06b6d4"];
  for (let i = 0; i < 6; i++) {
    RB.ball(0.17, EM(flaskCols[i], 0.6), -2.52 + (i % 3) * 0.55, 4.58, -2.7, [1, 1.15, 1]);
    RB.cyl(0.06, 0.22, M("#e2e8f0", 0.5), -2.52 + (i % 3) * 0.55, 4.86, -2.7, [0, 0, 0], 10);
    RB.ball(0.17, EM(flaskCols[(i + 3) % 6], 0.6), -2.52 + (i % 3) * 0.55, 3.78, -2.7, [1, 1.15, 1]);
    RB.cyl(0.06, 0.22, M("#e2e8f0", 0.5), -2.52 + (i % 3) * 0.55, 4.06, -2.7, [0, 0, 0], 10);
  }
  // eye chart right-back
  RB.box(1.15, 1.6, 0.1, M("#f8fafc", 0.85), 2.35, 4.55, -3.15, 0.03);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++)
    RB.ball(0.09 - r * 0.012, M(flaskCols[(r + c) % 6], 0.7), 2.02 + c * 0.33, 5.05 - r * 0.34, -3.06, [1, 1, 0.4]);
  root.add(RB.done());

  // foreground lab bench: top + front panel fill the bottom (no empty strip)
  const bench = new THREE.Group(); root.add(bench);
  const TB = new Builder();
  TB.box(4.3, 0.22, 2.1, MT(woodTex, 0.85), 1.9, 0.92, 1.55, 0.04);
  TB.box(4.3, 1.7, 0.24, M("#115e59", 0.9), 1.9, 0.05, 2.45, 0.03);
  TB.box(4.3, 0.16, 0.3, M("#0f766e", 0.85), 1.9, 0.78, 2.45, 0.02);
  bench.add(TB.done());
  const CB = new Builder();
  for (let i = 0; i < 5; i++) {
    CB.box(0.68, 0.52, 0.06, M(i % 2 ? "#0d9488" : "#14b8a6", 0.9), 0.35 + i * 0.8, 0.32, 2.6, 0.02);
    CB.ball(0.05, EM("#fde047", 0.9), 0.35 + i * 0.8, 0.32, 2.66);
  }
  bench.add(CB.done());
  // flasks + test tubes on the bench
  const FB = new Builder();
  [[0.35, "#ef4444"], [0.85, "#22c55e"], [1.35, "#3b82f6"]].forEach(([x, col]) => {
    FB.ball(0.2, EM(col as string, 0.65), x as number, 1.22, 1.55, [1, 1.15, 1]);
    FB.cyl(0.07, 0.26, M("#e2e8f0", 0.5), x as number, 1.55, 1.55, [0, 0, 0], 10);
  });
  for (let i = 0; i < 4; i++) {
    FB.cyl(0.07, 0.5, EM(flaskCols[i], 0.7), 2.15 + i * 0.24, 1.3, 1.7, [0, 0, 0], 12);
    FB.ball(0.05, EM(flaskCols[i], 1.2), 2.15 + i * 0.24, 1.62 + (i % 2) * 0.08, 1.7);
  }
  FB.box(1.15, 0.12, 0.3, M("#134e4a", 0.85), 2.5, 1.06, 1.7, 0.02);
  root.add(FB.done());

  const red = buildRedCircle(); red.position.set(1.05, 3.05, -0.35); root.add(red);
  const whiteWall = buildWhiteWall(); whiteWall.position.set(1.05, 3.1, -0.55); root.add(whiteWall);
  const ghost = buildGhost(); ghost.position.set(1.05, 3.1, -0.32); root.add(ghost);
  const eye = buildEye(); eye.position.set(1.0, 3.35, -0.3); root.add(eye);
  const cones = buildCones(); cones.position.set(0.95, 2.5, -0.2); root.add(cones);
  const brain = buildBrain(); brain.position.set(1.05, 3.15, -0.25); brain.scale.setScalar(1.1); root.add(brain);

  // count chips 1..10 appear as the VO counts (scenes 1-2)
  const countWords = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
  const countChips = countWords.map((w, i) => {
    const c = chip([String(i + 1)], 1.7, i < 5 ? "#fca5a5" : "#67e8f9");
    c.position.set(0.25, 5.55, -0.6);
    root.add(c); return c;
  });
  // signal bars (scene 8): red weak, green/blue strong
  const bars = new THREE.Group(); root.add(bars);
  const barPanel = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.15, 0.08), M("#f8fafc", 0.9));
  barPanel.position.set(1.0, 2.42, -0.42); bars.add(barPanel);
  const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.07, 0.1), M("#334155", 0.8));
  barBase.position.set(1.0, 1.95, -0.34); bars.add(barBase);
  const barMeshes: THREE.Mesh[] = [];
  [["#ef4444", 0.22], ["#22c55e", 0.85], ["#3b82f6", 0.78]].forEach(([col, h], i) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.34, h as number, 0.12), EM(col as string, 0.8));
    b.position.set(0.45 + i * 0.55, 1.95 + (h as number) / 2, -0.3); bars.add(b); barMeshes.push(b);
  });
  // white light beam (scene 8)
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.55, 1.7, 20, 1, true),
    new THREE.MeshBasicMaterial({ color: "#fef9c3", transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.set(1.75, 3.5, -0.3); beam.rotation.z = 1.15; beam.userData.noInk = true; beam.renderOrder = 3; root.add(beam);

  const sparkCols = ["#67e8f9", "#fde047", "#a3e635", "#f472b6", "#c084fc"];
  const sparks: THREE.Mesh[] = [];
  for (let i = 0; i < 16; i++) {
    const sp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), EM(sparkCols[i % 5], 1.5));
    sp.userData.seed = i * 2.399; sp.userData.noInk = true; root.add(sp); sparks.push(sp);
  }
  const chipAt = (lines: string[], w: number, accent?: string) => {
    const c = chip(lines, w, accent); c.position.set(0.25, 5.55, -1.0); root.add(c); return c;
  };
  const stareChip = chipAt(["STARE AT", "THE DOT"], 2.3, "#fca5a5");
  const countChip = chipAt(["KEEP YOUR", "EYES STILL"], 2.5, "#fca5a5");
  const wallChip = chipAt(["NOW LOOK AT", "THE WHITE WALL"], 2.9, "#ffffff");
  const ghostChip = chipAt(["A GLOWING", "CIRCLE?"], 2.4, "#67e8f9");
  const afterChip = chipAt(["THAT IS AN", "AFTERIMAGE"], 2.6, "#67e8f9");
  const coneChip = chipAt(["TINY CONE", "CELLS"], 2.3, "#fde047");
  const tiredChip = chipAt(["RED CONES", "ARE TIRED"], 2.5, "#fca5a5");
  const weakChip = chipAt(["RED SIGNAL", "STAYS WEAK"], 2.6, "#fca5a5");
  const cyanChip = chipAt(["BLUE + GREEN", "= CYAN"], 2.6, "#67e8f9");
  const tryChip = chipAt(["TRY IT AGAIN", "TELL ME BELOW"], 2.8, "#a3e635");

  inkOutline(root, { width: 0.015, min: 1.4, max: 3.6, filter: (m) => !m.userData.noInk });
  const chars = new THREE.Group(); chars.scale.setScalar(D); root.add(chars);

  const apply = (sc: number, F: number) => {
    const t = F / FPS, q = sceneQ(F);
    const showRed = sc <= 2 || sc === 10;
    red.visible = showRed;
    if (showRed) {
      const pulse = 1 + Math.sin(t * (sc === 0 ? 3.2 : 2.2)) * 0.025;
      red.scale.setScalar((sc === 10 ? 0.68 : 1.08) * pulse);
      red.position.set(sc === 10 ? 0.42 : 1.05, sc === 10 ? 3.35 : 3.05 + Math.sin(t * 2.1) * 0.04, -0.2);
    }
    const showWall = sc === 3 || sc === 4 || sc === 5 || sc === 10;
    whiteWall.visible = showWall;
    if (showWall) { whiteWall.position.set(sc === 10 ? 1.42 : 1.05, 3.1, -0.55); whiteWall.scale.setScalar(sc === 10 ? 0.78 : 1); }
    // cyan ghost fades in on the wall (sc 4-5), returns small in the loop (sc 10)
    const ghostK = sc === 4 ? Math.min(1, q * 2.4) : sc === 5 ? 1 : sc === 10 ? Math.min(1, q * 2) : 0;
    ghost.visible = ghostK > 0.02;
    if (ghost.visible) {
      ghost.position.set(sc === 10 ? 1.42 : 1.05, 3.1 + Math.sin(t * 2.4) * 0.03, -0.32);
      ghost.scale.setScalar((sc === 10 ? 0.55 : 0.92) * (0.85 + ghostK * 0.15 + Math.sin(t * 3.4) * 0.02));
      (ghost.userData.mats as THREE.MeshBasicMaterial[]).forEach((m, i) => { m.opacity = ghostK * [0.72, 0.9, 0.85][i]; });
    }
    eye.visible = sc === 6 || sc === 8;
    if (eye.visible) { eye.position.y = 3.35 + Math.sin(t * 2.3) * 0.05; eye.rotation.y = Math.sin(t * 1.4) * 0.14; }
    cones.visible = sc === 6 || sc === 7;
    if (cones.visible) {
      (cones.userData.cells as THREE.Group[]).forEach((c, i) => {
        const tired = sc === 7 && i === 0;
        c.rotation.z = tired ? 0.42 + Math.sin(t * 1.6) * 0.05 : Math.sin(t * 2.6 + i * 2.1) * 0.06;
        c.position.y = (tired ? -0.16 : Math.abs(Math.sin(t * 3 + i * 2.1)) * 0.07);
        c.scale.setScalar(tired ? 0.88 : 1);
      });
    }
    brain.visible = sc === 9;
    if (brain.visible) {
      brain.position.y = 3.15 + Math.sin(t * 2.2) * 0.06;
      (brain.userData.sparks as THREE.Mesh[]).forEach((sp, i) => sp.scale.setScalar(0.8 + Math.abs(Math.sin(t * 4 + i)) * 0.7));
    }
    bars.visible = sc === 8;
    beam.visible = false; // pale wedge read as a stray shape in stills
    if (beam.visible) (beam.material as THREE.MeshBasicMaterial).opacity = 0.3 + Math.abs(Math.sin(t * 3)) * 0.2;
    countChips.forEach((c, i) => {
      const next = i < 9 ? wf(countWords[i + 1]) : BOUNDS[3];
      const on = (sc === 1 || sc === 2) && F >= wf(countWords[i]) && F < next;
      c.visible = on;
      if (on) c.scale.setScalar(1 + Math.sin(t * 3.4 + i) * 0.04);
    });
    sparks.forEach((sp, i) => {
      const on = (sc === 4 || sc === 5 || sc === 9) && ghostK > 0.1 || sc === 9;
      sp.visible = on;
      if (!on) return;
      const seed = sp.userData.seed as number, u = (F * 0.012 + i / 16) % 1;
      const ang = seed + u * 2.6, r = 1.05 - u * 0.3;
      const cx = sc === 9 ? 1.05 : 1.05, cy = sc === 9 ? 3.2 : 3.1;
      sp.position.set(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r * 0.95, 0.1);
      sp.scale.setScalar(0.7 + u * 0.9);
    });
    const show = (c: THREE.Mesh, on: boolean) => { c.visible = on;
      if (on) c.scale.setScalar(0.94 + Math.sin(t * 3.2) * 0.03); };
    show(stareChip, sc === 0 && F >= 152);
    show(countChip, sc === 1 && F < wf("one"));
    show(wallChip, sc === 3);
    show(ghostChip, sc === 4);
    show(afterChip, sc === 5);
    show(coneChip, sc === 6);
    show(tiredChip, sc === 7);
    show(weakChip, sc === 8);
    show(cyanChip, sc === 9);
    show(tryChip, sc === 10 && F >= wf("Tell"));
  };
  return {
    root, chars, apply,
    load: async () => { await L.load(skyUrls(staticFile)); },
    update: (sc: number, cam: THREE.PerspectiveCamera) => {
      const e = L.blend("afternoon", "afternoon", 0);
      e.character.color = "#fff6e8"; e.character.ambient = "#e8f4ee";
      L.light.fit(cam, 40, 26); scene.userData.camera = cam;
      INK.color.set("#10231f");
      return e;
    },
    siteLight: (group: THREE.Object3D, e: { character: { color: string; ambient: string } }) =>
      applySiteLight(group, { color: e.character.color, ambient: e.character.ambient, lamps: [] }),
  };
}

type Cam = { pos: V3; target: V3; fov: number };
const CAMS: Cam[] = Array.from({ length: 11 }, (_, i) => ({
  pos: [0.12 + (i % 3) * 0.05, 3.2, 7.15 - (i % 2) * 0.18] as V3,
  target: [0, 2.62, -0.8] as V3, fov: 60,
}));
const PUNCH: [string, number][] = [["color", 0], ["red", 0], ["wall", 0], ["glowing", 0],
  ["afterimage", 0], ["cone", 0], ["tires", 0], ["weak", 0], ["cyan", 0], ["appeared", 0]];
const punchAt = (F: number) => { let v = 0; for (const [w, k] of PUNCH) { const d = F - wf(w, k);
  if (d >= 0 && d < 26) v = Math.max(v, Math.sin(Math.min(1, d / 26) * Math.PI) * 3.0); } return v; };
const camAt = (F: number): Cam => {
  const sc = sceneOf(F), q = sceneQ(F), e = q * q * (3 - 2 * q), c = CAMS[sc];
  const dir = new THREE.Vector3(c.pos[0] - c.target[0], c.pos[1] - c.target[1], c.pos[2] - c.target[2]).normalize();
  const pan = (sc % 2 ? -1 : 1) * 0.26;
  let a: V3 = [c.pos[0] + dir.x * 0.85 + pan, c.pos[1] + dir.y * 0.85 + 0.2, c.pos[2] + dir.z * 0.85];
  let b: V3 = [c.pos[0] - dir.x * 0.45 - pan * 0.5, c.pos[1] - dir.y * 0.45 - 0.06, c.pos[2] - dir.z * 0.45];
  if (sc === 0) a = [...CAMS[0].pos] as V3;
  if (sc === 10) { a = b; b = [...CAMS[0].pos] as V3; }
  const swayX = Math.sin(F * 0.085) * 0.06 + Math.sin(F * 0.021) * 0.04;
  const swayY = Math.sin(F * 0.11) * 0.04;
  return {
    pos: [mix(a[0], b[0], e) + swayX, mix(a[1], b[1], e) + swayY, mix(a[2], b[2], e) + Math.sin(F * 0.07) * 0.08],
    target: [c.target[0] + Math.sin(F * 0.075) * 0.045, c.target[1] + Math.sin(F * 0.09) * 0.028, c.target[2]],
    fov: c.fov + mix(2.0, -2.0, e) + Math.sin(F * 0.085) * 0.5 - punchAt(F),
  };
};
const heroAt = (sc: number, F: number): { pos: V3; scale: number } => {
  const t = F / FPS;
  const bob = Math.abs(Math.sin(t * 2.9)) * 0.035;
  return { pos: [-0.86, 1.22 + bob, 0.05], scale: 2.12 };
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
  cam.position.set(...c.pos);
  cam.up.set(Math.sin(F * 0.03) * 0.018, 1, 0); // faint living roll, subject stays framed
  cam.lookAt(new THREE.Vector3(...c.target));
  cam.fov = c.fov; cam.near = 0.05; cam.far = 400; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  W.root.updateMatrixWorld(true);
  const e = W.update(sc, cam);
  W.apply(sc, F);
  const camD = W.chars.worldToLocal(cam.position.clone());
  const keyD = new THREE.Vector3(...e.character.key.dir);
  const S = heroAt(sc, F);
  useLayoutEffect(() => {
    const wrap = new THREE.Group();
    wrap.position.set(S.pos[0] / D, S.pos[1] / D, S.pos[2] / D);
    wrap.scale.setScalar(S.scale);
    const localCam = camD.clone().sub(wrap.position).divideScalar(S.scale);
    const env: Env = { cam: [localCam.x, localCam.y, localCam.z], light: [keyD.x, keyD.y, keyD.z],
      shadow: e.character.shadow, shadowStrength: e.character.shadowStrength, shadowLength: e.character.shadowLength };
    const g = buildCharacter(animPose(sc, F), heroStyle, env);
    wrap.add(g);
    W.chars.add(wrap);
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
    <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center", paddingTop: 1492, pointerEvents: "none" }}>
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
        <div style={{ fontSize: 92, whiteSpace: "nowrap" }}>WHAT COLOR</div>
        <div style={{ fontSize: 92, whiteSpace: "nowrap" }}>DO YOU <span style={{ color: "#67e8f9" }}>SEE?</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#123a4d" }}>
    <ThreeCanvas width={WIDTH} height={HEIGHT} gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 60, near: 0.05, far: 400 }}>
      <Inner />
    </ThreeCanvas>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 82% 72% at 50% 46%, rgba(0,0,0,0) 58%, rgba(6,30,28,0.35) 100%)", pointerEvents: "none" }} />
    <Hook />
    <Captions />
  </AbsoluteFill>
);

const Root: React.FC = () => (
  <Composition id="ChristmasFilm" component={Film} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);
registerRoot(Root);
