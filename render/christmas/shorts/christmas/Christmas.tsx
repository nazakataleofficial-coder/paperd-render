// PaperD Films survival sample · "If the Elevator Falls, Don't Jump"
// Strategy inspiration only (wrong-instinct hook, numbers, real case at end);
// topic/script/character original. Facts: jump ~4 m/s vs ~30 m/s fall (ScienceABC,
// U. Illinois Physics Van); Betty Lou Oliver 75 floors 1945 (Guinness, USNI).
// Character FINAL lock: gol face + wahi torso, patli kaali lakir tangen/baazu,
// chhote haath 0.48, sirf baal/dressing topic wali (office shirt + tie).
// Camera TEZ: continuously hilta, subject focus, punch zoom har beat par.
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
// 14 scenes, har scene 1.5-3s ke shots mein camera cut/punch ke sath
const STARTS = ["If the elevator", "Imagine the cables", "You drop at", "Your best jump", "Worse in free",
  "Standing stiff is", "So do this", "First hit every", "Second grip the", "Third lie flat",
  "Do not climb", "Nothing guarantees", "In 1945 Betty", "Send this to"].map(seqF);
export const BOUNDS = [0, ...STARTS.slice(1).map((f) => Math.max(1, f - 5)), FRAMES];
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < 14; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };

