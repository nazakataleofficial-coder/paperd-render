// PaperD Films · F01 "Your Toothpaste Just Ruined This Juice"
// Facts: SLS detergent in most toothpastes mutes sweet receptors + strips phospholipid
// layer that inhibits bitter receptors; citric acid then tastes bitter. Temporary.
// Sources: Scientific American (Bartoshuk) + Live Science (Crosby/ACS, DeSimone 1980).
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
export const FRAMES = WORDS[WORDS.length - 1].f1 + 150;
const norm = (s: string) => s.replace(/[^a-z0-9]/gi, "").toLowerCase();
const seqF = (seq: string) => {
  const want = seq.split(" ").map(norm);
  for (let i = 0; i + want.length <= WORDS.length; i++)
    if (want.every((w, k) => norm(WORDS[i + k].t) === w)) return WORDS[i].f0;
  return 0;
};
const wf = (word: string, k = 0) => WORDS.filter((w) => norm(w.t) === norm(word))[k]?.f0 ?? 0;
const STARTS = ["Why does", "One sip", "And no", "Most toothpastes", "SLS helps",
  "It strips", "First it", "Then it", "Orange juice has", "With the",
  "Wait a", "So your", "Would you"].map(seqF);
export const BOUNDS = [0, ...STARTS.slice(1).map((f) => Math.max(1, f - 5)), FRAMES];
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < 13; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };

const heroStyle: Style3 = {
  stripeA: "#14b8a6", stripeB: "#f97316", bandana: "#f97316", dots: "#fff7ed",
  skin: "#FFE9D2", skinShade: [0.96, 0.8, 0.68], width: 1.12, hat: null, size: 1.06,
  clothes: [
    { t: "plain", color: "#14b8a6" },
    { t: "band", s0: 0.3, s1: 0.44, color: "#0f766e" },
    { t: "buttons", ang: 0.14, s0: 0.62, s1: 1.05, n: 2, r: 0.034, color: "#fdba74" },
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
  gr.addColorStop(0, "#312e81"); gr.addColorStop(0.6, "#4338ca"); gr.addColorStop(1, "#5b21b6");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 130; i++) {
    g.fillStyle = `rgba(255,240,200,${0.25 + (i % 4) * 0.14})`;
    g.beginPath(); g.arc((i * 173) % 1024, (i * 271) % 1024, 2 + (i % 3) * 1.6, 0, 7); g.fill();
  }
  for (let i = 0; i < 50; i++) {
    g.fillStyle = `rgba(192,132,252,0.10)`;
    g.beginPath(); g.ellipse((i * 211) % 1024, (i * 307) % 1024, 70 + (i % 5) * 24, 30 + (i % 4) * 10, i, 0, 7); g.fill();
  }
});
const floorTex = tex(1024, 512, (g) => {
  g.fillStyle = "#3b2a63"; g.fillRect(0, 0, 1024, 512);
  for (let r = 0; r < 8; r++) {
    g.fillStyle = r % 2 ? "#46336f" : "#34245a"; g.fillRect(0, r * 64, 1024, 62);
    g.fillStyle = "rgba(20,10,40,0.55)"; g.fillRect(0, r * 64 + 60, 1024, 4);
  }
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(3, 2);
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
const MB = (color: string, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1, toneMapped: false });
const EM = (color: string, i = 1.4) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: i, roughness: 0.45 });
function chip(lines: string[], w: number, accent?: string) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 2),
    new THREE.MeshBasicMaterial({ map: chipTex(lines, accent), transparent: true, depthWrite: false }));
  m.userData.noInk = true; m.renderOrder = 5;
  return m;
}

