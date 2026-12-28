// PaperD Films Survival Week 08 · "An Earthquake Hits. Leave the Doorway."
// CDC + Ready.gov: modern ghar mein doorway mazboot nahi, girti cheezein asal
// khatra, Drop Cover Hold On. Character FINAL lock: gol face + wahi torso,
// patli kaali lakir tangen/baazu, chhote haath 0.48, bikhre ghar wale baal,
// halki shirt. Background halka neela kamra (purple nahi), caption Style 8,
// hook pehle 5s, camera continuously TEZ, asal movement har scene.
// MIXUP RULE: character har prop se saaf alag; girti cheezein character ko
// nahi dhakti; table ke neeche wala character saaf nazar aata hai, chipka nahi.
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
const STARTS = ["The ground is shaking", "That is what most", "In a modern house", "The CDC says",
  "And it gives you zero", "Falling and flying", "Running outside", "So forget the doorway",
  "Drop onto your hands", "That position protects", "Cover your head and neck under",
  "Get your whole body", "Hold on to that table", "If it moves", "No table nearby",
  "When it stops", "And expect aftershocks", "Doorway or table"].map(seqF);
export const BOUNDS = [0, ...STARTS.slice(1).map((f) => Math.max(1, f - 5)), FRAMES];
const NSC = 18;
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < NSC; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };
const ease = (q: number) => q * q * (3 - 2 * q);

const homeStyle: Style3 = {
  stripeA: "#fef3c7", stripeB: "#fde68a", bandana: "#92400e", dots: "#ffffff",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  hat: null,
  hair: { color: "#2b1a0e", theta: 0.95, amp: 0.1, spikes: 7, tufts: 2, vol: 0.07 },
  clothes: [
    { t: "plain", color: "#fef3c7" },
    { t: "band", s0: 0.52, s1: 0.64, color: "#38bdf8" },
    { t: "buttons", ang: 0.3, s0: 0.3, s1: 0.9, n: 3, r: 0.035, color: "#0369a1" },
  ],
};

