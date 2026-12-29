// PaperD Films body-survival sample · "Electricity Can Lock Your Hand Shut"
// Facts: CDC/NIOSH electrical safety (let-go 6-30mA, respiratory paralysis
// ~30mA, ventricular fibrillation >75mA, typical breaker 15,000mA);
// CDC + NHS inform first aid (don't touch, switch off, dry wood, call help,
// CPR/AED). Character FINAL lock: gol face + wahi torso, patli lakir
// tangen/baazu, chhote haath 0.48, khade baal (jhatka), narangi vest.
// Background gehra teal workshop, caption Style 8, hook pehle 5s.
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
const STARTS = ["Your hand locks", "That grip is not panic", "Electricity does not just burn",
  "At about ten milliamps", "The wire becomes a trap", "Push more current",
  "Around thirty milliamps", "Above seventy-five", "That is ventricular fibrillation",
  "And your home breaker", "It trips near fifteen thousand", "So if someone is stuck",
  "Touch them", "Switch the power off", "If you cannot",
  "Call emergency help", "Not breathing normally", "Remember",
  "Would your first instinct"].map(seqF);
export const BOUNDS = [0, ...STARTS.slice(1).map((f) => Math.max(1, f - 5)), FRAMES];
const NSC = 19;
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < NSC; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };
const ease = (q: number) => q * q * (3 - 2 * q);

const heroStyle: Style3 = {
  stripeA: "#f97316", stripeB: "#ea580c", bandana: "#f97316", dots: "#fde047",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  hat: null,
  hair: { color: "#0b0b0f", theta: 0.95, amp: 0.07, spikes: 6, tufts: 0, vol: 0.03 },
  clothes: [
    { t: "plain", color: "#f97316" },
    { t: "band", s0: 0.5, s1: 0.58, color: "#fde047" },
    { t: "buttons", ang: 0.3, s0: 0.28, s1: 0.92, n: 3, r: 0.035, color: "#111827" },
  ],
};

