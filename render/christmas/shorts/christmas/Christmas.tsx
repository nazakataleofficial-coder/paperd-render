// PaperD Films · "Pinch Your Nose and the Strawberry Disappears"
// Fact lock: flavor = taste + retronasal aroma (Yale 2015; NIDCD). Caveat in
// script scenes 3+6: sweet/sour (basic tastes) REMAIN when pinched — only the
// strawberry identity vanishes. No absolute "taste disappears" claim.
// Painted kitchen, Style-8 captions, hook first 5s, loop ending. No render yet.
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
import { mix, clamp, ramp, blinkAt, talk } from "../../kit/character/motion";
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
const STARTS = ["Where did", "Pinch your", "You still", "Now let", "Boom", "Your tongue",
  "Flavor is", "While you", "Scientists call", "So the", "Try it"].map(seqF);
export const BOUNDS = [0, ...STARTS.slice(1).map((f) => Math.max(1, f - 5)), FRAMES];
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < 11; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };

// Strawberry lock (Ali 24 Dec 2026 pass variants picture): gol face + wahi torso,
// sirf baal/dressing topic wali — kisan straw topi, bhoore baal, laal dhari shirt.
const heroStyle: Style3 = {
  stripeA: "#0f766e", stripeB: "#14b8a6", bandana: "#1e3a5f", dots: "#fff7ed",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  mark: { t: "freckles" },
  hat: { t: "straw", color: "#e7c46a", band: "#dc2626", scale: 0.85 },
  hair: { color: "#5b3a1e", theta: 0.8, amp: 0.05, spikes: 8, tufts: 0, vol: 0.02 },
  clothes: [
    { t: "stripes", a: "#dc2626", b: "#fff7ed" },
    { t: "band", s0: 0.02, s1: 0.12, color: "#991b1b" },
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
  gr.addColorStop(0, "#3b1054"); gr.addColorStop(0.6, "#581c6e"); gr.addColorStop(1, "#701a4d");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 110; i++) {
    g.fillStyle = `rgba(255,214,224,${0.16 + (i % 4) * 0.1})`;
    g.beginPath(); g.arc((i * 173) % 1024, (i * 271) % 1024, 2 + (i % 3) * 1.6, 0, 7); g.fill();
  }
  for (let i = 0; i < 42; i++) {
    g.fillStyle = "rgba(244,114,182,0.09)";
    g.beginPath(); g.ellipse((i * 211) % 1024, (i * 307) % 1024, 70 + (i % 5) * 24, 30 + (i % 4) * 10, i, 0, 7); g.fill();
  }
});
const woodTex = tex(1024, 512, (g) => {
  g.fillStyle = "#6b3410"; g.fillRect(0, 0, 1024, 512);
  for (let r = 0; r < 6; r++) {
    g.fillStyle = r % 2 ? "#7c3f16" : "#5f2d0d"; g.fillRect(0, r * 86, 1024, 82);
    g.fillStyle = "rgba(30,12,2,0.6)"; g.fillRect(0, r * 86 + 80, 1024, 5);
    g.strokeStyle = "rgba(255,190,120,0.16)"; g.lineWidth = 3;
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

/* ---------- hero strawberry (red <-> gray by pinch amount) ---------- */
function buildStrawberry(s = 1) {
  const g = new THREE.Group();
  const bodyMat = M("#e11d48", 0.5), tipMat = M("#be123c", 0.55), leafMat = M("#16a34a", 0.7), shineMat = M("#fda4af", 0.7);
  const B = new Builder();
  B.ball(0.62, bodyMat, 0, 0.18, 0, [1, 1.05, 0.92]);          // shoulders
  B.ball(0.5, bodyMat, 0, -0.28, 0, [0.88, 1.0, 0.8]);         // taper
  B.cyl(0.03, 0.55, tipMat, 0, -0.78, 0, [0, 0, 0], 18, 0.34);  // point (r=bottom, r2=top)
  B.ball(0.2, shineMat, -0.36, 0.44, 0.48, [0.7, 0.45, 0.3]); // shine
  // seeds
  const seedMat = M("#fef3c7", 0.6);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) {
    const a = (c / 5) * Math.PI * 2 + r * 0.7, y = 0.42 - r * 0.34, rad = 0.58 - r * 0.09;
    B.ball(0.045, seedMat, Math.sin(a) * rad, y, Math.cos(a) * rad * 0.9, [0.7, 1.25, 0.45]);
  }
  // leafy crown
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    B.ball(0.19, leafMat, Math.sin(a) * 0.3, 0.74, Math.cos(a) * 0.26, [1.3, 0.3, 0.65]);
  }
  B.cyl(0.055, 0.42, M("#15803d", 0.7), 0.05, 1.02, 0, [0, 0, -0.28], 10);
  g.add(B.done());
  // face
  const EB = new Builder();
  for (const sd of [-1, 1]) {
    EB.ball(0.11, MB("#ffffff"), sd * 0.22, 0.22, 0.54, [0.85, 1, 0.55]);
    EB.ball(0.058, MB("#1e1b4b"), sd * 0.22, 0.22, 0.62, [0.8, 1, 0.5]);
    EB.ball(0.11, M("#f9a8d4", 0.8), sd * 0.42, -0.05, 0.46, [0.9, 0.65, 0.4]);
  }
  const eyes = EB.done(false); eyes.traverse((o) => { o.userData.noInk = true; }); g.add(eyes);
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.04, 10, 22, Math.PI), M("#881337", 0.6));
  mouth.position.set(0, -0.02, 0.58); mouth.rotation.z = Math.PI; g.add(mouth);
  g.scale.setScalar(s);
  g.userData.mats = { bodyMat, tipMat, leafMat, shineMat, eyes, mouth };
  return g;
}
function buildBowl() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.5, 0.42, M("#7c3aed", 0.55), 0, 0.21, 0, [0, 0, 0], 30, 0.8);
  B.cyl(0.8, 0.1, M("#c084fc", 0.5), 0, 0.44, 0, [0, 0, 0], 30, 0.84);
  B.cyl(0.42, 0.09, M("#4c1d95", 0.6), 0, 0.045, 0, [0, 0, 0], 24);
  g.add(B.done());
  [[-0.38, 0.52, 0.1], [0.05, 0.62, -0.18], [0.42, 0.52, 0.14], [-0.08, 0.55, 0.34]].forEach(([x, y, z], i) => {
    const st = buildStrawberry(0.42); st.position.set(x, y, z); st.rotation.z = (i - 1.5) * 0.22; g.add(st);
  });
  return g;
}
function buildCandy(col: string) {
  const g = new THREE.Group(); const B = new Builder();
  B.ball(0.3, EM(col, 0.55), 0, 0, 0, [1, 0.92, 0.92]);
  B.ball(0.3, M("#ffffff", 0.5), 0, 0, 0.02, [0.45, 0.95, 0.95]);
  for (const sd of [-1, 1]) B.cyl(0.2, 0.34, M(col, 0.6), sd * 0.44, 0, 0, [0, 0, sd * Math.PI / 2], 12, 0.05);
  g.add(B.done());
  return g;
}
function buildTongue() {
  const g = new THREE.Group(); const B = new Builder();
  B.ball(0.72, M("#f472b6", 0.65), 0, 0, 0, [1.25, 0.62, 0.85]);
  B.ball(0.5, M("#ec4899", 0.7), 0.55, -0.08, 0.05, [1, 0.55, 0.8]);
  B.box(1.15, 0.07, 0.12, M("#be185d", 0.7), -0.05, 0.4, 0.3, 0.03);
  B.ball(0.34, M("#f9a8d4", 0.65), 0.85, -0.12, 0.18, [1, 0.6, 0.8]);
  for (let i = 0; i < 26; i++)
    B.ball(0.05, M(i % 3 ? "#f9a8d4" : "#fde047", 0.7), -0.75 + ((i * 0.37) % 1.6), 0.3 - ((i * 13) % 3) * 0.09, 0.42 - ((i * 7) % 3) * 0.2, [1, 0.7, 1]);
  g.add(B.done());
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
    const sp = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), EM("#fde047", 1.8));
    sp.position.set(Math.cos(a) * 0.78, Math.sin(a) * 0.55 + 0.12, 0.42);
    sp.userData.noInk = true; g.add(sp); sparks.push(sp);
  }
  g.userData.sparks = sparks;
  return g;
}
function buildDoor() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(0.14, 1.7, 0.14, M("#92400e", 0.7), -0.55, 0, 0, 0.03);
  B.box(0.14, 1.7, 0.14, M("#92400e", 0.7), 0.55, 0, 0, 0.03);
  B.box(1.24, 0.16, 0.14, M("#92400e", 0.7), 0, 0.88, 0, 0.03);
  g.add(B.done());
  const panel = new THREE.Group(); panel.position.set(-0.48, 0, 0); g.add(panel);
  const PB = new Builder();
  PB.box(0.96, 1.62, 0.09, M("#b45309", 0.65), 0.48, 0, 0, 0.03);
  PB.box(0.7, 0.55, 0.11, M("#92400e", 0.65), 0.48, 0.42, 0, 0.03);
  PB.box(0.7, 0.55, 0.11, M("#92400e", 0.65), 0.48, -0.42, 0, 0.03);
  PB.ball(0.07, EM("#fde047", 1.0), 0.86, 0, 0.09);
  panel.add(PB.done());
  g.userData.panel = panel;
  return g;
}