function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// halka neela kamra: deewar, khirki kinare par, tasveer, skirting — darmiyan saaf
const wallTex = tex(1024, 1024, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 1024);
  gr.addColorStop(0, "#bae6fd"); gr.addColorStop(0.6, "#dbeafe"); gr.addColorStop(1, "#eff6ff");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = "rgba(255,255,255,0.5)"; g.fillRect(0, 900, 1024, 124); // skirting
  g.strokeStyle = "rgba(56,130,190,0.35)"; g.lineWidth = 6;
  for (const x of [170, 512, 854]) { g.beginPath(); g.moveTo(x, 60); g.lineTo(x, 900); g.stroke(); }
  // khirki right kinare par (character se door)
  g.fillStyle = "#7dd3fc"; g.fillRect(872, 150, 130, 240);
  g.strokeStyle = "#0369a1"; g.lineWidth = 14; g.strokeRect(872, 150, 130, 240);
  g.beginPath(); g.moveTo(937, 150); g.lineTo(937, 390); g.moveTo(872, 270); g.lineTo(1002, 270); g.stroke();
  // tasveer left kinare par, terhi (hilne se)
  g.save(); g.translate(105, 300); g.rotate(0.14);
  g.fillStyle = "#fef9c3"; g.fillRect(-62, -80, 124, 160);
  g.strokeStyle = "#92400e"; g.lineWidth = 12; g.strokeRect(-62, -80, 124, 160);
  g.fillStyle = "#f59e0b"; g.beginPath(); g.arc(0, -18, 30, 0, 7); g.fill();
  g.fillStyle = "#22c55e"; g.fillRect(-50, 34, 100, 34); g.restore();
});
const floorTex = tex(1024, 512, (g) => {
  g.fillStyle = "#d6a35c"; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? "rgba(146,64,14,0.28)" : "rgba(254,243,199,0.4)";
    g.fillRect(0, i * 64, 1024, 60); }
  g.strokeStyle = "rgba(120,53,15,0.5)"; g.lineWidth = 4;
  for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(0, i * 64); g.lineTo(1024, i * 64); g.stroke(); }
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(2, 1);
const chipTex = (lines: string[], accent = "#fde047") => tex(640, 320, (g) => {
  g.clearRect(0, 0, 640, 320);
  g.beginPath(); g.roundRect(14, 14, 612, 292, 46);
  g.fillStyle = "rgba(8,47,73,0.95)"; g.fill();
  g.lineWidth = 12; g.strokeStyle = "#f59e0b"; g.stroke();
  g.textAlign = "center";
  const n = lines.length;
  lines.forEach((ln, i) => {
    const size = ln.length > 14 ? 48 : ln.length > 11 ? 58 : ln.length > 9 ? 70 : ln.length > 7 ? 84 : 104;
    g.font = `900 ${size}px Arial`;
    g.fillStyle = i === 0 ? accent : "#ffffff";
    g.fillText(ln, 320, 160 + (i - (n - 1) / 2) * 104 + size * 0.36);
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
const M = (color: string, rough = 0.9) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 });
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

/* ---------- props: har prop alag, character se mixup nahi ---------- */
function buildDoorFrame() { // bara frame, character us ke saamne saaf khada
  const g = new THREE.Group(); const B = new Builder();
  B.box(0.34, 3.6, 0.4, M("#92400e", 0.85), -1.05, 1.8, 0, 0.04);
  B.box(0.34, 3.6, 0.4, M("#92400e", 0.85), 1.05, 1.8, 0, 0.04);
  B.box(2.45, 0.38, 0.42, M("#78350f", 0.85), 0, 3.72, 0, 0.04);
  B.box(1.78, 3.42, 0.08, M("#e0f2fe", 0.95), 0, 1.71, -0.16, 0.02); // peeche halki deewar
  g.add(B.done()); return g;
}
function buildCrack() { // lintel par daraar ki lakeerein
  const g = new THREE.Group(); const B = new Builder();
  const pts: [number, number, number][] = [[-0.5, 0.1, 0.5], [-0.25, -0.12, -0.4], [0.05, 0.08, 0.45], [0.35, -0.1, -0.5], [0.6, 0.05, 0.4]];
  for (const [x, y, r] of pts) B.box(0.07, 0.42, 0.05, M("#1c1917", 0.9), x, y, 0, 0.01, [0, 0, r]);
  g.add(B.done()); return g;
}
function buildTable() { // mazboot table: moti top, chaar taangein kinaron par
  const g = new THREE.Group(); const B = new Builder();
  B.box(2.9, 0.24, 1.25, M("#b45309", 0.8), 0, 2.62, 0, 0.05);
  B.box(2.6, 0.14, 1.0, M("#92400e", 0.85), 0, 2.44, 0, 0.03);
  for (const [x, z] of [[-1.28, 0.45], [1.28, 0.45], [-1.28, -0.45], [1.28, -0.45]] as [number, number][])
    B.box(0.24, 2.5, 0.24, M("#78350f", 0.85), x, 1.25, z, 0.04);
  g.add(B.done()); return g;
}
function buildTV() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.5, 0.92, 0.12, M("#111827", 0.6), 0, 0, 0, 0.04);
  B.box(1.34, 0.76, 0.04, EM("#38bdf8", 0.7), 0, 0, 0.07, 0.02);
  B.box(0.7, 0.09, 0.34, M("#1f2937", 0.7), 0, -0.56, 0, 0.02);
  g.add(B.done()); return g;
}
function buildLamp() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.05, 1.15, M("#374151", 0.7), 0, 0.58, 0, [0, 0, 0], 10);
  B.cyl(0.3, 0.08, M("#374151", 0.7), 0, 0.04, 0, [0, 0, 0], 20);
  B.cyl(0.34, 0.5, EM("#fde68a", 0.75), 0, 1.38, 0, [0, 0, 0], 20, 0.2);
  g.add(B.done()); return g;
}
function buildBookcase() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.15, 2.3, 0.42, M("#92400e", 0.85), 0, 1.15, -0.08, 0.04);
  const cols = ["#dc2626", "#2563eb", "#16a34a", "#f59e0b", "#7c3aed", "#ec4899"];
  for (let shelf = 0; shelf < 3; shelf++)
    for (let i = 0; i < 5; i++)
      B.box(0.16, 0.52, 0.3, M(cols[(shelf * 5 + i) % 6], 0.85), -0.42 + i * 0.21, 0.55 + shelf * 0.68, 0.1, 0.02);
  g.add(B.done()); return g;
}
function buildGlass() { // sheeshe ke tukde (girne wale)
  const g = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const s = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 4),
      new THREE.MeshStandardMaterial({ color: "#bae6fd", transparent: true, opacity: 0.85, roughness: 0.25 }));
    s.position.set((i % 4 - 1.5) * 0.3, (Math.floor(i / 4) - 0.5) * 0.5, 0);
    s.rotation.z = i * 0.9; s.userData.noInk = true; g.add(s);
  }
  return g;
}
function buildHouseCross() { // cross-section ghar: doorway aur deewar ek rang
  const g = new THREE.Group(); const B = new Builder();
  const wall = M("#fbbf24", 0.9);
  B.box(0.3, 2.2, 0.3, wall, -1.15, 1.1, 0, 0.03);
  B.box(0.3, 2.2, 0.3, wall, 1.15, 1.1, 0, 0.03);
  B.box(0.85, 2.2, 0.3, wall, -0.55, 1.1, 0, 0.03); // deewar hissa
  B.box(0.3, 1.55, 0.3, wall, 0.62, 0.78, 0, 0.03); // doorway ka kinara, wahi rang
  B.box(2.9, 0.34, 0.55, M("#b91c1c", 0.9), 0, 2.5, 0, 0.04, [0, 0, 0.0]); // chhat
  B.box(2.6, 0.18, 0.4, M("#92400e", 0.9), 0, 0.09, 0, 0.02); // bunyaad
  B.box(0.58, 1.55, 0.06, M("#451a03", 0.95), 0.17, 0.78, -0.1, 0.01); // doorway ka andhera khula hissa
  g.add(B.done()); return g;
}
function buildBricks() { // girti eentein (bahar wala khatra)
  const g = new THREE.Group(); const B = new Builder();
  const pos: [number, number, number][] = [[-0.4, 0.15, 0.2], [0.1, 0.15, -0.3], [0.5, 0.15, 0.35], [-0.15, 0.42, 0.1], [0.35, 0.42, -0.15]];
  for (const [x, y, r] of pos) B.box(0.52, 0.26, 0.3, M("#b91c1c", 0.9), x, y, 0, 0.03, [0, 0, r]);
  g.add(B.done()); return g;
}
function buildInsideWall() { // andar wali deewar ka saaf panel
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.5, 3.4, 0.34, M("#93c5fd", 0.9), 0, 1.7, 0, 0.04);
  B.box(1.6, 0.3, 0.4, M("#2563eb", 0.9), 0, 3.45, 0, 0.03);
  g.add(B.done()); return g;
}
function buildWindow() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.25, 1.6, 0.12, M("#0369a1", 0.8), 0, 0, 0, 0.03);
  B.box(1.05, 1.4, 0.06, EM("#7dd3fc", 0.45), 0, 0, 0.06, 0.02);
  B.box(0.09, 1.4, 0.08, M("#0369a1", 0.8), 0, 0, 0.09, 0.01);
  B.box(1.05, 0.09, 0.08, M("#0369a1", 0.8), 0, 0, 0.09, 0.01);
  g.add(B.done()); return g;
}

