// PaperD Films Survival Week 24 · "Seizure? Never Put Anything in the Mouth." slot 3 Jan 14:00 PKT
// CDC Stay, Safe, Side: munh mein kuch nahi, waqt note lazmi, 5 minute/dobara/saans mushkil/
// chot/paani/pehla seizure = 911. Pura hosh aanay tak khana paani dawa nahi.
// Character FINAL lock: gol face + wahi torso, patli kaali lakir tangen/baazu, chhote haath 0.48,
// hero hari T-shirt LEFT, dost peeli shirt leta hua CENTER, prop FAR RIGHT — mixup bilkul nahi (Ali Bear sabak).
// Background halka sabz kamra (purple nahi), caption Style 8, hook 5s, camera continuously TEZ.
// Seizure harkat izzat se: halki kaanp, mazaaq bilkul nahi.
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
const STARTS = ["He's having a", "Stop That old", "He cannot swallow",
  "The CDC teaches", "Stay with him", "That timer not",
  "Make the area", "Slide something soft", "Loosen anything tight",
  "Do not hold", "You could injure", "When you safely",
  "Point his mouth", "Put nothing in", "Give no food",
  "Now the emergency", "Call if another", "Call if he",
  "Also call if", "Stay Safe Side", "Would you have"].map(seqF);
export const BOUNDS = [0, ...STARTS.slice(1).map((f) => Math.max(1, f - 5)), FRAMES];
const NSC = 21;
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < NSC; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };
const ease = (q: number) => q * q * (3 - 2 * q);

const homeStyle: Style3 = {
  stripeA: "#16a34a", stripeB: "#15803d", bandana: "#14532d", dots: "#dcfce7",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  hat: null,
  hair: { color: "#4a2c14", theta: 1.05, amp: 0.05, spikes: 3, tufts: 1, vol: 0.05 },
  clothes: [
    { t: "plain", color: "#16a34a" },
    { t: "band", s0: 0.3, s1: 0.42, color: "#f8fafc" },
    { t: "band", s0: 0.78, s1: 0.9, color: "#334155" },
  ],
};
const victimStyle: Style3 = {
  stripeA: "#facc15", stripeB: "#eab308", bandana: "#713f12", dots: "#fef9c3",
  skin: "#FFC4A3", skinShade: [0.96, 0.62, 0.48], width: 1.32, size: 1.06,
  hat: null,
  hair: { color: "#1f130c", theta: 0.98, amp: 0.04, spikes: 2, tufts: 0, vol: 0.03 },
  clothes: [
    { t: "plain", color: "#facc15" },
    { t: "band", s0: 0.3, s1: 0.42, color: "#ffffff" },
    { t: "band", s0: 0.78, s1: 0.9, color: "#334155" },
  ],
};