function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// gehra teal workshop: pegboard deewar, khirki roshni, shelf
const wallTex = tex(1024, 1024, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 1024);
  gr.addColorStop(0, "#042f2e"); gr.addColorStop(0.5, "#0f766e"); gr.addColorStop(0.82, "#134e4a"); gr.addColorStop(1, "#082f2e");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = "rgba(0,0,0,0.35)";
  for (let y = 60; y < 760; y += 64) for (let x = 40; x < 1024; x += 64) { g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); }
  g.fillStyle = "#fef9c3"; g.fillRect(700, 90, 250, 300);
  g.fillStyle = "#fde68a"; g.fillRect(716, 106, 218, 268);
  g.fillStyle = "#134e4a"; g.fillRect(814, 90, 18, 300); g.fillRect(700, 228, 250, 18);
  g.fillStyle = "#78350f"; g.fillRect(40, 790, 944, 34);
  g.fillStyle = "#92400e"; g.fillRect(40, 824, 944, 18);
  g.fillStyle = "#f8fafc"; g.textAlign = "center"; g.font = "900 52px Arial";
});
const floorTex = tex(1024, 512, (g) => {
  g.fillStyle = "#44403c"; g.fillRect(0, 0, 1024, 512);
  for (let x = 0; x < 1024; x += 128) { g.fillStyle = x % 256 ? "#57534e" : "#4a4440"; g.fillRect(x, 0, 124, 512); }
  g.fillStyle = "rgba(255,255,255,0.07)";
  for (let i = 0; i < 200; i++) g.fillRect((i * 173) % 1024, (i * 97) % 512, 6, 6);
  g.fillStyle = "#facc15"; g.fillRect(0, 30, 1024, 14);
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(2, 1);
const chipTex = (lines: string[], accent = "#fde047") => tex(640, 320, (g) => {
  g.clearRect(0, 0, 640, 320);
  g.beginPath(); g.roundRect(14, 14, 612, 292, 46);
  g.fillStyle = "rgba(4,32,32,0.95)"; g.fill();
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

/* ---------- props: plug+taar, dil, breaker, jharoo, phone, AED ---------- */
function buildPlugWire() {
  const g = new THREE.Group(); const B = new Builder();
  // deewar socket (right oopar) + plug + latka taar neeche tak
  B.box(0.85, 0.85, 0.18, M("#f8fafc", 0.5), 0.95, 1.55, -0.15, 0.1);
  B.ball(0.09, M("#111827", 0.5), 0.8, 1.62, -0.04, [1, 1, 0.6]);
  B.ball(0.09, M("#111827", 0.5), 1.1, 1.62, -0.04, [1, 1, 0.6]);
  B.box(0.5, 0.62, 0.42, M("#dc2626", 0.5), 0.95, 1.5, 0.18, 0.12);
  B.box(0.34, 0.3, 0.3, M("#991b1b", 0.55), 0.95, 1.12, 0.18, 0.08);
  // taar: tukron mein curve, nanga sira neeche chamakta
  const pts: [number, number][] = [[0.95, 1.0], [0.82, 0.55], [0.62, 0.12], [0.5, -0.32], [0.55, -0.75], [0.72, -1.1]];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
    const len = Math.hypot(x2 - x1, y2 - y1);
    B.cyl(0.075, len + 0.06, M("#111827", 0.7), (x1 + x2) / 2, (y1 + y2) / 2, 0.18,
      [0, 0, Math.atan2(y2 - y1, x2 - x1) - Math.PI / 2], 12);
  }
  // nanga taanba sira
  B.cyl(0.045, 0.42, EM("#f59e0b", 0.9), 0.78, -1.28, 0.18, [0, 0, -0.35], 10);
  g.add(B.done());
  return g;
}
function buildHeart() {
  const g = new THREE.Group(); const B = new Builder();
  const red = M("#dc2626", 0.45), dark = M("#991b1b", 0.5);
  B.ball(0.42, red, -0.3, 0.32, 0, [1, 1, 0.82]);
  B.ball(0.42, red, 0.3, 0.32, 0, [1, 1, 0.82]);
  B.box(0.92, 0.92, 0.62, red, 0, -0.18, 0, 0.16, [0, 0, Math.PI / 4]);
  B.cyl(0.14, 0.5, dark, 0.28, 0.82, 0, [0, 0, -0.35], 14);
  B.cyl(0.11, 0.42, M("#2563eb", 0.5), -0.3, 0.8, 0, [0, 0, 0.3], 14);
  B.ball(0.13, EM("#fca5a5", 0.7), -0.34, 0.44, 0.34, [1, 0.7, 0.4]);
  g.add(B.done()); return g;
}
function buildEcg() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(2.5, 1.15, 0.14, M("#052e2b", 0.6), 0, 0, -0.08, 0.08);
  B.box(2.34, 0.99, 0.06, M("#022c22", 0.7), 0, 0, 0, 0.05);
  g.add(B.done());
  const line = new THREE.Group();
  const pts: [number, number][] = [[-1.05, 0], [-0.62, 0], [-0.48, 0.16], [-0.36, -0.2], [-0.24, 0.42], [-0.12, 0], [0.3, 0], [0.44, 0.16], [0.56, -0.2], [0.68, 0.42], [0.8, 0], [1.05, 0]];
  const LB = new Builder();
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
    const len = Math.hypot(x2 - x1, y2 - y1);
    LB.box(len + 0.04, 0.07, 0.05, EM("#22c55e", 1.5), (x1 + x2) / 2, (y1 + y2) / 2, 0.08, 0.02,
      [0, 0, Math.atan2(y2 - y1, x2 - x1)]);
  }
  line.add(LB.done()); g.add(line);
  return { g, line };
}
function buildBreaker() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.35, 1.9, 0.22, M("#374151", 0.6), 0, 0, -0.1, 0.08);
  B.box(1.15, 1.7, 0.1, M("#1f2937", 0.65), 0, 0, 0, 0.06);
  for (let r = 0; r < 4; r++) for (let c2 = 0; c2 < 2; c2++) {
    const on = (r + c2) % 2 === 0;
    B.box(0.4, 0.3, 0.14, M(on ? "#f59e0b" : "#6b7280", 0.55), -0.28 + c2 * 0.56, 0.58 - r * 0.4, 0.1, 0.04, [on ? -0.28 : 0.28, 0, 0]);
  }
  g.add(B.done()); return g;
}
function buildBroom() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.055, 2.5, M("#b45309", 0.7), 0, 0.55, 0, [0, 0, 0.5], 12);
  B.box(0.62, 0.5, 0.2, M("#d97706", 0.8), -0.72, -0.78, 0, 0.06, [0, 0, 0.5]);
  for (let i = 0; i < 5; i++)
    B.box(0.09, 0.55, 0.12, M("#f59e0b", 0.85), -0.95 + i * 0.13, -1.12, 0, 0.03, [0, 0, 0.5 + (i - 2) * 0.09]);
  g.add(B.done()); return g;
}
function buildPhone() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(0.52, 0.95, 0.08, M("#111827", 0.6), 0, 0, 0, 0.06);
  B.box(0.42, 0.78, 0.03, EM("#38bdf8", 0.55), 0, 0.02, 0.05, 0.03);
  B.ball(0.09, M("#ffffff", 0.5), 0, 0.18, 0.09, [1, 1, 0.5]);
  g.add(B.done()); return g;
}
function buildAed() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.15, 0.95, 0.4, M("#f8fafc", 0.5), 0, 0, 0, 0.1);
  B.box(1.15, 0.3, 0.42, M("#dc2626", 0.5), 0, 0.34, 0, 0.08);
  B.box(0.55, 0.14, 0.1, M("#111827", 0.6), 0, 0.68, 0, 0.04);
  B.ball(0.2, EM("#22c55e", 1.0), 0, -0.08, 0.22, [1, 1, 0.45]);
  B.box(0.3, 0.09, 0.05, M("#ffffff", 0.5), 0, -0.08, 0.3, 0.02);
  B.box(0.09, 0.3, 0.05, M("#ffffff", 0.5), 0, -0.08, 0.3, 0.02);
  g.add(B.done()); return g;
}
function buildLungs() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.13, 0.85, M("#e2e8f0", 0.6), 0, 0.75, 0, [0, 0, 0], 14);
  B.ball(0.55, M("#f472b6", 0.55), -0.52, -0.15, 0, [0.85, 1.25, 0.7]);
  B.ball(0.55, M("#f472b6", 0.55), 0.52, -0.15, 0, [0.85, 1.25, 0.7]);
  B.ball(0.16, EM("#fbcfe8", 0.5), -0.66, 0.12, 0.36, [1, 0.7, 0.4]);
  B.ball(0.16, EM("#fbcfe8", 0.5), 0.4, 0.12, 0.36, [1, 0.7, 0.4]);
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
  { handR: [1.15, 1.55, 0.6], handL: [-0.85, 1.2, 0.6], head: { turn: 0.5, tilt: 0.14 }, face: panic },
  { handR: [1.05, 1.35, 0.62], handL: [-0.85, 1.1, 0.6], head: { turn: 0.42, tilt: 0.08 }, face: stern },
  { handR: [1.2, 1.45, 0.62], handL: [-0.7, 1.05, 0.6], head: { turn: 0.5, tilt: 0.06 }, face: stern },
  { handR: [1.1, 1.8, 0.62], handL: [-0.85, 1.25, 0.6], head: { turn: 0.45, tilt: 0.1 }, face: panic },
  { handR: [1.0, 1.9, 0.6], handL: [-0.95, 1.9, 0.6], head: { turn: 0.35, tilt: 0.05 }, face: panic },
  { handR: [1.2, 1.4, 0.62], handL: [-0.65, 1.15, 0.6], head: { turn: 0.5, tilt: 0.08 }, face: stern },
  { handR: [0.95, 1.25, 0.62], handL: [-0.8, 1.25, 0.62], head: { turn: 0.42, tilt: 0.12 }, face: panic },
  { handR: [1.15, 1.65, 0.62], handL: [-0.8, 1.3, 0.6], head: { turn: 0.5, tilt: 0.14 }, face: panic },
  { handR: [1.05, 1.4, 0.64], handL: [-0.85, 1.4, 0.64], head: { turn: 0.45, tilt: 0.1 }, face: stern },
  { handR: [1.1, 1.8, 0.62], handL: [-0.9, 1.55, 0.62], head: { turn: 0.4, tilt: 0.06 }, face: stern },
  { handR: [1.25, 1.5, 0.62], handL: [-0.7, 1.1, 0.6], head: { turn: 0.5, tilt: 0.05 }, face: stern },
  { handR: [1.0, 1.9, 0.6], handL: [-0.95, 1.85, 0.6], head: { turn: 0.35, tilt: 0.05 }, face: stern },
  { handR: [1.05, 1.75, 0.62], handL: [-0.9, 1.7, 0.62], head: { turn: 0.4, tilt: 0.06 }, face: stern },
  { handR: [1.2, 1.55, 0.62], handL: [-0.7, 1.1, 0.6], head: { turn: 0.5, tilt: 0.05 }, face: proud },
  { handR: [1.15, 1.35, 0.62], handL: [-0.75, 1.15, 0.6], head: { turn: 0.48, tilt: 0.06 }, face: proud },
  { handR: [0.95, 1.95, 0.58], handL: [-0.8, 1.1, 0.6], head: { turn: 0.35, tilt: 0.05 }, face: proud },
  { handR: [1.1, 1.45, 0.62], handL: [-0.8, 1.2, 0.6], head: { turn: 0.45, tilt: 0.08 }, face: stern },
  { handR: [1.1, 1.7, 0.62], handL: [-0.85, 1.35, 0.6], head: { turn: 0.4, tilt: 0.04 }, face: proud },
  { handR: [1.0, 1.95, 0.58], handL: [-0.72, 0.62, 0.62], head: { turn: 0.3, tilt: 0.03 }, face: smile },
];
const BLINKS = [103, 202, 292, 388, 463, 558, 668, 759, 856, 935, 1040, 1135, 1249, 1355, 1459, 1560, 1640, 1732, 1835, 1950, 2030, 2138, 2242, 2338, 2453, 2537, 2617, 2707];

