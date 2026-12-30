// PaperD Films Survival Week 21 · "Hurricane Coming? Fear Water, Not Wind."
// NHC: category sirf hawa napti hai; storm surge amwaat ki sab se bari wajah,
// 1963-2012 US count surge ~aadhi, rain ~chauthai, wind 1/10 se kam (saal
// chips mein saaf); Ian 2022 surge 41. Surge order = niklo category jo bhi ho,
// zone/oonchi jagah pehle, behte paani mein gaari kabhi nahi (6 inch gira
// sakta, 1 foot gaari baha sakta), official order sab se oopar.
// Character FINAL lock: gol face + wahi torso, patli kaali lakir tangen/baazu,
// chhote haath 0.48, bandhe baal + peeli rain jacket. Hero LEFT, toofan/lehar/
// graph/phone/car RIGHT saaf faasla, mixup bilkul nahi (Ali Bear sabak).
// Background gehra neela samandar (purple nahi), caption Style 8, hook 5s,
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
const STARTS = ["A hurricane is", "Most people watch", "That is the trap",
  "It says nothing", "The National Hurricane", "In one long United",
  "Rain flooding took", "Hurricane Ian proved", "So when a surge",
  "Know your evacuation", "Know where higher", "And never drive",
  "One foot of moving", "A slow weak storm", "Run from the water",
  "Official orders outrank", "Leaving early feels", "Fear the water",
  "Would you stay"].map(seqF);
export const BOUNDS = [0, ...STARTS.slice(1).map((f) => Math.max(1, f - 5)), FRAMES];
const NSC = 19;
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < NSC; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };
const ease = (q: number) => q * q * (3 - 2 * q);

const homeStyle: Style3 = {
  stripeA: "#facc15", stripeB: "#eab308", bandana: "#854d0e", dots: "#fef9c3",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  hat: null,
  hair: { color: "#1f130c", theta: 0.98, amp: 0.03, spikes: 2, tufts: 0, vol: 0.02 },
  clothes: [
    { t: "plain", color: "#facc15" },
    { t: "band", s0: 0.3, s1: 0.42, color: "#0e7490" },
    { t: "band", s0: 0.78, s1: 0.9, color: "#164e63" },
  ],
};