/* ---------- props ---------- */
function buildJuice() {
  const g = new THREE.Group();
  const liquidMat = MB("#f97316");
  const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.44, 1.25, 24), liquidMat);
  liquid.position.y = 0.72; g.add(liquid); g.userData.liquidMat = liquidMat;
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.48, 1.5, 24, 1, true),
    new THREE.MeshStandardMaterial({ color: "#bae6fd", transparent: true, opacity: 0.28, roughness: 0.15, side: THREE.DoubleSide, depthWrite: false }));
  glass.position.y = 0.78; glass.userData.noInk = true; glass.renderOrder = 3; g.add(glass);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.5, 0.1, 24), M("#e0f2fe", 0.4));
  base.position.y = 0.05; g.add(base);
  const B = new Builder();
  // straw, tilted
  B.cyl(0.07, 1.7, M("#ec4899", 0.6), 0.28, 1.55, 0, [0, 0, -0.32], 12);
  B.cyl(0.075, 0.22, M("#ffffff", 0.6), 0.44, 2.05, 0, [0, 0, -0.32], 12);
  B.cyl(0.075, 0.22, M("#ffffff", 0.6), 0.2, 1.32, 0, [0, 0, -0.32], 12);
  // orange slice on rim
  B.cyl(0.32, 0.09, EM("#ea580c", 0.5), -0.42, 1.52, 0.18, [Math.PI / 2.6, 0, 0.35], 20);
  B.cyl(0.25, 0.1, EM("#fb923c", 0.5), -0.42, 1.52, 0.19, [Math.PI / 2.6, 0, 0.35], 20);
  g.add(B.done());
  // rising bubbles in the juice
  const bubbles: THREE.Mesh[] = [];
  for (let i = 0; i < 10; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.045 + (i % 3) * 0.02, 10, 8), MB("#ffedd5", 0.85));
    b.userData.noInk = true; b.renderOrder = 4; g.add(b); bubbles.push(b);
  }
  g.userData.bubbles = bubbles;
  return g;
}
function buildOrange() {
  const g = new THREE.Group(); const B = new Builder();
  B.ball(0.62, EM("#f97316", 0.45), 0, 0, 0, [1, 0.96, 1]);
  B.ball(0.56, EM("#fb923c", 0.45), -0.14, 0.18, 0.3, [0.8, 0.7, 0.6]);
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4, y = -0.4 + (i % 5) * 0.2;
    B.ball(0.035, M("#ea580c", 0.8), Math.cos(a) * 0.58, y, Math.sin(a) * 0.58, [1, 1, 1]);
  }
  B.cyl(0.05, 0.3, M("#166534", 0.8), 0, 0.68, 0, [0, 0, 0.25], 8);
  B.ball(0.3, M("#22c55e", 0.75), 0.34, 0.78, 0, [1.25, 0.38, 0.65]);
  B.ball(0.24, M("#16a34a", 0.75), -0.3, 0.74, 0.05, [1.2, 0.36, 0.6]);
  g.add(B.done());
  return g;
}
function buildToothbrush() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(0.2, 1.9, 0.14, M("#38bdf8", 0.55), 0, 0, 0, 0.07);
  B.box(0.13, 1.1, 0.16, M("#0284c7", 0.55), 0, -0.25, 0.01, 0.05);
  B.box(0.3, 0.62, 0.16, M("#38bdf8", 0.55), 0, 1.18, 0, 0.07);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++)
    B.box(0.07, 0.11, 0.22, M(c === 1 ? "#67e8f9" : "#ffffff", 0.7), -0.09 + c * 0.09, 0.98 + r * 0.14, 0.16, 0.02);
  // minty paste blob on the bristles
  B.ball(0.17, M("#5eead4", 0.5), 0, 1.24, 0.3, [1.15, 1.5, 0.75]);
  B.ball(0.1, M("#ccfbf1", 0.5), 0.05, 1.48, 0.32, [1, 1.3, 0.7]);
  g.add(B.done());
  return g;
}
function buildTube() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.52, 1.9, M("#f0fdfa", 0.55), 0, 0, 0, [0, 0, 0], 24, 0.34);
  B.cyl(0.54, 0.5, M("#0f766e", 0.6), 0, -0.55, 0, [0, 0, 0], 24, 0.5);
  B.cyl(0.36, 0.34, M("#f97316", 0.55), 0, 1.1, 0, [0, 0, 0], 20);
  B.box(0.72, 0.14, 0.3, M("#ccfbf1", 0.6), 0, -1.0, 0, 0.04);
  g.add(B.done());
  const label = chip(["SLS"], 0.95, "#5eead4"); label.position.set(0, 0.28, 0.47); g.add(label);
  // foam bubbles pouring out of the cap
  const foam: THREE.Mesh[] = [];
  for (let i = 0; i < 14; i++) {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.09 + (i % 4) * 0.035, 12, 10),
      new THREE.MeshStandardMaterial({ color: "#ecfeff", transparent: true, opacity: 0.9, roughness: 0.25 }));
    f.userData.noInk = true; g.add(f); foam.push(f);
  }
  g.userData.foam = foam;
  return g;
}
function buildTongue() {
  const g = new THREE.Group(); const B = new Builder();
  // big rounded tongue, tip toward camera-right
  B.ball(0.95, M("#f472b6", 0.7), 0, 0, 0, [1.35, 0.62, 0.95]);
  B.ball(0.8, M("#f9a8d4", 0.7), -0.25, 0.16, 0.25, [1.2, 0.5, 0.8]);
  for (let i = 0; i < 26; i++) {
    const x = -1.05 + (i % 7) * 0.35, z = -0.45 + Math.floor(i / 7) * 0.3;
    B.ball(0.055, M("#ec4899", 0.75), x, 0.52 - Math.abs(x) * 0.1, z, [1, 0.7, 1]);
  }
  g.add(B.done());
  // sweet receptors (green) front row, bitter receptors (red) back row
  const sweet: THREE.Mesh[] = [], bitter: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), EM("#22c55e", 1.5));
    s.position.set(-0.85 + i * 0.42, 0.66, 0.45); s.userData.noInk = true; g.add(s); sweet.push(s);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), EM("#ef4444", 0.55));
    b.position.set(-0.85 + i * 0.42, 0.74, -0.15); b.userData.noInk = true; g.add(b); bitter.push(b);
  }
  // fatty shield: translucent golden layer floating over the tongue
  const shield = new THREE.Mesh(new THREE.SphereGeometry(0.98, 24, 16),
    new THREE.MeshStandardMaterial({ color: "#fde047", transparent: true, opacity: 0.5, roughness: 0.3, depthWrite: false }));
  shield.scale.set(1.38, 0.55, 0.98); shield.position.y = 0.34;
  shield.userData.noInk = true; shield.renderOrder = 4; g.add(shield);
  g.userData.sweet = sweet; g.userData.bitter = bitter; g.userData.shield = shield;
  return g;
}
function buildMint() {
  const g = new THREE.Group(); const B = new Builder();
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2;
    B.ball(0.42, M(i % 2 ? "#22c55e" : "#16a34a", 0.7), Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0, [1.3, 0.55, 0.4]);
  }
  B.ball(0.3, M("#4ade80", 0.7), 0, 0, 0.18, [1.2, 0.8, 0.5]);
  g.add(B.done());
  const x = new THREE.Group();
  for (const rz of [0.78, -0.78]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.24, 0.1), EM("#ef4444", 1.2));
    bar.rotation.z = rz; bar.userData.noInk = true; x.add(bar);
  }
  x.position.z = 0.45; g.add(x); g.userData.x = x;
  return g;
}
function buildClock() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.72, 0.14, M("#f97316", 0.6), 0, 0, 0, [Math.PI / 2, 0, 0], 28);
  B.cyl(0.6, 0.16, M("#fff7ed", 0.7), 0, 0, 0.01, [Math.PI / 2, 0, 0], 28);
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    B.ball(0.045, M("#431407", 0.7), Math.cos(a) * 0.47, Math.sin(a) * 0.47, 0.11, [1, 1, 0.6]);
  }
  g.add(B.done());
  const hour = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.36, 0.05), M("#431407", 0.6));
  hour.geometry.translate(0, 0.14, 0); hour.position.z = 0.13; g.add(hour);
  const min = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.52, 0.05), M("#0f766e", 0.6));
  min.geometry.translate(0, 0.2, 0); min.position.z = 0.15; g.add(min);
  g.userData.hour = hour; g.userData.min = min;
  return g;
}
function buildSugar() {
  const g = new THREE.Group(); const B = new Builder();
  const pos: [number, number, number][] = [[-0.3, 0, 0], [0.05, 0, 0.1], [0.38, 0, -0.05], [-0.12, 0.34, 0.05], [0.22, 0.34, 0]];
  pos.forEach((p, i) => B.box(0.34, 0.34, 0.34, M("#ffffff", 0.85), p[0], p[1], p[2], 0.05, [0, i * 0.4, 0]));
  g.add(B.done());
  const spark: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), EM("#fde047", 1.8));
    s.userData.noInk = true; g.add(s); spark.push(s);
  }
  g.userData.spark = spark;
  return g;
}
function buildAcidDrops() {
  const g = new THREE.Group();
  const drops: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), EM("#a3e635", 1.1));
    d.scale.set(0.8, 1.35, 0.8); d.userData.noInk = true; g.add(d); drops.push(d);
  }
  g.userData.drops = drops;
  return g;
}
function buildBars() {
  const g = new THREE.Group();
  const sweetBar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1, 0.3), MB("#22c55e"));
  sweetBar.geometry.translate(0, 0.5, 0); sweetBar.position.x = -0.45; g.add(sweetBar);
  const bitterBar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1, 0.3), MB("#ef4444"));
  bitterBar.geometry.translate(0, 0.5, 0); bitterBar.position.x = 0.45; g.add(bitterBar);
  const sLab = chip(["SWEET"], 0.95, "#86efac"); sLab.position.set(-0.45, -0.42, 0.1); g.add(sLab);
  const bLab = chip(["BITTER"], 0.95, "#fca5a5"); bLab.position.set(0.45, -0.42, 0.1); g.add(bLab);
  g.userData.sweetBar = sweetBar; g.userData.bitterBar = bitterBar;
  return g;
}
function buildSun() {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.45, 20, 16), EM("#fde047", 1.5));
  core.scale.set(1, 1, 0.45); g.add(core);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2;
    const ray = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.34, 0.05), MB("#f59e0b", 0.95));
    ray.position.set(Math.cos(a) * 0.68, Math.sin(a) * 0.68, -0.05); ray.rotation.z = a - Math.PI / 2;
    ray.userData.noInk = true; g.add(ray); }
  return g;
}