// ---- MOVEMENT v2 (Ali 29 Dec: "body ek e jgha pr hili jarai hy, chlta phirta bnao") ----
// Har scene mein character asal safar karta hai: x0 se x1 tak, tangon ka walk
// cycle, baazu swing, jism bob. [x0,x1,z0,z1,run?]
const PATHS: [number,number,number,number,number][] = [
  [-2.08,-1.12,0.05,0.05,0],[-1.12,-1.78,0.05,0.05,0],[-1.78,-0.92,0.05,0.05,0],
  [-0.92,-1.68,0.05,0.05,0],[-1.68,-0.98,0.05,0.05,0],[-1.92,-0.82,0.05,0.05,0],
  [-0.82,-1.82,0.05,0.05,0],[-1.82,-0.78,0.05,0.05,0],[-0.78,-1.72,0.05,0.12,0],
  [-1.72,-0.68,0.05,0.05,0],[-0.68,-1.78,0.05,0.05,0],[-2.18,-1.02,0.05,0.05,1],
  [-1.02,-1.98,0.05,0.05,0],[-1.98,0.12,0.05,0.05,0],[0.12,-1.22,0.05,0.05,0],
  [-1.22,-0.52,0.05,0.05,0],[-2.12,-0.48,0.05,0.05,1],[-1.88,-0.72,0.05,0.05,0],
  [-1.38,-0.32,0.02,0.78,0],
];
const travelQ = (sc:number,F:number)=>{ const q=sceneQ(F);
  return sc===11||sc===16 ? clamp(q/0.55) : q; };
