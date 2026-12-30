// PaperD Films Survival Week 22 · "Heatstroke? Cool Him Before Giving Water." slot 2 Jan 19:00 PKT
// CDC/NWS: confused + garam laal jild = heatstroke ho sakta hai, 103F+, medical emergency.
// Tartib saaf: CALL 911, thandi jagah, kapde dheele, COOL FIRST (bath best, warna geelay kapde,
// barf sar/gardan/baghal/jaangh), Korey Stringer 2001 waqia, peene ko kuch nahi. Exhaustion alag: paseena+clammy, shade+ghoont.
// Character FINAL lock: gol face + wahi torso, patli kaali lakir tangen/baazu, chhote haath 0.48,
// hero narangi runner + cap LEFT, dost laal runner CENTER-RIGHT, prop FAR RIGHT — mixup bilkul nahi.
// Background peela garam maidan tez dhoop (purple nahi), caption Style 8, hook 5s, camera tez.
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
const STARTS = ["He's confused", "That kind first", "This may be heatstroke",
  "Do not wait", "Call nine one", "Move him to", "Then cool him",
  "No bath Cover", "Put ice or", "NFL player Korey", "Give him nothing",
  "Here is the split", "For that move", "But confusion fainting", "That is heatstroke until",
  "Call Move Cool", "Would you have"].map(seqF);
export const BOUNDS = [0, ...STARTS.slice(1).map((f) => Math.max(1, f - 5)), FRAMES];
const NSC = 17;
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < NSC; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };
const ease = (q: number) => q * q * (3 - 2 * q);

