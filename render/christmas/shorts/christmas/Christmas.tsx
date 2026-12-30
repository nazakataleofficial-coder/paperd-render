// PaperD Films Survival Week 25 · "In a Crushing Crowd, Protect Your Chest." slot 3 Jan 2027 19:00 PKT
// Stampede lafz ghalat, asal khatra dabao se seena dabna/saans rukna. Boxer arms seenay saamne
// pocket of air, backpack seenay aage, paon jamay, diagonal edge, barrier door,
// gir jao to pehle uthna, fetal sirf jab uthna mumkin na ho, pehle EXIT dekho.
// Character FINAL lock: gol face + wahi torso, patli kaali lakir tangen/baazu, chhote haath 0.48,
// hero khade kaale baal + kaali concert T-shirt + ticket lanyard LEFT bara saaf,
// bheed ke chhote character peeche/kinaron alag rangon mein hero se chipkay NAHI, prop FAR RIGHT bara.
// Background gehra teal-neela concert stage lights (PURPLE BILKUL NAHI), caption Style 8,
// hook pehle 5s, camera continuously TEZ subject par, asal character movement.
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
// 19 beats updated script wale: Seoul 2022 + arms-up-early nayi beats, boxer+fists ek, fetal+wrap ek, recap+sawal ek
const STARTS = ["You can barely", "Pushing against the", "And falling is",
  "This is not", "When your ribs", "In Seoul in", "So get your",
  "Bring both arms", "Got a backpack", "Plant your feet",
  "Do not bend", "Move with the", "Crowds surge in",
  "Work toward the", "If you fall", "If you cannot curl",
  "And the first", "If you cannot lift", "Arms up Feet"].map(seqF);
export const BOUNDS = [0, ...STARTS.slice(1).map((f) => Math.max(1, f - 5)), FRAMES];
const NSC = 19;
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < NSC; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };
const ease = (q: number) => q * q * (3 - 2 * q);

const heroStyle: Style3 = {
  stripeA: "#111827", stripeB: "#0b1220", bandana: "#0f766e", dots: "#facc15",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  hat: null,
  hair: { color: "#0a0a0a", theta: 1.08, amp: 0.1, spikes: 6, tufts: 2, vol: 0.09 }, // khade kaale baal
  clothes: [
    { t: "plain", color: "#151a24" },              // kaali concert T-shirt
    { t: "band", s0: 0.2, s1: 0.3, color: "#facc15" },  // ticket lanyard patti
    { t: "band", s0: 0.3, s1: 0.42, color: "#f8fafc" }, // ticket card
    { t: "band", s0: 0.78, s1: 0.9, color: "#134e4a" },
  ],
};
const crowdStyle = (shirt: string, hair: string, skin: string): Style3 => ({
  stripeA: shirt, stripeB: shirt, bandana: "#0f766e", dots: "#ffffff",
  skin, skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  hat: null,
  hair: { color: hair, theta: 0.98, amp: 0.05, spikes: 3, tufts: 1, vol: 0.05 },
  clothes: [
    { t: "plain", color: shirt },
    { t: "band", s0: 0.3, s1: 0.42, color: "#ffffff" },
    { t: "band", s0: 0.78, s1: 0.9, color: "#1e293b" },
  ],
});
const crowdStyles = [
  crowdStyle("#f97316", "#3b2314", "#FFC4A3"), // narangi, left kinara peeche
  crowdStyle("#06b6d4", "#111827", "#FFD9B3"), // cyan, center peeche
  crowdStyle("#e11d48", "#5b3413", "#E8B08A"), // laal-gulabi, center-right peeche
];