function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// narangi dhuwan aasman, door pahariyan, kinaron par pine, darmiyan saaf
const wallTex = tex(1024, 1024, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 1024);
  gr.addColorStop(0, "#082f49"); gr.addColorStop(0.5, "#0c4a6e"); gr.addColorStop(0.82, "#0369a1"); gr.addColorStop(1, "#0284c7");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = "rgba(224,242,254,0.9)"; g.beginPath(); g.arc(150, 150, 58, 0, 7); g.fill();
  g.fillStyle = "rgba(8,47,73,0.45)";
  for (let i = 0; i < 7; i++) { g.beginPath(); g.ellipse(120 + i * 140, 120 + (i % 3) * 70, 150, 34, 0, 0, 7); g.fill(); }
  const hill = (x: number, w: number, h: number, col: string) => {
    g.fillStyle = col; g.beginPath(); g.moveTo(x - w / 2, 1024);
    g.quadraticCurveTo(x, 1024 - h * 1.25, x + w / 2, 1024); g.closePath(); g.fill();
  };
  hill(180, 700, 330, "#075985"); hill(860, 760, 390, "#082f49"); hill(520, 620, 250, "#0369a1");
  const pine = (x: number, h: number, col: string) => {
    g.fillStyle = "#082f49"; g.fillRect(x - 9, 1024 - h * 0.22, 18, h * 0.22);
    g.fillStyle = col;
    for (let k = 0; k < 3; k++) {
      const w = h * (0.42 - k * 0.1), y = 1024 - h * 0.18 - k * h * 0.26;
      g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x + w / 2, y); g.lineTo(x, y - h * 0.34); g.closePath(); g.fill();
    }
  };
  pine(52, 500, "#0c4a6e"); pine(972, 540, "#0c4a6e");
});
const floorTex = tex(1024, 512, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, "#0e7490"); gr.addColorStop(0.5, "#155e75"); gr.addColorStop(1, "#164e63");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
  g.fillStyle = "rgba(186,230,253,0.25)";
  for (let i = 0; i < 110; i++) { g.beginPath(); g.ellipse((i * 173) % 1024, (i * 97) % 420, 22, 6, 0, 0, 7); g.fill(); }
  g.strokeStyle = "rgba(8,47,73,0.55)"; g.lineWidth = 8;
  for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(0, 70 + i * 95); g.lineTo(1024, 30 + i * 95); g.stroke(); }
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(2, 1);
const chipTex = (lines: string[], accent = "#fde047") => tex(640, 320, (g) => {
  g.clearRect(0, 0, 640, 320);
  g.beginPath(); g.roundRect(14, 14, 612, 292, 46);
  g.fillStyle = "rgba(8,47,73,0.96)"; g.fill();
  g.lineWidth = 12; g.strokeStyle = "#0369a1"; g.stroke();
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


/* ---------- hurricane props: hero LEFT, prop RIGHT, faasla saaf ---------- */
function buildStorm() {
  const g = new THREE.Group(); const B = new Builder();
  for (let arm = 0; arm < 3; arm++) for (let i = 0; i < 7; i++) {
    const a = arm * 2.1 + i * 0.42, r = 0.35 + i * 0.17;
    B.ball(0.34 - i * 0.02, M(i % 2 ? "#e0f2fe" : "#bae6fd", 0.95),
      Math.cos(a) * r, 2.0 + Math.sin(a) * r * 0.72, -i * 0.02, [1.25, 0.75, 0.7]);
  }
  B.ball(0.34, M("#082f49", 0.9), 0, 2.0, 0.18); // eye
  B.ball(0.16, EM("#facc15", 0.9), 0, 2.0, 0.42);
  for (let i = 0; i < 6; i++) B.box(0.07, 0.55, 0.05, EM("#7dd3fc", 0.8), -1.0 + i * 0.4, 0.55, 0.2, 0.02, [0, 0, 0.35]);
  g.add(B.done()); return g;
}
function buildWave() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(2.3, 0.85, 0.8, M("#0369a1", 0.55), 0, 0.75, 0, 0.18);
  B.ball(0.85, M("#0284c7", 0.55), -0.55, 1.55, 0, [1.15, 1.0, 0.75]);
  B.ball(0.62, M("#38bdf8", 0.55), 0.35, 1.85, 0, [1.1, 0.95, 0.7]);
  B.ball(0.42, M("#e0f2fe", 0.7), -1.05, 2.05, 0.25, [1.2, 0.65, 0.7]); // foam crest
  B.ball(0.34, M("#f0f9ff", 0.7), -0.35, 2.3, 0.25, [1.25, 0.6, 0.7]);
  B.ball(0.26, M("#e0f2fe", 0.7), 0.45, 2.25, 0.25, [1.2, 0.6, 0.7]);
  for (let i = 0; i < 5; i++) B.ball(0.11, EM("#bae6fd", 0.8), -0.9 + i * 0.45, 0.45 + (i % 2) * 0.18, 0.45);
  g.add(B.done()); return g;
}
function buildGraph() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(2.3, 0.14, 0.1, M("#e0f2fe", 0.7), 0, 0.35, 0, 0.03);
  B.box(0.52, 2.0, 0.35, EM("#0284c7", 0.75), -0.72, 1.42, 0, 0.06);   // surge ~half, sab se ooncha
  B.box(0.52, 1.05, 0.35, EM("#38bdf8", 0.7), 0, 0.95, 0, 0.06);       // rain ~quarter
  B.box(0.52, 0.38, 0.35, M("#94a3b8", 0.8), 0.72, 0.61, 0, 0.06);     // wind chhota
  B.ball(0.16, EM("#facc15", 1.0), -0.72, 2.62, 0.1);
  g.add(B.done()); return g;
}
function buildGauge() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.85, 0.16, M("#f8fafc", 0.6), 0, 1.85, 0, [Math.PI / 2, 0, 0], 28);
  B.cyl(0.72, 0.18, M("#e0f2fe", 0.6), 0, 1.85, 0.02, [Math.PI / 2, 0, 0], 28);
  B.box(0.09, 0.68, 0.06, EM("#dc2626", 0.9), 0.22, 2.05, 0.16, 0.02, [0, 0, -0.65]); // needle
  B.ball(0.13, M("#111827", 0.6), 0, 1.85, 0.18);
  for (let i = 0; i < 7; i++) { const a = -2.2 + i * 0.55;
    B.box(0.06, 0.18, 0.05, M("#0369a1", 0.6), Math.sin(a) * 0.58, 1.85 + Math.cos(a) * 0.58, 0.14, 0.01, [0, 0, -a]); }
  B.box(0.22, 0.85, 0.22, M("#475569", 0.7), 0, 0.55, 0, 0.04);
  g.add(B.done()); return g;
}
function buildDepth() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(0.18, 2.3, 0.14, M("#f8fafc", 0.65), -0.75, 1.45, 0, 0.03);
  B.box(0.55, 0.16, 0.08, EM("#facc15", 0.9), -0.55, 1.05, 0.08, 0.02); // 6 inch nishan
  B.box(0.55, 0.16, 0.08, EM("#dc2626", 0.9), -0.55, 1.75, 0.08, 0.02); // 1 foot nishan
  B.box(1.9, 0.55, 0.75, M("#0284c7", 0.55), 0.25, 0.62, 0, 0.14);      // behna paani
  B.ball(0.3, M("#bae6fd", 0.7), -0.35, 0.95, 0.3, [1.3, 0.55, 0.7]);
  B.ball(0.24, M("#e0f2fe", 0.7), 0.55, 0.92, 0.3, [1.3, 0.55, 0.7]);
  g.add(B.done()); return g;
}
function buildRain() {
  const g = new THREE.Group(); const B = new Builder();
  const cols = ["#475569", "#64748b", "#334155"];
  [[-0.7,2.35,0.62],[0,2.6,0.78],[0.7,2.35,0.62],[-0.35,2.05,0.55],[0.4,2.08,0.58]].forEach(([x,y,r],i)=>
    B.ball(r, M(cols[i%3], 0.98), x, y, 0, [1.25, 0.78, 0.8]));
  for (let i = 0; i < 14; i++)
    B.box(0.06, 0.5, 0.05, EM("#38bdf8", 0.85), -1.05 + (i % 7) * 0.35, 1.55 - Math.floor(i / 7) * 0.62, 0.25, 0.02, [0, 0, 0.3]);
  g.add(B.done()); return g;
}
function buildBoard() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.95, 1.5, 0.1, M("#082f49", 0.7), 0, 1.65, 0, 0.06);
  B.box(1.7, 0.42, 0.06, EM("#facc15", 0.75), 0, 2.05, 0.08, 0.04);
  B.box(1.35, 0.2, 0.06, M("#ffffff", 0.65), 0, 1.55, 0.08, 0.03);
  B.box(1.05, 0.2, 0.06, M("#bae6fd", 0.65), 0, 1.18, 0.08, 0.03);
  B.cyl(0.08, 0.95, M("#475569", 0.65), -0.7, 0.45, 0, [0,0,0], 10);
  B.cyl(0.08, 0.95, M("#475569", 0.65), 0.7, 0.45, 0, [0,0,0], 10);
  g.add(B.done()); return g;
}
function buildHouse() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.9, 1.55, 0.85, M("#fef3c7", 0.85), 0, 1.05, 0, 0.06);
  B.box(2.15, 0.22, 1.0, M("#991b1b", 0.8), 0, 2.02, 0, 0.05, [0, 0, 0.32]);
  B.box(2.15, 0.22, 1.0, M("#b91c1c", 0.8), 0, 2.02, 0, 0.05, [0, 0, -0.32]);
  B.box(0.52, 0.95, 0.08, M("#78350f", 0.8), -0.45, 0.78, 0.46, 0.04); // darwaza
  B.ball(0.06, EM("#facc15", 0.9), -0.28, 0.8, 0.52);
  B.box(0.55, 0.55, 0.07, EM("#fde68a", 0.55), 0.5, 1.3, 0.45, 0.03); // khidki
  B.box(0.07, 0.55, 0.05, M("#78350f", 0.8), 0.5, 1.3, 0.5, 0.02);
  B.box(0.55, 0.07, 0.05, M("#78350f", 0.8), 0.5, 1.3, 0.5, 0.02);
  g.add(B.done()); return g;
}
function buildPhone() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(0.95, 1.85, 0.14, M("#111827", 0.45), 0, 1.35, 0, 0.12);
  B.box(0.78, 1.55, 0.05, EM("#dc2626", 0.75), 0, 1.38, 0.09, 0.05); // laal alert screen
  B.ball(0.2, EM("#ffffff", 1.1), 0, 1.85, 0.14); // ghanti gola
  B.box(0.55, 0.13, 0.05, M("#ffffff", 0.6), 0, 1.38, 0.13, 0.03);
  B.box(0.42, 0.13, 0.05, M("#ffffff", 0.6), 0, 1.12, 0.13, 0.03);
  B.ball(0.07, M("#374151", 0.5), 0, 0.52, 0.1);
  g.add(B.done()); return g;
}
function buildMap() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.85, 1.45, 0.09, M("#fefce8", 0.75), 0, 1.45, 0, 0.05);
  B.box(0.5, 0.42, 0.05, M("#fecaca", 0.8), -0.55, 1.78, 0.07, 0.03); // zone
  B.box(0.09, 0.95, 0.05, EM("#16a34a", 0.7), -0.15, 1.25, 0.08, 0.03, [0, 0, -0.55]); // route lakeer
  B.box(0.09, 0.7, 0.05, EM("#16a34a", 0.7), 0.42, 1.05, 0.08, 0.03, [0, 0, 0.9]);
  B.ball(0.13, EM("#dc2626", 1.0), -0.55, 1.78, 0.12);
  B.ball(0.13, EM("#16a34a", 1.0), 0.68, 0.88, 0.12);
  B.box(0.35, 0.35, 0.05, M("#fde68a", 0.8), 0.55, 1.85, 0.07, 0.03);
  g.add(B.done()); return g;
}
function buildGoBag() {
  const g = new THREE.Group(); const B = new Builder();
  B.ball(0.78, M("#b45309", 0.7), 0, 1.2, 0, [1, 1.3, 0.72]);
  B.box(0.95, 0.8, 0.18, M("#f59e0b", 0.7), 0, 0.95, 0.48, 0.1); // jeb
  B.box(0.5, 0.12, 0.12, M("#451a03", 0.7), 0, 2.28, 0, 0.04); // handle
  B.box(0.12, 1.25, 0.06, M("#451a03", 0.7), -0.34, 1.35, 0.52, 0.03);
  B.box(0.12, 1.25, 0.06, M("#451a03", 0.7), 0.34, 1.35, 0.52, 0.03);
  B.cyl(0.13, 0.55, M("#38bdf8", 0.4), 0.72, 1.15, 0.25, [0, 0, 0], 12); // paani bottle side
  B.ball(0.15, EM("#facc15", 0.8), 0, 1.95, 0.35);
  g.add(B.done()); return g;
}
function buildCar() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(2.15, 0.62, 0.95, M("#1d4ed8", 0.45), 0, 0.82, 0, 0.16);
  B.box(1.25, 0.58, 0.88, M("#2563eb", 0.45), -0.12, 1.38, 0, 0.14);
  B.box(1.05, 0.4, 0.06, EM("#bae6fd", 0.5), -0.12, 1.42, 0.47, 0.05);
  B.cyl(0.3, 0.22, M("#111827", 0.7), -0.72, 0.32, 0.42, [Math.PI / 2, 0, 0], 16);
  B.cyl(0.3, 0.22, M("#111827", 0.7), 0.72, 0.32, 0.42, [Math.PI / 2, 0, 0], 16);
  B.ball(0.14, EM("#fef08a", 1.6), 1.02, 0.92, 0.42); // headlight
  B.ball(0.14, EM("#fef08a", 1.6), 1.02, 0.92, -0.1);
  g.add(B.done()); return g;
}
function buildBarrier() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(0.16, 1.15, 0.16, M("#57534e", 0.7), -0.8, 0.58, 0, 0.04);
  B.box(0.16, 1.15, 0.16, M("#57534e", 0.7), 0.8, 0.58, 0, 0.04);
  for (let i = 0; i < 5; i++)
    B.box(0.42, 0.3, 0.08, i % 2 ? M("#f8fafc", 0.6) : EM("#dc2626", 0.5), -0.68 + i * 0.34, 1.18, 0.05, 0.03, [0, 0, 0.0]);
  g.add(B.done()); return g;
}
function buildArrow(color: string) {
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.7, 0.18, 0.08, EM(color, 0.9), -0.2, 0, 0, 0.05);
  B.box(0.58, 0.58, 0.08, EM(color, 0.9), 0.85, 0, 0, 0.05, [0, 0, Math.PI / 4]);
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
  { handR: [1.15, 1.6, 0.6], handL: [-0.85, 1.2, 0.6], head: { turn: 0.5, tilt: 0.14 }, face: panic },
  { handR: [1.1, 1.75, 0.62], handL: [-0.9, 1.5, 0.62], head: { turn: 0.45, tilt: 0.08 }, face: stern },
  { handR: [1.3, 1.85, 0.62], handL: [-0.7, 1.1, 0.6], head: { turn: 0.5, tilt: 0.06 }, face: stern },
  { handR: [1.2, 1.5, 0.62], handL: [-0.85, 1.15, 0.6], head: { turn: 0.4, tilt: 0.05 }, face: proud },
  { handR: [1.25, 1.7, 0.62], handL: [-0.75, 1.2, 0.6], head: { turn: 0.5, tilt: 0.06 }, face: calm },
  { handR: [1.3, 1.45, 0.62], handL: [-0.7, 1.05, 0.6], head: { turn: 0.5, tilt: 0.06 }, face: proud },
  { handR: [1.2, 1.6, 0.62], handL: [-0.8, 1.15, 0.6], head: { turn: 0.5, tilt: 0.05 }, face: proud },
  { handR: [1.25, 1.35, 0.62], handL: [-0.85, 1.0, 0.6], head: { turn: 0.45, tilt: 0.05 }, face: stern },
  { handR: [1.2, 1.55, 0.62], handL: [-0.8, 1.2, 0.6], head: { turn: 0.5, tilt: 0.05 }, face: calm },
  { handR: [1.15, 1.7, 0.62], handL: [-0.9, 1.4, 0.62], head: { turn: 0.5, tilt: 0.08 }, face: panic },
  { handR: [0.55, 2.0, 0.66], handL: [-0.6, 1.7, 0.62], head: { turn: 0.35, tilt: 0.08 }, face: panic },
  { handR: [0.62, 2.05, 0.66], handL: [-0.45, 2.0, 0.66], head: { turn: 0.3, tilt: 0.04 }, face: calm },
  { handR: [1.15, 1.8, 0.62], handL: [-0.9, 1.45, 0.62], head: { turn: 0.45, tilt: 0.06 }, face: stern },
  { handR: [0.78, 2.1, 0.62], handL: [-0.85, 1.3, 0.6], head: { turn: 0.35, tilt: 0.05 }, face: panic },
  { handR: [1.1, 1.8, 0.62], handL: [-0.9, 1.6, 0.62], head: { turn: 0.4, tilt: 0.05 }, face: stern },
  { handR: [0.8, 1.25, 0.62], handL: [-0.8, 1.25, 0.62], head: { turn: 0.4, tilt: 0.04 }, face: calm },
  { handR: [1.25, 1.9, 0.62], handL: [-0.85, 1.35, 0.6], head: { turn: 0.45, tilt: 0.04 }, face: proud },
  { handR: [1.0, 1.95, 0.58], handL: [-0.72, 0.62, 0.62], head: { turn: 0.3, tilt: 0.03 }, face: smile },
  { handR: [1.15, 1.8, 0.62], handL: [-0.8, 1.2, 0.62], head: { turn: 0.35, tilt: 0.04 }, face: proud },
];
const BLINKS = [110, 225, 315, 410, 513, 604, 681, 780, 874, 977, 1087, 1164, 1270, 1376, 1473, 1584, 1667, 1747, 1856, 1955, 2038, 2133, 2208, 2284, 2371, 2479]; // natural blink every 2.5-3.8s (Ali 26 Dec)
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
  if ([0, 8, 10, 14].includes(sc)) { // tez nikalne ki harkat
    pose.hips[1] += Math.abs(Math.sin(t * 7.2)) * 0.055;
    pose.handR[0] += Math.sin(t * 7.2) * 0.18; pose.handL[0] -= Math.sin(t * 7.2) * 0.18;
    pose.footR.p[1] += Math.max(0, Math.sin(t * 7.2)) * 0.22;
    pose.footL.p[1] += Math.max(0, -Math.sin(t * 7.2)) * 0.22;
  }
  if (sc === 2 || sc === 15) { pose.handR[0] += Math.sin(t * 4.6) * 0.14; pose.lean = [0.08, 0]; }
  if (sc === 5 || sc === 6 || sc === 9 || sc === 11) { pose.handR[0] = 1.25 + Math.sin(t * 3.6) * 0.13; }
  if (sc === 99) { pose.handR = [0.55 + Math.sin(t * 5.2) * 0.08, 2.0, 0.66];
    if (pose.head) pose.head.tilt += Math.sin(t * 5.2) * 0.06; } // khaansi
  if (sc === 99) { pose.handR = [0.62 + Math.sin(t * 3.4) * 0.09, 2.05, 0.66];
    pose.handL = [-0.45 - Math.sin(t * 3.4) * 0.09, 2.0, 0.66]; }
  if (sc === 12) { pose.handR[0] += Math.sin(F * 2.8) * 0.16; pose.handL[0] -= Math.sin(F * 2.8) * 0.16; }
  if (sc === 13) { pose.handR[1] = 2.1 + Math.sin(t * 4.0) * 0.06; }
  if (sc === 14) { pose.handR[0] += Math.sin(F * 2.3) * 0.16; pose.handL[0] += Math.cos(F * 2.3) * 0.16;
    if (pose.head) pose.head.turn += Math.sin(t * 5.0) * 0.13; }
  if (sc === 15) { pose.hips[1] -= Math.abs(Math.sin(t * 2.0)) * 0.012; }
  if (sc === 18) { pose.handR[0] = 1.0 + Math.sin(F * 2.2) * 0.2;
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
  // horizontal rang-bandiyan topic rang par (gehra neela samandar, amber warning strip, purple nahi)
  // wall z=-3.6 hai, is liye bandiyan us ke aage -3.52/-3.53 par
  flat(28,0.42,"#f59e0b",0,7.8,-3.52);
  flat(28,1.5,"#082f49",0,4.9,-3.53,0,0.55);
  flat(28,0.9,"#075985",0,2.15,-3.53,0,0.5);
  // converging zameen lakeerein subject/vanishing point ki taraf
  for (const sx of [-2.6,-1.3,0,1.3,2.6]) {
    const len=7.5, ang=Math.atan2(-sx,7.5);
    const m=new THREE.Mesh(new THREE.BoxGeometry(0.07,0.02,len),
      new THREE.MeshBasicMaterial({color:"#bae6fd",transparent:true,opacity:0.45,depthWrite:false}));
    m.position.set(sx*0.62,0.015,0.4); m.rotation.y=ang; m.userData.noInk=true; g.add(m);
  }
  // kata hua foreground prop: toota sign right kinare se kata, khamba zameen se juda, saaya right
  const fg=new THREE.Group(); fg.name="bgFg";
  const signPost=new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.09,2.1,10),M("#475569",0.6));
  signPost.position.set(1.82,0.42,2.08); signPost.rotation.z=0.2; fg.add(signPost);
  const postBase=new THREE.Mesh(new THREE.BoxGeometry(0.36,0.09,0.36),M("#334155",0.8));
  postBase.position.set(2.02,-0.05,2.08); fg.add(postBase);
  const signB=new THREE.Mesh(new THREE.BoxGeometry(1.2,0.74,0.08),M("#0e7490",0.65));
  signB.position.set(1.98,1.28,2.08); signB.rotation.z=0.2; fg.add(signB);
  const signLine=new THREE.Mesh(new THREE.BoxGeometry(0.85,0.13,0.09),EM("#ffffff",0.7));
  signLine.position.set(1.98,1.4,2.09); signLine.rotation.z=0.2; fg.add(signLine);
  const signLine2=new THREE.Mesh(new THREE.BoxGeometry(0.6,0.11,0.09),EM("#bae6fd",0.6));
  signLine2.position.set(1.92,1.14,2.09); signLine2.rotation.z=0.2; fg.add(signLine2);
  const plank=new THREE.Mesh(new THREE.BoxGeometry(0.95,0.13,0.07),M("#155e75",0.8));
  plank.position.set(2.35,0.02,2.35); plank.rotation.set(0,0.5,0.05); fg.add(plank);
  const sh=new THREE.Mesh(new THREE.CircleGeometry(1.5,28),
    new THREE.MeshBasicMaterial({color:"#04202e",transparent:true,opacity:0.38,depthWrite:false}));
  sh.rotation.x=-Math.PI/2; sh.scale.set(1.25,0.22,1); sh.position.set(2.3,0.02,2.3); sh.userData.noInk=true; fg.add(sh);
  g.add(fg);
  return g;
}


