// PaperD Films Survival Week 30 · "Carbon Monoxide Alarm? Get Out Now." slot 5 Jan 2027 14:00 PKT
// CDC: CO rang/boo baghair zehar, sotay hue alamat se pehle maut mumkin, har saal 400+ US amwaat
// (aag se ghair-munsalik). Alarm: band KABHI nahi, source mat dhoondo, sab taaza hawa mein bahar,
// phir bahar se 911, sir ginno (log + janwar), responders clear karein tab wapas. Alamat: sar dard,
// chakkar, kamzori, ulti, confusion; kai log ek sath / flu jaisa bukhar baghair = gas socho.
// Low-battery chirp aur asal alarm pattern alag hai, manual parho; shak ho to asal samajh kar bahar.
// Character FINAL lock: gol face + wahi torso, patli kaali lakir tangen/baazu, chhote haath 0.48,
// bikhre kaale baal + halka sarmayi pajama LEFT bara saaf, prop FAR RIGHT bara, mixup bilkul nahi.
// Background gehra neela bedroom raat ko, chaand khirki (PURPLE NAHI), caption Style 8, hook pehle 5s,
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
// 19 beats: alarm bahar tartib (6,7,8,10) alag alag saaf steps hain
const STARTS = ["An alarm wakes", "Do not That", "Carbon monoxide is", "People who are",
  "The CDC counts", "So treat that", "Do not silence", "Get everyone outside",
  "Then call nine", "Count heads", "Stay out until", "Headache dizziness weakness",
  "Especially when several", "That flu-like pattern", "One difference to",
  "Check your device", "But if you", "Alarm sounds Everyone", "Would you silence"].map(seqF);
export const BOUNDS = [0, ...STARTS.slice(1).map((f) => Math.max(1, f - 5)), FRAMES];
const NSC = 19;
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < NSC; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };
const ease = (q: number) => q * q * (3 - 2 * q);

const heroStyle: Style3 = {
  stripeA: "#cbd5e1", stripeB: "#94a3b8", bandana: "#0f766e", dots: "#ffffff",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  hat: null, // topi nahi, neend se utha
  hair: { color: "#0a0a0a", theta: 0.95, amp: 0.09, spikes: 7, tufts: 3, vol: 0.09 }, // bikhre kaale baal
  clothes: [
    { t: "plain", color: "#cbd5e1" },              // halka sarmayi pajama
    { t: "band", s0: 0.3, s1: 0.37, color: "#ffffff" },
    { t: "band", s0: 0.55, s1: 0.6, color: "#64748b" },
    { t: "band", s0: 0.86, s1: 0.96, color: "#94a3b8" },
  ],
};