const heroXAt = (sc:number,F:number)=>{ const [x0,x1]=PATHS[sc];
  const q=travelQ(sc,F); return mix(x0,x1,q*q*(3-2*q)*0.35+q*0.65); };
const walkAmp = (sc:number,F:number)=>{ const q=travelQ(sc,F);
  return Math.sin(Math.PI*clamp(q)) ** 0.5; };
const walkPhase = (sc:number,F:number)=> F*(PATHS[sc][4]?0.62:0.46);

function heroPose(sc: number, F: number): Pose3 {
  const t = F / FPS;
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
  if ([0, 3, 4, 7].includes(sc)) { // jhatka: kaanpna
    pose.hips[0] += Math.sin(F * 2.7) * 0.03;
    pose.handR[0] += Math.sin(F * 2.9) * 0.05; pose.handR[1] += Math.cos(F * 2.9) * 0.045; }
  if ([11, 12].includes(sc)) { // naa mein sar + haath wave
    pose.handR[0] += Math.sin(F * 2.3) * 0.16; pose.handL[0] += Math.cos(F * 2.3) * 0.16;
    if (pose.head) pose.head.turn += Math.sin(t * 5.0) * 0.13; }
  if (sc === 6) { pose.handR[1] = 1.25 + Math.sin(t * 2.2) * 0.08; pose.handL[1] = 1.25 + Math.cos(t * 2.2) * 0.08; }
  if (sc === 13 || sc === 14) { pose.handR[0] = 1.2 + Math.sin(t * 3.0) * 0.13; }
  if (sc === 15) { pose.handR = [0.92, 1.98 + Math.sin(F * 2.4) * 0.03, 0.58]; }
  if (sc === 17) { const k = Math.floor(t * 2.2) % 4;
    pose.handR = [1.05 + (k % 2) * 0.18, 1.85 - Math.floor(k / 2) * 0.22, 0.62]; }
  if (sc === 18) { pose.handR[0] = 1.0 + Math.sin(F * 2.2) * 0.2;
    pose.handR[1] = 1.97 + Math.cos(F * 2.2) * 0.08;
    pose.handL = [-0.72, 0.6 + Math.sin(t * 3.4) * 0.07, 0.64];
    pose.hips[1] += Math.abs(Math.sin(t * 3.6)) * 0.045; }

  // WALK CYCLE: tangen aage-peeche, paon uthte hain, baazu swing, bob
  { const amp = walkAmp(sc, F), ph = walkPhase(sc, F), dir = Math.sign(PATHS[sc][1]-PATHS[sc][0]) || 1;
    if (amp > 0.03) {
      const sR = Math.sin(ph), sL = Math.sin(ph + Math.PI);
      pose.footR = { p: [-0.35 + sR*0.42*amp, -1.18 + Math.max(0,Math.cos(ph))*0.30*amp, 0.08], heading: dir*0.15*amp };
      pose.footL = { p: [0.35 + sL*0.42*amp, -1.18 + Math.max(0,Math.cos(ph+Math.PI))*0.30*amp, 0.08], heading: dir*0.15*amp };
      pose.hips[1] += Math.abs(Math.sin(ph))*0.055*amp;
      pose.hips[0] += Math.sin(ph)*0.03*amp;
      pose.turn = dir*0.22*amp;
      // baazu swing: khaala baazu zyada, ishara wala baazu kam
      pose.handL[0] += sR*0.34*amp; pose.handL[1] += Math.abs(Math.cos(ph))*0.10*amp;
      if (![0,3,4,7,13,14,15].includes(sc)) pose.handR[0] += sL*0.26*amp;
      if (pose.head) pose.head.tilt = (pose.head.tilt ?? 0) + Math.sin(ph)*0.045*amp;
    } }
  return pose;
}

