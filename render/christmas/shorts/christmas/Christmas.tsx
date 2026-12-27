
// PaperD Films survival · "Floodwater Six Inches Deep? Don't Walk In."
// Character FINAL lock: gol face + wahi torso, patli kaali lakir tangen/baazu,
// chhote haath 0.48, sirf baal/dressing topic wali. Caption Style 8, hook 5s,
// camera subject par continuously TEZ, background topic ke hisab se (purple nahi).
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

type SceneCfg = { start: string; chip: string[]; accent: string; prop: string; pose: string; icon: "x" | "tick" | ""; weather: string };
const SCENES: SceneCfg[] = [
  { start: "Only six inches", chip: ["ONLY SIX", "INCHES?"], accent: "#fca5a5", prop: "ruler", pose: "footLift", icon: "x", weather: "rain" },
  { start: "And never let", chip: ["NEVER LET KIDS", "PLAY IN IT"], accent: "#fca5a5", prop: "puddle", pose: "noShake", icon: "x", weather: "rain" },
  { start: "Would you walk", chip: ["WOULD YOU", "WALK IN?"], accent: "#fde047", prop: "ruler", pose: "shrug", icon: "", weather: "rain" },
  { start: "Most people would", chip: ["LOOKS SHALLOW", "LOOKS HARMLESS"], accent: "#fde047", prop: "calmWater", pose: "shrug", icon: "", weather: "" },
  { start: "That look is", chip: ["THAT LOOK", "IS THE TRAP"], accent: "#fca5a5", prop: "trapWater", pose: "backAway", icon: "x", weather: "rain" },
  { start: "The National Weather", chip: ["6 INCHES", "KNOCKS YOU DOWN"], accent: "#fca5a5", prop: "knock", pose: "dodge", icon: "x", weather: "rain" },
  { start: "Twelve inches can", chip: ["12 INCHES", "TAKES THE CAR"], accent: "#fca5a5", prop: "carFloat", pose: "panic", icon: "x", weather: "rain" },
  { start: "And eighteen to", chip: ["18-24 INCHES", "SWEEPS SUV + TRUCK"], accent: "#fca5a5", prop: "suvFloat", pose: "headGrab", icon: "x", weather: "rain" },
  { start: "But the depth", chip: ["DEPTH ISN'T", "THE WORST PART"], accent: "#fde047", prop: "darkWater", pose: "lookAround", icon: "", weather: "rain" },
  { start: "You cannot see", chip: ["YOU CAN'T SEE", "THE ROAD"], accent: "#fca5a5", prop: "crossSection", pose: "point", icon: "x", weather: "" },
  { start: "The pavement may", chip: ["ROAD WASHED OUT", "HOLE HIDING"], accent: "#fca5a5", prop: "crossHole", pose: "point", icon: "x", weather: "" },
  { start: "One step and", chip: ["ONE STEP", "GROUND GONE"], accent: "#fca5a5", prop: "holeStep", pose: "footLift", icon: "x", weather: "rain" },
  { start: "So do not test", chip: ["DON'T TEST IT", "FEET OR TIRES"], accent: "#fca5a5", prop: "feetTires", pose: "noShake", icon: "x", weather: "rain" },
  { start: "Turn around That", chip: ["TURN AROUND", "THAT'S THE MOVE"], accent: "#a3e635", prop: "uturn", pose: "point", icon: "tick", weather: "" },
  { start: "Never walk or", chip: ["NEVER WALK", "NEVER DRIVE"], accent: "#fca5a5", prop: "movingWater", pose: "backAway", icon: "x", weather: "rain" },
  { start: "Never slip around", chip: ["DON'T GO AROUND", "THE BARRIER"], accent: "#fca5a5", prop: "barrier", pose: "noShake", icon: "x", weather: "rain" },
  { start: "Head for higher", chip: ["HEAD FOR", "HIGHER GROUND"], accent: "#a3e635", prop: "hill", pose: "climb", icon: "tick", weather: "" },
  { start: "The shortcut through", chip: ["SHORTCUT =", "TRAPPED"], accent: "#fca5a5", prop: "shortcut", pose: "headGrab", icon: "x", weather: "rain" },
  { start: "Six inches knocks", chip: ["6 = DOWN", "12 = CAR GONE"], accent: "#fde047", prop: "recapBoards", pose: "recap", icon: "", weather: "rain" },
  { start: "Remember those numbers", chip: ["REMEMBER", "6 AND 12"], accent: "#fde047", prop: "rulerCar", pose: "point", icon: "", weather: "" },
  { start: "Turn around don't", chip: ["TURN AROUND", "DON'T DROWN"], accent: "#a3e635", prop: "uturn", pose: "point", icon: "tick", weather: "" },
  { start: "Would you walk in or", chip: ["WALK IN OR", "TURN AROUND?"], accent: "#fde047", prop: "hillWater", pose: "wave", icon: "", weather: "rain" },
];
const STARTS = SCENES.map((s) => seqF(s.start));
export const BOUNDS = [0, ...STARTS.slice(1).map((f) => Math.max(1, f - 5)), FRAMES];
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < SCENES.length; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };

const heroStyle: Style3 = {
  stripeA: "#2563eb", stripeB: "#dbeafe", bandana: "#1e3a8a", dots: "#fff7ed",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  mark: { t: "freckles" },
  hat: null,
  hair: { color: "#1f160e", theta: 0.92, amp: 0.015, spikes: 0, tufts: 0, vol: 0.012 },
  clothes: [
    { t: "plain", color: "#1d4ed8" },
    { t: "panel", s0: 0.04, s1: 1.16, a: 0.07, color: "#172554" },
    { t: "band", s0: 0.02, s1: 0.12, color: "#38bdf8" },
    { t: "band", s0: 0.86, s1: 0.98, color: "#fde047" },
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
  gr.addColorStop(0, "#14586b"); gr.addColorStop(0.55, "#0e4256"); gr.addColorStop(1, "#082a38");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 46; i++) { // painted storm blobs
    g.fillStyle = `rgba(255,255,255,${0.03 + (i % 4) * 0.02})`;
    g.beginPath(); g.ellipse((i * 211) % 1024, (i * 137) % 620, 90 + (i % 5) * 34, 26 + (i % 3) * 12, 0, 0, 7); g.fill();
  }
  for (let i = 0; i < 30; i++) {
    g.fillStyle = `rgba(0,0,0,${0.05 + (i % 3) * 0.03})`;
    g.beginPath(); g.ellipse((i * 307) % 1024, 120 + (i * 173) % 560, 110 + (i % 4) * 30, 30, 0, 0, 7); g.fill();
  }
});
const groundTex = tex(1024, 512, (g) => {
  g.fillStyle = "#1c3a42"; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 90; i++) {
    g.fillStyle = i % 2 ? "rgba(56,189,248,0.28)" : "rgba(8,47,73,0.4)";
    g.beginPath(); g.ellipse((i * 149) % 1024, (i * 97) % 512, 40 + (i % 5) * 22, 10 + (i % 3) * 6, 0, 0, 7); g.fill();
  }
});
groundTex.wrapS = groundTex.wrapT = THREE.RepeatWrapping; groundTex.repeat.set(2, 1);
const chipTex = (lines: string[], accent = "#fde047") => tex(640, 320, (g) => {
  g.clearRect(0, 0, 640, 320);
  g.beginPath(); g.roundRect(14, 14, 612, 292, 46);
  g.fillStyle = "rgba(15,23,42,0.94)"; g.fill();
  g.lineWidth = 12; g.strokeStyle = "#f59e0b"; g.stroke();
  g.textAlign = "center";
  const n = lines.length;
  lines.forEach((ln, i) => {
    const size = ln.length > 14 ? 48 : ln.length > 11 ? 58 : ln.length > 8 ? 72 : 100;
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
function icon(kind: "x" | "tick", w: number) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w),
    new THREE.MeshBasicMaterial({ map: iconTex(kind), transparent: true, depthWrite: false }));
  m.userData.noInk = true; m.renderOrder = 6;
  return m;
}
function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, name = "") {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (name) m.name = name;
  m.userData.base = [x, y, z]; return m;
}

