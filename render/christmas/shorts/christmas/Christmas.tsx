// PaperD Films Survival Week 19 · "Avalanche Coming? Run Sideways, Then Swim."
// Utah Avalanche Center guidance: sideways to edge + shout; grab tree/rock
// only fast; caught = SWIM hard while snow moves (body ~3x denser than
// debris); AIR POCKET only as snow slows, hand up; stopped debris = concrete,
// partners dig with beacon/probe/shovel; forecast+training+gear first, no
// gear = no backcountry. Swim/air-pocket TARTIB har chip mein saaf hai.
// Character FINAL lock: gol face + wahi torso, patli kaali lakir tangen/baazu,
// chhote haath 0.48, ski jacket + cap helmet jaisi topi. Hero LEFT, barf/props
// RIGHT saaf faasla, mixup bilkul nahi (Ali Bear reject sabak).
// Background safed-neela pahar (purple nahi), caption Style 8, hook 5s,
// camera continuously TEZ subject par, asal character movement har scene.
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
const STARTS = ["An avalanche is", "The snow is faster", "Your first move is sideways",
  "Shout as you go", "If a tree or rock", "Wait too long",
  "Caught in the flow", "Your body is about", "Fight to stay on top",
  "In one Utah Avalanche", "Then as the snow finally slows",
  "Push one hand upward", "When the debris stops",
  "Your partners dig you out", "Nine in ten avalanche",
  "No beacon no shovel", "Sideways first",
  "Would you run downhill"].map(seqF);
export const BOUNDS = [0, ...STARTS.slice(1).map((f) => Math.max(1, f - 5)), FRAMES];
const NSC = 18;
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < NSC; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };
const ease = (q: number) => q * q * (3 - 2 * q);

const skierStyle: Style3 = {
  stripeA: "#b91c1c", stripeB: "#dc2626", bandana: "#b91c1c", dots: "#ffffff",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  hat: { t: "cap", color: "#0f766e", visor: "#134e4a", band: "#facc15" },
  hair: { color: "#2b1c10", theta: 0.9, amp: 0.02, spikes: 2, tufts: 0, vol: 0.015 },
  clothes: [
    { t: "plain", color: "#dc2626" },
    { t: "band", s0: 0.5, s1: 0.58, color: "#facc15" },
    { t: "buttons", ang: 0.3, s0: 0.28, s1: 0.92, n: 3, r: 0.035, color: "#e5e7eb" },
  ],
};