/* ---- Background v4: 3 layers, rang-bandiyan, converging lakeerein,
   kata foreground prop (lakdi ka crate neeche-left) ---- */
function bgStyleLayer(): THREE.Group {
  const g = new THREE.Group();
  const flat = (w: number, h: number, c: string, x: number, y: number, z: number, rz = 0, op = 1) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: c, transparent: op < 1, opacity: op, depthWrite: op >= 1 }));
    m.position.set(x, y, z); m.rotation.z = rz; m.userData.noInk = true; g.add(m); return m;
  };
  flat(28, 0.42, "#f59e0b", 0, 7.8, -3.52);
  flat(28, 1.5, "#042f2e", 0, 4.9, -3.53, 0, 0.5);
  flat(28, 0.9, "#78350f", 0, 2.15, -3.53, 0, 0.45);
  for (const sx of [-2.6, -1.3, 0, 1.3, 2.6]) {
    const len = 7.5, ang = Math.atan2(-sx, 7.5);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.02, len),
      new THREE.MeshBasicMaterial({ color: "#fef9c3", transparent: true, opacity: 0.4, depthWrite: false }));
    m.position.set(sx * 0.62, 0.015, 0.4); m.rotation.y = ang; m.userData.noInk = true; g.add(m);
  }
  const fg = new THREE.Group(); fg.name = "bgFg";
  const crate = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.15, 1.1), M("#92400e", 0.85));
  crate.position.set(-2.85, 0.32, 2.25); crate.rotation.z = 0.05; fg.add(crate);
  for (const dy of [-0.32, 0.05, 0.42]) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(2.64, 0.13, 1.14), M("#78350f", 0.85));
    slat.position.set(-2.85, 0.32 + dy, 2.25); slat.rotation.z = 0.05; fg.add(slat);
  }
  const sh = new THREE.Mesh(new THREE.CircleGeometry(1.5, 28),
    new THREE.MeshBasicMaterial({ color: "#022c22", transparent: true, opacity: 0.35, depthWrite: false }));
  sh.rotation.x = -Math.PI / 2; sh.scale.set(1.25, 0.22, 1); sh.position.set(-2.5, 0.02, 2.4); sh.userData.noInk = true; fg.add(sh);
  g.add(fg);
  return g;
}

