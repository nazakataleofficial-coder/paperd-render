// PaperD Films · "Stare at This and the Wall Will Melt"
// Fact lock: motion aftereffect — direction-selective motion detectors adapt;
// after downward motion, a still image appears to flow upward (Neuron 2001
// S0896-6273(01)00457-3; J Neurosci 2016 36:9286). Caveat in script, said
// plainly: "The wall is not really melting. It is only your brain
// rebalancing motion." Painted room, Style-8 captions, hook first 5s, loop
// ending. Camera keeps moving on the subject the whole time (Ali 24 Dec
// 09:56 PKT). Local only.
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
const STARTS = ["Is the", "Keep your", "Count with", "Now look", "See it", "That fake",
  "Inside your", "Staring at falling", "Then your", "The wall", "Try it"].map(seqF);
export const BOUNDS = [0, ...STARTS.slice(1).map((f) => Math.max(1, f - 5)), FRAMES];
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < 11; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };

// Wall Melt lock (Ali 24 Dec 2026 pass variants picture): gol face + wahi torso,
// sirf baal/dressing topic wali — khade kaale baal, narangi hoodie with pocket.
const heroStyle: Style3 = {
  stripeA: "#f97316", stripeB: "#ffedd5", bandana: "#7c2d12", dots: "#fff7ed",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  mark: { t: "freckles" },
  hat: null,
  hair: { color: "#191d2b", theta: 0.6, amp: 0.15, spikes: 9, tufts: 6, vol: 0.035 },
  clothes: [
    { t: "plain", color: "#f97316" },
    { t: "panel", s0: 0.1, s1: 0.46, a: 0.3, color: "#fb923c" },
    { t: "band", s0: 0.02, s1: 0.1, color: "#ea580c" },
    { t: "band", s0: 1.04, s1: 1.18, color: "#c2410c" },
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
  gr.addColorStop(0, "#2b140d"); gr.addColorStop(0.55, "#5c2415"); gr.addColorStop(1, "#7a3a1e"); // warm room wall (Ali 24 Dec: bg per video, not purple)
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 110; i++) {
    g.fillStyle = `rgba(255,214,165,${0.1 + (i % 4) * 0.07})`;
    g.beginPath(); g.arc((i * 173) % 1024, (i * 271) % 1024, 2 + (i % 3) * 1.6, 0, 7); g.fill();
  }
  for (let i = 0; i < 30; i++) {
    g.fillStyle = "rgba(251,146,60,0.09)";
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
// the still picture: brick wall + window + sun — this is what "melts"
const pictureTex = tex(512, 640, (g) => {
  const sky = g.createLinearGradient(0, 0, 0, 300);
  sky.addColorStop(0, "#7dd3fc"); sky.addColorStop(1, "#e0f2fe");
  g.fillStyle = sky; g.fillRect(0, 0, 512, 640);
  g.fillStyle = "#fde047"; g.beginPath(); g.arc(420, 92, 52, 0, 7); g.fill();
  g.strokeStyle = "#f59e0b"; g.lineWidth = 10;
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2;
    g.beginPath(); g.moveTo(420 + Math.cos(a) * 66, 92 + Math.sin(a) * 66);
    g.lineTo(420 + Math.cos(a) * 88, 92 + Math.sin(a) * 88); g.stroke(); }
  g.fillStyle = "#ffffff";
  [[110, 90, 58], [168, 78, 44], [70, 108, 40]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); });
  // brick wall lower two thirds
  g.fillStyle = "#b45309"; g.fillRect(0, 250, 512, 390);
  for (let r = 0; r < 9; r++) for (let c = 0; c < 5; c++) {
    g.fillStyle = (r + c) % 2 ? "#c2610f" : "#a34d08";
    g.fillRect(c * 108 + (r % 2) * 54 - 54, 256 + r * 44, 100, 36);
  }
  g.strokeStyle = "rgba(69,26,3,0.55)"; g.lineWidth = 5;
  for (let r = 0; r <= 9; r++) { g.beginPath(); g.moveTo(0, 252 + r * 44); g.lineTo(512, 252 + r * 44); g.stroke(); }
  // window in the wall
  g.fillStyle = "#fef3c7"; g.fillRect(166, 330, 180, 210);
  g.fillStyle = "#38bdf8"; g.fillRect(182, 346, 148, 178);
  g.fillStyle = "#f472b6"; g.fillRect(182, 346, 40, 178); g.fillRect(290, 346, 40, 178);
  g.strokeStyle = "#78350f"; g.lineWidth = 12; g.strokeRect(166, 330, 180, 210);
  g.beginPath(); g.moveTo(256, 330); g.lineTo(256, 540); g.stroke();
  g.fillStyle = "#22c55e"; g.fillRect(0, 596, 512, 44);
  for (let i = 0; i < 26; i++) { g.fillStyle = i % 2 ? "#16a34a" : "#4ade80";
    g.beginPath(); g.ellipse((i * 83) % 512, 606 + (i % 3) * 10, 26, 10, 0, 0, 7); g.fill(); }
});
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