const F_ = (p: Partial<Face>): Face => ({ eyes: "O", mouth: "line", brows: { ang: 0.05, height: 0.01 }, ...p });
const disgust = F_({ eyes: "chevron", mouth: "wavy", mouthOpen: 0.6, brows: { ang: -0.3, height: 0.02 } });
const blank = F_({ mouth: "o", mouthOpen: 0.55, brows: { ang: -0.22, height: 0.06 } });
const smile = F_({ mouth: "smile", mouthOpen: 0.7, brows: { ang: 0.1, height: 0.03 } });
const proud = F_({ mouth: "smile", mouthOpen: 0.55, brows: { ang: 0.16, height: 0.02 } });
const standFeet = { footR: { p: [-0.35, -1.18, 0.08] as V3, heading: 0 }, footL: { p: [0.35, -1.18, 0.08] as V3, heading: 0 } };
const POSES: Partial<Pose3>[] = [
  { handR: [0.62, 1.95, 0.55], handL: [-0.75, 0.65, 0.6], head: { turn: 0.42, tilt: 0.16 }, face: disgust },
  { handR: [1.05, 1.7, 0.6], handL: [-0.95, 1.5, 0.6], head: { turn: 0.45, tilt: -0.1 }, face: disgust },
  { handR: [1.1, 1.25, 0.65], handL: [-0.7, 0.7, 0.65], turn: 0.15, head: { turn: 0.5, tilt: 0.05 }, face: proud },
  { handR: [1.05, 1.5, 0.6], handL: [-0.8, 0.75, 0.6], head: { turn: 0.5, tilt: -0.05 }, face: blank },
  { handR: [0.95, 1.85, 0.6], handL: [-0.85, 0.8, 0.6], head: { turn: 0.45, tilt: 0.08 }, face: smile },
  { handR: [1.0, 1.35, 0.7], handL: [-0.9, 1.1, 0.65], head: { turn: 0.48, tilt: 0.02 }, face: blank },
  { handR: [0.95, 1.0, 0.65], handL: [-0.8, 0.7, 0.6], head: { turn: 0.42, tilt: 0.12 }, face: disgust },
  { handR: [1.05, 1.45, 0.65], handL: [-0.85, 0.85, 0.65], head: { turn: 0.5, tilt: -0.06 }, face: blank },
  { handR: [0.95, 1.55, 0.6], handL: [-0.95, 1.55, 0.6], head: { turn: 0.42, tilt: -0.06 }, face: smile },
  { handR: [1.05, 1.2, 0.65], handL: [-0.8, 0.75, 0.6], head: { turn: 0.48, tilt: 0.1 }, face: disgust },
  { handR: [1.1, 1.6, 0.65], handL: [-0.75, 0.8, 0.6], head: { turn: 0.45, tilt: -0.04 }, face: smile },
  { handR: [0.85, 1.8, 0.45], handL: [-0.75, 0.65, 0.6], head: { turn: 0.35, tilt: 0.1 }, face: proud },
  { handR: [1.05, 1.35, 0.65], handL: [-0.85, 0.85, 0.6], head: { turn: 0.45, tilt: 0.05 }, face: smile },
];
const BLINKS = [170, 340, 520, 700, 880, 1060, 1240, 1420, 1600, 1780];
function animPose(sc: number, F: number): Pose3 {
  const t = F / FPS;
  const pose: Pose3 = JSON.parse(JSON.stringify({ hips: [0, 0, 0], turn: 0, ...standFeet, face: smile, ...POSES[sc] }));
  const breath = Math.sin(t * 2.6);
  pose.hips[1] += breath * 0.016 + Math.abs(Math.sin(t * 2.9)) * 0.02;
  if (pose.head) { pose.head.tilt = (pose.head.tilt ?? 0) + Math.sin(t * 1.3) * 0.03;
    pose.head.turn = (pose.head.turn ?? 0) + Math.sin(t * 0.9) * 0.04; }
  pose.handR[1] += breath * 0.02 + Math.sin(F * 2.1) * 0.012;
  pose.handL[1] += breath * 0.02 + Math.sin(F * 2.3 + 1.4) * 0.012;
  pose.face.blink = Math.max(pose.face.blink ?? 0, blinkAt(F, BLINKS));
  pose.face.eyesY = Math.sin(t * 0.75) * 0.012;
  const tk = talk(F, WORDS);
  if (tk.talking) { pose.face.mouth = "talk"; pose.face.talk = tk.mouth; }
  if (sc === 0) { // recoil from the glass
    pose.hips[0] -= Math.sin(Math.min(1, sceneQ(F) * 2) * Math.PI) * 0.05;
    if (pose.head) pose.head.tilt = (pose.head.tilt ?? 0) + Math.sin(t * 3.1) * 0.05;
  }
  if (sc === 1) { pose.handR[1] += Math.sin(t * 5.2) * 0.07; pose.handL[1] += Math.cos(t * 5.2) * 0.07; }
  if (sc === 2 && pose.head) pose.head.turn = 0.5 + Math.sin(t * 6.0) * 0.16; // "no" head shake
  if (sc === 3) pose.handR[1] += Math.sin(t * 3.6) * 0.08;
  if (sc === 4) pose.handR[0] += Math.sin(t * 7.0) * 0.14; // brushing mime
  if (sc === 5) { pose.handR[1] += Math.sin(t * 4.2) * 0.07; pose.handL[1] += Math.cos(t * 4.2) * 0.07; }
  if (sc === 6) pose.hips[1] -= Math.abs(Math.sin(t * 2.2)) * 0.02;
  if (sc === 7) pose.handR[0] += Math.sin(F * 1.5) * 0.07;
  if (sc === 8) { pose.handR[1] += Math.sin(t * 3.2) * 0.07; pose.handL[1] += Math.cos(t * 3.2) * 0.07; }
  if (sc === 9 && pose.head) pose.head.tilt = (pose.head.tilt ?? 0) + Math.sin(t * 2.6) * 0.05;
  if (sc === 10) pose.handR[0] += Math.sin(t * 2.4) * 0.06;
  if (sc === 11) { pose.handR[0] = 0.85 + Math.sin(F * 1.7) * 0.08; pose.handR[1] = 1.8 + Math.cos(F * 1.7) * 0.05; }
  if (sc === 12) pose.handR[1] += Math.sin(t * 4.4) * 0.06;
  return pose;
}