const homeStyle: Style3 = {
  stripeA: "#f97316", stripeB: "#ea580c", bandana: "#7c2d12", dots: "#ffedd5",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  hat: { t: "cap", color: "#f97316", visor: "#9a3412", band: "#facc15" },
  hair: { color: "#1f130c", theta: 0.98, amp: 0.03, spikes: 2, tufts: 0, vol: 0.02 },
  clothes: [
    { t: "plain", color: "#f97316" },
    { t: "band", s0: 0.3, s1: 0.42, color: "#ffffff" },
    { t: "band", s0: 0.78, s1: 0.9, color: "#164e63" },
  ],
};
const victimStyle: Style3 = {
  stripeA: "#dc2626", stripeB: "#b91c1c", bandana: "#7f1d1d", dots: "#fee2e2",
  skin: "#FFC4A3", skinShade: [0.96, 0.62, 0.48], width: 1.32, size: 1.06,
  hat: { t: "cap", color: "#dc2626", visor: "#7f1d1d", band: "#ffffff" },
  hair: { color: "#2a1608", theta: 0.98, amp: 0.03, spikes: 2, tufts: 0, vol: 0.02 },
  clothes: [
    { t: "plain", color: "#dc2626" },
    { t: "band", s0: 0.3, s1: 0.42, color: "#ffffff" },
    { t: "band", s0: 0.78, s1: 0.9, color: "#1e3a8a" },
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
  gr.addColorStop(0, "#f59e0b"); gr.addColorStop(0.5, "#fbbf24"); gr.addColorStop(0.82, "#fde68a"); gr.addColorStop(1, "#fef3c7");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = "rgba(255,255,220,0.98)"; g.beginPath(); g.arc(860, 140, 86, 0, 7); g.fill(); g.fillStyle="rgba(249,115,22,0.85)"; g.beginPath(); g.arc(860,140,62,0,7); g.fill();
  g.fillStyle = "rgba(255,237,213,0.5)";
  for (let i = 0; i < 7; i++) { g.beginPath(); g.ellipse(120 + i * 140, 120 + (i % 3) * 70, 150, 34, 0, 0, 7); g.fill(); }
  const hill = (x: number, w: number, h: number, col: string) => {
    g.fillStyle = col; g.beginPath(); g.moveTo(x - w / 2, 1024);
    g.quadraticCurveTo(x, 1024 - h * 1.25, x + w / 2, 1024); g.closePath(); g.fill();
  };
  hill(180, 700, 300, "#d97706"); hill(860, 760, 350, "#b45309"); hill(520, 620, 220, "#f59e0b");
  const pine = (x: number, h: number, col: string) => {
    g.fillStyle = "#78350f"; g.fillRect(x - 9, 1024 - h * 0.22, 18, h * 0.22);
    g.fillStyle = col;
    for (let k = 0; k < 3; k++) {
      const w = h * (0.42 - k * 0.1), y = 1024 - h * 0.18 - k * h * 0.26;
      g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x + w / 2, y); g.lineTo(x, y - h * 0.34); g.closePath(); g.fill();
    }
  };
  pine(52, 460, "#92400e"); pine(972, 500, "#92400e");
});
const floorTex = tex(1024, 512, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, "#eab308"); gr.addColorStop(0.5, "#ca8a04"); gr.addColorStop(1, "#a16207");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
  g.fillStyle = "rgba(254,249,195,0.35)";
  for (let i = 0; i < 110; i++) { g.beginPath(); g.ellipse((i * 173) % 1024, (i * 97) % 420, 22, 6, 0, 0, 7); g.fill(); }
  g.strokeStyle = "rgba(120,53,15,0.5)"; g.lineWidth = 8;
  for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(0, 70 + i * 95); g.lineTo(1024, 30 + i * 95); g.stroke(); }
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(2, 1);
const chipTex = (lines: string[], accent = "#fde047") => tex(640, 320, (g) => {
  g.clearRect(0, 0, 640, 320);
  g.beginPath(); g.roundRect(14, 14, 612, 292, 46);
  g.fillStyle = "rgba(69,26,3,0.96)"; g.fill();
  g.lineWidth = 12; g.strokeStyle = "#f97316"; g.stroke();
  g.textAlign = "center";
  const n = lines.length;
  lines.forEach((ln, i) => {
    const size = ln.length > 17 ? 44 : ln.length > 14 ? 52 : ln.length > 11 ? 62 : ln.length > 8 ? 76 : 100;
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


/* ---------- heatstroke props: hero LEFT, dost CENTER-RIGHT, prop FAR RIGHT, faasla saaf ---------- */
function buildThermometer() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(0.55, 2.5, 0.22, M("#f8fafc", 0.55), 0, 1.65, 0, 0.16);
  B.box(0.24, 1.95, 0.08, EM("#dc2626", 0.95), 0, 1.72, 0.14, 0.08);
  B.ball(0.34, EM("#dc2626", 1.0), 0, 0.52, 0.12);
  for (let i = 0; i < 6; i++) B.box(0.2, 0.06, 0.05, M("#111827", 0.6), 0.38, 0.95 + i * 0.34, 0.14, 0.02);
  B.ball(0.13, EM("#facc15", 1.0), 0, 2.78, 0.14);
  g.add(B.done()); return g;
}
function buildBottle() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.42, 1.55, M("#38bdf8", 0.35), 0, 1.15, 0, [0,0,0], 18);
  B.cyl(0.2, 0.45, M("#0284c7", 0.4), 0, 2.1, 0, [0,0,0], 14);
  B.box(0.34, 0.22, 0.34, M("#1d4ed8", 0.5), 0, 2.42, 0, 0.05);
  B.box(0.7, 0.55, 0.06, M("#ffffff", 0.6), 0, 1.2, 0.42, 0.04);
  B.ball(0.16, EM("#38bdf8", 0.9), 0, 1.2, 0.48, [0.8, 1.2, 0.4]);
  g.add(B.done()); return g;
}
function buildClock() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.85, 0.16, M("#f8fafc", 0.55), 0, 1.85, 0, [Math.PI/2,0,0], 28);
  B.cyl(0.72, 0.18, M("#fef3c7", 0.55), 0, 1.85, 0.02, [Math.PI/2,0,0], 28);
  B.box(0.09, 0.62, 0.06, EM("#dc2626", 0.9), 0.18, 2.05, 0.16, 0.02, [0,0,-0.6]);
  B.box(0.08, 0.45, 0.06, M("#111827", 0.6), -0.14, 1.98, 0.16, 0.02, [0,0,0.7]);
  B.ball(0.12, M("#111827", 0.6), 0, 1.85, 0.18);
  B.box(0.2, 0.8, 0.2, M("#92400e", 0.7), 0, 0.55, 0, 0.04);
  g.add(B.done()); return g;
}
function buildTree() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.22, 1.9, M("#78350f", 0.85), 0, 1.0, 0, [0,0,0.08], 12);
  B.ball(1.05, M("#15803d", 0.95), 0, 2.65, 0, [1.25, 0.85, 0.8]);
  B.ball(0.75, M("#16a34a", 0.95), -0.75, 2.3, 0.1, [1.1, 0.8, 0.75]);
  B.ball(0.7, M("#166534", 0.95), 0.75, 2.35, 0.05, [1.1, 0.8, 0.75]);
  B.ball(0.9, M("#14532d", 0.9), 0, 0.28, 0.35, [1.7, 0.32, 0.9]); // shade
  g.add(B.done()); return g;
}
function buildPhone() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(0.95, 1.85, 0.14, M("#111827", 0.45), 0, 1.35, 0, 0.12);
  B.box(0.78, 1.55, 0.05, EM("#dc2626", 0.8), 0, 1.38, 0.09, 0.05);
  B.ball(0.2, EM("#ffffff", 1.1), 0, 1.85, 0.14);
  B.box(0.55, 0.13, 0.05, M("#ffffff", 0.6), 0, 1.38, 0.13, 0.03);
  B.box(0.42, 0.13, 0.05, M("#ffffff", 0.6), 0, 1.12, 0.13, 0.03);
  g.add(B.done()); return g;
}
function buildDoor() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.7, 2.7, 0.18, M("#e0f2fe", 0.7), 0, 1.5, 0, 0.06);
  B.box(1.35, 2.35, 0.1, M("#0369a1", 0.6), 0, 1.42, 0.12, 0.05);
  B.box(1.05, 0.5, 0.06, EM("#bae6fd", 0.8), 0, 2.25, 0.2, 0.04); // AC vent
  for (let i = 0; i < 3; i++) B.box(0.9, 0.07, 0.04, M("#0369a1", 0.6), 0, 2.12 + i * 0.14, 0.24, 0.02);
  B.ball(0.09, EM("#facc15", 0.9), 0.48, 1.35, 0.22);
  for (let i = 0; i < 4; i++) B.ball(0.11, EM("#7dd3fc", 0.9), -0.45 + i * 0.3, 1.75 - (i % 2) * 0.22, 0.3, [1, 1.5, 0.6]);
  g.add(B.done()); return g;
}
function buildTub() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(2.25, 0.95, 1.05, M("#f8fafc", 0.5), 0, 0.72, 0, 0.18);
  B.box(2.0, 0.22, 0.82, M("#38bdf8", 0.35), 0, 1.22, 0, 0.1); // thanda paani
  for (let i = 0; i < 7; i++) B.box(0.28, 0.2, 0.28, M("#e0f2fe", 0.4), -0.85 + i * 0.28, 1.38, (i % 2 ? 0.18 : -0.15), 0.05, [0, i * 0.4, 0]);
  B.cyl(0.09, 0.55, M("#94a3b8", 0.4), -1.0, 1.45, -0.3, [0,0,0], 10);
  B.box(0.45, 0.1, 0.12, M("#94a3b8", 0.4), -0.82, 1.72, -0.3, 0.04);
  g.add(B.done()); return g;
}
function buildCloths() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.07, 2.1, M("#57534e", 0.6), -0.85, 1.15, 0, [0,0,0], 10);
  B.cyl(0.07, 2.1, M("#57534e", 0.6), 0.85, 1.15, 0, [0,0,0], 10);
  B.cyl(0.06, 1.85, M("#57534e", 0.6), 0, 2.18, 0, [0,0,Math.PI/2], 10);
  const cols = ["#38bdf8", "#7dd3fc", "#0ea5e9"];
  cols.forEach((c, i) => B.box(0.5, 1.05, 0.08, M(c, 0.75), -0.55 + i * 0.55, 1.62, 0.05, 0.05));
  for (let i = 0; i < 6; i++) B.ball(0.07, EM("#bae6fd", 0.9), -0.7 + i * 0.28, 0.92, 0.15, [0.8, 1.4, 0.6]);
  g.add(B.done()); return g;
}
function buildIceBoard() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.95, 1.9, 0.12, M("#e0f2fe", 0.65), 0, 1.55, 0, 0.08);
  const pos: [number, number][] = [[-0.48, 2.0], [0.48, 2.0], [-0.48, 1.15], [0.48, 1.15]];
  pos.forEach(([x, y]) => { B.box(0.68, 0.62, 0.16, EM("#38bdf8", 0.75), x, y, 0.14, 0.1);
    B.ball(0.13, M("#ffffff", 0.5), x, y, 0.26, [1, 1, 0.5]); });
  B.cyl(0.08, 0.65, M("#475569", 0.6), -0.7, 0.32, 0, [0,0,0], 10);
  B.cyl(0.08, 0.65, M("#475569", 0.6), 0.7, 0.32, 0, [0,0,0], 10);
  g.add(B.done()); return g;
}
function buildHelmet() {
  // Korey Stringer 2001: bara football helmet stand par, garam maidan, saath football
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.09, 1.0, M("#475569", 0.6), 0, 0.55, 0, [0,0,0], 10);
  B.box(0.85, 0.14, 0.5, M("#334155", 0.6), 0, 0.1, 0, 0.05);
  B.ball(0.92, M("#4c1d95", 0.45), 0, 1.98, 0, [1.08, 0.98, 1.02]); // helmet shell
  B.box(0.2, 0.16, 1.3, EM("#facc15", 0.55), 0, 2.8, 0.02, 0.06); // oopar gold stripe
  B.ball(0.3, M("#ffffff", 0.5), -0.96, 2.18, 0.18, [0.3, 0.75, 1.1]); // side horn nishan
  B.ball(0.3, M("#ffffff", 0.5), 0.96, 2.18, 0.18, [0.3, 0.75, 1.1]);
  B.ball(0.17, M("#1e1b2e", 0.6), -0.92, 1.92, 0.3, [0.3, 1, 1]); // ear hole
  B.ball(0.17, M("#1e1b2e", 0.6), 0.92, 1.92, 0.3, [0.3, 1, 1]);
  // facemask: grey jaali saamne, chehra khula
  for (const mx of [-0.38, 0, 0.38]) B.cyl(0.04, 0.78, M("#cbd5e1", 0.4), mx, 1.66, 0.94, [0,0,0], 8);
  for (const my of [1.36, 1.68, 1.98]) B.cyl(0.04, 0.92, M("#cbd5e1", 0.4), 0, my, 0.94, [0,0,Math.PI/2], 8);
  B.box(0.5, 0.14, 0.1, M("#f8fafc", 0.55), 0, 1.24, 0.86, 0.05); // chin strap
  // football stand ke paas zameen par
  B.ball(0.34, M("#92400e", 0.65), 0.66, 0.3, 0.48, [1.45, 0.85, 0.85]);
  B.box(0.07, 0.42, 0.5, M("#ffffff", 0.55), 0.42, 0.3, 0.48, 0.03);
  B.box(0.07, 0.42, 0.5, M("#ffffff", 0.55), 0.9, 0.3, 0.48, 0.03);
  g.add(B.done()); return g;
}
function buildCoolCloths() {
  // dost ke torso par geelay neelay kapde — cooling jaari hai (chehra/aankhein khuli)
  const g = new THREE.Group(); const B = new Builder();
  B.box(0.84, 0.27, 0.1, M("#38bdf8", 0.75), 0, 0.28, 0, 0.06, [0,0,0.05]);
  B.box(0.9, 0.28, 0.1, M("#0ea5e9", 0.75), 0, -0.02, 0.02, 0.06, [0,0,-0.04]);
  B.box(0.82, 0.26, 0.1, M("#7dd3fc", 0.75), 0, -0.31, 0, 0.06, [0,0,0.03]);
  for (let i = 0; i < 5; i++) B.ball(0.06, EM("#bae6fd", 0.9), -0.34 + i * 0.17, -0.56, 0.08, [0.8, 1.5, 0.6]);
  g.add(B.done()); return g;
}
function buildDroplets() {
  const g = new THREE.Group(); const B = new Builder();
  for (let i = 0; i < 12; i++)
    B.ball(0.13, EM("#38bdf8", 0.9), -0.85 + (i % 4) * 0.55, 2.45 - Math.floor(i / 4) * 0.62, 0.1, [0.8, 1.45, 0.7]);
  g.add(B.done()); return g;
}
function buildWarning() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.55, 1.55, 0.12, EM("#facc15", 0.55), 0, 1.95, 0, 0.08, [0,0,Math.PI/4]);
  B.box(0.2, 0.85, 0.08, M("#111827", 0.6), 0, 2.05, 0.12, 0.04);
  B.ball(0.14, M("#111827", 0.6), 0, 1.42, 0.12);
  B.cyl(0.08, 0.95, M("#57534e", 0.6), 0, 0.5, 0, [0,0,0], 10);
  g.add(B.done()); return g;
}
function buildAmbulance() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(2.2, 1.25, 0.95, M("#f8fafc", 0.55), 0, 1.15, 0, 0.1);
  B.box(0.75, 0.8, 0.9, M("#e2e8f0", 0.55), 1.35, 0.95, 0, 0.1);
  B.box(0.6, 0.42, 0.06, EM("#bae6fd", 0.6), 1.35, 1.12, 0.48, 0.04);
  B.box(0.65, 0.2, 0.06, EM("#dc2626", 0.9), -0.35, 1.35, 0.5, 0.03);
  B.box(0.2, 0.65, 0.06, EM("#dc2626", 0.9), -0.35, 1.35, 0.5, 0.03);
  B.ball(0.16, EM("#dc2626", 1.6), -0.55, 1.95, 0.25);
  B.ball(0.16, EM("#2563eb", 1.6), 0.05, 1.95, 0.25);
  B.cyl(0.3, 0.22, M("#111827", 0.7), -0.75, 0.32, 0.42, [Math.PI/2,0,0], 16);
  B.cyl(0.3, 0.22, M("#111827", 0.7), 0.95, 0.32, 0.42, [Math.PI/2,0,0], 16);
  g.add(B.done()); return g;
}
function buildCup() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.38, 0.85, M("#ffffff", 0.5), 0, 1.0, 0, [0,0,0], 18, 0.46);
  B.cyl(0.4, 0.14, M("#38bdf8", 0.4), 0, 1.38, 0, [0,0,0], 18);
  B.ball(0.13, EM("#38bdf8", 0.9), 0, 1.0, 0.42, [0.8, 1.2, 0.4]);
  g.add(B.done()); return g;
}

