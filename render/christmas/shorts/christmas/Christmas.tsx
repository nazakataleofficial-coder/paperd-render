// PaperD Films Survival Week 28 · "Gas Leak Smell? Don't Touch Any Switch." slot 4 Jan 2027 23:00 PKT
// Saday andon ki boo = mercaptan warning. SWITCH NA CHHUNA — on ya off, phone andar se nahi,
// doorbell nahi, leak dhoondna nahi, khirkiyan nahi, garage gaari start nahi.
// Tartib: PEHLE SAB BAHAR paidal, PHIR bahar se 911/gas company. Padosi ko haath se khatkhatao.
// Clear honay tak bahar. Massachusetts 2018: overpressure se 131 structures aag/dhamakon mein damage.
// Boo na aana leak na honay ka saboot nahi (hissing/murjhaye pauday/bulbule).
// Character FINAL lock: gol face + wahi torso, patli kaali lakir tangen/baazu, chhote haath 0.48,
// bikhre kaale baal + halka neela pajama LEFT bara saaf, prop FAR RIGHT bara, overlap mixup bilkul nahi.
// Background halka peela ghar/kitchen raat ko (PURPLE NAHI), caption Style 8, hook pehle 5s,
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
// 19 beats: switch na chhuna (1,7,8) aur pehle bahar phir call (5) alag alag saaf steps hain;
// beat 14 Massachusetts 2018 asal waqia (overpressure, 131 structures) — scene-start jumla VO se exact
const STARTS = ["Your house smells", "Stop That one", "Natural gas has", "Utilities add a",
  "That smell is", "Here is the", "Wake everyone and", "Touch nothing electrical",
  "No phone call", "Do not stop", "Need to warn", "Do not start",
  "Only then from", "Stay out until", "Gas in homes", "And hear this", "Listen for hissing",
  "Smell it Touch", "Would you have"].map(seqF);
export const BOUNDS = [0, ...STARTS.slice(1).map((f) => Math.max(1, f - 5)), FRAMES];
const NSC = 19;
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < NSC; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };
const ease = (q: number) => q * q * (3 - 2 * q);

const heroStyle: Style3 = {
  stripeA: "#7dd3fc", stripeB: "#38bdf8", bandana: "#0f766e", dots: "#ffffff",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  hat: null, // topi nahi, neend se utha
  hair: { color: "#0a0a0a", theta: 0.95, amp: 0.09, spikes: 7, tufts: 3, vol: 0.09 }, // bikhre baal
  clothes: [
    { t: "plain", color: "#bae6fd" },              // halka neela pajama
    { t: "band", s0: 0.3, s1: 0.37, color: "#ffffff" },
    { t: "band", s0: 0.55, s1: 0.6, color: "#38bdf8" },
    { t: "band", s0: 0.86, s1: 0.96, color: "#7dd3fc" },
  ],
};