/* ---------- hero props: falling-dots panel, melting picture, brain, detectors ---------- */
function buildDotsPanel() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(2.3, 2.7, 0.14, M("#111827", 0.7), 0, 0, -0.06, 0.05);
  B.box(2.44, 0.16, 0.2, M("#7c3aed", 0.7), 0, 1.38, 0, 0.03);
  B.box(2.44, 0.16, 0.2, M("#7c3aed", 0.7), 0, -1.38, 0, 0.03);
  B.box(0.16, 2.7, 0.2, M("#5b21b6", 0.7), -1.2, 0, 0, 0.03);
  B.box(0.16, 2.7, 0.2, M("#5b21b6", 0.7), 1.2, 0, 0, 0.03);
  g.add(B.done());
  const cols = ["#22d3ee", "#ffffff", "#fde047", "#f472b6", "#a3e635"];
  const dots: THREE.Mesh[] = [];
  for (let i = 0; i < 64; i++) {
    const r = 0.04 + ((i * 37) % 5) * 0.009;
    const d = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), EM(cols[i % 5], 1.1));
    d.userData.x = -1.0 + ((i * 173) % 200) / 100;
    d.userData.phase = ((i * 271) % 240) / 100;
    d.userData.speed = 0.55 + ((i * 53) % 40) / 100;
    d.position.z = 0.08; d.userData.noInk = true;
    g.add(d); dots.push(d);
  }
  // fixation point: white disc, black dot in the middle (script: "black dot")
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 28), MB("#ffffff"));
  disc.rotation.x = Math.PI / 2; disc.position.z = 0.1; disc.userData.noInk = true; g.add(disc);
  const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.08, 24), MB("#111827"));
  dot.rotation.x = Math.PI / 2; dot.position.z = 0.12; dot.userData.noInk = true; g.add(dot);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.028, 10, 40), M("#f97316", 0.6));
  ring.position.z = 0.13; g.add(ring);
  g.userData.dots = dots;
  return g;
}
function buildPicture() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(2.34, 0.18, 0.18, M("#78350f", 0.75), 0, 1.36, 0, 0.03);
  B.box(2.34, 0.18, 0.18, M("#78350f", 0.75), 0, -1.36, 0, 0.03);
  B.box(0.18, 2.9, 0.18, M("#92400e", 0.75), -1.12, 0, 0, 0.03);
  B.box(0.18, 2.9, 0.18, M("#92400e", 0.75), 1.12, 0, 0, 0.03);
  g.add(B.done());
  const geo = new THREE.PlaneGeometry(2.06, 2.56, 26, 30);
  const pic = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: pictureTex }));
  pic.position.z = 0.02; pic.userData.noInk = true; g.add(pic);
  g.userData.pic = pic;
  g.userData.base = (geo.attributes.position.array as Float32Array).slice();
  // green "all fine" check badge (caveat scene)
  const badge = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.08, 32), EM("#22c55e", 0.7));
  disc.rotation.x = Math.PI / 2; badge.add(disc);
  const tickA = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.3, 0.06), MB("#ffffff"));
  tickA.position.set(-0.11, -0.05, 0.06); tickA.rotation.z = 0.7; tickA.userData.noInk = true; badge.add(tickA);
  const tickB = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 0.06), MB("#ffffff"));
  tickB.position.set(0.1, 0.03, 0.06); tickB.rotation.z = -0.55; tickB.userData.noInk = true; badge.add(tickB);
  badge.position.set(0.92, 1.18, 0.18); g.add(badge);
  g.userData.badge = badge;
  return g;
}
function warpPicture(picture: THREE.Group, k: number, t: number) {
  const pic = picture.userData.pic as THREE.Mesh;
  const pos = pic.geometry.attributes.position as THREE.BufferAttribute;
  const base = picture.userData.base as Float32Array;
  for (let i = 0; i < pos.count; i++) {
    const x = base[i * 3], y = base[i * 3 + 1];
    // flowing upward melt: sideways sway grows toward the bottom, phase rises
    const depth = (1.28 - y) / 2.56;
    pos.setX(i, x + Math.sin(y * 3.4 - t * 4.2) * 0.085 * k * (0.35 + depth));
    pos.setY(i, y + Math.sin(x * 2.6 + t * 3.1) * 0.03 * k);
    pos.setZ(i, Math.sin(y * 4.0 - t * 4.2 + x * 1.5) * 0.05 * k);
  }
  pos.needsUpdate = true;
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
    const sp = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), EM("#67e8f9", 1.8));
    sp.position.set(Math.cos(a) * 0.82, Math.sin(a) * 0.58 + 0.12, 0.42);
    sp.userData.noInk = true; g.add(sp); sparks.push(sp);
  }
  g.userData.sparks = sparks;
  return g;
}
function buildDetectors() {
  // three motion-detector cells, each with a downward arrow it watches
  const g = new THREE.Group();
  const cols = ["#2dd4bf", "#38bdf8", "#a3e635"];
  const cells: THREE.Group[] = [];
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Group(); const B = new Builder();
    B.ball(0.34, EM(cols[i], 0.55), 0, -0.25, 0, [1, 0.95, 0.9]);
    B.ball(0.11, MB("#ffffff"), -0.12, -0.18, 0.27, [0.85, 1, 0.5]);
    B.ball(0.055, MB("#1e1b4b"), -0.12, -0.2, 0.33, [0.85, 1, 0.5]);
    B.ball(0.11, MB("#ffffff"), 0.13, -0.18, 0.27, [0.85, 1, 0.5]);
    B.ball(0.055, MB("#1e1b4b"), 0.13, -0.2, 0.33, [0.85, 1, 0.5]);
    // down arrow above the cell
    B.cyl(0.075, 0.42, EM("#fbbf24", 1.0), 0, 0.52, 0.1, [0, 0, 0], 14);
    B.cyl(0.02, 0.34, EM("#f59e0b", 1.0), 0, 0.18, 0.1, [0, 0, 0], 18, 0.19);
    c.add(B.done());
    c.position.set((i - 1) * 0.82, 0, 0);
    g.add(c); cells.push(c);
  }
  g.userData.cells = cells;
  return g;
}