const heroStyle: Style3 = {
  stripeA: "#1d4ed8", stripeB: "#dbeafe", bandana: "#1e3a5f", dots: "#fff7ed",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  mark: { t: "freckles" },
  hat: null,
  hair: { color: "#2b2118", theta: 0.78, amp: 0.05, spikes: 3, tufts: 0, vol: 0.03 },
  clothes: [
    { t: "plain", color: "#e8eef7" },
    { t: "panel", s0: 0.04, s1: 1.16, a: 0.15, color: "#b91c1c" },
    { t: "buttons", ang: 0.3, s0: 0.3, s1: 0.95, n: 3, r: 0.04, color: "#334155" },
    { t: "band", s0: 0.02, s1: 0.1, color: "#1d4ed8" },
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
  gr.addColorStop(0, "#334155"); gr.addColorStop(0.55, "#475569"); gr.addColorStop(1, "#1e293b");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 8; i++) { g.fillStyle = "rgba(226,232,240,0.10)"; g.fillRect(i * 128, 0, 4, 1024); }
  for (let i = 0; i < 60; i++) {
    g.fillStyle = `rgba(251,191,36,${0.05 + (i % 4) * 0.04})`;
    g.beginPath(); g.arc((i * 173) % 1024, (i * 271) % 1024, 2 + (i % 3) * 1.6, 0, 7); g.fill();
  }
});
const floorTex = tex(1024, 512, (g) => {
  g.fillStyle = "#7f1d1d"; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? "#991b1b" : "#7f1d1d"; g.fillRect(i * 86, 0, 86, 512); }
  g.strokeStyle = "rgba(254,226,226,0.25)"; g.lineWidth = 3;
  for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(i * 86, 0); g.lineTo(i * 86, 512); g.stroke(); }
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(2, 1);
const chipTex = (lines: string[], accent = "#fde047") => tex(640, 320, (g) => {
  g.clearRect(0, 0, 640, 320);
  g.beginPath(); g.roundRect(14, 14, 612, 292, 46);
  g.fillStyle = "rgba(15,23,42,0.94)"; g.fill();
  g.lineWidth = 12; g.strokeStyle = "#f59e0b"; g.stroke();
  g.textAlign = "center";
  const n = lines.length;
  lines.forEach((ln, i) => {
    const size = ln.length > 13 ? 52 : ln.length > 10 ? 64 : ln.length > 8 ? 76 : 104;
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

/* ---------- props: elevator cab interior, button panel, shaft diagram, building ---------- */
function buildCab() {
  const g = new THREE.Group(); const B = new Builder();
  // back wall panels + doors (right), ceiling, side glow strips
  B.box(5.6, 6.4, 0.18, MT(wallTex, 0.9), 0, 3.1, -2.2, 0.03);
  B.box(1.15, 4.6, 0.14, M("#94a3b8", 0.45), 1.55, 2.3, -2.05, 0.02);
  B.box(1.15, 4.6, 0.14, M("#a8b6c8", 0.45), 2.72, 2.3, -2.05, 0.02);
  B.box(0.08, 4.6, 0.16, M("#1e293b", 0.7), 2.14, 2.3, -2.02, 0.01);
  B.box(2.5, 0.34, 0.2, M("#1e293b", 0.7), 2.14, 4.85, -2.02, 0.02);
  B.box(5.6, 0.3, 3.4, M("#1e293b", 0.8), 0, 6.15, -0.7, 0.03);
  B.box(3.4, 0.1, 1.1, EM("#fef9c3", 1.6), 0, 5.97, -0.7, 0.02);
  for (const sx of [-2.55, 0.55]) B.box(0.12, 5.6, 0.1, EM("#f59e0b", 1.1), sx, 3.0, -2.08, 0.02);
  // handrail across back
  B.cyl(0.055, 3.6, M("#d6b25e", 0.35), -0.7, 1.85, -1.85, [0, 0, Math.PI / 2], 14);
  for (const rx of [-2.3, -0.7, 0.9]) B.cyl(0.04, 0.35, M("#b08d3e", 0.4), rx, 1.85, -2.0, [Math.PI / 2, 0, 0], 10);
  g.add(B.done());
  return g;
}
function buildPanel() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(0.95, 2.5, 0.16, M("#1e293b", 0.55), 0, 0, 0, 0.04);
  B.box(0.8, 0.42, 0.06, EM("#dc2626", 0.9), 0, 0.92, 0.1, 0.02);
  g.add(B.done());
  const btns: THREE.Mesh[] = [];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 2; c++) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 20), EM("#fbbf24", 0.35));
    b.rotation.x = Math.PI / 2;
    b.position.set(-0.22 + c * 0.44, 0.45 - r * 0.42, 0.12);
    b.userData.noInk = true; g.add(b); btns.push(b);
  }
  g.userData.btns = btns;
  return g;
}
function buildShaft() {
  // cross-section diagram: tall shaft, floors, cab, cables, pit with coiled cables
  const g = new THREE.Group(); const B = new Builder();
  B.box(2.0, 6.6, 0.14, M("#0f172a", 0.9), 0, 3.0, -0.15, 0.03);
  for (let i = 0; i < 9; i++) {
    const y = 0.35 + i * 0.72;
    B.box(0.62, 0.1, 0.2, M("#475569", 0.85), -0.68, y, 0, 0.01);
    B.box(0.62, 0.1, 0.2, M("#475569", 0.85), 0.68, y, 0, 0.01);
    B.ball(0.07, EM(i % 2 ? "#fde047" : "#7dd3fc", 1.0), -0.68, y + 0.22, 0.05);
    B.ball(0.07, EM(i % 2 ? "#7dd3fc" : "#fde047", 1.0), 0.68, y + 0.22, 0.05);
  }
  B.box(2.0, 0.34, 0.3, M("#334155", 0.85), 0, -0.32, 0, 0.02);
  // coiled cables in pit (spring pile)
  for (let i = 0; i < 4; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42 - i * 0.06, 0.05, 8, 28), M("#94a3b8", 0.5));
    ring.rotation.x = Math.PI / 2; ring.position.set(0, -0.08 + i * 0.11, 0.05);
    g.add(ring);
  }
  g.add(B.done());
  const cab = new THREE.Group(); const CB = new Builder();
  CB.box(1.05, 1.25, 0.5, M("#b91c1c", 0.6), 0, 0, 0, 0.04);
  CB.box(0.85, 0.9, 0.06, EM("#fef9c3", 0.8), 0, 0.05, 0.27, 0.02);
  CB.box(1.15, 0.14, 0.56, M("#7f1d1d", 0.7), 0, 0.7, 0, 0.02);
  cab.add(CB.done()); g.add(cab);
  const cables: THREE.Mesh[] = [];
  for (const cx of [-0.3, 0, 0.3]) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1, 8), M("#e2e8f0", 0.4));
    g.add(c); cables.push(c);
  }
  g.userData.cab = cab; g.userData.cables = cables;
  return g;
}
function buildBuilding() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.7, 5.8, 0.7, M("#78716c", 0.9), 0, 2.6, 0, 0.03);
  B.box(1.1, 1.1, 0.7, M("#57534e", 0.9), 0, 6.0, 0, 0.03);
  B.cyl(0.05, 1.5, M("#44403c", 0.8), 0, 7.2, 0, [0, 0, 0], 8);
  for (let r = 0; r < 11; r++) for (let c = 0; c < 4; c++)
    B.box(0.24, 0.3, 0.05, EM((r + c) % 3 ? "#fde68a" : "#bae6fd", 0.75), -0.58 + c * 0.39, 0.35 + r * 0.5, 0.37, 0.01);
  g.add(B.done());
  return g;
}

