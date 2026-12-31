// PaperD Films Survival Week 27 · "Stuck in Snow? Never Sleep With Engine Running." slot 4 Jan 2027 14:00 PKT
// Gaari mein raho, paidal madad nahi. ENGINE SE PEHLE EXHAUST PIPE BARF SE SAAF — HAR BAAR,
// kyunke behkti barf dobara band kar sakti hai; band pipe CO (na rang na boo) gaari mein bhar
// deta hai. Engine ~10 minute har ghanta, khirki thodi khuli, engine chalte hue SONA MANA,
// alarm lagao. Laal kapda antenna/darwaza, dome light raat ko, barf ruke to bonnet uthao.
// Electric par exhaust rule nahi, hybrid par hai.
// Character FINAL lock: gol face + wahi torso, patli kaali lakir tangen/baazu, chhote haath 0.48,
// ooni topi + laal winter coat LEFT bara saaf, prop FAR RIGHT bara, overlap mixup bilkul nahi.
// Background safed-neeli barf wali raat (PURPLE NAHI), caption Style 8, hook pehle 5s,
// camera continuously TEZ subject par, asal character movement.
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
// 19 beats: exhaust saaf (6) aur har-baar check (7) alag alag saaf steps hain
const STARTS = ["Your car is", "That warm sleep", "Carbon monoxide has",
  "First stay with", "In windblown snow", "And rescuers can",
  "Before you run", "Check it every", "A blocked pipe",
  "Run the engine", "Crack a window", "And never sleep",
  "Make yourself visible", "Turn on the", "When the snow",
  "Save your phone", "Move your arms", "Fully electric no",
  "Stay in the"].map(seqF);
export const BOUNDS = [0, ...STARTS.slice(1).map((f) => Math.max(1, f - 5)), FRAMES];
const NSC = 19;
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < NSC; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };
const ease = (q: number) => q * q * (3 - 2 * q);

const heroStyle: Style3 = {
  stripeA: "#dc2626", stripeB: "#991b1b", bandana: "#0f766e", dots: "#ffffff",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  hat: { t: "cap", color: "#991b1b", visor: "#7f1d1d", band: "#fef3c7" }, // ooni topi
  hair: { color: "#0a0a0a", theta: 0.92, amp: 0.02, spikes: 2, tufts: 1, vol: 0.04 },
  clothes: [
    { t: "plain", color: "#dc2626" },              // laal winter coat
    { t: "band", s0: 0.26, s1: 0.34, color: "#fef3c7" }, // cream fur patti
    { t: "band", s0: 0.52, s1: 0.58, color: "#111827" }, // belt
    { t: "band", s0: 0.86, s1: 0.96, color: "#7f1d1d" }, // coat kinara
  ],
};