const F_ = (p: Partial<Face>): Face => ({ eyes: "O", mouth: "line", brows: { ang: 0.05, height: 0.01 }, ...p });
const blank = F_({ mouth: "o", mouthOpen: 0.55, brows: { ang: -0.22, height: 0.06 } });
const smile = F_({ mouth: "smile", mouthOpen: 0.7, brows: { ang: 0.1, height: 0.03 } });
const proud = F_({ mouth: "smile", mouthOpen: 0.55, brows: { ang: 0.16, height: 0.02 } });
const stare = F_({ mouth: "o", mouthOpen: 0.3, brows: { ang: 0.18, height: 0.05 } });
const standFeet = { footR: { p: [-0.35, -1.18, 0.08] as V3, heading: 0 }, footL: { p: [0.35, -1.18, 0.08] as V3, heading: 0 } };
// Hands always out at the sides / pointing, in front of the torso (z 0.6) so the
// thin black arm line reads shoulder -> hand and never hides behind the hoodie.
const POSES: Partial<Pose3>[] = [
  { handR: [1.05, 1.5, 0.6], handL: [-0.85, 0.85, 0.6], head: { turn: 0.42, tilt: -0.04 }, face: blank },
  { handR: [1.0, 1.35, 0.6], handL: [-0.9, 1.0, 0.6], head: { turn: 0.45, tilt: 0.0 }, face: stare },
  { handR: [1.0, 1.35, 0.6], handL: [-0.9, 1.05, 0.6], head: { turn: 0.45, tilt: 0.02 }, face: stare },
  { handR: [1.05, 1.45, 0.6], handL: [-0.85, 0.9, 0.6], head: { turn: 0.42, tilt: -0.06 }, face: blank },
  { handR: [1.05, 1.6, 0.6], handL: [-0.95, 1.5, 0.6], head: { turn: 0.4, tilt: -0.08 }, face: blank },
  { handR: [1.0, 1.45, 0.6], handL: [-0.9, 1.1, 0.6], head: { turn: 0.42, tilt: -0.04 }, face: proud },
  { handR: [1.0, 1.3, 0.6], handL: [-0.85, 0.85, 0.6], head: { turn: 0.45, tilt: 0.03 }, face: proud },
  { handR: [0.95, 1.15, 0.6], handL: [-0.85, 0.8, 0.6], head: { turn: 0.4, tilt: 0.1 }, face: smile },
  { handR: [1.05, 1.55, 0.6], handL: [-0.9, 0.95, 0.6], head: { turn: 0.42, tilt: -0.1 }, face: proud },
  { handR: [1.05, 1.5, 0.6], handL: [-0.95, 1.4, 0.6], head: { turn: 0.42, tilt: -0.05 }, face: smile },
  { handR: [1.05, 1.75, 0.55], handL: [-0.85, 0.9, 0.6], head: { turn: 0.4, tilt: 0.02 }, face: smile },
];
const BLINKS = [170, 360, 540, 760, 940, 1120, 1300, 1480, 1660];
function animPose(sc: number, F: number): Pose3 {
  const t = F / FPS, q = sceneQ(F);
  const pose: Pose3 = JSON.parse(JSON.stringify({ hips: [0, 0, 0], turn: 0, ...standFeet, face: smile, ...POSES[sc] }));
  const breath = Math.sin(t * 2.6);
  // Ali myar fix (24 Dec): asal harkat nazar aye — bara bob, sar ghumao, dono haath swing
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
  if (sc === 2) { // counting: pointing hand taps each number
    pose.handR[1] += Math.abs(Math.sin(t * 4.4)) * 0.07;
    if (pose.head) pose.head.tilt = (pose.head.tilt ?? 0) + Math.sin(t * 4.4) * 0.02;
  }
  if (sc === 3) { const e = q * q * (3 - 2 * q); pose.handR[0] = mix(1.0, 1.08, e); }
  if (sc === 4) { pose.hips[1] += Math.abs(Math.sin(t * 5.2)) * 0.04;
    pose.handR[1] += Math.sin(F * 1.6) * 0.06; pose.handL[1] += Math.cos(F * 1.6) * 0.06; }
  if (sc === 6) pose.handR[0] += Math.sin(F * 1.2) * 0.08;
  if (sc === 7 && pose.head) pose.head.tilt = (pose.head.tilt ?? 0) + Math.sin(t * 1.8) * 0.04;
  if (sc === 9 && pose.head) pose.head.turn = (pose.head.turn ?? 0) + Math.sin(t * 3.4) * 0.09; // "not really" head shake
  if (sc === 10) pose.handR[0] = 1.05 + Math.sin(F * 1.9) * 0.13; // wave to comments
  return pose;
}