const F_ = (p: Partial<Face>): Face => ({ eyes: "O", mouth: "line", brows: { ang: 0.05, height: 0.01 }, ...p });
const blank = F_({ mouth: "o", mouthOpen: 0.55, brows: { ang: -0.22, height: 0.06 } });
const smile = F_({ mouth: "smile", mouthOpen: 0.7, brows: { ang: 0.1, height: 0.03 } });
const proud = F_({ mouth: "smile", mouthOpen: 0.55, brows: { ang: 0.16, height: 0.02 } });
const standFeet = { footR: { p: [-0.35, -1.18, 0.08] as V3, heading: 0 }, footL: { p: [0.35, -1.18, 0.08] as V3, heading: 0 } };
// handR pinches the nose in scenes 0,1,2,8,9; releases in 3; gestures after.
// Ali 24 Dec 2026: hand must sit ON the nose with the thin black arm visible in front —
// the old cheek position + hidden arm left only a flesh-coloured palm hanging ("Yh kya hy").
const PINCH: V3 = [0.14, 1.40, 0.95];
const POSES: Partial<Pose3>[] = [
  { handR: PINCH, handL: [-0.78, 0.8, 0.6], head: { turn: 0.32, tilt: 0.1 }, face: blank },
  { handR: PINCH, handL: [-0.72, 0.95, 0.65], head: { turn: 0.3, tilt: 0.14 }, face: blank },
  { handR: PINCH, handL: [-0.95, 1.0, 0.6], head: { turn: 0.38, tilt: -0.04 }, face: blank },
  { handR: [0.95, 1.25, 0.65], handL: [-0.8, 0.85, 0.6], head: { turn: 0.42, tilt: -0.06 }, face: smile },
  { handR: [1.05, 1.6, 0.6], handL: [-0.95, 1.5, 0.6], head: { turn: 0.4, tilt: -0.08 }, face: smile },
  { handR: [1.0, 1.1, 0.65], handL: [-0.85, 0.8, 0.6], head: { turn: 0.48, tilt: 0.04 }, face: proud },
  { handR: [0.95, 1.45, 0.6], handL: [-0.95, 1.45, 0.6], head: { turn: 0.42, tilt: -0.05 }, face: smile },
  { handR: [0.85, 1.7, 0.55], handL: [-0.75, 0.75, 0.6], head: { turn: 0.35, tilt: -0.12 }, face: proud },
  { handR: PINCH, handL: [-0.8, 0.85, 0.6], head: { turn: 0.34, tilt: 0.08 }, face: blank },
  { handR: PINCH, handL: [-0.78, 0.8, 0.6], head: { turn: 0.32, tilt: 0.1 }, face: proud },
  { handR: [1.05, 1.75, 0.55], handL: [-0.8, 0.85, 0.6], head: { turn: 0.45, tilt: 0.02 }, face: smile },
];
const BLINKS = [150, 320, 500, 680, 860, 1040, 1220, 1400, 1580, 1760];
function animPose(sc: number, F: number): Pose3 {
  const t = F / FPS, q = sceneQ(F);
  const pose: Pose3 = JSON.parse(JSON.stringify({ hips: [0, 0, 0], turn: 0, ...standFeet, face: smile, ...POSES[sc] }));
  const breath = Math.sin(t * 2.6);
  pose.hips[1] += breath * 0.016 + Math.abs(Math.sin(t * 2.9)) * 0.02;
  if (pose.head) { pose.head.tilt = (pose.head.tilt ?? 0) + Math.sin(t * 1.3) * 0.03;
    pose.head.turn = (pose.head.turn ?? 0) + Math.sin(t * 0.9) * 0.04; }
  pose.handL[1] += breath * 0.02 + Math.sin(F * 2.3 + 1.4) * 0.012;
  pose.face.blink = Math.max(pose.face.blink ?? 0, blinkAt(F, BLINKS));
  pose.face.eyesY = Math.sin(t * 0.75) * 0.012;
  const tk = talk(F, WORDS);
  if (tk.talking) { pose.face.mouth = "talk"; pose.face.talk = tk.mouth; }
  const chewing = sc === 0 || sc === 1 || sc === 2 || sc === 3 || sc === 4;
  if (chewing && pose.head) pose.head.tilt = (pose.head.tilt ?? 0) + Math.sin(t * 7.2) * 0.035; // jaw chew bob
  if (sc === 0 || sc === 1 || sc === 2 || sc === 8 || sc === 9) {
    // pinch squeeze pulse: hand presses in and out a touch
    pose.handR[2] = 0.95 - Math.max(0, Math.sin(t * 3.4)) * 0.06;
    pose.handR[1] = PINCH[1] + Math.sin(t * 7.2) * 0.012;
    // rubber arm in front of the torso (same as Hum pass): thin black line shoulder -> elbow out -> nose,
    // never hidden behind the torso leaving a flesh palm hanging.
    pose.rubber = { R: [[0.72, 0.78, 0.9], [0.45, 1.12, 1.02], [...pose.handR] as V3], r: 1.0 };
  }
  if (sc === 3) { // let go: hand travels from nose out to the side
    const e = q * q * (3 - 2 * q);
    pose.handR = [mix(PINCH[0], 0.95, e), mix(PINCH[1], 1.25, e) + Math.sin(e * Math.PI) * 0.18, mix(PINCH[2], 0.65, e)];
  }
  if (sc === 4) { pose.hips[1] += Math.abs(Math.sin(t * 5.2)) * 0.045; // happy bounce, flavor back
    pose.handR[1] += Math.sin(F * 1.6) * 0.07; pose.handL[1] += Math.cos(F * 1.6) * 0.07; }
  if (sc === 5) pose.handR[0] += Math.sin(F * 1.2) * 0.09; // counting the basics
  if (sc === 6) { pose.handR[1] += Math.sin(t * 3.6) * 0.06; pose.handL[1] += Math.cos(t * 3.6) * 0.06; }
  if (sc === 7 && pose.head) pose.head.tilt = (pose.head.tilt ?? 0) + Math.sin(t * 2.2) * 0.045; // sniff up
  if (sc === 10) pose.handR[0] = 1.05 + Math.sin(F * 1.9) * 0.13; // wave to comments
  return pose;
}