/* ---------------- props ---------------- */
function boltMesh(s = 1, color = "#fde047") {
  const sh = new THREE.Shape();
  const pts: [number, number][] = [[0.18, 1.6], [-0.28, 0.25], [0.02, 0.25], [-0.34, -1.15], [0.42, 0.02], [0.1, 0.02], [0.5, 1.6]];
  sh.moveTo(pts[0][0], pts[0][1]); pts.slice(1).forEach((p) => sh.lineTo(p[0], p[1])); sh.closePath();
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: false }), EM(color, 1.9));
  m.scale.setScalar(s); m.name = "bolt"; m.userData.noInk = true;
  const glowTex = tex(256, 256, (g) => {
    const rg = g.createRadialGradient(128, 128, 8, 128, 128, 128);
    rg.addColorStop(0, "rgba(254,240,138,0.55)"); rg.addColorStop(1, "rgba(254,240,138,0)");
    g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
  });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.1 * s, 3.4 * s),
    new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0.5, depthWrite: false }));
  glow.name = "bolt"; glow.userData.noInk = true; glow.position.z = -0.12;
  const g = new THREE.Group(); g.add(glow, m); return g;
}
function cloudMesh(dark = "#334155", s = 1) {
  const g = new THREE.Group(); const B = new Builder();
  B.ball(0.62, M(dark, 0.95), -0.65, 0, 0, [1.35, 0.62, 0.7]);
  B.ball(0.78, M(dark, 0.95), 0.05, 0.16, 0, [1.45, 0.72, 0.75]);
  B.ball(0.58, M(dark, 0.95), 0.72, -0.02, 0, [1.3, 0.6, 0.7]);
  B.box(2.15, 0.42, 0.55, M(dark, 0.95), 0.02, -0.22, 0, 0.18);
  g.add(B.done(false)); g.scale.setScalar(s); g.name = "cloud"; return g;
}
function treeMesh(s = 1, leaf = "#166534") {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.17, 2.9, M("#5b3a22", 0.95), 0, 1.45, 0, [0, 0, 0.05], 12, 0.11);
  B.cyl(0.07, 1.5, M("#5b3a22", 0.95), -0.48, 3.05, 0, [0, 0, 0.75], 10, 0.04);
  B.cyl(0.07, 1.5, M("#5b3a22", 0.95), 0.5, 3.2, 0, [0, 0, -0.8], 10, 0.04);
  B.cyl(0.06, 1.25, M("#5b3a22", 0.95), 0.05, 3.55, 0, [0, 0, -0.12], 10, 0.035);
  const greens = [leaf, "#15803d", "#14532d", "#22c55e"];
  const blobs: [number, number, number][] = [[0, 4.35, 1.05], [-0.85, 3.8, 0.8], [0.88, 3.9, 0.85], [-0.45, 4.75, 0.78], [0.5, 4.8, 0.8], [0, 5.15, 0.72], [-1.05, 4.35, 0.62], [1.1, 4.45, 0.64]];
  blobs.forEach((b, i) => B.ball(b[2], M(greens[i % 4], 0.95), b[0], b[1], (i % 3 - 1) * 0.14, [1.08, 0.92, 0.72]));
  g.add(B.done()); g.scale.setScalar(s); g.name = "sway"; return g;
}
function carMesh(color = "#2563eb", s = 1) {
  const g = new THREE.Group(); const B = new Builder();
  B.box(2.55, 0.62, 0.95, M(color, 0.42), 0, 0.62, 0, 0.16);
  B.box(1.45, 0.62, 0.88, M(color, 0.42), -0.08, 1.18, 0, 0.18);
  B.box(2.62, 0.2, 0.98, M("#1e293b", 0.6), 0, 0.3, 0, 0.08);
  B.box(0.34, 0.2, 0.06, EM("#fef9c3", 1.2), 1.22, 0.68, 0.42, 0.05);
  B.box(0.3, 0.18, 0.06, EM("#ef4444", 1.0), -1.24, 0.68, 0.42, 0.05);
  B.box(0.5, 0.09, 0.05, M("#e2e8f0", 0.4), 0.55, 0.82, 0.5, 0.03);
  g.add(B.done());
  const win = mesh(new THREE.BoxGeometry(1.22, 0.46, 0.06), EM("#bae6fd", 0.55), -0.08, 1.2, 0.47, "window");
  g.add(win);
  for (const wx of [-0.85, 0.88]) {
    const wheel = mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.22, 24), M("#111827", 0.9), wx, 0.34, 0.42);
    wheel.rotation.x = Math.PI / 2; g.add(wheel);
    const hub = mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.24, 18), M("#cbd5e1", 0.4), wx, 0.34, 0.43);
    hub.rotation.x = Math.PI / 2; g.add(hub);
  }
  g.scale.setScalar(s); return g;
}
function buildingMesh(w = 1.9, h = 4.6, color = "#b45309", door = true) {
  const g = new THREE.Group(); const B = new Builder();
  B.box(w, h, 0.75, M(color, 0.9), 0, h / 2, 0, 0.04);
  B.box(w + 0.34, 0.3, 0.95, M("#44403c", 0.9), 0, h + 0.14, 0, 0.05);
  const rows = Math.floor(h / 0.82), cols = Math.max(2, Math.round(w / 0.55));
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (door && r === 0 && c === Math.floor(cols / 2)) continue;
    B.box(0.34, 0.44, 0.06, EM((r + c) % 3 ? "#fde68a" : "#bae6fd", 0.85),
      -w / 2 + (c + 0.5) * (w / cols), 0.75 + r * 0.82, 0.4, 0.02);
  }
  if (door) {
    B.box(0.66, 1.35, 0.08, M("#292524", 0.8), 0, 0.68, 0.41, 0.03);
    B.box(0.9, 0.16, 0.3, M("#78716c", 0.9), 0, 0.08, 0.52, 0.03);
    B.ball(0.055, EM("#fbbf24", 1.2), 0.22, 0.72, 0.47);
  }
  g.add(B.done()); return g;
}
function bridgeMesh(s = 1, deck = "#78716c") {
  const g = new THREE.Group(); const B = new Builder();
  B.box(4.6, 0.42, 1.15, M(deck, 0.9), 0, 3.55, 0, 0.05);
  B.box(4.6, 0.5, 0.18, M("#a8a29e", 0.85), 0, 4.0, 0.5, 0.04);
  B.box(4.6, 0.14, 1.2, M("#44403c", 0.95), 0, 3.8, 0, 0.02);
  for (let i = 0; i < 7; i++) B.box(0.09, 0.5, 0.09, M("#d6d3d1", 0.7), -2.05 + i * 0.68, 4.02, 0.52, 0.02);
  for (const gx of [-1.65, -0.55, 0.55, 1.65]) B.box(0.34, 0.72, 0.95, M("#57534e", 0.8), gx, 3.0, 0, 0.03);
  for (const px of [-1.85, 1.85]) {
    B.box(0.55, 2.75, 0.85, M("#a8a29e", 0.92), px, 1.38, 0, 0.05);
    B.box(0.95, 0.35, 1.05, M("#78716c", 0.92), px, 0.18, 0, 0.04);
  }
  // slope banks
  B.box(1.7, 0.35, 1.0, M("#6b5a44", 0.98), -2.15, 1.15, 0, 0.1, [0, 0, 0.62]);
  B.box(1.7, 0.35, 1.0, M("#6b5a44", 0.98), 2.15, 1.15, 0, 0.1, [0, 0, -0.62]);
  g.add(B.done()); g.scale.setScalar(s); return g;
}
function tornadoMesh(s = 1) {
  const g = new THREE.Group();
  const spin = new THREE.Group(); spin.name = "spin"; g.add(spin);
  const cols = ["#57534e", "#78716c", "#44403c", "#a8a29e"];
  for (let i = 0; i < 15; i++) {
    const q = i / 14, r = 0.18 + Math.pow(q, 1.35) * 1.18;
    const ring = mesh(new THREE.TorusGeometry(r, 0.085 + q * 0.085, 10, 30), M(cols[i % 4], 0.95),
      Math.sin(i * 1.7) * 0.14 * q, 0.32 + i * 0.325, 0);
    ring.rotation.x = Math.PI / 2; ring.scale.z = 0.72; spin.add(ring);
  }
  const core = mesh(new THREE.CylinderGeometry(1.28, 0.2, 4.7, 22, 1, true),
    new THREE.MeshStandardMaterial({ color: "#7a6f63", roughness: 1, transparent: true, opacity: 0.62, side: THREE.DoubleSide }), 0, 2.55, 0);
  spin.add(core);
  const cloud = cloudMesh("#3f3a35", 1.55); cloud.position.set(0, 5.15, 0); g.add(cloud);
  g.scale.setScalar(s); return g;
}
function debrisMesh(kind: number, s = 1) {
  const g = new THREE.Group(); const B = new Builder();
  if (kind % 4 === 0) { B.box(1.25, 0.24, 0.12, M("#92400e", 0.95), 0, 0, 0, 0.03, [0, 0, 0.35]);
    B.box(0.9, 0.18, 0.1, M("#b45309", 0.95), 0.1, 0.22, 0, 0.03, [0, 0, -0.3]); }
  else if (kind % 4 === 1) { B.box(0.95, 0.62, 0.07, M("#94a3b8", 0.45), 0, 0, 0, 0.03, [0, 0, 0.5]);
    B.box(0.95, 0.12, 0.08, M("#64748b", 0.5), 0, 0.18, 0.02, 0.02, [0, 0, 0.5]); }
  else if (kind % 4 === 2) { B.box(0.72, 0.72, 0.05, EM("#bae6fd", 0.5), 0, 0, 0, 0.02, [0, 0, 0.7]); }
  else { B.cyl(0.07, 1.15, M("#475569", 0.6), 0, -0.25, 0, [0, 0, 0.25], 10);
    B.box(0.85, 0.55, 0.07, M("#16a34a", 0.7), 0.16, 0.42, 0, 0.04, [0, 0, 0.25]);
    B.box(0.6, 0.13, 0.08, EM("#ffffff", 0.7), 0.16, 0.42, 0.05, 0.02, [0, 0, 0.25]); }
  g.add(B.done()); g.scale.setScalar(s); g.name = "debris";
  g.userData.seed = kind * 1.37; return g;
}
function clockMesh(s = 1) {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(1.05, 0.18, M("#f8fafc", 0.6), 0, 0, 0, [Math.PI / 2, 0, 0], 36);
  B.cyl(1.16, 0.12, M("#1e293b", 0.7), 0, 0, -0.05, [Math.PI / 2, 0, 0], 36);
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6;
    B.box(0.07, i % 3 ? 0.16 : 0.26, 0.05, M("#1e293b", 0.7), Math.sin(a) * 0.86, Math.cos(a) * 0.86, 0.11, 0.02, [0, 0, -a]); }
  g.add(B.done());
  const hand = new THREE.Group(); hand.name = "clockHand"; hand.position.z = 0.16;
  const hm = mesh(new THREE.BoxGeometry(0.09, 0.78, 0.05), EM("#dc2626", 0.9), 0, 0.3, 0);
  hand.add(hm); g.add(hand);
  const hand2 = mesh(new THREE.BoxGeometry(0.12, 0.55, 0.05), M("#1e293b", 0.7), 0.16, 0.14, 0.15);
  hand2.rotation.z = -0.9; g.add(hand2);
  g.scale.setScalar(s); return g;
}
function tentMesh(s = 1) {
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.5, 0.1, 1.0, M("#ea580c", 0.9), -0.42, 0.62, 0, 0.04, [0, 0, 0.78]);
  B.box(1.5, 0.1, 1.0, M("#f97316", 0.9), 0.42, 0.62, 0, 0.04, [0, 0, -0.78]);
  B.box(0.62, 0.78, 0.06, M("#431407", 0.95), 0, 0.4, 0.52, 0.03);
  g.add(B.done()); g.scale.setScalar(s); return g;
}
function shelterMesh(s = 1) {
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.7, 0.16, 1.05, M("#92400e", 0.9), 0, 1.55, 0, 0.04, [0, 0, 0.1]);
  for (const px of [-0.72, 0.72]) B.cyl(0.07, 1.55, M("#78350f", 0.9), px, 0.78, 0.32, [0, 0, 0], 10);
  B.box(1.35, 0.12, 0.42, M("#b45309", 0.9), 0, 0.55, 0.1, 0.03);
  g.add(B.done()); g.scale.setScalar(s); return g;
}
function porchMesh(s = 1) {
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.55, 1.9, 0.5, M("#d6d3d1", 0.92), 0, 0.95, -0.3, 0.04);
  B.box(1.85, 0.16, 0.95, M("#7f1d1d", 0.9), 0, 1.95, 0.05, 0.04, [0.16, 0, 0]);
  for (const px of [-0.78, 0.78]) B.cyl(0.07, 1.85, M("#f5f5f4", 0.85), px, 0.93, 0.42, [0, 0, 0], 10);
  B.box(0.55, 1.25, 0.07, M("#44403c", 0.85), 0, 0.65, -0.02, 0.03);
  g.add(B.done()); g.scale.setScalar(s); return g;
}
function plumbingMesh() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(3.9, 5.6, 0.2, M("#cbd5e1", 0.95), 0, 2.7, -0.75, 0.04);
  B.box(4.6, 0.1, 2.6, M("#94a3b8", 0.95), 0, 0.03, 0.45, 0.03);
  for (let i = 0; i < 6; i++) B.box(3.9, 0.05, 0.05, M("#94a3b8", 0.9), 0, 0.6 + i * 0.85, -0.63, 0.01);
  // sink + faucet
  B.box(1.25, 0.28, 0.7, M("#f8fafc", 0.55), 0.95, 1.55, 0, 0.08);
  B.cyl(0.09, 1.45, M("#64748b", 0.45), 0.95, 0.75, -0.1, [0, 0, 0], 12);
  B.cyl(0.07, 0.75, M("#94a3b8", 0.35), 0.95, 2.15, -0.25, [0, 0, 0], 12);
  B.cyl(0.06, 0.62, M("#94a3b8", 0.35), 0.95, 2.48, 0.02, [Math.PI / 2, 0, 0], 12);
  B.cyl(0.06, 0.34, M("#94a3b8", 0.35), 0.95, 2.32, 0.3, [0, 0, 0], 12);
  B.ball(0.13, EM("#38bdf8", 1.1), 0.72, 2.62, -0.25); B.ball(0.13, EM("#ef4444", 1.1), 1.18, 2.62, -0.25);
  // corded phone on wall
  B.box(0.62, 0.95, 0.18, M("#1e293b", 0.7), -0.15, 3.35, -0.45, 0.06);
  B.box(0.42, 0.3, 0.06, EM("#a3e635", 0.8), -0.15, 3.62, -0.34, 0.02);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++)
    B.ball(0.055, M("#e2e8f0", 0.6), -0.3 + c * 0.15, 3.28 - r * 0.17, -0.34);
  // outlet + plug + cord
  B.box(0.55, 0.72, 0.12, M("#f8fafc", 0.6), 1.55, 3.5, -0.55, 0.04);
  B.box(0.26, 0.34, 0.2, M("#111827", 0.7), 1.55, 3.42, -0.4, 0.04);
  g.add(B.done());
  const cordPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 24; i++) { const q = i / 24;
    cordPts.push(new THREE.Vector3(-0.15 + Math.sin(q * 22) * 0.13, 2.9 - q * 1.15, -0.32)); }
  const cord = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cordPts), 48, 0.028, 6), M("#111827", 0.8));
  g.add(cord);
  const zap = boltMesh(0.42, "#facc15"); zap.position.set(1.55, 3.95, -0.2); g.add(zap);
  return g;
}
function sectionMesh(highlight = 0) {
  const g = new THREE.Group(); const B = new Builder();
  B.box(3.1, 4.9, 0.35, M("#d6d3d1", 0.95), 0, 2.45, -0.35, 0.05);
  B.box(3.45, 0.35, 0.7, M("#57534e", 0.9), 0, 5.05, -0.2, 0.05);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) {
    const idx = r * 2 + c, hot = idx === highlight;
    B.box(1.28, 1.32, 0.1, hot ? EM("#fde047", 0.95) : M(r === 0 ? "#a8a29e" : "#e7e5e4", 0.92),
      -0.72 + c * 1.44, 0.95 + r * 1.52, -0.12, 0.03);
    if (!hot) B.box(0.5, 0.62, 0.06, EM("#bae6fd", 0.65), -0.72 + c * 1.44, 1.1 + r * 1.52, -0.05, 0.02);
  }
  g.add(B.done()); return g;
}
function ditchMesh() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(4.4, 0.5, 1.5, M("#57534e", 0.98), 0, 1.28, -0.95, 0.08); // road behind
  for (let i = 0; i < 5; i++) B.box(0.55, 0.09, 0.16, EM("#fde047", 0.7), -1.8 + i * 0.9, 1.56, -0.95, 0.02);
  B.box(4.4, 0.85, 0.9, M("#6b5a44", 0.98), 0, 0.42, -0.55, 0.12, [0.5, 0, 0]);
  B.box(4.4, 0.32, 1.25, M("#4a3b2a", 0.98), 0, 0.1, 0.35, 0.1);
  B.box(4.4, 0.7, 0.8, M("#7a6a50", 0.98), 0, 0.3, 1.05, 0.12, [-0.55, 0, 0]);
  for (let i = 0; i < 16; i++) B.cyl(0.025, 0.42, M(i % 2 ? "#65a30d" : "#4d7c0f", 0.95),
    -2.05 + (i * 0.27) % 4.2, 0.78, -0.35 + (i % 3) * 0.3, [0, 0, (i % 5 - 2) * 0.22], 6);
  g.add(B.done()); return g;
}
function seatbeltMesh() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.55, 2.15, 0.42, M("#334155", 0.92), 0, 1.75, -0.35, 0.16);
  B.box(1.35, 0.5, 0.75, M("#475569", 0.92), 0, 0.62, 0, 0.14);
  B.box(0.85, 0.55, 0.4, M("#1e293b", 0.92), 0, 3.05, -0.35, 0.14);
  B.box(0.34, 2.5, 0.1, M("#dc2626", 0.75), 0.08, 1.85, 0.02, 0.04, [0, 0, 0.62]);
  B.box(0.5, 0.42, 0.16, M("#cbd5e1", 0.4), -0.48, 0.95, 0.12, 0.05);
  B.box(0.26, 0.2, 0.08, EM("#fbbf24", 1.0), -0.48, 0.95, 0.22, 0.03);
  g.add(B.done()); return g;
}
function rootsMesh() {
  const g = new THREE.Group();
  const tree = treeMesh(0.92); tree.position.set(0.55, 1.15, -0.7); g.add(tree);
  const B = new Builder();
  B.box(4.3, 1.25, 0.5, M("#4a3220", 0.98), 0, 0.55, -0.55, 0.05);
  B.box(4.3, 0.22, 0.9, M("#2f6b2f", 0.98), 0, 1.24, -0.4, 0.05);
  g.add(B.done());
  for (let i = 0; i < 6; i++) {
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 8; k++) { const q = k / 8;
      pts.push(new THREE.Vector3(0.55 + (i - 2.5) * 0.62 * q + Math.sin(q * 5 + i) * 0.09, 1.18 - q * (0.55 + (i % 3) * 0.2), -0.22)); }
    const root = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.045, 6), EM("#facc15", 1.15));
    root.name = "glowPulse"; g.add(root);
  }
  const bolt = boltMesh(0.95); bolt.position.set(0.62, 4.7, -0.35); g.add(bolt);
  return g;
}
function rangeMesh() {
  const g = new THREE.Group();
  const tree = treeMesh(0.95); tree.position.set(1.05, 0, -0.85); g.add(tree);
  const cloud = cloudMesh("#2f4356", 1.35); cloud.position.set(0.35, 5.55, -1.0); g.add(cloud);
  const ring = mesh(new THREE.TorusGeometry(1.85, 0.055, 8, 64), EM("#facc15", 1.3), 0, 0.06, 0.1, "glowPulse");
  ring.rotation.x = Math.PI / 2; ring.scale.y = 0.55; g.add(ring);
  for (let i = 0; i < 3; i++) {
    const arc = mesh(new THREE.TorusGeometry(0.55 + i * 0.42, 0.045, 8, 32, Math.PI * 0.85), EM("#fde047", 1.4), 0.3, 4.55, -0.4, "glowPulse");
    arc.rotation.z = Math.PI * 1.08; g.add(arc);
  }
  return g;
}