const F_ = (p: Partial<Face>): Face => ({ eyes: "O", mouth: "line", brows: { ang: 0.05, height: 0.01 }, ...p });
const panic = F_({ mouth: "o", mouthOpen: 0.8, brows: { ang: -0.3, height: 0.08 } });
const blank = F_({ mouth: "o", mouthOpen: 0.55, brows: { ang: -0.22, height: 0.06 } });
const smile = F_({ mouth: "smile", mouthOpen: 0.7, brows: { ang: 0.1, height: 0.03 } });
const proud = F_({ mouth: "smile", mouthOpen: 0.55, brows: { ang: 0.16, height: 0.02 } });
const standFeet = { footR: { p: [-0.35, -1.18, 0.08] as V3, heading: 0 }, footL: { p: [0.35, -1.18, 0.08] as V3, heading: 0 } };
// haath hamesha torso ke saamne (z 0.6), patli kaali lakir kandhe se haath tak saaf
const POSES: Partial<Pose3>[] = [
  { handR: [1.05, 1.7, 0.6], handL: [-0.95, 1.6, 0.6], head: { turn: 0.35, tilt: -0.06 }, face: panic },   // hook panic
  { handR: [1.0, 1.9, 0.6], handL: [-0.9, 1.2, 0.6], head: { turn: 0.45, tilt: -0.14 }, face: panic },    // cables snap, oopar dekho
  { handR: [1.1, 1.8, 0.6], handL: [-1.0, 1.7, 0.6], head: { turn: 0.3, tilt: 0.1 }, face: panic },       // falling speed
  { handR: [1.0, 1.4, 0.6], handL: [-0.9, 1.0, 0.6], head: { turn: 0.42, tilt: -0.05 }, face: blank },    // jump math
  { handR: [1.15, 1.9, 0.6], handL: [-1.05, 1.85, 0.6], head: { turn: 0.25, tilt: 0.12 }, face: blank },   // weightless float
  { handR: [0.95, 0.75, 0.6], handL: [-0.85, 0.7, 0.6], head: { turn: 0.4, tilt: 0.1 }, face: blank },     // stiff standing
  { handR: [1.05, 1.6, 0.6], handL: [-0.9, 1.1, 0.6], head: { turn: 0.42, tilt: -0.04 }, face: proud },    // do this instead
  { handR: [1.25, 1.45, 0.65], handL: [-0.85, 0.9, 0.6], head: { turn: 0.55, tilt: -0.02 }, face: proud }, // buttons dabao
  { handR: [1.05, 1.35, 0.6], handL: [-1.1, 1.3, 0.55], head: { turn: 0.4, tilt: 0.0 }, face: proud },    // rail pakdo
  { handR: [0.7, 1.55, 0.65], handL: [-0.7, 1.55, 0.65], head: { turn: 0.3, tilt: 0.0 }, face: smile },    // lie flat (heroAt rotate)
  { handR: [1.05, 1.5, 0.6], handL: [-0.95, 1.45, 0.6], head: { turn: 0.45, tilt: -0.05 }, face: blank },  // doors mana
  { handR: [1.0, 1.4, 0.6], handL: [-0.9, 1.0, 0.6], head: { turn: 0.42, tilt: 0.02 }, face: proud },     // no guarantee
  { handR: [1.05, 1.65, 0.6], handL: [-0.9, 1.15, 0.6], head: { turn: 0.5, tilt: -0.1 }, face: blank },    // Betty 1945
  { handR: [1.05, 1.8, 0.55], handL: [-0.85, 0.95, 0.6], head: { turn: 0.38, tilt: 0.02 }, face: smile }, // share/comment
];
const BLINKS = [190, 420, 650, 900, 1150, 1400, 1650, 1900, 2150, 2400];
function animPose(sc: number, F: number): Pose3 {
  const t = F / FPS;
  const pose: Pose3 = JSON.parse(JSON.stringify({ hips: [0, 0, 0], turn: 0, ...standFeet, face: smile, ...POSES[sc] }));
  const breath = Math.sin(t * 2.6);
  pose.hips[1] += breath * 0.016 + Math.abs(Math.sin(t * 3.4)) * 0.025;
  if (pose.head) { pose.head.tilt = (pose.head.tilt ?? 0) + Math.sin(t * 1.7) * 0.035;
    pose.head.turn = (pose.head.turn ?? 0) + Math.sin(t * 1.2) * 0.05; }
  pose.handL[1] += breath * 0.02 + Math.sin(F * 2.6 + 1.4) * 0.015;
  pose.handR[1] += Math.sin(F * 2.9) * 0.015;
  pose.face.blink = Math.max(pose.face.blink ?? 0, blinkAt(F, BLINKS));
  pose.face.eyesY = Math.sin(t * 0.9) * 0.012;
  const tk = talk(F, WORDS);
  if (tk.talking) { pose.face.mouth = "talk"; pose.face.talk = tk.mouth; }
  const q = sceneQ(F);
  if (sc === 0 || sc === 2) { pose.hips[1] += Math.abs(Math.sin(t * 6.2)) * 0.07; // panic: baazu zor se hilao
    pose.handR[0] += Math.sin(F * 1.9) * 0.22; pose.handR[1] += Math.cos(F * 1.9) * 0.18;
    pose.handL[0] += Math.cos(F * 1.9) * 0.22; pose.handL[1] += Math.sin(F * 1.9) * 0.18;
    if (pose.head) pose.head.turn += Math.sin(t * 5.0) * 0.12; }
  if (sc === 1) { // cables snap: oopar ishara, sar oopar
    pose.handR = [0.95, 2.05 + Math.sin(F * 2.4) * 0.08, 0.6];
    if (pose.head) pose.head.tilt -= 0.16 + Math.sin(t * 4.0) * 0.04; }
  if (sc === 3) { // KUDNA asal dikhao: jhukna phir chhalang, tangen sikudna, baazu jhoolna
    const cyc = (t * 0.85) % 1, leap = Math.sin(cyc * Math.PI);
    pose.hips[1] += leap * 0.34 - (cyc < 0.18 ? (0.18 - cyc) * 0.55 : 0);
    pose.handR[1] = 0.9 + leap * 1.05; pose.handL[1] = 0.85 + leap * 1.0;
    pose.handR[0] = 1.0 - leap * 0.18; pose.handL[0] = -0.9 + leap * 0.18;
    pose.footR.p[1] = -1.18 + leap * 0.42; pose.footL.p[1] = -1.18 + leap * 0.36;
    pose.footR.p[0] = -0.35 + leap * 0.16; pose.footL.p[0] = 0.35 - leap * 0.16; }
  if (sc === 4) { pose.hips[1] += Math.sin(t * 2.0) * 0.13; // weightless: poora jism tairta, tangen latakti jhoolti
    pose.handR[1] += Math.sin(t * 1.8) * 0.16; pose.handL[1] += Math.cos(t * 1.8) * 0.16;
    pose.footR.p[0] += Math.sin(t * 1.7) * 0.14; pose.footL.p[0] += Math.cos(t * 1.7) * 0.14;
    pose.footR.p[1] += Math.sin(t * 2.3) * 0.08; pose.footL.p[1] += Math.cos(t * 2.3) * 0.08; }
  if (sc === 5) { pose.hips[0] += Math.sin(F * 3.1) * 0.018; // sakht khada, kaanp raha
    pose.handR[1] += Math.sin(F * 3.1) * 0.03; pose.handL[1] += Math.cos(F * 3.1) * 0.03; }
  if (sc === 6) { pose.handR = [1.05, 1.95 + Math.sin(F * 2.6) * 0.1, 0.62]; // "ruko, ye karo" ungli oopar
    pose.handL = [-0.85, 1.0 + Math.sin(t * 3.0) * 0.07, 0.6]; }
  if (sc === 7) { // BUTTON dabana asal: haath panel tak baar baar, har dabao par aage dhakka
    const press = Math.max(0, Math.sin(F * 1.55));
    pose.handR = [1.28 + press * 0.34, 1.72 - (Math.floor(F / 14) % 5) * 0.21, 0.5 + press * 0.22];
    pose.handL = [-0.85, 0.95 + Math.sin(t * 3.2) * 0.06, 0.6];
    if (pose.head) pose.head.turn = 0.62 + Math.sin(t * 2.0) * 0.05; }
  if (sc === 8) { // RAIL pakadna: dono haath peeche rail par, jism kheench kar mazboot
    const pull = Math.sin(t * 2.6) * 0.05;
    pose.handR = [1.02, 1.32 + pull, 0.28]; pose.handL = [-1.02, 1.32 - pull, 0.28];
    pose.hips[1] -= 0.09 + Math.abs(Math.sin(t * 2.6)) * 0.035; // ghutne mode
    pose.footR.p[0] = -0.48; pose.footL.p[0] = 0.48; }
  if (sc === 9) { // leta hua: haath sar dhakte hue, halki saans harkat
    pose.handR = [0.62, 1.78 + Math.sin(t * 2.2) * 0.05, 0.66];
    pose.handL = [-0.62, 1.78 + Math.cos(t * 2.2) * 0.05, 0.66]; }
  if (sc === 10) { const push = Math.max(0, Math.sin(t * 3.4)); // darwaza dhakelna mana: haath aage rok
    pose.handR = [0.72, 1.45, 0.62 + push * 0.3]; pose.handL = [-0.72, 1.45, 0.62 + push * 0.3];
    pose.hips[1] += push * 0.03; }
  if (sc === 11) { const shrug = Math.abs(Math.sin(t * 2.4)); // kandhe uchkana
    pose.handR[1] = 1.15 + shrug * 0.35; pose.handL[1] = 1.1 + shrug * 0.35;
    if (pose.head) pose.head.tilt += Math.sin(t * 2.4) * 0.07; }
  if (sc === 12) { pose.handR = [1.18, 1.85 + Math.sin(F * 2.0) * 0.07, 0.6]; // building ki taraf ishara
    if (pose.head) pose.head.tilt -= 0.12; }
  if (sc === 13) { pose.handR[0] = 1.05 + Math.sin(F * 2.2) * 0.2; // wave
    pose.handR[1] = 1.85 + Math.cos(F * 2.2) * 0.08;
    pose.hips[1] += Math.abs(Math.sin(t * 3.6)) * 0.045; }
  return pose;
}