function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// halka sabz kamra: kinaron par khirki/sofa ki jhalak, darmiyan saaf
const wallTex = tex(1024, 1024, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 1024);
  gr.addColorStop(0, "#dcfce7"); gr.addColorStop(0.55, "#bbf7d0"); gr.addColorStop(1, "#86efac");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  const win = (x: number) => {
    g.fillStyle = "#166534"; g.beginPath(); g.roundRect(x, 130, 190, 330, 26); g.fill();
    g.fillStyle = "#bae6fd"; g.beginPath(); g.roundRect(x + 18, 148, 154, 294, 18); g.fill();
    g.strokeStyle = "#166534"; g.lineWidth = 12;
    g.beginPath(); g.moveTo(x + 95, 148); g.lineTo(x + 95, 442); g.moveTo(x + 18, 295); g.lineTo(x + 172, 295); g.stroke();
    g.fillStyle = "rgba(255,255,255,0.8)"; g.beginPath(); g.ellipse(x + 62, 205, 34, 16, 0, 0, 7); g.fill();
  };
  win(36); win(798);
  g.fillStyle = "#14532d"; g.beginPath(); g.roundRect(382, 92, 260, 120, 20); g.fill();
  g.fillStyle = "#dcfce7"; g.textAlign = "center"; g.font = "900 50px Arial"; g.fillText("FIRST AID", 512, 152);
  g.fillRect(432, 172, 160, 10);
  g.fillStyle = "#15803d"; g.beginPath(); g.roundRect(56, 690, 300, 150, 34); g.fill();
  g.beginPath(); g.roundRect(668, 690, 300, 150, 34); g.fill();
  g.fillStyle = "rgba(21,101,52,0.5)"; g.fillRect(0, 800, 1024, 14);
});
const floorTex = tex(1024, 512, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, "#b45309"); gr.addColorStop(0.5, "#92400e"); gr.addColorStop(1, "#78350f");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
  g.strokeStyle = "rgba(69,26,3,0.65)"; g.lineWidth = 7;
  for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(0, 40 + i * 72); g.lineTo(1024, 20 + i * 72); g.stroke(); }
  g.fillStyle = "rgba(254,243,199,0.22)";
  for (let i = 0; i < 80; i++) { g.beginPath(); g.ellipse((i * 173) % 1024, (i * 97) % 460, 26, 6, 0, 0, 7); g.fill(); }
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(2, 1);
const chipTex = (lines: string[], accent = "#fde047") => tex(640, 320, (g) => {
  g.clearRect(0, 0, 640, 320);
  g.beginPath(); g.roundRect(14, 14, 612, 292, 46);
  g.fillStyle = "rgba(5,46,22,0.97)"; g.fill();
  g.lineWidth = 12; g.strokeStyle = "#dc2626"; g.stroke();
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

/* ---------- props: hero LEFT, dost CENTER leta, prop FAR RIGHT, faasla saaf ---------- */
function buildSpoon() { // bara chamach
  const g = new THREE.Group(); const B = new Builder();
  B.ball(0.52, M("#cbd5e1", 0.35), 0, 2.35, 0, [0.78, 1.15, 0.32]);
  B.ball(0.4, M("#94a3b8", 0.4), 0, 2.38, 0.1, [0.72, 1.05, 0.3]);
  B.box(0.2, 1.7, 0.1, M("#cbd5e1", 0.35), 0, 1.15, 0, 0.08);
  g.add(B.done()); return g;
}
function buildTooth() { // bara daant crack
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.55, 2.2, 0.12, M("#fff7ed", 0.6), 0, 1.62, 0, 0.08);
  B.ball(0.62, M("#ffffff", 0.5), 0, 2.05, 0.14, [1, 0.95, 0.55]);
  B.cyl(0.2, 0.85, M("#ffffff", 0.5), -0.3, 1.35, 0.14, [0,0,0.18], 14);
  B.cyl(0.2, 0.85, M("#ffffff", 0.5), 0.3, 1.35, 0.14, [0,0,-0.18], 14);
  B.box(0.09, 0.95, 0.06, EM("#dc2626", 1.1), 0.05, 1.95, 0.42, 0.02, [0,0,0.35]); // crack
  B.box(0.09, 0.55, 0.06, EM("#dc2626", 1.1), -0.16, 1.62, 0.42, 0.02, [0,0,-0.5]);
  g.add(B.done()); return g;
}
function buildTongue() { // zuban myth board
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.6, 2.2, 0.12, M("#fff7ed", 0.6), 0, 1.62, 0, 0.08);
  B.ball(0.55, M("#FFC4A3", 0.7), 0, 2.25, 0.14); // chehra
  B.ball(0.34, EM("#f472b6", 0.75), 0, 1.95, 0.3, [1, 0.62, 0.5]); // zuban bahar mehfooz
  B.box(0.72, 0.16, 0.06, M("#ffffff", 0.6), 0, 2.12, 0.34, 0.03); // daant
  B.box(1.15, 0.34, 0.06, EM("#dc2626", 0.9), 0, 1.18, 0.18, 0.04, [0,0,-0.16]); // myth stamp patti
  g.add(B.done()); return g;
}
function buildTimerPhone() { // bara timer phone 00:00
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.15, 2.15, 0.14, M("#111827", 0.45), 0, 1.5, 0, 0.14);
  B.box(0.94, 1.8, 0.05, EM("#052e16", 0.75), 0, 1.52, 0.09, 0.06);
  for (const [x, y] of [[-0.28, 1.85], [0.28, 1.85], [-0.28, 1.28], [0.28, 1.28]] as [number, number][])
    B.ball(0.17, EM("#4ade80", 1.2), x, y, 0.15, [1, 1, 0.45]); // 00:00 ke gole
  B.ball(0.07, EM("#ffffff", 1.2), 0, 1.72, 0.15);
  B.ball(0.07, EM("#ffffff", 1.2), 0, 1.42, 0.15);
  B.cyl(0.2, 0.08, EM("#dc2626", 1.1), 0, 0.78, 0.14, [Math.PI/2,0,0], 18); // start button
  g.add(B.done()); return g;
}
function buildClock() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.85, 0.16, M("#f8fafc", 0.55), 0, 1.85, 0, [Math.PI/2,0,0], 28);
  B.cyl(0.72, 0.18, M("#fef3c7", 0.55), 0, 1.85, 0.02, [Math.PI/2,0,0], 28);
  B.box(0.09, 0.62, 0.06, EM("#dc2626", 0.9), 0.18, 2.05, 0.16, 0.02, [0,0,-0.6]);
  B.box(0.08, 0.45, 0.06, M("#111827", 0.6), -0.14, 1.98, 0.16, 0.02, [0,0,0.7]);
  B.ball(0.12, M("#111827", 0.6), 0, 1.85, 0.18);
  B.box(0.2, 0.8, 0.2, M("#166534", 0.7), 0, 0.55, 0, 0.04);
  g.add(B.done()); return g;
}
function buildObjects() { // kursi + glass + tez cheez, door sarakti hui
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.05, 0.16, 0.85, M("#92400e", 0.75), -0.25, 0.95, 0, 0.05);
  B.box(1.05, 1.35, 0.15, M("#b45309", 0.75), -0.25, 1.72, -0.38, 0.05);
  for (const x of [-0.65, 0.15]) for (const z of [-0.3, 0.3])
    B.cyl(0.06, 0.95, M("#78350f", 0.8), x, 0.48, z, [0,0,0], 10);
  B.cyl(0.24, 0.62, EM("#7dd3fc", 0.55), 0.62, 1.35, 0.1, [0,0,0], 16); // glass
  B.box(0.1, 0.85, 0.05, M("#cbd5e1", 0.4), 0.68, 0.72, 0.15, 0.02, [0,0,0.5]); // tez cheez
  B.box(0.14, 0.4, 0.07, M("#111827", 0.6), 0.42, 0.42, 0.15, 0.03, [0,0,0.5]);
  g.add(B.done()); return g;
}
function buildJacket() { // mudi hui naram jacket
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.7, 0.62, 1.0, M("#2563eb", 0.8), 0, 1.05, 0, 0.22);
  B.box(1.45, 0.5, 0.9, M("#3b82f6", 0.8), 0, 1.5, 0, 0.2);
  B.box(0.5, 0.18, 0.06, M("#f8fafc", 0.65), 0, 1.52, 0.48, 0.04); // zip patti
  B.cyl(0.07, 0.7, M("#64748b", 0.6), 0, 0.4, 0, [0,0,0], 10);
  g.add(B.done()); return g;
}
function buildGlasses() { // bara chashma + dheela collar
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.6, 2.1, 0.12, M("#fff7ed", 0.6), 0, 1.6, 0, 0.08);
  B.cyl(0.34, 0.08, M("#111827", 0.5), -0.38, 2.15, 0.16, [Math.PI/2,0,0], 22);
  B.cyl(0.34, 0.08, M("#111827", 0.5), 0.38, 2.15, 0.16, [Math.PI/2,0,0], 22);
  B.cyl(0.27, 0.09, EM("#bae6fd", 0.65), -0.38, 2.15, 0.17, [Math.PI/2,0,0], 22);
  B.cyl(0.27, 0.09, EM("#bae6fd", 0.65), 0.38, 2.15, 0.17, [Math.PI/2,0,0], 22);
  B.box(0.24, 0.09, 0.06, M("#111827", 0.5), 0, 2.28, 0.18, 0.02);
  B.cyl(0.42, 0.55, M("#facc15", 0.75), 0, 1.15, 0.14, [0,0,0], 18); // gardan collar dheela
  B.box(0.7, 0.14, 0.06, EM("#16a34a", 0.9), 0, 1.42, 0.3, 0.03, [0,0,0.12]);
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
function buildSideBoard() { // karwat teer board
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.65, 2.1, 0.12, M("#fff7ed", 0.6), 0, 1.6, 0, 0.08);
  B.ball(0.36, M("#FFC4A3", 0.7), -0.25, 2.15, 0.16); // sar karwat
  B.box(0.95, 0.5, 0.1, M("#facc15", 0.75), 0.05, 1.55, 0.16, 0.18, [0,0,-0.25]); // jism karwat
  B.box(0.85, 0.2, 0.08, EM("#16a34a", 1.0), 0.1, 1.02, 0.2, 0.05, [0,0,-0.35]); // teer
  B.box(0.4, 0.18, 0.08, EM("#16a34a", 1.0), 0.48, 0.88, 0.2, 0.04, [0,0,0.7]);
  g.add(B.done()); return g;
}
function buildAirway() { // saans ki neeli lehar, rasta saaf
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.65, 2.15, 0.12, M("#fff7ed", 0.6), 0, 1.62, 0, 0.08);
  B.ball(0.4, M("#FFC4A3", 0.7), -0.4, 2.2, 0.16);
  B.ball(0.2, EM("#f472b6", 0.7), -0.18, 2.02, 0.28, [1, 0.6, 0.5]); // munh neeche taraf
  for (let i = 0; i < 3; i++)
    B.ball(0.2 - i * 0.035, EM("#38bdf8", 1.0), 0.18 + i * 0.34, 1.78 - i * 0.3, 0.22, [1.35, 0.55, 0.5]); // saans lehar
  B.box(1.15, 0.16, 0.06, M("#a16207", 0.75), 0, 0.92, 0.16, 0.03); // zameen lakeer
  g.add(B.done()); return g;
}
function buildNothing() { // chamach + wallet + ungli, teenon mana
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.75, 2.2, 0.12, M("#fff7ed", 0.6), 0, 1.62, 0, 0.08);
  B.ball(0.3, M("#cbd5e1", 0.35), -0.52, 2.25, 0.16, [0.78, 1.1, 0.35]); // chamach
  B.box(0.13, 0.85, 0.07, M("#cbd5e1", 0.35), -0.52, 1.62, 0.16, 0.04);
  B.box(0.62, 0.48, 0.12, M("#92400e", 0.7), 0.42, 2.2, 0.16, 0.07); // wallet
  B.box(0.5, 0.1, 0.05, M("#fde68a", 0.65), 0.42, 2.2, 0.24, 0.02);
  B.cyl(0.13, 0.85, M("#FFD9B3", 0.7), 0.05, 1.35, 0.16, [0,0,0.25], 12); // ungli
  B.ball(0.15, M("#FFD9B3", 0.7), -0.06, 1.78, 0.16);
  for (const [x, y] of [[-0.52, 2.05], [0.42, 2.2], [0.05, 1.4]] as [number, number][]) {
    B.box(0.5, 0.11, 0.05, EM("#dc2626", 1.15), x, y, 0.34, 0.02, [0,0,0.78]);
    B.box(0.5, 0.11, 0.05, EM("#dc2626", 1.15), x, y, 0.34, 0.02, [0,0,-0.78]);
  }
  g.add(B.done()); return g;
}
function buildFood() { // glass + khana + dawa, abhi nahi
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.3, 0.85, EM("#7dd3fc", 0.6), -0.5, 1.55, 0.1, [0,0,0], 16); // paani glass
  B.ball(0.42, M("#f8fafc", 0.6), 0.38, 1.95, 0.1, [1, 0.55, 0.7]); // khana plate
  B.ball(0.3, M("#f59e0b", 0.7), 0.38, 2.05, 0.12, [1, 0.6, 0.7]);
  B.cyl(0.2, 0.62, EM("#f472b6", 0.8), 0.45, 1.15, 0.12, [0,0,0.9], 14); // dawa goli
  B.cyl(0.2, 0.3, M("#ffffff", 0.6), 0.72, 1.02, 0.12, [0,0,0.9], 14);
  B.box(1.5, 0.14, 0.7, M("#92400e", 0.75), 0, 0.92, 0, 0.04); // tray
  B.cyl(0.07, 0.85, M("#64748b", 0.6), 0, 0.45, 0, [0,0,0], 10);
  g.add(B.done()); return g;
}
function buildPhone911() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.05, 2.0, 0.14, M("#111827", 0.45), 0, 1.45, 0, 0.13);
  B.box(0.86, 1.65, 0.05, EM("#dc2626", 0.85), 0, 1.48, 0.09, 0.05);
  B.ball(0.2, EM("#ffffff", 1.15), 0, 1.98, 0.14);
  B.box(0.58, 0.14, 0.05, M("#ffffff", 0.6), 0, 1.5, 0.13, 0.03);
  B.box(0.44, 0.14, 0.05, M("#ffffff", 0.6), 0, 1.22, 0.13, 0.03);
  B.ball(0.16, EM("#facc15", 1.2), 0, 0.82, 0.14);
  g.add(B.done()); return g;
}
function buildSecond() { // dusri lehar + tang saans
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.65, 2.15, 0.12, M("#fff7ed", 0.6), 0, 1.62, 0, 0.08);
  for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++)
    B.ball(0.17, EM(r ? "#dc2626" : "#f59e0b", 1.0), -0.55 + i * 0.37, 2.25 - r * 0.55 + (i % 2 ? 0.14 : -0.1), 0.2, [1.2, 0.7, 0.5]);
  B.cyl(0.24, 0.85, M("#fda4af", 0.65), -0.3, 1.12, 0.16, [0,0,0], 16); // tang saans naali
  B.cyl(0.1, 0.87, M("#7f1d1d", 0.6), -0.3, 1.12, 0.22, [0,0,0], 12);
  B.ball(0.3, M("#FFC4A3", 0.7), 0.42, 1.18, 0.16); // na jagna chehra
  B.box(0.34, 0.08, 0.05, M("#111827", 0.6), 0.42, 1.24, 0.42, 0.02); // band aankh
  g.add(B.done()); return g;
}
function buildIcons() { // chot bandage + paani + pehla nishan
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.75, 2.2, 0.12, M("#fff7ed", 0.6), 0, 1.62, 0, 0.08);
  B.box(0.85, 0.34, 0.08, M("#fde68a", 0.7), -0.42, 2.28, 0.18, 0.08, [0,0,0.4]); // bandage
  B.box(0.3, 0.3, 0.06, M("#ffffff", 0.65), -0.42, 2.28, 0.24, 0.04, [0,0,0.4]);
  for (let i = 0; i < 3; i++)
    B.ball(0.2, EM("#38bdf8", 0.95), 0.18 + i * 0.3, 2.28 + (i % 2 ? 0.1 : -0.06), 0.2, [1.3, 0.55, 0.5]); // paani lehar
  B.ball(0.42, EM("#facc15", 1.0), 0, 1.42, 0.18, [1, 1, 0.45]); // pehla nishan gola
  B.box(0.16, 0.55, 0.06, M("#111827", 0.6), 0, 1.42, 0.38, 0.03);
  g.add(B.done()); return g;
}
function buildPregDiabetes() { // pregnant silhouette + diabetes meter, dono par phone ishara
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.75, 2.2, 0.12, M("#fff7ed", 0.6), 0, 1.62, 0, 0.08);
  B.ball(0.3, M("#f9a8d4", 0.6), -0.45, 2.32, 0.18, [1, 1, 0.5]); // sar
  B.ball(0.52, M("#ec4899", 0.6), -0.45, 1.68, 0.18, [0.85, 1.15, 0.5]); // jism
  B.ball(0.34, M("#fbcfe8", 0.6), -0.28, 1.6, 0.34, [1, 1, 0.6]); // pait (pregnant)
  B.box(0.62, 0.95, 0.14, M("#1e3a8a", 0.55), 0.48, 1.95, 0.2, 0.06); // glucose meter
  B.box(0.44, 0.3, 0.05, EM("#7dd3fc", 0.95), 0.48, 2.18, 0.3, 0.03); // meter screen
  B.ball(0.13, EM("#ef4444", 1.0), 0.48, 1.72, 0.32, [0.8, 1.15, 0.6]); // khoon ka qatra
  B.box(0.16, 0.5, 0.06, M("#111827", 0.6), 0.48, 1.28, 0.3, 0.03); // test strip
  g.add(B.done()); return g;
}
function buildMat() { // leta dost ke neeche saaf mat + takiya
  const g = new THREE.Group(); const B = new Builder();
  B.box(2.6, 0.22, 1.05, M("#22c55e", 0.7), 0, 0.42, 0, 0.09);
  B.box(0.62, 0.3, 0.82, M("#f8fafc", 0.65), 0.92, 0.62, 0, 0.1); // takiya sar taraf
  g.add(B.done()); return g;
}