/* ---------------- flood props ---------------- */
function waterMesh(w = 4.6, h = 0.55, color = "#0e7490", y = 0) {
  const g = new THREE.Group();
  const body = mesh(new THREE.BoxGeometry(w, h, 1.5),
    new THREE.MeshStandardMaterial({ color, roughness: 0.25, transparent: true, opacity: 0.88 }), 0, y + h / 2, 0);
  body.name = "waterBody"; g.add(body);
  for (let i = 0; i < 7; i++) {
    const wave = mesh(new THREE.TorusGeometry(0.34, 0.045, 8, 20, Math.PI), EM("#a5f3fc", 0.75),
      -w / 2 + 0.4 + i * (w - 0.8) / 6, y + h + 0.02, 0.55, "wave");
    wave.userData.seed = i * 1.31; g.add(wave);
  }
  for (let i = 0; i < 5; i++) {
    const foam = mesh(new THREE.SphereGeometry(0.09, 12, 8), EM("#ecfeff", 0.7),
      -w / 2 + 0.6 + i * (w - 1.2) / 4, y + h + 0.03, 0.72, "wave");
    foam.scale.set(1.8, 0.5, 0.7); foam.userData.seed = i * 2.17; g.add(foam);
  }
  return g;
}
function rulerMesh(label: string, s = 1) {
  const g = new THREE.Group(); const B = new Builder();
  B.box(0.62, 3.1, 0.14, M("#fbbf24", 0.6), 0, 1.55, 0, 0.03);
  for (let i = 0; i < 9; i++) B.box(i % 3 === 0 ? 0.34 : 0.2, 0.05, 0.05, M("#111827", 0.7), -0.12, 0.35 + i * 0.32, 0.1, 0.01);
  g.add(B.done());
  const c = chip([label], 1.55, "#fca5a5"); c.position.set(0, 3.55, 0.15); g.add(c);
  g.scale.setScalar(s); return g;
}
function roadMesh(w = 4.6) {
  const g = new THREE.Group(); const B = new Builder();
  B.box(w, 0.16, 1.7, M("#334155", 0.95), 0, 0.08, 0, 0.03);
  for (let i = 0; i < 5; i++) B.box(0.55, 0.05, 0.16, EM("#fde047", 0.75), -w / 2 + 0.55 + i * (w - 1.1) / 4, 0.18, 0.25, 0.02);
  g.add(B.done()); return g;
}
function suvMesh(color = "#b91c1c", s = 1) {
  const g = new THREE.Group(); const B = new Builder();
  B.box(2.75, 0.85, 1.0, M(color, 0.42), 0, 0.78, 0, 0.14);
  B.box(2.15, 0.8, 0.94, M(color, 0.42), -0.12, 1.55, 0, 0.14);
  B.box(2.85, 0.22, 1.02, M("#1e293b", 0.6), 0, 0.34, 0, 0.07);
  B.box(0.34, 0.22, 0.06, EM("#fef9c3", 1.2), 1.32, 0.85, 0.46, 0.05);
  B.box(0.3, 0.2, 0.06, EM("#ef4444", 1.0), -1.34, 0.88, 0.46, 0.05);
  g.add(B.done());
  const win = mesh(new THREE.BoxGeometry(1.85, 0.55, 0.06), EM("#bae6fd", 0.55), -0.12, 1.58, 0.5);
  g.add(win);
  for (const wx of [-0.92, 0.95]) {
    const wheel = mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.24, 24), M("#111827", 0.9), wx, 0.4, 0.45);
    wheel.rotation.x = Math.PI / 2; g.add(wheel);
    const hub = mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.26, 18), M("#cbd5e1", 0.4), wx, 0.4, 0.46);
    hub.rotation.x = Math.PI / 2; g.add(hub);
  }
  g.scale.setScalar(s); return g;
}
function barrierMesh(s = 1) {
  const g = new THREE.Group(); const B = new Builder();
  for (let i = 0; i < 6; i++) B.box(0.52, 0.42, 0.14, M(i % 2 ? "#f8fafc" : "#dc2626", 0.65), -1.3 + i * 0.52, 1.55, 0, 0.03, [0, 0, i % 2 ? 0.0 : 0.0]);
  B.box(3.3, 0.12, 0.1, M("#475569", 0.6), 0, 1.32, -0.05, 0.02);
  for (const px of [-1.35, 1.35]) { B.cyl(0.07, 1.5, M("#64748b", 0.55), px, 0.75, 0, [0, 0, 0], 10);
    B.box(0.62, 0.18, 0.5, M("#334155", 0.8), px, 0.09, 0, 0.04); }
  B.box(0.5, 0.5, 0.12, EM("#f59e0b", 1.1), 0, 2.05, 0, 0.05);
  g.add(B.done()); g.scale.setScalar(s); return g;
}
function uturnMesh(s = 1) {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.08, 2.6, M("#64748b", 0.55), 0, 1.3, 0, [0, 0, 0], 12);
  B.box(1.7, 1.7, 0.12, M("#f8fafc", 0.6), 0, 3.35, 0, 0.08);
  g.add(B.done());
  const arc = mesh(new THREE.TorusGeometry(0.52, 0.11, 10, 32, Math.PI * 1.35), EM("#16a34a", 1.0), 0, 3.42, 0.12, "glowPulse");
  arc.rotation.z = Math.PI * 0.82; g.add(arc);
  const head = mesh(new THREE.ConeGeometry(0.3, 0.55, 4), EM("#16a34a", 1.0), -0.52, 3.0, 0.12, "glowPulse");
  head.rotation.z = Math.PI; g.add(head);
  g.scale.setScalar(s); return g;
}
function crossSectionMesh(hole = false) {
  const g = new THREE.Group(); const B = new Builder();
  B.box(4.3, 0.55, 0.7, M("#6b5a44", 0.98), 0, 0.28, 0, 0.04);           // mitti neeche
  B.box(4.3, 0.5, 0.7, M("#8a7355", 0.98), 0, 0.8, 0, 0.04);
  if (hole) {
    B.box(1.55, 0.42, 0.72, M("#334155", 0.95), -1.35, 1.26, 0, 0.03); // sadak tukra left
    B.box(1.25, 0.42, 0.72, M("#334155", 0.95), 1.5, 1.26, 0, 0.03);   // sadak tukra right
    B.box(1.5, 0.95, 0.66, M("#0b1220", 1), 0.05, 0.85, 0.02, 0.06);    // gaddha andhera
    for (let i = 0; i < 6; i++) B.ball(0.14, M("#57534e", 0.98), -0.55 + i * 0.24, 0.42 + (i % 2) * 0.16, 0.3);
  } else {
    B.box(4.3, 0.42, 0.72, M("#334155", 0.95), 0, 1.26, 0, 0.03);
    for (let i = 0; i < 5; i++) B.box(0.5, 0.06, 0.1, EM("#fde047", 0.7), -1.7 + i * 0.85, 1.5, 0.3, 0.02);
  }
  g.add(B.done());
  const w = waterMesh(4.3, 0.85, "#155e75", 1.47); w.position.z = 0.1; g.add(w);
  const c = chip(hole ? ["HOLE", "HIDING"] : ["ROAD?", "CAN'T SEE"], 1.9, "#fca5a5");
  c.position.set(0.55, 3.35, 0.3); g.add(c);
  return g;
}
function hillMesh(s = 1) {
  const g = new THREE.Group(); const B = new Builder();
  B.ball(2.2, M("#166534", 0.98), 0.9, -0.55, -0.5, [1.35, 0.85, 0.7]);
  B.ball(1.6, M("#15803d", 0.98), 1.35, 0.15, -0.35, [1.25, 0.8, 0.65]);
  B.box(2.6, 0.22, 0.9, M("#475569", 0.95), 0.55, 0.95, 0.05, 0.06, [0, 0, 0.42]);
  for (let i = 0; i < 4; i++) B.box(0.34, 0.06, 0.14, EM("#fde047", 0.75), -0.25 + i * 0.55, 0.62 + i * 0.24, 0.42, 0.02, [0, 0, 0.42]);
  g.add(B.done()); g.scale.setScalar(s); return g;
}