/* ---------- world: painted room, hero left, dots panel / picture right, desk fills bottom ---------- */
function mountWorld(scene: THREE.Scene, gl: THREE.WebGLRenderer) {
  gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.18;
  const L = mountLights(scene, gl);
  const root = new THREE.Group(); scene.add(root);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(26, 18), MT(wallTex, 0.95));
  wall.position.set(0, 4.2, -3.4); wall.userData.noInk = true; root.add(wall);
  const warmKey = new THREE.PointLight("#ffe8c0", 18, 20, 1.6); warmKey.position.set(-1.8, 4.6, 3.4); root.add(warmKey);
  const roomGlow = new THREE.PointLight("#fb923c", 9, 11, 1.8); roomGlow.position.set(1.4, 3.4, 0.8); root.add(roomGlow);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 15), MT(woodTex, 0.92));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -0.02, 1.6); floor.receiveShadow = true; floor.userData.noInk = true; root.add(floor);
  const RB = new Builder();
  // hanging lamps fill upper frame
  for (let i = 0; i < 5; i++) {
    const x = -2.6 + i * 1.3;
    RB.cyl(0.02, 0.7 + (i % 3) * 0.25, M("#1f2937", 0.8), x, 6.1, -2.6);
    RB.ball(0.16, EM(i % 2 ? "#fed7aa" : "#fde047", 1.5), x, 5.65 - (i % 3) * 0.25, -2.6);
  }
  // bookshelf left-back (inside frame)
  RB.box(1.7, 0.1, 0.42, M("#5c2e14", 0.85), -1.98, 4.35, -2.7, 0.02);
  RB.box(1.7, 0.1, 0.42, M("#5c2e14", 0.85), -1.98, 3.55, -2.7, 0.02);
  const bookCols = ["#ef4444", "#22c55e", "#3b82f6", "#f59e0b", "#a855f7", "#06b6d4"];
  for (let i = 0; i < 12; i++) {
    const row = i < 6 ? 0 : 1, k = i % 6;
    RB.box(0.2, 0.52 + (k % 3) * 0.07, 0.3, M(bookCols[i % 6], 0.8),
      -2.62 + k * 0.26, (row ? 3.55 : 4.35) + 0.32 + (k % 3) * 0.035, -2.7, 0.015);
  }
  // dot poster right-back
  RB.box(1.15, 1.6, 0.1, M("#111827", 0.85), 2.35, 4.55, -3.15, 0.03);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++)
    RB.ball(0.09 - r * 0.012, EM(bookCols[(r + c) % 6], 0.9), 2.02 + c * 0.33, 5.05 - r * 0.34, -3.06, [1, 1, 0.4]);
  root.add(RB.done());

  // foreground desk: top + front panel fill the bottom (no empty strip)
  const desk = new THREE.Group(); root.add(desk);
  const TB = new Builder();
  TB.box(4.3, 0.22, 2.1, MT(woodTex, 0.85), 1.9, 0.92, 1.55, 0.04);
  TB.box(4.3, 1.7, 0.24, M("#6b3410", 0.9), 1.9, 0.05, 2.45, 0.03);
  TB.box(4.3, 0.16, 0.3, M("#92400e", 0.85), 1.9, 0.78, 2.45, 0.02);
  desk.add(TB.done());
  const CB = new Builder();
  for (let i = 0; i < 5; i++) {
    CB.box(0.68, 0.52, 0.06, M(i % 2 ? "#78350f" : "#9a3412", 0.9), 0.35 + i * 0.8, 0.32, 2.6, 0.02);
    CB.ball(0.05, EM("#fde047", 0.9), 0.35 + i * 0.8, 0.32, 2.66);
  }
  desk.add(CB.done());
  // books + mug on the desk
  const FB = new Builder();
  [[0.4, "#ef4444", 0], [0.42, "#3b82f6", 0.14], [0.38, "#22c55e", 0.28]].forEach(([x, col, dy]) => {
    FB.box(0.62, 0.13, 0.46, M(col as string, 0.8), x as number, 1.1 + (dy as number), 1.55, 0.02);
  });
  FB.cyl(0.17, 0.34, EM("#f97316", 0.35), 1.25, 1.2, 1.6, [0, 0, 0], 20);
  FB.cyl(0.14, 0.05, M("#451a03", 0.6), 1.25, 1.38, 1.6, [0, 0, 0], 20);
  for (let i = 0; i < 4; i++) {
    FB.cyl(0.07, 0.5, EM(bookCols[i], 0.7), 2.15 + i * 0.24, 1.3, 1.7, [0, 0, 0], 12);
    FB.ball(0.05, EM(bookCols[i], 1.2), 2.15 + i * 0.24, 1.62 + (i % 2) * 0.08, 1.7);
  }
  FB.box(1.15, 0.12, 0.3, M("#5c2e14", 0.85), 2.5, 1.06, 1.7, 0.02);
  root.add(FB.done());

  const dotsPanel = buildDotsPanel(); dotsPanel.position.set(1.05, 3.05, -0.35); root.add(dotsPanel);
  const picture = buildPicture(); picture.position.set(1.05, 3.1, -0.45); root.add(picture);
  const brain = buildBrain(); brain.position.set(1.05, 3.15, -0.25); brain.scale.setScalar(1.1); root.add(brain);
  const detectors = buildDetectors(); detectors.position.set(0.98, 2.95, -0.2); root.add(detectors);

  // count chips 1..10 appear as the VO counts (scene 2)
  const countWords = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
  const countChips = countWords.map((w, i) => {
    const c = chip([String(i + 1)], 1.7, i < 5 ? "#67e8f9" : "#fde047");
    c.position.set(0.25, 5.55, -0.6);
    root.add(c); return c;
  });
  // up/down signal bars (scene 8): UP shouts, DOWN is tired and short
  const bars = new THREE.Group(); root.add(bars);
  const barPanel = new THREE.Mesh(new THREE.BoxGeometry(1.95, 1.9, 0.08), M("#f8fafc", 0.9));
  barPanel.position.set(1.0, 2.95, -0.42); bars.add(barPanel);
  const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.07, 0.1), M("#334155", 0.8));
  barBase.position.set(1.0, 2.14, -0.34); bars.add(barBase);
  const upBar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.35, 0.12), EM("#22c55e", 0.85));
  upBar.position.set(0.58, 2.14 + 0.675, -0.3); bars.add(upBar);
  const downBar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.12), EM("#94a3b8", 0.5));
  downBar.position.set(1.42, 2.14 + 0.17, -0.3); bars.add(downBar);
  const upArrow = new THREE.Group(); const UB = new Builder();
  UB.cyl(0.09, 0.4, EM("#16a34a", 1.1), 0, 0, 0, [0, 0, 0], 14);
  UB.cyl(0.22, 0.36, EM("#22c55e", 1.1), 0, 0.36, 0, [0, 0, 0], 18, 0.02);
  upArrow.add(UB.done()); upArrow.position.set(0.58, 3.85, -0.28); bars.add(upArrow);
  const downArrow = new THREE.Group(); const DB = new Builder();
  DB.cyl(0.09, 0.3, EM("#64748b", 0.7), 0, 0.1, 0, [0, 0, 0], 14);
  DB.cyl(0.02, 0.3, EM("#94a3b8", 0.7), 0, -0.18, 0, [0, 0, 0], 18, 0.2);
  downArrow.add(DB.done()); downArrow.position.set(1.42, 2.85, -0.28); bars.add(downArrow);
  const upChip = chip(["UP"], 0.8, "#4ade80"); upChip.position.set(0.5, 1.78, -0.28); bars.add(upChip);
  const downChip = chip(["DOWN"], 0.95, "#cbd5e1"); downChip.position.set(1.5, 1.78, -0.28); bars.add(downChip);

  const sparkCols = ["#67e8f9", "#fde047", "#a3e635", "#f472b6", "#c084fc"];
  const sparks: THREE.Mesh[] = [];
  for (let i = 0; i < 16; i++) {
    const sp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), EM(sparkCols[i % 5], 1.5));
    sp.userData.seed = i * 2.399; sp.userData.noInk = true; root.add(sp); sparks.push(sp);
  }
  const chipAt = (lines: string[], w: number, accent?: string) => {
    const c = chip(lines, w, accent); c.position.set(0.25, 5.55, -1.0); root.add(c); return c;
  };
  const stareChip = chipAt(["STARE AT THE", "FALLING DOTS"], 2.7, "#67e8f9");
  const eyesChip = chipAt(["EYES ON THE", "BLACK DOT"], 2.6, "#ffffff");
  const pictureChip = chipAt(["NOW LOOK AT", "THE PICTURE"], 2.7, "#fde047");
  const movedChip = chipAt(["IT NEVER", "MOVED!"], 2.3, "#fca5a5");
  const afterChip = chipAt(["MOTION", "AFTEREFFECT"], 2.7, "#67e8f9");
  const detectorChip = chipAt(["MOTION", "DETECTORS"], 2.5, "#fde047");
  const tiredChip = chipAt(["DOWN DETECTORS", "ARE TIRED"], 2.9, "#fca5a5");
  const shoutChip = chipAt(["UP SHOUTS", "LOUDER"], 2.4, "#4ade80");
  const caveatChip = chipAt(["NOT REALLY", "MELTING"], 2.6, "#4ade80");
  const tryChip = chipAt(["TRY IT AGAIN", "TELL ME BELOW"], 2.8, "#a3e635");

  inkOutline(root, { width: 0.015, min: 1.4, max: 3.6, filter: (m) => !m.userData.noInk });
  const chars = new THREE.Group(); chars.scale.setScalar(D); root.add(chars);

  const apply = (sc: number, F: number) => {
    const t = F / FPS, q = sceneQ(F);
    // falling dots: scenes 0 (after "First"), 1, 2, small in loop 10
    const showDots = (sc === 0 && F >= wf("First")) || sc === 1 || sc === 2 || sc === 10;
    dotsPanel.visible = showDots;
    if (showDots) {
      dotsPanel.scale.setScalar(sc === 10 ? 0.62 : 1.02);
      dotsPanel.position.set(sc === 10 ? 0.38 : 1.05, sc === 10 ? 3.3 : 3.05, -0.2);
      (dotsPanel.userData.dots as THREE.Mesh[]).forEach((d) => {
        const span = 2.4;
        const y = 1.2 - ((d.userData.phase + t * d.userData.speed) % span);
        d.position.set(d.userData.x + Math.sin(t * 1.7 + d.userData.phase * 5) * 0.02, y, 0.08);
      });
    }
    // still picture: hook warp, scenes 3-4 melt, 9 solid again (caveat), 10 loop
    const showPic = (sc === 0 && F < wf("First")) || sc === 3 || sc === 4 || sc === 9 || sc === 10;
    picture.visible = showPic;
    if (showPic) {
      picture.scale.setScalar(sc === 10 ? 0.66 : 1);
      picture.position.set(sc === 10 ? 1.45 : 1.05, 3.1, -0.45);
      let k = 0;
      if (sc === 0) k = 0.55 + Math.sin(t * 2.2) * 0.12;
      else if (sc === 3) k = F >= wf("Blink") ? Math.min(1, (F - wf("Blink")) / 45) * 0.85 : 0;
      else if (sc === 4) k = 1;
      else if (sc === 9) k = Math.max(0, 0.7 - q * 1.4); // melt fades out: wall is fine
      else if (sc === 10) k = 0.5 + Math.sin(t * 2.4) * 0.15;
      warpPicture(picture, k, t);
      (picture.userData.badge as THREE.Group).visible = sc === 9 && q > 0.35;
      if (sc === 9) (picture.userData.badge as THREE.Group).scale.setScalar(0.7 + Math.min(1, (q - 0.35) * 3) * 0.35);
    }
    brain.visible = sc === 5;
    if (brain.visible) {
      brain.position.y = 3.15 + Math.sin(t * 2.2) * 0.06;
      (brain.userData.sparks as THREE.Mesh[]).forEach((sp, i) => sp.scale.setScalar(0.8 + Math.abs(Math.sin(t * 4 + i)) * 0.7));
    }
    detectors.visible = sc === 6 || sc === 7;
    if (detectors.visible) {
      (detectors.userData.cells as THREE.Group[]).forEach((c, i) => {
        const tired = sc === 7;
        c.rotation.z = tired ? 0.34 + Math.sin(t * 1.6 + i) * 0.05 : Math.sin(t * 2.6 + i * 2.1) * 0.06;
        c.position.y = tired ? -0.18 : Math.abs(Math.sin(t * 3 + i * 2.1)) * 0.08;
        c.scale.setScalar(tired ? 0.9 : 1.05);
      });
    }
    bars.visible = sc === 8;
    if (bars.visible) {
      upArrow.position.y = 3.85 + Math.abs(Math.sin(t * 3.6)) * 0.09;
      upBar.scale.y = 1 + Math.sin(t * 3.6) * 0.03;
      downArrow.position.y = 2.85 - Math.abs(Math.sin(t * 1.8)) * 0.03;
    }
    countChips.forEach((c, i) => {
      const next = i < 9 ? wf(countWords[i + 1]) : BOUNDS[3];
      const on = sc === 2 && F >= wf(countWords[i]) && F < next;
      c.visible = on;
      if (on) c.scale.setScalar(1 + Math.sin(t * 3.4 + i) * 0.04);
    });
    sparks.forEach((sp, i) => {
      const on = sc === 4 || sc === 5 || sc === 9;
      sp.visible = on;
      if (!on) return;
      const seed = sp.userData.seed as number, u = (F * 0.012 + i / 16) % 1;
      const ang = seed + u * 2.6, r = 1.05 - u * 0.3;
      sp.position.set(1.05 + Math.cos(ang) * r, 3.15 + Math.sin(ang) * r * 0.95, 0.1);
      sp.scale.setScalar(0.7 + u * 0.9);
    });
    const show = (c: THREE.Mesh, on: boolean) => { c.visible = on;
      if (on) c.scale.setScalar(0.94 + Math.sin(t * 3.2) * 0.03); };
    show(stareChip, sc === 0 && F >= wf("First"));
    show(eyesChip, sc === 1);
    show(pictureChip, sc === 3);
    show(movedChip, sc === 4 && F >= wf("never"));
    show(afterChip, sc === 5);
    show(detectorChip, sc === 6);
    show(tiredChip, sc === 7);
    show(shoutChip, sc === 8);
    show(caveatChip, sc === 9);
    show(tryChip, sc === 10 && F >= wf("Tell"));
  };
  return {
    root, chars, apply,
    load: async () => { await L.load(skyUrls(staticFile)); },
    update: (sc: number, cam: THREE.PerspectiveCamera) => {
      const e = L.blend("afternoon", "afternoon", 0);
      e.character.color = "#fff6e8"; e.character.ambient = "#e8e6f4";
      L.light.fit(cam, 40, 26); scene.userData.camera = cam;
      INK.color.set("#171233");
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
const PUNCH: [string, number][] = [["moving", 0], ["dots", 0], ["picture", 1], ["melting", 0],
  ["aftereffect", 0], ["detectors", 0], ["tires", 0], ["louder", 0], ["really", 0], ["melt", 0]];
const punchAt = (F: number) => { let v = 0; for (const [w, k] of PUNCH) { const d = F - wf(w, k);
  if (d >= 0 && d < 26) v = Math.max(v, Math.sin(Math.min(1, d / 26) * Math.PI) * 3.0); } return v; };
// Camera NEVER sits still, TEZ movement on subject (Ali 24 Dec 09:56 +
// 10:33 "Camera movement focus aur tez kro"): fast push-in/pull-out
// (travel 0.85 -> -0.30), pan 0.18, fast sway/fov — same pattern as
// Afterimage camAt. Travel end/pan halke kam (24 Dec edge-cut fix:
// scene-04 picture board ka dayaan kinara aur scene-09 caption/cup
// kinare par kat raha tha) taake subject/board/caption frame ke andar
// rahen, tez sway/fov/target drift waisa hi. Halka roll Inner mein hai (cam.up).
const camAt = (F: number): Cam => {
  const sc = sceneOf(F), q = sceneQ(F), e = q * q * (3 - 2 * q), c = CAMS[sc];
  const dir = new THREE.Vector3(c.pos[0] - c.target[0], c.pos[1] - c.target[1], c.pos[2] - c.target[2]).normalize();
  const pan = (sc % 2 ? -1 : 1) * 0.18;
  let a: V3 = [c.pos[0] + dir.x * 0.85 + pan, c.pos[1] + dir.y * 0.85 + 0.2, c.pos[2] + dir.z * 0.85];
  let b: V3 = [c.pos[0] - dir.x * 0.30 - pan * 0.5, c.pos[1] - dir.y * 0.30 - 0.06, c.pos[2] - dir.z * 0.30];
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
        <div style={{ fontSize: 92, whiteSpace: "nowrap" }}>IS IT</div>
        <div style={{ fontSize: 92, whiteSpace: "nowrap" }}><span style={{ color: "#fb923c" }}>MOVING?</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#2b140d" }}>
    <ThreeCanvas width={WIDTH} height={HEIGHT} gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 60, near: 0.05, far: 400 }}>
      <Inner />
    </ThreeCanvas>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 82% 72% at 50% 46%, rgba(0,0,0,0) 58%, rgba(10,6,36,0.35) 100%)", pointerEvents: "none" }} />
    <Hook />
    <Captions />
  </AbsoluteFill>
);

const Root: React.FC = () => (
  <Composition id="ChristmasFilm" component={Film} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);
registerRoot(Root);