function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// gehra teal-neela concert: stage truss, spot lights, speaker stacks — purple bilkul nahi
const wallTex = tex(1024, 1024, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 1024);
  gr.addColorStop(0, "#03222e"); gr.addColorStop(0.5, "#064e63"); gr.addColorStop(1, "#0e7490");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  // spot light cones
  for (const [x, col] of [[150, "rgba(103,232,249,0.30)"], [512, "rgba(253,224,71,0.26)"], [874, "rgba(45,212,191,0.30)"]] as [number, string][]) {
    g.fillStyle = col; g.beginPath(); g.moveTo(x, 90); g.lineTo(x - 190, 760); g.lineTo(x + 190, 760); g.closePath(); g.fill();
    g.fillStyle = "#fef9c3"; g.beginPath(); g.arc(x, 96, 26, 0, 7); g.fill();
  }
  // truss
  g.fillStyle = "#0b1220"; g.fillRect(0, 40, 1024, 34);
  g.strokeStyle = "#164e63"; g.lineWidth = 9;
  for (let x = 0; x < 1024; x += 86) { g.beginPath(); g.moveTo(x, 74); g.lineTo(x + 43, 40); g.lineTo(x + 86, 74); g.stroke(); }
  // LIVE board center oopar (chip ke peeche nahi, oopar kinara)
  g.fillStyle = "#082f3a"; g.beginPath(); g.roundRect(392, 118, 240, 86, 18); g.fill();
  g.strokeStyle = "#22d3ee"; g.lineWidth = 7; g.stroke();
  g.fillStyle = "#a5f3fc"; g.textAlign = "center"; g.font = "900 52px Arial"; g.fillText("LIVE", 512, 176);
  // speaker stacks dono kinaron
  for (const x of [28, 846]) {
    g.fillStyle = "#0b1220"; g.beginPath(); g.roundRect(x, 430, 150, 420, 18); g.fill();
    for (const y of [520, 660, 790]) {
      g.fillStyle = "#134e4a"; g.beginPath(); g.arc(x + 75, y, 52, 0, 7); g.fill();
      g.fillStyle = "#2dd4bf"; g.beginPath(); g.arc(x + 75, y, 24, 0, 7); g.fill();
    }
  }
  // stage lights dots
  for (let i = 0; i < 46; i++) {
    g.fillStyle = ["#67e8f9", "#fde047", "#5eead4", "#ffffff"][i % 4];
    g.beginPath(); g.arc((i * 223) % 1024, 240 + ((i * 137) % 560), 7, 0, 7); g.fill();
  }
});
const floorTex = tex(1024, 512, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, "#0b3a4a"); gr.addColorStop(0.5, "#083344"); gr.addColorStop(1, "#04222e");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
  g.strokeStyle = "rgba(45,212,191,0.35)"; g.lineWidth = 6;
  for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(0, 40 + i * 72); g.lineTo(1024, 20 + i * 72); g.stroke(); }
  for (let i = 0; i < 90; i++) {
    g.fillStyle = ["rgba(103,232,249,0.5)", "rgba(253,224,71,0.45)", "rgba(255,255,255,0.4)"][i % 3];
    g.beginPath(); g.ellipse((i * 173) % 1024, (i * 97) % 460, 16, 5, 0, 0, 7); g.fill();
  }
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(2, 1);
const chipTex = (lines: string[], accent = "#fde047") => tex(640, 320, (g) => {
  g.clearRect(0, 0, 640, 320);
  g.beginPath(); g.roundRect(14, 14, 612, 292, 46);
  g.fillStyle = "rgba(4,47,62,0.97)"; g.fill();
  g.lineWidth = 12; g.strokeStyle = "#22d3ee"; g.stroke();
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
const board = (B: Builder) => B.box(1.7, 2.2, 0.12, M("#ecfeff", 0.6), 0, 1.62, 0, 0.08);
function arrow(B: Builder, x: number, y: number, z: number, rotZ: number, color: string, s = 1) {
  B.box(0.72 * s, 0.2 * s, 0.08, EM(color, 1.05), x, y, z, 0.04, [0, 0, rotZ]);
  const hx = x + Math.cos(rotZ) * 0.48 * s, hy = y + Math.sin(rotZ) * 0.48 * s;
  B.box(0.34 * s, 0.34 * s, 0.08, EM(color, 1.05), hx, hy, z, 0.03, [0, 0, rotZ + Math.PI / 4]);
}

/* ---------- props FAR RIGHT bare saaf ---------- */
function buildPressure() { // dabao ke teer seenay par
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.ball(0.42, M("#FFD9B3", 0.7), 0, 2.3, 0.16); // sar
  B.box(0.78, 0.85, 0.12, M("#151a24", 0.75), 0, 1.55, 0.16, 0.2); // seena
  arrow(B, -0.62, 1.62, 0.34, 0, "#dc2626", 0.85);
  arrow(B, 0.62, 1.62, 0.34, Math.PI, "#dc2626", 0.85);
  arrow(B, 0, 2.62, 0.3, -Math.PI / 2, "#f59e0b", 0.7);
  g.add(B.done()); return g;
}
function buildFlow() { // flow ke khilaf dhakka = girna
  const g = new THREE.Group(); const B = new Builder(); board(B);
  for (let r = 0; r < 3; r++) arrow(B, -0.25, 2.35 - r * 0.55, 0.2, 0, "#0891b2", 1.05);
  B.ball(0.34, M("#FFD9B3", 0.7), 0.48, 1.05, 0.2);
  B.box(0.62, 0.5, 0.1, M("#151a24", 0.75), 0.42, 0.72, 0.2, 0.16, [0, 0, -0.5]); // ladkhadta jism
  g.add(B.done()); return g;
}
function buildFalling() { // zameen + pairon ka jhund
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.box(1.45, 0.18, 0.1, M("#57534e", 0.8), 0, 0.78, 0.18, 0.03); // zameen
  for (const [x, c] of [[-0.55, "#f97316"], [-0.18, "#06b6d4"], [0.2, "#e11d48"], [0.56, "#facc15"]] as [number, string][]) {
    B.box(0.24, 0.95, 0.1, M(c, 0.75), x, 1.75, 0.16, 0.08); // tang
    B.box(0.42, 0.2, 0.12, M("#111827", 0.6), x + 0.08, 1.18, 0.2, 0.06); // joota
  }
  B.ball(0.3, M("#FFD9B3", 0.7), 0, 2.42, 0.22); // girta sar
  g.add(B.done()); return g;
}
function buildChest() { // seenay cross-section, pasliyan dabti
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.ball(0.62, M("#fda4af", 0.65), 0, 1.78, 0.14, [1.05, 1.25, 0.5]); // seena
  for (let i = 0; i < 4; i++) {
    B.box(0.62, 0.11, 0.07, M("#fff7ed", 0.55), -0.3, 2.28 - i * 0.34, 0.42, 0.04, [0, 0, -0.32]);
    B.box(0.62, 0.11, 0.07, M("#fff7ed", 0.55), 0.3, 2.28 - i * 0.34, 0.42, 0.04, [0, 0, 0.32]);
  }
  arrow(B, -0.68, 1.85, 0.4, 0, "#dc2626", 0.8);
  arrow(B, 0.68, 1.85, 0.4, Math.PI, "#dc2626", 0.8);
  g.add(B.done()); return g;
}
function buildLungs() { // phayphray chhote, pasliyan band
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.cyl(0.13, 0.6, M("#fda4af", 0.65), 0, 2.42, 0.18, [0, 0, 0], 14); // saans naali
  B.ball(0.42, EM("#f472b6", 0.55), -0.38, 1.72, 0.18, [0.82, 1.25, 0.55]);
  B.ball(0.42, EM("#f472b6", 0.55), 0.38, 1.72, 0.18, [0.82, 1.25, 0.55]);
  for (let i = 0; i < 3; i++) {
    B.box(0.55, 0.1, 0.06, M("#ffffff", 0.55), -0.42, 2.12 - i * 0.4, 0.44, 0.03, [0, 0, -0.3]);
    B.box(0.55, 0.1, 0.06, M("#ffffff", 0.55), 0.42, 2.12 - i * 0.4, 0.44, 0.03, [0, 0, 0.3]);
  }
  B.box(1.1, 0.16, 0.06, EM("#dc2626", 1.0), 0, 1.02, 0.3, 0.03, [0, 0, -0.14]); // kata nishan
  g.add(B.done()); return g;
}
function buildSeoul() { // tang gali upar se, bheed dabao — izzat se, laash/cheekh nahi
  const g = new THREE.Group(); const B = new Builder(); board(B);
  // gali ki deewarein dono taraf, beech tang raasta
  B.box(0.42, 2.0, 0.12, M("#334155", 0.7), -0.62, 1.68, 0.14, 0.04);
  B.box(0.42, 2.0, 0.12, M("#334155", 0.7), 0.62, 1.68, 0.14, 0.04);
  for (let i = 0; i < 4; i++) { // deewar ki khirkiyan/roshni
    B.box(0.2, 0.24, 0.05, EM("#fde047", 0.8), -0.62, 2.32 - i * 0.44, 0.22, 0.02);
    B.box(0.2, 0.24, 0.05, EM("#67e8f9", 0.8), 0.62, 2.32 - i * 0.44, 0.22, 0.02);
  }
  // tang gali mein dabao wali bheed: gol sar + rang-birange jism, qatar mein phanse
  const cols = ["#f97316", "#06b6d4", "#e11d48", "#facc15", "#22c55e", "#a78bfa"];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) {
    const x = c ? 0.2 : -0.2, y = 2.28 - r * 0.52;
    B.ball(0.17, M("#FFD9B3", 0.7), x, y, 0.26);
    B.box(0.34, 0.34, 0.1, M(cols[(r * 2 + c) % 6], 0.75), x, y - 0.3, 0.24, 0.1);
  }
  arrow(B, -0.62, 1.05, 0.34, 0, "#dc2626", 0.7); // dabao andar ki taraf
  arrow(B, 0.62, 1.05, 0.34, Math.PI, "#dc2626", 0.7);
  g.add(B.done()); return g;
}
function buildPocket() { // hawa ka neela daira seenay saamne
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.ball(0.36, M("#FFD9B3", 0.7), 0, 2.42, 0.16);
  B.box(0.72, 0.8, 0.12, M("#151a24", 0.75), 0, 1.68, 0.14, 0.2);
  B.cyl(0.52, 0.1, EM("#38bdf8", 0.95), 0, 1.72, 0.42, [Math.PI / 2, 0, 0], 28); // pocket daira
  B.cyl(0.4, 0.11, EM("#bae6fd", 0.85), 0, 1.72, 0.43, [Math.PI / 2, 0, 0], 28);
  B.ball(0.17, EM("#ffffff", 1.1), -0.14, 1.82, 0.52, [1.3, 0.6, 0.5]);
  B.ball(0.14, EM("#ffffff", 1.1), 0.18, 1.6, 0.52, [1.3, 0.6, 0.5]);
  g.add(B.done()); return g;
}
function buildBoxer() { // boxer gloves + pocket
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.ball(0.36, M("#FFD9B3", 0.7), 0, 2.42, 0.16);
  B.box(0.72, 0.85, 0.12, M("#151a24", 0.75), 0, 1.62, 0.14, 0.2);
  B.ball(0.34, EM("#dc2626", 0.7), -0.42, 2.02, 0.4, [1, 1.1, 0.8]); // glove
  B.ball(0.34, EM("#dc2626", 0.7), 0.42, 2.02, 0.4, [1, 1.1, 0.8]);
  B.cyl(0.46, 0.08, EM("#38bdf8", 0.9), 0, 1.58, 0.36, [Math.PI / 2, 0, 0], 28);
  B.cyl(0.35, 0.09, EM("#e0f2fe", 0.8), 0, 1.58, 0.37, [Math.PI / 2, 0, 0], 28);
  g.add(B.done()); return g;
}
function buildBackpack() { // bara backpack seenay aage wala
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.25, 1.65, 0.55, M("#ea580c", 0.75), 0, 1.55, 0, 0.3);
  B.box(0.9, 0.95, 0.3, M("#f97316", 0.75), 0, 1.28, 0.36, 0.22); // aage wali jaib
  B.box(0.7, 0.14, 0.08, M("#fff7ed", 0.6), 0, 1.62, 0.54, 0.04); // zip
  B.cyl(0.3, 0.12, M("#9a3412", 0.7), 0, 2.48, 0, [0, 0, 0], 18); // handle
  B.box(0.2, 1.1, 0.1, M("#7c2d12", 0.75), -0.72, 1.6, 0.1, 0.06, [0, 0, 0.14]); // strap
  B.box(0.2, 1.1, 0.1, M("#7c2d12", 0.75), 0.72, 1.6, 0.1, 0.06, [0, 0, -0.14]);
  B.ball(0.2, EM("#fde047", 0.9), 0, 1.05, 0.56);
  g.add(B.done()); return g;
}
function buildFeet() { // paon jamay, lehar guzarti
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.box(1.45, 0.18, 0.1, M("#57534e", 0.8), 0, 0.82, 0.18, 0.03);
  for (const x of [-0.42, 0.42]) {
    B.box(0.26, 1.05, 0.12, M("#134e4a", 0.75), x, 1.72, 0.16, 0.08, [0, 0, x < 0 ? 0.12 : -0.12]);
    B.box(0.58, 0.26, 0.16, EM("#facc15", 0.65), x, 1.08, 0.24, 0.09); // bara joota jama hua
  }
  arrow(B, -0.3, 2.5, 0.24, 0, "#0891b2", 1.0);
  g.add(B.done()); return g;
}
function buildPhone() { // gira phone, jhukna mana
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.box(1.45, 0.18, 0.1, M("#57534e", 0.8), 0, 0.8, 0.18, 0.03);
  B.box(0.62, 1.15, 0.12, M("#111827", 0.45), -0.25, 1.35, 0.22, 0.1, [0, 0, 0.35]); // phone gira
  B.box(0.46, 0.92, 0.05, EM("#38bdf8", 0.8), -0.25, 1.35, 0.3, 0.05, [0, 0, 0.35]);
  B.ball(0.32, M("#FFD9B3", 0.7), 0.5, 2.35, 0.2); // jhukta sar rukta
  B.box(0.55, 0.65, 0.1, M("#151a24", 0.75), 0.55, 1.78, 0.18, 0.16, [0, 0, 0.3]);
  g.add(B.done()); return g;
}
function buildWave() { // dabao ki lehar ke teer
  const g = new THREE.Group(); const B = new Builder(); board(B);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++)
    B.ball(0.24, EM(r === 1 ? "#0891b2" : "#22d3ee", 0.9), -0.55 + i * 0.55, 2.3 - r * 0.55 + (i % 2 ? 0.13 : -0.09), 0.22, [1.35, 0.6, 0.5]);
  arrow(B, -0.2, 1.05, 0.28, 0, "#16a34a", 1.15);
  g.add(B.done()); return g;
}
function buildDiagonal() { // diagonal teer kinare ki khaali jagah
  const g = new THREE.Group(); const B = new Builder(); board(B);
  for (const [x, y, c] of [[-0.55, 2.35, "#f97316"], [-0.55, 1.8, "#06b6d4"], [-0.55, 1.25, "#e11d48"]] as [number, number, string][]) {
    B.ball(0.24, M("#FFD9B3", 0.7), x, y + 0.32, 0.18);
    B.box(0.42, 0.5, 0.1, M(c, 0.75), x, y - 0.08, 0.18, 0.14);
  }
  B.box(0.55, 1.9, 0.08, EM("#bbf7d0", 0.75), 0.58, 1.72, 0.14, 0.06); // kinara khaali
  arrow(B, -0.05, 1.45, 0.34, -0.62, "#16a34a", 1.25); // diagonal teer
  g.add(B.done()); return g;
}
function buildBarrier() { // barrier + laal dabao zone
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.box(0.85, 1.9, 0.08, EM("#fecaca", 0.7), 0.42, 1.72, 0.12, 0.05); // laal zone
  for (let i = 0; i < 4; i++) B.cyl(0.07, 1.7, M("#64748b", 0.45), 0.12 + i * 0.24, 1.72, 0.3, [0, 0, 0], 10);
  B.box(0.95, 0.14, 0.1, M("#334155", 0.5), 0.48, 2.5, 0.3, 0.04);
  B.box(0.95, 0.14, 0.1, M("#334155", 0.5), 0.48, 0.95, 0.3, 0.04);
  arrow(B, -0.42, 1.75, 0.3, Math.PI, "#16a34a", 0.95); // door hatta teer
  B.ball(0.28, M("#FFD9B3", 0.7), -0.58, 2.35, 0.18);
  g.add(B.done()); return g;
}
function buildGetUp() { // gir ke foran uthna, oopar teer
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.box(1.45, 0.18, 0.1, M("#57534e", 0.8), 0, 0.8, 0.18, 0.03);
  B.ball(0.34, M("#FFD9B3", 0.7), -0.35, 1.55, 0.2);
  B.box(0.62, 0.75, 0.12, M("#151a24", 0.75), -0.3, 1.05, 0.18, 0.18, [0, 0, 0.35]); // uth'ta jism
  arrow(B, 0.45, 1.75, 0.3, Math.PI / 2, "#16a34a", 1.3);
  g.add(B.done()); return g;
}
function buildFetal() { // karwat fetal, ghutne seenay taraf, baazu sar gird
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.box(1.5, 0.18, 0.1, M("#57534e", 0.8), 0, 0.82, 0.18, 0.03);
  B.ball(0.34, M("#FFD9B3", 0.7), -0.48, 1.35, 0.22); // sar
  B.ball(0.55, M("#151a24", 0.75), 0.08, 1.3, 0.18, [1.25, 0.82, 0.6]); // simta jism
  B.box(0.62, 0.22, 0.1, M("#134e4a", 0.75), 0.32, 1.02, 0.34, 0.08, [0, 0, -0.45]); // ghutne mude
  B.cyl(0.42, 0.09, EM("#38bdf8", 0.85), -0.48, 1.38, 0.4, [Math.PI / 2, 0, 0], 24); // baazu sar gird daira
  B.cyl(0.31, 0.1, EM("#e0f2fe", 0.7), -0.48, 1.38, 0.41, [Math.PI / 2, 0, 0], 24);
  g.add(B.done()); return g;
}
function buildExit() { // bara EXIT sign
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.8, 1.05, 0.16, EM("#16a34a", 0.95), 0, 2.05, 0, 0.1);
  arrow(B, -0.15, 1.28, 0.1, 0, "#16a34a", 1.15);
  B.cyl(0.08, 0.85, M("#334155", 0.55), -0.6, 1.05, 0, [0, 0, 0], 10);
  B.cyl(0.08, 0.85, M("#334155", 0.55), 0.6, 1.05, 0, [0, 0, 0], 10);
  g.add(B.done());
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.62, 0.88),
    new THREE.MeshBasicMaterial({ map: tex(640, 350, (gg) => {
      gg.fillStyle = "#052e16"; gg.beginPath(); gg.roundRect(6, 6, 628, 338, 36); gg.fill();
      gg.fillStyle = "#ffffff"; gg.textAlign = "center"; gg.font = "900 190px Arial";
      gg.fillText("EXIT", 320, 248);
    }), transparent: true, depthWrite: false }));
  sign.position.set(0, 2.05, 0.12); sign.userData.noInk = true; sign.renderOrder = 5; g.add(sign);
  return g;
}
function buildHandFace() { // haath chehre tak na uthe = warning
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.ball(0.46, M("#FFD9B3", 0.7), 0, 2.25, 0.18);
  B.ball(0.2, EM("#f472b6", 0.7), 0, 2.02, 0.5, [1, 0.6, 0.5]); // munh
  B.ball(0.26, M("#FFC4A3", 0.7), 0.05, 1.32, 0.42, [1, 1.15, 0.6]); // haath neeche ruka
  B.box(0.85, 0.13, 0.07, EM("#dc2626", 1.1), 0, 1.72, 0.44, 0.03); // rukawat lakeer
  B.box(0.62, 0.7, 0.12, M("#151a24", 0.75), 0, 1.05, 0.14, 0.18);
  g.add(B.done()); return g;
}
function buildRecap() { // teen icons: baazu oopar / paon jamay / diagonal
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.ball(0.3, EM("#dc2626", 0.7), -0.5, 2.3, 0.24, [1, 1.1, 0.8]); // glove baazu oopar
  B.ball(0.3, EM("#dc2626", 0.7), 0.5, 2.3, 0.24, [1, 1.1, 0.8]);
  B.box(0.52, 0.24, 0.14, EM("#facc15", 0.65), -0.42, 1.62, 0.24, 0.08); // jootay
  B.box(0.52, 0.24, 0.14, EM("#facc15", 0.65), 0.42, 1.62, 0.24, 0.08);
  arrow(B, -0.18, 1.08, 0.28, -0.62, "#16a34a", 1.2); // diagonal
  g.add(B.done()); return g;
}
function buildPocketRing() { // hero seenay saamne hawa ka dotted daira (scene 5/6), plate nahi
  const g = new THREE.Group(); const B = new Builder();
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    B.ball(0.085, EM(i % 2 ? "#7dd3fc" : "#e0f2fe", 1.15), Math.cos(a) * 0.54, Math.sin(a) * 0.54, 0, [1, 1, 0.6]);
  }
  B.ball(0.13, EM("#ffffff", 1.1), -0.15, 0.08, 0.05, [1.35, 0.6, 0.5]);
  B.ball(0.11, EM("#ffffff", 1.1), 0.18, -0.14, 0.05, [1.35, 0.6, 0.5]);
  g.add(B.done()); return g;
}