function buildProp(kind: string): THREE.Group {
  const g = new THREE.Group();
  const add = (o: THREE.Object3D, x = 0, y = 0, z = -0.7) => { o.position.set(x, y, z); g.add(o); return o; };
  switch (kind) {
    case "tree": { add(treeMesh(1.02), 0.95, 0, -0.85); add(cloudMesh("#2f4356", 1.4), 0.2, 5.7, -1.1);
      const b = boltMesh(1.0); add(b, -0.55, 4.55, -0.5); break; }
    case "treeRain": { add(treeMesh(1.02), 0.95, 0, -0.85); add(cloudMesh("#3b556e", 1.35), 0.15, 5.7, -1.1); break; }
    case "boltTree": { add(treeMesh(1.0), 0.95, 0, -0.85); add(cloudMesh("#24384c", 1.45), 0.25, 5.75, -1.1);
      const b = boltMesh(1.25); add(b, 0.85, 4.35, -0.35); break; }
    case "range": add(rangeMesh(), 0, 0, -0.2); break;
    case "distant": { const sun = mesh(new THREE.SphereGeometry(0.5, 24, 18), EM("#fde047", 1.6), -1.55, 4.9, -1.2, "glowPulse"); g.add(sun);
      add(cloudMesh("#2f4356", 1.25), 1.35, 5.35, -1.15); add(treeMesh(0.62), 1.55, 0, -1.0);
      const b = boltMesh(0.95); add(b, 0.62, 3.85, -0.45); break; }
    case "sideJump": { add(treeMesh(1.0), 1.05, 0, -0.85); const b = boltMesh(1.15); add(b, 1.0, 4.4, -0.4);
      const arc = boltMesh(0.55, "#fef08a"); arc.rotation.z = 1.25; add(arc, 0.05, 2.75, -0.15); break; }
    case "roots": add(rootsMesh(), 0, 0, -0.15); break;
    case "field": { add(treeMesh(0.8), 1.45, 0, -1.0); add(treeMesh(0.62), -1.7, 0, -1.15);
      add(cloudMesh("#24384c", 1.5), 0, 5.75, -1.15);
      const b1 = boltMesh(0.95); add(b1, -1.15, 4.2, -0.6); const b2 = boltMesh(0.8); add(b2, 1.35, 4.35, -0.6);
      const b3 = boltMesh(0.65); add(b3, 0.15, 4.5, -0.75); break; }
    case "car": { const c = carMesh("#2563eb", 1.18); c.name = "carShake"; add(c, 0.75, 0.05, -0.55);
      add(cloudMesh("#2f4356", 1.25), 0.3, 5.6, -1.1); break; }
    case "carRed": { const c = carMesh("#dc2626", 1.18); c.name = "carShake"; add(c, 0.75, 0.05, -0.55); break; }
    case "building": { add(buildingMesh(2.0, 4.7, "#b45309"), 1.05, 0, -0.9);
      add(treeMesh(0.55), -1.85, 0, -1.1); add(cloudMesh("#3b556e", 1.2), -0.4, 5.7, -1.15); break; }
    case "buildingGlow": { const b = buildingMesh(2.15, 4.9, "#92400e"); b.name = "glowPulse"; add(b, 0.95, 0, -0.9); break; }
    case "treeBuilding": { add(treeMesh(0.85), -1.65, 0, -1.0); add(buildingMesh(1.85, 4.5, "#b45309"), 1.25, 0, -0.9);
      add(cloudMesh("#2f4356", 1.3), 0, 5.7, -1.15); const b = boltMesh(0.8); add(b, -1.5, 4.15, -0.6); break; }
    case "tent3": { add(tentMesh(0.92), -0.42, 0, -0.55); add(shelterMesh(0.92), 0.78, 0, -0.7); add(porchMesh(0.88), 1.82, 0, -0.8);
      for (const x of [-0.42, 0.78, 1.82]) { const xi = icon("x", 0.62); add(xi, x, 2.35, -0.1); } break; }
    case "plumbing": add(plumbingMesh(), 0.35, 0, -0.35); break;
    case "clock": { const B = new Builder(); B.box(4.0, 5.6, 0.2, M("#e7e5e4", 0.95), 0, 2.7, -0.95, 0.04);
      B.box(4.6, 0.1, 2.6, M("#a8a29e", 0.95), 0, 0.03, 0.45, 0.03);
      B.box(1.1, 1.6, 0.1, EM("#334155", 0.5), -1.35, 3.9, -0.82, 0.03); g.add(B.done());
      add(clockMesh(1.25), 0.85, 3.35, -0.45);
      const c = chip(["30:00"], 1.7, "#fca5a5"); add(c, 0.85, 1.55, -0.2); break; }
    case "clockReset": { const B = new Builder(); B.box(4.0, 5.6, 0.2, M("#e7e5e4", 0.95), 0, 2.7, -0.95, 0.04);
      B.box(4.6, 0.1, 2.6, M("#a8a29e", 0.95), 0, 0.03, 0.45, 0.03); g.add(B.done());
      add(clockMesh(1.25), 0.85, 3.35, -0.45); add(cloudMesh("#24384c", 1.0), -1.25, 5.35, -0.7);
      const b = boltMesh(0.6); add(b, -1.2, 4.15, -0.35);
      const c = chip(["BACK TO", "30:00"], 1.9, "#fca5a5"); add(c, 0.85, 1.5, -0.2); break; }
    case "board": { add(buildingMesh(2.3, 4.4, "#92400e"), 0.85, 0, -1.0);
      const c2 = chip(["GO INDOORS"], 2.6, "#a3e635"); add(c2, 0.55, 3.55, -0.25); break; }
    case "recap": { const labels = [["HEAR", "THUNDER"], ["GET", "INSIDE"], ["WAIT", "30 MIN"]];
      labels.forEach((l, i) => { const c = chip(l, 1.38, i === 1 ? "#a3e635" : "#fde047");
        c.name = "recapChip"; c.userData.idx = i; add(c, -1.28 + i * 1.28, 3.85, -0.3); });
      add(buildingMesh(1.5, 3.4, "#b45309"), 1.35, 0, -1.0); add(treeMesh(0.55), -1.8, 0, -1.05); break; }
    case "tornadoBridge": { add(tornadoMesh(1.02), 1.25, 0, -1.25); add(bridgeMesh(0.92), -0.55, 0, -0.75); break; }
    case "bridge": { add(bridgeMesh(1.02), 0.35, 0, -0.8); add(cloudMesh("#3f3a35", 1.4), 0.2, 5.75, -1.15); break; }
    case "bridgeX": { add(bridgeMesh(1.02), 0.35, 0, -0.8); const xi = icon("x", 1.7); add(xi, 0.45, 2.35, -0.05);
      add(tornadoMesh(0.62), -1.75, 0, -1.3); break; }
    case "slope": { add(bridgeMesh(1.05), 0.55, 0, -0.85); add(tornadoMesh(0.72), 1.85, 0, -1.35); break; }
    case "debrisTarget": { add(bridgeMesh(0.95), 0.75, 0, -1.0);
      const ring = mesh(new THREE.TorusGeometry(1.05, 0.05, 8, 48), EM("#ef4444", 1.3), -0.95, 2.0, 0.15, "glowPulse"); g.add(ring);
      for (let i = 0; i < 4; i++) { const d = debrisMesh(i, 0.72); d.position.set(-1.9 + i * 1.25, 3.6 - (i % 2) * 1.5, -0.25); g.add(d); } break; }
    case "debris4": { for (let i = 0; i < 4; i++) { const d = debrisMesh(i, 1.05);
        d.position.set(-1.55 + (i % 2) * 2.5, 4.15 - Math.floor(i / 2) * 1.85, -0.45); g.add(d); }
      add(cloudMesh("#3f3a35", 1.35), 0.2, 5.8, -1.15); break; }
    case "calendar": { add(bridgeMesh(0.85), 0.9, 0, -1.15); add(tornadoMesh(0.8), -1.65, 0, -1.3);
      const cal = chip(["3"], 1.15, "#fca5a5"); add(cal, 0.55, 3.55, -0.2); break; }
    case "threeBridges": { for (let i = 0; i < 3; i++) { add(bridgeMesh(0.52), -1.45 + i * 1.48, 0.55, -0.85);
        const lamp = mesh(new THREE.SphereGeometry(0.17, 16, 12), EM("#fbbf24", 1.5), -1.45 + i * 1.48, 3.15, -0.35, "lamp");
        lamp.userData.idx = i; g.add(lamp); }
      add(cloudMesh("#3f3a35", 1.35), 0.2, 5.75, -1.15); break; }
    case "carQueue": { add(bridgeMesh(0.95), 0.55, 0.55, -1.05);
      const c1 = carMesh("#2563eb", 0.92); add(c1, 1.15, 0, -0.45);
      const c2 = carMesh("#eab308", 0.92); add(c2, -0.85, 0, -0.35);
      const c3 = carMesh("#dc2626", 0.8); add(c3, -1.95, 0, -0.75); break; }
    case "warning": { const c = chip(["!"], 1.05, "#fca5a5"); c.name = "glowPulse"; add(c, 0.35, 3.95, -0.3);
      add(tornadoMesh(0.85), 1.65, 0, -1.3); add(bridgeMesh(0.7), -1.35, 0, -1.0); break; }
    case "bridgeBuilding": { add(bridgeMesh(0.72), -1.55, 0, -1.05); add(buildingMesh(1.95, 4.7, "#78716c"), 1.2, 0, -0.9); break; }
    case "section": add(sectionMesh(0), 0.75, 0, -0.75); break;
    case "rooms": { const labels = [["BATH", "ROOM"], ["CLOSET"], ["HALL", "WAY"]];
      labels.forEach((l, i) => { const c = chip(l, 1.38, "#a3e635"); c.name = "recapChip"; c.userData.idx = i;
        add(c, -1.28 + i * 1.28, 4.05, -0.3); });
      add(sectionMesh(1), 0.75, -0.35, -1.0); break; }
    case "roomCover": { const B = new Builder(); B.box(4.0, 5.4, 0.2, M("#d6d3d1", 0.95), 0, 2.6, -0.95, 0.04);
      B.box(4.6, 0.1, 2.6, M("#a8a29e", 0.95), 0, 0.03, 0.45, 0.03);
      B.box(1.7, 2.5, 0.12, M("#a8a29e", 0.95), 1.25, 1.55, -0.8, 0.04); g.add(B.done());
      const blanket = mesh(new THREE.BoxGeometry(1.35, 0.72, 0.22), M("#0f766e", 0.95), -0.85, 0.6, 0.66, "bob");
      blanket.rotation.z = 0.1; g.add(blanket); break; }
    case "seatbelt": { add(seatbeltMesh(), 1.0, 0, -0.65); const c = chip(["CLICK!"], 1.7, "#a3e635"); add(c, 0.95, 4.35, -0.2); break; }
    case "carDebris": { const c = carMesh("#2563eb", 1.25); c.name = "carShake"; add(c, 0.7, 0.05, -0.55);
      for (let i = 0; i < 3; i++) { const d = debrisMesh(i + 1, 0.66); d.position.set(-1.6 + i * 1.5, 3.5 - (i % 2), -0.2); g.add(d); } break; }
    case "ditch": { add(ditchMesh(), 0.25, 0, -0.35); add(tornadoMesh(0.66), 1.85, 0.7, -1.45); break; }
    case "road": { const B = new Builder(); B.box(4.6, 0.18, 1.5, M("#44403c", 0.98), 0, 0.12, -0.55, 0.04);
      for (let i = 0; i < 5; i++) B.box(0.55, 0.06, 0.16, EM("#fde047", 0.8), -1.85 + i * 0.92, 0.24, -0.55, 0.02);
      g.add(B.done());
      const c1 = carMesh("#16a34a", 0.85); c1.name = "drive"; add(c1, 0.9, 0.18, -0.7);
      const c2 = carMesh("#eab308", 0.78); c2.name = "drive2"; add(c2, -0.9, 0.18, -0.95);
      add(bridgeMesh(0.62), 1.65, 0.35, -1.25); break; }
    case "buildingFirst": { add(bridgeMesh(0.48), -1.65, 0, -0.95);
      const c = carMesh("#dc2626", 0.62); add(c, -1.55, 0, -0.35);
      add(buildingMesh(2.05, 4.9, "#78716c"), 1.05, 0, -0.9);
      break; }
    case "stormFar": { add(tornadoMesh(0.58), 1.8, 0, -1.4); add(bridgeMesh(0.66), -1.45, 0, -1.05);
      add(buildingMesh(1.35, 3.3, "#78716c"), 0.95, 0, -1.05); break; }
    case "grass": { add(treeMesh(0.6), 1.75, 0, -1.05); add(cloudMesh("#2f4356", 1.35), 0.2, 5.7, -1.15);
      const b = boltMesh(0.8); add(b, 1.55, 4.2, -0.6); break; }
    case "ruler": { add(roadMesh(), 0.35, 0, -0.55); add(waterMesh(4.6, 0.5), 0.35, 0.16, -0.45);
      add(rulerMesh("6 INCH", 1.0), 1.15, 0.1, -0.25); add(cloudMesh("#164e63", 1.3), 0.2, 5.7, -1.15); break; }
    case "puddle": { add(roadMesh(), 0.35, 0, -0.55); add(waterMesh(3.4, 0.34, "#0891b2"), 0.75, 0.16, -0.4);
      const c = chip(["NOT A", "PLAYGROUND"], 2.0, "#fca5a5"); add(c, 0.85, 3.3, -0.2);
      add(cloudMesh("#164e63", 1.25), 0.2, 5.7, -1.15); break; }
    case "calmWater": { add(roadMesh(), 0.35, 0, -0.55); add(waterMesh(4.6, 0.42, "#22d3ee"), 0.35, 0.16, -0.45);
      const sun = mesh(new THREE.SphereGeometry(0.42, 24, 18), EM("#fde047", 1.5), 1.75, 5.0, -1.2, "glowPulse"); g.add(sun); break; }
    case "trapWater": { add(roadMesh(), 0.35, 0, -0.55); add(waterMesh(4.6, 0.72, "#155e75"), 0.35, 0.16, -0.45);
      add(rulerMesh("6 INCH", 0.9), 1.35, 0.1, -0.3); add(cloudMesh("#0f3d4a", 1.4), 0.2, 5.75, -1.15); break; }
    case "knock": { add(roadMesh(), 0.35, 0, -0.55); add(waterMesh(4.6, 0.62, "#0e7490"), 0.35, 0.16, -0.45);
      add(rulerMesh("6 INCH", 1.05), 1.3, 0.1, -0.25); add(cloudMesh("#0f3d4a", 1.35), 0.1, 5.75, -1.15); break; }
    case "carFloat": { add(roadMesh(), 0.35, 0, -0.7);
      const c = carMesh("#2563eb", 1.22); c.name = "floaty"; add(c, 0.6, 0.42, -0.55);
      add(waterMesh(4.6, 0.85, "#0e7490"), 0.35, 0.16, -0.3);
      add(rulerMesh("12 INCH", 1.0), -1.32, 0.1, -0.3); add(cloudMesh("#0f3d4a", 1.35), 0.2, 5.75, -1.15); break; }
    case "suvFloat": { add(roadMesh(), 0.35, 0, -0.7);
      const c = suvMesh("#b91c1c", 1.12); c.name = "floaty"; add(c, 0.5, 0.5, -0.55);
      add(waterMesh(4.6, 1.15, "#155e75"), 0.35, 0.16, -0.3);
      add(rulerMesh("24 INCH", 1.05), -1.35, 0.1, -0.3); add(cloudMesh("#0f3d4a", 1.4), 0.2, 5.8, -1.15); break; }
    case "darkWater": { add(waterMesh(4.8, 1.5, "#083344"), 0.35, 0.1, -0.5);
      const c = chip(["WHAT'S", "UNDERNEATH?"], 2.2, "#fde047"); add(c, 0.7, 3.6, -0.2);
      add(cloudMesh("#0f3d4a", 1.4), 0.2, 5.8, -1.15); break; }
    case "crossSection": { add(crossSectionMesh(false), 0.55, 0.15, -0.6); break; }
    case "crossHole": { add(crossSectionMesh(true), 0.55, 0.15, -0.6); break; }
    case "holeStep": { add(crossSectionMesh(true), 0.75, 0.15, -0.75);
      add(waterMesh(4.4, 0.55, "#0e7490"), 0.35, 0.9, -0.25); break; }
    case "feetTires": { add(roadMesh(), 0.35, 0, -0.6); add(waterMesh(4.6, 0.6, "#0e7490"), 0.35, 0.16, -0.4);
      const tire = mesh(new THREE.TorusGeometry(0.72, 0.3, 14, 32), M("#111827", 0.9), 1.25, 1.55, -0.35, "bob"); g.add(tire);
      const hub = mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.2, 20), M("#cbd5e1", 0.4), 1.25, 1.55, -0.3, "bob");
      hub.rotation.x = Math.PI / 2; g.add(hub);
      const c = chip(["FEET X", "TIRES X"], 2.0, "#fca5a5"); add(c, 1.15, 3.55, -0.2); break; }
    case "uturn": { add(roadMesh(), 0.35, 0, -0.6); add(uturnMesh(1.05), 1.05, 0, -0.55);
      add(waterMesh(2.6, 0.45, "#0e7490"), -1.55, 0.16, -0.45); break; }
    case "movingWater": { add(roadMesh(), 0.35, 0, -0.6); add(waterMesh(4.6, 0.95, "#155e75"), 0.35, 0.16, -0.4);
      add(barrierMesh(0.85), 1.35, 0.55, -0.75); add(cloudMesh("#0f3d4a", 1.4), 0.2, 5.8, -1.15); break; }
    case "barrier": { add(roadMesh(), 0.35, 0, -0.6); add(barrierMesh(1.12), 0.85, 0.1, -0.55);
      add(waterMesh(4.6, 0.7, "#0e7490"), 0.35, 0.16, -0.25);
      const c = carMesh("#eab308", 0.8); c.name = "carShake"; add(c, -1.75, 0.18, -0.95); break; }
    case "hill": { add(hillMesh(1.05), 0.75, 0, -0.7); add(waterMesh(3.0, 0.5, "#0e7490"), -1.35, 0.05, -0.4);
      const sun = mesh(new THREE.SphereGeometry(0.42, 24, 18), EM("#fde047", 1.5), -1.6, 5.1, -1.2, "glowPulse"); g.add(sun); break; }
    case "shortcut": { add(roadMesh(), 0.35, 0, -0.65);
      const c = carMesh("#ea580c", 1.05); c.name = "floaty"; add(c, 0.7, 0.35, -0.6);
      add(waterMesh(4.6, 0.95, "#155e75"), 0.35, 0.16, -0.3);
      const sign = chip(["SHORT", "CUT ->"], 1.7, "#fca5a5"); sign.rotation.z = -0.18; add(sign, 1.3, 3.0, -0.25); break; }
    case "recapBoards": { add(roadMesh(), 0.35, 0, -0.6); add(waterMesh(4.6, 0.55, "#0e7490"), 0.35, 0.16, -0.4);
      const b1 = chip(["6", "DOWN"], 1.5, "#fca5a5"); b1.name = "recapChip"; b1.userData.idx = 0; add(b1, 0.05, 3.7, -0.25);
      const b2 = chip(["12", "CAR GONE"], 1.7, "#fde047"); b2.name = "recapChip"; b2.userData.idx = 1; add(b2, 1.45, 3.7, -0.25);
      const b3 = chip(["24", "SUV GONE"], 1.7, "#fca5a5"); b3.name = "recapChip"; b3.userData.idx = 2; add(b3, 0.75, 2.25, -0.25); break; }
    case "rulerCar": { add(roadMesh(), 0.35, 0, -0.65); add(rulerMesh("6 / 12", 1.0), -0.15, 0.1, -0.3);
      const c = carMesh("#2563eb", 0.95); c.name = "floaty"; add(c, 1.1, 0.35, -0.6);
      add(waterMesh(4.6, 0.7, "#0e7490"), 0.35, 0.16, -0.3); break; }
    case "hillWater": { add(hillMesh(0.95), 1.15, 0, -0.85); add(waterMesh(3.6, 0.6, "#0e7490"), -0.75, 0.05, -0.4);
      add(uturnMesh(0.8), 1.4, 0.55, -0.6); add(cloudMesh("#164e63", 1.25), -0.3, 5.75, -1.15); break; }
    default: { add(treeMesh(0.9), 1.0, 0, -0.9); break; }
  }
  return g;
}