/* ---------- world: painted kitchen, hero left, strawberry right, table fills bottom ---------- */
function mountWorld(scene: THREE.Scene, gl: THREE.WebGLRenderer) {
  gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.18;
  const L = mountLights(scene, gl);
  const root = new THREE.Group(); scene.add(root);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(26, 18), MT(wallTex, 0.95));
  wall.position.set(0, 4.2, -3.4); wall.userData.noInk = true; root.add(wall);
  const warmKey = new THREE.PointLight("#ffd9a0", 18, 20, 1.6); warmKey.position.set(-1.8, 4.6, 3.4); root.add(warmKey);
  const berryGlow = new THREE.PointLight("#fb7185", 10, 11, 1.8); berryGlow.position.set(1.2, 3.2, 0.8); root.add(berryGlow);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 15), MT(woodTex, 0.92));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -0.02, 1.6); floor.receiveShadow = true; floor.userData.noInk = true; root.add(floor);
  const RB = new Builder();
  // hanging lamps fill upper frame
  for (let i = 0; i < 5; i++) {
    const x = -2.6 + i * 1.3;
    RB.cyl(0.02, 0.7 + (i % 3) * 0.25, M("#1f2937", 0.8), x, 6.1, -2.6);
    RB.ball(0.16, EM(i % 2 ? "#fde047" : "#f9a8d4", 1.5), x, 5.65 - (i % 3) * 0.25, -2.6);
  }
  // shelf with jars, left-back (inside frame)
  RB.box(1.7, 0.1, 0.42, M("#92400e", 0.85), -1.98, 4.35, -2.7, 0.02);
  RB.box(1.7, 0.1, 0.42, M("#92400e", 0.85), -1.98, 3.55, -2.7, 0.02);
  const jarCols = ["#dc2626", "#f59e0b", "#16a34a", "#38bdf8", "#f472b6", "#fde047"];
  for (let i = 0; i < 6; i++) {
    RB.cyl(0.15, 0.42, M(jarCols[i], 0.6), -2.52 + (i % 3) * 0.55, 4.62, -2.7, [0, 0, 0], 14);
    RB.cyl(0.15, 0.42, M(jarCols[(i + 3) % 6], 0.6), -2.52 + (i % 3) * 0.55, 3.82, -2.7, [0, 0, 0], 14);
  }
  // window right-back with checkered curtain
  RB.box(1.55, 2.2, 0.12, M("#fff7ed", 0.8), 2.08, 4.3, -3.15, 0.03);
  RB.box(1.32, 1.95, 0.14, EM("#7dd3fc", 0.55), 2.08, 4.3, -3.12, 0.02);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++)
    RB.box(0.34, 0.42, 0.16, M((r + c) % 2 ? "#dc2626" : "#fff7ed", 0.85), 1.58 + c * 0.36, 5.05 - r * 0.46, -3.08, 0.01);
  RB.ball(0.28, EM("#fde047", 1.3), 2.42, 4.85, -3.05);
  root.add(RB.done());

  // foreground table: top + front panel fill the bottom (no empty strip)
  const table = new THREE.Group(); root.add(table);
  const TB = new Builder();
  TB.box(4.3, 0.22, 2.1, MT(woodTex, 0.85), 1.9, 0.92, 1.55, 0.04);
  TB.box(4.3, 1.7, 0.24, MT(woodTex, 0.9), 1.9, 0.05, 2.45, 0.03);
  TB.box(4.3, 0.16, 0.3, M("#92400e", 0.85), 1.9, 0.78, 2.45, 0.02);
  table.add(TB.done());
  const CB = new Builder();
  for (let i = 0; i < 10; i++) for (let r = 0; r < 2; r++)
    CB.box(0.42, 0.3, 0.06, M((i + r) % 2 ? "#dc2626" : "#fff7ed", 0.9), 0.02 + i * 0.42, 0.68 - r * 0.31, 2.6, 0.01);
  table.add(CB.done());
  const bowl = buildBowl(); bowl.position.set(0.42, 1.03, 1.5); bowl.scale.setScalar(1.05); root.add(bowl);
  const candyA = buildCandy("#e11d48"); candyA.position.set(1.55, 1.28, 1.65); candyA.rotation.z = 0.4; root.add(candyA);
  const candyB = buildCandy("#7c3aed"); candyB.position.set(1.95, 1.24, 1.3); candyB.rotation.z = -0.5; candyB.scale.setScalar(0.78); root.add(candyB);
  const candyC = buildCandy("#f59e0b"); candyC.position.set(0.95, 1.24, 1.85); candyC.rotation.z = 0.9; candyC.scale.setScalar(0.8); root.add(candyC);

  const berry = buildStrawberry(1.28); berry.position.set(1.08, 2.72, -0.25); root.add(berry);
  const tongue = buildTongue(); tongue.position.set(0.85, 2.85, -0.2); tongue.scale.setScalar(1.0); root.add(tongue);
  const brain = buildBrain(); brain.position.set(1.05, 2.95, -0.25); brain.scale.setScalar(1.15); root.add(brain);
  const door = buildDoor(); door.position.set(0.28, 3.35, -0.55); door.scale.setScalar(0.95); root.add(door);

  // flavor sparkles around the berry
  const sparkCols = ["#f472b6", "#fde047", "#a3e635", "#38bdf8", "#c084fc"];
  const sparks: THREE.Mesh[] = [];
  for (let i = 0; i < 16; i++) {
    const sp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), EM(sparkCols[i % 5], 1.5));
    sp.userData.seed = i * 2.399; sp.userData.noInk = true; root.add(sp); sparks.push(sp);
  }
  // retronasal aroma dots: mouth -> up the back -> nose
  const aroma: THREE.Mesh[] = [];
  for (let i = 0; i < 14; i++) {
    const a = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), EM(sparkCols[i % 5], 1.4));
    a.userData.seed = i / 14; a.userData.noInk = true; root.add(a); aroma.push(a);
  }
  const chipAt = (lines: string[], w: number, accent?: string) => {
    const c = chip(lines, w, accent); c.position.set(0.25, 5.55, -1.0); root.add(c); return c;
  };
  const pinchChip = chipAt(["PINCH + BITE", "TRY IT"], 2.4, "#fca5a5");
  const sweetChip = chipAt(["SWEET + SOUR", "STILL THERE"], 2.6, "#a3e635");
  const letgoChip = chipAt(["NOW LET GO", "KEEP CHEWING"], 2.6, "#7dd3fc");
  const backChip = chipAt(["FLAVOR IS", "BACK!"], 2.4, "#f472b6");
  const basicsChip = chipAt(["ONLY THE", "BASICS"], 2.35, "#fde047");
  const mixChip = chipAt(["TASTE + AROMA", "= FLAVOR"], 2.65, "#f472b6");
  const throatChip = chipAt(["UP THE BACK", "OF YOUR THROAT"], 2.8, "#7dd3fc");
  const retroChip = chipAt(["RETRONASAL", "SMELL"], 2.55, "#c084fc");
  const noseChip = chipAt(["YOUR NOSE DOES", "THE FLAVOR WORK"], 2.9, "#fde047");
  const tryChip = chipAt(["TRY IT TONIGHT", "TELL ME BELOW"], 2.8, "#a3e635");
  // five basic-taste labels under the tongue (scene 5)
  const tasteLabels = ["SWEET", "SOUR", "SALTY", "BITTER", "UMAMI"].map((w, i) => {
    const c = chip([w], 0.62, ["#f472b6", "#a3e635", "#7dd3fc", "#c084fc", "#fde047"][i]);
    c.position.set([0.58, 1.18, 1.78, 0.88, 1.58][i], i < 3 ? 2.24 : 1.94, -0.25); root.add(c); return c;
  });

  // explicit pinch: red nose + two fingers squeezing (head card hides a center-face hand)
  const pinchProp = new THREE.Group(); root.add(pinchProp);
  const noseBall = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), EM("#ef4444", 0.7));
  noseBall.position.set(-0.53, 2.8, 0.85); pinchProp.add(noseBall);
  const fingers: THREE.Mesh[] = [];
  for (const sd of [-1, 1]) {
    const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.22, 6, 12), M("#f2c894", 0.7));
    f.position.set(-0.53 + sd * 0.17, 2.72, 0.92); f.rotation.z = sd * 0.5; pinchProp.add(f); fingers.push(f);
  }
  inkOutline(root, { width: 0.015, min: 1.4, max: 3.6, filter: (m) => !m.userData.noInk });
  const chars = new THREE.Group(); chars.scale.setScalar(D); root.add(chars);

  const RED = new THREE.Color("#e11d48"), GRAY = new THREE.Color("#8a8f98");
  const REDT = new THREE.Color("#be123c"), GRAYT = new THREE.Color("#6b7280");
  const GREEN = new THREE.Color("#16a34a"), GRAYG = new THREE.Color("#7d8471"), SHINE = new THREE.Color("#fda4af");
  const apply = (sc: number, F: number) => {
    const t = F / FPS, q = sceneQ(F);
    // pinch amount 0..1 drives berry color, sparkles, aroma flow
    let p = 0;
    if (sc === 0 || sc === 1 || sc === 2) p = 1;
    else if (sc === 3) p = 1 - q;
    else if (sc === 8) p = q;
    else if (sc === 9) p = 1 - Math.min(1, q * 1.6); // release again toward loop
    const mats = berry.userData.mats as { bodyMat: THREE.MeshStandardMaterial; tipMat: THREE.MeshStandardMaterial;
      leafMat: THREE.MeshStandardMaterial; shineMat: THREE.MeshStandardMaterial; eyes: THREE.Group; mouth: THREE.Mesh };
    mats.bodyMat.color.copy(RED).lerp(GRAY, p);
    mats.tipMat.color.copy(REDT).lerp(GRAYT, p);
    mats.leafMat.color.copy(GREEN).lerp(GRAYG, p);
    mats.shineMat.color.copy(SHINE).lerp(GRAY, p);
    mats.eyes.scale.y = 1 - p * 0.45;               // droopy when flavor gone
    mats.mouth.rotation.z = Math.PI + p * Math.PI; // smile flips to frown
    berry.visible = sc !== 5 && sc !== 6;
    berry.position.y = 2.72 + Math.sin(t * 2.1) * 0.07;
    berry.rotation.z = Math.sin(t * 1.6) * 0.06;
    berry.rotation.y = Math.sin(t * 0.9) * 0.16;
    const pop = sc === 4 ? 1 + Math.sin(Math.min(1, q * 2.2) * Math.PI) * 0.14 : 1;
    berry.scale.setScalar(1.28 * pop);
    sparks.forEach((sp, i) => {
      sp.visible = berry.visible && p < 0.85;
      if (!sp.visible) return;
      const seed = sp.userData.seed as number, u = (F * 0.012 + i / 16) % 1;
      const ang = seed + u * 2.6, r = 1.05 - u * 0.35;
      sp.position.set(berry.position.x + Math.cos(ang) * r, berry.position.y + 0.15 + Math.sin(ang) * r * 0.95, 0.15);
      sp.scale.setScalar((0.7 + u * 0.9) * (1 - p));
    });
    // aroma dots along mouth->nose arc; flow only when unpinched (sc 3 late,4,6,7,9)
    const flow = sc === 4 || sc === 6 || sc === 7 || (sc === 3 && q > 0.55) || (sc === 9 && q > 0.4);
    aroma.forEach((a, i) => {
      a.visible = flow || sc === 8;
      if (!a.visible) return;
      const u = sc === 8 ? (a.userData.seed as number) * 0.35 : ((F * 0.016 + (a.userData.seed as number)) % 1);
      // quadratic bezier: mouth (-0.68,2.6) ctrl (-0.15,3.45) nose (-0.92,3.02)
      const x = (1 - u) * (1 - u) * -0.58 + 2 * (1 - u) * u * -0.05 + u * u * -0.82;
      const y = (1 - u) * (1 - u) * 2.6 + 2 * (1 - u) * u * 3.45 + u * u * 3.02;
      a.position.set(x, y, 0.55);
      a.scale.setScalar(sc === 8 ? 0.55 : 0.75 + u * 0.6);
      (a.material as THREE.MeshStandardMaterial).emissiveIntensity = sc === 8 ? 0.25 : 1.4;
    });
    tongue.visible = sc === 5;
    if (tongue.visible) { tongue.rotation.y = Math.sin(t * 1.8) * 0.18; tongue.position.y = 2.85 + Math.sin(t * 2.4) * 0.06; }
    tasteLabels.forEach((c, i) => {
      c.visible = sc === 5 && F >= wf(["sweet", "sour", "salty", "bitter", "umami"][i], i === 0 ? 1 : i === 1 ? 1 : 0);
      if (c.visible) c.scale.setScalar(0.9 + Math.sin(t * 3.4 + i) * 0.05);
    });
    brain.visible = sc === 6;
    if (brain.visible) {
      brain.position.y = 2.95 + Math.sin(t * 2.2) * 0.06;
      (brain.userData.sparks as THREE.Mesh[]).forEach((sp, i) => sp.scale.setScalar(0.8 + Math.abs(Math.sin(t * 4 + i)) * 0.7));
    }
    door.visible = sc === 8;
    if (door.visible) (door.userData.panel as THREE.Group).rotation.y = -q * 1.85; // back door swings shut
    // Ali 24 Dec 2026 rejected the big flesh pinch-fingers prop ("Yh kya hy") — never show it;
    // the character's own small hand on the nose + thin black arm is the pinch.
    pinchProp.visible = false;
    if (pinchProp.visible) {
      const sq = Math.max(0, Math.sin(t * 3.4)) * 0.035;
      fingers[0].position.x = -0.70 + sq; fingers[1].position.x = -0.36 - sq;
      noseBall.scale.set(1 - sq * 1.6, 1 + sq * 0.8, 1);
      pinchProp.position.y = Math.sin(t * 7.2) * 0.015;
    }
    candyA.rotation.z = 0.4 + Math.sin(t * 2.6) * 0.08;
    candyB.rotation.z = -0.5 + Math.cos(t * 2.2) * 0.08;
    bowl.rotation.y = Math.sin(t * 0.8) * 0.05;
    const show = (c: THREE.Mesh, on: boolean) => { c.visible = on;
      if (on) c.scale.setScalar(0.94 + Math.sin(t * 3.2) * 0.03); };
    show(pinchChip, sc === 1); show(sweetChip, sc === 2); show(letgoChip, sc === 3);
    show(backChip, sc === 4); show(basicsChip, sc === 5); show(mixChip, sc === 6);
    show(throatChip, sc === 7); show(retroChip, sc === 8); show(noseChip, sc === 9);
    show(tryChip, sc === 10 && F >= wf("Tell"));
  };
  return {
    root, chars, apply,
    load: async () => { await L.load(skyUrls(staticFile)); },
    update: (sc: number, cam: THREE.PerspectiveCamera) => {
      const e = L.blend("afternoon", "afternoon", 0);
      e.character.color = "#fff6e8"; e.character.ambient = "#f7e3c8";
      L.light.fit(cam, 40, 26); scene.userData.camera = cam;
      INK.color.set("#2a0a2e");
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
const PUNCH: [string, number][] = [["flavor", 0], ["Pinch", 0], ["vanishes", 0], ["Boom", 0],
  ["basics", 0], ["aroma", 0], ["throat", 0], ["retronasal", 0], ["nose", 3], ["disappeared", 0]];
const punchAt = (F: number) => { let v = 0; for (const [w, k] of PUNCH) { const d = F - wf(w, k);
  if (d >= 0 && d < 26) v = Math.max(v, Math.sin(Math.min(1, d / 26) * Math.PI) * 3.0); } return v; };
const camAt = (F: number): Cam => {
  const sc = sceneOf(F), q = sceneQ(F), e = q * q * (3 - 2 * q), c = CAMS[sc];
  const dir = new THREE.Vector3(c.pos[0] - c.target[0], c.pos[1] - c.target[1], c.pos[2] - c.target[2]).normalize();
  const pan = (sc % 2 ? -1 : 1) * 0.14;
  let a: V3 = [c.pos[0] + dir.x * 0.5 + pan, c.pos[1] + dir.y * 0.5 + 0.12, c.pos[2] + dir.z * 0.5];
  let b: V3 = [c.pos[0] - dir.x * 0.28 - pan * 0.35, c.pos[1] - dir.y * 0.28 - 0.03, c.pos[2] - dir.z * 0.28];
  if (sc === 0) a = [...CAMS[0].pos] as V3;
  if (sc === 10) { a = b; b = [...CAMS[0].pos] as V3; }
  const sway = Math.sin(F * 0.045) * 0.028;
  return {
    pos: [mix(a[0], b[0], e) + sway, mix(a[1], b[1], e) + Math.sin(F * 0.06) * 0.017, mix(a[2], b[2], e)],
    target: [c.target[0] + Math.sin(F * 0.04) * 0.02, c.target[1], c.target[2]],
    fov: c.fov + mix(1.1, -1.1, e) - punchAt(F),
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
  cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(new THREE.Vector3(...c.target));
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
        <div style={{ fontSize: 92, whiteSpace: "nowrap" }}>PINCH YOUR NOSE</div>
        <div style={{ fontSize: 92, whiteSpace: "nowrap" }}>FLAVOR <span style={{ color: "#fca5a5" }}>GONE?</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#3b1054" }}>
    <ThreeCanvas width={WIDTH} height={HEIGHT} gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 60, near: 0.05, far: 400 }}>
      <Inner />
    </ThreeCanvas>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 82% 72% at 50% 46%, rgba(0,0,0,0) 58%, rgba(20,8,40,0.35) 100%)", pointerEvents: "none" }} />
    <Hook />
    <Captions />
  </AbsoluteFill>
);

const Root: React.FC = () => (
  <Composition id="ChristmasFilm" component={Film} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);
registerRoot(Root);