function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// safed-neeli barf wali raat: gehra neela aasmaan, chaand, barf pahar, kinare cheed — purple nahi
const wallTex = tex(1024, 1024, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 1024);
  gr.addColorStop(0, "#0b2440"); gr.addColorStop(0.45, "#123a63"); gr.addColorStop(0.75, "#1d4e79"); gr.addColorStop(1, "#dbeafe");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 90; i++) { g.fillStyle = "rgba(255,255,255,0.85)"; g.beginPath(); g.arc((i * 173) % 1024, (i * 97) % 480, 2.4, 0, 7); g.fill(); }
  g.fillStyle = "#fef9c3"; g.beginPath(); g.arc(856, 128, 54, 0, 7); g.fill(); // chaand
  g.fillStyle = "#0b2440"; g.beginPath(); g.arc(884, 112, 48, 0, 7); g.fill();
  for (const [x, w, h] of [[30, 360, 200], [340, 420, 250], [690, 380, 210]] as [number, number, number][]) {
    g.fillStyle = "#1e3a5f"; g.beginPath(); g.moveTo(x, 660); g.lineTo(x + w / 2, 660 - h); g.lineTo(x + w, 660); g.closePath(); g.fill();
    g.fillStyle = "#f0f9ff"; g.beginPath(); g.moveTo(x + w / 2 - 64, 660 - h + 96); g.lineTo(x + w / 2, 660 - h); g.lineTo(x + w / 2 + 64, 660 - h + 96);
    g.lineTo(x + w / 2 + 24, 660 - h + 68); g.lineTo(x + w / 2 - 8, 660 - h + 90); g.lineTo(x + w / 2 - 34, 660 - h + 64); g.closePath(); g.fill();
  }
  for (const x of [30, 100, 880, 950]) { // cheed kinaron par, darmiyan saaf
    g.fillStyle = "#2b1d12"; g.fillRect(x + 18, 720, 16, 90);
    g.fillStyle = "#123524";
    for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(x - 8 + i * 10, 740 - i * 62); g.lineTo(x + 26, 620 - i * 62); g.lineTo(x + 60 - i * 10, 740 - i * 62); g.closePath(); g.fill(); }
    g.fillStyle = "rgba(240,249,255,0.9)"; g.beginPath(); g.ellipse(x + 26, 626, 30, 12, 0, 0, 7); g.fill();
  }
  for (let i = 0; i < 70; i++) { // girti barf
    g.fillStyle = "rgba(255,255,255,0.8)"; g.beginPath(); g.arc((i * 211) % 1024, (i * 131) % 900, 3 + (i % 3), 0, 7); g.fill();
  }
});
const floorTex = tex(1024, 512, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, "#e0f2fe"); gr.addColorStop(0.5, "#bfdbfe"); gr.addColorStop(1, "#93c5fd");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 26; i++) { // barf ke dheer
    g.fillStyle = "rgba(255,255,255,0.85)"; g.beginPath();
    g.ellipse((i * 173) % 1024, (i * 97) % 480, 66 + (i % 4) * 22, 15, 0, 0, 7); g.fill();
  }
  g.strokeStyle = "rgba(59,130,246,0.35)"; g.lineWidth = 6; g.lineCap = "round";
  for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(110 + i * 150, 70 + (i % 3) * 150, 56, 0.25, Math.PI - 0.25); g.stroke(); }
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(2, 1);
const chipTex = (lines: string[], accent = "#fde047") => tex(640, 320, (g) => {
  g.clearRect(0, 0, 640, 320);
  g.beginPath(); g.roundRect(14, 14, 612, 292, 46);
  g.fillStyle = "rgba(11,36,64,0.97)"; g.fill();
  g.lineWidth = 12; g.strokeStyle = "#7dd3fc"; g.stroke();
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
const board = (B: Builder) => B.box(1.7, 2.2, 0.12, M("#e0f2fe", 0.6), 0, 1.62, 0, 0.08);
function arrow(B: Builder, x: number, y: number, z: number, rotZ: number, color: string, s = 1) {
  B.box(0.72 * s, 0.2 * s, 0.08, EM(color, 1.05), x, y, z, 0.04, [0, 0, rotZ]);
  const hx = x + Math.cos(rotZ) * 0.48 * s, hy = y + Math.sin(rotZ) * 0.48 * s;
  B.box(0.34 * s, 0.34 * s, 0.08, EM(color, 1.05), hx, hy, z, 0.03, [0, 0, rotZ + Math.PI / 4]);
}
function snowMound(B: Builder, x: number, y: number, z: number, s = 1) {
  B.ball(0.42 * s, M("#f8fafc", 0.95), x, y, z, [1.5, 0.62, 0.8]);
  B.ball(0.3 * s, M("#e0f2fe", 0.95), x + 0.34 * s, y + 0.1 * s, z + 0.05, [1.3, 0.6, 0.7]);
  B.ball(0.26 * s, M("#ffffff", 0.95), x - 0.36 * s, y + 0.06 * s, z + 0.04, [1.25, 0.55, 0.7]);
}
function carSide(B: Builder, x: number, y: number, z: number, s = 1, body = "#2563eb") {
  B.box(1.75 * s, 0.52 * s, 0.55 * s, M(body, 0.55), x, y, z, 0.16 * s); // jism
  B.box(0.95 * s, 0.46 * s, 0.5 * s, M(body, 0.55), x - 0.08 * s, y + 0.46 * s, z, 0.14 * s); // cabin
  B.box(0.4 * s, 0.34 * s, 0.06, EM("#bae6fd", 0.75), x - 0.32 * s, y + 0.47 * s, z + 0.27 * s, 0.05); // khirki
  B.box(0.36 * s, 0.34 * s, 0.06, EM("#bae6fd", 0.75), x + 0.18 * s, y + 0.47 * s, z + 0.27 * s, 0.05);
  B.ball(0.5 * s, M("#ffffff", 0.95), x - 0.08 * s, y + 0.74 * s, z, [1.15, 0.34, 0.62]); // chhat barf
  for (const dx of [-0.56, 0.56]) {
    B.cyl(0.21 * s, 0.16 * s, M("#111827", 0.8), x + dx * s, y - 0.3 * s, z + 0.24 * s, [Math.PI / 2, 0, 0], 20);
    B.cyl(0.1 * s, 0.18 * s, M("#cbd5e1", 0.5), x + dx * s, y - 0.3 * s, z + 0.25 * s, [Math.PI / 2, 0, 0], 16);
  }
  B.ball(0.11 * s, EM("#fde68a", 1.2), x + 0.84 * s, y + 0.02 * s, z + 0.2 * s, [1, 0.8, 0.6]); // headlight
  snowMound(B, x - 0.55 * s, y - 0.48 * s, z + 0.28 * s, 0.8 * s);
  snowMound(B, x + 0.55 * s, y - 0.48 * s, z + 0.28 * s, 0.8 * s);
}
function clockFace(B: Builder, x: number, y: number, z: number, r: number, frac: number, color: string) {
  B.cyl(r, 0.1, M("#f8fafc", 0.5), x, y, z, [Math.PI / 2, 0, 0], 32);
  B.cyl(r * 0.86, 0.11, EM(color, 0.55), x, y, z + 0.01, [Math.PI / 2, 0, 0], 32);
  B.cyl(r * 0.62, 0.12, M("#f8fafc", 0.5), x, y, z + 0.02, [Math.PI / 2, 0, 0], 32);
  const a = Math.PI / 2 - frac * Math.PI * 2;
  B.box(0.07, r * 0.78, 0.06, M("#111827", 0.5), x + Math.cos(a) * r * 0.36, y + Math.sin(a) * r * 0.36, z + 0.1, 0.02, [0, 0, a - Math.PI / 2]);
  B.ball(0.09, M("#dc2626", 0.5), x, y, z + 0.12);
}
function numSign(txt: string, w: number, bg = "#0b2440", fg = "#ffffff") {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w),
    new THREE.MeshBasicMaterial({ map: tex(320, 320, (g) => {
      g.fillStyle = bg; g.beginPath(); g.roundRect(10, 10, 300, 300, 52); g.fill();
      g.lineWidth = 14; g.strokeStyle = "#7dd3fc"; g.stroke();
      g.fillStyle = fg; g.textAlign = "center"; g.font = `900 ${txt.length > 2 ? 118 : txt.length > 1 ? 170 : 220}px Arial`;
      g.fillText(txt, 160, 238);
    }), transparent: true, depthWrite: false }));
  m.userData.noInk = true; m.renderOrder = 6;
  return m;
}
function gasClouds(B: Builder, color = "#94a3b8") {
  for (const [x, y, s] of [[-0.45, 2.15, 0.34], [0.05, 2.38, 0.42], [0.5, 2.12, 0.32], [-0.15, 1.88, 0.3], [0.42, 1.82, 0.26]] as [number, number, number][])
    B.ball(s, EM(color, 0.65), x, y, 0.34, [1.35, 0.8, 0.55]);
}