/* ---- Topic VFX (Ali 27 Dec): tirchhi barish, hawa lakeerein, udta malba ---- */
function buildTopicVfx() {
  const g = new THREE.Group(); const rain: THREE.Mesh[] = []; const wind: THREE.Mesh[] = []; const debris: THREE.Mesh[] = [];
  for (let i = 0; i < 26; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.42, 0.035),
      new THREE.MeshBasicMaterial({ color: "#7dd3fc", transparent: true, opacity: 0.8, depthWrite: false }));
    m.rotation.z = 0.42; m.userData.noInk = true; g.add(m); rain.push(m);
  }
  for (let i = 0; i < 9; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.045, 0.045),
      new THREE.MeshBasicMaterial({ color: "#e0f2fe", transparent: true, opacity: 0.55, depthWrite: false }));
    m.userData.noInk = true; g.add(m); wind.push(m);
  }
  const dcols = ["#b45309", "#64748b", "#0e7490", "#e2e8f0"];
  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.13, 0.08), M(dcols[i % 4], 0.8));
    m.userData.noInk = true; g.add(m); debris.push(m);
  }
  g.visible = false; return { g, rain, wind, debris };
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
  const storm = buildStorm(); root.add(storm);
  const wave = buildWave(); root.add(wave);
  const graph = buildGraph(); root.add(graph);
  const gauge = buildGauge(); root.add(gauge);
  const depth = buildDepth(); root.add(depth);
  const rain = buildRain(); root.add(rain);
  const board = buildBoard(); root.add(board);
  const house = buildHouse(); root.add(house);
  const phone = buildPhone(); root.add(phone);
  const map = buildMap(); root.add(map);
  const bag = buildGoBag(); root.add(bag);
  const car = buildCar(); root.add(car);
  const barrier = buildBarrier(); root.add(barrier);
  const arrowOut = buildArrow("#22c55e"); arrowOut.position.set(0.2, 4.15, -0.7); root.add(arrowOut);
  const chipAt = (lines2: string[], w: number, accent?: string) => {
    const c = chip(lines2, w, accent); c.position.set(0.1, 5.42, 0.25); root.add(c); return c;
  };
  const chips: Record<string, THREE.Mesh> = {
    cat1: chipAt(["CATEGORY 1?", "THEY STAY HOME"], 3.1, "#fca5a5"),
    trap: chipAt(["THE TRAP:", "CATEGORY = WIND ONLY"], 3.4, "#fca5a5"),
    nothing: chipAt(["NOTHING ABOUT SURGE", "NOTHING ABOUT RAIN"], 3.5, "#fca5a5"),
    nhc: chipAt(["NHC: SURGE IS", "THE LEADING KILLER"], 3.4, "#7dd3fc"),
    count: chipAt(["SURGE ~HALF · RAIN ~1/4", "WIND UNDER 1 IN 10"], 3.6, "#7dd3fc"),
    ian: chipAt(["HURRICANE IAN 2022", "SURGE TOOK 41 LIVES"], 3.5, "#fca5a5"),
    order: chipAt(["SURGE ORDER COMES?", "CATEGORY? LEAVE ANYWAY"], 3.6, "#a3e635"),
    zone: chipAt(["KNOW YOUR ZONE", "BEFORE, NOT DURING"], 3.3, "#a3e635"),
    higher: chipAt(["HIGHER GROUND KNOWN", "LEAVE EARLY ENOUGH"], 3.4, "#a3e635"),
    drive: chipAt(["NEVER DRIVE INTO", "MOVING WATER"], 3.2, "#fca5a5"),
    foot: chipAt(["6 INCHES KNOCKS YOU", "1 FOOT SWEEPS A CAR"], 3.5, "#fca5a5"),
    slow: chipAt(["SLOW WEAK STORM", "CAN DUMP MORE RAIN"], 3.4, "#7dd3fc"),
    rule: chipAt(["RUN FROM WATER", "HIDE FROM WIND"], 3.2, "#a3e635"),
    official: chipAt(["OFFICIAL ORDERS", "OUTRANK YOUR GUESS"], 3.4, "#fde047"),
    early: chipAt(["LEAVE EARLY", "LATE MAY BE IMPOSSIBLE"], 3.5, "#a3e635"),
    fear: chipAt(["FEAR THE WATER", "NOT THE NUMBER"], 3.2, "#7dd3fc"),
    question: chipAt(["STAY FOR CATEGORY 1?", "TELL ME BELOW"], 3.4, "#fde047"),
  };
  const xIcon = icon("x", 1.2); root.add(xIcon);
  const tickIcon = icon("tick", 1.2); root.add(tickIcon);
  const chars = new THREE.Group(); chars.scale.setScalar(D); root.add(chars);
  const apply = (sc: number, F: number) => {
    const t = F / FPS;
    // har prop RIGHT, hero LEFT se saaf faasla — mixup nahi
    // TOPIC VFX: barish tirchhi girti, hawa lakeerein + malba right udta hai
    topicVfx.g.visible = [0, 2, 3, 13, 14].includes(sc);
    if (topicVfx.g.visible) {
      topicVfx.rain.forEach((m, i) => {
        const ph = (t * 1.15 + i * 0.038) % 1;
        m.position.set(0.35 + (i % 9) * 0.31 - ph * 0.85, 4.35 - ph * 3.9, 0.4 + (i % 3) * 0.22);
      });
      topicVfx.wind.forEach((m, i) => {
        const ph = (t * 0.85 + i * 0.11) % 1;
        m.position.set(-0.7 + ph * 3.9, 1.15 + (i % 5) * 0.52 + Math.sin(ph * 7 + i) * 0.09, 0.55);
        (m.material as THREE.MeshBasicMaterial).opacity = 0.55 * Math.sin(ph * Math.PI);
      });
      topicVfx.debris.forEach((m, i) => {
        const ph = (t * 0.5 + i * 0.125) % 1;
        m.position.set(0.15 + ph * 3.1, 0.75 + (i % 4) * 0.55 + Math.sin(ph * Math.PI) * 0.55, 0.62);
        m.rotation.set(t * (2 + i * 0.4), t * 1.6, t * 2.4 + i);
      });
    }
    storm.visible = [0, 13].includes(sc);
    if (storm.visible) { storm.scale.setScalar(sc === 13 ? 0.92 : 1.12);
      storm.position.set(1.55, 0.55, -0.55); storm.rotation.z = Math.sin(t * 2.6) * 0.04; }
    wave.visible = [0, 3, 4, 7, 14, 17].includes(sc);
    if (wave.visible) { const s = sc === 0 ? 0.68 : sc === 17 ? 0.78 : 0.9;
      wave.scale.setScalar(s); wave.position.set(sc === 0 ? 2.2 : 1.5, 0.42 + Math.sin(t * 3.0) * 0.05, -0.5);
      wave.rotation.z = Math.sin(t * 2.2) * 0.02; }
    gauge.visible = [2].includes(sc);
    if (gauge.visible) { gauge.scale.setScalar(1.15); gauge.position.set(1.72, 0.55, -0.45);
      gauge.rotation.z = Math.sin(t * 3.4) * 0.03; }
    graph.visible = [5, 6].includes(sc);
    if (graph.visible) { graph.scale.setScalar(1.12); graph.position.set(1.72, 0.5, -0.5); }
    board.visible = [1, 15].includes(sc);
    if (board.visible) { board.scale.setScalar(1.12); board.position.set(1.6, 0.5, -0.5);
      board.rotation.z = Math.sin(t * 2.0) * 0.015; }
    house.visible = [7].includes(sc);
    if (house.visible) { house.scale.setScalar(sc === 1 ? 0.72 : 0.85);
      house.position.set(2.35, 0.5, -0.85); }
    phone.visible = [8, 15].includes(sc);
    if (phone.visible) { phone.scale.setScalar(sc === 15 ? 0.72 : 0.95);
      phone.position.set(sc === 15 ? 2.45 : 1.35, 0.55 + Math.abs(Math.sin(t * 4.4)) * 0.05, -0.45);
      phone.rotation.z = Math.sin(t * 7.0) * 0.03; }
    map.visible = [9, 10].includes(sc);
    if (map.visible) { map.scale.setScalar(1.12); map.position.set(1.72, 0.72, -0.5);
      map.rotation.z = Math.sin(t * 2.2) * 0.015; }
    bag.visible = [8, 16, 18].includes(sc);
    if (bag.visible) { bag.scale.setScalar(0.82);
      bag.position.set(sc === 8 ? 2.35 : 1.7, 0.5 + Math.abs(Math.sin(t * 3.2)) * 0.04, -0.45); }
    car.visible = [10, 11, 12].includes(sc);
    if (car.visible) { car.scale.setScalar(sc === 12 ? 0.72 : sc === 11 ? 0.78 : 1.0);
      car.position.set(sc === 11 ? 2.25 : sc === 12 ? 2.2 : 1.55, 0.5, -0.35); }
    depth.visible = [11, 12].includes(sc);
    if (depth.visible) { depth.scale.setScalar(0.9); depth.position.set(0.85, 0.42, 0.1); }
    barrier.visible = [11].includes(sc);
    if (barrier.visible) { barrier.scale.setScalar(0.8); barrier.position.set(2.5, 0.5, 0.35); }
    rain.visible = [3, 13].includes(sc);
    if (rain.visible) { rain.scale.setScalar(sc === 3 ? 0.85 : 1.1);
      rain.position.set(sc === 3 ? 2.3 : 1.6, 0.55 + Math.sin(t * 2.8) * 0.04, -0.55); }
    arrowOut.visible = [8, 14].includes(sc);
    if (arrowOut.visible) arrowOut.position.x = 0.2 + Math.sin(t * 4.0) * 0.14;
    const show = (c: THREE.Mesh, on: boolean) => { c.visible = on;
      if (on) c.scale.setScalar(0.94 + Math.sin(t * 3.6) * 0.035); };
    show(chips.cat1, sc === 1); show(chips.trap, sc === 2); show(chips.nothing, sc === 3);
    show(chips.nhc, sc === 4); show(chips.count, sc === 5 || sc === 6); show(chips.ian, sc === 7);
    show(chips.order, sc === 8); show(chips.zone, sc === 9); show(chips.higher, sc === 10);
    show(chips.drive, sc === 11); show(chips.foot, sc === 12); show(chips.slow, sc === 13);
    show(chips.rule, sc === 14); show(chips.official, sc === 15); show(chips.early, sc === 16);
    show(chips.fear, sc === 17); show(chips.question, sc === 18);
    const xOn = [1, 2, 11].includes(sc), tickOn = [8, 9, 14, 15].includes(sc);
    xIcon.visible = xOn; tickIcon.visible = tickOn;
    const popS = 1 + Math.sin(t * 4.2) * 0.06;
    xIcon.position.set(-1.62, 4.35, -0.6); xIcon.scale.setScalar(popS * 0.82);
    tickIcon.position.set(-1.62, 4.35, -0.6); tickIcon.scale.setScalar(popS * 0.82);
  };
  return {
    root, chars, apply,
    load: async () => { /* gehra neela samandar hi background hai */ },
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
const PUNCH: [string, number][] = [["hurricane", 0], ["category", 0], ["trap", 0], ["surge", 0],
  ["leading", 0], ["half", 0], ["quarter", 0], ["Ian", 0], ["leave", 0], ["zone", 0],
  ["higher", 0], ["never", 0], ["foot", 0], ["slow", 0], ["Run", 0], ["Official", 0],
  ["early", 0], ["Fear", 0], ["stay", 1]];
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
// hero LEFT alag, aag/props RIGHT — faasla saaf, mixup nahi
const heroAt = (sc: number, F: number): { pos: V3; scale: number; rotZ?: number } => {
  const t = F / FPS, bob = Math.abs(Math.sin(t * 3.4)) * 0.035;
  void sc;
  return { pos: [-1.22, 1.12 + bob, 0.05], scale: 1.78 };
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
    const a = mk(heroAt(sc, F), heroPose(sc, F), homeStyle);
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
        <div style={{ fontSize: 84, whiteSpace: "nowrap" }}>WIND OR WATER?</div>
        <div style={{ fontSize: 92, whiteSpace: "nowrap" }}><span style={{ color: "#fca5a5" }}>WHAT KILLS MORE?</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#0c4a6e" }}>
    <ThreeCanvas width={WIDTH} height={HEIGHT} gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 60, near: 0.05, far: 400 }}>
      <Inner />
    </ThreeCanvas>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 82% 72% at 50% 46%, rgba(0,0,0,0) 58%, rgba(8,47,73,0.35) 100%)", pointerEvents: "none" }} />
    <Hook />
    <Captions />
  </AbsoluteFill>
);

const Root: React.FC = () => (
  <Composition id="ChristmasFilm" component={Film} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);
registerRoot(Root);