function mountWorld(scene: THREE.Scene, gl: THREE.WebGLRenderer) {
  gl.shadowMap.enabled = false; gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.18;
  const L = mountLights(scene, gl);
  const root = new THREE.Group(); scene.add(root);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(26, 18), MT(wallTex, 0.95));
  wall.position.set(0, 4.2, -3.6); wall.userData.noInk = true; root.add(wall);
  const warmKey = new THREE.PointLight("#ffe8c0", 18, 20, 1.6); warmKey.position.set(-1.8, 4.6, 3.4); root.add(warmKey);
  const redGlow = new THREE.PointLight("#ef4444", 8, 11, 1.8); redGlow.position.set(1.6, 4.2, 0.6); root.add(redGlow);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 15), MT(floorTex, 0.92));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -0.02, 1.6); floor.receiveShadow = true; floor.userData.noInk = true; root.add(floor);

  const cab = buildCab(); root.add(cab);
  const panel = buildPanel(); panel.position.set(1.15, 2.75, -1.55); panel.scale.setScalar(1.15); root.add(panel);
  const shaft = buildShaft(); shaft.position.set(1.25, 0.25, -1.5); shaft.scale.setScalar(0.92); root.add(shaft);
  const building = buildBuilding(); building.position.set(1.55, 0.1, -1.9); building.scale.setScalar(0.85); root.add(building);

  // speed lines (falling scenes)
  const lines: THREE.Mesh[] = [];
  for (let i = 0; i < 22; i++) {
    const ln = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.85, 0.035),
      new THREE.MeshBasicMaterial({ color: "#bae6fd", transparent: true, opacity: 0.75, depthWrite: false }));
    ln.userData.seed = i * 1.618; ln.userData.noInk = true; ln.renderOrder = 3;
    root.add(ln); lines.push(ln);
  }
  // sparks (cable snap)
  const sparks: THREE.Mesh[] = [];
  for (let i = 0; i < 16; i++) {
    const sp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), EM("#fbbf24", 1.9));
    sp.userData.seed = i * 2.399; sp.userData.noInk = true; root.add(sp); sparks.push(sp);
  }
  // force arrows (standing stiff scene): laal teer oopar se tangon tak
  const arrows = new THREE.Group(); root.add(arrows);
  for (const ax of [-0.95, -0.55]) {
    const shaftM = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.5, 12), EM("#ef4444", 1.1));
    shaftM.position.set(ax, 2.6, 0.35); arrows.add(shaftM);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.45, 16), EM("#ef4444", 1.1));
    tip.rotation.x = Math.PI; tip.position.set(ax, 1.65, 0.35); arrows.add(tip);
  }

  const chipAt = (lines2: string[], w: number, accent?: string) => {
    const c = chip(lines2, w, accent); c.position.set(0.15, 5.32, 0.25); root.add(c); return c;
  };
  const chips: Record<string, THREE.Mesh> = {
    dontJump: chipAt(["DON'T", "JUMP!"], 2.5, "#fca5a5"),
    floor20: chipAt(["FLOOR 20", "CABLES SNAP"], 2.8, "#fca5a5"),
    speed: chipAt(["30 METERS", "EVERY SECOND"], 2.9, "#fca5a5"),
    jump4: chipAt(["JUMP = ONLY", "-4 M/S"], 2.8, "#fde047"),
    weightless: chipAt(["WEIGHTLESS", "NO TIMING"], 2.8, "#bae6fd"),
    stiff: chipAt(["STANDING STIFF", "= WRONG"], 2.9, "#fca5a5"),
    doThis: chipAt(["DO THIS", "INSTEAD"], 2.5, "#a3e635"),
    buttons: chipAt(["1. HIT EVERY", "BUTTON"], 2.8, "#a3e635"),
    rail: chipAt(["2. GRIP THE", "HANDRAIL"], 2.8, "#a3e635"),
    lieFlat: chipAt(["3. LIE FLAT", "COVER HEAD"], 2.8, "#a3e635"),
    doors: chipAt(["DON'T FORCE", "THE DOORS"], 2.8, "#fca5a5"),
    noGuarantee: chipAt(["NO GUARANTEE", "BETTER ODDS"], 2.9, "#fde047"),
    betty: chipAt(["75 FLOORS", "SHE LIVED"], 2.7, "#a3e635"),
    share: chipAt(["SEND THIS TO", "A FRIEND"], 2.8, "#a3e635"),
  };
  const xIcon = icon("x", 1.25); xIcon.position.set(1.35, 4.55, -0.6); root.add(xIcon);
  const tickIcon = icon("tick", 1.25); tickIcon.position.set(1.35, 4.55, -0.6); root.add(tickIcon);

  // sample preview speed: ink outline skip (character ki apni outline barqarar)
  const chars = new THREE.Group(); chars.scale.setScalar(D); root.add(chars);

  const apply = (sc: number, F: number) => {
    const t = F / FPS, q = sceneQ(F);
    const inCab = ![1, 12].includes(sc);
    cab.visible = inCab;
    panel.visible = inCab;
    shaft.visible = sc === 1 || sc === 12 || sc === 3;
    building.visible = sc === 12;
    if (shaft.visible) {
      shaft.position.set(sc === 3 ? 1.35 : 1.25, 0.25, -1.5);
      const cabG = shaft.userData.cab as THREE.Group;
      // cab girta hai: scene 1 mein oopar se neeche, scene 12 mein pit tak
      const fall = sc === 1 ? q : sc === 12 ? Math.min(1, q * 1.6) : 0.45 + Math.sin(t * 2.2) * 0.03;
      const cabY = mix(5.15, 0.75, fall * fall * (3 - 2 * fall));
      cabG.position.set(0, cabY, 0.05);
      cabG.rotation.z = Math.sin(t * 7) * 0.02 * (sc === 1 ? 1 : 0.4);
      (shaft.userData.cables as THREE.Mesh[]).forEach((c, i) => {
        const top = 6.25, len = Math.max(0.1, top - (cabY + 0.78));
        c.scale.y = len; c.position.set([-0.3, 0, 0.3][i], cabY + 0.78 + len / 2, 0.05);
        c.visible = sc !== 12 || q < 0.25;
      });
    }
    // buttons scene 7 mein ek ek karke jalte hain
    (panel.userData.btns as THREE.Mesh[]).forEach((b, i) => {
      const on = sc === 7 && q * 12 > i;
      (b.material as THREE.MeshStandardMaterial).emissiveIntensity = on ? 1.9 : 0.35;
      b.scale.setScalar(on ? 1.18 : 1);
    });
    panel.position.x = sc === 7 ? 1.05 : 1.15;
    panel.scale.setScalar(sc === 7 ? 1.35 : 1.15);
    const falling = [0, 1, 2, 4].includes(sc);
    lines.forEach((ln, i) => {
      ln.visible = falling;
      if (!falling) return;
      const seed = ln.userData.seed as number;
      const u = (F * 0.035 + seed) % 1;
      ln.position.set(-2.4 + (seed * 7.3 % 4.8), 6.2 - u * 6.4, -1.2 + (i % 3) * 0.5);
      ln.scale.y = 0.7 + u * 0.9;
    });
    sparks.forEach((sp, i) => {
      const on = sc === 0 || sc === 1;
      sp.visible = on;
      if (!on) return;
      const seed = sp.userData.seed as number, u = (F * 0.02 + i / 16) % 1;
      sp.position.set(1.25 + Math.cos(seed + u * 3) * (0.3 + u * 0.9), 5.5 - u * 1.6, -0.8);
      sp.scale.setScalar(0.6 + u);
    });
    arrows.visible = sc === 5;
    if (arrows.visible) arrows.position.y = Math.sin(t * 5.5) * 0.09;
    const show = (c: THREE.Mesh, on: boolean) => { c.visible = on;
      if (on) c.scale.setScalar(0.94 + Math.sin(t * 3.6) * 0.035); };
    show(chips.dontJump, sc === 0 && F >= 150);
    show(chips.floor20, sc === 1);
    show(chips.speed, sc === 2);
    show(chips.jump4, sc === 3);
    show(chips.weightless, sc === 4);
    show(chips.stiff, sc === 5);
    show(chips.doThis, sc === 6);
    show(chips.buttons, sc === 7);
    show(chips.rail, sc === 8);
    show(chips.lieFlat, sc === 9);
    show(chips.doors, sc === 10);
    show(chips.noGuarantee, sc === 11);
    show(chips.betty, sc === 12);
    show(chips.share, sc === 13);
    const xOn = [0, 3, 5, 10].includes(sc);
    const tickOn = [6, 7, 8, 9, 12].includes(sc);
    xIcon.visible = xOn; tickIcon.visible = tickOn;
    const popS = 1 + Math.sin(t * 4.2) * 0.06;
    xIcon.scale.setScalar(popS); tickIcon.scale.setScalar(popS);
    xIcon.position.set(sc === 3 ? 0.2 : 1.35, 4.55, -0.6);
    tickIcon.position.set(sc === 12 ? 0.1 : 1.35, 4.55, -0.6);
  };
  return {
    root, chars, apply,
    load: async () => { /* sample preview: HDR sky load skip, painted wall hi background hai */ },
    update: (sc: number, cam: THREE.PerspectiveCamera) => {
      const e = L.blend("afternoon", "afternoon", 0);
      e.character.color = "#fff6e8"; e.character.ambient = "#e8f4ee";
      L.light.fit(cam, 40, 26); scene.userData.camera = cam;
      INK.color.set("#10231f");
      return e;
    },
    siteLight: (group: THREE.Object3D, e: { character: { color: string; ambient: string } }) =>
      applySiteLight(group, { color: e.character.color, ambient: e.character.ambient, lamps: [] }),
  };
}