const F_ = (p: Partial<Face>): Face => ({ eyes: "O", mouth: "line", brows: { ang: 0.05, height: 0.01 }, ...p });
const panic = F_({ mouth: "o", mouthOpen: 0.85, brows: { ang: -0.32, height: 0.09 } });
const blank = F_({ mouth: "o", mouthOpen: 0.55, brows: { ang: -0.22, height: 0.06 } });
const smile = F_({ mouth: "smile", mouthOpen: 0.7, brows: { ang: 0.1, height: 0.03 } });
const proud = F_({ mouth: "smile", mouthOpen: 0.55, brows: { ang: 0.16, height: 0.02 } });
const stern = F_({ mouth: "teeth", brows: { ang: 0.34, height: -0.02 } });
const standFeet = { footR: { p: [-0.35, -1.18, 0.08] as V3, heading: 0 }, footL: { p: [0.35, -1.18, 0.08] as V3, heading: 0 } };
// ghutnon wala pose: hips neeche, paon peeche simte, haath farsh/sar par
const kneelFeet = { footR: { p: [-0.42, -1.18, -0.25] as V3, heading: 0 }, footL: { p: [0.42, -1.18, -0.25] as V3, heading: 0 } };
const POSES: Partial<Pose3>[] = [
  { handR: [1.05, 1.8, 0.6], handL: [-1.05, 1.8, 0.6], head: { turn: 0.3, tilt: -0.06 }, face: panic }, // 0 hook frame pakda
  { handR: [0.95, 1.6, 0.6], handL: [-0.9, 1.3, 0.6], head: { turn: 0.45, tilt: 0 }, face: proud }, // 1 purani seekh
  { handR: [0.9, 1.95, 0.6], handL: [-0.9, 1.9, 0.6], head: { turn: 0.3, tilt: -0.16 }, face: panic }, // 2 daraar oopar dekho
  { handR: [1.2, 1.5, 0.62], handL: [-0.85, 1.15, 0.6], head: { turn: 0.55, tilt: 0 }, face: stern }, // 3 cross-section ishara
  { handR: [0.55, 2.05, 0.62], handL: [-0.55, 2.05, 0.62], head: { turn: 0.4, tilt: 0.1 }, face: panic }, // 4 cover nahi, sar dhaka
  { handR: [1.1, 1.7, 0.62], handL: [-0.9, 1.25, 0.6], head: { turn: 0.55, tilt: -0.05 }, face: panic }, // 5 girti cheezein ishara
  { handR: [0.95, 1.85, 0.6], handL: [-0.9, 1.85, 0.6], head: { turn: 0.35, tilt: 0 }, face: stern }, // 6 bahar mat bhaago
  { handR: [1.0, 1.9, 0.6], handL: [-0.85, 1.2, 0.6], head: { turn: 0.4, tilt: 0 }, face: proud }, // 7 teen lafz ishara
  { hips: [0, -0.8, 0], ...kneelFeet, handR: [0.78, -1.02, 0.55], handL: [-0.78, -1.02, 0.55], lean: [0, 0.42], head: { turn: 0.3, tilt: 0.12 }, face: stern }, // 8 DROP haath ghutne
  { hips: [0, -0.8, 0], ...kneelFeet, handR: [0.82, -1.0, 0.55], handL: [-0.7, -0.95, 0.55], lean: [0, 0.42], head: { turn: 0.3, tilt: 0.08 }, face: stern }, // 9 rengna
  { hips: [0, -0.8, 0], ...kneelFeet, handR: [0.32, 0.98, 0.66], handL: [-0.78, -1.02, 0.55], lean: [0, 0.42], head: { turn: 0.3, tilt: 0.14 }, face: stern }, // 10 table neeche sar dhaka
  { hips: [0, -0.85, 0], ...kneelFeet, handR: [0.34, 0.95, 0.66], handL: [-0.34, 0.95, 0.66], lean: [0, 0.42], head: { turn: 0.3, tilt: 0.16 }, face: stern }, // 11 poora jism neeche
  { hips: [0, -0.8, 0], ...kneelFeet, handR: [1.28, -0.1, 0.6], handL: [-0.5, 0.6, 0.6], lean: [0, 0.42], head: { turn: 0.3, tilt: 0.08 }, face: stern }, // 12 HOLD ON taang pakdi
  { hips: [0, -0.8, 0], ...kneelFeet, handR: [1.28, -0.1, 0.6], handL: [-0.5, 0.6, 0.6], lean: [0, 0.42], head: { turn: 0.3, tilt: 0.08 }, face: panic }, // 13 table ke sath hilo
  { hips: [0, -0.82, 0], ...kneelFeet, handR: [0.34, 0.95, 0.66], handL: [-0.34, 0.95, 0.66], lean: [0, 0.42], head: { turn: 0.3, tilt: 0.18 }, face: stern }, // 14 deewar paas jhuka
  { handR: [1.0, 1.6, 0.6], handL: [-0.85, 1.2, 0.6], head: { turn: 0.45, tilt: 0 }, face: proud }, // 15 bahar khuli jagah
  { hips: [0, -0.8, 0], ...kneelFeet, handR: [0.34, 0.95, 0.66], handL: [-0.34, 0.95, 0.66], lean: [0, 0.42], head: { turn: 0.3, tilt: 0.14 }, face: stern }, // 16 aftershock dobara drop
  { handR: [1.0, 1.85, 0.58], handL: [-0.72, 0.62, 0.62], head: { turn: 0.3, tilt: 0.03 }, face: smile }, // 17 comment
];
const BLINKS = [111, 186, 283, 386, 461, 541, 654, 733, 834, 931, 1030, 1122, 1229, 1336, 1450, 1564, 1678, 1784, 1872, 1950, 2053, 2163, 2270, 2347, 2439]; // natural blink every 2.5-3.8s (Ali 26 Dec)
const SHAKE = [0, 1, 2, 4, 5, 6, 8, 9, 10, 11, 12, 13, 14, 16];
function poseAt(sc: number, F: number): Pose3 {
  const t = F / FPS;
  const pose: Pose3 = JSON.parse(JSON.stringify({ hips: [0, 0, 0], turn: 0, ...standFeet, face: smile, ...POSES[sc] }));
  const breath = Math.sin(t * 2.6);
  pose.hips[1] += breath * 0.016 + Math.abs(Math.sin(t * 3.4)) * 0.02;
  if (SHAKE.includes(sc)) pose.hips[0] += Math.sin(F * 1.35) * 0.035; // zalzale ki harkat jism mein
  if (pose.head) { pose.head.tilt = (pose.head.tilt ?? 0) + Math.sin(t * 1.7) * 0.03;
    pose.head.turn = (pose.head.turn ?? 0) + Math.sin(t * 1.2) * 0.045; }
  pose.handL[1] += breath * 0.02 + Math.sin(F * 2.6 + 1.4) * 0.015;
  pose.handR[1] += Math.sin(F * 2.9) * 0.015;
  pose.face.blink = Math.max(pose.face.blink ?? 0, blinkAt(F, BLINKS));
  pose.face.eyesY = Math.sin(t * 0.9) * 0.012;
  const tk = talk(F, WORDS);
  if (tk.talking) { pose.face.mouth = "talk"; pose.face.talk = tk.mouth; }
  const runPose = (speed: number) => {
    const ph = t * speed;
    pose.footR.p = [Math.sin(ph) * 0.62, -1.18 + Math.max(0, Math.cos(ph)) * 0.34, 0.08];
    pose.footL.p = [Math.sin(ph + Math.PI) * 0.62, -1.18 + Math.max(0, Math.cos(ph + Math.PI)) * 0.34, 0.08];
    pose.handR[0] = 0.95 + Math.sin(ph + Math.PI) * 0.34; pose.handR[1] = 1.5 + Math.cos(ph) * 0.16;
    pose.handL[0] = -0.85 + Math.sin(ph) * 0.34; pose.handL[1] = 1.2 + Math.cos(ph + Math.PI) * 0.16;
    pose.lean = [0.16, 0]; pose.hips[1] += Math.abs(Math.sin(ph)) * 0.07;
  };
  if (sc === 1) runPose(9.5); // frame ki taraf bhaagna
  if (sc === 2 || sc === 4) { pose.hips[1] += Math.abs(Math.sin(t * 6.4)) * 0.04;
    pose.handR[0] += Math.sin(F * 1.9) * 0.12; pose.handL[0] += Math.cos(F * 1.9) * 0.12; }
  if (sc === 6) { // mana: dono haath + sar naa
    pose.handR[0] = 0.95 + Math.sin(F * 2.2) * 0.22; pose.handL[0] = -0.9 + Math.cos(F * 2.2) * 0.22;
    if (pose.head) pose.head.turn += Math.sin(t * 5.2) * 0.14; }
  if (sc === 7) { pose.handR[0] = 1.0 + Math.sin(t * 4.4) * 0.18; pose.handR[1] = 1.9 + Math.cos(t * 4.4) * 0.1;
    pose.hips[1] += Math.abs(Math.sin(t * 4.4)) * 0.04; }
  if (sc === 8) { pose.hips[1] += Math.sin(F * 1.35) * 0.03; } // ghutnon par hilna
  if (sc === 9) { // rengna: haath aage peeche taal mein
    pose.handR[0] = 0.82 + Math.sin(t * 5.6) * 0.2; pose.handL[0] = -0.7 + Math.sin(t * 5.6 + Math.PI) * 0.2;
    pose.hips[0] += Math.sin(t * 5.6) * 0.05; pose.hips[1] += Math.abs(Math.sin(t * 5.6)) * 0.03; }
  if (sc === 13) pose.hips[0] += Math.sin(t * 2.2) * 0.09; // table ke sath khisakna
  if (sc === 17) { pose.handR[0] = 1.0 + Math.sin(F * 2.2) * 0.2;
    pose.handR[1] = 1.88 + Math.cos(F * 2.2) * 0.08;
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
  // horizontal rang-bandiyan topic rang par: halka neela kamra, warning amber strip
  flat(28,0.42,"#f59e0b",0,7.95,-3.52);
  flat(28,1.5,"#93c5fd",0,4.9,-3.53,0,0.35);
  flat(28,0.9,"#64748b",0,2.15,-3.53,0,0.3);
  // converging zameen lakeerein subject/vanishing point ki taraf
  for (const sx of [-2.6,-1.3,0,1.3,2.6]) {
    const len=7.5, ang=Math.atan2(3.2, sx===0?0.001:-sx)*0+Math.atan2(-sx,7.5);
    const m=new THREE.Mesh(new THREE.BoxGeometry(0.07,0.02,len),
      new THREE.MeshBasicMaterial({color:"#fef3c7",transparent:true,opacity:0.45,depthWrite:false}));
    m.position.set(sx*0.62,0.015,0.4); m.rotation.y=ang; m.userData.noInk=true; g.add(m);
  }
  // kata hua foreground prop neeche kinare par (caption ke oopar nahi), saaya right
  const fg=new THREE.Group(); fg.name="bgFg";
  // kati tooti deewar left kinare se, einten zameen par judi, oopar jagged
  const cols:[number,number][]=[[-3.4,5],[-2.9,6],[-2.4,4],[-1.9,5],[-1.45,3]];
  for (const [cx,rows] of cols) {
    for (let r=0;r<rows;r++) {
      const brick=new THREE.Mesh(new THREE.BoxGeometry(0.46,0.23,0.34),
        M((r+Math.round(cx*10))%2?"#b45309":"#9a3412",0.9));
      brick.position.set(cx+(r%2?0.05:-0.03),0.08+r*0.25,2.25); brick.rotation.z=(r%2?0.02:-0.02); fg.add(brick);
    }
  }
  for (const [fx,fz,frz] of [[-1.55,2.6,0.4],[-2.15,2.68,-0.3],[-1.15,2.5,0.9]] as [number,number,number][]) {
    const fallen=new THREE.Mesh(new THREE.BoxGeometry(0.42,0.17,0.3),M("#a16207",0.92));
    fallen.position.set(fx,0.03,fz); fallen.rotation.y=frz; fg.add(fallen);
  }
  // dusra kata prop right kinare: jhuki tooti slab, eint sahara
  const slab=new THREE.Mesh(new THREE.BoxGeometry(1.95,0.14,0.85),M("#94a3b8",0.85));
  slab.position.set(2.4,0.36,2.3); slab.rotation.z=-0.15; fg.add(slab);
  const support=new THREE.Mesh(new THREE.BoxGeometry(0.4,0.58,0.5),M("#9a3412",0.9));
  support.position.set(3.0,0.22,2.3); fg.add(support);
  const crackLine=new THREE.Mesh(new THREE.BoxGeometry(1.1,0.03,0.07),M("#334155",0.9));
  crackLine.position.set(2.3,0.47,2.32); crackLine.rotation.z=-0.15; crackLine.rotation.y=0.35; fg.add(crackLine);
  const sh=new THREE.Mesh(new THREE.CircleGeometry(1.5,28),
    new THREE.MeshBasicMaterial({color:"#334155",transparent:true,opacity:0.32,depthWrite:false}));
  sh.rotation.x=-Math.PI/2; sh.scale.set(1.25,0.22,1); sh.position.set(-2.05,0.02,2.38); sh.userData.noInk=true; fg.add(sh);
  g.add(fg);
  return g;
}

function mountWorld(scene: THREE.Scene, gl: THREE.WebGLRenderer) {
  gl.shadowMap.enabled = false; gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.18;
  const L = mountLights(scene, gl);
  const root = new THREE.Group(); scene.add(root);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(26, 18), MT(wallTex, 0.98));
  wall.position.set(0, 4.2, -3.6); wall.userData.noInk = true; root.add(wall);
  const key = new THREE.PointLight("#fff7cc", 18, 20, 1.6); key.position.set(2.2, 5.2, 3.4); root.add(key);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 15), MT(floorTex, 0.95));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -0.02, 1.6); floor.receiveShadow = true; floor.userData.noInk = true; root.add(floor);
  root.add(bgStyleLayer());
  const doorFrame = buildDoorFrame(); doorFrame.position.set(-0.55, 0, -1.15); root.add(doorFrame);
  const crack = buildCrack(); crack.position.set(-0.55, 3.72, -0.9); root.add(crack);
  const table = buildTable(); table.position.set(0.55, 0, -0.55); root.add(table);
  const tv = buildTV(); tv.position.set(1.55, 3.1, -1.0); root.add(tv);
  const lamp = buildLamp(); lamp.position.set(1.85, 0, -0.85); root.add(lamp);
  const bookcase = buildBookcase(); bookcase.position.set(1.8, 0, -1.25); root.add(bookcase);
  const glass = buildGlass(); glass.position.set(1.35, 2.6, -0.7); root.add(glass);
  const houseCross = buildHouseCross(); houseCross.position.set(1.35, 0.55, -1.1); root.add(houseCross);
  const bricks = buildBricks(); bricks.position.set(1.7, 0, -0.7); root.add(bricks);
  const insideWall = buildInsideWall(); insideWall.position.set(1.55, 0, -0.8); root.add(insideWall);
  const win = buildWindow(); win.position.set(1.7, 3.3, -1.05); root.add(win);
  const chipAt = (lines2: string[], w: number, accent?: string) => {
    const c = chip(lines2, w, accent); c.position.set(0.1, 5.42, 0.25); root.add(c); return c;
  };
  const chips: Record<string, THREE.Mesh> = {
    taught: chipAt(["RUN TO", "THE DOOR?"], 2.6, "#fca5a5"),
    hurt: chipAt(["IT CAN", "HURT YOU"], 2.6, "#fca5a5"),
    noStronger: chipAt(["NO STRONGER", "THAN THE HOUSE"], 3.0, "#fca5a5"),
    zeroCover: chipAt(["ZERO COVER", "FROM FALLING"], 2.9, "#fca5a5"),
    realDanger: chipAt(["FALLING THINGS", "HURT MOST"], 2.9, "#fca5a5"),
    dontRun: chipAt(["DON'T RUN", "OUTSIDE"], 2.7, "#fca5a5"),
    drop: chipAt(["1 · DROP"], 2.7, "#a3e635"),
    cover: chipAt(["2 · COVER"], 2.7, "#a3e635"),
    holdOn: chipAt(["3 · HOLD ON"], 2.9, "#a3e635"),
    handsKnees: chipAt(["HANDS + KNEES", "DROP FIRST"], 2.9, "#a3e635"),
    crawl: chipAt(["YOU CAN", "STILL CRAWL"], 2.7, "#a3e635"),
    underTable: chipAt(["UNDER A", "STURDY TABLE"], 2.9, "#a3e635"),
    wholeBody: chipAt(["WHOLE BODY", "UNDER IT"], 2.8, "#a3e635"),
    holdTable: chipAt(["HOLD ON", "TILL IT STOPS"], 2.9, "#a3e635"),
    moveWith: chipAt(["IT MOVES?", "MOVE WITH IT"], 2.9, "#a3e635"),
    insideWall: chipAt(["NO TABLE?", "INSIDE WALL"], 2.8, "#a3e635"),
    damaged: chipAt(["LEAVE A", "DAMAGED HOUSE"], 2.9, "#fde047"),
    aftershock: chipAt(["AFTERSHOCKS!", "DROP AGAIN"], 2.9, "#fca5a5"),
    doorwayOrTable: chipAt(["DOORWAY", "OR TABLE?"], 2.7, "#a3e635"),
  };
  const xIcon = icon("x", 1.2); root.add(xIcon);
  const tickIcon = icon("tick", 1.2); root.add(tickIcon);
  const chars = new THREE.Group(); chars.scale.setScalar(D); root.add(chars);

  const apply = (sc: number, F: number) => {
    const t = F / FPS, q = sceneQ(F), e = ease(q);
    const shakeAmp = SHAKE.includes(sc) ? 1 : 0;
    root.position.x = Math.sin(F * 1.35) * 0.035 * shakeAmp;
    root.position.y = Math.cos(F * 1.7) * 0.022 * shakeAmp;
    doorFrame.visible = [0, 1, 2, 4].includes(sc);
    if (doorFrame.visible) doorFrame.rotation.z = Math.sin(F * 1.35) * 0.012 * shakeAmp;
    crack.visible = sc === 2;
    table.visible = [8, 9, 10, 11, 12, 13].includes(sc);
    if (table.visible) {
      const slide = sc === 13 ? Math.sin(t * 2.2) * 0.16 : 0;
      table.position.x = 0.55 + slide + Math.sin(F * 1.35) * 0.02 * shakeAmp;
      table.rotation.z = Math.sin(F * 1.35) * 0.008 * shakeAmp;
    }
    // girti cheezein hamesha right side, character (left) se saaf door
    tv.visible = sc === 5;
    if (tv.visible) { const p = ease(Math.min(1, q * 1.7));
      tv.position.set(1.15, 3.15 - p * 1.85, -1.0); tv.rotation.z = -p * 0.85; }
    lamp.visible = [4, 5].includes(sc);
    if (lamp.visible) { const p = sc === 4 ? ease(Math.min(1, q * 1.8)) : 1;
      lamp.position.set(sc === 5 ? 0.4 : 1.5, 0, -0.15); lamp.rotation.z = -p * 1.25; }
    bookcase.visible = sc === 5;
    if (bookcase.visible) { const p = ease(clamp((q - 0.25) * 1.6));
      bookcase.position.x = 2.0; bookcase.rotation.z = -p * 0.5; bookcase.position.y = -p * 0.2; }
    glass.visible = [4, 5, 16].includes(sc);
    if (glass.visible) { const p = ease(Math.min(1, q * 1.6));
      glass.position.set(1.65, 2.75 - p * 1.7, -0.7); glass.rotation.z = p * 1.2; }
    houseCross.visible = [3, 15, 17].includes(sc);
    if (houseCross.visible) houseCross.position.y = 0.55 + Math.sin(t * 2.2) * 0.02;
    bricks.visible = [6, 15].includes(sc);
    if (bricks.visible) { const p = sc === 6 ? ease(Math.min(1, q * 1.7)) : 1; bricks.position.y = (1 - p) * 1.5; bricks.rotation.z = (1 - p) * 0.35; }
    insideWall.visible = sc === 14;
    win.visible = sc === 16;
    if (win.visible) win.rotation.z = Math.sin(F * 1.35) * 0.02;
    const show = (c: THREE.Mesh, on: boolean) => { c.visible = on;
      if (on) c.scale.setScalar(0.94 + Math.sin(t * 3.6) * 0.035); };
    show(chips.taught, sc === 1); show(chips.hurt, sc === 2); show(chips.noStronger, sc === 3);
    show(chips.zeroCover, sc === 4); show(chips.realDanger, sc === 5); show(chips.dontRun, sc === 6);
    // teen lafz ek ek karke, VO ke sath
    show(chips.drop, sc === 7 && F >= wf("Drop", 0) && F < wf("Cover", 0));
    show(chips.cover, sc === 7 && F >= wf("Cover", 0) && F < wf("Hold", 0));
    show(chips.holdOn, sc === 7 && F >= wf("Hold", 0));
    show(chips.handsKnees, sc === 8); show(chips.crawl, sc === 9); show(chips.underTable, sc === 10);
    show(chips.wholeBody, sc === 11); show(chips.holdTable, sc === 12); show(chips.moveWith, sc === 13);
    show(chips.insideWall, sc === 14); show(chips.damaged, sc === 15); show(chips.aftershock, sc === 16);
    show(chips.doorwayOrTable, sc === 17);
    const xOn = [2, 4, 6].includes(sc), tickOn = [10, 12, 14, 15].includes(sc);
    xIcon.visible = xOn; tickIcon.visible = tickOn;
    const popS = 1 + Math.sin(t * 4.2) * 0.06;
    xIcon.position.set(-1.62, 4.35, -0.6); xIcon.scale.setScalar(popS * 0.82);
    tickIcon.position.set(-1.62, 4.35, -0.6); tickIcon.scale.setScalar(popS * 0.82);
    void e;
  };
  return {
    root, chars, apply,
    load: async () => { /* halka neela kamra hi background hai */ },
    update: (sc: number, cam: THREE.PerspectiveCamera) => {
      const e = L.blend("afternoon", "afternoon", 0);
      e.character.color = "#fff6e8"; e.character.ambient = "#dbeafe";
      L.light.fit(cam, 40, 26); scene.userData.camera = cam;
      INK.color.set("#172554");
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
const PUNCH: [string, number][] = [["safest", 0], ["frame", 0], ["hurt", 0], ["stronger", 0],
  ["zero", 0], ["injuries", 0], ["risky", 0], ["instead", 0], ["down", 0], ["crawl", 0],
  ["desk", 0], ["can", 0], ["stops", 0], ["early", 0], ["wall", 0], ["away", 0],
  ["aftershocks", 0], ["table", 3]];
const punchAt = (F: number) => { let v = 0; for (const [w, k] of PUNCH) { const d = F - wf(w, k);
  if (d >= 0 && d < 22) v = Math.max(v, Math.sin(Math.min(1, d / 22) * Math.PI) * 2.2); } return v; };
const camAt = (F: number): Cam => {
  const sc = sceneOf(F), q = sceneQ(F), e = ease(q), c = CAMS[sc];
  const pan = (sc % 2 ? -1 : 1) * 0.16;
  let a: V3 = [c.pos[0] + pan, c.pos[1] + 0.12, c.pos[2] + 0.42];
  let b: V3 = [c.pos[0] - pan * 0.6, c.pos[1] - 0.03, c.pos[2] - 0.3];
  if (sc === 0) { a = [0.3, 3.35, 8.2]; b = [-0.1, 3.25, 7.7]; }
  const sway = Math.sin(F * 0.085) * 0.028 + (SHAKE.includes(sc) ? Math.sin(F * 1.35) * 0.03 : 0);
  const tgt: V3 = [c.target[0] + Math.sin(F * 0.06) * 0.025, c.target[1] + Math.sin(F * 0.05) * 0.018, c.target[2]];
  return {
    pos: [mix(a[0], b[0], e) + sway, mix(a[1], b[1], e) + Math.sin(F * 0.1) * 0.02, mix(a[2], b[2], e)],
    target: tgt,
    fov: c.fov + mix(1.0, -1.0, e) - punchAt(F),
  };
};
// character left, props right; table scenes mein character table ke neeche
// darmiyan mein saaf, taangon se faasla — mixup nahi
const charAt = (sc: number, F: number): { pos: V3; scale: number } => {
  const t = F / FPS, bob = Math.abs(Math.sin(t * 3.4)) * 0.035;
  if ([0, 1, 2].includes(sc)) return { pos: [-0.55, 1.2 + bob, 0.05], scale: 1.86 }; // frame ke saamne
  if (sc === 4) return { pos: [-0.75, 1.2 + bob, 0.05], scale: 1.86 };
  if ([8, 9].includes(sc)) return { pos: [-0.7, 1.2, 0.15], scale: 1.86 }; // table ki taraf rengna
  if ([10, 11, 12, 13].includes(sc)) {
    const slide = sc === 13 ? Math.sin(t * 2.2) * 0.16 : 0;
    return { pos: [0.45 + slide, 1.2, 0.15], scale: 1.86 }; // table ke neeche saaf
  }
  if (sc === 14) return { pos: [0.55, 1.2, 0.15], scale: 1.86 }; // deewar ke paas
  if (sc === 16) return { pos: [-0.55, 1.2, 0.15], scale: 1.86 };
  return { pos: [-0.95, 1.2 + bob, 0.05], scale: 1.86 };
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
    const S = charAt(sc, F);
    const wrap = new THREE.Group();
    wrap.position.set(S.pos[0] / D, S.pos[1] / D, S.pos[2] / D);
    wrap.scale.setScalar(S.scale);
    const localCam = camD.clone().sub(wrap.position).divideScalar(S.scale);
    const env: Env = { cam: [localCam.x, localCam.y, localCam.z], light: [keyD.x, keyD.y, keyD.z],
      shadow: e.character.shadow, shadowStrength: e.character.shadowStrength, shadowLength: e.character.shadowLength };
    const g = buildCharacter(poseAt(sc, F), homeStyle, env);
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
        <div style={{ fontSize: 80, whiteSpace: "nowrap" }}>DOORWAY =</div>
        <div style={{ fontSize: 96, whiteSpace: "nowrap" }}><span style={{ color: "#fca5a5" }}>SAFEST?</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#dbeafe" }}>
    <ThreeCanvas width={WIDTH} height={HEIGHT} gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 60, near: 0.05, far: 400 }}>
      <Inner />
    </ThreeCanvas>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 82% 72% at 50% 46%, rgba(0,0,0,0) 58%, rgba(8,47,73,0.3) 100%)", pointerEvents: "none" }} />
    <Hook />
    <Captions />
  </AbsoluteFill>
);

const Root: React.FC = () => (
  <Composition id="ChristmasFilm" component={Film} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);
registerRoot(Root);