function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// gehra neela bedroom raat ko: chaand khirki, bistar sirhana, takiya — purple nahi
const wallTex = tex(1024, 1024, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 1024);
  gr.addColorStop(0, "#12263f"); gr.addColorStop(0.55, "#1b3552"); gr.addColorStop(1, "#24425f");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = "#0b1a2c"; g.fillRect(0, 0, 1024, 110); // chhat patti
  // khirki chaand sitaray daayein oopar
  g.fillStyle = "#0e2a47"; g.beginPath(); g.roundRect(660, 150, 280, 340, 16); g.fill();
  g.strokeStyle = "#e2e8f0"; g.lineWidth = 16; g.strokeRect(660, 150, 280, 340);
  g.beginPath(); g.moveTo(800, 150); g.lineTo(800, 490); g.moveTo(660, 320); g.lineTo(940, 320); g.stroke();
  g.fillStyle = "#fef9c3"; g.beginPath(); g.arc(872, 228, 42, 0, 7); g.fill();
  g.fillStyle = "#0e2a47"; g.beginPath(); g.arc(892, 214, 38, 0, 7); g.fill(); // chaand kata
  g.fillStyle = "#ffffff";
  for (const [x,y] of [[700,200],[745,275],[700,420],[905,420],[855,350],[720,350]]) { g.beginPath(); g.arc(x,y,6,0,7); g.fill(); }
  // bistar ka sirhana peeche baayein
  g.fillStyle = "#5b3a1e"; g.beginPath(); g.roundRect(60, 560, 420, 300, 22); g.fill();
  g.fillStyle = "#7c4a21"; g.beginPath(); g.roundRect(88, 588, 364, 244, 16); g.fill();
  g.fillStyle = "#f8fafc"; g.beginPath(); g.roundRect(120, 640, 300, 110, 40); g.fill(); // takiya
  g.fillStyle = "rgba(56,189,248,0.75)"; g.fillRect(0, 872, 1024, 14); // neela kinara
});
const floorTex = tex(1024, 512, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, "#334155"); gr.addColorStop(0.55, "#3f526b"); gr.addColorStop(1, "#2b3a4d");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
  g.strokeStyle = "rgba(226,232,240,0.35)"; g.lineWidth = 7;
  for (let y = 60; y < 512; y += 110) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }
  for (let i = 0; i < 12; i++) { g.fillStyle = "rgba(254,249,195,0.28)";
    g.beginPath(); g.arc((i * 191) % 1024, 42 + (i % 5) * 104, 13, 0, 7); g.fill(); }
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(2, 1);
const chipTex = (lines: string[], accent = "#fde047") => tex(640, 320, (g) => {
  g.clearRect(0, 0, 640, 320);
  g.beginPath(); g.roundRect(14, 14, 612, 292, 46);
  g.fillStyle = "rgba(11,26,44,0.97)"; g.fill();
  g.lineWidth = 12; g.strokeStyle = "#fbbf24"; g.stroke();
  g.textAlign = "center";
  const n = lines.length;
  lines.forEach((ln, i) => {
    const size = ln.length > 19 ? 40 : ln.length > 17 ? 44 : ln.length > 14 ? 52 : ln.length > 11 ? 62 : ln.length > 8 ? 76 : 100;
    g.font = `900 ${size}px Arial`;
    g.fillStyle = i === 0 ? accent : "#ffffff";
    g.fillText(ln, 320, 160 + (i - (n - 1) / 2) * (n > 2 ? 84 : 100) + size * 0.36);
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
function numSign(txt: string, w: number, bg = "#451a03", fg = "#ffffff") {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w),
    new THREE.MeshBasicMaterial({ map: tex(320, 320, (g) => {
      g.fillStyle = bg; g.beginPath(); g.roundRect(10, 10, 300, 300, 52); g.fill();
      g.lineWidth = 14; g.strokeStyle = "#fbbf24"; g.stroke();
      g.fillStyle = fg; g.textAlign = "center"; g.font = `900 ${txt.length > 2 ? 118 : txt.length > 1 ? 170 : 220}px Arial`;
      g.fillText(txt, 160, 238);
    }), transparent: true, depthWrite: false }));
  m.userData.noInk = true; m.renderOrder = 6;
  return m;
}
function slash(B: Builder, x: number, y: number, z: number, s = 1) { // laal kata nishan
  B.box(0.95 * s, 0.14 * s, 0.07, EM("#dc2626", 1.15), x, y, z, 0.03, [0, 0, -0.6]);
}
function smellWaves(B: Builder, x: number, y: number, z: number, color = "#84cc16") {
  for (let i = 0; i < 3; i++)
    B.ball(0.13, EM(color, 0.95), x + (i - 1) * 0.3, y + Math.abs(i - 1) * -0.08 + 0.1, z, [0.65, 1.7, 0.5]);
}
function switchPlate(B: Builder, x: number, y: number, z: number, s = 1, on = false) {
  B.box(0.62 * s, 0.95 * s, 0.14, M("#f8fafc", 0.5), x, y, z, 0.08 * s);
  B.box(0.3 * s, 0.48 * s, 0.16, M(on ? "#facc15" : "#cbd5e1", 0.5), x, y, z + 0.1, 0.05 * s, [on ? -0.35 : 0.35, 0, 0]);
  B.ball(0.05 * s, M("#64748b", 0.5), x, y + 0.38 * s, z + 0.1);
  B.ball(0.05 * s, M("#64748b", 0.5), x, y - 0.38 * s, z + 0.1);
}
function phoneProp(B: Builder, x: number, y: number, z: number, s = 1, screen = "#e0f2fe") {
  B.box(0.66 * s, 1.28 * s, 0.15, M("#111827", 0.55), x, y, z, 0.12 * s);
  B.box(0.52 * s, 1.08 * s, 0.06, EM(screen, 0.9), x, y, z + 0.1, 0.07 * s);
}
function doorProp(B: Builder, x: number, y: number, z: number, s = 1, open = false) {
  B.box(0.95 * s, 1.9 * s, 0.16, M("#92400e", 0.7), x, y, z, 0.06);
  B.box(0.78 * s, 1.7 * s, 0.1, M(open ? "#14532d" : "#b45309", 0.7), x, y, z + 0.08, 0.05);
  B.ball(0.09 * s, EM("#facc15", 0.9), x + 0.3 * s, y, z + 0.18);
}
function houseProp(B: Builder, x: number, y: number, z: number, s = 1) {
  B.box(1.05 * s, 0.85 * s, 0.4, M("#fecaca", 0.8), x, y, z, 0.05);
  B.box(1.25 * s, 0.5 * s, 0.46, M("#b91c1c", 0.75), x, y + 0.62 * s, z, 0.05, [0, 0, 0.0]);
  B.box(0.34 * s, 0.55 * s, 0.08, M("#92400e", 0.7), x, y - 0.14 * s, z + 0.22, 0.04);
  B.box(0.26 * s, 0.26 * s, 0.08, EM("#fde68a", 1.0), x - 0.34 * s, y + 0.14 * s, z + 0.22, 0.03);
  B.box(0.26 * s, 0.26 * s, 0.08, EM("#fde68a", 1.0), x + 0.34 * s, y + 0.14 * s, z + 0.22, 0.03);
}



/* ---------- props FAR RIGHT bare saaf ---------- */
function coAlarm(B: Builder, x: number, y: number, z: number, s = 1, ringing = true) {
  B.cyl(0.52 * s, 0.2, M("#f8fafc", 0.5), x, y, z, [Math.PI / 2, 0, 0], 36); // safed gol alarm
  B.cyl(0.42 * s, 0.08, M("#e2e8f0", 0.55), x, y, z + 0.1, [Math.PI / 2, 0, 0], 36);
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; // jaali surakh
    B.ball(0.055 * s, M("#64748b", 0.6), x + Math.cos(a) * 0.3 * s, y + Math.sin(a) * 0.3 * s, z + 0.16); }
  B.ball(0.11 * s, EM(ringing ? "#dc2626" : "#94a3b8", ringing ? 1.45 : 0.6), x, y, z + 0.18); // laal batti
  if (ringing) for (let i = 0; i < 3; i++) // awaz lehren oopar
    B.ball(0.1 * s, EM("#facc15", 1.2), x, y + 0.68 * s + i * 0.04, z + 0.2, [1.5 + i * 0.7, 0.42, 0.5]);
}
function alarmText(g: THREE.Group, x: number, y: number, z: number, w: number, txt = "CO") {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.5),
    new THREE.MeshBasicMaterial({ map: tex(384, 192, (c) => {
      c.clearRect(0, 0, 384, 192); c.textAlign = "center"; c.font = "900 104px Arial";
      c.fillStyle = "#b91c1c"; c.fillText(txt, 192, 132);
    }), transparent: true, depthWrite: false }));
  m.userData.noInk = true; m.renderOrder = 6; m.position.set(x, y, z); g.add(m);
}
function molecule(B: Builder, x: number, y: number, z: number, s = 1) {
  B.ball(0.34 * s, M("#334155", 0.55), x - 0.34 * s, y, z);            // carbon kaala
  B.ball(0.3 * s, EM("#dc2626", 0.85), x + 0.36 * s, y + 0.08 * s, z); // oxygen laal
  B.cyl(0.07 * s, 0.5 * s, M("#cbd5e1", 0.5), x, y + 0.04 * s, z, [0, 0, Math.PI / 2 - 0.12], 10);
  B.cyl(0.05 * s, 0.5 * s, M("#cbd5e1", 0.5), x, y - 0.12 * s, z, [0, 0, Math.PI / 2 - 0.12], 10);
}
function gasWaves(B: Builder, x: number, y: number, z: number, n = 4) {
  for (let i = 0; i < n; i++)
    B.ball(0.13, EM("#a3e635", 0.8), x + (i - (n - 1) / 2) * 0.34, y + Math.abs(i - (n - 1) / 2) * -0.07 + 0.12, z, [0.65, 1.7, 0.5]);
}
function bedProp(B: Builder, x: number, y: number, z: number, s = 1) {
  B.box(1.45 * s, 0.3 * s, 0.42, M("#f8fafc", 0.75), x, y, z, 0.08);
  B.box(1.45 * s, 0.2 * s, 0.46, M("#2563eb", 0.8), x + 0.08 * s, y + 0.2 * s, z, 0.07); // kambal
  B.box(0.52 * s, 0.18 * s, 0.42, M("#ffffff", 0.75), x - 0.45 * s, y + 0.3 * s, z, 0.07); // takiya
  B.box(0.16 * s, 0.85 * s, 0.4, M("#5b3a1e", 0.75), x - 0.78 * s, y + 0.3 * s, z, 0.05); // sirhana
}
function heater(B: Builder, x: number, y: number, z: number, s = 1) {
  B.box(0.85 * s, 1.05 * s, 0.36, M("#475569", 0.55), x, y, z, 0.08);
  B.box(0.62 * s, 0.5 * s, 0.08, EM("#f97316", 1.15), x, y - 0.08 * s, z + 0.2, 0.05); // shola khirki
  B.ball(0.16 * s, EM("#facc15", 1.3), x, y - 0.12 * s, z + 0.26, [0.85, 1.35, 0.55]);
  B.cyl(0.11 * s, 0.55 * s, M("#334155", 0.55), x + 0.22 * s, y + 0.78 * s, z, [0, 0, 0], 14); // pipe
  B.ball(0.07 * s, EM("#dc2626", 1.2), x - 0.28 * s, y + 0.36 * s, z + 0.2);
}
function miniPerson(B: Builder, x: number, y: number, z: number, s: number, col: string, sick = false) {
  B.ball(0.3 * s, M("#FFD9B3", 0.7), x, y + 0.62 * s, z); // gol sar
  B.box(0.52 * s, 0.72 * s, 0.3, M(col, 0.8), x, y, z, 0.14 * s); // torso
  B.cyl(0.045 * s, 0.55 * s, M("#111827", 0.7), x - 0.16 * s, y - 0.6 * s, z, [0, 0, 0.1], 8);
  B.cyl(0.045 * s, 0.55 * s, M("#111827", 0.7), x + 0.16 * s, y - 0.6 * s, z, [0, 0, -0.1], 8);
  if (sick) { B.ball(0.09 * s, EM("#a3e635", 0.9), x + 0.3 * s, y + 0.85 * s, z + 0.1, [0.7, 1.4, 0.5]);
    B.ball(0.09 * s, EM("#a3e635", 0.9), x - 0.3 * s, y + 0.85 * s, z + 0.1, [0.7, 1.4, 0.5]); }
}
function catProp(B: Builder, x: number, y: number, z: number, s = 1) {
  B.ball(0.3 * s, M("#f59e0b", 0.8), x, y, z, [1.25, 0.85, 0.8]); // jism
  B.ball(0.24 * s, M("#fbbf24", 0.8), x + 0.36 * s, y + 0.22 * s, z); // sar
  B.box(0.12 * s, 0.2 * s, 0.08, M("#f59e0b", 0.8), x + 0.24 * s, y + 0.48 * s, z, 0.03, [0, 0, 0.3]);
  B.box(0.12 * s, 0.2 * s, 0.08, M("#f59e0b", 0.8), x + 0.48 * s, y + 0.48 * s, z, 0.03, [0, 0, -0.3]);
  B.cyl(0.05 * s, 0.55 * s, M("#f59e0b", 0.8), x - 0.42 * s, y + 0.22 * s, z, [0, 0, 0.7], 8); // dum
  for (const dx of [-0.2, 0.2]) B.cyl(0.045 * s, 0.3 * s, M("#d97706", 0.8), x + dx * s, y - 0.36 * s, z, [0, 0, 0], 8);
}
function waveBars(B: Builder, x: number, y: number, z: number, heights: number[], col: string) {
  heights.forEach((h, i) => B.box(0.13, h, 0.1, EM(col, 1.05), x + (i - (heights.length - 1) / 2) * 0.2, y, z, 0.04));
}
function buildHook() { // raat alarm bajta, bistar, boo nahi
  const g = new THREE.Group(); const B = new Builder(); board(B);
  coAlarm(B, 0.05, 2.5, 0.3, 1.12, true);
  bedProp(B, -0.02, 1.18, 0.3, 0.92);
  smellWaves(B, 0.58, 1.78, 0.46, "#94a3b8"); slash(B, 0.58, 1.82, 0.56, 0.62);
  g.add(B.done()); alarmText(g, 0.05, 2.16, 0.52, 0.62); return g;
}
function buildWarning() { // alarm akela andhere mein chamakta
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.box(1.5, 2.0, 0.1, M("#0b1a2c", 0.9), 0, 1.85, 0.2, 0.05);
  coAlarm(B, 0, 2.25, 0.34, 1.35, true);
  B.ball(0.16, EM("#fde047", 1.25), -0.58, 1.25, 0.44, [1.4, 0.5, 0.5]);
  B.ball(0.16, EM("#fde047", 1.25), 0.58, 1.25, 0.44, [1.4, 0.5, 0.5]);
  g.add(B.done()); alarmText(g, 0, 1.82, 0.56, 0.72); return g;
}
function buildMolecule() { // CO molecule, aankh naak kata
  const g = new THREE.Group(); const B = new Builder(); board(B);
  molecule(B, -0.08, 2.45, 0.34, 1.25);
  B.ball(0.2, M("#ffffff", 0.6), -0.5, 1.45, 0.42, [1.35, 0.75, 0.6]); // aankh
  B.ball(0.09, M("#111827", 0.5), -0.5, 1.45, 0.54); slash(B, -0.5, 1.45, 0.6, 0.72);
  smellWaves(B, 0.5, 1.42, 0.46, "#94a3b8"); slash(B, 0.5, 1.46, 0.56, 0.68); // naak boo kata
  g.add(B.done());
  const n = numSign("CO", 0.58, "#1e293b", "#fca5a5"); n.position.set(0.52, 2.62, 0.44); g.add(n); return g;
}
function buildAsleep() { // sota jism, gas lehren bistar tak
  const g = new THREE.Group(); const B = new Builder(); board(B);
  bedProp(B, 0, 1.55, 0.3, 1.02);
  B.ball(0.27, M("#FFD9B3", 0.7), -0.48, 2.02, 0.44); // sota sar takiye par
  gasWaves(B, 0.18, 2.5, 0.46, 4);
  molecule(B, 0.48, 2.78, 0.34, 0.62);
  g.add(B.done());
  const n = numSign("Zzz", 0.56, "#1e3a5f", "#bfdbfe"); n.position.set(-0.55, 2.62, 0.44); g.add(n); return g;
}
function buildDeaths() { // 400+ bara number CDC
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.box(1.45, 1.15, 0.14, M("#7f1d1d", 0.65), 0, 2.3, 0.3, 0.08);
  for (let i = 0; i < 4; i++) miniPerson(B, -0.55 + i * 0.37, 1.4, 0.34, 0.72, ["#64748b","#475569","#64748b","#475569"][i]);
  g.add(B.done());
  const n = numSign("400+", 1.25, "#450a0a", "#fecaca"); n.position.set(0, 2.32, 0.46); g.add(n);
  const c = numSign("CDC", 0.58, "#1e3a5f", "#bfdbfe"); c.position.set(0.55, 1.0, 0.44); g.add(c); return g;
}
function buildReal() { // alarm hara tick, shak kata
  const g = new THREE.Group(); const B = new Builder(); board(B);
  coAlarm(B, -0.18, 2.3, 0.32, 1.22, true);
  B.ball(0.3, EM("#16a34a", 1.05), 0.55, 1.45, 0.42);
  g.add(B.done()); alarmText(g, -0.18, 1.94, 0.54, 0.66);
  const q = numSign("?", 0.52, "#7f1d1d", "#fecaca"); q.position.set(-0.58, 1.25, 0.44); g.add(q); return g;
}
function buildDontSilence() { // alarm band kata + heater kata
  const g = new THREE.Group(); const B = new Builder(); board(B);
  coAlarm(B, -0.45, 2.5, 0.3, 0.92, true); slash(B, -0.45, 2.5, 0.56, 1.05);
  heater(B, 0.48, 1.72, 0.3, 0.95); slash(B, 0.48, 1.72, 0.58, 1.0);
  g.add(B.done()); alarmText(g, -0.45, 2.2, 0.52, 0.5); return g;
}
function buildEveryoneOut() { // sab darwaze se bahar taaza hawa
  const g = new THREE.Group(); const B = new Builder(); board(B);
  doorProp(B, -0.52, 2.05, 0.2, 0.92, true);
  arrow(B, 0.28, 2.55, 0.46, 0, "#16a34a", 0.95);
  miniPerson(B, -0.05, 1.42, 0.36, 0.78, "#2563eb");
  miniPerson(B, 0.48, 1.42, 0.36, 0.78, "#dc2626");
  smellWaves(B, 0.55, 2.15, 0.46, "#38bdf8"); // taaza hawa
  g.add(B.done());
  const n = numSign("OUT", 0.62, "#14532d", "#bbf7d0"); n.position.set(0.48, 1.02, 0.44); g.add(n); return g;
}
function buildCallOutside() { // phone bahar, bedroom kata
  const g = new THREE.Group(); const B = new Builder(); board(B);
  phoneProp(B, -0.42, 2.05, 0.3, 1.12, "#dcfce7");
  bedProp(B, 0.45, 1.55, 0.3, 0.72); slash(B, 0.45, 1.72, 0.56, 0.85);
  houseProp(B, 0.5, 2.62, 0.3, 0.62);
  g.add(B.done());
  const n = numSign("911", 0.68, "#14532d", "#bbf7d0"); n.position.set(-0.42, 2.18, 0.52); g.add(n); return g;
}
function buildCountHeads() { // sir ginno log + billi
  const g = new THREE.Group(); const B = new Builder(); board(B);
  miniPerson(B, -0.55, 1.95, 0.36, 0.85, "#2563eb");
  miniPerson(B, 0, 1.95, 0.36, 0.85, "#dc2626");
  miniPerson(B, 0.55, 1.95, 0.36, 0.72, "#f59e0b");
  catProp(B, 0.18, 1.18, 0.4, 0.85);
  g.add(B.done());
  ["1","2","3"].forEach((t,i)=>{ const n=numSign(t,0.42,"#14532d","#bbf7d0");
    n.position.set(-0.55+i*0.55,2.82,0.44); g.add(n); });
  const c=numSign("+PET",0.58,"#713f12","#fde68a"); c.position.set(-0.52,1.12,0.44); g.add(c); return g;
}
function buildStayOut() { // responders meter, ghar band
  const g = new THREE.Group(); const B = new Builder(); board(B);
  houseProp(B, -0.42, 2.45, 0.3, 0.95);
  B.box(0.55, 0.8, 0.24, M("#facc15", 0.55), 0.5, 2.1, 0.34, 0.08); // meter
  B.box(0.4, 0.3, 0.06, EM("#dcfce7", 1.0), 0.5, 2.28, 0.48, 0.03);
  B.ball(0.08, EM("#dc2626", 1.3), 0.5, 1.92, 0.48);
  B.cyl(0.04, 0.6, M("#334155", 0.5), 0.5, 2.78, 0.36, [0,0,0.25], 8); // probe
  miniPerson(B, 0.42, 1.25, 0.36, 0.72, "#eab308");
  slash(B, -0.42, 1.62, 0.52, 0.8); // wapas mana
  g.add(B.done());
  const n=numSign("CO?",0.58,"#713f12","#fde68a"); n.position.set(0.5,2.3,0.56); g.add(n); return g;
}
function buildSymptoms() { // chhe alamat board (audit 27 Dec: chest pain shamil)
  const g = new THREE.Group(); const B = new Builder(); board(B);
  const cols=["#dc2626","#f59e0b","#64748b","#16a34a","#e11d48","#2563eb"];
  for (let i=0;i<6;i++){ const x=-0.62+(i%3)*0.62, y=i<3?2.38:1.55;
    B.cyl(0.28,0.14,M("#f8fafc",0.55),x,y,0.34,[Math.PI/2,0,0],28);
    B.ball(0.14,EM(cols[i],1.05),x,y,0.46,[1,1,0.6]); }
  g.add(B.done());
  // label font lafz ki lambai se chhota, taake VOMIT/CHEST/CONFUSED box se bahar na katein
  const symSign = (t: string) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.34),
      new THREE.MeshBasicMaterial({ map: tex(448, 272, (c) => {
        c.fillStyle = "#1e293b"; c.beginPath(); c.roundRect(8, 8, 432, 256, 44); c.fill();
        c.lineWidth = 12; c.strokeStyle = "#fbbf24"; c.stroke();
        c.fillStyle = "#ffffff"; c.textAlign = "center";
        c.font = `900 ${Math.min(120, Math.floor(640 / t.length))}px Arial`;
        c.fillText(t, 224, 178);
      }), transparent: true, depthWrite: false }));
    m.userData.noInk = true; m.renderOrder = 6; return m;
  };
  ["HEAD","DIZZY","WEAK","VOMIT","CHEST","CONFUSED"].forEach((t,i)=>{
    const x=-0.62+(i%3)*0.62, y=i<3?2.38:1.55;
    const n=symSign(t); n.position.set(x,y-0.47,0.44); g.add(n); });
  return g;
}
function buildSeveralSick() { // teen ek sath beemar
  const g = new THREE.Group(); const B = new Builder(); board(B);
  miniPerson(B,-0.55,1.85,0.36,0.9,"#2563eb",true);
  miniPerson(B,0,1.85,0.36,0.9,"#dc2626",true);
  miniPerson(B,0.55,1.85,0.36,0.9,"#f59e0b",true);
  gasWaves(B,0,2.85,0.46,4);
  g.add(B.done());
  const n=numSign("ALL SICK?",0.78,"#7f1d1d","#fecaca"); n.position.set(0,1.05,0.44); g.add(n); return g;
}
function buildNoFever() { // thermometer normal, molecule peeche
  const g = new THREE.Group(); const B = new Builder(); board(B);
  molecule(B,0.42,2.6,0.32,0.85);
  B.cyl(0.16,1.25,M("#f8fafc",0.5),-0.45,2.05,0.36,[0,0,0.18],18); // thermometer
  B.ball(0.24,M("#38bdf8",0.55),-0.56,1.42,0.4);
  B.cyl(0.06,0.75,EM("#38bdf8",0.95),-0.5,1.85,0.46,[0,0,0.18],10);
  slash(B,0.42,1.55,0.52,0.8);
  g.add(B.done());
  const n=numSign("98.6",0.62,"#075985","#bae6fd"); n.position.set(-0.42,2.85,0.44); g.add(n);
  const f=numSign("FEVER",0.62,"#7f1d1d","#fecaca"); f.position.set(0.42,1.05,0.44); g.add(f); return g;
}
function buildChirp() { // halki chirp vs tez alarm lehren
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.box(1.5,0.1,0.08,M("#334155",0.6),0,2.05,0.3,0.03);
  waveBars(B,-0.42,2.55,0.42,[0.28,0.36,0.28],"#94a3b8"); // chirp chhoti
  waveBars(B,0.42,2.6,0.42,[0.75,1.0,0.75,1.0],"#dc2626"); // alarm bari
  coAlarm(B,-0.42,1.45,0.32,0.62,false);
  coAlarm(B,0.42,1.45,0.32,0.62,true);
  g.add(B.done());
  const a=numSign("chirp",0.58,"#334155","#e2e8f0"); a.position.set(-0.42,1.14,0.44); g.add(a);
  const b=numSign("ALARM",0.62,"#7f1d1d","#fecaca"); b.position.set(0.42,1.14,0.44); g.add(b); return g;
}
function buildManual() { // bara manual pattern chamakta
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.box(1.2,1.6,0.16,M("#fef3c7",0.6),-0.08,2.0,0.3,0.05);
  B.box(1.2,0.3,0.08,EM("#dc2626",0.95),-0.08,2.62,0.42,0.03);
  for (let i=0;i<4;i++) B.box(0.9,0.09,0.05,M("#64748b",0.6),-0.08,2.28-i*0.26,0.42,0.02);
  B.box(0.95,0.2,0.06,EM("#fde047",1.1),-0.08,1.62,0.44,0.03); // pattern line chamakti
  coAlarm(B,0.58,2.72,0.34,0.55,true);
  g.add(B.done());
  const n=numSign("MANUAL",0.72,"#713f12","#fde68a"); n.position.set(-0.08,1.16,0.44); g.add(n); return g;
}
function buildUnsure() { // sawal, khula darwaza roshni
  const g = new THREE.Group(); const B = new Builder(); board(B);
  doorProp(B,0.42,1.95,0.2,1.0,true);
  arrow(B,0.35,2.95,0.46,0,"#16a34a",0.9);
  B.ball(0.42,EM("#fef9c3",0.95),-0.48,2.55,0.36);
  miniPerson(B,-0.45,1.45,0.36,0.8,"#2563eb");
  g.add(B.done());
  const n=numSign("?",0.72,"#713f12","#fde68a"); n.position.set(-0.48,2.55,0.52); g.add(n);
  const o=numSign("OUT",0.58,"#14532d","#bbf7d0"); o.position.set(0.42,1.05,0.44); g.add(o); return g;
}
function buildRecap() { // alarm / sab bahar / phone
  const g = new THREE.Group(); const B = new Builder(); board(B);
  coAlarm(B,-0.52,2.55,0.32,0.72,true);
  doorProp(B,0.05,2.45,0.2,0.72,true);
  phoneProp(B,0.58,2.5,0.3,0.78,"#dcfce7");
  arrow(B,0,1.78,0.46,0,"#16a34a",1.0);
  miniPerson(B,-0.45,1.25,0.36,0.68,"#2563eb");
  miniPerson(B,0.45,1.25,0.36,0.68,"#dc2626");
  g.add(B.done());
  const n=numSign("911",0.56,"#14532d","#bbf7d0"); n.position.set(0.58,2.6,0.5); g.add(n); return g;
}
function buildShare() { // heater + alarm, dost ko bhejo
  const g = new THREE.Group(); const B = new Builder(); board(B);
  heater(B,-0.42,1.95,0.3,1.05);
  coAlarm(B,0.52,2.6,0.32,0.72,true);
  arrow(B,0.45,1.85,0.46,0.45,"#16a34a",0.9);
  miniPerson(B,0.5,1.22,0.36,0.68,"#2563eb");
  g.add(B.done()); alarmText(g,0.52,2.28,0.5,0.48); return g;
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
  { handR: [1.1, 1.95, 0.66], handL: [-0.7, 1.6, 0.62], head: { turn: 0.55, tilt: 0.1 }, face: panic },    // 0 alarm jaga
  { handR: [1.15, 2.0, 0.66], handL: [-0.6, 1.35, 0.62], head: { turn: 0.55, tilt: 0.02 }, face: stern },   // 1 akeli warning
  { handR: [0.8, 1.85, 0.7], handL: [-0.8, 1.85, 0.7], head: { turn: 0.5, tilt: 0.06 }, face: panic },       // 2 rang boo nahi
  { handR: [0.7, 1.55, 0.66], handL: [-0.7, 1.55, 0.62], head: { turn: 0.35, tilt: 0.16 }, face: sleepy },   // 3 sota alamat baghair
  { handR: [1.15, 2.0, 0.66], handL: [-0.65, 1.4, 0.62], head: { turn: 0.55, tilt: 0.02 }, face: panic },   // 4 400+ hairan
  { handR: [1.1, 1.9, 0.66], handL: [-0.6, 1.35, 0.62], head: { turn: 0.55, tilt: 0.02 }, face: stern },    // 5 asal samjho sar haan
  { handR: [1.2, 1.95, 0.7], handL: [-0.85, 1.7, 0.62], head: { turn: 0.6, tilt: 0.04 }, face: stern },      // 6 band nahi source nahi
  { handR: [1.2, 1.9, 0.66], handL: [-0.6, 1.35, 0.62], head: { turn: 0.55, tilt: 0.02 }, face: stern },     // 7 sab bahar ishara
  { handR: [0.62, 1.85, 0.74], handL: [-0.7, 1.3, 0.66], head: { turn: 0.45, tilt: 0.05 }, face: stern },    // 8 bahar phone kaan
  { handR: [1.15, 1.9, 0.66], handL: [-0.6, 1.35, 0.62], head: { turn: 0.55, tilt: 0.04 }, face: calm },     // 9 sir gin ta
  { handR: [1.05, 1.8, 0.66], handL: [-0.65, 1.35, 0.62], head: { turn: 0.5, tilt: 0.06 }, face: calm },     // 10 bahar intezar
  { handR: [1.15, 1.95, 0.66], handL: [-0.6, 1.35, 0.62], head: { turn: 0.55, tilt: 0.02 }, face: stern },   // 11 alamat gin kar
  { handR: [0.75, 2.1, 0.7], handL: [-0.75, 2.1, 0.7], head: { turn: 0.45, tilt: 0.08 }, face: panic },       // 12 kai beemar sar pakda
  { handR: [1.1, 1.9, 0.66], handL: [-0.6, 1.35, 0.62], head: { turn: 0.55, tilt: 0.04 }, face: panic },     // 13 bukhar nahi hairan
  { handR: [0.7, 2.05, 0.7], handL: [-0.6, 1.4, 0.62], head: { turn: 0.55, tilt: -0.04 }, face: calm },      // 14 kaan par haath farq
  { handR: [1.1, 1.8, 0.7], handL: [-0.6, 1.35, 0.62], head: { turn: 0.55, tilt: 0.1 }, face: calm },        // 15 manual ungli
  { handR: [1.2, 1.9, 0.66], handL: [-0.6, 1.35, 0.62], head: { turn: 0.55, tilt: 0.02 }, face: stern },     // 16 shak bahar
  { handR: [1.1, 1.95, 0.66], handL: [-0.65, 1.35, 0.62], head: { turn: 0.5, tilt: 0.02 }, face: smile },    // 17 recap gin kar
  { handR: [1.05, 2.0, 0.66], handL: [-0.6, 1.4, 0.62], head: { turn: 0.3, tilt: 0.02 }, face: smile },      // 18 comment/share
];
const BLINKS = [115, 219, 308, 398, 504, 584, 680, 759, 849, 931, 1046, 1122, 1213, 1291, 1385, 1494, 1606, 1697, 1785, 1863, 1954, 2050, 2142, 2253, 2366, 2455, 2548, 2640]; // natural blink every 2.5-3.8s (Ali 26 Dec)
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
  if (sc === 0) { pose.hips[0] += Math.sin(t * 5.2) * 0.04; pose.handR[1] += Math.sin(F * 3.4) * 0.06; } // alarm jhatka
  if (sc === 3) { pose.lean = [0.18, 0]; pose.hips[1] -= 0.08; } // neend jhuka
  if (sc === 5 || sc === 6 || sc === 16) { if (pose.head) pose.head.turn = (pose.head.turn ?? 0) + Math.sin(F * 1.8) * 0.12; } // sar haan/mana
  if (sc === 7 || sc === 9 || sc === 11 || sc === 17) { pose.handR[1] += Math.sin(t * 4.4) * 0.09; } // gin kar ishara
  if (sc === 15) { pose.handR[0] += Math.sin(t * 2.4) * 0.16; } // ungli line par
  if (sc === 12) { pose.hips[0] += Math.sin(t * 3.6) * 0.045; } // ladkhadta
  return pose;
}