function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// halka peela ghar raat ko: garam deewar, kitchen almariyan oopar, raat wali khirki kinare — purple nahi
const wallTex = tex(1024, 1024, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 1024);
  gr.addColorStop(0, "#fde68a"); gr.addColorStop(0.5, "#fef3c7"); gr.addColorStop(1, "#fcd34d");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  g.strokeStyle = "rgba(217,119,6,0.22)"; g.lineWidth = 4; // tile lakeerein
  for (let x = 0; x <= 1024; x += 128) { g.beginPath(); g.moveTo(x, 430); g.lineTo(x, 1024); g.stroke(); }
  for (let y = 430; y <= 1024; y += 118) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }
  for (const x of [24, 264, 760]) { // kitchen almariyan oopar kinaron par
    g.fillStyle = "#b45309"; g.beginPath(); g.roundRect(x, 36, 220, 300, 18); g.fill();
    g.fillStyle = "#92400e"; g.beginPath(); g.roundRect(x + 18, 56, 184, 260, 12); g.fill();
    g.fillStyle = "#fde68a"; g.beginPath(); g.arc(x + 196, 196, 11, 0, 7); g.fill();
  }
  g.fillStyle = "#1e3a5f"; g.beginPath(); g.roundRect(524, 60, 196, 250, 14); g.fill(); // raat khirki
  g.strokeStyle = "#92400e"; g.lineWidth = 14; g.beginPath(); g.roundRect(524, 60, 196, 250, 14); g.stroke();
  g.beginPath(); g.moveTo(622, 60); g.lineTo(622, 310); g.stroke();
  g.fillStyle = "#fef9c3"; g.beginPath(); g.arc(668, 118, 30, 0, 7); g.fill();
  g.fillStyle = "#1e3a5f"; g.beginPath(); g.arc(682, 108, 26, 0, 7); g.fill();
  for (let i = 0; i < 16; i++) { g.fillStyle = "rgba(255,255,255,0.9)"; g.beginPath(); g.arc(540 + (i * 53) % 170, 80 + (i * 71) % 210, 2.6, 0, 7); g.fill(); }
  g.fillStyle = "#78350f"; g.fillRect(0, 812, 1024, 26); // counter kinara
});
const floorTex = tex(1024, 512, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, "#d97706"); gr.addColorStop(0.55, "#b45309"); gr.addColorStop(1, "#92400e");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
  g.strokeStyle = "rgba(69,26,3,0.45)"; g.lineWidth = 7;
  for (let y = 40; y < 512; y += 86) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }
  for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo((i * 197) % 1024, (i % 6) * 86); g.lineTo((i * 197) % 1024, (i % 6) * 86 + 86); g.stroke(); }
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(2, 1);
const chipTex = (lines: string[], accent = "#fde047") => tex(640, 320, (g) => {
  g.clearRect(0, 0, 640, 320);
  g.beginPath(); g.roundRect(14, 14, 612, 292, 46);
  g.fillStyle = "rgba(69,26,3,0.97)"; g.fill();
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
const board = (B: Builder) => B.box(1.7, 2.2, 0.12, M("#fed7aa", 0.6), 0, 1.62, 0, 0.08);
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
function buildEgg() { // sada anda boo + switch sawal
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.ball(0.52, M("#ffffff", 0.6), -0.28, 1.85, 0.3, [0.85, 1.12, 0.7]); // bara anda
  B.ball(0.34, EM("#f59e0b", 0.8), -0.28, 1.68, 0.52, [1, 0.8, 0.5]); // zardi
  smellWaves(B, -0.28, 2.62, 0.4);
  switchPlate(B, 0.55, 1.7, 0.3, 0.95);
  B.ball(0.2, EM("#facc15", 1.1), 0.55, 2.62, 0.36); // sawal roshni
  g.add(B.done()); return g;
}
function buildSpark() { // switch se chingari, KATTA
  const g = new THREE.Group(); const B = new Builder(); board(B);
  switchPlate(B, -0.32, 1.8, 0.28, 1.25);
  for (let i = 0; i < 7; i++) { // chingari kirnein
    const a = (i / 7) * Math.PI * 2 + 0.4;
    B.box(0.5, 0.09, 0.06, EM("#facc15", 1.5), 0.42 + Math.cos(a) * 0.42, 2.05 + Math.sin(a) * 0.42, 0.44, 0.02, [0, 0, a]);
  }
  B.ball(0.24, EM("#fef08a", 1.6), 0.42, 2.05, 0.46);
  slash(B, -0.32, 1.8, 0.52, 1.15); // switch par laal kata
  B.ball(0.3, EM("#f97316", 1.1), 0.5, 1.05, 0.36, [1.3, 0.75, 0.6]); // gas badal neeche
  B.ball(0.24, EM("#fb923c", 1.0), 0.05, 0.92, 0.36, [1.3, 0.7, 0.6]);
  g.add(B.done()); return g;
}
function buildOdorless() { // gas ke saaf bulbule, boo nahi
  const g = new THREE.Group(); const B = new Builder(); board(B);
  for (const [x, y, r] of [[-0.45, 2.3, 0.3], [0.15, 2.55, 0.38], [0.58, 2.15, 0.27], [-0.15, 1.9, 0.24], [0.42, 1.68, 0.2]] as [number, number, number][])
    B.ball(r, EM("#e2e8f0", 0.75), x, y, 0.34, [1, 1, 0.55]);
  B.ball(0.2, M("#FFD9B3", 0.7), -0.42, 1.12, 0.34, [0.8, 1.3, 0.6]); // naak
  slash(B, -0.42, 1.12, 0.5, 0.72);
  B.ball(0.2, M("#ffffff", 0.6), 0.45, 1.12, 0.34, [1.35, 0.75, 0.6]); // aankh
  B.ball(0.09, M("#111827", 0.5), 0.45, 1.12, 0.46);
  slash(B, 0.45, 1.12, 0.52, 0.72);
  g.add(B.done()); return g;
}
function buildMercaptan() { // mercaptan bottle + boo lehren
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.cyl(0.42, 1.25, M("#365314", 0.55), -0.25, 1.72, 0.28, [0, 0, 0], 24); // bottle
  B.cyl(0.2, 0.4, M("#365314", 0.55), -0.25, 2.52, 0.28, [0, 0, 0], 18);
  B.cyl(0.23, 0.18, EM("#dc2626", 0.8), -0.25, 2.78, 0.28, [0, 0, 0], 18); // dhakkan
  B.box(0.68, 0.62, 0.07, EM("#fef9c3", 0.85), -0.25, 1.78, 0.66, 0.04); // label
  smellWaves(B, 0.4, 2.35, 0.42);
  B.ball(0.2, M("#FFD9B3", 0.7), 0.44, 1.45, 0.36, [0.8, 1.3, 0.6]); // naak boo soonghti
  arrow(B, 0.28, 1.95, 0.46, 0.5, "#84cc16", 0.8);
  g.add(B.done());
  const n = numSign("!", 0.5, "#365314", "#d9f99d"); n.position.set(-0.25, 1.78, 0.74); g.add(n);
  return g;
}
function buildWarning() { // bara warning sign kitchen mein
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.box(1.15, 1.15, 0.14, EM("#facc15", 0.85), 0, 2.05, 0.3, 0.06, [0, 0, Math.PI / 4]); // heera sign
  B.box(0.95, 0.95, 0.16, M("#fffbeb", 0.6), 0, 2.05, 0.34, 0.05, [0, 0, Math.PI / 4]);
  B.cyl(0.07, 0.95, M("#64748b", 0.5), 0, 0.95, 0.26, [0, 0, 0], 12); // khamba
  smellWaves(B, -0.55, 2.72, 0.42, "#f59e0b");
  g.add(B.done());
  const n = numSign("!", 0.62, "#b91c1c", "#ffffff"); n.position.set(0, 2.05, 0.5); g.add(n);
  return g;
}
function buildOrder() { // 1 BAHAR darwaza, 2 CALL phone — tartib saaf
  const g = new THREE.Group(); const B = new Builder(); board(B);
  doorProp(B, -0.45, 2.2, 0.24, 0.72, true);
  arrow(B, 0.35, 2.45, 0.44, 0, "#16a34a", 0.95); // bahar teer
  phoneProp(B, 0.24, 1.15, 0.28, 0.82);
  arrow(B, -0.35, 1.35, 0.44, Math.PI, "#f59e0b", 0.8);
  g.add(B.done());
  const n1 = numSign("1", 0.52, "#14532d", "#bbf7d0"); n1.position.set(-0.58, 2.86, 0.4); g.add(n1);
  const n2 = numSign("2", 0.52, "#713f12", "#fde68a"); n2.position.set(0.7, 0.95, 0.4); g.add(n2);
  return g;
}
function buildLeave() { // sab jagao, paidal bahar
  const g = new THREE.Group(); const B = new Builder(); board(B);
  doorProp(B, -0.48, 1.95, 0.22, 0.95, true);
  B.ball(0.19, M("#FFD9B3", 0.7), 0.28, 2.32, 0.4); // ghar wala 1 sar
  B.box(0.34, 0.52, 0.12, M("#dc2626", 0.8), 0.28, 1.9, 0.36, 0.1);
  B.ball(0.17, M("#FFC4A3", 0.7), 0.66, 2.2, 0.4); // ghar wala 2
  B.box(0.3, 0.46, 0.12, M("#0f766e", 0.8), 0.66, 1.82, 0.36, 0.1);
  for (let i = 0; i < 4; i++) // qadam ke nishan bahar ki taraf
    B.ball(0.11, EM("#16a34a", 0.9), -0.35 + i * 0.34, 1.12 - (i % 2) * 0.16, 0.42, [1.5, 0.6, 0.5]);
  arrow(B, 0.32, 1.32, 0.46, -0.12, "#16a34a", 1.0);
  g.add(B.done()); return g;
}
function buildNoSwitch() { // switch + plug dono KATAY
  const g = new THREE.Group(); const B = new Builder(); board(B);
  switchPlate(B, -0.45, 2.15, 0.28, 1.05);
  slash(B, -0.45, 2.15, 0.54, 1.0);
  B.box(0.55, 0.55, 0.16, M("#f8fafc", 0.5), 0.48, 2.2, 0.28, 0.08); // socket
  B.box(0.34, 0.3, 0.22, M("#111827", 0.6), 0.48, 2.2, 0.42, 0.06); // plug ghusa
  B.cyl(0.05, 0.85, M("#111827", 0.6), 0.62, 1.72, 0.4, [0, 0, 0.35], 10); // taar
  slash(B, 0.48, 2.2, 0.6, 0.85);
  switchPlate(B, 0, 1.05, 0.28, 0.9, true); // dusra switch bhi kata (on ho ya off)
  slash(B, 0, 1.05, 0.54, 0.9);
  g.add(B.done()); return g;
}
function buildNoPhoneBell() { // phone andar + doorbell dono KATAY
  const g = new THREE.Group(); const B = new Builder(); board(B);
  phoneProp(B, -0.45, 1.95, 0.28, 1.05, "#fecaca");
  slash(B, -0.45, 1.95, 0.56, 1.05);
  B.cyl(0.3, 0.16, EM("#facc15", 0.95), 0.52, 2.42, 0.36, [Math.PI / 2, 0, 0], 24); // doorbell button
  B.cyl(0.16, 0.2, M("#b45309", 0.6), 0.52, 2.42, 0.42, [Math.PI / 2, 0, 0], 18);
  slash(B, 0.52, 2.42, 0.58, 0.8);
  B.box(0.5, 0.34, 0.1, M("#92400e", 0.7), 0.52, 1.72, 0.32, 0.05); // bell dabba
  B.ball(0.14, EM("#f59e0b", 1.0), 0.52, 1.28, 0.4, [1, 1.15, 0.6]); // ghanti
  slash(B, 0.52, 1.45, 0.56, 0.85);
  g.add(B.done()); return g;
}
function buildNoHunt() { // torch se leak dhoondna KATA, khirki band
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.cyl(0.17, 0.75, M("#334155", 0.55), -0.48, 2.3, 0.34, [0, 0, 0.9], 16); // torch
  B.cyl(0.24, 0.22, EM("#fde68a", 1.1), -0.18, 2.55, 0.38, [0, 0, 0.9], 16);
  slash(B, -0.38, 2.4, 0.56, 0.95);
  B.box(0.85, 1.15, 0.14, M("#1e3a5f", 0.6), 0.42, 1.75, 0.26, 0.06); // band khirki raat
  B.box(0.85, 0.09, 0.08, M("#92400e", 0.7), 0.42, 1.75, 0.36, 0.03);
  B.box(0.09, 1.15, 0.08, M("#92400e", 0.7), 0.42, 1.75, 0.36, 0.03);
  slash(B, 0.42, 1.75, 0.5, 0.95);
  arrow(B, -0.42, 1.18, 0.46, 0, "#16a34a", 0.95); // bahar ki taraf
  g.add(B.done()); return g;
}
function buildKnock() { // haath se khatkhat, bell KATI
  const g = new THREE.Group(); const B = new Builder(); board(B);
  doorProp(B, -0.18, 1.85, 0.22, 1.02);
  B.ball(0.24, M("#FFC4A3", 0.7), 0.42, 2.25, 0.5); // mukka darwaze par
  for (let i = 0; i < 3; i++) // khatkhat lehren
    B.ball(0.1 + i * 0.05, EM("#facc15", 1.0), 0.42, 2.62 + i * 0.02, 0.46, [1.6 + i * 0.5, 0.45, 0.5]);
  B.cyl(0.17, 0.14, EM("#facc15", 0.9), 0.55, 1.55, 0.4, [Math.PI / 2, 0, 0], 20); // bell chhoti
  slash(B, 0.55, 1.55, 0.56, 0.62);
  g.add(B.done()); return g;
}
function buildNoCar() { // garage gaari start KATI, paidal door
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.box(1.45, 1.05, 0.14, M("#78716c", 0.8), 0, 2.32, 0.2, 0.05); // garage darwaza
  for (let i = 0; i < 4; i++) B.box(1.45, 0.07, 0.06, M("#57534e", 0.8), 0, 1.98 + i * 0.24, 0.3, 0.02);
  B.box(1.15, 0.42, 0.4, M("#2563eb", 0.55), 0, 1.62, 0.34, 0.12); // gaari jism
  B.box(0.62, 0.38, 0.36, M("#2563eb", 0.55), -0.05, 1.98, 0.34, 0.1);
  B.box(0.5, 0.28, 0.06, EM("#bae6fd", 0.8), -0.05, 1.99, 0.54, 0.04);
  for (const dx of [-0.38, 0.38]) B.cyl(0.16, 0.14, M("#111827", 0.8), dx, 1.36, 0.5, [Math.PI / 2, 0, 0], 18);
  slash(B, 0, 1.72, 0.62, 1.25); // gaari start kata
  arrow(B, 0.1, 0.92, 0.46, 0, "#16a34a", 1.05); // paidal door teer
  g.add(B.done()); return g;
}
function buildCallOutside() { // BAHAR se bara phone 911, ghar door peeche
  const g = new THREE.Group(); const B = new Builder(); board(B);
  houseProp(B, -0.48, 2.55, 0.2, 0.62); // ghar door chhota oopar-left
  phoneProp(B, 0.38, 1.72, 0.3, 1.18, "#dcfce7");
  for (let i = 0; i < 3; i++)
    B.ball(0.09, EM("#16a34a", 1.0), 0.38, 2.62 + i * 0.16, 0.44, [1.8 + i * 0.7, 0.4, 0.5]); // call lehren
  arrow(B, -0.45, 1.55, 0.46, -0.5, "#16a34a", 0.85); // ghar se door
  g.add(B.done());
  const n = numSign("911", 0.72, "#14532d", "#bbf7d0"); n.position.set(0.38, 1.85, 0.52); g.add(n);
  return g;
}
function buildStayOut() { // responders meter check, clear tak bahar
  const g = new THREE.Group(); const B = new Builder(); board(B);
  houseProp(B, -0.42, 2.5, 0.2, 0.66);
  B.box(1.5, 0.16, 0.07, EM("#facc15", 1.0), 0, 1.98, 0.44, 0.03, [0, 0, -0.1]); // rok patti
  B.box(0.55, 0.75, 0.18, M("#334155", 0.6), 0.42, 1.32, 0.34, 0.08); // gas meter dabba
  B.cyl(0.19, 0.1, EM("#e0f2fe", 0.9), 0.42, 1.48, 0.46, [Math.PI / 2, 0, 0], 24); // gauge
  B.box(0.05, 0.26, 0.05, M("#dc2626", 0.5), 0.48, 1.54, 0.54, 0.02, [0, 0, -0.7]); // sui
  B.ball(0.17, M("#FFD9B3", 0.7), -0.5, 1.42, 0.4); // responder sar topi sath
  B.ball(0.2, EM("#f97316", 0.9), -0.5, 1.56, 0.4, [1.15, 0.55, 0.8]);
  B.box(0.36, 0.5, 0.14, M("#f97316", 0.8), -0.5, 1.02, 0.36, 0.08);
  g.add(B.done()); return g;
}
function buildMassachusetts() { // 2018 asal waqia: gharo ki qatar, beech wala ghar aag mein, bara 131, character door
  const g = new THREE.Group(); const B = new Builder(); board(B);
  const house = (x: number, body: string, roof: string, s = 1) => {
    B.box(0.52 * s, 0.58 * s, 0.3, M(body, 0.85), x, 1.12, 0.24, 0.04); // jism, bunyaad zameen patti par
    B.box(0.42 * s, 0.1 * s, 0.34, M(roof, 0.8), x - 0.16 * s, 1.52, 0.24, 0.03, [0, 0, 0.62]); // dhalaan chhat left
    B.box(0.42 * s, 0.1 * s, 0.34, M(roof, 0.8), x + 0.16 * s, 1.52, 0.24, 0.03, [0, 0, -0.62]); // dhalaan chhat right
    B.box(0.16 * s, 0.3 * s, 0.07, M("#451a03", 0.8), x, 0.98, 0.42, 0.03); // darwaza
    B.box(0.13 * s, 0.13 * s, 0.07, EM("#fde68a", 0.95), x - 0.16 * s, 1.24, 0.42, 0.02); // khirki roshan
    B.box(0.13 * s, 0.13 * s, 0.07, EM("#fde68a", 0.95), x + 0.16 * s, 1.24, 0.42, 0.02);
  };
  house(-0.58, "#fecaca", "#b91c1c"); // qatar pehla ghar
  house(0.58, "#dbeafe", "#1d4ed8");  // qatar aakhri ghar
  house(0, "#451a03", "#7c2d12", 1.12); // beech wala jala hua ghar
  for (const [dx, h, c] of [[-0.22, 0.78, "#f97316"], [0, 1.05, "#dc2626"], [0.22, 0.7, "#f59e0b"]] as [number, number, string][])
    B.ball(0.16, M(c, 0.6), dx, 1.62 + h / 2, 0.34, [0.75, h / 0.32, 0.55]); // aag ki laptein chhat se oopar, gehre rang saaf nazar
  B.ball(0.12, M("#fbbf24", 0.6), 0, 1.78, 0.42, [0.8, 1.6, 0.55]); // andar ki tez lo
  for (const [dx, dy, r] of [[-0.34, 2.72, 0.16], [-0.05, 2.86, 0.2], [0.26, 2.74, 0.14]] as [number, number, number][])
    B.ball(r, M("#57534e", 0.95), dx, dy, 0.28, [1.3, 0.8, 0.6]); // dhuwan badal lapto ke oopar
  B.box(1.6, 0.1, 0.1, M("#78350f", 0.85), 0, 0.8, 0.32, 0.03); // zameen patti, teeno ghar is par jude
  g.add(B.done());
  const n = numSign("131", 0.66, "#7f1d1d", "#fecaca"); n.position.set(0.58, 2.42, 0.52); g.add(n); // bara 131, aag se alag oopar-right
  return g;
}
function buildHiddenLeak() { // boo nahi phir bhi chhupa leak pipe se
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.cyl(0.2, 1.7, M("#64748b", 0.45), -0.42, 1.85, 0.3, [0, 0, 0.12], 18); // pipe khada
  B.cyl(0.26, 0.3, M("#475569", 0.5), -0.5, 2.32, 0.34, [0, 0, 0.12], 18); // jod
  for (const [x, y, r] of [[0.05, 2.42, 0.17], [0.42, 2.6, 0.22], [0.68, 2.32, 0.15], [0.3, 2.18, 0.13]] as [number, number, number][])
    B.ball(r, EM("#e2e8f0", 0.8), x, y, 0.42, [1, 1, 0.55]); // saaf gas bulbule chupke
  B.ball(0.2, M("#FFD9B3", 0.7), 0.45, 1.35, 0.36, [0.8, 1.3, 0.6]); // naak kuch nahi soonghti
  B.box(0.42, 0.1, 0.06, EM("#f59e0b", 1.1), 0.45, 1.02, 0.46, 0.03); // sawal patti
  g.add(B.done());
  const n = numSign("?", 0.52, "#713f12", "#fde68a"); n.position.set(0.02, 1.02, 0.44); g.add(n);
  return g;
}
function buildThreeSigns() { // hiss pipe / murjhaya pauda / mitti bulbule
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.cyl(0.15, 1.15, M("#64748b", 0.45), -0.55, 2.35, 0.3, [0, 0, Math.PI / 2], 16); // pipe leta
  for (let i = 0; i < 3; i++)
    B.ball(0.09, EM("#0284c7", 1.1), -0.1 + i * 0.22, 2.62 + (i % 2) * 0.14, 0.44, [1.5, 0.5, 0.5]); // hiss lehren
  B.cyl(0.2, 0.34, M("#b45309", 0.75), 0.55, 1.98, 0.34, [0, 0, 0], 16); // gamla
  B.cyl(0.045, 0.55, M("#365314", 0.8), 0.55, 2.38, 0.36, [0, 0, 0.45], 8); // murjhaya tana jhuka
  B.ball(0.16, M("#a16207", 0.85), 0.38, 2.58, 0.4, [1.2, 0.6, 0.6]); // murjhaye patte
  B.ball(0.13, M("#854d0e", 0.85), 0.62, 2.5, 0.4, [1.1, 0.55, 0.6]);
  B.ball(0.55, M("#78350f", 0.95), -0.3, 1.02, 0.3, [1.5, 0.55, 0.7]); // mitti dheer
  for (const [x, y, r] of [[-0.62, 1.32, 0.13], [-0.28, 1.42, 0.17], [0.08, 1.3, 0.12]] as [number, number, number][])
    B.ball(r, EM("#bae6fd", 0.95), x, y, 0.46, [1, 1, 0.55]); // bulbule
  B.box(0.5, 0.72, 0.14, M("#475569", 0.6), 0.58, 1.18, 0.32, 0.07); // meter
  B.cyl(0.15, 0.09, EM("#e0f2fe", 0.9), 0.58, 1.32, 0.42, [Math.PI / 2, 0, 0], 20);
  g.add(B.done()); return g;
}
function buildRecap() { // haath ruka / darwaza / phone bahar
  const g = new THREE.Group(); const B = new Builder(); board(B);
  switchPlate(B, -0.52, 2.42, 0.26, 0.78);
  slash(B, -0.52, 2.42, 0.5, 0.78); // chhuo mat
  doorProp(B, 0.45, 2.32, 0.24, 0.66, true); // bahar niklo
  arrow(B, 0.45, 1.78, 0.44, 0, "#16a34a", 0.85);
  phoneProp(B, -0.42, 1.18, 0.3, 0.85, "#dcfce7"); // bahar se call
  houseProp(B, 0.5, 1.12, 0.2, 0.55);
  g.add(B.done());
  const n = numSign("911", 0.52, "#14532d", "#bbf7d0"); n.position.set(-0.42, 1.28, 0.5); g.add(n);
  return g;
}
function buildShare() { // ghar mehfooz + gas stove + share teer
  const g = new THREE.Group(); const B = new Builder(); board(B);
  houseProp(B, -0.3, 2.32, 0.2, 0.95);
  B.box(0.85, 0.72, 0.34, M("#334155", 0.6), 0.42, 1.28, 0.32, 0.07); // gas stove
  for (const dx of [-0.2, 0.2]) B.cyl(0.14, 0.07, M("#111827", 0.6), 0.42 + dx, 1.68, 0.42, [Math.PI / 2, 0, 0], 18);
  B.ball(0.13, EM("#38bdf8", 1.2), 0.22, 1.82, 0.46, [1, 1.25, 0.6]); // neeli lo
  B.ball(0.13, EM("#38bdf8", 1.2), 0.62, 1.82, 0.46, [1, 1.25, 0.6]);
  arrow(B, -0.48, 1.28, 0.46, 0.6, "#16a34a", 0.9); // share teer
  g.add(B.done()); return g;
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
  { handR: [0.55, 1.35, 0.62], handL: [-1.18, 1.85, 0.66], head: { turn: 0.55, tilt: 0.1 }, face: sleepy },  // 0 switch taraf haath, ungli rukti hai dabti nahi
  { handR: [0.7, 1.95, 0.7], handL: [-0.7, 1.95, 0.7], head: { turn: 0.45, tilt: 0.04 }, face: panic },     // 1 STOP dono haath oopar
  { handR: [0.9, 1.85, 0.66], handL: [-0.9, 1.85, 0.66], head: { turn: 0.4, tilt: 0.04 }, face: stern },    // 2 boo nahi sar mana
  { handR: [1.1, 1.8, 0.66], handL: [-0.6, 1.35, 0.62], head: { turn: 0.55, tilt: 0.06 }, face: stern },     // 3 bottle ishara naak sikudti
  { handR: [1.15, 2.0, 0.66], handL: [-0.6, 1.35, 0.62], head: { turn: 0.55, tilt: 0.02 }, face: panic },     // 4 warning sign ishara
  { handR: [1.1, 2.05, 0.66], handL: [-0.65, 1.4, 0.62], head: { turn: 0.5, tilt: 0.02 }, face: stern },     // 5 pehle bahar 1 phir 2
  { handR: [1.15, 1.85, 0.66], handL: [0.45, 1.45, 0.66], head: { turn: 0.6, tilt: 0.02 }, face: panic },    // 6 sab ko bahar ishara
  { handR: [0.62, 1.6, 0.74], handL: [-0.62, 1.6, 0.74], head: { turn: 0.4, tilt: 0.02 }, face: stern },     // 7 haath peeche bandhe switch nahi
  { handR: [0.85, 1.85, 0.66], handL: [-0.85, 1.85, 0.66], head: { turn: 0.4, tilt: 0.04 }, face: stern },   // 8 phone/bell mana
  { handR: [1.05, 1.8, 0.66], handL: [-0.6, 1.35, 0.62], head: { turn: 0.55, tilt: 0.08 }, face: stern },    // 9 dhoondna nahi bahar mudta
  { handR: [1.2, 1.95, 0.7], handL: [-0.55, 1.4, 0.62], head: { turn: 0.6, tilt: 0.05 }, face: panic },      // 10 mukka khatkhat
  { handR: [1.05, 1.75, 0.66], handL: [-0.75, 1.55, 0.62], head: { turn: 0.5, tilt: 0.03 }, face: stern },   // 11 gaari nahi paidal door
  { handR: [0.62, 1.78, 0.74], handL: [-0.5, 1.45, 0.66], head: { turn: 0.45, tilt: 0.05 }, face: calm },    // 12 bahar phone kaan par
  { handR: [1.0, 1.8, 0.66], handL: [-0.6, 1.35, 0.62], head: { turn: 0.5, tilt: 0.04 }, face: calm },       // 13 bahar intezar ishara
  { handR: [0.6, 1.4, 0.62], handL: [-1.12, 1.8, 0.66], head: { turn: 0.55, tilt: 0.1 }, face: panic },     // 14 Massachusetts: door khada, gharo ki taraf ishara, qareeb nahi
  { handR: [0.9, 1.9, 0.66], handL: [-0.85, 1.55, 0.62], head: { turn: 0.5, tilt: 0.08 }, face: stern },     // 15 boo nahi phir bhi khabar
  { handR: [1.12, 1.95, 0.66], handL: [-0.6, 1.35, 0.62], head: { turn: 0.55, tilt: 0.06 }, face: stern },   // 16 teen nishaniyan ishara
  { handR: [1.1, 1.95, 0.66], handL: [-0.65, 1.35, 0.62], head: { turn: 0.5, tilt: 0.02 }, face: smile },    // 17 recap ishara
  { handR: [1.05, 2.0, 0.66], handL: [-0.6, 1.4, 0.62], head: { turn: 0.3, tilt: 0.02 }, face: smile },      // 18 comment/share ishara
];
const BLINKS = [97, 187, 267, 382, 460, 573, 648, 758, 857, 947, 1031, 1120, 1217, 1324, 1420, 1508, 1591, 1687, 1772, 1860, 1966, 2052, 2146, 2224, 2330, 2427, 2519, 2628, 2716, 2824]; // natural blink every 2.5-3.8s (Ali 26 Dec)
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
  if (sc === 0) { pose.handL[0] += Math.sin(t * 2.2) * 0.08 + ease(Math.min(1, q * 1.6)) * 0.2; // haath switch taraf ja kar RUKTA hai
    pose.lean = [0.1, 0]; } // haath switch taraf ja kar RUKTA hai
  if (sc === 1) { pose.hips[0] -= ease(Math.min(1, q * 2)) * 0.06; pose.handR[1] += Math.sin(F * 3.4) * 0.07;
    pose.handL[1] += Math.cos(F * 3.4) * 0.07; } // peeche hatta, haath oopar
  if (sc === 2 || sc === 7 || sc === 8) { pose.handR[0] += Math.sin(F * 2.8) * 0.13; pose.handL[0] -= Math.sin(F * 2.8) * 0.13;
    if (pose.head) pose.head.turn = (pose.head.turn ?? 0) + Math.sin(F * 1.6) * 0.14; } // sar mana, haath nahi lagata
  if (sc === 3) { pose.hips[1] += Math.sin(t * 5.5) * 0.018; } // boo se jhatka
  if (sc === 5 || sc === 16 || sc === 17) { pose.handR[1] += Math.sin(t * 4.4) * 0.09; } // gin kar ishara
  if (sc === 6) { pose.hips[0] += Math.sin(t * 4.6) * 0.045; pose.handR[0] += Math.sin(F * 3.2) * 0.14; } // tez kadam ishara
  if (sc === 10) { pose.handR[0] += Math.abs(Math.sin(F * 2.4)) * 0.2; } // mukka darwaza bajata
  if (sc === 11) { pose.hips[0] += Math.sin(t * 4.2) * 0.04; if (pose.head) pose.head.turn = (pose.head.turn ?? 0) + Math.sin(F * 1.4) * 0.1; }
  if (sc === 12) { pose.handR[1] += Math.sin(t * 3.0) * 0.04; }
  if (sc === 14) { pose.hips[0] -= ease(Math.min(1, q * 1.6)) * 0.05; // door khada, peeche hatta hai
    pose.handR[1] += Math.sin(t * 2.4) * 0.03; if (pose.head) pose.head.tilt = (pose.head.tilt ?? 0) + Math.sin(F * 1.5) * 0.04; }
  if (sc === 15) { if (pose.head) pose.head.tilt = (pose.head.tilt ?? 0) + Math.sin(F * 1.8) * 0.06; } // kaan lagata door se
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
  // horizontal rang-bandiyan topic rang par (gas kitchen: gehra narangi strip, garam amber bandiyan; purple nahi)
  flat(28,0.42,"#c2410c",0,7.95,-3.55);
  flat(28,1.5,"#f59e0b",0,4.9,-3.56,0,0.32);
  flat(28,0.9,"#92400e",0,2.15,-3.56,0,0.3);
  // converging zameen lakeerein subject/vanishing point ki taraf
  for (const sx of [-2.6,-1.3,0,1.3,2.6]) {
    const len=7.5, ang=Math.atan2(-sx,7.5);
    const m=new THREE.Mesh(new THREE.BoxGeometry(0.07,0.02,len),
      new THREE.MeshBasicMaterial({color:"#fef3c7",transparent:true,opacity:0.45,depthWrite:false}));
    m.position.set(sx*0.62,0.015,0.4); m.rotation.y=ang; m.userData.noInk=true; g.add(m);
  }
  // kata hua foreground prop: darwaza kinara neeche-left kinare se kata, bunyaad zameen par, saaya right
  const fg=new THREE.Group(); fg.name="bgFg";
  const door=new THREE.Mesh(new THREE.BoxGeometry(1.05,4.6,0.16),M("#92400e",0.7));
  door.position.set(-2.18,1.95,2.22); fg.add(door);
  const panel=new THREE.Mesh(new THREE.BoxGeometry(0.72,3.7,0.06),M("#b45309",0.75));
  panel.position.set(-2.24,2.05,2.32); fg.add(panel);
  const trim=new THREE.Mesh(new THREE.BoxGeometry(0.12,4.6,0.2),M("#78350f",0.65));
  trim.position.set(-1.68,1.95,2.24); fg.add(trim);
  const knob=new THREE.Mesh(new THREE.SphereGeometry(0.11,18,14),EM("#facc15",0.55));
  knob.position.set(-1.82,1.55,2.38); fg.add(knob);
  const sill=new THREE.Mesh(new THREE.BoxGeometry(1.25,0.16,0.42),M("#78350f",0.8));
  sill.position.set(-2.12,-0.02,2.26); fg.add(sill);
  const sh=new THREE.Mesh(new THREE.CircleGeometry(1.5,28),
    new THREE.MeshBasicMaterial({color:"#451a03",transparent:true,opacity:0.3,depthWrite:false}));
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
    egg: buildEgg(), spark: buildSpark(), odorless: buildOdorless(), mercaptan: buildMercaptan(),
    warning: buildWarning(), order: buildOrder(), leave: buildLeave(), noswitch: buildNoSwitch(),
    nophone: buildNoPhoneBell(), nohunt: buildNoHunt(), knock: buildKnock(), nocar: buildNoCar(),
    call: buildCallOutside(), stayout: buildStayOut(), mass: buildMassachusetts(), hidden: buildHiddenLeak(), signs: buildThreeSigns(),
    recap: buildRecap(), share: buildShare(),
  };
  Object.values(props).forEach((p) => root.add(p));
  const chipAt = (lines2: string[], w: number, accent?: string) => {
    const c = chip(lines2, w, accent); c.position.set(0.1, 5.42, 0.25); root.add(c); return c;
  };
  const chips: Record<string, THREE.Mesh> = {
    spark: chipAt(["ONE SWITCH", "= ONE SPARK"], 3.4, "#fca5a5"),
    odorless: chipAt(["GAS ITSELF", "HAS NO SMELL"], 3.4, "#fca5a5"),
    mercaptan: chipAt(["MERCAPTAN ADDED", "SO LEAKS WARN YOU"], 3.9, "#d9f99d"),
    warning: chipAt(["THAT SMELL", "IS THE WARNING"], 3.5, "#fde047"),
    order: chipAt(["GET OUT FIRST", "CALL SECOND"], 3.5, "#a3e635"),
    leave: chipAt(["WAKE EVERYONE", "LEAVE ON FOOT"], 3.6, "#a3e635"),
    noswitch: chipAt(["NO SWITCHES", "ON OR OFF"], 3.3, "#fca5a5"),
    nophone: chipAt(["NO PHONE INSIDE", "NO DOORBELL"], 3.7, "#fca5a5"),
    nohunt: chipAt(["DON'T HUNT IT", "JUST GET OUT"], 3.5, "#fca5a5"),
    knock: chipAt(["KNOCK BY HAND", "NEVER RING BELL"], 3.7, "#a3e635"),
    nocar: chipAt(["DON'T START THE CAR", "WALK WELL AWAY"], 4.0, "#fca5a5"),
    call: chipAt(["CALL 911", "FROM OUTSIDE"], 3.4, "#a3e635"),
    stayout: chipAt(["STAY OUT", "UNTIL CLEARED"], 3.4, "#fde047"),
    mass: chipAt(["MASSACHUSETTS 2018", "131 STRUCTURES DAMAGED"], 4.1, "#fca5a5"),
    hidden: chipAt(["NO SMELL", "DOESN'T MEAN SAFE"], 3.8, "#fca5a5"),
    signs: chipAt(["HISSING · DEAD PLANTS", "BUBBLING SOIL"], 4.1, "#fde047"),
    recap: chipAt(["TOUCH NOTHING", "GET OUT", "CALL FROM OUTSIDE"], 3.9, "#a3e635"),
    share: chipAt(["SEND THIS TO", "A GAS-STOVE HOME"], 3.8, "#a3e635"),
  };
  const xIcon = icon("x", 1.2); root.add(xIcon);
  const tickIcon = icon("tick", 1.2); root.add(tickIcon);
  const chars = new THREE.Group(); chars.scale.setScalar(D); root.add(chars);
  const PROP_SCENE = ["egg", "spark", "odorless", "mercaptan", "warning", "order", "leave", "noswitch",
    "nophone", "nohunt", "knock", "nocar", "call", "stayout", "mass", "hidden", "signs", "recap", "share"];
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
    show(chips.spark, sc === 1); show(chips.odorless, sc === 2); show(chips.mercaptan, sc === 3);
    show(chips.warning, sc === 4); show(chips.order, sc === 5); show(chips.leave, sc === 6);
    show(chips.noswitch, sc === 7); show(chips.nophone, sc === 8); show(chips.nohunt, sc === 9);
    show(chips.knock, sc === 10); show(chips.nocar, sc === 11); show(chips.call, sc === 12);
    show(chips.stayout, sc === 13); show(chips.mass, sc === 14); show(chips.hidden, sc === 15);
    show(chips.signs, sc === 16); show(chips.recap, sc === 17); show(chips.share, sc === 18);
    const xOn = [1, 2, 7, 8, 9, 11, 15].includes(sc), tickOn = [4, 5, 6, 10, 12, 13, 17, 18].includes(sc);
    xIcon.visible = xOn; tickIcon.visible = tickOn;
    const popS = 1 + Math.sin(t * 4.2) * 0.06;
    xIcon.position.set(-1.62, 4.35, -0.6); xIcon.scale.setScalar(popS * 0.82);
    tickIcon.position.set(-1.62, 4.35, -0.6); tickIcon.scale.setScalar(popS * 0.82);
  };
  return {
    root, chars, apply,
    load: async () => { /* peela ghar hi background hai */ },
    update: (sc: number, cam: THREE.PerspectiveCamera) => {
      const e = L.blend("afternoon", "afternoon", 0);
      e.character.color = "#ffffff"; e.character.ambient = "#fef3c7";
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
const PUNCH: [string, number][] = [["rotten", 0], ["flip", 0], ["Stop", 0], ["spark", 0],
  ["mercaptan", 0], ["warning", 0], ["backwards", 0], ["everyone", 0], ["electrical", 0],
  ["doorbell", 0], ["hunt", 0], ["Knock", 0], ["garage", 0], ["nine", 0], ["responders", 0],
  ["Massachusetts", 0], ["131", 0], ["explosions", 0],
  ["hissing", 0], ["bubbling", 0], ["nothing", 1], ["stove", 0]];
const punchAt = (F: number) => { let v = 0; for (const [w, k] of PUNCH) { const d = F - wf(w, k);
  if (d >= 0 && d < 22) v = Math.max(v, Math.sin(Math.min(1, d / 22) * Math.PI) * 2.2); } return v; };
const camAt = (F: number): Cam => {
  const sc = sceneOf(F), q = sceneQ(F), e = ease(q), c = CAMS[sc];
  const pan = (sc % 2 ? -1 : 1) * 0.2;
  let a: V3 = [c.pos[0] + pan, c.pos[1] + 0.14, c.pos[2] + 0.45];
  let b: V3 = [c.pos[0] - pan * 0.6, c.pos[1] - 0.04, c.pos[2] - 0.32];
  if (sc === 0) { a = [0.32, 3.38, 8.25]; b = [-0.12, 3.24, 7.68]; }
  if (sc === 1 || sc === 7) { a = [0.42, 3.3, 8.35]; b = [0.18, 3.18, 7.8]; } // switch par tez push, haath nahi lagta
  const sway = Math.sin(F * 0.09) * 0.034;
  const tgt: V3 = [c.target[0] + Math.sin(F * 0.065) * 0.03, c.target[1] + Math.sin(F * 0.055) * 0.02, c.target[2]];
  return {
    pos: [mix(a[0], b[0], e) + sway, mix(a[1], b[1], e) + Math.sin(F * 0.11) * 0.024, mix(a[2], b[2], e)],
    target: tgt,
    fov: c.fov + mix(1.1, -1.1, e) - punchAt(F),
  };
};
// hero LEFT bara saaf pajamay mein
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
        <div style={{ fontSize: 84, whiteSpace: "nowrap" }}>ROTTEN EGG SMELL?</div>
        <div style={{ fontSize: 76, whiteSpace: "nowrap" }}><span style={{ color: "#fde047" }}>FLIP THE LIGHT ON?</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#fef3c7" }}>
    <ThreeCanvas width={WIDTH} height={HEIGHT} gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 60, near: 0.05, far: 400 }}>
      <Inner />
    </ThreeCanvas>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 82% 72% at 50% 46%, rgba(0,0,0,0) 58%, rgba(69,26,3,0.35) 100%)", pointerEvents: "none" }} />
    <Hook />
    <Captions />
  </AbsoluteFill>
);

const Root: React.FC = () => (
  <Composition id="ChristmasFilm" component={Film} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);
registerRoot(Root);