const F_ = (p: Partial<Face>): Face => ({ eyes: "O", mouth: "line", brows: { ang: 0.05, height: 0.01 }, ...p });
const panic = F_({ mouth: "o", mouthOpen: 0.85, brows: { ang: -0.32, height: 0.09 } });
const smile = F_({ mouth: "smile", mouthOpen: 0.7, brows: { ang: 0.1, height: 0.03 } });
const stern = F_({ mouth: "teeth", brows: { ang: 0.34, height: -0.02 } });
const calm = F_({ mouth: "smile", mouthOpen: 0.35, brows: { ang: 0.06, height: 0.02 } });
const standFeet = { footR: { p: [-0.35, -1.18, 0.08] as V3, heading: 0 }, footL: { p: [0.35, -1.18, 0.08] as V3, heading: 0 } };
const HPOSES: Partial<Pose3>[] = Array.from({ length: NSC }, (_, i) => ({
  handR: [1.2, 1.65, 0.62] as V3, handL: [-0.85, 1.2, 0.6] as V3,
  head: { turn: 0.45, tilt: 0.06 },
  face: [0, 1, 9, 15, 16, 17, 18].includes(i) ? panic : [3, 13, 19].includes(i) ? stern : calm,
}));
HPOSES[1] = { handR: [0.9, 1.9, 0.66], handL: [-0.9, 1.9, 0.66], head: { turn: 0.35, tilt: 0.05 }, face: stern }; // ruk jao
HPOSES[9] = { handR: [0.9, 1.9, 0.66], handL: [-0.9, 1.9, 0.66], head: { turn: 0.35, tilt: 0.05 }, face: stern }; // pakdo mat
HPOSES[13] = { handR: [0.9, 1.9, 0.66], handL: [-0.9, 1.9, 0.66], head: { turn: 0.35, tilt: 0.05 }, face: stern }; // kuch nahi
HPOSES[15] = { handR: [0.55, 2.0, 0.66], handL: [-0.7, 1.25, 0.6], head: { turn: 0.3, tilt: 0.06 }, face: panic }; // 911
const VPOSES: Partial<Pose3>[] = Array.from({ length: NSC }, () => ({
  handR: [0.8, 1.05, 0.55] as V3, handL: [-0.8, 1.05, 0.55] as V3,
  head: { turn: -0.2, tilt: 0.18 }, face: panic,
}));
VPOSES[19] = { handR: [0.8, 1.25, 0.55], handL: [-0.8, 1.25, 0.55], head: { turn: -0.2, tilt: 0.1 }, face: calm };
VPOSES[20] = { handR: [0.85, 1.4, 0.55], handL: [-0.85, 1.4, 0.55], head: { turn: -0.2, tilt: 0.06 }, face: smile };
const BLINKS = [107, 202, 292, 373, 472, 573, 678, 778, 859, 935, 1046, 1150, 1244, 1343, 1448, 1543, 1650, 1756, 1869, 1948, 2043, 2141, 2232, 2319, 2423, 2520, 2625, 2710, 2815, 2910]; // natural blink every 2.5-3.8s (Ali 26 Dec)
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
  if ([0, 3, 4, 11, 18, 19].includes(sc)) { pose.handR[0] += Math.sin(t * 4.6) * 0.14; pose.lean = [0.08, 0]; }
  if ([1, 9, 13].includes(sc)) { pose.handR[0] += Math.sin(F * 2.8) * 0.16; pose.handL[0] -= Math.sin(F * 2.8) * 0.16; }
  if (sc === 15) { pose.handR = [0.55 + Math.sin(t * 5.2) * 0.05, 2.0, 0.66]; }
  if (sc === 19) { pose.handR[0] = 1.2 + Math.sin(F * 2.2) * 0.2; pose.handR[1] = 1.7 + Math.cos(F * 2.2) * 0.1; }
  if (sc === 20) { pose.handR[0] = 1.0 + Math.sin(F * 2.2) * 0.2; pose.handR[1] = 1.9 + Math.cos(F * 2.2) * 0.08;
    pose.hips[1] += Math.abs(Math.sin(t * 3.6)) * 0.045; }
  return pose;
}
function victimPose(sc: number, F: number): Pose3 {
  const t = F / FPS;
  const pose: Pose3 = JSON.parse(JSON.stringify({ hips: [0, 0, 0], turn: 0, ...standFeet, face: panic, ...VPOSES[sc] }));
  // halki izzat wali kaanp, mazaaq nahi; aakhir mein shaant
  const amp = sc >= 19 ? 0.008 : 0.028;
  pose.hips[0] += Math.sin(t * 9.0) * amp;
  pose.hips[1] += Math.sin(t * 11.0) * amp * 0.7 + Math.sin(t * 2.4) * 0.014; // saans
  if (pose.head) { pose.head.tilt = (pose.head.tilt ?? 0) + Math.sin(t * 8.0) * amp * 0.8;
    pose.head.turn = (pose.head.turn ?? 0) + Math.sin(t * 1.3) * 0.04; }
  pose.handR[1] += Math.sin(F * 2.4) * 0.018; pose.handL[1] += Math.cos(F * 2.4) * 0.018;
  pose.face.blink = Math.max(pose.face.blink ?? 0, blinkAt(F + 90, BLINKS));
  pose.face.eyesY = Math.sin(t * 0.8) * 0.014;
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
  // horizontal rang-bandiyan topic rang par (kamra: gehri sabz strip, halki sabz bandiyan), purple nahi
  flat(28, 0.42, "#166534", 0, 7.95, -3.55);
  flat(28, 1.5, "#22c55e", 0, 4.9, -3.56, 0, 0.25);
  flat(28, 0.9, "#14532d", 0, 2.15, -3.56, 0, 0.2);
  // converging zameen lakeerein subject/vanishing point ki taraf
  for (const sx of [-2.6, -1.3, 0, 1.3, 2.6]) {
    const len = 7.5, ang = Math.atan2(-sx, 7.5);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.02, len),
      new THREE.MeshBasicMaterial({ color: "#fde68a", transparent: true, opacity: 0.45, depthWrite: false }));
    m.position.set(sx * 0.62, 0.015, 0.4); m.rotation.y = ang; m.userData.noInk = true; g.add(m);
  }
  // kata foreground: farsh kinara (rug) neeche-left se kata + sofa kinara, saaya right
  const fg = new THREE.Group(); fg.name = "bgFg";
  fg.add(shadow(-2.15, 2.5, 1.35, "#14532d", 0.3));
  fg.add(box(2.0, 0.62, 0.85, "#15803d", -2.85, 0.34, 2.36, 0.02));   // sofa seat kata
  fg.add(box(2.0, 0.85, 0.3, "#166534", -3.15, 0.78, 2.22, 0.02));    // sofa back kata
  fg.add(box(0.5, 0.9, 0.9, "#14532d", -1.98, 0.5, 2.38));            // armrest
  for (const px of [-3.3, -2.05]) fg.add(box(0.16, 0.3, 0.16, "#451a03", px, -0.02, 2.42)); // tangen zameen par
  // rug/farsh kinara: zameen se juda hua, border patti ke sath, caption se neeche
  fg.add(box(3.6, 0.06, 1.25, "#166534", -2.15, 0.03, 2.85, 0, 0.16));
  fg.add(box(3.6, 0.075, 0.14, "#fef3c7", -2.15, 0.035, 2.32, 0, 0.16));
  // dusra kata prop right kinare: floor lamp, base zameen par
  fg.add(shadow(2.1, 2.45, 0.6, "#14532d", 0.28));
  fg.add(cyl(0.05, 0.05, 1.35, "#334155", 1.95, 0.62, 2.25));
  fg.add(cyl(0.3, 0.36, 0.08, "#1e293b", 1.95, -0.02, 2.27));
  const lampShade = cyl(0.3, 0.42, 0.5, "#facc15", 1.95, 1.42, 2.25); fg.add(lampShade);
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
  const spoon = buildSpoon(); root.add(spoon);
  const tooth = buildTooth(); root.add(tooth);
  const tongue = buildTongue(); root.add(tongue);
  const timer = buildTimerPhone(); root.add(timer);
  const clock = buildClock(); root.add(clock);
  const objects = buildObjects(); root.add(objects);
  const jacket = buildJacket(); root.add(jacket);
  const glasses = buildGlasses(); root.add(glasses);
  const warn = buildWarning(); root.add(warn);
  const side = buildSideBoard(); root.add(side);
  const airway = buildAirway(); root.add(airway);
  const nothing = buildNothing(); root.add(nothing);
  const food = buildFood(); root.add(food);
  const phone = buildPhone911(); root.add(phone);
  const second = buildSecond(); root.add(second);
  const icons = buildIcons(); root.add(icons);
  const preg = buildPregDiabetes(); root.add(preg);
  const mat = buildMat(); root.add(mat);
  const chipAt = (lines2: string[], w: number, accent?: string) => {
    const c = chip(lines2, w, accent); c.position.set(0.1, 5.42, 0.25); root.add(c); return c;
  };
  const chips: Record<string, THREE.Mesh> = {
    teeth: chipAt(["TEETH OR JAW", "CAN BREAK"], 3.3, "#fca5a5"),
    myth: chipAt(["CAN'T SWALLOW", "TONGUE = MYTH"], 3.5, "#fca5a5"),
    three: chipAt(["STAY · SAFE · SIDE", "CDC THREE WORDS"], 3.7, "#a3e635"),
    timing: chipAt(["START TIMING", "RIGHT AWAY"], 3.3, "#a3e635"),
    decides: chipAt(["TIME DECIDES", "EMERGENCY?"], 3.3, "#fde047"),
    objects: chipAt(["MOVE HARD / SHARP", "THINGS AWAY"], 3.6, "#7dd3fc"),
    soft: chipAt(["SOFT + FLAT", "UNDER HIS HEAD"], 3.5, "#7dd3fc"),
    glasses: chipAt(["LOOSEN NECK", "REMOVE GLASSES"], 3.5, "#7dd3fc"),
    hold: chipAt(["DON'T HOLD", "HIM DOWN"], 3.1, "#fca5a5"),
    injure: chipAt(["YOU COULD", "INJURE BOTH"], 3.2, "#fca5a5"),
    turn: chipAt(["TURN GENTLY", "ONTO HIS SIDE"], 3.5, "#a3e635"),
    mouth: chipAt(["MOUTH TOWARD", "THE GROUND"], 3.4, "#7dd3fc"),
    nothing: chipAt(["NOTHING IN", "HIS MOUTH"], 3.2, "#fca5a5"),
    food: chipAt(["NO FOOD / WATER", "MEDICINE YET"], 3.6, "#fca5a5"),
    five: chipAt(["OVER 5 MINUTES?", "CALL 911"], 3.5, "#fca5a5"),
    another: chipAt(["ANOTHER? BREATHING", "OR WAKING HARD"], 3.7, "#fca5a5"),
    icons: chipAt(["INJURED · WATER", "OR FIRST? CALL"], 3.6, "#fca5a5"),
    preg: chipAt(["PREGNANT? DIABETES?", "CALL 911 TOO"], 3.7, "#fca5a5"),
    recap: chipAt(["STAY · SAFE · SIDE", "TIME EVERY SECOND"], 3.7, "#a3e635"),
    question: chipAt(["REACHED FOR SPOON?", "TELL ME BELOW"], 3.7, "#fde047"),
  };
  const xIcon = icon("x", 1.2); root.add(xIcon);
  const tickIcon = icon("tick", 1.2); root.add(tickIcon);
  const chars = new THREE.Group(); chars.scale.setScalar(D); root.add(chars);
  const apply = (sc: number, F: number) => {
    const t = F / FPS;
    const place = (g: THREE.Group, on: boolean, x: number, y: number, z: number, s: number) => {
      g.visible = on; if (on) { g.scale.setScalar(s); g.position.set(x, y, z); }
    };
    place(spoon, [0, 20].includes(sc), 2.3, 0.45, -0.65, 0.95);
    if (spoon.visible) spoon.rotation.z = Math.sin(t * 3.4) * 0.04;
    place(tooth, sc === 1, 2.25, 0.45, -0.75, 0.88);
    place(tongue, sc === 2, 2.25, 0.45, -0.75, 0.88);
    place(timer, [3, 4, 19].includes(sc), 2.28, 0.42, -0.6, sc === 3 ? 0.8 : 0.95);
    if (timer.visible) timer.rotation.z = Math.sin(t * 4.0) * 0.025;
    place(clock, sc === 5, 2.25, 0.55, -0.9, 0.85);
    if (clock.visible) clock.rotation.z = Math.sin(t * 6.0) * 0.05;
    place(objects, sc === 6, 2.2, 0.35, -0.75, 1.12);
    place(jacket, sc === 7, 2.28, 0.55, -0.65, 0.92);
    place(glasses, sc === 8, 2.25, 0.45, -0.75, 0.88);
    place(warn, [9, 10].includes(sc), 2.3, 0.45, -0.7, 0.82);
    if (warn.visible) warn.rotation.z = Math.sin(t * 4.0) * 0.03;
    place(side, sc === 11, 2.25, 0.45, -0.75, 0.88);
    place(airway, sc === 12, 2.25, 0.45, -0.75, 0.88);
    place(nothing, sc === 13, 2.25, 0.45, -0.75, 0.88);
    place(food, sc === 14, 2.22, 0.42, -0.65, 1.14);
    place(phone, sc === 15, 2.28, 0.45, -0.6, 0.95);
    if (phone.visible) phone.rotation.z = Math.sin(t * 7.0) * 0.03;
    place(second, sc === 16, 2.25, 0.45, -0.75, 0.88);
    place(icons, sc === 17, 2.25, 0.45, -0.75, 0.88);
    place(preg, sc === 18, 2.25, 0.45, -0.75, 0.88);
    place(mat, true, 0.85, 0.08, 0.3, 0.95);
    const show = (c: THREE.Mesh, on: boolean) => { c.visible = on;
      if (on) c.scale.setScalar(0.94 + Math.sin(t * 3.6) * 0.035); };
    show(chips.teeth, sc === 1); show(chips.myth, sc === 2); show(chips.three, sc === 3);
    show(chips.timing, sc === 4); show(chips.decides, sc === 5); show(chips.objects, sc === 6);
    show(chips.soft, sc === 7); show(chips.glasses, sc === 8); show(chips.hold, sc === 9);
    show(chips.injure, sc === 10); show(chips.turn, sc === 11); show(chips.mouth, sc === 12);
    show(chips.nothing, sc === 13); show(chips.food, sc === 14); show(chips.five, sc === 15);
    show(chips.another, sc === 16); show(chips.icons, sc === 17); show(chips.preg, sc === 18);
    show(chips.recap, sc === 19); show(chips.question, sc === 20);
    const xOn = [1, 9, 13, 14].includes(sc), tickOn = [3, 4, 11, 19].includes(sc);
    xIcon.visible = xOn; tickIcon.visible = tickOn;
    const popS = 1 + Math.sin(t * 4.2) * 0.06;
    xIcon.position.set(-1.62, 4.35, -0.6); xIcon.scale.setScalar(popS * 0.82);
    tickIcon.position.set(-1.62, 4.35, -0.6); tickIcon.scale.setScalar(popS * 0.82);
  };
  return {
    root, chars, apply,
    load: async () => { /* halka sabz kamra hi background hai */ },
    update: (sc: number, cam: THREE.PerspectiveCamera) => {
      const e = L.blend("afternoon", "afternoon", 0);
      e.character.color = "#ffffff"; e.character.ambient = "#dcfce7";
      L.light.fit(cam, 40, 26); scene.userData.camera = cam;
      INK.color.set("#052e16");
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
const PUNCH: [string, number][] = [["seizure",0],["spoon",0],["Stop",0],["break",0],["myth",0],["Stay",0],["timing",0],["emergency",0],["safe",1],["soft",0],["Loosen",0],["hold",0],["injure",0],["side",1],["airway",0],["nothing",0],["fully",0],["five",0],["another",0],["first",0],["pregnant",0],["diabetes",0],["second",0],["spoon",1]];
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
// hero LEFT alag, dost CENTER leta hua, prop FAR RIGHT — faasla saaf, mixup nahi
const heroAt = (sc: number, F: number): { pos: V3; scale: number; rotZ?: number } => {
  const t = F / FPS, bob = Math.abs(Math.sin(t * 3.4)) * 0.035;
  void sc;
  return { pos: [-1.32, 1.12 + bob, 0.05], scale: 1.72 };
};
const victimAt = (sc: number, F: number): { pos: V3; scale: number; rotZ?: number } => {
  const t = F / FPS;
  // peeth bal leta; scene 11 se karwat (rot kam), munh zameen taraf
  const rotZ = sc >= 11 && sc <= 19 ? -1.16 : -1.42;
  return { pos: [0.85, 0.78 + Math.sin(t * 2.4) * 0.012, 0.1], scale: 1.45, rotZ };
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
        <div style={{ fontSize: 84, whiteSpace: "nowrap" }}>SPOON IN MOUTH?</div>
        <div style={{ fontSize: 80, whiteSpace: "nowrap" }}><span style={{ color: "#fca5a5" }}>NEVER DO IT!</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#bbf7d0" }}>
    <ThreeCanvas width={WIDTH} height={HEIGHT} gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 60, near: 0.05, far: 400 }}>
      <Inner />
    </ThreeCanvas>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 82% 72% at 50% 46%, rgba(0,0,0,0) 58%, rgba(20,83,45,0.35) 100%)", pointerEvents: "none" }} />
    <Hook />
    <Captions />
  </AbsoluteFill>
);

const Root: React.FC = () => (
  <Composition id="ChristmasFilm" component={Film} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);
registerRoot(Root);