type Cam = { pos: V3; target: V3; fov: number };
// TEZ camera: har scene mein bara push/pan, sway tez, punch zoom beat par
const CAMS: Cam[] = Array.from({ length: 14 }, (_, i) => ({
  pos: [0.1 + (i % 3 - 1) * 0.22, 3.25 + (i % 2) * 0.15, 7.0 - (i % 2) * 0.35] as V3,
  target: [-0.05, 2.62, -0.8] as V3, fov: 60,
}));
const PUNCH: [string, number][] = [["jump", 0], ["snap", 0], ["thirty", 0], ["four", 0],
  ["weightless", 0], ["wrong", 0], ["instead", 0], ["button", 0], ["handrail", 0],
  ["flat", 0], ["dangerous", 0], ["lived", 0], ["below", 0]];
const punchAt = (F: number) => { let v = 0; for (const [w, k] of PUNCH) { const d = F - wf(w, k);
  if (d >= 0 && d < 22) v = Math.max(v, Math.sin(Math.min(1, d / 22) * Math.PI) * 4.2); } return v; };
const camAt = (F: number): Cam => {
  const sc = sceneOf(F), q = sceneQ(F), e = q * q * (3 - 2 * q), c = CAMS[sc];
  const dir = new THREE.Vector3(c.pos[0] - c.target[0], c.pos[1] - c.target[1], c.pos[2] - c.target[2]).normalize();
  const pan = (sc % 2 ? -1 : 1) * 0.34;
  let a: V3 = [c.pos[0] + dir.x * 0.85 + pan, c.pos[1] + dir.y * 0.85 + 0.22, c.pos[2] + dir.z * 0.85];
  let b: V3 = [c.pos[0] - dir.x * 0.5 - pan * 0.5, c.pos[1] - dir.y * 0.5 - 0.06, c.pos[2] - dir.z * 0.5];
  if (sc === 13) { a = b; b = [...CAMS[0].pos] as V3; }
  const sway = Math.sin(F * 0.09) * 0.055;
  return {
    pos: [mix(a[0], b[0], e) + sway, mix(a[1], b[1], e) + Math.sin(F * 0.11) * 0.035, mix(a[2], b[2], e)],
    target: [c.target[0] + Math.sin(F * 0.07) * 0.045, c.target[1] + Math.sin(F * 0.05) * 0.03, c.target[2]],
    fov: c.fov + mix(1.8, -1.8, e) - punchAt(F),
  };
};
const heroAt = (sc: number, F: number): { pos: V3; scale: number; rotZ: number } => {
  const t = F / FPS;
  const bob = Math.abs(Math.sin(t * 3.4)) * 0.04;
  if (sc === 9) { const qq = Math.min(1, sceneQ(F) * 3.2), ee = qq * qq * (3 - 2 * qq);
    return { pos: [mix(-0.86, 0.62, ee), mix(1.22, 1.02, ee), 0.35], scale: mix(2.12, 1.78, ee), rotZ: ee * 1.38 }; } // khade se peeth ke bal letna asal harkat
  if (sc === 4) return { pos: [-0.82, 1.55 + Math.sin(t * 2.0) * 0.09, 0.05], scale: 2.12, rotZ: Math.sin(t * 1.6) * 0.06 };
  return { pos: [-0.86, 1.22 + bob, 0.05], scale: 2.12, rotZ: 0 };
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
        <div style={{ fontSize: 92, whiteSpace: "nowrap" }}>ELEVATOR FALLS?</div>
        <div style={{ fontSize: 92, whiteSpace: "nowrap" }}>DON'T <span style={{ color: "#fca5a5" }}>JUMP!</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#1e293b" }}>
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