/* ---- Topic VFX: taar se chingari + neeli bijli lakeerein ---- */
function buildTopicVfx() {
  const g = new THREE.Group(); const sparks: THREE.Mesh[] = []; const bolts: THREE.Mesh[] = [];
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.04), EM(i % 2 ? "#fde047" : "#38bdf8", 1.7));
    m.userData.noInk = true; g.add(m); sparks.push(m);
  }
  for (let i = 0; i < 5; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.85, 0.05), EM("#7dd3fc", 1.6));
    m.userData.noInk = true; g.add(m); bolts.push(m);
  }
  g.visible = false; return { g, sparks, bolts };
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

  const plug = buildPlugWire(); plug.position.set(0.55, 2.55, -0.55); plug.scale.setScalar(1.25); root.add(plug);
  const heart = buildHeart(); heart.position.set(1.55, 3.5, -0.7); heart.scale.setScalar(1.08); root.add(heart);
  const ecg = buildEcg(); ecg.g.position.set(0.95, 3.55, -0.85); ecg.g.scale.setScalar(1.15); root.add(ecg.g);
  const lungs = buildLungs(); lungs.position.set(1.5, 3.45, -0.7); lungs.scale.setScalar(1.12); root.add(lungs);
  const breaker = buildBreaker(); breaker.position.set(1.55, 3.8, -0.8); breaker.scale.setScalar(1.3); root.add(breaker);
  const broom = buildBroom(); broom.position.set(1.2, 3.35, -0.55); broom.scale.setScalar(1.05); broom.rotation.z = -0.15; root.add(broom);
  const phone = buildPhone(); phone.position.set(1.55, 3.78, -0.7); phone.scale.setScalar(1.3); phone.rotation.z = 0.12; root.add(phone);
  const aed = buildAed(); aed.position.set(1.5, 3.75, -0.7); aed.scale.setScalar(1.35); root.add(aed);

  const chipAt = (lines2: string[], w: number, accent?: string) => {
    const c = chip(lines2, w, accent); c.position.set(0.1, 5.42, 0.25); root.add(c); return c;
  };
  const chips: Record<string, THREE.Mesh> = {
    grip: chipAt(["NOT PANIC:", "MUSCLES OBEY CURRENT"], 3.2, "#fde047"),
    hijack: chipAt(["IT HIJACKS", "YOUR SIGNALS"], 2.9, "#fca5a5"),
    ten: chipAt(["ABOUT 10 mA", "HAND FREEZES SHUT"], 3.1, "#fca5a5"),
    trap: chipAt(["A TRAP YOU'RE", "HOLDING YOURSELF"], 3.1, "#fca5a5"),
    chest: chipAt(["THROUGH THE CHEST?", "DANGER JUMPS INSIDE"], 3.2, "#fca5a5"),
    thirty: chipAt(["AROUND 30 mA", "BREATHING MUSCLES STOP"], 3.2, "#fca5a5"),
    seventyfive: chipAt(["ABOVE 75 mA", "HEARTBEAT SHATTERS"], 3.1, "#fca5a5"),
    vf: chipAt(["IT QUIVERS,", "PUMPS ALMOST NOTHING"], 3.2, "#fca5a5"),
    breakerNo: chipAt(["YOUR BREAKER", "WON'T SAVE YOU"], 3.0, "#fca5a5"),
    fifteen: chipAt(["IT TRIPS NEAR", "15,000 mA"], 3.0, "#fde047"),
    neverGrab: chipAt(["NEVER GRAB", "THEM"], 2.7, "#fca5a5"),
    takeYou: chipAt(["IT CAN TAKE", "YOU TOO"], 2.8, "#fca5a5"),
    powerOff: chipAt(["POWER OFF FIRST", "PLUG OR BREAKER"], 3.1, "#a3e635"),
    dryWood: chipAt(["DRY WOOD ONLY", "NEVER METAL"], 3.0, "#a3e635"),
    call: chipAt(["CALL HELP, THEN", "CHECK BREATHING"], 3.1, "#a3e635"),
    cpr: chipAt(["START CPR", "SEND FOR AN AED"], 3.0, "#a3e635"),
    recap: chipAt(["LOCKED HAND · OFF", "HANDS OFF · HELP"], 3.1, "#a3e635"),
    instinct: chipAt(["GRAB THEM, OR", "CUT THE POWER?"], 3.0, "#fde047"),
  };
  const xIcon = icon("x", 1.2); root.add(xIcon);
  const tickIcon = icon("tick", 1.2); root.add(tickIcon);
  const chars = new THREE.Group(); chars.scale.setScalar(D); root.add(chars);

  const apply = (sc: number, F: number) => {
    const t = F / FPS, q = sceneQ(F), e = ease(q);
    const wireScenes = [0, 1, 2, 3, 4, 11, 12, 14];
    plug.visible = wireScenes.includes(sc);
    if (plug.visible) { plug.rotation.z = Math.sin(t * 5.4) * 0.035;
      plug.position.y = 2.55 + Math.sin(t * 3.2) * 0.04;
      plug.position.x = [0, 3, 4].includes(sc) ? 0.18 : 0.55; }
    topicVfx.g.visible = [0, 2, 3, 4, 11, 12].includes(sc);
    if (topicVfx.g.visible) {
      topicVfx.g.position.set([0, 3, 4].includes(sc) ? 1.25 : 1.62, 1.15, 0.1);
      topicVfx.sparks.forEach((m, i) => {
        const ph = (t * 1.9 + i * 0.071) % 1, a = -0.4 + (i % 7) * 0.3;
        m.position.set(Math.cos(a) * ph * 1.0, Math.sin(a) * ph * 0.85 - ph * ph * 0.8, 0.15);
        m.rotation.z = a - ph * 1.2; m.scale.setScalar(1 - ph * 0.5);
      });
      topicVfx.bolts.forEach((m, i) => {
        const on = Math.sin(t * 13 + i * 2.1) > 0.25;
        m.visible = on;
        m.position.set(-0.55 + i * 0.28, 0.55 + Math.sin(t * 9 + i) * 0.12, 0.12);
        m.rotation.z = 0.5 - i * 0.24 + Math.sin(F * 1.7 + i) * 0.16;
      });
    }
    heart.visible = [5, 7, 8].includes(sc);
    if (heart.visible) {
      const beat = sc === 8 ? 1 + Math.sin(F * 2.6) * 0.05 : 1 + Math.max(0, Math.sin(t * 7.2)) * 0.13;
      heart.scale.setScalar(1.08 * beat);
      heart.rotation.z = sc === 8 ? Math.sin(F * 2.2) * 0.07 : Math.sin(t * 2.4) * 0.04;
    }
    ecg.g.visible = sc === 7 || sc === 8;
    if (ecg.g.visible) {
      ecg.line.position.x = sc === 7 ? Math.sin(t * 3.4) * 0.08 : Math.sin(F * 1.9) * 0.05;
      ecg.line.scale.y = sc === 7 ? 1 : 0.45 + Math.abs(Math.sin(F * 1.6)) * 0.3;
    }
    lungs.visible = sc === 6;
    if (lungs.visible) { const s = 1.12 * (1 + Math.max(0, Math.sin(t * 2.6)) * 0.05 * (1 - q));
      lungs.scale.setScalar(s); }
    breaker.visible = sc === 9 || sc === 10 || sc === 13;
    if (breaker.visible) breaker.rotation.z = Math.sin(t * 3.0) * 0.03;
    broom.visible = sc === 14;
    if (broom.visible) { broom.rotation.z = Math.sin(t * 3.6) * 0.09;
      broom.position.x = 1.2 + Math.sin(t * 3.6) * 0.1; }
    phone.visible = sc === 15;
    if (phone.visible) { phone.position.y = 3.78 + Math.sin(t * 4.4) * 0.06;
      phone.rotation.z = 0.12 + Math.sin(t * 6.0) * 0.05; }
    aed.visible = sc === 16;
    if (aed.visible) aed.scale.setScalar(1.35 * (1 + Math.sin(t * 4.0) * 0.04));
    const show = (c: THREE.Mesh, on: boolean) => { c.visible = on;
      if (on) c.scale.setScalar(0.94 + Math.sin(t * 3.6) * 0.035); };
    show(chips.grip, sc === 1); show(chips.hijack, sc === 2); show(chips.ten, sc === 3);
    show(chips.trap, sc === 4); show(chips.chest, sc === 5); show(chips.thirty, sc === 6);
    show(chips.seventyfive, sc === 7); show(chips.vf, sc === 8); show(chips.breakerNo, sc === 9);
    show(chips.fifteen, sc === 10); show(chips.neverGrab, sc === 11); show(chips.takeYou, sc === 12);
    show(chips.powerOff, sc === 13); show(chips.dryWood, sc === 14); show(chips.call, sc === 15);
    show(chips.cpr, sc === 16); show(chips.recap, sc === 17); show(chips.instinct, sc === 18);
    const xOn = [9, 11, 12].includes(sc), tickOn = [13, 14, 15, 16, 17].includes(sc);
    xIcon.visible = xOn; tickIcon.visible = tickOn;
    const popS = 1 + Math.sin(t * 4.2) * 0.06;
    xIcon.position.set(-1.58, 4.32, -0.6); xIcon.scale.setScalar(popS * 0.82);
    tickIcon.position.set(-1.58, 4.32, -0.6); tickIcon.scale.setScalar(popS * 0.82);
    void e;
  };
  return {
    root, chars, apply,
    load: async () => { /* teal workshop hi background hai */ },
    update: (sc: number, cam: THREE.PerspectiveCamera) => {
      const e = L.blend("afternoon", "afternoon", 0);
      e.character.color = "#ffffff"; e.character.ambient = "#ccfbf1";
      L.light.fit(cam, 40, 26); scene.userData.camera = cam;
      INK.color.set("#042f2e");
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
const PUNCH: [string, number][] = [["locks", 0], ["panic", 0], ["hijacks", 0], ["ten", 0],
  ["trap", 0], ["chest", 0], ["thirty", 0], ["seventy-five", 0], ["fibrillation", 0],
  ["breaker", 0], ["fifteen", 0], ["never", 0], ["Touch", 0], ["Switch", 0],
  ["wood", 0], ["Call", 0], ["CPR", 0], ["Remember", 0], ["instinct", 0]];
const punchAt = (F: number) => { let v = 0; for (const [w, k] of PUNCH) { const d = F - wf(w, k);
  if (d >= 0 && d < 22) v = Math.max(v, Math.sin(Math.min(1, d / 22) * Math.PI) * 2.2); } return v; };
const camAt = (F: number): Cam => {
  const sc = sceneOf(F), q = sceneQ(F), e = ease(q), c = CAMS[sc];
  const pan = (sc % 2 ? -1 : 1) * 0.16;
  let a: V3 = [c.pos[0] + pan, c.pos[1] + 0.12, c.pos[2] + 0.42];
  let b: V3 = [c.pos[0] - pan * 0.6, c.pos[1] - 0.03, c.pos[2] - 0.3];
  if (sc === 0) { a = [0.3, 3.35, 8.2]; b = [-0.1, 3.25, 7.7]; }
  const sway = Math.sin(F * 0.085) * 0.028;
  const follow = (heroXAt(sc, F) + 1.42) * 0.40;
  const tgt: V3 = [c.target[0] + follow + Math.sin(F * 0.06) * 0.025, c.target[1] + Math.sin(F * 0.05) * 0.018, c.target[2]];
  return {
    pos: [mix(a[0], b[0], e) + follow * 0.85 + sway, mix(a[1], b[1], e) + Math.sin(F * 0.1) * 0.02, mix(a[2], b[2], e)],
    target: tgt,
    fov: c.fov + mix(1.0, -1.0, e) - punchAt(F),
  };
};
const heroAt = (sc: number, F: number): { pos: V3; scale: number; rotZ?: number } => {
  const q = travelQ(sc, F), amp = walkAmp(sc, F), ph = walkPhase(sc, F);
  const bob = Math.abs(Math.sin(ph)) * 0.05 * amp;
  const z = mix(PATHS[sc][2], PATHS[sc][3], q);
  const scale = sc === 18 ? mix(1.86, 2.08, q) : 1.86;
  return { pos: [heroXAt(sc, F), 1.12 + bob, z], scale };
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
        <div style={{ fontSize: 76, whiteSpace: "nowrap" }}>ELECTRICITY LOCKS</div>
        <div style={{ fontSize: 92, whiteSpace: "nowrap" }}><span style={{ color: "#fde047" }}>YOUR HAND SHUT!</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#0f766e" }}>
    <ThreeCanvas width={WIDTH} height={HEIGHT} gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 60, near: 0.05, far: 400 }}>
      <Inner />
    </ThreeCanvas>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 82% 72% at 50% 46%, rgba(0,0,0,0) 58%, rgba(4,32,32,0.34) 100%)", pointerEvents: "none" }} />
    <Hook />
    <Captions />
  </AbsoluteFill>
);

const Root: React.FC = () => (
  <Composition id="ChristmasFilm" component={Film} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);
registerRoot(Root);