/* ---------- props FAR RIGHT bare saaf ---------- */
function buildStuckCar() { // gaari barf mein phansi, raat
  const g = new THREE.Group(); const B = new Builder(); board(B);
  carSide(B, 0, 1.55, 0.16, 0.92);
  B.ball(0.3, EM("#fef9c3", 1.0), 0.62, 2.55, 0.3); // chaand nishan
  B.ball(0.24, M("#e0f2fe", 0.9), 0.72, 2.62, 0.34);
  g.add(B.done()); return g;
}
function buildGasFill() { // khamosh gas gaari mein bharti
  const g = new THREE.Group(); const B = new Builder(); board(B);
  carSide(B, 0, 1.28, 0.14, 0.85, "#475569");
  gasClouds(B);
  arrow(B, 0, 1.72, 0.44, -Math.PI / 2, "#dc2626", 0.9); // gas neeche gaari mein
  g.add(B.done()); return g;
}
function buildCO() { // CO molecule, na rang na boo
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.ball(0.44, EM("#334155", 0.8), -0.34, 2.05, 0.3); // C
  B.ball(0.38, EM("#dc2626", 0.9), 0.42, 2.05, 0.3); // O
  B.cyl(0.09, 0.5, M("#f8fafc", 0.5), 0.04, 2.05, 0.3, [0, 0, Math.PI / 2], 12);
  B.box(0.5, 0.1, 0.06, EM("#dc2626", 1.1), -0.45, 1.28, 0.42, 0.03, [0, 0, -0.6]); // naak/boo kata
  B.box(0.5, 0.1, 0.06, EM("#dc2626", 1.1), 0.45, 1.28, 0.42, 0.03, [0, 0, 0.6]); // rang kata
  B.ball(0.16, M("#FFD9B3", 0.7), -0.45, 1.28, 0.3, [0.8, 1.25, 0.6]); // naak
  B.ball(0.15, M("#ffffff", 0.6), 0.45, 1.28, 0.3, [1.35, 0.75, 0.6]); // aankh
  B.ball(0.07, M("#111827", 0.5), 0.45, 1.28, 0.42);
  g.add(B.done());
  const n = numSign("CO", 0.72, "#0b2440", "#fca5a5"); n.position.set(0, 2.78, 0.3); g.add(n);
  return g;
}
function buildStayCar() { // darwaza, bahar qadam mana
  const g = new THREE.Group(); const B = new Builder(); board(B);
  carSide(B, -0.05, 1.62, 0.14, 0.88);
  B.box(0.62, 0.95, 0.09, M("#1d4ed8", 0.6), 0.52, 1.55, 0.44, 0.06, [0, -0.5, 0]); // khula darwaza
  B.box(0.85, 0.14, 0.07, EM("#dc2626", 1.1), 0.42, 0.92, 0.48, 0.03, [0, 0, -0.55]); // qadam kata
  arrow(B, -0.42, 2.55, 0.4, -Math.PI / 2, "#16a34a", 0.85); // gaari mein raho
  g.add(B.done()); return g;
}
function buildLost() { // toofan mein raasta bhool, nishan gayab
  const g = new THREE.Group(); const B = new Builder(); board(B);
  for (let i = 0; i < 16; i++)
    B.ball(0.11, EM("#ffffff", 1.0), -0.7 + (i % 4) * 0.46, 2.62 - Math.floor(i / 4) * 0.42, 0.42, [1.5, 0.55, 0.5]); // behkti barf
  B.ball(0.3, M("#FFD9B3", 0.7), 0, 1.72, 0.3); // chhota sar ghumta
  B.box(0.52, 0.68, 0.14, M("#dc2626", 0.75), 0, 1.16, 0.26, 0.16);
  arrow(B, -0.55, 2.15, 0.44, 0.7, "#f59e0b", 0.8);
  arrow(B, 0.55, 1.35, 0.44, Math.PI - 0.7, "#f59e0b", 0.8);
  snowMound(B, 0, 0.72, 0.3, 1.05);
  g.add(B.done()); return g;
}
function buildFindCar() { // gaari bari, insaan nuqta, rescue nazar
  const g = new THREE.Group(); const B = new Builder(); board(B);
  carSide(B, -0.12, 1.5, 0.14, 0.95);
  B.cyl(0.52, 0.07, EM("#facc15", 0.9), -0.12, 2.52, 0.32, [Math.PI / 2, 0, 0], 28); // nazar daira
  B.cyl(0.4, 0.08, EM("#fef9c3", 0.8), -0.12, 2.52, 0.33, [Math.PI / 2, 0, 0], 28);
  B.ball(0.13, M("#FFD9B3", 0.7), 0.72, 0.92, 0.34); // insaan nuqta
  B.box(0.2, 0.34, 0.08, M("#dc2626", 0.75), 0.72, 0.64, 0.32, 0.05);
  g.add(B.done()); return g;
}
function buildExhaustClear() { // KEY STEP: exhaust pipe barf se SAAF, munh khula, gas bahar
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.box(1.15, 0.85, 0.5, M("#2563eb", 0.55), -0.28, 2.32, 0.1, 0.14); // gaari pichla hissa oopar-left
  B.ball(0.13, EM("#dc2626", 1.1), -0.72, 2.42, 0.38, [1, 0.8, 0.6]); // tail light
  B.cyl(0.28, 1.35, M("#64748b", 0.45), 0.02, 1.78, 0.3, [0, 0, Math.PI / 2 - 0.18], 20); // bara exhaust pipe
  B.cyl(0.31, 0.18, M("#334155", 0.45), 0.66, 1.66, 0.34, [0, 0, Math.PI / 2 - 0.18], 20); // pipe munh kinara
  B.cyl(0.22, 0.2, M("#0f172a", 0.6), 0.68, 1.65, 0.36, [0, 0, Math.PI / 2 - 0.18], 20); // khula kaala munh SAAF
  snowMound(B, 0.42, 0.98, 0.36, 0.95); // saaf ki hui barf neeche alag dheer
  B.box(0.14, 0.72, 0.08, M("#92400e", 0.7), -0.52, 1.18, 0.42, 0.04, [0, 0, 0.5]); // belcha dasta
  B.box(0.42, 0.34, 0.07, EM("#f59e0b", 0.85), -0.72, 0.86, 0.44, 0.06, [0, 0, 0.5]); // belcha
  arrow(B, 0.18, 2.28, 0.46, 0.12, "#16a34a", 1.0); // gas BAHAR jaati teer
  g.add(B.done()); return g;
}
function buildExhaustCheck() { // HAR BAAR check: behkti barf dobara band kar sakti hai
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.box(1.05, 0.78, 0.5, M("#2563eb", 0.55), -0.32, 2.36, 0.1, 0.14);
  B.ball(0.12, EM("#dc2626", 1.1), -0.74, 2.46, 0.38, [1, 0.8, 0.6]);
  B.cyl(0.27, 1.3, M("#64748b", 0.45), 0.0, 1.82, 0.3, [0, 0, Math.PI / 2 - 0.18], 20);
  B.cyl(0.3, 0.18, M("#334155", 0.45), 0.62, 1.7, 0.34, [0, 0, Math.PI / 2 - 0.18], 20);
  snowMound(B, 0.66, 1.58, 0.42, 0.72); // barf munh par dobara jamti
  for (let i = 0; i < 8; i++)
    B.ball(0.09, EM("#ffffff", 1.0), -0.62 + i * 0.18, 2.78 - (i % 3) * 0.16, 0.46, [1.6, 0.5, 0.5]); // behkti barf
  arrow(B, 0.34, 1.18, 0.46, Math.PI / 2 + 0.35, "#f59e0b", 0.85); // dobara check teer pipe taraf
  clockFace(B, -0.58, 1.16, 0.34, 0.34, 0.75, "#f59e0b"); // har ghanta ghadi
  g.add(B.done()); return g;
}
function buildBlockedGas() { // band pipe, gas wapas gaari mein
  const g = new THREE.Group(); const B = new Builder(); board(B);
  carSide(B, 0, 1.34, 0.12, 0.82, "#475569");
  snowMound(B, 0.72, 1.02, 0.42, 0.8); // pipe munh barf band
  gasClouds(B, "#f59e0b");
  arrow(B, 0.55, 1.95, 0.46, Math.PI - 0.5, "#dc2626", 0.95); // gas wapas andar mudti
  arrow(B, -0.45, 2.2, 0.46, -Math.PI / 2, "#dc2626", 0.8);
  g.add(B.done()); return g;
}
function buildClock10() { // 10 minute har ghanta
  const g = new THREE.Group(); const B = new Builder(); board(B);
  clockFace(B, -0.12, 2.0, 0.2, 0.7, 10 / 60, "#22c55e");
  carSide(B, 0.18, 0.98, 0.16, 0.62);
  g.add(B.done());
  const n = numSign("10", 0.6, "#14532d", "#bbf7d0"); n.position.set(0.58, 2.62, 0.32); g.add(n);
  return g;
}
function buildWindow() { // khirki thodi khuli, taaza hawa
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.box(1.3, 1.55, 0.18, M("#2563eb", 0.55), 0, 1.78, 0.12, 0.12); // darwaza frame
  B.box(1.02, 0.92, 0.08, EM("#bae6fd", 0.8), 0, 2.08, 0.26, 0.06); // sheesha
  B.box(1.02, 0.2, 0.1, M("#0b2440", 0.6), 0, 2.6, 0.3, 0.04); // thodi khuli darar oopar
  arrow(B, -0.42, 2.6, 0.44, 0, "#22c55e", 0.9); // taaza hawa andar
  B.box(0.7, 0.12, 0.08, M("#111827", 0.6), 0, 1.28, 0.3, 0.04); // handle patti
  snowMound(B, 0, 0.82, 0.3, 0.95);
  g.add(B.done()); return g;
}
function buildAlarm() { // sona mana, alarm lagao
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.ball(0.52, EM("#ffffff", 0.9), 0, 2.05, 0.34, [1.35, 0.82, 0.5]); // badi khuli aankh
  B.ball(0.24, EM("#2563eb", 1.0), 0, 2.05, 0.52, [1, 1, 0.5]); // iris
  B.ball(0.11, M("#111827", 0.4), 0, 2.05, 0.62, [1, 1, 0.5]); // pupil
  for (const dx of [-0.62, 0.62]) arrow(B, dx, 2.5, 0.42, dx < 0 ? 2.5 : 0.65, "#facc15", 0.65); // jaagne ki chamak
  B.box(0.85, 0.13, 0.07, EM("#dc2626", 1.1), 0, 1.28, 0.42, 0.03, [0, 0, -0.35]); // sona kata
  g.add(B.done());
  const n = numSign("Zz", 0.52, "#7f1d1d", "#fecaca"); n.position.set(0.55, 1.18, 0.34); g.add(n);
  return g;
}
function buildRedCloth() { // laal kapda antenna par
  const g = new THREE.Group(); const B = new Builder(); board(B);
  carSide(B, -0.08, 1.3, 0.14, 0.85);
  B.cyl(0.035, 1.15, M("#111827", 0.5), 0.52, 2.35, 0.3, [0, 0, -0.12], 8); // antenna
  B.box(0.72, 0.44, 0.07, EM("#dc2626", 0.95), 0.72, 2.72, 0.36, 0.05, [0, 0, -0.14]); // laal kapda lehrata
  B.box(0.5, 0.3, 0.07, EM("#ef4444", 0.9), 0.62, 2.42, 0.38, 0.05, [0, 0, 0.22]);
  g.add(B.done()); return g;
}
function buildDomeLight() { // raat dome light chamakti gaari
  const g = new THREE.Group(); const B = new Builder(); board(B);
  carSide(B, 0, 1.45, 0.14, 0.9, "#1e40af");
  B.ball(0.34, EM("#fef08a", 1.5), -0.08, 2.05, 0.42, [1.3, 0.85, 0.6]); // dome roshni
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    B.box(0.3, 0.07, 0.05, EM("#fde68a", 1.2), -0.08 + Math.cos(a) * 0.58, 2.05 + Math.sin(a) * 0.5, 0.44, 0.02, [0, 0, a]);
  }
  g.add(B.done()); return g;
}
function buildHood() { // bonnet utha signal
  const g = new THREE.Group(); const B = new Builder(); board(B);
  carSide(B, -0.14, 1.32, 0.14, 0.88);
  B.box(0.95, 0.14, 0.52, M("#2563eb", 0.55), 0.42, 2.18, 0.2, 0.05, [0, 0, 0.72]); // utha bonnet
  B.box(0.6, 0.4, 0.44, M("#334155", 0.7), 0.48, 1.62, 0.18, 0.08); // engine khana
  arrow(B, 0.55, 2.72, 0.42, Math.PI / 2, "#facc15", 0.8); // signal oopar
  g.add(B.done()); return g;
}
function buildBatteryLayers() { // battery bachao, garam parat
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.box(0.62, 1.1, 0.15, M("#111827", 0.55), -0.42, 2.05, 0.22, 0.12); // phone
  B.box(0.46, 0.9, 0.06, EM("#14532d", 0.8), -0.42, 2.05, 0.33, 0.06);
  B.box(0.34, 0.2, 0.07, EM("#22c55e", 1.1), -0.42, 2.32, 0.38, 0.03); // battery bhari
  B.box(0.95, 0.85, 0.3, M("#0f766e", 0.85), 0.42, 1.55, 0.2, 0.2); // kambal lapeta
  B.box(0.95, 0.2, 0.32, M("#f59e0b", 0.85), 0.42, 1.82, 0.22, 0.06);
  B.box(0.95, 0.2, 0.32, M("#dc2626", 0.85), 0.42, 1.34, 0.22, 0.06);
  snowMound(B, 0, 0.8, 0.3, 0.9);
  g.add(B.done()); return g;
}
function buildMoveLimbs() { // baazu tangen hilao, khoon chale
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.ball(0.32, M("#FFD9B3", 0.7), 0, 2.42, 0.28);
  B.box(0.62, 0.78, 0.16, M("#dc2626", 0.75), 0, 1.82, 0.22, 0.18); // coat jism
  for (const [x, r] of [[-0.5, 0.85], [0.5, -0.85]] as [number, number][]) {
    B.box(0.14, 0.85, 0.09, M("#111827", 0.6), x, 2.05, 0.32, 0.05, [0, 0, r]); // baazu lakir
    B.ball(0.15, M("#FFC4A3", 0.7), x - Math.sin(r) * 0.45, 2.42, 0.36);
    B.box(0.14, 0.8, 0.09, M("#111827", 0.6), x * 0.62, 1.05, 0.3, 0.05, [0, 0, -r * 0.55]); // tang lakir
  }
  arrow(B, -0.62, 1.55, 0.44, Math.PI / 2, "#ef4444", 0.75); // khoon bahao
  arrow(B, 0.62, 1.55, 0.44, Math.PI / 2, "#ef4444", 0.75);
  g.add(B.done()); return g;
}
function buildElectricHybrid() { // electric no pipe, hybrid pipe hai
  const g = new THREE.Group(); const B = new Builder(); board(B);
  carSide(B, -0.42, 2.28, 0.14, 0.58, "#16a34a"); // electric oopar
  B.box(0.34, 0.5, 0.08, EM("#facc15", 1.1), 0.58, 2.45, 0.4, 0.04, [0, 0, 0.25]); // bijli nishan
  B.box(0.7, 0.11, 0.06, EM("#16a34a", 1.1), 0.5, 2.02, 0.44, 0.03, [0, 0, -0.5]); // no pipe kata? tick taraf
  carSide(B, -0.42, 1.18, 0.14, 0.58, "#b45309"); // hybrid neeche
  B.cyl(0.09, 0.55, M("#64748b", 0.45), 0.42, 1.02, 0.36, [0, 0, Math.PI / 2], 14); // hybrid pipe saaf nazar
  B.cyl(0.11, 0.12, M("#0f172a", 0.6), 0.68, 1.02, 0.38, [0, 0, Math.PI / 2], 14);
  arrow(B, 0.42, 1.42, 0.44, -Math.PI / 2, "#f59e0b", 0.7); // pipe check karo
  g.add(B.done());
  const n1 = numSign("EV", 0.5, "#14532d", "#bbf7d0"); n1.position.set(-0.62, 2.82, 0.32); g.add(n1);
  const n2 = numSign("HYB", 0.56, "#713f12", "#fde68a"); n2.position.set(-0.62, 0.72, 0.32); g.add(n2);
  return g;
}
function buildRecap() { // teen icons: gaari / pipe saaf / 10 minute jaag
  const g = new THREE.Group(); const B = new Builder(); board(B);
  carSide(B, -0.4, 2.42, 0.14, 0.55);
  B.cyl(0.13, 0.85, M("#64748b", 0.45), 0.28, 1.82, 0.32, [0, 0, Math.PI / 2 - 0.15], 16); // pipe
  B.cyl(0.15, 0.14, M("#0f172a", 0.6), 0.68, 1.76, 0.36, [0, 0, Math.PI / 2 - 0.15], 16); // khula munh
  snowMound(B, 0.55, 1.38, 0.36, 0.62); // saaf barf alag
  clockFace(B, -0.45, 1.18, 0.28, 0.42, 10 / 60, "#22c55e");
  arrow(B, 0.42, 2.35, 0.44, 0, "#16a34a", 0.85);
  g.add(B.done());
  const n = numSign("10", 0.5, "#14532d", "#bbf7d0"); n.position.set(0.45, 1.02, 0.34); g.add(n);
  return g;
}