const F_ = (p: Partial<Face>): Face => ({ eyes: "O", mouth: "line", brows: { ang: 0.05, height: 0.01 }, ...p });
const panic = F_({ mouth: "o", mouthOpen: 0.85, brows: { ang: -0.32, height: 0.09 } });
const smile = F_({ mouth: "smile", mouthOpen: 0.7, brows: { ang: 0.1, height: 0.03 } });
const proud = F_({ mouth: "smile", mouthOpen: 0.55, brows: { ang: 0.16, height: 0.02 } });
const stern = F_({ mouth: "teeth", brows: { ang: 0.34, height: -0.02 } });
const calm = F_({ mouth: "smile", mouthOpen: 0.35, brows: { ang: 0.06, height: 0.02 } });
const standFeet = { footR: { p: [-0.35, -1.18, 0.08] as V3, heading: 0 }, footL: { p: [0.35, -1.18, 0.08] as V3, heading: 0 } };
const HPOSES: Partial<Pose3>[] = Array.from({ length: 17 }, (_, i) => ({
  handR: [1.2, 1.65, 0.62] as V3, handL: [-0.85, 1.2, 0.6] as V3,
  head: { turn: 0.45, tilt: 0.06 },
  face: [0,1,2,3,10,13].includes(i) ? panic : [4,5,6,7,8,9,14,15].includes(i) ? stern : calm,
}));
HPOSES[3] = { handR: [0.9, 1.9, 0.66], handL: [-0.9, 1.9, 0.66], head: { turn: 0.35, tilt: 0.05 }, face: stern }; // mana
HPOSES[4] = { handR: [0.55, 2.0, 0.66], handL: [-0.7, 1.25, 0.6], head: { turn: 0.3, tilt: 0.06 }, face: panic }; // phone kaan par
HPOSES[10] = { handR: [1.3, 1.9, 0.66], handL: [-0.9, 1.9, 0.66], head: { turn: 0.4, tilt: 0.05 }, face: stern }; // bottle roko
const VPOSES: Partial<Pose3>[] = Array.from({ length: 17 }, () => ({
  handR: [0.75, 0.85, 0.55] as V3, handL: [-0.75, 0.85, 0.55] as V3,
  head: { turn: -0.25, tilt: 0.22 }, face: panic,
}));
VPOSES[6] = { handR: [0.85, 1.25, 0.6], handL: [-0.85, 1.25, 0.6], head: { turn: -0.2, tilt: 0.14 }, face: panic }; // tub mein
VPOSES[11] = { handR: [0.8, 1.0, 0.55], handL: [-0.8, 1.0, 0.55], head: { turn: -0.2, tilt: 0.12 }, face: stern }; // exhaustion
VPOSES[12] = { handR: [0.45, 1.95, 0.66], handL: [-0.75, 1.0, 0.55], head: { turn: -0.15, tilt: 0.06 }, face: calm }; // ghoont
VPOSES[15] = { handR: [0.85, 1.45, 0.6], handL: [-0.85, 1.45, 0.6], head: { turn: -0.2, tilt: 0.05 }, face: calm };
VPOSES[16] = { handR: [0.9, 1.6, 0.6], handL: [-0.9, 1.6, 0.6], head: { turn: -0.2, tilt: 0.04 }, face: smile };
const BLINKS = [112, 217, 319, 417, 530, 617, 723, 806, 912, 991, 1103, 1218, 1309, 1412, 1500, 1578, 1683, 1798, 1881, 1994, 2107, 2210, 2315, 2418, 2521, 2628]; // natural blink every 2.5-3.8s (Ali 26 Dec)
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
  if ([0, 2, 6, 8, 14].includes(sc)) { pose.handR[0] += Math.sin(t * 4.6) * 0.14; pose.lean = [0.08, 0]; }
  if ([3, 10].includes(sc)) { pose.handR[0] += Math.sin(F * 2.8) * 0.16; pose.handL[0] -= Math.sin(F * 2.8) * 0.16; }
  if (sc === 4) { pose.handR = [0.55 + Math.sin(t * 5.2) * 0.05, 2.0, 0.66]; }
  if (sc === 9) { pose.handR = [1.45 + Math.sin(t * 3.8) * 0.16, 1.55 + Math.cos(t * 3.8) * 0.12, 0.66]; } // geela kapda badalna
  if (sc === 15) { pose.handR[0] = 1.2 + Math.sin(F * 2.2) * 0.2; pose.handR[1] = 1.7 + Math.cos(F * 2.2) * 0.1; }
  if (sc === 16) { pose.handR[0] = 1.0 + Math.sin(F * 2.2) * 0.2; pose.handR[1] = 1.9 + Math.cos(F * 2.2) * 0.08;
    pose.hips[1] += Math.abs(Math.sin(t * 3.6)) * 0.045; }
  return pose;
}
function victimPose(sc: number, F: number): Pose3 {
  const t = F / FPS;
  const pose: Pose3 = JSON.parse(JSON.stringify({ hips: [0, 0, 0], turn: 0, ...standFeet, face: panic, ...VPOSES[sc] }));
  const wob = [11, 12, 15, 16].includes(sc) ? 0.02 : 0.07; // confused ladkhadahat
  pose.hips[0] += Math.sin(t * 2.2) * wob;
  pose.hips[1] += Math.sin(t * 3.1) * 0.02;
  if (pose.head) { pose.head.tilt = (pose.head.tilt ?? 0) + Math.sin(t * 1.9) * (wob + 0.02);
    pose.head.turn = (pose.head.turn ?? 0) + Math.sin(t * 1.3) * 0.06; }
  pose.handR[1] += Math.sin(F * 2.4) * 0.02; pose.handL[1] += Math.cos(F * 2.4) * 0.02;
  pose.face.blink = Math.max(pose.face.blink ?? 0, blinkAt(F + 90, BLINKS));
  pose.face.eyesY = Math.sin(t * 0.8) * 0.014;
  if (sc === 12) pose.handR = [0.45 + Math.sin(t * 2.6) * 0.04, 1.95, 0.66]; // ghoont
  if (sc === 6) { pose.hips[1] += Math.abs(Math.sin(t * 5.4)) * 0.03; } // thande paani mein kaanpna
  return pose;
}