const F_ = (p: Partial<Face>): Face => ({ eyes: "O", mouth: "line", brows: { ang: 0.05, height: 0.01 }, ...p });
const panic = F_({ mouth: "o", mouthOpen: 0.85, brows: { ang: -0.32, height: 0.09 } });
const smile = F_({ mouth: "smile", mouthOpen: 0.7, brows: { ang: 0.1, height: 0.03 } });
const stern = F_({ mouth: "teeth", brows: { ang: 0.34, height: -0.02 } });
const calm = F_({ mouth: "smile", mouthOpen: 0.35, brows: { ang: 0.06, height: 0.02 } });
const standFeet = { footR: { p: [-0.35, -1.18, 0.08] as V3, heading: 0 }, footL: { p: [0.35, -1.18, 0.08] as V3, heading: 0 } };
const wideFeet = { footR: { p: [-0.52, -1.18, 0.1] as V3, heading: 0 }, footL: { p: [0.52, -1.18, 0.1] as V3, heading: 0 } };
// hero poses har beat: subject wahi jis ki VO baat kare
const HPOSES: Partial<Pose3>[] = [
  { handR: [0.42, 1.5, 0.72], handL: [-0.42, 1.5, 0.72], head: { turn: 0.3, tilt: 0.08 }, face: panic },   // 0 daba, saans tang
  { handR: [1.15, 1.62, 0.7], handL: [0.4, 1.45, 0.72], head: { turn: 0.45, tilt: 0.05 }, face: stern },   // 1 flow khilaf dhakka
  { handR: [1.05, 2.05, 0.6], handL: [-1.0, 1.95, 0.6], head: { turn: 0.25, tilt: 0.16 }, face: panic },   // 2 girne ka dar, baazu phailay
  { handR: [0.4, 1.45, 0.72], handL: [-0.4, 1.45, 0.72], head: { turn: 0.4, tilt: 0.04 }, face: stern },   // 3 dabao, haath seenay
  { handR: [0.55, 1.3, 0.66], handL: [-0.55, 1.3, 0.66], head: { turn: 0.35, tilt: 0.1 }, face: panic },   // 4 pasliyan/phaephray
  { handR: [0.4, 1.5, 0.72], handL: [-0.4, 1.5, 0.72], head: { turn: 0.45, tilt: 0.12 }, face: panic },   // 5 Seoul tang gali dabao, sar jhuka izzat se
  { handR: [0.42, 1.72, 0.74], handL: [-0.42, 1.72, 0.74], head: { turn: 0.4, tilt: 0.03 }, face: calm },   // 6 arms up early, pocket banao
  { handR: [0.36, 1.82, 0.76], handL: [-0.36, 1.82, 0.76], head: { turn: 0.35, tilt: 0.02 }, face: calm },  // 6 boxer fists collarbone
  { handR: [0.55, 1.55, 0.78], handL: [-0.55, 1.55, 0.78], head: { turn: 0.4, tilt: 0.03 }, face: calm },   // 7 backpack straps pakde
  { handR: [0.5, 1.6, 0.7], handL: [-0.5, 1.6, 0.7], ...wideFeet, head: { turn: 0.35, tilt: 0.04 }, face: stern }, // 8 paon jamay chaure
  { handR: [0.9, 1.9, 0.66], handL: [-0.9, 1.9, 0.66], head: { turn: 0.3, tilt: -0.06 }, face: stern },    // 9 jhukna mana, ruk jao
  { handR: [0.85, 1.55, 0.66], handL: [-0.7, 1.35, 0.62], head: { turn: 0.5, tilt: 0.05 }, face: calm },    // 10 lehar sath
  { handR: [1.15, 1.7, 0.66], handL: [-0.55, 1.3, 0.62], head: { turn: 0.55, tilt: 0.03 }, face: calm },    // 11 diagonal ishara
  { handR: [0.95, 1.85, 0.66], handL: [-0.85, 1.5, 0.62], head: { turn: 0.5, tilt: 0.04 }, face: stern },   // 12 barrier se door ishara
  { handR: [0.7, 1.35, 0.72], handL: [-0.7, 1.35, 0.72], head: { turn: 0.3, tilt: 0.1 }, face: panic },    // 13 gir ke uthna
  { handR: [0.35, 2.0, 0.7], handL: [-0.35, 2.0, 0.7], head: { turn: 0.15, tilt: 0.2 }, face: panic },      // 14 fetal, baazu sar gird
  { handR: [1.2, 1.95, 0.66], handL: [-0.7, 1.3, 0.62], head: { turn: 0.55, tilt: 0.02 }, face: calm },     // 15 EXIT ishara
  { handR: [0.45, 1.62, 0.74], handL: [-0.8, 1.35, 0.62], head: { turn: 0.4, tilt: 0.06 }, face: panic },   // 16 haath chehre tak ruka
  { handR: [0.42, 1.82, 0.76], handL: [-0.42, 1.82, 0.76], ...wideFeet, head: { turn: 0.4, tilt: 0.02 }, face: smile }, // 17 recap boxer
];
const BLINKS = [103, 201, 283, 382, 471, 557, 650, 746, 857, 948, 1042, 1154, 1237, 1319, 1402, 1485, 1581, 1669, 1774, 1854, 1942, 2049, 2160, 2241, 2336, 2438]; // natural blink every 2.5-3.8s (Ali 26 Dec)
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
  if (sc === 0) { pose.lean = [Math.sin(t * 3.1) * 0.09, 0.04]; pose.hips[0] += Math.sin(t * 3.1) * 0.03; } // dabao se hilta
  if (sc === 1) { pose.handR[0] += Math.sin(F * 2.4) * 0.17; pose.handL[0] += Math.sin(F * 2.4) * 0.14;
    pose.lean = [0.1 + Math.sin(t * 4.2) * 0.05, 0]; pose.hips[0] += Math.sin(t * 4.2) * 0.035; } // dhakka + ladkhadahat
  if (sc === 2) { pose.handR[1] += Math.sin(F * 3.0) * 0.16; pose.handL[1] += Math.cos(F * 3.0) * 0.16;
    pose.lean = [Math.sin(t * 3.6) * 0.1, 0]; }
  if (sc === 4) { pose.hips[1] += Math.sin(t * 5.2) * 0.02; } // haanpna tez
  if (sc === 6 || sc === 7 || sc === 18) { pose.handR[0] += Math.sin(t * 3.8) * 0.05; pose.handL[0] -= Math.sin(t * 3.8) * 0.05; }
  if (sc === 9) { pose.lean = [Math.sin(t * 2.8) * 0.07, 0]; pose.hips[1] -= 0.03; } // ghutne mude, jama hua
  if (sc === 10) { pose.handR[0] += Math.sin(F * 2.8) * 0.15; pose.handL[0] -= Math.sin(F * 2.8) * 0.15;
    if (pose.head) pose.head.turn = (pose.head.turn ?? 0) + Math.sin(F * 1.6) * 0.14; } // sar mana
  if (sc === 11) { pose.lean = [Math.sin(t * 2.2) * 0.11, 0]; pose.hips[0] += Math.sin(t * 2.2) * 0.06; } // lehar sath hilta
  if (sc === 12) { pose.hips[0] += Math.sin(t * 3.4) * 0.045; pose.hips[1] += Math.abs(Math.sin(t * 3.4)) * 0.04; } // diagonal kadam
  if (sc === 14) { pose.hips[1] += ease(Math.min(1, q * 1.6)) * 0.06; } // uthne ki koshish
  if (sc === 17) { pose.handR[1] += Math.sin(t * 4.4) * 0.07; } // haath chehre tak uthne ki koshish rukti
  return pose;
}
function crowdPose(idx: number, sc: number, F: number): Pose3 {
  const t = F / FPS, ph = idx * 2.1;
  const up = idx !== 1; // kinaron wale haath oopar concert, center wala seenay par
  const pose: Pose3 = JSON.parse(JSON.stringify({
    hips: [0, 0, 0], turn: 0, ...standFeet,
    handR: up ? [0.95, 2.1, 0.55] : [0.42, 1.55, 0.68],
    handL: up ? [-0.8, 1.45, 0.55] : [-0.42, 1.55, 0.68],
    head: { turn: 0.2 - idx * 0.15, tilt: 0.05 },
    face: sc <= 2 ? panic : calm,
  }));
  pose.hips[1] += Math.abs(Math.sin(t * 3.2 + ph)) * 0.05; // bheed uchhal/hilna
  pose.hips[0] += Math.sin(t * 2.1 + ph) * (sc === 11 || sc === 12 ? 0.07 : 0.035); // lehar
  pose.lean = [Math.sin(t * 2.1 + ph) * 0.08, 0];
  if (up) { pose.handR[0] += Math.sin(F * 2.2 + ph) * 0.18; pose.handR[1] += Math.cos(F * 2.2 + ph) * 0.1; }
  if (pose.head) pose.head.tilt = (pose.head.tilt ?? 0) + Math.sin(t * 1.9 + ph) * 0.04;
  pose.face.blink = Math.max(pose.face.blink ?? 0, blinkAt(F + idx * 80, BLINKS));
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
  // horizontal rang-bandiyan topic rang par (concert: peeli strip, teal bandiyan), purple nahi
  flat(28, 0.42, "#facc15", 0, 7.95, -3.55);
  flat(28, 1.5, "#0e7490", 0, 4.9, -3.56, 0, 0.55);
  flat(28, 0.9, "#04222e", 0, 2.15, -3.56, 0, 0.6);
  // converging zameen lakeerein subject/vanishing point ki taraf
  for (const sx of [-2.6, -1.3, 0, 1.3, 2.6]) {
    const len = 7.5, ang = Math.atan2(-sx, 7.5);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.02, len),
      new THREE.MeshBasicMaterial({ color: "#67e8f9", transparent: true, opacity: 0.5, depthWrite: false }));
    m.position.set(sx * 0.62, 0.015, 0.4); m.rotation.y = ang; m.userData.noInk = true; g.add(m);
  }
  // kata foreground: crowd barrier neeche-left kinare se kata, paon zameen par, saaya right
  const fg = new THREE.Group(); fg.name = "bgFg";
  fg.add(shadow(-2.05, 2.5, 1.4, "#02141c", 0.42));
  fg.add(box(3.2, 0.15, 0.13, "#e2e8f0", -2.55, 0.78, 2.3, 0.03));    // oopar rail
  fg.add(box(3.2, 0.11, 0.12, "#94a3b8", -2.55, 0.44, 2.31, 0.03));   // darmiyan rail
  for (let i = 0; i < 7; i++) {
    const px = -3.85 + i * 0.44;
    fg.add(box(0.09, 0.85, 0.09, "#cbd5e1", px, 0.38, 2.3));          // khari salakhen zameen tak
  }
  for (const px of [-3.6, -2.5, -1.45]) {
    fg.add(box(0.34, 0.08, 0.85, "#475569", px, -0.03, 2.42));        // flat paon zameen par
  }
  // dusra kata prop right kinare: barrier ka aakhri khamba + diagonal brace
  fg.add(shadow(2.2, 2.48, 0.7, "#02141c", 0.4));
  fg.add(box(0.16, 1.05, 0.16, "#e2e8f0", 1.92, 0.48, 2.28));
  fg.add(box(1.15, 0.13, 0.12, "#94a3b8", 2.35, 0.82, 2.29, 0.03));
  fg.add(box(0.1, 1.05, 0.1, "#64748b", 2.18, 0.42, 2.34, 0.55));      // brace zameen ki taraf
  fg.add(box(0.36, 0.08, 0.85, "#475569", 1.92, -0.03, 2.4));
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
  const cyan = new THREE.PointLight("#22d3ee", 10, 18, 1.7); cyan.position.set(2.6, 4.8, 2.6); root.add(cyan);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 15), MT(floorTex, 0.95));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -0.02, 1.6); floor.receiveShadow = true; floor.userData.noInk = true; root.add(floor);
  root.add(bgStyleLayer()); // bg v4: props se pehle
  const props: Record<string, THREE.Group> = {
    pressure: buildPressure(), flow: buildFlow(), falling: buildFalling(), chest: buildChest(),
    lungs: buildLungs(), seoul: buildSeoul(), pocket: buildPocket(), boxer: buildBoxer(), backpack: buildBackpack(),
    feet: buildFeet(), phone: buildPhone(), wave: buildWave(), diagonal: buildDiagonal(),
    barrier: buildBarrier(), getup: buildGetUp(), fetal: buildFetal(), exit: buildExit(),
    handface: buildHandFace(), recap: buildRecap(),
  };
  Object.values(props).forEach((p) => root.add(p));
  const ring = buildPocketRing(); root.add(ring);          // hero seenay saamne
  const heroBag = buildBackpack(); root.add(heroBag);      // hero seenay aage backpack
  const chipAt = (lines2: string[], w: number, accent?: string) => {
    const c = chip(lines2, w, accent); c.position.set(0.1, 5.42, 0.25); root.add(c); return c;
  };
  const chips: Record<string, THREE.Mesh> = {
    flow: chipAt(["PUSHING BACK?", "YOU CAN FALL"], 3.4, "#fca5a5"),
    falling: chipAt(["FALLING IS", "THE DEADLY PART"], 3.5, "#fca5a5"),
    stampede: chipAt(["NOT A STAMPEDE", "PRESSURE KILLS"], 3.6, "#fca5a5"),
    lungs: chipAt(["RIBS CAN'T EXPAND", "LUNGS CAN'T FILL"], 3.7, "#7dd3fc"),
    seoul: chipAt(["SEOUL 2022", "150+ DIED"], 3.3, "#fca5a5"),
    pocket: chipAt(["ARMS UP EARLY", "BEFORE IT LOCKS"], 3.6, "#7dd3fc"),
    boxer: chipAt(["ARMS UP LIKE", "A BOXER"], 3.2, "#a3e635"),
    backpack: chipAt(["BACKPACK TO", "YOUR FRONT"], 3.3, "#fde047"),
    feet: chipAt(["PLANT YOUR FEET", "STAY STANDING"], 3.6, "#a3e635"),
    phone: chipAt(["DON'T BEND DOWN", "LET IT GO"], 3.4, "#fca5a5"),
    wave: chipAt(["MOVE WITH", "THE PRESSURE"], 3.3, "#7dd3fc"),
    diagonal: chipAt(["IN THE LULLS", "STEP DIAGONALLY"], 3.6, "#a3e635"),
    barrier: chipAt(["AWAY FROM WALLS", "AND BARRIERS"], 3.6, "#fca5a5"),
    getup: chipAt(["IF YOU FALL", "GET UP AT ONCE"], 3.5, "#a3e635"),
    fetal: chipAt(["CAN'T GET UP?", "CURL ON YOUR SIDE"], 3.7, "#7dd3fc"),
    exit: chipAt(["BEFORE YOU ENTER", "FIND THE EXITS"], 3.6, "#a3e635"),
    handface: chipAt(["HANDS CAN'T REACH", "FACE? LEAVE EARLY"], 3.8, "#fca5a5"),
    recap: chipAt(["ARMS UP · FEET SET", "DIAGONAL TO EDGE"], 3.8, "#a3e635"),
  };
  const xIcon = icon("x", 1.2); root.add(xIcon);
  const tickIcon = icon("tick", 1.2); root.add(tickIcon);
  const chars = new THREE.Group(); chars.scale.setScalar(D); root.add(chars);
  const PROP_SCENE = ["pressure", "flow", "falling", "chest", "lungs", "seoul", "pocket", "boxer", "backpack",
    "feet", "phone", "wave", "diagonal", "barrier", "getup", "fetal", "exit", "handface", "recap"];
  const apply = (sc: number, F: number) => {
    const t = F / FPS;
    for (const [name, g] of Object.entries(props)) {
      const on = PROP_SCENE[sc] === name;
      g.visible = on;
      if (on) { g.scale.setScalar(name === "backpack" ? 1.02 : 0.9); g.position.set(name === "seoul" ? 2.02 : 2.3, 0.45, -0.7);
        g.rotation.z = Math.sin(t * 3.4) * 0.025; }
    }
    ring.visible = sc === 6 || sc === 7 || sc === 18;
    if (ring.visible) { const s = 1 + Math.sin(t * 3.8) * 0.07; ring.scale.setScalar(s);
      ring.position.set(-1.38, 2.72, 0.62); }
    heroBag.visible = sc === 8;
    if (heroBag.visible) { heroBag.scale.setScalar(0.55); heroBag.position.set(-1.38, 2.14, 0.6);
      heroBag.rotation.z = Math.sin(t * 3.2) * 0.03; }
    const show = (c: THREE.Mesh, on: boolean) => { c.visible = on;
      if (on) c.scale.setScalar(0.94 + Math.sin(t * 3.6) * 0.035); };
    show(chips.flow, sc === 1); show(chips.falling, sc === 2); show(chips.stampede, sc === 3);
    show(chips.lungs, sc === 4); show(chips.seoul, sc === 5); show(chips.pocket, sc === 6); show(chips.boxer, sc === 7);
    show(chips.backpack, sc === 8); show(chips.feet, sc === 9); show(chips.phone, sc === 10);
    show(chips.wave, sc === 11); show(chips.diagonal, sc === 12); show(chips.barrier, sc === 13);
    show(chips.getup, sc === 14); show(chips.fetal, sc === 15); show(chips.exit, sc === 16);
    show(chips.handface, sc === 17); show(chips.recap, sc === 18);
    const xOn = [1, 10, 13, 17].includes(sc), tickOn = [6, 7, 9, 14, 16, 18].includes(sc);
    xIcon.visible = xOn; tickIcon.visible = tickOn;
    const popS = 1 + Math.sin(t * 4.2) * 0.06;
    xIcon.position.set(-1.62, 4.35, -0.6); xIcon.scale.setScalar(popS * 0.82);
    tickIcon.position.set(-1.62, 4.35, -0.6); tickIcon.scale.setScalar(popS * 0.82);
  };
  return {
    root, chars, apply,
    load: async () => { /* teal concert hi background hai */ },
    update: (sc: number, cam: THREE.PerspectiveCamera) => {
      const e = L.blend("afternoon", "afternoon", 0);
      e.character.color = "#ffffff"; e.character.ambient = "#cffafe";
      L.light.fit(cam, 40, 26); scene.userData.camera = cam;
      INK.color.set("#04222e");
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
const PUNCH: [string, number][] = [["breathe", 0], ["push", 0], ["falling", 0], ["stampede", 0],
  ["pressure", 0], ["ribs", 0], ["Seoul", 0], ["early", 0], ["boxer", 0], ["backpack", 0], ["feet", 0],
  ["bend", 0], ["waves", 0], ["diagonally", 0], ["barriers", 0], ["fall", 0], ["curl", 0],
  ["exits", 0], ["leave", 0], ["Diagonal", 0], ["concert", 0]];
const punchAt = (F: number) => { let v = 0; for (const [w, k] of PUNCH) { const d = F - wf(w, k);
  if (d >= 0 && d < 22) v = Math.max(v, Math.sin(Math.min(1, d / 22) * Math.PI) * 2.2); } return v; };
const camAt = (F: number): Cam => {
  const sc = sceneOf(F), q = sceneQ(F), e = ease(q), c = CAMS[sc];
  const pan = (sc % 2 ? -1 : 1) * 0.2;
  let a: V3 = [c.pos[0] + pan, c.pos[1] + 0.14, c.pos[2] + 0.45];
  let b: V3 = [c.pos[0] - pan * 0.6, c.pos[1] - 0.04, c.pos[2] - 0.32];
  if (sc === 0) { a = [0.32, 3.38, 8.25]; b = [-0.12, 3.24, 7.68]; }
  const sway = Math.sin(F * 0.09) * 0.034;
  const tgt: V3 = [c.target[0] + Math.sin(F * 0.065) * 0.03, c.target[1] + Math.sin(F * 0.055) * 0.02, c.target[2]];
  return {
    pos: [mix(a[0], b[0], e) + sway, mix(a[1], b[1], e) + Math.sin(F * 0.11) * 0.024, mix(a[2], b[2], e)],
    target: tgt,
    fov: c.fov + mix(1.1, -1.1, e) - punchAt(F),
  };
};
// hero LEFT bara saaf; girna/uthna scene 14, fetal karwat scene 15
const heroAt = (sc: number, F: number): { pos: V3; scale: number; rotZ?: number } => {
  const t = F / FPS, bob = Math.abs(Math.sin(t * 3.4)) * 0.035, q = sceneQ(F);
  if (sc === 14) { // gira hua se foran uthna
    const k = ease(Math.min(1, q * 1.5));
    return { pos: [-1.38, mix(0.62, 1.12, k) + bob * k, 0.05], scale: 1.72, rotZ: mix(-0.85, 0, k) };
  }
  if (sc === 15) { // karwat fetal simta hua
    return { pos: [-1.16, 0.74 + Math.sin(t * 2.4) * 0.014, 0.1], scale: 1.6, rotZ: -1.18 };
  }
  return { pos: [-1.38, 1.12 + bob, 0.05], scale: 1.72 };
};
// bheed chhote peeche/kinaron, hero se faasla saaf, chipkay nahi
const crowdAt = (idx: number, F: number): { pos: V3; scale: number } => {
  const t = F / FPS;
  const base: [V3, number][] = [
    [[-2.52, 1.14, -1.95], 0.96],
    [[0.3, 1.1, -2.0], 1.08],
    [[1.38, 1.04, -1.9], 0.98],
  ];
  const [p, s] = base[idx];
  return { pos: [p[0] + Math.sin(t * 2.1 + idx * 2.1) * 0.05, p[1] + Math.abs(Math.sin(t * 3.2 + idx * 2.1)) * 0.04, p[2]], scale: s };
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
    const made = [mk(heroAt(sc, F), heroPose(sc, F), heroStyle),
      ...crowdStyles.map((s, i) => mk(crowdAt(i, F), crowdPose(i, sc, F), s))];
    W.siteLight(W.chars, e); invalidate();
    return () => { made.forEach((m) => { W.chars.remove(m.wrap); disposeCharacter(m.g); }); };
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
        <div style={{ fontSize: 88, whiteSpace: "nowrap" }}>CAN'T BREATHE?</div>
        <div style={{ fontSize: 84, whiteSpace: "nowrap" }}><span style={{ color: "#fca5a5" }}>DON'T PUSH BACK!</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#064e63" }}>
    <ThreeCanvas width={WIDTH} height={HEIGHT} gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 60, near: 0.05, far: 400 }}>
      <Inner />
    </ThreeCanvas>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 82% 72% at 50% 46%, rgba(0,0,0,0) 58%, rgba(4,34,46,0.4) 100%)", pointerEvents: "none" }} />
    <Hook />
    <Captions />
  </AbsoluteFill>
);

const Root: React.FC = () => (
  <Composition id="ChristmasFilm" component={Film} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);
registerRoot(Root);