/* ---------------- character poses ---------------- */
const F_ = (p: Partial<Face>): Face => ({ eyes: "O", mouth: "line", brows: { ang: 0.05, height: 0.01 }, ...p });
const panic = F_({ mouth: "o", mouthOpen: 0.85, brows: { ang: -0.32, height: 0.09 } });
const blank = F_({ mouth: "o", mouthOpen: 0.55, brows: { ang: -0.22, height: 0.06 } });
const smile = F_({ mouth: "smile", mouthOpen: 0.7, brows: { ang: 0.1, height: 0.03 } });
const proud = F_({ mouth: "smile", mouthOpen: 0.55, brows: { ang: 0.16, height: 0.02 } });
const sad = F_({ mouth: "wavy", mouthOpen: 0.4, brows: { ang: -0.28, height: 0.05 } });
const standFeet = { footR: { p: [-0.35, -1.18, 0.08] as V3, heading: 0 }, footL: { p: [0.35, -1.18, 0.08] as V3, heading: 0 } };
const BLINKS = [95, 193, 307, 421, 524, 609, 723, 823, 910, 1008, 1087, 1194, 1281, 1365, 1458, 1572, 1686, 1800, 1880, 1962, 2060, 2147, 2231, 2337, 2425, 2503, 2590]; // natural blink every 2.5-3.8s (Ali 26 Dec)
function animPose(sc: number, F: number): Pose3 {
  const t = F / FPS, q = sceneQ(F), kind = SCENES[sc].pose;
  const pose: Pose3 = JSON.parse(JSON.stringify({ hips: [0, 0, 0], turn: 0, ...standFeet, face: smile,
    handR: [1.0, 1.45, 0.6], handL: [-0.9, 1.15, 0.6], head: { turn: 0.4, tilt: 0 } }));
  const breath = Math.sin(t * 2.6);
  pose.hips[1] += breath * 0.016 + Math.abs(Math.sin(t * 3.4)) * 0.025;
  pose.handL[1] += breath * 0.02; pose.handR[1] += Math.sin(F * 2.9) * 0.015;
  if (pose.head) { pose.head.tilt = (pose.head.tilt ?? 0) + Math.sin(t * 1.7) * 0.035;
    pose.head.turn = (pose.head.turn ?? 0) + Math.sin(t * 1.2) * 0.05; }
  pose.face.blink = Math.max(pose.face.blink ?? 0, blinkAt(F, BLINKS));
  pose.face.eyesY = Math.sin(t * 0.9) * 0.012;
  const tk = talk(F, WORDS);
  const setFace = (f: Face) => { pose.face = { ...JSON.parse(JSON.stringify(f)), blink: pose.face.blink, eyesY: pose.face.eyesY }; };
  const runLegs = (speed = 9) => {
    const s = Math.sin(t * speed), c = Math.cos(t * speed);
    pose.footR.p = [-0.08 + s * 0.5, -1.18 + Math.max(0, c) * 0.38, 0.1];
    pose.footL.p = [0.08 - s * 0.5, -1.18 + Math.max(0, -c) * 0.38, 0.1];
    pose.handR = [0.85 - s * 0.3, 1.15 + Math.abs(c) * 0.25, 0.62];
    pose.handL = [-0.8 + s * 0.3, 1.05 + Math.abs(s) * 0.25, 0.62];
    pose.hips[1] += Math.abs(Math.sin(t * speed)) * 0.07; pose.turn = 0.32;
    if (pose.head) pose.head.turn = 0.55;
  };
  switch (kind) {
    case "panic": setFace(panic); pose.hips[1] += Math.abs(Math.sin(t * 6.2)) * 0.07;
      pose.handR = [1.05 + Math.sin(F * 1.9) * 0.22, 1.72 + Math.cos(F * 1.9) * 0.18, 0.6];
      pose.handL = [-0.95 + Math.cos(F * 1.9) * 0.22, 1.62 + Math.sin(F * 1.9) * 0.18, 0.6];
      if (pose.head) { pose.head.turn = 0.55 + Math.sin(t * 5) * 0.14; pose.head.tilt = -0.1; } break;
    case "happyDry": setFace(smile); pose.handR = [1.1, 1.55 + Math.sin(t * 3) * 0.1, 0.62];
      pose.handL = [-0.85, 0.95, 0.6]; pose.hips[1] += Math.abs(Math.sin(t * 3.6)) * 0.04; break;
    case "pointUp": setFace(panic); pose.handR = [0.95, 2.08 + Math.sin(F * 2.4) * 0.08, 0.6];
      pose.handL = [-0.85, 1.0, 0.6]; if (pose.head) pose.head.tilt = -0.2; break;
    case "ear": setFace(blank); pose.handR = [0.64, 1.52, 0.58]; pose.handL = [-0.9, 1.05, 0.6];
      if (pose.head) { pose.head.tilt = 0.14 + Math.sin(t * 2.2) * 0.04; pose.head.turn = 0.3; } break;
    case "lookAround": setFace(blank);
      if (pose.head) pose.head.turn = 0.4 + Math.sin(t * 2.6) * 0.42;
      pose.handR = [1.05, 1.35 + Math.sin(t * 3.4) * 0.12, 0.6]; pose.handL = [-0.95, 1.3 - Math.sin(t * 3.4) * 0.12, 0.6]; break;
    case "duck": setFace(panic); pose.hips[1] -= 0.16 + Math.abs(Math.sin(t * 5)) * 0.05;
      pose.handR = [0.58, 1.86, 0.64]; pose.handL = [-0.58, 1.86, 0.64];
      pose.footR.p[0] = -0.48; pose.footL.p[0] = 0.48; break;
    case "footLift": setFace(panic);
      pose.footR.p = [-0.4, -1.18 + Math.abs(Math.sin(t * 4.6)) * 0.42, 0.12];
      pose.footL.p = [0.38, -1.18 + Math.abs(Math.cos(t * 4.6)) * 0.3, 0.12];
      pose.handR = [1.1, 1.7 + Math.sin(F * 2.2) * 0.14, 0.6]; pose.handL = [-1.0, 1.6 - Math.sin(F * 2.2) * 0.14, 0.6];
      pose.hips[1] += Math.abs(Math.sin(t * 4.6)) * 0.05; break;
    case "crouchLie": setFace(blank);
      if (q < 0.45) { pose.hips[1] -= 0.34; pose.handR = [0.72, 0.72, 0.62]; pose.handL = [-0.72, 0.72, 0.62];
        pose.footR.p = [-0.55, -0.92, 0.18]; pose.footL.p = [0.55, -0.92, 0.18];
        if (pose.head) pose.head.turn = 0.4 + Math.sin(t * 4) * 0.2; }
      else { pose.handR = [0.6, 1.82, 0.66]; pose.handL = [-0.6, 1.82, 0.66]; } break;
    case "point": setFace(proud); pose.handR = [1.22, 1.72 + Math.sin(F * 2.1) * 0.07, 0.62];
      pose.handL = [-0.85, 1.0, 0.6]; if (pose.head) pose.head.turn = 0.58; break;
    case "run": setFace(blank); runLegs(9.5); break;
    case "windowUp": setFace(proud); pose.handR = [1.05, 1.35 + q * 0.62, 0.62];
      pose.handL = [-0.85, 1.05 + Math.sin(t * 3) * 0.06, 0.6]; if (pose.head) pose.head.tilt = -0.12; break;
    case "noShake": setFace(blank); pose.handR = [0.78, 1.48, 0.68]; pose.handL = [-0.78, 1.48, 0.68];
      if (pose.head) pose.head.turn = 0.4 + Math.sin(t * 6.5) * 0.3; break;
    case "backAway": setFace(blank); pose.handR = [0.82, 1.5, 0.7]; pose.handL = [-0.82, 1.5, 0.7];
      pose.footR.p[1] = -1.18 + Math.abs(Math.sin(t * 5)) * 0.16;
      pose.footL.p[1] = -1.18 + Math.abs(Math.cos(t * 5)) * 0.16; break;
    case "wait": setFace(blank); pose.handR = [1.0, 1.55, 0.6]; pose.handL = [-0.88, 0.95, 0.6];
      pose.footR.p[1] = -1.18 + Math.abs(Math.sin(t * 7)) * 0.1;
      if (pose.head) pose.head.tilt = -0.14 + Math.sin(t * 1.8) * 0.05; break;
    case "headGrab": setFace(panic); pose.handR = [0.56, 1.9, 0.62]; pose.handL = [-0.56, 1.9, 0.62];
      pose.hips[1] += Math.sin(F * 3.1) * 0.02; if (pose.head) pose.head.tilt = 0.12; break;
    case "wetShake": setFace(smile); pose.handR = [0.95 + Math.sin(F * 2.6) * 0.16, 1.6, 0.62];
      pose.handL = [-0.9 - Math.sin(F * 2.6) * 0.16, 1.45, 0.62];
      if (pose.head) pose.head.turn = 0.4 + Math.sin(t * 7) * 0.18;
      pose.hips[1] += Math.abs(Math.sin(t * 5)) * 0.05; break;
    case "recap": setFace(proud); { const idx = Math.min(2, Math.floor(q * 3));
      pose.handR = [0.55 + idx * 0.38, 1.95 + Math.sin(F * 2.4) * 0.06, 0.62];
      pose.handL = [-0.85, 1.0, 0.6]; if (pose.head) pose.head.turn = 0.25 + idx * 0.22; } break;
    case "wave": setFace(smile); pose.handR = [1.05 + Math.sin(F * 2.2) * 0.2, 1.88 + Math.cos(F * 2.2) * 0.08, 0.6];
      pose.handL = [-0.85, 0.98, 0.6]; pose.hips[1] += Math.abs(Math.sin(t * 3.6)) * 0.045; break;
    case "gripUp": setFace(blank); pose.handR = [0.9, 2.05, 0.45]; pose.handL = [-0.75, 1.95, 0.45];
      if (pose.head) pose.head.tilt = -0.22; pose.hips[1] += Math.sin(t * 3) * 0.03; break;
    case "climb": setFace(panic); runLegs(6.5); pose.lean = [0.22, 0];
      pose.handR = [1.0, 1.75 + Math.sin(t * 6.5) * 0.16, 0.55]; break;
    case "dodge": setFace(panic); pose.hips[0] = Math.sin(t * 3.8) * 0.14; pose.hips[1] -= Math.abs(Math.cos(t * 3.8)) * 0.14;
      pose.handR = [0.6, 1.86, 0.64]; pose.handL = [-0.6, 1.86, 0.64];
      if (pose.head) pose.head.turn = 0.4 + Math.sin(t * 3.8) * 0.3; break;
    case "bow": setFace(sad); pose.handR = [0.42, 1.02, 0.66]; pose.handL = [-0.42, 1.02, 0.66];
      if (pose.head) { pose.head.tilt = 0.3; pose.head.turn = 0.25; } pose.hips[1] -= 0.05; break;
    case "horn": setFace(blank); pose.handR = [0.55, 1.25 + Math.abs(Math.sin(t * 5.5)) * 0.14, 0.72];
      pose.handL = [-0.55, 1.25 + Math.abs(Math.cos(t * 5.5)) * 0.14, 0.72]; break;
    case "coverSit": setFace(blank); pose.hips[1] -= 0.42;
      pose.footR.p = [-0.52, -0.72, 0.35]; pose.footL.p = [0.52, -0.72, 0.35];
      pose.handR = [0.72, 1.62, 0.85]; pose.handL = [-0.72, 1.62, 0.85];
      pose.hips[1] += Math.sin(t * 2.2) * 0.02; break;
    case "belt": setFace(proud); { const pull = Math.min(1, q * 2.2);
      pose.handR = [mix(1.15, 0.25, pull), mix(1.95, 1.05, pull), 0.66];
      pose.handL = [-0.85, 1.0, 0.6]; } break;
    case "lie": setFace(blank); pose.handR = [0.6, 1.84, 0.66]; pose.handL = [-0.6, 1.84, 0.66];
      pose.hips[1] += Math.sin(t * 1.9) * 0.015; break;
    case "shrug": setFace(blank); { const s2 = Math.abs(Math.sin(t * 2.4));
      pose.handR = [1.05, 1.15 + s2 * 0.38, 0.6]; pose.handL = [-0.95, 1.1 + s2 * 0.38, 0.6];
      if (pose.head) pose.head.tilt = Math.sin(t * 2.4) * 0.08; } break;
    default: setFace(smile); break;
  }
  if (tk.talking && kind !== "bow") { pose.face.mouth = "talk"; pose.face.talk = tk.mouth; }
  return pose;
}
function heroAt(sc: number, F: number): { pos: V3; scale: number; rotZ: number } {
  const t = F / FPS, q = sceneQ(F), kind = SCENES[sc].pose;
  const bob = Math.abs(Math.sin(t * 3.4)) * 0.04;
  const e = q * q * (3 - 2 * q);
  if (kind === "run") return { pos: [mix(-1.35, 0.05, e), 1.22 + Math.abs(Math.sin(t * 9.5)) * 0.06, 0.28], scale: 2.05, rotZ: -0.05 };
  if (kind === "climb") return { pos: [mix(-1.3, -0.35, e), mix(1.05, 1.95, e), 0.28], scale: 2.0, rotZ: -0.12 };
  if (kind === "crouchLie") {
    if (q < 0.45) return { pos: [-0.55, 0.98, 0.28], scale: 1.95, rotZ: 0 };
    const u = clamp((q - 0.45) / 0.22), ee = u * u * (3 - 2 * u);
    return { pos: [mix(-0.55, 0.05, ee), mix(0.98, 0.78, ee), 0.28], scale: mix(1.95, 1.85, ee), rotZ: ee * 1.36 };
  }
  if (kind === "lie") return { pos: [0.38, 0.72 + Math.sin(t * 1.9) * 0.015, 0.32], scale: 1.78, rotZ: 1.38 };
  if (kind === "coverSit") return { pos: [-0.85, 0.92, 0.3], scale: 2.0, rotZ: 0 };
  if (kind === "duck" || kind === "dodge") return { pos: [-0.9, 1.1 + bob * 0.5, 0.28], scale: 2.05, rotZ: 0 };
  if (kind === "backAway") return { pos: [mix(-0.45, -1.05, e), 1.22 + bob, 0.28], scale: 2.08, rotZ: 0 };
  if (kind === "wave") return { pos: [-0.55, 1.22 + bob, 0.3], scale: 2.18, rotZ: 0 };
  if (SCENES[sc].prop === "tent3") return { pos: [-1.28, 1.18 + bob, 0.3], scale: 1.98, rotZ: 0 };
  return { pos: [-0.9, 1.22 + bob, 0.25], scale: 2.1, rotZ: 0 };
}