function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// safed-neela pahar: aasmaan, barf wali chotiyan, kinaron par pine, darmiyan saaf
const wallTex = tex(1024, 1024, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 1024);
  gr.addColorStop(0, "#38bdf8"); gr.addColorStop(0.55, "#bae6fd"); gr.addColorStop(1, "#e0f2fe");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = "#fef08a"; g.beginPath(); g.arc(120, 130, 54, 0, 7); g.fill();
  const peak = (x: number, w: number, h: number, col: string) => {
    g.fillStyle = col; g.beginPath(); g.moveTo(x - w / 2, 1024); g.lineTo(x, 1024 - h); g.lineTo(x + w / 2, 1024); g.closePath(); g.fill();
    g.fillStyle = "#ffffff"; g.beginPath(); g.moveTo(x - w * 0.16, 1024 - h * 0.68); g.lineTo(x, 1024 - h); g.lineTo(x + w * 0.16, 1024 - h * 0.68);
    g.lineTo(x + w * 0.05, 1024 - h * 0.6); g.lineTo(x, 1024 - h * 0.66); g.lineTo(x - w * 0.06, 1024 - h * 0.6); g.closePath(); g.fill();
  };
  peak(210, 640, 620, "#7dd3fc"); peak(820, 700, 700, "#60a5fa"); peak(520, 520, 460, "#93c5fd");
  const pine = (x: number, h: number, col: string) => {
    g.fillStyle = "#4a2f18"; g.fillRect(x - 9, 1024 - h * 0.22, 18, h * 0.22);
    g.fillStyle = col;
    for (let k = 0; k < 3; k++) {
      const w = h * (0.42 - k * 0.1), y = 1024 - h * 0.18 - k * h * 0.26;
      g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x + w / 2, y); g.lineTo(x, y - h * 0.34); g.closePath(); g.fill();
    }
    g.fillStyle = "rgba(255,255,255,0.85)"; g.beginPath(); g.arc(x, 1024 - h * 0.98, 16, 0, 7); g.fill();
  };
  pine(60, 520, "#0f766e"); pine(965, 560, "#0f766e"); pine(880, 400, "#115e59");
});
const floorTex = tex(1024, 512, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.45, "#dbeafe"); gr.addColorStop(1, "#3b82c4");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
  g.fillStyle = "rgba(125,211,252,0.5)";
  for (let i = 0; i < 90; i++) { g.beginPath(); g.ellipse((i * 173) % 1024, (i * 97) % 300, 60, 14, 0, 0, 7); g.fill(); }
  g.strokeStyle = "rgba(37,99,235,0.35)"; g.lineWidth = 7;
  for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(0, 60 + i * 70); g.lineTo(1024, 10 + i * 70); g.stroke(); }
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(2, 1);
const chipTex = (lines: string[], accent = "#fde047") => tex(640, 320, (g) => {
  g.clearRect(0, 0, 640, 320);
  g.beginPath(); g.roundRect(14, 14, 612, 292, 46);
  g.fillStyle = "rgba(8,47,73,0.96)"; g.fill();
  g.lineWidth = 12; g.strokeStyle = "#f59e0b"; g.stroke();
  g.textAlign = "center";
  const n = lines.length;
  lines.forEach((ln, i) => {
    let size = ln.length > 17 ? 44 : ln.length > 14 ? 52 : ln.length > 11 ? 62 : ln.length > 8 ? 76 : 100;
    g.font = `900 ${size}px Arial`;
    const tw = g.measureText(ln).width;
    if (tw > 556) { size = Math.floor(size * 556 / tw); g.font = `900 ${size}px Arial`; }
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

/* ---------- props: barf lehar / darakht / gear — sab RIGHT, hero se alag ---------- */
function buildSnowWave() {
  const g = new THREE.Group(); const B = new Builder();
  const snow = M("#ffffff", 0.95), shade = M("#bfdbfe", 0.95);
  const balls: [number, number, number, number][] = [
    [0, 0.55, 0, 0.95], [0.85, 0.7, -0.1, 0.8], [-0.8, 0.45, 0.05, 0.7],
    [0.35, 1.25, 0, 0.75], [-0.35, 1.05, -0.05, 0.6], [1.1, 1.3, -0.15, 0.55],
    [0.1, 1.75, -0.05, 0.5], [1.35, 0.4, 0.1, 0.55], [-1.15, 0.3, 0.1, 0.5],
  ];
  balls.forEach(([x, y, z, r], i) => B.ball(r, i % 3 === 2 ? shade : snow, x, y, z, [1.15, 0.85, 0.8]));
  B.ball(0.34, shade, -0.55, 1.5, 0.3, [1, 0.7, 0.6]);
  B.ball(0.26, snow, 0.75, 1.95, 0.2, [1, 0.8, 0.6]);
  g.add(B.done()); return g;
}
function buildPine() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.17, 1.5, M("#4a2f18", 0.9), 0, 0.75, 0, [0, 0, 0], 12);
  B.ball(0.85, M("#0f766e", 0.9), 0, 2.05, 0, [1, 1.25, 0.85]);
  B.ball(0.62, M("#14b8a6", 0.9), 0, 2.85, 0, [1, 1.2, 0.85]);
  B.ball(0.4, M("#ffffff", 0.95), 0, 3.45, 0, [1, 0.7, 0.8]); // barf topi
  B.ball(0.55, M("#ffffff", 0.95), 0.55, 0.22, 0.25, [1.2, 0.5, 0.8]);
  g.add(B.done()); return g;
}
function buildArrow(color: string) {
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.7, 0.18, 0.08, EM(color, 0.9), -0.2, 0, 0, 0.05);
  B.box(0.58, 0.58, 0.08, EM(color, 0.9), 0.85, 0, 0, 0.05, [0, 0, Math.PI / 4]);
  g.add(B.done()); return g;
}
function buildAirbag() {
  const g = new THREE.Group(); const B = new Builder();
  B.ball(0.85, M("#f97316", 0.55), 0, 1.35, 0, [1, 1.25, 0.75]);
  B.ball(0.6, M("#fb923c", 0.55), 0.15, 2.15, 0.1, [1, 1, 0.7]);
  B.box(0.14, 1.5, 0.06, M("#111827", 0.6), -0.3, 1.3, 0.55, 0.03);
  B.box(0.14, 1.5, 0.06, M("#111827", 0.6), 0.35, 1.3, 0.55, 0.03);
  B.ball(0.16, EM("#facc15", 0.9), 0, 0.55, 0.5);
  g.add(B.done()); return g;
}
function buildBubble() { // air pocket: saaf hawa ka gola, hero se alag RIGHT
  const g = new THREE.Group(); const B = new Builder();
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.95, 28, 20),
    new THREE.MeshBasicMaterial({ color: "#7dd3fc", transparent: true, opacity: 0.34, depthWrite: false }));
  shell.position.y = 1.45; shell.userData.noInk = true; g.add(shell);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.055, 10, 44), EM("#38bdf8", 0.9));
  ring.position.y = 1.45; g.add(ring);
  B.ball(0.3, M("#ffffff", 0.9), -0.3, 1.75, 0.35, [1, 0.8, 0.6]);
  B.ball(0.2, M("#ffffff", 0.9), 0.35, 1.25, 0.4, [1, 0.8, 0.6]);
  B.ball(0.16, EM("#fde68a", 1.0), 0, 1.45, 0.55); // saans ki roshni
  g.add(B.done()); return g;
}
function buildConcrete() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(2.0, 1.7, 0.9, M("#dbeafe", 0.95), 0, 1.15, 0, 0.18);
  B.box(2.05, 0.35, 0.95, M("#93c5fd", 0.95), 0, 0.35, 0, 0.1);
  B.box(0.09, 1.1, 0.05, M("#64748b", 0.8), -0.4, 1.25, 0.48, 0.02, [0, 0, 0.35]); // daraar
  B.box(0.09, 0.8, 0.05, M("#64748b", 0.8), 0.45, 1.05, 0.48, 0.02, [0, 0, -0.5]);
  B.ball(0.34, M("#ffffff", 0.95), -0.7, 2.1, 0.1, [1.2, 0.6, 0.8]);
  B.ball(0.28, M("#ffffff", 0.95), 0.65, 2.12, 0, [1.2, 0.6, 0.8]);
  g.add(B.done()); return g;
}
function buildBeacon() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(0.78, 1.15, 0.22, M("#f97316", 0.5), 0, 0.85, 0, 0.12);
  B.box(0.56, 0.44, 0.05, EM("#22c55e", 0.8), 0, 1.12, 0.13, 0.04);
  B.ball(0.11, M("#111827", 0.5), 0, 0.55, 0.14);
  B.cyl(0.035, 0.85, M("#111827", 0.5), 0.3, 1.85, 0, [0, 0, -0.18], 8);
  B.ball(0.09, EM("#ef4444", 1.4), 0.38, 2.28, 0);
  g.add(B.done()); return g;
}
function buildShovel() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.06, 1.7, M("#9ca3af", 0.45), 0, 1.45, 0, [0, 0, 0], 10);
  B.box(0.42, 0.12, 0.1, M("#111827", 0.6), 0, 2.36, 0, 0.04);
  B.box(0.72, 0.85, 0.12, M("#2563eb", 0.5), 0, 0.42, 0.05, 0.14);
  B.box(0.56, 0.2, 0.05, M("#93c5fd", 0.5), 0, 0.72, 0.13, 0.04);
  g.add(B.done()); return g;
}
function buildProbe() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.045, 2.5, M("#facc15", 0.45), 0, 1.35, 0, [0, 0, 0.12], 10);
  B.ball(0.1, M("#111827", 0.5), -0.16, 2.62, 0);
  B.cyl(0.02, 0.4, M("#6b7280", 0.4), 0.18, 0.02, 0, [0, 0, 0.12], 8);
  g.add(B.done()); return g;
}
function buildChart() { // forecast board
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.7, 1.35, 0.1, M("#ffffff", 0.7), 0, 1.35, 0, 0.06);
  const cols = ["#22c55e", "#facc15", "#f97316", "#dc2626"];
  cols.forEach((c, i) => B.box(0.28, 0.35 + i * 0.22, 0.05, EM(c, 0.7), -0.55 + i * 0.37, 0.95 + i * 0.11, 0.08, 0.03));
  B.box(1.45, 0.09, 0.05, M("#111827", 0.6), 0, 0.72, 0.08, 0.02);
  g.add(B.done()); return g;
}
function buildStone() {
  const g = new THREE.Group(); const B = new Builder();
  B.ball(0.55, M("#6b7280", 0.9), 0, 1.15, 0, [1.1, 0.9, 0.85]);
  B.ball(0.3, M("#9ca3af", 0.9), -0.2, 1.35, 0.3, [1, 0.8, 0.6]);
  B.ball(0.85, M("#ffffff", 0.95), 0, 0.35, -0.1, [1.5, 0.55, 0.9]); // barf ka dher neeche
  g.add(B.done()); return g;
}