/* ---------- world: painted purple bathroom-kitchen, hero left, props right ---------- */
function mountWorld(scene: THREE.Scene, gl: THREE.WebGLRenderer) {
  gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.18;
  const L = mountLights(scene, gl);
  const root = new THREE.Group(); scene.add(root);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(26, 18), MT(wallTex, 0.95));
  wall.position.set(0, 4.2, -3.4); wall.userData.noInk = true; root.add(wall);
  const warmKey = new THREE.PointLight("#ffd9a0", 18, 20, 1.6); warmKey.position.set(-1.8, 4.6, 3.4); root.add(warmKey);
  const orangeGlow = new THREE.PointLight("#fdba74", 10, 11, 1.8); orangeGlow.position.set(1.2, 3.0, 0.8); root.add(orangeGlow);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 15), MT(floorTex, 0.92));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -0.02, 1.6); floor.receiveShadow = true; floor.userData.noInk = true; root.add(floor);
  const RB = new Builder();
  RB.cyl(1.7, 0.05, M("#5b21b6", 0.95), -0.1, 0.03, 1.35, [0, 0, 0], 36);
  RB.cyl(1.3, 0.055, M("#7c3aed", 0.95), -0.1, 0.035, 1.35, [0, 0, 0], 36);
  RB.cyl(0.85, 0.06, M("#c084fc", 0.95), -0.1, 0.04, 1.35, [0, 0, 0], 36);
  RB.box(9, 0.3, 0.12, M("#e9d5ff", 0.85), 0, 0.15, -3.3, 0.02);
  for (let i = 0; i < 5; i++) {
    const x = -2.6 + i * 1.3;
    RB.cyl(0.02, 0.7 + (i % 3) * 0.25, M("#1f2937", 0.8), x, 6.1, -2.6);
    RB.ball(0.16, EM(i % 2 ? "#fde047" : "#fdba74", 1.5), x, 5.65 - (i % 3) * 0.25, -2.6);
  }
  // bathroom shelf with bottles, left-back
  RB.box(1.3, 2.6, 0.4, M("#4c1d95", 0.9), -2.42, 1.3, -2.5, 0.03);
  const bottleCols = ["#38bdf8", "#f97316", "#5eead4", "#f472b6", "#fde047", "#a3e635"];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
    const x = -2.82 + c * 0.27, y = 0.62 + r * 0.82;
    RB.cyl(0.09, 0.52, M(bottleCols[(r * 4 + c) % 6], 0.6), x, y, -2.28, [0, 0, 0], 12);
    RB.cyl(0.05, 0.14, M("#ffffff", 0.6), x, y + 0.33, -2.28, [0, 0, 0], 10);
  }
  // counter the props stand on
  RB.box(2.6, 0.18, 1.3, M("#134e4a", 0.8), 1.0, 0.92, -0.35, 0.04);
  RB.box(2.4, 0.85, 1.1, M("#0f766e", 0.85), 1.0, 0.45, -0.35, 0.04);
  RB.box(1.0, 0.55, 0.06, M("#115e59", 0.85), 0.45, 0.48, 0.22, 0.03);
  RB.box(1.0, 0.55, 0.06, M("#115e59", 0.85), 1.55, 0.48, 0.22, 0.03);
  RB.box(0.4, 0.07, 0.08, M("#fde047", 0.6), 0.45, 0.62, 0.27, 0.03);
  RB.box(0.4, 0.07, 0.08, M("#fde047", 0.6), 1.55, 0.62, 0.27, 0.03);
  root.add(RB.done());

  const juice = buildJuice(); juice.position.set(1.0, 1.02, -0.2); root.add(juice);
  const orange = buildOrange(); orange.position.set(0.95, 2.75, -0.2); root.add(orange);
  const brush = buildToothbrush(); brush.position.set(1.75, 1.95, -0.1); brush.rotation.z = 0.5; root.add(brush);
  const tube = buildTube(); tube.position.set(0.95, 2.5, -0.2); tube.rotation.z = -0.12; root.add(tube);
  const tongue = buildTongue(); tongue.position.set(0.95, 2.45, -0.15); root.add(tongue);
  const mint = buildMint(); mint.position.set(0.3, 3.3, -0.1); mint.scale.setScalar(0.9); root.add(mint);
  const clock = buildClock(); clock.position.set(1.8, 3.9, -0.6); root.add(clock);
  const sugar = buildSugar(); sugar.position.set(0.25, 1.45, 0.15); root.add(sugar);
  const acid = buildAcidDrops(); acid.position.set(1.7, 2.6, 0.1); root.add(acid);
  const bars = buildBars(); bars.position.set(0.95, 1.85, -0.1); root.add(bars);
  const sun = buildSun(); sun.position.set(-1.55, 4.75, -1.2); root.add(sun);
  const chipAt = (lines: string[], w: number, accent?: string) => {
    const c = chip(lines, w, accent); c.position.set(0.25, 5.55, -1.0); root.add(c); return c;
  };
  const sipChip = chipAt(["ONE SIP", "TURNS NASTY"], 2.5, "#fca5a5");
  const mintChip = chipAt(["NOT JUST", "THE MINT"], 2.45, "#86efac");
  const slsChip = chipAt(["FOAMING DETERGENT", "CALLED SLS"], 2.65, "#5eead4");
  const cleanChip = chipAt(["CLEANS TEETH", "CHANGES TASTE"], 2.6, "#7dd3fc");
  const shieldChip = chipAt(["STRIPS THE", "FATTY SHIELD"], 2.55, "#fde047");
  const sweetChip = chipAt(["SWEETNESS", "MUTED"], 2.45, "#86efac");
  const bitterChip = chipAt(["BITTERNESS", "EXPOSED"], 2.5, "#fca5a5");
  const acidChip = chipAt(["SUGAR +", "CITRIC ACID"], 2.5, "#bef264");
  const loudChip = chipAt(["SWEET MUTED", "BITTER LOUD"], 2.55, "#fca5a5");
  const washChip = chipAt(["SALIVA WASHES", "IT AWAY"], 2.55, "#7dd3fc");
  const loopChip = chipAt(["THE JUICE IS FINE", "TONGUE REWIRED"], 2.65, "#fdba74");
  const commentChip = chipAt(["TELL ME IN", "THE COMMENTS"], 2.5, "#7dd3fc");
  const askChip = chipAt(["BEFORE OR AFTER", "BREAKFAST?"], 2.6, "#fde047");

  inkOutline(root, { width: 0.015, min: 1.4, max: 3.6, filter: (m) => !m.userData.noInk });
  const chars = new THREE.Group(); chars.scale.setScalar(D); root.add(chars);

  const apply = (sc: number, F: number) => {
    const t = F / FPS, q = sceneQ(F);
    // juice: sweet orange -> murky bitter (sc 1,9) -> back to sweet (sc 10,11,12)
    const murk = sc === 1 ? q : sc === 9 ? 1 : sc === 0 ? 0.12 : 0;
    const lm = juice.userData.liquidMat as THREE.MeshBasicMaterial;
    lm.color.set("#f97316").lerp(new THREE.Color("#4d7c0f"), murk * 0.85);
    juice.visible = sc === 0 || sc === 1 || sc === 9 || sc === 11 || sc === 12;
    juice.position.y = 1.02 + Math.sin(t * 2.2) * 0.04;
    juice.rotation.z = sc === 1 ? Math.sin(t * 7) * 0.03 * q : 0;
    (juice.userData.bubbles as THREE.Mesh[]).forEach((b, i) => {
      const ph = (t * 0.35 + i / 10) % 1;
      b.position.set(Math.sin(i * 2.7) * 0.34, 0.25 + ph * 1.0, Math.cos(i * 2.7) * 0.3);
    });
    orange.visible = sc === 2 || sc === 8;
    if (orange.visible) { orange.rotation.y = Math.sin(t * 1.1) * 0.35;
      orange.position.set(sc === 2 ? 1.6 : 1.05, (sc === 2 ? 2.3 : 2.85) + Math.sin(t * 2.4) * 0.06, -0.2); }
    mint.visible = sc === 2;
    if (mint.visible) {
      mint.rotation.z = Math.sin(t * 1.8) * 0.12;
      const x = mint.userData.x as THREE.Group;
      const xp = sc === 2 && F >= wf("not") ? Math.min(1, (F - wf("not")) / 8) : 0;
      x.scale.setScalar(Math.max(0.001, xp)); x.visible = xp > 0;
    }
    brush.visible = sc === 0 || sc === 4 || sc === 12;
    if (brush.visible) {
      brush.position.set(sc === 4 ? 0.95 + Math.sin(t * 7) * 0.22 : 1.72, sc === 4 ? 3.05 : 2.0, -0.05);
      brush.scale.setScalar(sc === 4 ? 0.8 : 0.72);
      brush.rotation.z = sc === 4 ? 1.15 + Math.sin(t * 7) * 0.1 : 0.5;
    }
    tube.visible = sc === 3;
    if (tube.visible) {
      tube.rotation.z = -0.12 + Math.sin(t * 2.6) * 0.05;
      tube.position.y = 2.3 + Math.sin(t * 2.6) * 0.05;
      (tube.userData.foam as THREE.Mesh[]).forEach((f, i) => {
        const ph = (t * 0.5 + i / 14) % 1;
        f.position.set(Math.sin(i * 3.1) * 0.48 * ph, 1.35 + ph * 0.8, Math.cos(i * 3.1) * 0.3 * ph);
        f.scale.setScalar(0.6 + ph * 0.9);
      });
    }
    tongue.visible = (sc >= 4 && sc <= 7) || sc === 10 || sc === 11;
    if (tongue.visible) {
      tongue.position.y = (sc === 11 ? 3.15 : 2.2) + Math.sin(t * 2.0) * 0.05;
      tongue.scale.setScalar(sc === 11 ? 0.72 : 1);
      tongue.position.x = sc === 11 ? 0.35 : 0.95;
      tongue.rotation.y = Math.sin(t * 0.9) * 0.14;
      // shield: intact sc4, strips away sc5, gone sc6-8, regrows sc10-11
      const shield = tongue.userData.shield as THREE.Mesh;
      let lift = 0;
      if (sc === 5) lift = q;
      if (sc === 6 || sc === 7) lift = 1;
      if (sc === 10) lift = 1 - q;
      shield.position.y = 0.34 + lift * 1.5;
      shield.rotation.z = lift * 0.5;
      (shield.material as THREE.MeshStandardMaterial).opacity = 0.5 * (1 - lift * 0.85);
      shield.visible = lift < 0.98;
      // sweet receptors mute from sc6 on, recover sc10
      const mute = sc === 6 ? q : sc === 7 ? 1 : sc === 10 ? 1 - q : 0;
      (tongue.userData.sweet as THREE.Mesh[]).forEach((s, i) => {
        const m = s.material as THREE.MeshStandardMaterial;
        m.emissiveIntensity = 1.5 * (1 - mute * 0.85);
        m.color.set("#22c55e").lerp(new THREE.Color("#6b7280"), mute);
        s.scale.setScalar((1 - mute * 0.35) * (1 + Math.sin(t * 4 + i) * 0.06));
      });
      // bitter receptors flare from sc7 on, calm sc10
      const flare = sc === 7 ? q : sc === 10 ? 1 - q : 0;
      (tongue.userData.bitter as THREE.Mesh[]).forEach((b, i) => {
        const m = b.material as THREE.MeshStandardMaterial;
        m.emissiveIntensity = 0.55 + flare * 1.7;
        b.scale.setScalar(1 + flare * 0.45 + Math.sin(t * 5 + i * 1.3) * 0.07 * flare);
      });
    }
    sugar.visible = sc === 8;
    if (sugar.visible) (sugar.userData.spark as THREE.Mesh[]).forEach((s, i) => {
      const ph = (t * 0.8 + i / 6) % 1;
      s.position.set(-0.4 + (i % 3) * 0.4, 0.55 + ph * 0.5, 0.25);
      s.scale.setScalar(1 - ph * 0.6);
    });
    acid.visible = sc === 8 || sc === 9;
    if (acid.visible) (acid.userData.drops as THREE.Mesh[]).forEach((d, i) => {
      const ph = (t * 0.7 + i / 8) % 1;
      d.position.set(Math.sin(i * 2.2) * 0.35, 0.9 - ph * 1.5, Math.cos(i * 2.2) * 0.25);
    });
    bars.visible = sc === 9;
    if (bars.visible) {
      (bars.userData.sweetBar as THREE.Mesh).scale.y = 1.35 - q * 1.05;
      (bars.userData.bitterBar as THREE.Mesh).scale.y = 0.45 + q * 1.25;
      bars.position.x = 0.5; bars.position.y = 1.9;
      juice.position.x = 1.85; juice.scale.setScalar(0.8);
    } else { juice.position.x = 1.0; juice.scale.setScalar(1); }
    clock.visible = sc === 10;
    if (clock.visible) {
      (clock.userData.min as THREE.Mesh).rotation.z = -q * Math.PI * 4;
      (clock.userData.hour as THREE.Mesh).rotation.z = -0.6 - q * Math.PI / 3;
    }
    sun.visible = sc === 12;
    if (sun.visible) { sun.rotation.z = t * 0.25; sun.position.y = 4.75 + Math.sin(t * 2.0) * 0.07; }
    sipChip.visible = sc === 1;
    mintChip.visible = sc === 2;
    slsChip.visible = sc === 3;
    cleanChip.visible = sc === 4;
    shieldChip.visible = sc === 5;
    sweetChip.visible = sc === 6;
    bitterChip.visible = sc === 7;
    acidChip.visible = sc === 8;
    loudChip.visible = sc === 9;
    washChip.visible = sc === 10;
    loopChip.visible = sc === 11;
    askChip.visible = sc === 12 && F < wf("Tell");
    commentChip.visible = sc === 12 && F >= wf("Tell");
    if (commentChip.visible) commentChip.scale.setScalar(0.92 + Math.sin(t * 3.4) * 0.04);
  };
  return {
    root, chars, apply,
    load: async () => { await L.load(skyUrls(staticFile)); },
    update: (sc: number, cam: THREE.PerspectiveCamera) => {
      const e = L.blend("afternoon", "afternoon", 0);
      e.character.color = "#ffe0bd"; e.character.ambient = "#e8c39a";
      L.light.fit(cam, 40, 26); scene.userData.camera = cam;
      INK.color.set("#1d1030");
      return e;
    },
    siteLight: (group: THREE.Object3D, e: { character: { color: string; ambient: string } }) =>
      applySiteLight(group, { color: e.character.color, ambient: e.character.ambient, lamps: [] }),
  };
}