/* ---------------- world ---------------- */
/* ---- Background style v4 (Ali PASS 27 Dec): 3 layers, rang-bandiyan,
   converging zameen lakeerein, kata hua foreground prop ---- */
function bgStyleLayer(): THREE.Group {
  const g = new THREE.Group();
  const flat = (w:number,h:number,c:string,x:number,y:number,z:number,rz=0,op=1) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w,h),
      new THREE.MeshBasicMaterial({color:c, transparent:op<1, opacity:op, depthWrite:op>=1}));
    m.position.set(x,y,z); m.rotation.z=rz; m.userData.noInk=true; g.add(m); return m;
  };
  // horizontal rang-bandiyan topic rang par: gehra teal toofan, rescue narangi strip
  flat(28,0.42,"#fb923c",0,7.95,-3.62);
  flat(28,1.5,"#0e7490",0,4.9,-3.63,0,0.5);
  flat(28,0.9,"#164e63",0,2.15,-3.63,0,0.6);
  // converging zameen lakeerein subject/vanishing point ki taraf
  for (const sx of [-2.6,-1.3,0,1.3,2.6]) {
    const len=7.5, ang=Math.atan2(3.2, sx===0?0.001:-sx)*0+Math.atan2(-sx,7.5);
    const m=new THREE.Mesh(new THREE.BoxGeometry(0.07,0.02,len),
      new THREE.MeshBasicMaterial({color:"#7dd3fc",transparent:true,opacity:0.45,depthWrite:false}));
    m.position.set(sx*0.62,0.015,0.4); m.rotation.y=ang; m.userData.noInk=true; g.add(m);
  }
  // kata hua foreground prop neeche kinare par (caption ke oopar nahi), saaya right
  const fg=new THREE.Group(); fg.name="bgFg";
  // kata road barrier left kinare se, taangein zameen par
  const board=new THREE.Mesh(new THREE.BoxGeometry(3.2,0.34,0.12),M("#f97316",0.55));
  board.position.set(-2.45,0.85,2.25); board.rotation.z=0.04; fg.add(board);
  for (const sx of [-3.55,-2.85,-2.15,-1.45]) {
    const stripe=new THREE.Mesh(new THREE.BoxGeometry(0.2,0.36,0.03),EM("#ffffff",0.45));
    stripe.position.set(sx,0.85+(sx+2.5)*0.04,2.32); stripe.rotation.z=0.55; fg.add(stripe);
  }
  for (const [lx,rz] of [[-3.3,0.2],[-1.75,-0.2]] as [number,number][]) {
    const leg=new THREE.Mesh(new THREE.BoxGeometry(0.12,0.95,0.12),M("#475569",0.7));
    leg.position.set(lx,0.38,2.22); leg.rotation.z=rz; fg.add(leg);
    const foot=new THREE.Mesh(new THREE.BoxGeometry(0.4,0.08,0.34),M("#334155",0.8));
    foot.position.set(lx+(rz>0?-0.12:0.12),-0.03,2.22); fg.add(foot);
  }
  // dusra kata prop right kinare: pani kinara, safed jhaag lakeer
  const waterEdge=new THREE.Mesh(new THREE.BoxGeometry(2.3,0.32,0.75),
    new THREE.MeshBasicMaterial({color:"#0284c7",transparent:true,opacity:0.78,depthWrite:false}));
  waterEdge.position.set(2.35,0.1,2.3); waterEdge.userData.noInk=true; fg.add(waterEdge);
  const foam=new THREE.Mesh(new THREE.BoxGeometry(2.3,0.055,0.09),EM("#e0f2fe",0.55));
  foam.position.set(2.35,0.29,2.62); fg.add(foam);
  const foam2=new THREE.Mesh(new THREE.BoxGeometry(1.5,0.04,0.07),EM("#bae6fd",0.4));
  foam2.position.set(2.55,0.29,2.05); fg.add(foam2);
  const sh=new THREE.Mesh(new THREE.CircleGeometry(1.5,28),
    new THREE.MeshBasicMaterial({color:"#082a38",transparent:true,opacity:0.32,depthWrite:false}));
  sh.rotation.x=-Math.PI/2; sh.scale.set(1.25,0.22,1); sh.position.set(-2.05,0.02,2.38); sh.userData.noInk=true; fg.add(sh);
  g.add(fg);
  return g;
}