const F_ = (p: Partial<Face>): Face => ({ eyes: "O", mouth: "line", brows: { ang: 0.05, height: 0.01 }, ...p });
const panic = F_({ mouth: "o", mouthOpen: 0.85, brows: { ang: -0.32, height: 0.09 } });
const smile = F_({ mouth: "smile", mouthOpen: 0.7, brows: { ang: 0.1, height: 0.03 } });
const proud = F_({ mouth: "smile", mouthOpen: 0.55, brows: { ang: 0.16, height: 0.02 } });
const stern = F_({ mouth: "teeth", brows: { ang: 0.34, height: -0.02 } });
const calm = F_({ mouth: "smile", mouthOpen: 0.35, brows: { ang: 0.06, height: 0.02 } });
const standFeet = { footR: { p: [-0.35, -1.18, 0.08] as V3, heading: 0 }, footL: { p: [0.35, -1.18, 0.08] as V3, heading: 0 } };
const HPOSES: Partial<Pose3>[] = [
  { handR: [1.15, 1.6, 0.6], handL: [-0.85, 1.2, 0.6], head: { turn: 0.5, tilt: 0.14 }, face: panic },   // 0 hook
  { handR: [1.1, 1.75, 0.62], handL: [-0.9, 1.5, 0.62], head: { turn: 0.45, tilt: 0.08 }, face: stern },  // 1 snow faster
  { handR: [1.3, 1.45, 0.62], handL: [-0.7, 1.05, 0.6], head: { turn: 0.5, tilt: 0.06 }, face: proud },   // 2 sideways
  { handR: [0.75, 2.15, 0.62], handL: [-0.85, 1.6, 0.62], head: { turn: 0.35, tilt: 0.05 }, face: panic },// 3 shout
  { handR: [1.25, 1.8, 0.62], handL: [0.55, 1.55, 0.62], head: { turn: 0.5, tilt: 0.08 }, face: stern },  // 4 grab fast
  { handR: [1.15, 1.5, 0.62], handL: [-0.8, 1.15, 0.6], head: { turn: 0.5, tilt: 0.1 }, face: panic },    // 5 tree breaks
  { handR: [1.15, 1.95, 0.62], handL: [-0.95, 1.55, 0.62], head: { turn: 0.4, tilt: 0.05 }, face: stern },// 6 swim hard
  { handR: [1.15, 1.9, 0.62], handL: [-0.95, 1.5, 0.62], head: { turn: 0.45, tilt: 0.06 }, face: panic }, // 7 denser sink
  { handR: [1.1, 2.0, 0.62], handL: [-0.9, 1.65, 0.62], head: { turn: 0.35, tilt: 0.03 }, face: stern },  // 8 head up
  { handR: [1.2, 1.45, 0.62], handL: [-0.75, 1.1, 0.6], head: { turn: 0.5, tilt: 0.06 }, face: proud },   // 9 airbag
  { handR: [0.62, 2.0, 0.66], handL: [-0.45, 2.0, 0.66], head: { turn: 0.3, tilt: 0.04 }, face: calm },   // 10 air pocket (haath munh saamne)
  { handR: [0.95, 2.55, 0.6], handL: [-0.7, 1.1, 0.6], head: { turn: 0.35, tilt: 0.03 }, face: proud },   // 11 hand up
  { handR: [0.75, 1.15, 0.62], handL: [-0.75, 1.15, 0.62], head: { turn: 0.4, tilt: 0.05 }, face: calm },  // 12 concrete still
  { handR: [1.25, 1.45, 0.62], handL: [-0.7, 1.05, 0.6], head: { turn: 0.5, tilt: 0.06 }, face: proud },  // 13 partners dig
  { handR: [1.2, 1.7, 0.62], handL: [-0.8, 1.25, 0.6], head: { turn: 0.45, tilt: 0.05 }, face: proud },   // 14 real rule
  { handR: [1.1, 1.8, 0.62], handL: [-0.9, 1.6, 0.62], head: { turn: 0.4, tilt: 0.05 }, face: stern },    // 15 no gear
  { handR: [1.15, 1.85, 0.62], handL: [-0.85, 1.3, 0.6], head: { turn: 0.4, tilt: 0.04 }, face: proud },  // 16 recap
  { handR: [1.0, 1.95, 0.58], handL: [-0.72, 0.62, 0.62], head: { turn: 0.3, tilt: 0.03 }, face: smile }, // 17 comment
];
const BLINKS = [109, 185, 280, 385, 490, 603, 705, 790, 889, 982, 1083, 1186, 1274, 1380, 1476, 1564, 1666, 1779, 1863, 1965, 2077, 2187, 2280, 2393, 2498]; // natural blink every 2.5-3.8s (Ali 26 Dec)
function heroPose(sc: number, F: number): Pose3 {
  const t = F / FPS;
  const pose: Pose3 = JSON.parse(JSON.stringify({ hips: [0, 0, 0], turn: 0, ...standFeet, face: smile, ...HPOSES[sc] }));
  const breath = Math.sin(t * 2.6);
  pose.hips[1] += breath * 0.016 + Math.abs(Math.sin(t * 3.4)) * 0.025;
  if (pose.head) { pose.head.hatY = 0.22; pose.head.tilt = (pose.head.tilt ?? 0) + Math.sin(t * 1.7) * 0.03;
    pose.head.turn = (pose.head.turn ?? 0) + Math.sin(t * 1.2) * 0.045; }
  pose.handL[1] += breath * 0.02 + Math.sin(F * 2.6 + 1.4) * 0.015;
  pose.handR[1] += Math.sin(F * 2.9) * 0.015;
  pose.face.blink = Math.max(pose.face.blink ?? 0, blinkAt(F, BLINKS));
  pose.face.eyesY = Math.sin(t * 0.9) * 0.012;
  const tk = talk(F, WORDS);
  if (tk.talking) { pose.face.mouth = "talk"; pose.face.talk = tk.mouth; }
  if (sc === 0 || sc === 1 || sc === 5) { // bhaagne/ghabrahat ki tez harkat
    pose.hips[1] += Math.abs(Math.sin(t * 7.2)) * 0.055;
    pose.handR[0] += Math.sin(t * 7.2) * 0.18; pose.handL[0] -= Math.sin(t * 7.2) * 0.18;
    pose.footR.p[1] += Math.max(0, Math.sin(t * 7.2)) * 0.22;
    pose.footL.p[1] += Math.max(0, -Math.sin(t * 7.2)) * 0.22;
  }
  if (sc === 2) { // side ki taraf ishara + qadam
    pose.handR[0] = 1.3 + Math.sin(t * 4.2) * 0.14;
    pose.hips[0] += Math.sin(t * 2.4) * 0.05;
    pose.footR.p[0] += Math.sin(t * 4.8) * 0.14;
  }
  if (sc === 3) { pose.handR[1] = 2.15 + Math.sin(t * 6.0) * 0.07;
    if (pose.head) pose.head.turn += Math.sin(t * 3.4) * 0.16; }
  if (sc === 4) { pose.handR[0] += Math.sin(F * 3.0) * 0.05; pose.lean = [0.14, 0]; }
  if ([6, 7, 8].includes(sc)) { // SWIM: baazu gol ghumte, asal harkat
    const a = t * 6.4;
    pose.handR = [0.95 + Math.cos(a) * 0.42, 1.85 + Math.sin(a) * 0.42, 0.62];
    pose.handL = [-0.75 + Math.cos(a + Math.PI) * 0.42, 1.6 + Math.sin(a + Math.PI) * 0.42, 0.62];
    pose.hips[1] += Math.sin(a * 0.5) * 0.04; pose.lean = [0.1, 0];
    pose.footR.p[1] += Math.max(0, Math.sin(a)) * 0.16;
    pose.footL.p[1] += Math.max(0, -Math.sin(a)) * 0.16;
  }
  if (sc === 9) { pose.handR[0] = 1.2 + Math.sin(t * 3.6) * 0.13; }
  if (sc === 10) { // air pocket: haath munh ke saamne chhoti jagah banate
    pose.handR = [0.62 + Math.sin(t * 3.8) * 0.1, 2.0 + Math.cos(t * 3.8) * 0.08, 0.66];
    pose.handL = [-0.45 - Math.sin(t * 3.8) * 0.1, 2.0 - Math.cos(t * 3.8) * 0.08, 0.66];
  }
  if (sc === 11) { pose.handR[1] = 2.55 + Math.sin(t * 4.4) * 0.09;
    pose.handR[0] = 0.95 + Math.cos(t * 4.4) * 0.08; }
  if (sc === 12) { pose.hips[1] -= Math.abs(Math.sin(t * 2.0)) * 0.012; } // jama hua, sirf saans
  if (sc === 13 || sc === 14) { pose.handR[0] = 1.22 + Math.sin(t * 3.4) * 0.13; }
  if (sc === 15) { pose.handR[0] += Math.sin(F * 2.3) * 0.16; pose.handL[0] += Math.cos(F * 2.3) * 0.16;
    if (pose.head) pose.head.turn += Math.sin(t * 5.0) * 0.13; }
  if (sc === 16) { const k = Math.floor(t * 2.2) % 3;
    pose.handR = [1.05 + (k % 2) * 0.18, 1.9 - Math.floor(k / 2) * 0.22, 0.62]; }
  if (sc === 17) { pose.handR[0] = 1.0 + Math.sin(F * 2.2) * 0.2;
    pose.handR[1] = 1.97 + Math.cos(F * 2.2) * 0.08;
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
  // horizontal rang-bandiyan topic rang par (safed-neela pahar, narangi strip, purple nahi)
  // wall z=-3.6 hai, is liye bandiyan us ke aage -3.52/-3.53 par
  flat(28,0.42,"#f97316",0,7.8,-3.52);
  flat(28,1.5,"#60a5fa",0,4.9,-3.53,0,0.45);
  flat(28,0.9,"#2563eb",0,2.15,-3.53,0,0.35);
  // converging zameen lakeerein subject/vanishing point ki taraf
  for (const sx of [-2.6,-1.3,0,1.3,2.6]) {
    const len=7.5, ang=Math.atan2(-sx,7.5);
    const m=new THREE.Mesh(new THREE.BoxGeometry(0.07,0.02,len),
      new THREE.MeshBasicMaterial({color:"#2563eb",transparent:true,opacity:0.32,depthWrite:false}));
    m.position.set(sx*0.62,0.015,0.4); m.rotation.y=ang; m.userData.noInk=true; g.add(m);
  }
  // kata hua foreground prop: barf ka kinara neeche-right se kata, teela zameen se juda, saaya right
  const fg=new THREE.Group(); fg.name="bgFg";
  for (const [mx,my,mr,mc] of [[1.5,-0.04,0.58,"#dbeafe"],[2.15,0.04,0.85,"#ffffff"],[3.0,0.14,1.05,"#eff6ff"],[2.6,0.34,0.62,"#ffffff"]] as const) {
    const mound=new THREE.Mesh(new THREE.SphereGeometry(mr,20,14),M(mc,0.95));
    mound.position.set(mx,my,2.3); mound.scale.set(1.3,0.46,0.85); fg.add(mound);
  }
  for (const [sx2,sy2] of [[1.95,0.42],[2.55,0.58],[3.2,0.5]] as const) {
    const spark=new THREE.Mesh(new THREE.SphereGeometry(0.07,10,8),EM("#ffffff",0.9));
    spark.position.set(sx2,sy2,2.55); fg.add(spark);
  }
  const sh=new THREE.Mesh(new THREE.CircleGeometry(1.5,28),
    new THREE.MeshBasicMaterial({color:"#2563eb",transparent:true,opacity:0.25,depthWrite:false}));
  sh.rotation.x=-Math.PI/2; sh.scale.set(1.25,0.22,1); sh.position.set(2.6,0.02,2.45); sh.userData.noInk=true; fg.add(sh);
  g.add(fg);
  return g;
}


/* ---- Topic VFX (Ali 27 Dec): barf ka badal + girti barf ---- */
function buildTopicVfx() {
  const g = new THREE.Group(); const puffs: THREE.Mesh[] = []; const flakes: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.3 + (i % 4) * 0.1, 14, 10),
      new THREE.MeshStandardMaterial({ color: i % 3 ? "#ffffff" : "#dbeafe", transparent: true, opacity: 0.72, roughness: 1 }));
    m.scale.set(1.25, 0.78, 0.8); m.userData.noInk = true; g.add(m); puffs.push(m);
  }
  for (let i = 0; i < 22; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.045 + (i % 3) * 0.018, 8, 6), EM("#ffffff", 0.75));
    m.userData.noInk = true; g.add(m); flakes.push(m);
  }
  g.visible = false; return { g, puffs, flakes };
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
  const topicVfx = buildTopicVfx(); root.add(topicVfx.g);
  const wave = buildSnowWave(); root.add(wave);
  const pine = buildPine(); root.add(pine);
  const arrowSide = buildArrow("#22c55e"); arrowSide.position.set(1.45, 3.7, -0.6); root.add(arrowSide);
  const arrowDown = buildArrow("#dc2626"); arrowDown.position.set(1.45, 3.7, -0.6); root.add(arrowDown);
  const airbag = buildAirbag(); root.add(airbag);
  const bubble = buildBubble(); root.add(bubble);
  const concrete = buildConcrete(); root.add(concrete);
  const beacon = buildBeacon(); root.add(beacon);
  const shovel = buildShovel(); root.add(shovel);
  const probe = buildProbe(); root.add(probe);
  const chart = buildChart(); root.add(chart);
  const stone = buildStone(); root.add(stone);

  const chipAt = (lines2: string[], w: number, accent?: string) => {
    const c = chip(lines2, w, accent); c.position.set(0.1, 5.42, 0.25); root.add(c); return c;
  };
  const chips: Record<string, THREE.Mesh> = {
    faster: chipAt(["SNOW IS FASTER", "THAN YOU"], 3.0, "#fca5a5"),
    sideways: chipAt(["MOVE SIDEWAYS", "TOWARD THE EDGE"], 3.1, "#a3e635"),
    shout: chipAt(["SHOUT!", "PARTNERS MUST SEE YOU"], 3.2, "#fde047"),
    grab: chipAt(["GRAB A TREE / ROCK", "ONLY IF IT IS FAST"], 3.3, "#a3e635"),
    breaks: chipAt(["TOO LATE?", "THE TREE BREAKS YOU"], 3.2, "#fca5a5"),
    swim: chipAt(["AIRBAG FIRST · SWIM HARD", "WHILE SNOW MOVES"], 3.4, "#a3e635"),
    denser: chipAt(["YOU ARE 3x DENSER", "STOP = YOU SINK"], 3.2, "#fca5a5"),
    headup: chipAt(["HEAD UP · CLAW", "STAY ON TOP"], 3.1, "#a3e635"),
    airbag: chipAt(["UTAH ACCOUNT: SWAM HARD", "BURIED ONLY TO WAIST"], 3.4, "#a3e635"),
    pocket: chipAt(["SNOW SLOWING?", "NOW: AIR POCKET"], 3.2, "#7dd3fc"),
    handup: chipAt(["ONE HAND UP", "AIR = YOUR LIFELINE"], 3.2, "#7dd3fc"),
    concrete: chipAt(["IT SETS LIKE CONCRETE", "YOU CANNOT DIG OUT"], 3.4, "#fca5a5"),
    partners: chipAt(["PARTNERS DIG YOU OUT", "BEACON · PROBE · SHOVEL"], 3.4, "#a3e635"),
    rule: chipAt(["9 IN 10: FORECAST", "TRAINING · GEAR FIRST"], 3.3, "#fde047"),
    nogear: chipAt(["NO GEAR?", "NO BACKCOUNTRY"], 3.0, "#fca5a5"),
    recap: chipAt(["SIDEWAYS · SWIM", "AIR POCKET LAST"], 3.2, "#a3e635"),
    question: chipAt(["DOWNHILL, OR", "SIDEWAYS?"], 2.9, "#fde047"),
  };
  const xIcon = icon("x", 1.2); root.add(xIcon);
  const tickIcon = icon("tick", 1.2); root.add(tickIcon);
  const chars = new THREE.Group(); chars.scale.setScalar(D); root.add(chars);

  const apply = (sc: number, F: number) => {
    const t = F / FPS, q = sceneQ(F);
    // BARF LEHAR: right alag, hero tak kabhi nahi aati (mixup nahi)
    const waveScenes = [0, 1, 5, 6, 8, 17];
    wave.visible = waveScenes.includes(sc);
    if (wave.visible) {
      const rush = [0, 1, 5].includes(sc) ? Math.sin(Math.min(1, q * 1.3) * Math.PI) * 0.35 : 0;
      wave.scale.setScalar(1.05);
      wave.position.set(1.72 - rush, 0.55 + Math.abs(Math.sin(t * 3.4)) * 0.05, -0.45);
      wave.rotation.z = Math.sin(t * 2.6) * 0.03;
    }
    // TOPIC VFX: barf badal lehar ke gird phailta, barf girti hai
    topicVfx.g.visible = [0, 1, 5, 6, 7, 17].includes(sc);
    if (topicVfx.g.visible) {
      topicVfx.puffs.forEach((m, i) => {
        const ph = (t * 0.55 + i * 0.083) % 1;
        m.position.set(1.05 + (i % 6) * 0.34 - ph * 0.55, 0.75 + Math.floor(i / 6) * 0.85 + ph * 0.65, 0.28 + (i % 3) * 0.16);
        m.scale.set(1.25 + ph * 0.9, 0.78 + ph * 0.55, 0.8);
        (m.material as THREE.MeshStandardMaterial).opacity = 0.72 * (1 - ph * 0.75);
      });
      topicVfx.flakes.forEach((m, i) => {
        const ph = (t * 0.42 + i * 0.045) % 1;
        m.position.set(0.55 + (i % 8) * 0.3 + Math.sin(t * 1.8 + i) * 0.14, 3.9 - ph * 3.3, 0.45 + (i % 3) * 0.2);
      });
    }
    pine.visible = [3, 4, 5].includes(sc);
    if (pine.visible) { pine.scale.setScalar(0.95); pine.position.set(1.78, 0.5, -0.5);
      pine.rotation.z = sc === 5 ? Math.sin(t * 9.0) * 0.035 : Math.sin(t * 2.2) * 0.012; }
    arrowSide.visible = sc === 2 || sc === 16;
    if (arrowSide.visible) arrowSide.position.x = 1.45 + Math.sin(t * 4.0) * 0.14;
    arrowDown.visible = sc === 0 || sc === 1;
    if (arrowDown.visible) { arrowDown.rotation.z = -0.9; arrowDown.position.y = 3.7 + Math.sin(t * 5.0) * 0.08; }
    airbag.visible = sc === 6;
    if (airbag.visible) { const s = 0.55 + ease(Math.min(1, q * 2.2)) * 0.55;
      airbag.scale.setScalar(s); airbag.position.set(1.72, 0.5, -0.4); }
    bubble.visible = sc === 10 || sc === 11 || sc === 16;
    if (bubble.visible) { bubble.scale.setScalar(sc === 16 ? 0.8 : 1.0);
      bubble.position.set(1.72, 0.85 + Math.sin(t * 2.8) * 0.06, -0.4); }
    concrete.visible = sc === 12 || sc === 9;
    if (concrete.visible) { concrete.scale.setScalar(sc === 9 ? 0.72 : 1.0); concrete.position.set(1.72, sc === 9 ? 0.28 : 0.5, -0.45); }
    // gear: 13/14/15 mein teeno right taraf alag alag khade
    const gearScenes = [13, 14, 15];
    beacon.visible = gearScenes.includes(sc);
    shovel.visible = gearScenes.includes(sc);
    probe.visible = gearScenes.includes(sc);
    if (gearScenes.includes(sc)) {
      beacon.scale.setScalar(0.92); beacon.position.set(0.78, 0.55 + Math.abs(Math.sin(t * 3.2)) * 0.04, -0.45);
      shovel.scale.setScalar(0.92); shovel.position.set(1.72, 0.5 + (sc === 13 ? Math.abs(Math.sin(t * 5.2)) * 0.12 : 0), -0.45);
      shovel.rotation.z = sc === 13 ? Math.sin(t * 5.2) * 0.14 : 0;
      probe.scale.setScalar(0.92); probe.position.set(2.32, 0.5, -0.5);
    }
    chart.visible = sc === 14;
    if (chart.visible) { chart.scale.setScalar(0.55); chart.position.set(1.9, 3.62, -0.8); }
    stone.visible = sc === 7;
    if (stone.visible) { stone.scale.setScalar(1.0);
      stone.position.set(1.72, 0.62 - ease(q) * 0.3, -0.4); } // pathar doobta hai
    const show = (c: THREE.Mesh, on: boolean) => { c.visible = on;
      if (on) c.scale.setScalar(0.94 + Math.sin(t * 3.6) * 0.035); };
    show(chips.faster, sc === 1); show(chips.sideways, sc === 2); show(chips.shout, sc === 3);
    show(chips.grab, sc === 4); show(chips.breaks, sc === 5); show(chips.swim, sc === 6);
    show(chips.denser, sc === 7); show(chips.headup, sc === 8); show(chips.airbag, sc === 9);
    show(chips.pocket, sc === 10); show(chips.handup, sc === 11); show(chips.concrete, sc === 12);
    show(chips.partners, sc === 13); show(chips.rule, sc === 14); show(chips.nogear, sc === 15);
    show(chips.recap, sc === 16); show(chips.question, sc === 17);
    const xOn = [1, 5, 15].includes(sc), tickOn = [2, 4, 6, 9, 13, 16].includes(sc);
    xIcon.visible = xOn; tickIcon.visible = tickOn;
    const popS = 1 + Math.sin(t * 4.2) * 0.06;
    xIcon.position.set(-1.62, 4.35, -0.6); xIcon.scale.setScalar(popS * 0.82);
    tickIcon.position.set(-1.62, 4.35, -0.6); tickIcon.scale.setScalar(popS * 0.82);
  };
  return {
    root, chars, apply,
    load: async () => { /* pahar hi background hai */ },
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
const PUNCH: [string, number][] = [["avalanche", 0], ["faster", 0], ["sideways", 0], ["Shout", 0],
  ["grab", 0], ["breaks", 0], ["swim", 1], ["denser", 0], ["clawing", 0], ["airbag", 0],
  ["slows", 0], ["upward", 0], ["concrete", 0], ["beacons", 0], ["forecast", 0],
  ["backcountry", 0], ["last", 0], ["sideways", 2]];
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
// hero LEFT alag, barf/props RIGHT — faasla saaf, mixup nahi
const heroAt = (sc: number, F: number): { pos: V3; scale: number; rotZ?: number } => {
  const t = F / FPS, bob = Math.abs(Math.sin(t * 3.4)) * 0.035;
  void sc;
  return { pos: [-1.58, 1.12 + bob, 0.05], scale: 1.86 };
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
    const a = mk(heroAt(sc, F), heroPose(sc, F), skierStyle);
    W.siteLight(W.chars, e); invalidate();
    return () => { W.chars.remove(a.wrap); disposeCharacter(a.g); };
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
        <div style={{ fontSize: 72, whiteSpace: "nowrap" }}>AVALANCHE COMING!</div>
        <div style={{ fontSize: 64, whiteSpace: "nowrap" }}><span style={{ color: "#fca5a5" }}>DOWNHILL OR SIDEWAYS?</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#bae6fd" }}>
    <ThreeCanvas width={WIDTH} height={HEIGHT} gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 60, near: 0.05, far: 400 }}>
      <Inner />
    </ThreeCanvas>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 82% 72% at 50% 46%, rgba(0,0,0,0) 58%, rgba(8,47,73,0.30) 100%)", pointerEvents: "none" }} />
    <Hook />
    <Captions />
  </AbsoluteFill>
);

const Root: React.FC = () => (
  <Composition id="ChristmasFilm" component={Film} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);
registerRoot(Root);