/* ---- Background style v4 (Ali PASS 27 Dec): 3 layers, rang-bandiyan,
   converging zameen lakeerein, kata hua foreground prop (Tornado recipe) ---- */
function bgStyleLayer(): THREE.Group {
  const g = new THREE.Group();
  const flat = (w:number,h:number,c:string,x:number,y:number,z:number,rz=0,op=1) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w,h),
      new THREE.MeshBasicMaterial({color:c, transparent:op<1, opacity:op, depthWrite:op>=1}));
    m.position.set(x,y,z); m.rotation.z=rz; m.userData.noInk=true; g.add(m); return m;
  };
  // horizontal rang-bandiyan topic rang par (CO bedroom raat: amber alarm strip, gehri neeli bandiyan; purple nahi)
  flat(28,0.42,"#d97706",0,7.95,-3.55);
  flat(28,1.5,"#1d4ed8",0,4.9,-3.56,0,0.28);
  flat(28,0.9,"#0b1a2c",0,2.15,-3.56,0,0.5);
  // converging zameen lakeerein subject/vanishing point ki taraf (sarmayi farsh par halki neeli)
  for (const sx of [-2.6,-1.3,0,1.3,2.6]) {
    const len=7.5, ang=Math.atan2(-sx,7.5);
    const m=new THREE.Mesh(new THREE.BoxGeometry(0.07,0.02,len),
      new THREE.MeshBasicMaterial({color:"#bae6fd",transparent:true,opacity:0.35,depthWrite:false}));
    m.position.set(sx*0.62,0.015,0.4); m.rotation.y=ang; m.userData.noInk=true; g.add(m);
  }
  // kata hua foreground prop: deewar kinara neeche-left kinare se kata, skirting zameen par, saaya right
  const fg=new THREE.Group(); fg.name="bgFg";
  const wallEdge=new THREE.Mesh(new THREE.BoxGeometry(1.05,4.6,0.16),M("#12263f",0.75));
  wallEdge.position.set(-2.18,1.95,2.22); fg.add(wallEdge);
  const panel=new THREE.Mesh(new THREE.BoxGeometry(0.72,3.7,0.06),M("#1b3552",0.8));
  panel.position.set(-2.24,2.05,2.32); fg.add(panel);
  const trim=new THREE.Mesh(new THREE.BoxGeometry(0.08,4.6,0.2),M("#38bdf8",0.55));
  trim.position.set(-1.68,1.95,2.24); fg.add(trim);
  const alarmDisc=new THREE.Mesh(new THREE.CylinderGeometry(0.17,0.17,0.09,28),M("#f8fafc",0.5));
  alarmDisc.rotation.x=Math.PI/2; alarmDisc.position.set(-1.84,3.25,2.38); fg.add(alarmDisc);
  const alarmDot=new THREE.Mesh(new THREE.SphereGeometry(0.055,14,10),EM("#dc2626",1.2));
  alarmDot.position.set(-1.84,3.25,2.45); fg.add(alarmDot);
  const skirting=new THREE.Mesh(new THREE.BoxGeometry(1.25,0.2,0.42),M("#0b1a2c",0.8));
  skirting.position.set(-2.12,0.0,2.26); fg.add(skirting);
  const sh=new THREE.Mesh(new THREE.CircleGeometry(1.5,28),
    new THREE.MeshBasicMaterial({color:"#0b1a2c",transparent:true,opacity:0.35,depthWrite:false}));
  sh.rotation.x=-Math.PI/2; sh.scale.set(1.05,0.2,1); sh.position.set(-1.72,0.02,2.4); sh.userData.noInk=true; fg.add(sh);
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
  const warm = new THREE.PointLight("#fbbf24", 10, 18, 1.7); warm.position.set(2.6, 4.8, 2.6); root.add(warm);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 15), MT(floorTex, 0.95));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -0.02, 1.6); floor.receiveShadow = true; floor.userData.noInk = true; root.add(floor);
  root.add(bgStyleLayer());
  const props: Record<string, THREE.Group> = {
    hook: buildHook(), warning: buildWarning(), molecule: buildMolecule(), asleep: buildAsleep(),
    deaths: buildDeaths(), real: buildReal(), dont: buildDontSilence(), out: buildEveryoneOut(),
    call: buildCallOutside(), count: buildCountHeads(), stay: buildStayOut(), symptoms: buildSymptoms(),
    several: buildSeveralSick(), nofever: buildNoFever(), chirp: buildChirp(), manual: buildManual(),
    unsure: buildUnsure(), recap: buildRecap(), share: buildShare(),
  };
  Object.values(props).forEach((p) => root.add(p));
  const chipAt = (lines2: string[], w: number, accent?: string) => {
    const c = chip(lines2, w, accent); c.position.set(0.1, 5.42, 0.25); root.add(c); return c;
  };
  const chips: Record<string, THREE.Mesh> = {
    warning: chipAt(["ONLY WARNING", "YOU MAY GET"], 3.6, "#fca5a5"),
    molecule: chipAt(["NO COLOR", "NO ODOR"], 3.4, "#fca5a5"),
    asleep: chipAt(["ASLEEP? CAN DIE", "BEFORE SYMPTOMS"], 3.9, "#fca5a5"),
    deaths: chipAt(["400+ DEATHS", "EVERY YEAR (US)"], 3.7, "#fca5a5"),
    real: chipAt(["TREAT IT AS REAL", "EVERY TIME"], 3.8, "#a3e635"),
    dont: chipAt(["NEVER SILENCE IT", "NEVER HUNT SOURCE"], 4.0, "#fca5a5"),
    out: chipAt(["EVERYONE OUT", "FRESH AIR NOW"], 3.7, "#a3e635"),
    call: chipAt(["CALL 911 OUTSIDE", "NOT THE BEDROOM"], 4.0, "#a3e635"),
    count: chipAt(["COUNT HEADS", "PEOPLE + PETS"], 3.6, "#a3e635"),
    stay: chipAt(["STAY OUT", "UNTIL CLEARED"], 3.5, "#fde047"),
    symptoms: chipAt(["WARNING SIGNS", "KNOW THEM"], 3.5, "#fde047"),
    several: chipAt(["SEVERAL SICK", "AT ONCE?"], 3.5, "#fca5a5"),
    nofever: chipAt(["FLU-LIKE, NO FEVER", "THINK GAS"], 4.0, "#fca5a5"),
    chirp: chipAt(["CHIRP IS NOT", "THE ALARM"], 3.5, "#fde047"),
    manual: chipAt(["READ THE MANUAL", "BEFORE TONIGHT"], 3.9, "#a3e635"),
    unsure: chipAt(["UNSURE? GET OUT", "CALL. DON'T GUESS"], 4.0, "#a3e635"),
    recap: chipAt(["ALARM SOUNDS", "OUT, THEN CALL"], 3.7, "#a3e635"),
    share: chipAt(["WOULD YOU SILENCE?", "SEND THIS ON"], 3.9, "#a3e635"),
  };
  const xIcon = icon("x", 1.2); root.add(xIcon);
  const tickIcon = icon("tick", 1.2); root.add(tickIcon);
  const chars = new THREE.Group(); chars.scale.setScalar(D); root.add(chars);
  const PROP_SCENE = ["hook", "warning", "molecule", "asleep", "deaths", "real", "dont", "out",
    "call", "count", "stay", "symptoms", "several", "nofever", "chirp", "manual", "unsure",
    "recap", "share"];
  const apply = (sc: number, F: number) => {
    const t = F / FPS;
    for (const [name, g] of Object.entries(props)) {
      const on = PROP_SCENE[sc] === name;
      g.visible = on;
      if (on) { g.scale.setScalar(1.02); g.position.set(1.42, 0.42, -0.7);
        g.rotation.z = Math.sin(t * 3.4) * 0.025; }
    }
    const show = (c: THREE.Mesh, on: boolean) => { c.visible = on;
      if (on) c.scale.setScalar(0.94 + Math.sin(t * 3.6) * 0.035); };
    show(chips.warning, sc === 1); show(chips.molecule, sc === 2); show(chips.asleep, sc === 3);
    show(chips.deaths, sc === 4); show(chips.real, sc === 5); show(chips.dont, sc === 6);
    show(chips.out, sc === 7); show(chips.call, sc === 8); show(chips.count, sc === 9);
    show(chips.stay, sc === 10); show(chips.symptoms, sc === 11); show(chips.several, sc === 12);
    show(chips.nofever, sc === 13); show(chips.chirp, sc === 14); show(chips.manual, sc === 15);
    show(chips.unsure, sc === 16); show(chips.recap, sc === 17); show(chips.share, sc === 18);
    const xOn = [2, 6, 8, 13].includes(sc), tickOn = [5, 7, 9, 10, 15, 16, 17, 18].includes(sc);
    xIcon.visible = xOn; tickIcon.visible = tickOn;
    const popS = 1 + Math.sin(t * 4.2) * 0.06;
    xIcon.position.set(-1.62, 4.35, -0.6); xIcon.scale.setScalar(popS * 0.82);
    tickIcon.position.set(-1.62, 4.35, -0.6); tickIcon.scale.setScalar(popS * 0.82);
  };
  return {
    root, chars, apply,
    load: async () => { /* gehra neela bedroom hi background hai */ },
    update: (sc: number, cam: THREE.PerspectiveCamera) => {
      const e = L.blend("afternoon", "afternoon", 0);
      e.character.color = "#ffffff"; e.character.ambient = "#dbeafe";
      L.light.fit(cam, 40, 26); scene.userData.camera = cam;
      INK.color.set("#0b1a2c");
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
const PUNCH: [string, number][] = [["alarm", 0], ["warning", 0], ["carbon", 0], ["asleep", 0],
  ["hundred", 0], ["real", 0], ["silence", 1], ["outside", 0], ["nine", 0], ["heads", 0],
  ["responders", 0], ["headache", 0], ["several", 0], ["fever", 0], ["chirp", 0], ["manual", 0],
  ["unsure", 0], ["fresh", 1], ["heater", 0]];
const punchAt = (F: number) => { let v = 0; for (const [w, k] of PUNCH) { const d = F - wf(w, k);
  if (d >= 0 && d < 22) v = Math.max(v, Math.sin(Math.min(1, d / 22) * Math.PI) * 2.2); } return v; };
const camAt = (F: number): Cam => {
  const sc = sceneOf(F), q = sceneQ(F), e = ease(q), c = CAMS[sc];
  const pan = (sc % 2 ? -1 : 1) * 0.2;
  let a: V3 = [c.pos[0] + pan, c.pos[1] + 0.14, c.pos[2] + 0.45];
  let b: V3 = [c.pos[0] - pan * 0.6, c.pos[1] - 0.04, c.pos[2] - 0.32];
  if (sc === 0) { a = [0.32, 3.38, 8.25]; b = [-0.12, 3.24, 7.68]; }
  if (sc === 6 || sc === 7) { a = [0.42, 3.3, 8.35]; b = [0.18, 3.18, 7.8]; } // do exit / darwaza par tez push
  const sway = Math.sin(F * 0.09) * 0.034;
  const tgt: V3 = [c.target[0] + Math.sin(F * 0.065) * 0.03, c.target[1] + Math.sin(F * 0.055) * 0.02, c.target[2]];
  return {
    pos: [mix(a[0], b[0], e) + sway, mix(a[1], b[1], e) + Math.sin(F * 0.11) * 0.024, mix(a[2], b[2], e)],
    target: tgt,
    fov: c.fov + mix(1.1, -1.1, e) - punchAt(F),
  };
};
// hero LEFT bara saaf sarmayi pajama mein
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
        <div style={{ fontSize: 84, whiteSpace: "nowrap" }}>ALARM AT NIGHT?</div>
        <div style={{ fontSize: 76, whiteSpace: "nowrap" }}><span style={{ color: "#fde047" }}>NO SMELL AT ALL</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#1b3552" }}>
    <ThreeCanvas width={WIDTH} height={HEIGHT} gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 60, near: 0.05, far: 400 }}>
      <Inner />
    </ThreeCanvas>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 82% 72% at 50% 46%, rgba(0,0,0,0) 58%, rgba(11,26,44,0.4) 100%)", pointerEvents: "none" }} />
    <Hook />
    <Captions />
  </AbsoluteFill>
);

const Root: React.FC = () => (
  <Composition id="ChristmasFilm" component={Film} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);
registerRoot(Root);