function mountWorld(scene: THREE.Scene, gl: THREE.WebGLRenderer) {
  gl.shadowMap.enabled = false; gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.18;
  const L = mountLights(scene, gl);
  const root = new THREE.Group(); scene.add(root);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(28, 19), MT(wallTex, 0.95));
  wall.position.set(0, 4.4, -3.7); wall.userData.noInk = true; root.add(wall);
  const key = new THREE.PointLight("#ffe8c0", 18, 22, 1.6); key.position.set(-1.8, 4.8, 3.6); root.add(key);
  const accent = new THREE.PointLight("#7dd3fc", 9, 13, 1.8); accent.position.set(1.7, 4.4, 0.8); root.add(accent);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(28, 16), MT(groundTex, 0.95));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -0.02, 1.7); floor.userData.noInk = true; root.add(floor);
  // distant filled background: hills + far trees/houses
  const bg = new THREE.Group(); root.add(bg);
  const B = new Builder();
  B.ball(2.6, M("#1e3a2f", 0.98), -3.4, -0.7, -3.0, [1.5, 0.55, 0.5]);
  B.ball(3.0, M("#1e3a2f", 0.98), 3.6, -0.8, -3.1, [1.5, 0.5, 0.5]);
  bg.add(B.done(false));
  const farTree = treeMesh(0.5); farTree.position.set(-2.55, 0, -2.3); bg.add(farTree);
  const farTree2 = treeMesh(0.42); farTree2.position.set(2.65, 0, -2.4); bg.add(farTree2);

  root.add(bgStyleLayer());
  const props = SCENES.map((s) => { const p = buildProp(s.prop); root.add(p); return p; });
  const chips = SCENES.map((s) => { const c = chip(s.chip, 2.75, s.accent); c.position.set(0.12, 5.38, 0.25); root.add(c); return c; });
  const xIcon = icon("x", 0.98); xIcon.position.set(1.68, 4.42, 0.1); root.add(xIcon);
  const tickIcon = icon("tick", 0.98); tickIcon.position.set(1.68, 4.42, 0.1); root.add(tickIcon);

  // rain streaks
  const rain: THREE.Mesh[] = [];
  for (let i = 0; i < 42; i++) {
    const ln = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.62, 0.028),
      new THREE.MeshBasicMaterial({ color: "#bae6fd", transparent: true, opacity: 0.65, depthWrite: false }));
    ln.rotation.z = 0.32; ln.userData.seed = i * 1.618; ln.userData.noInk = true; ln.renderOrder = 3;
    root.add(ln); rain.push(ln);
  }
  // wind streaks (horizontal)
  const wind: THREE.Mesh[] = [];
  for (let i = 0; i < 26; i++) {
    const ln = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.035, 0.035),
      new THREE.MeshBasicMaterial({ color: "#e7e5e4", transparent: true, opacity: 0.5, depthWrite: false }));
    ln.userData.seed = i * 2.399; ln.userData.noInk = true; ln.renderOrder = 3;
    root.add(ln); wind.push(ln);
  }
  const chars = new THREE.Group(); chars.scale.setScalar(D); root.add(chars);

  const apply = (sc: number, F: number) => {
    const t = F / FPS, q = sceneQ(F), cfg = SCENES[sc];
    props.forEach((p, i) => { p.visible = i === sc; });
    chips.forEach((c, i) => { c.visible = i === sc && F >= 150;
      if (c.visible) c.scale.setScalar(0.95 + Math.sin(t * 3.6) * 0.035); });
    xIcon.visible = cfg.icon === "x"; tickIcon.visible = cfg.icon === "tick";
    const popS = 1 + Math.sin(t * 4.2) * 0.06;
    xIcon.scale.setScalar(popS); tickIcon.scale.setScalar(popS);
    const raining = cfg.weather === "rain";
    rain.forEach((ln, i) => { ln.visible = raining; if (!raining) return;
      const seed = ln.userData.seed as number, u = (F * 0.045 + seed) % 1;
      ln.position.set(-2.6 + ((seed * 7.3) % 5.2) + u * 0.7, 6.4 - u * 6.6, -1.0 + (i % 3) * 0.55);
    });
    const windy = cfg.weather === "wind" || cfg.weather === "debris";
    wind.forEach((ln, i) => { ln.visible = windy; if (!windy) return;
      const seed = ln.userData.seed as number, u = (F * 0.03 + seed) % 1;
      ln.position.set(-3.0 + u * 6.2, 0.5 + ((seed * 3.7) % 5.2), -0.9 + (i % 3) * 0.5);
      ln.scale.x = 0.7 + u * 0.8;
    });
    // animated named parts inside active prop
    props[sc].traverse((o) => {
      if (o.name === "bolt") { const cyc = F % 53; o.visible = cyc < 34 || cyc > 46;
        o.scale.setScalar((o.userData.s0 ?? (o.userData.s0 = o.scale.x)) * (1 + Math.sin(F * 2.1) * 0.05)); }
      else if (o.name === "spin") { o.rotation.y = F * 0.22; }
      else if (o.name === "sway") { o.rotation.z = Math.sin(t * 2.4 + o.position.x) * 0.022; }
      else if (o.name === "cloud") { if (!o.userData.basePos) o.userData.basePos = o.position.clone();
        o.position.x = (o.userData.basePos as THREE.Vector3).x + Math.sin(t * 0.9 + o.position.y) * 0.12; }
      else if (o.name === "debris") { const seed = o.userData.seed ?? 0;
        if (!o.userData.basePos) o.userData.basePos = o.position.clone();
        const bp = o.userData.basePos as THREE.Vector3, u = (F * 0.016 + seed) % 1;
        o.position.set(bp.x + (u - 0.5) * 1.7, bp.y + Math.sin((u + seed) * 9) * 0.28, bp.z);
        o.rotation.z = Math.sin(t * 3.1 + seed * 4) * 0.55; o.rotation.y = t * 1.7 + seed; }
      else if (o.name === "clockHand") { o.rotation.z = -q * Math.PI * 2; }
      else if (o.name === "window") { const base = o.userData.base as number[];
        o.position.y = base[1] - 0.3 + Math.min(1, q * 1.6) * 0.3; o.scale.y = 0.35 + Math.min(1, q * 1.6) * 0.65; }
      else if (o.name === "glowPulse") { const s0 = o.userData.s0 ?? (o.userData.s0 = o.scale.x);
        o.scale.setScalar(s0 * (1 + Math.sin(t * 4.4) * 0.045)); }
      else if (o.name === "carShake") { o.rotation.z = Math.sin(F * 1.35) * 0.012;
        if (!o.userData.basePos) o.userData.basePos = o.position.clone();
        o.position.x = (o.userData.basePos as THREE.Vector3).x + Math.sin(F * 2.7) * 0.012; }
      else if (o.name === "wave") { const seed = o.userData.seed ?? 0;
        if (!o.userData.basePos) o.userData.basePos = o.position.clone();
        const bp = o.userData.basePos as THREE.Vector3;
        o.position.x = bp.x + Math.sin(t * 3.4 + seed) * 0.16;
        o.position.y = bp.y + Math.abs(Math.sin(t * 4.6 + seed)) * 0.07; }
      else if (o.name === "floaty") { if (!o.userData.basePos) o.userData.basePos = o.position.clone();
        const bp = o.userData.basePos as THREE.Vector3;
        o.position.x = bp.x + Math.sin(t * 1.6) * 0.22;
        o.position.y = bp.y + Math.sin(t * 2.8) * 0.09;
        o.rotation.z = Math.sin(t * 2.2) * 0.045; }
      else if (o.name === "waterBody") { o.position.y = (o.userData.base as number[])[1] + Math.sin(t * 2.6) * 0.025; }
      else if (o.name === "bob") { const base = o.userData.base as number[];
        o.position.y = base[1] + Math.sin(t * 2.2) * 0.03; }
      else if (o.name === "recapChip") { const idx = o.userData.idx as number;
        const on = Math.min(2, Math.floor(q * 3)) === idx;
        o.scale.setScalar(on ? 1.14 + Math.sin(t * 5) * 0.04 : 0.92); }
      else if (o.name === "lamp") { const idx = o.userData.idx as number;
        const on = q * 3 > idx + 0.4;
        (o as THREE.Mesh).material = on ? M("#44403c", 0.9) : EM("#fbbf24", 1.5); }
      else if (o.name === "drive" || o.name === "drive2") {
        if (!o.userData.basePos) o.userData.basePos = o.position.clone();
        const bp = o.userData.basePos as THREE.Vector3;
        const speed = o.name === "drive" ? 0.028 : 0.02;
        o.position.x = -2.9 + ((F * speed + bp.x + 2.9) % 5.8);
        o.position.y = bp.y + Math.abs(Math.sin(F * 0.9)) * 0.015; }
    });
  };
  return {
    root, chars, apply,
    load: async () => { /* painted wall background, HDR sky skip (elevator system jaisa) */ },
    update: (sc: number, cam: THREE.PerspectiveCamera) => {
      const e = L.blend("afternoon", "afternoon", 0);
      e.character.color = "#fff6e8"; e.character.ambient = "#dff3f7";
      L.light.fit(cam, 40, 26); scene.userData.camera = cam;
      INK.color.set("#0a2027");
      return e;
    },
    siteLight: (group: THREE.Object3D, e: { character: { color: string; ambient: string } }) =>
      applySiteLight(group, { color: e.character.color, ambient: e.character.ambient, lamps: [] }),
  };
}