/* ---- Background style v4 (Ali PASS 27 Dec): 3 layers, rang-bandiyan,
   converging zameen lakeerein, kata hua foreground prop ---- */
function bgStyleLayer(): THREE.Group {
  const g = new THREE.Group();
  const flat = (w: number, h: number, c: string, x: number, y: number, z: number, rz = 0, op = 1) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: c, transparent: op < 1, opacity: op, depthWrite: op >= 1 }));
    m.position.set(x, y, z); m.rotation.z = rz; m.userData.noInk = true; g.add(m); return m;
  };
  const box = (w: number, h: number, d: number, c: string, x: number, y: number, z: number, rz = 0, ry = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(c, 0.7));
    m.position.set(x, y, z); m.rotation.z = rz; m.rotation.y = ry; return m;
  };
  const cyl = (r0: number, r1: number, h: number, c: string, x: number, y: number, z: number, rz = 0) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 20), M(c, 0.65));
    m.position.set(x, y, z); m.rotation.z = rz; return m;
  };
  const shadow = (x: number, z: number, sx: number, c = "#1c1917", op = 0.3) => {
    const sh = new THREE.Mesh(new THREE.CircleGeometry(1.2, 28),
      new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; sh.scale.set(sx, 0.2, 1); sh.position.set(x, 0.02, z);
    sh.userData.noInk = true; return sh;
  };
  // horizontal rang-bandiyan topic rang par (garmi: laal strip, narangi bandiyan), purple nahi
  flat(28, 0.42, "#dc2626", 0, 7.95, -3.55);
  flat(28, 1.5, "#ea580c", 0, 4.9, -3.56, 0, 0.32);
  flat(28, 0.9, "#7c2d12", 0, 2.15, -3.56, 0, 0.28);
  // converging zameen lakeerein subject/vanishing point ki taraf
  for (const sx of [-2.6, -1.3, 0, 1.3, 2.6]) {
    const len = 7.5, ang = Math.atan2(-sx, 7.5);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.02, len),
      new THREE.MeshBasicMaterial({ color: "#fef3c7", transparent: true, opacity: 0.5, depthWrite: false }));
    m.position.set(sx * 0.62, 0.015, 0.4); m.rotation.y = ang; m.userData.noInk = true; g.add(m);
  }
  // topic VFX: garmi lehren (heat shimmer) kinaron par, characters/caption se peeche
  for (const bx of [-2.45, 2.45]) {
    for (let k = 0; k < 3; k++) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 8; i++) pts.push(new THREE.Vector3(bx + k * 0.34 - 0.34 + Math.sin(i * 1.15 + k) * 0.09, 1.15 + i * 0.3, -3.42));
      const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.035, 6),
        new THREE.MeshBasicMaterial({ color: "#fff7ed", transparent: true, opacity: 0.55, depthWrite: false }));
      tube.userData.noInk = true; g.add(tube);
    }
  }
  // kata foreground: bench neeche-left kinare se kata, tangen zameen par, saaya right
  const fg = new THREE.Group(); fg.name = "bgFg";
  fg.add(shadow(-2.05, 2.45, 1.35, "#7c2d12", 0.32));
  fg.add(box(2.7, 0.22, 0.14, "#b45309", -2.6, 0.82, 2.28, 0.04));   // bench back oopar slat
  fg.add(box(2.7, 0.2, 0.14, "#92400e", -2.6, 0.58, 2.3, 0.04));    // bench back neeche slat
  fg.add(box(2.85, 0.18, 0.55, "#78350f", -2.55, 0.36, 2.38, 0.03)); // seat
  for (const px of [-3.35, -1.8]) {
    fg.add(box(0.18, 0.95, 0.18, "#451a03", px, 0.32, 2.32));        // tang zameen tak
    fg.add(box(0.36, 0.08, 0.4, "#292524", px, -0.04, 2.34));        // paon/base zameen par
  }
  // kata saaya kinara: bench ke right zameen par gehra saaya (ek hi simt)
  const shade = new THREE.Mesh(new THREE.CircleGeometry(1.15, 28),
    new THREE.MeshBasicMaterial({ color: "#365314", transparent: true, opacity: 0.34, depthWrite: false }));
  shade.rotation.x = -Math.PI / 2; shade.scale.set(1.15, 0.24, 1); shade.position.set(-1.25, 0.025, 2.55);
  shade.userData.noInk = true; fg.add(shade);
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
  root.add(bgStyleLayer()); // bg v4: props se pehle
  const thermo = buildThermometer(); root.add(thermo);
  const bottle = buildBottle(); root.add(bottle);
  const clock = buildClock(); root.add(clock);
  const tree = buildTree(); root.add(tree);
  const phone = buildPhone(); root.add(phone);
  const door = buildDoor(); root.add(door);
  const tub = buildTub(); root.add(tub);
  const cloths = buildCloths(); root.add(cloths);
  const ice = buildIceBoard(); root.add(ice);
  const helmet = buildHelmet(); root.add(helmet);
  const coolCloths = buildCoolCloths(); root.add(coolCloths);
  const drops = buildDroplets(); root.add(drops);
  const warn = buildWarning(); root.add(warn);
  const amb = buildAmbulance(); root.add(amb);
  const cup = buildCup(); root.add(cup);
  const chipAt = (lines2: string[], w: number, accent?: string) => {
    const c = chip(lines2, w, accent); c.position.set(0.1, 5.42, 0.25); root.add(c); return c;
  };
  const chips: Record<string, THREE.Mesh> = {
    hook: chipAt(["CONFUSED + HOT RED SKIN", "WATER FIRST?"], 3.6, "#fca5a5"),
    waste: chipAt(["WATER FIRST CAN", "WASTE THE MINUTES"], 3.5, "#fca5a5"),
    stroke: chipAt(["HEATSTROKE: 103°F+", "MEDICAL EMERGENCY"], 3.6, "#fca5a5"),
    wait: chipAt(["DON'T WAIT", "IN THE SHADE"], 3.1, "#fca5a5"),
    call: chipAt(["CALL 911", "RIGHT AWAY"], 3.0, "#a3e635"),
    move: chipAt(["MOVE HIM COOL", "LOOSEN CLOTHING"], 3.4, "#7dd3fc"),
    bath: chipAt(["COOL HIM FAST", "COOL BATH IS BEST"], 3.5, "#7dd3fc"),
    cloth: chipAt(["NO BATH? COOL", "WET CLOTHS, REPLACE"], 3.6, "#7dd3fc"),
    ice: chipAt(["ICE: HEAD · NECK", "ARMPITS · GROIN"], 3.5, "#7dd3fc"),
    korey: chipAt(["2001: KOREY STRINGER", "COOLING COULD NOT WAIT"], 3.7, "#fca5a5"),
    drink: chipAt(["NOTHING TO DRINK", "MAY NOT SWALLOW"], 3.5, "#fca5a5"),
    exhaust: chipAt(["HEAT EXHAUSTION:", "SWEATING + CLAMMY"], 3.6, "#fde047"),
    sip: chipAt(["EXHAUSTION: SHADE", "SIP WATER"], 3.3, "#a3e635"),
    vomit: chipAt(["VOMITING / WORSENING?", "GET MEDICAL HELP"], 3.6, "#fca5a5"),
    conf: chipAt(["CONFUSION =", "HEATSTROKE"], 3.1, "#fca5a5"),
    coolfirst: chipAt(["COOL FIRST", "KEEP COOLING"], 3.1, "#7dd3fc"),
    recap: chipAt(["CALL · MOVE · COOL", "NO DRINK"], 3.4, "#a3e635"),
    question: chipAt(["WATER BOTTLE FIRST?", "TELL ME BELOW"], 3.5, "#fde047"),
  };
  const xIcon = icon("x", 1.2); root.add(xIcon);
  const tickIcon = icon("tick", 1.2); root.add(tickIcon);
  const chars = new THREE.Group(); chars.scale.setScalar(D); root.add(chars);
  const apply = (sc: number, F: number) => {
    const t = F / FPS;
    // prop FAR RIGHT peeche, dost center-right, hero left — teeno alag, mixup nahi
    const place = (g: THREE.Group, on: boolean, x: number, y: number, z: number, s: number) => {
      g.visible = on; if (on) { g.scale.setScalar(s); g.position.set(x, y, z); }
    };
    place(thermo, [0, 2].includes(sc), 2.35, 0.5, -0.7, sc === 2 ? 1.05 : 0.9);
    place(bottle, [1, 10, 16].includes(sc), 2.12, 0.5, -0.6, 0.88);
    place(clock, sc === 1, 0.05, 0.55, -0.95, 0.72);
    if (clock.visible) clock.rotation.z = Math.sin(t * 6.0) * 0.05;
    place(tree, [3, 12].includes(sc), 2.02, 0.42, -0.8, 0.85);
    place(phone, sc === 4, 2.12, 0.55 + Math.abs(Math.sin(t * 4.4)) * 0.05, -0.55, 0.95);
    if (phone.visible) phone.rotation.z = Math.sin(t * 7.0) * 0.03;
    place(door, sc === 5, 2.02, 0.42, -0.75, 0.85);
    place(tub, sc === 6, 1.15, 0.42, 0.55, 0.95); // dost tub ke peeche, sar/torso oopar saaf
    place(cloths, [7].includes(sc), 1.92, 0.45, -0.65, 0.85);
    place(ice, sc === 8, 1.92, 0.45, -0.65, 0.85);
    place(helmet, sc === 9, 1.94, 0.42, -0.6, 0.74);
    if (helmet.visible) helmet.rotation.y = Math.sin(t * 1.6) * 0.07;
    place(coolCloths, sc === 9, 0.92, 1.78 + Math.sin(t * 3.0) * 0.02, 0.5, 0.88);
    place(drops, [11].includes(sc), 0.92, 0.6 + Math.sin(t * 3.4) * 0.06, -0.7, 0.9);
    place(warn, sc === 13, 2.02, 0.45, -0.65, 0.85);
    if (warn.visible) warn.rotation.z = Math.sin(t * 4.0) * 0.03;
    place(amb, sc === 14, 1.78, 0.42, -0.9, 0.62);
    place(cup, sc === 12, 1.62, 0.5, 0.25, 0.8);
    const show = (c: THREE.Mesh, on: boolean) => { c.visible = on;
      if (on) c.scale.setScalar(0.94 + Math.sin(t * 3.6) * 0.035); };
    show(chips.hook, false);
    show(chips.waste, sc === 1); show(chips.stroke, sc === 2);
    show(chips.wait, sc === 3); show(chips.call, sc === 4); show(chips.move, sc === 5);
    show(chips.bath, sc === 6); show(chips.cloth, sc === 7); show(chips.ice, sc === 8);
    show(chips.korey, sc === 9); show(chips.drink, sc === 10); show(chips.exhaust, sc === 11);
    show(chips.sip, sc === 12 && F < wf("Vomiting") - 5); show(chips.vomit, sc === 12 && F >= wf("Vomiting") - 5); show(chips.conf, sc === 13); show(chips.coolfirst, sc === 14);
    show(chips.recap, sc === 15); show(chips.question, sc === 16);
    const xOn = [1, 3, 10].includes(sc), tickOn = [4, 6, 12, 14, 15].includes(sc);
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
      e.character.color = "#ffffff"; e.character.ambient = "#ffedd5";
      L.light.fit(cam, 40, 26); scene.userData.camera = cam;
      INK.color.set("#451a03");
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
const PUNCH: [string, number][] = [["confused",0],["water",0],["heatstroke",0],["shade",0],["Call",0],["coolest",0],["bath",0],["cloths",0],["ice",0],["Korey",0],["nothing",0],["exhaustion",0],["sip",0],["confusion",0],["Cool",1],["drink",1]];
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
  return { pos: [-1.28, 1.12 + bob, 0.05], scale: 1.72 };
};
const victimAt = (sc: number, F: number): { pos: V3; scale: number; rotZ?: number } => {
  const t = F / FPS;
  if (sc === 6) return { pos: [1.15, 1.2 + Math.abs(Math.sin(t * 5.4)) * 0.02, -0.15], scale: 1.5 }; // tub ke peeche
  return { pos: [0.92, 1.05 + Math.abs(Math.sin(t * 3.0)) * 0.025, 0.0], scale: 1.58 };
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
    const b = mk(victimAt(sc, F), victimPose(sc, F), victimStyle);
    W.siteLight(W.chars, e); invalidate();
    return () => { W.chars.remove(a.wrap); disposeCharacter(a.g); W.chars.remove(b.wrap); disposeCharacter(b.g); };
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
        <div style={{ fontSize: 84, whiteSpace: "nowrap" }}>WATER FIRST?</div>
        <div style={{ fontSize: 92, whiteSpace: "nowrap" }}><span style={{ color: "#fca5a5" }}>COOL HIM FIRST!</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#f59e0b" }}>
    <ThreeCanvas width={WIDTH} height={HEIGHT} gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 60, near: 0.05, far: 400 }}>
      <Inner />
    </ThreeCanvas>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 82% 72% at 50% 46%, rgba(0,0,0,0) 58%, rgba(120,53,15,0.35) 100%)", pointerEvents: "none" }} />
    <Hook />
    <Captions />
  </AbsoluteFill>
);

const Root: React.FC = () => (
  <Composition id="ChristmasFilm" component={Film} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);
registerRoot(Root);