const F_ = (p: Partial<Face>): Face => ({ eyes: "O", mouth: "line", brows: { ang: 0.05, height: 0.01 }, ...p });
const panic = F_({ mouth: "o", mouthOpen: 0.9, brows: { ang: -0.32, height: 0.09 } });
const smile = F_({ mouth: "smile", mouthOpen: 0.7, brows: { ang: 0.1, height: 0.03 } });
const stern = F_({ mouth: "teeth", brows: { ang: 0.34, height: -0.02 } });
const calm = F_({ mouth: "smile", mouthOpen: 0.35, brows: { ang: 0.06, height: 0.02 } });
const sleepy = F_({ mouth: "o", mouthOpen: 0.45, brows: { ang: -0.08, height: -0.03 } });
const standFeet = { footR: { p: [-0.35, -1.18, 0.08] as V3, heading: 0 }, footL: { p: [0.35, -1.18, 0.08] as V3, heading: 0 } };
// hero poses har beat: subject wahi jis ki VO baat kare
const HPOSES: Partial<Pose3>[] = [
  { handR: [0.55, 1.6, 0.7], handL: [-0.55, 1.6, 0.7], head: { turn: 0.4, tilt: 0.18 }, face: sleepy },   // 0 neend aa rahi
  { handR: [0.55, 1.8, 0.72], handL: [-0.55, 1.8, 0.72], head: { turn: 0.45, tilt: 0.08 }, face: panic }, // 1 gas khaansi
  { handR: [0.85, 1.85, 0.66], handL: [-0.85, 1.85, 0.66], head: { turn: 0.4, tilt: 0.04 }, face: stern }, // 2 CO mana sar
  { handR: [1.1, 1.8, 0.66], handL: [-0.6, 1.35, 0.62], head: { turn: 0.55, tilt: 0.02 }, face: stern },   // 3 gaari mein raho rok
  { handR: [0.95, 2.0, 0.6], handL: [-0.95, 1.75, 0.6], head: { turn: 0.6, tilt: 0.1 }, face: panic },     // 4 raasta bhool idhar udhar
  { handR: [1.05, 2.1, 0.6], handL: [-0.7, 1.4, 0.62], head: { turn: 0.5, tilt: -0.04 }, face: smile },    // 5 rescue ko haath
  { handR: [1.2, 1.45, 0.7], handL: [0.55, 1.25, 0.7], head: { turn: 0.6, tilt: 0.16 }, face: stern },     // 6 EXHAUST SAAF haath pipe taraf
  { handR: [1.2, 1.55, 0.7], handL: [-0.55, 1.5, 0.66], head: { turn: 0.6, tilt: 0.12 }, face: stern },    // 7 har baar dobara check
  { handR: [0.9, 1.9, 0.66], handL: [-0.85, 1.5, 0.62], head: { turn: 0.5, tilt: 0.06 }, face: panic },     // 8 band pipe gas wapas
  { handR: [1.1, 1.95, 0.66], handL: [-0.6, 1.35, 0.62], head: { turn: 0.5, tilt: 0.03 }, face: calm },      // 9 ghadi 10 minute
  { handR: [1.05, 2.05, 0.66], handL: [-0.55, 1.4, 0.62], head: { turn: 0.55, tilt: 0.02 }, face: calm },    // 10 khirki kholta
  { handR: [0.62, 1.62, 0.74], handL: [-0.62, 1.62, 0.74], head: { turn: 0.4, tilt: 0.02 }, face: stern },  // 11 alarm set, aankh khuli
  { handR: [1.15, 2.15, 0.66], handL: [-0.55, 1.4, 0.62], head: { turn: 0.55, tilt: -0.03 }, face: smile },  // 12 laal kapda bandhta
  { handR: [1.05, 2.0, 0.66], handL: [-0.6, 1.35, 0.62], head: { turn: 0.5, tilt: 0.02 }, face: smile },     // 13 dome light jalata
  { handR: [1.1, 1.95, 0.66], handL: [0.45, 1.45, 0.66], head: { turn: 0.55, tilt: 0.02 }, face: smile },    // 14 bonnet uthata
  { handR: [0.5, 1.55, 0.74], handL: [-0.5, 1.55, 0.74], head: { turn: 0.4, tilt: 0.08 }, face: calm },      // 15 kambal odhta
  { handR: [1.0, 2.05, 0.6], handL: [-1.0, 2.05, 0.6], head: { turn: 0.3, tilt: 0.03 }, face: smile },       // 16 baazu tangen hilata
  { handR: [1.1, 1.9, 0.66], handL: [-0.6, 1.35, 0.62], head: { turn: 0.5, tilt: 0.03 }, face: calm },       // 17 EV vs hybrid ishara
  { handR: [1.1, 1.95, 0.66], handL: [-0.65, 1.35, 0.62], head: { turn: 0.5, tilt: 0.02 }, face: smile },    // 18 recap ishara
];
const BLINKS = [98, 177, 290, 389, 471, 552, 630, 733, 818, 923, 998, 1086, 1162, 1244, 1339, 1418, 1513, 1622, 1707, 1795, 1897, 1973, 2071, 2183, 2273, 2365, 2441, 2540, 2622, 2697]; // natural blink every 2.5-3.8s (Ali 26 Dec)
function heroPose(sc: number, F: number): Pose3 {
  const t = F / FPS, q = sceneQ(F);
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
  if (sc === 0) { pose.hips[1] -= ease(Math.min(1, q * 1.5)) * 0.04; pose.lean = [0.1 + Math.sin(t * 1.6) * 0.04, 0]; } // neend jhukta
  if (sc === 1) { pose.hips[1] += Math.sin(t * 7.0) * 0.022; pose.handR[1] += Math.sin(F * 3.6) * 0.09;
    pose.handL[1] += Math.cos(F * 3.6) * 0.09; } // khaansi jhatka
  if (sc === 2 || sc === 3) { pose.handR[0] += Math.sin(F * 2.8) * 0.13; pose.handL[0] -= Math.sin(F * 2.8) * 0.13;
    if (pose.head) pose.head.turn = (pose.head.turn ?? 0) + Math.sin(F * 1.6) * 0.14; } // sar mana
  if (sc === 4) { pose.hips[0] += Math.sin(t * 3.2) * 0.05; if (pose.head) pose.head.turn = (pose.head.turn ?? 0) + Math.sin(F * 1.9) * 0.22; }
  if (sc === 5) { pose.handR[0] += Math.sin(F * 3.4) * 0.2; } // haath hilata
  if (sc === 6 || sc === 7) { pose.handR[0] += Math.sin(F * 3.1) * 0.16; pose.handR[1] += Math.cos(F * 3.1) * 0.1;
    pose.lean = [0.14, 0]; } // barf saaf khurachta haath
  if (sc === 8) { pose.hips[0] += Math.sin(F * 5.2) * 0.018; } // thand/gas kaanpta
  if (sc === 9 || sc === 17) { pose.handR[1] += Math.sin(t * 4.4) * 0.09; }
  if (sc === 10) { pose.handR[1] -= ease(Math.min(1, q * 1.6)) * 0.14; } // khirki neeche
  if (sc === 11) { pose.handR[0] += Math.sin(t * 5.0) * 0.05; pose.handL[0] -= Math.sin(t * 5.0) * 0.05; }
  if (sc === 12) { pose.handR[0] += Math.sin(F * 3.0) * 0.14; pose.handR[1] += Math.cos(F * 3.0) * 0.08; } // kapda bandhta
  if (sc === 14) { pose.hips[1] += ease(Math.min(1, q * 1.5)) * 0.05; pose.handR[1] += ease(Math.min(1, q * 1.5)) * 0.16; }
  if (sc === 15) { pose.lean = [0.08 + Math.sin(t * 2.0) * 0.03, 0]; }
  if (sc === 16) { pose.handR[1] += Math.sin(F * 3.8) * 0.22; pose.handL[1] += Math.cos(F * 3.8) * 0.22;
    pose.hips[1] += Math.abs(Math.sin(F * 3.8)) * 0.045; } // baazu tangen tez hilata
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
  // horizontal rang-bandiyan topic rang par (barf raat: laal strip, gehri neeli bandiyan), purple nahi
  flat(28, 0.42, "#dc2626", 0, 7.95, -3.55);
  flat(28, 1.5, "#1d4e79", 0, 4.9, -3.56, 0, 0.5);
  flat(28, 0.9, "#0b2440", 0, 2.15, -3.56, 0, 0.55);
  // converging zameen lakeerein subject/vanishing point ki taraf
  for (const sx of [-2.6, -1.3, 0, 1.3, 2.6]) {
    const len = 7.5, ang = Math.atan2(-sx, 7.5);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.02, len),
      new THREE.MeshBasicMaterial({ color: "#2563eb", transparent: true, opacity: 0.45, depthWrite: false }));
    m.position.set(sx * 0.62, 0.015, 0.4); m.rotation.y = ang; m.userData.noInk = true; g.add(m);
  }
  // kata foreground: barf kinara neeche-left se kata + belcha, saaya right
  const fg = new THREE.Group(); fg.name = "bgFg";
  fg.add(shadow(-2.0, 2.55, 1.35, "#1e3a5f", 0.34));
  const mound = (x: number, y: number, z: number, sx: number, sy: number, c: string) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 14), M(c, 0.9));
    m.scale.set(sx, sy, 0.55); m.position.set(x, y, z); fg.add(m); return m;
  };
  mound(-3.05, -0.02, 2.42, 1.3, 0.42, "#f8fafc");                    // barf kinara kata, zameen se juda
  mound(-2.0, -0.04, 2.54, 1.05, 0.34, "#ffffff");
  mound(-1.3, -0.08, 2.66, 0.7, 0.22, "#e0f2fe");
  // belcha barf mein gada: handle tirchha, blade barf ke andar
  fg.add(cyl(0.045, 0.045, 1.15, "#b45309", -2.18, 0.8, 2.5, 0.42));
  fg.add(box(0.42, 0.55, 0.09, "#dc2626", -2.42, 0.34, 2.52, 0.42));
  // dusra kata prop right kinare: gaari ka kata hissa, pahiya zameen par (neeche kinara y=0)
  fg.add(shadow(2.3, 2.55, 0.95, "#1e3a5f", 0.36));
  fg.add(box(1.85, 0.6, 0.7, "#1d4ed8", 2.18, 0.66, 2.32));             // gaari body kata
  fg.add(box(1.05, 0.52, 0.66, "#172554", 2.3, 1.18, 2.32));          // cabin kata
  fg.add(box(0.85, 0.36, 0.7, "#bae6fd", 2.26, 1.18, 2.34));           // khirki
  fg.add(box(1.7, 0.14, 0.74, "#f8fafc", 2.18, 1.0, 2.34));             // body par barf
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.2, 24), M("#111827", 0.9));
  wheel.rotation.x = Math.PI / 2; wheel.position.set(1.68, 0.34, 2.48); fg.add(wheel); // pahiya: 0.34-0.34=0 zameen
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.22, 18), M("#cbd5e1", 0.5));
  hub.rotation.x = Math.PI / 2; hub.position.set(1.68, 0.34, 2.49); fg.add(hub);
  mound(1.36, -0.1, 2.68, 0.55, 0.18, "#ffffff");                     // pahiye ke saamne barf, pahiya uthaya nahi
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
  const ice = new THREE.PointLight("#7dd3fc", 10, 18, 1.7); ice.position.set(2.6, 4.8, 2.6); root.add(ice);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 15), MT(floorTex, 0.95));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -0.02, 1.6); floor.receiveShadow = true; floor.userData.noInk = true; root.add(floor);
  root.add(bgStyleLayer()); // bg v4: props se pehle
  const props: Record<string, THREE.Group> = {
    stuck: buildStuckCar(), gasfill: buildGasFill(), co: buildCO(), stay: buildStayCar(),
    lost: buildLost(), findcar: buildFindCar(), exhaust: buildExhaustClear(), check: buildExhaustCheck(),
    blocked: buildBlockedGas(), clock10: buildClock10(), window: buildWindow(), alarm: buildAlarm(),
    cloth: buildRedCloth(), dome: buildDomeLight(), hood: buildHood(), battery: buildBatteryLayers(),
    move: buildMoveLimbs(), evhybrid: buildElectricHybrid(), recap: buildRecap(),
  };
  Object.values(props).forEach((p) => root.add(p));
  const chipAt = (lines2: string[], w: number, accent?: string) => {
    const c = chip(lines2, w, accent); c.position.set(0.1, 5.42, 0.25); root.add(c); return c;
  };
  const chips: Record<string, THREE.Mesh> = {
    gas: chipAt(["A GAS YOU", "CANNOT SMELL"], 3.4, "#fca5a5"),
    co: chipAt(["NO COLOR", "NO ODOR"], 3.0, "#fca5a5"),
    stay: chipAt(["STAY WITH", "THE VEHICLE"], 3.3, "#a3e635"),
    lost: chipAt(["DISORIENTED", "IN MINUTES"], 3.4, "#fca5a5"),
    findcar: chipAt(["A CAR IS", "EASIER TO FIND"], 3.6, "#fde047"),
    exhaust: chipAt(["CLEAR THE EXHAUST", "BEFORE THE ENGINE"], 4.0, "#a3e635"),
    check: chipAt(["CHECK IT", "EVERY TIME"], 3.2, "#fde047"),
    blocked: chipAt(["BLOCKED PIPE =", "GAS BACK INSIDE"], 3.8, "#fca5a5"),
    clock10: chipAt(["10 MINUTES", "EACH HOUR"], 3.3, "#a3e635"),
    window: chipAt(["CRACK A WINDOW", "FOR FRESH AIR"], 3.7, "#a3e635"),
    alarm: chipAt(["NEVER SLEEP", "ENGINE ON"], 3.3, "#fca5a5"),
    cloth: chipAt(["TIE A RED CLOTH", "BE VISIBLE"], 3.6, "#fde047"),
    dome: chipAt(["DOME LIGHT ON", "AT NIGHT"], 3.4, "#fde047"),
    hood: chipAt(["RAISE THE HOOD", "AS A SIGNAL"], 3.6, "#fde047"),
    battery: chipAt(["SAVE BATTERY", "WEAR WARM LAYERS"], 3.8, "#7dd3fc"),
    move: chipAt(["MOVE ARMS + LEGS", "BLOOD FLOWING"], 3.8, "#a3e635"),
    evhybrid: chipAt(["ELECTRIC: NO PIPE", "HYBRID: CHECK IT"], 3.9, "#fde047"),
    recap: chipAt(["STAY · CLEAR PIPE", "10 MINUTES, AWAKE"], 3.9, "#a3e635"),
  };
  const snowBand = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.1),
    new THREE.MeshBasicMaterial({ color: "#e0f2fe", transparent: true, opacity: 0.4, depthWrite: false }));
  snowBand.position.set(0, 0.55, 1.15); snowBand.userData.noInk = true; snowBand.renderOrder = 3; root.add(snowBand);
  const xIcon = icon("x", 1.2); root.add(xIcon);
  const tickIcon = icon("tick", 1.2); root.add(tickIcon);
  const chars = new THREE.Group(); chars.scale.setScalar(D); root.add(chars);
  const PROP_SCENE = ["stuck", "gasfill", "co", "stay", "lost", "findcar", "exhaust", "check",
    "blocked", "clock10", "window", "alarm", "cloth", "dome", "hood", "battery", "move", "evhybrid", "recap"];
  const apply = (sc: number, F: number) => {
    const t = F / FPS;
    for (const [name, g] of Object.entries(props)) {
      const on = PROP_SCENE[sc] === name;
      g.visible = on;
      if (on) { g.scale.setScalar(0.95); g.position.set(1.74, 0.42, -0.7);
        g.rotation.z = Math.sin(t * 3.4) * 0.025; }
    }
    const show = (c: THREE.Mesh, on: boolean) => { c.visible = on;
      if (on) c.scale.setScalar(0.94 + Math.sin(t * 3.6) * 0.035); };
    show(chips.gas, sc === 1); show(chips.co, sc === 2); show(chips.stay, sc === 3);
    show(chips.lost, sc === 4); show(chips.findcar, sc === 5); show(chips.exhaust, sc === 6);
    show(chips.check, sc === 7); show(chips.blocked, sc === 8); show(chips.clock10, sc === 9);
    show(chips.window, sc === 10); show(chips.alarm, sc === 11); show(chips.cloth, sc === 12);
    show(chips.dome, sc === 13); show(chips.hood, sc === 14); show(chips.battery, sc === 15);
    show(chips.move, sc === 16); show(chips.evhybrid, sc === 17); show(chips.recap, sc === 18);
    const xOn = [1, 2, 4, 8, 11].includes(sc), tickOn = [3, 5, 6, 7, 9, 10, 12, 13, 14, 18].includes(sc);
    xIcon.visible = xOn; tickIcon.visible = tickOn;
    const popS = 1 + Math.sin(t * 4.2) * 0.06;
    xIcon.position.set(-1.62, 4.35, -0.6); xIcon.scale.setScalar(popS * 0.82);
    tickIcon.position.set(-1.62, 4.35, -0.6); tickIcon.scale.setScalar(popS * 0.82);
  };
  return {
    root, chars, apply,
    load: async () => { /* barf wali raat hi background hai */ },
    update: (sc: number, cam: THREE.PerspectiveCamera) => {
      const e = L.blend("afternoon", "afternoon", 0);
      e.character.color = "#ffffff"; e.character.ambient = "#e0f2fe";
      L.light.fit(cam, 40, 26); scene.userData.camera = cam;
      INK.color.set("#0b2440");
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
const PUNCH: [string, number][] = [["stuck", 0], ["sleep", 0], ["gas", 0], ["smell", 0],
  ["monoxide", 0], ["odor", 0], ["stay", 0], ["disoriented", 0], ["rescuers", 0],
  ["clear", 0], ["exhaust", 0], ["Check", 0], ["blocked", 0], ["ten", 0], ["window", 0],
  ["never", 0], ["awake", 0], ["visible", 0], ["dome", 0], ["hood", 0], ["battery", 0],
  ["Move", 0], ["electric", 0], ["hybrid", 0], ["awake", 1], ["winter", 0]];
const punchAt = (F: number) => { let v = 0; for (const [w, k] of PUNCH) { const d = F - wf(w, k);
  if (d >= 0 && d < 22) v = Math.max(v, Math.sin(Math.min(1, d / 22) * Math.PI) * 2.2); } return v; };
const camAt = (F: number): Cam => {
  const sc = sceneOf(F), q = sceneQ(F), e = ease(q), c = CAMS[sc];
  const pan = (sc % 2 ? -1 : 1) * 0.2;
  let a: V3 = [c.pos[0] + pan, c.pos[1] + 0.14, c.pos[2] + 0.45];
  let b: V3 = [c.pos[0] - pan * 0.6, c.pos[1] - 0.04, c.pos[2] - 0.32];
  if (sc === 0) { a = [0.32, 3.38, 8.25]; b = [-0.12, 3.24, 7.68]; }
  if (sc === 6 || sc === 7) { a = [0.42, 3.3, 8.35]; b = [0.18, 3.18, 7.8]; } // exhaust pipe par tez push
  const sway = Math.sin(F * 0.09) * 0.034;
  const tgt: V3 = [c.target[0] + Math.sin(F * 0.065) * 0.03, c.target[1] + Math.sin(F * 0.055) * 0.02, c.target[2]];
  return {
    pos: [mix(a[0], b[0], e) + sway, mix(a[1], b[1], e) + Math.sin(F * 0.11) * 0.024, mix(a[2], b[2], e)],
    target: tgt,
    fov: c.fov + mix(1.1, -1.1, e) - punchAt(F),
  };
};
// hero LEFT bara saaf barf par
const heroAt = (sc: number, F: number): { pos: V3; scale: number; rotZ?: number } => {
  const t = F / FPS, bob = Math.abs(Math.sin(t * 3.4)) * 0.035;
  void sc;
  return { pos: [-1.38, 1.0 + bob, 0.05], scale: 1.72 };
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
    const S = heroAt(sc, F), pose = heroPose(sc, F);
    const wrap = new THREE.Group();
    wrap.position.set(S.pos[0] / D, S.pos[1] / D, S.pos[2] / D);
    wrap.scale.setScalar(S.scale);
    if (S.rotZ) wrap.rotation.z = S.rotZ;
    const localCam = camD.clone().sub(wrap.position).divideScalar(S.scale);
    const env: Env = { cam: [localCam.x, localCam.y, localCam.z], light: [keyD.x, keyD.y, keyD.z],
      shadow: e.character.shadow, shadowStrength: e.character.shadowStrength, shadowLength: e.character.shadowLength };
    const g = buildCharacter(pose, heroStyle, env);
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
        <div style={{ fontSize: 84, whiteSpace: "nowrap" }}>STUCK IN SNOW?</div>
        <div style={{ fontSize: 76, whiteSpace: "nowrap" }}><span style={{ color: "#7dd3fc" }}>SLEEP WITH ENGINE ON?</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#0b2440" }}>
    <ThreeCanvas width={WIDTH} height={HEIGHT} gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 60, near: 0.05, far: 400 }}>
      <Inner />
    </ThreeCanvas>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 82% 72% at 50% 46%, rgba(0,0,0,0) 58%, rgba(11,36,64,0.4) 100%)", pointerEvents: "none" }} />
    <Hook />
    <Captions />
  </AbsoluteFill>
);

const Root: React.FC = () => (
  <Composition id="ChristmasFilm" component={Film} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);
registerRoot(Root);