type Cam = { pos: V3; target: V3; fov: number };
const PUNCH: [string, number][] = [["inches",0],["children",0],["trap",0],["down",0],["car",0],["truck",0],["road",0],["gone",0],["tires",0],["around",0],["barrier",0],["higher",0],["trapped",0],["drown",0],["below",0]];
const punchAt = (F: number) => { let v = 0; for (const [w, k] of PUNCH) { const d = F - wf(w, k);
  if (d >= 0 && d < 22) v = Math.max(v, Math.sin(Math.min(1, d / 22) * Math.PI) * 4.2); } return v; };
const camAt = (F: number): Cam => {
  const sc = sceneOf(F), q = sceneQ(F), e = q * q * (3 - 2 * q);
  const base: Cam = { pos: [0.08 + (sc % 3 - 1) * 0.2, 3.3 + (sc % 2) * 0.14, 7.05 - (sc % 2) * 0.3],
    target: [0.02, 2.66, -0.8], fov: 60 };
  const dir = new THREE.Vector3(base.pos[0] - base.target[0], base.pos[1] - base.target[1], base.pos[2] - base.target[2]).normalize();
  const pan = (sc % 2 ? -1 : 1) * 0.36;
  let a: V3 = [base.pos[0] + dir.x * 0.9 + pan, base.pos[1] + dir.y * 0.9 + 0.24, base.pos[2] + dir.z * 0.9];
  let b: V3 = [base.pos[0] - dir.x * 0.55 - pan * 0.55, base.pos[1] - dir.y * 0.55 - 0.07, base.pos[2] - dir.z * 0.55];
  if (sc === SCENES.length - 1) { a = b; b = [0.08, 3.3, 6.6]; }
  const sway = Math.sin(F * 0.09) * 0.06;
  return {
    pos: [mix(a[0], b[0], e) + sway, mix(a[1], b[1], e) + Math.sin(F * 0.11) * 0.04, mix(a[2], b[2], e)],
    target: [base.target[0] + Math.sin(F * 0.07) * 0.05, base.target[1] + Math.sin(F * 0.05) * 0.035, base.target[2]],
    fov: base.fov + mix(1.9, -1.9, e) - punchAt(F),
  };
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
    wrap.rotation.z = S.rotZ;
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
        <div style={{ fontSize: 92, whiteSpace: "nowrap" }}>ONLY SIX</div>
        <div style={{ fontSize: 92, whiteSpace: "nowrap" }}><span style={{ color: "#fca5a5" }}>INCHES?</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#082a38" }}>
    <ThreeCanvas width={WIDTH} height={HEIGHT} gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 60, near: 0.05, far: 400 }}>
      <Inner />
    </ThreeCanvas>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 82% 72% at 50% 46%, rgba(0,0,0,0) 58%, rgba(10,10,30,0.35) 100%)", pointerEvents: "none" }} />
    <Hook />
    <Captions />
  </AbsoluteFill>
);

const Root: React.FC = () => (
  <Composition id="ChristmasFilm" component={Film} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);
registerRoot(Root);