type Cam = { pos: V3; target: V3; fov: number };
const CAMS: Cam[] = Array.from({ length: 13 }, (_, i) => ({
  pos: [0.12 + (i % 3) * 0.05, 3.12, 7.15 - (i % 2) * 0.18] as V3,
  target: [0, 2.5, -0.8] as V3, fov: 60,
}));
const PUNCH: [string, number][] = [["bitter", 0], ["nasty", 0], ["mint", 0], ["SLS", 0],
  ["buds", 0], ["strips", 0], ["sweetness", 0], ["bitterness", 0], ["acid", 0],
  ["muted", 0], ["saliva", 0], ["rewired", 0], ["breakfast", 0]];
const punchAt = (F: number) => { let v = 0; for (const [w, k] of PUNCH) { const d = F - wf(w, k);
  if (d >= 0 && d < 26) v = Math.max(v, Math.sin(Math.min(1, d / 26) * Math.PI) * 3.0); } return v; };
const camAt = (F: number): Cam => {
  const sc = sceneOf(F), q = sceneQ(F), e = q * q * (3 - 2 * q), c = CAMS[sc];
  const dir = new THREE.Vector3(c.pos[0] - c.target[0], c.pos[1] - c.target[1], c.pos[2] - c.target[2]).normalize();
  const pan = (sc % 2 ? -1 : 1) * 0.14;
  let a: V3 = [c.pos[0] + dir.x * 0.5 + pan, c.pos[1] + dir.y * 0.5 + 0.12, c.pos[2] + dir.z * 0.5];
  let b: V3 = [c.pos[0] - dir.x * 0.28 - pan * 0.35, c.pos[1] - dir.y * 0.28 - 0.03, c.pos[2] - dir.z * 0.28];
  if (sc === 0) a = [...CAMS[0].pos] as V3;
  if (sc === 12) { a = b; b = [...CAMS[0].pos] as V3; }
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
  return { pos: [-1.12, 1.24 + bob, 0.05], scale: 1.78 };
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
        <div style={{ fontSize: 80, whiteSpace: "nowrap" }}>YOUR TOOTHPASTE</div>
        <div style={{ fontSize: 80, whiteSpace: "nowrap" }}>RUINED THIS <span style={{ color: "#c084fc" }}>JUICE</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#312e81" }}>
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
