// PaperD Films Survival Week 14 · "Severe Bleeding Kills in Minutes. Press Hard."
// Medical (STOP THE BLEED): dabao pehle, gehra zakham pack, tourniquet sirf
// baazu/tang jaan-lewa khoon par 2-3 inch oopar, jod par nahi, khud na kholo.
// Character FINAL lock: gol face + wahi torso, patli kaali lakir tangen/baazu,
// chhote haath 0.48. Madadgar workshop shirt chhote kaale baal; zakhami narangi
// shirt leta hua alag. Background sarmayi garage + laal kit (purple nahi),
// caption Style 8, hook pehle 5s, camera continuously TEZ.
// Mixup bilkul nahi: madadgar left, zakhami leta hua neeche right, props oopar
// right alag, khoon sirf laal nishan/daira — graphic close-up nahi.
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
const STARTS = ["Blood is pouring", "Holding is not enough", "And lifting the cloth",
  "First point at someone", "Then press hard", "Clean cloth or gauze",
  "Do not let go", "If the wound is deep", "Packing matters most",
  "Then press on top", "Now the split", "That is when a tourniquet",
  "Wrap it two to three", "Never on a joint", "Pull the strap tight",
  "Lock it down", "It will hurt", "Once it is on", "Pressure first",
  "Tell responders exactly", "That time helps", "Keep pressure on until",
  "Would you press"].map(seqF);
export const BOUNDS = [0, ...STARTS.slice(1).map((f) => Math.max(1, f - 5)), FRAMES];
const NSC = 23;
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < NSC; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };
const ease = (q: number) => q * q * (3 - 2 * q);

const heroStyle: Style3 = {
  stripeA: "#0f766e", stripeB: "#134e4a", bandana: "#042f2e", dots: "#ccfbf1",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  hat: null,
  hair: { color: "#14100c", theta: 0.92, amp: 0.035, spikes: 3, tufts: 0, vol: 0.02 },
  clothes: [
    { t: "plain", color: "#0f766e" },
    { t: "band", s0: 0.52, s1: 0.64, color: "#f59e0b" },
    { t: "buttons", ang: 0.3, s0: 0.3, s1: 0.9, n: 3, r: 0.035, color: "#fef3c7" },
  ],
};
const victimStyle: Style3 = {
  stripeA: "#ea580c", stripeB: "#9a3412", bandana: "#7c2d12", dots: "#ffedd5",
  skin: "#F5C99B", skinShade: [0.9, 0.68, 0.5], width: 1.32, size: 1.06,
  hat: null,
  hair: { color: "#4a2c14", theta: 0.9, amp: 0.05, spikes: 4, tufts: 0, vol: 0.03 },
  clothes: [
    { t: "plain", color: "#ea580c" },
    { t: "band", s0: 0.52, s1: 0.64, color: "#fdba74" },
    { t: "buttons", ang: 0.3, s0: 0.3, s1: 0.9, n: 3, r: 0.035, color: "#ffedd5" },
  ],
};

function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// sarmayi garage: kinaron par shelf + laal kit nishan, darmiyan saaf, purple nahi
const wallTex = tex(1024, 1024, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 1024);
  gr.addColorStop(0, "#cbd5e1"); gr.addColorStop(0.6, "#94a3b8"); gr.addColorStop(1, "#64748b");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = "rgba(51,65,85,0.25)"; g.fillRect(0, 800, 1024, 224);
  g.fillStyle = "#f8fafc"; g.fillRect(0, 788, 1024, 12);
  for (const x of [40, 836]) { // shelf kinare
    g.fillStyle = "#475569"; g.fillRect(x, 220, 148, 420);
    for (let r = 0; r < 3; r++) {
      g.fillStyle = "#334155"; g.fillRect(x, 330 + r * 140, 148, 14);
      g.fillStyle = ["#b45309", "#0f766e", "#b91c1c"][r];
      g.fillRect(x + 18, 262 + r * 140, 52, 68); g.fillRect(x + 82, 278 + r * 140, 44, 52);
    }
  }
  g.fillStyle = "#dc2626"; g.beginPath(); g.roundRect(852, 56, 132, 96, 14); g.fill();
  g.fillStyle = "#ffffff"; g.fillRect(902, 72, 32, 64); g.fillRect(886, 88, 64, 32);
  g.fillStyle = "rgba(255,255,255,0.14)";
  g.beginPath(); g.moveTo(420, 0); g.lineTo(540, 0); g.lineTo(700, 1024); g.lineTo(480, 1024); g.fill();
});
const floorTex = tex(1024, 512, (g) => {
  g.fillStyle = "#78716c"; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? "rgba(68,64,60,0.45)" : "rgba(168,162,158,0.35)";
    g.fillRect(0, i * 86, 1024, 80); }
  g.fillStyle = "rgba(254,243,199,0.5)";
  g.beginPath(); g.ellipse(512, 268, 470, 108, 0, 0, 7); g.fill();
  g.strokeStyle = "rgba(245,158,11,0.85)"; g.lineWidth = 8;
  g.beginPath(); g.ellipse(512, 268, 470, 108, 0, 0, 7); g.stroke();
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(2, 1);
const chipTex = (lines: string[], accent = "#fde047") => tex(640, 320, (g) => {
  g.clearRect(0, 0, 640, 320);
  g.beginPath(); g.roundRect(14, 14, 612, 292, 46);
  g.fillStyle = "rgba(30,27,24,0.94)"; g.fill();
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
function buildClock() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.56, 0.06, M("#dc2626", 0.7), 0, 0, -0.03, [Math.PI / 2, 0, 0], 36);
  B.cyl(0.52, 0.1, M("#ffffff", 0.6), 0, 0, 0, [Math.PI / 2, 0, 0], 36);
  B.box(0.07, 0.42, 0.04, M("#111827", 0.6), 0.1, 0.14, 0.08, 0.02);
  B.box(0.05, 0.34, 0.04, M("#dc2626", 0.6), -0.14, -0.05, 0.08, 0.02);
  g.add(B.done()); return g;
}
function buildPhone() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(0.52, 0.95, 0.08, M("#111827", 0.6), 0, 0, 0, 0.06);
  B.box(0.42, 0.78, 0.03, EM("#dc2626", 0.55), 0, 0.02, 0.05, 0.03);
  B.ball(0.09, M("#ffffff", 0.5), 0, 0.18, 0.09, [1, 1, 0.5]);
  g.add(B.done()); return g;
}
function buildKit() { // laal bleeding kit, safed cross
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.05, 0.85, 0.34, M("#dc2626", 0.55), 0, 0, 0, 0.1);
  B.box(0.72, 0.14, 0.08, M("#991b1b", 0.6), 0, 0.52, 0, 0.04);
  B.box(0.24, 0.62, 0.06, M("#ffffff", 0.5), 0, 0, 0.2, 0.02);
  B.box(0.62, 0.24, 0.06, M("#ffffff", 0.5), 0, 0, 0.2, 0.02);
  g.add(B.done()); return g;
}
function buildGauze() { // safed gauze packet
  const g = new THREE.Group(); const B = new Builder();
  B.box(0.85, 0.65, 0.16, M("#f8fafc", 0.7), 0, 0, 0, 0.06);
  B.box(0.85, 0.16, 0.05, M("#38bdf8", 0.6), 0, 0.2, 0.1, 0.02);
  B.ball(0.2, M("#ffffff", 0.85), 0, -0.05, 0.14, [1.3, 0.9, 0.5]);
  g.add(B.done()); return g;
}
function buildPacking() { // cross-section: jild block, gehra zakham, safed packing bhari hui
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.25, 0.95, 0.4, M("#f5c99b", 0.85), 0, 0, 0, 0.12);
  B.box(0.42, 0.72, 0.1, M("#991b1b", 0.8), 0, -0.02, 0.22, 0.05); // zakham ki gehrai
  for (let i = 0; i < 4; i++)
    B.ball(0.19, M("#ffffff", 0.9), (i % 2 ? 0.1 : -0.1), 0.28 - i * 0.2, 0.3, [1.15, 0.75, 0.55]);
  B.box(0.78, 0.18, 0.08, M("#fef3c7", 0.8), 0, 0.56, 0.24, 0.03); // oopar pad
  g.add(B.done()); return g;
}
function buildTourniquet() { // bara tourniquet: laal strap + windlass + buckle
  const g = new THREE.Group(); const B = new Builder();
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.13, 12, 40), M("#dc2626", 0.6));
  strap.scale.set(1, 1.25, 0.7); g.add(strap);
  B.box(0.34, 0.26, 0.16, M("#111827", 0.55), 0.42, 0.42, 0.1, 0.04); // buckle
  B.cyl(0.055, 0.95, M("#f8fafc", 0.5), 0, 0.78, 0.16, [0, 0, Math.PI / 2.6], 12); // windlass
  B.ball(0.1, M("#f59e0b", 0.5), -0.34, 0.98, 0.16); B.ball(0.1, M("#f59e0b", 0.5), 0.34, 0.58, 0.16);
  g.add(B.done()); return g;
}
function buildRuler() { // 2-3 inch scale
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.25, 0.3, 0.06, M("#fef3c7", 0.6), 0, 0, 0, 0.02);
  for (let i = 0; i < 6; i++)
    B.box(0.045, i % 2 ? 0.14 : 0.22, 0.03, M("#111827", 0.6), -0.5 + i * 0.2, 0.02, 0.05, 0.01);
  B.box(0.5, 0.1, 0.03, EM("#16a34a", 0.7), 0.1, -0.06, 0.05, 0.01);
  g.add(B.done()); return g;
}
function buildMarker() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.09, 0.85, M("#111827", 0.55), 0, 0, 0, [0, 0, 0.7], 14);
  B.cyl(0.07, 0.22, M("#dc2626", 0.55), 0.32, -0.36, 0, [0, 0, 0.7], 14, 0.02);
  g.add(B.done()); return g;
}
function buildHeart() {
  const g = new THREE.Group(); const B = new Builder();
  B.ball(0.34, EM("#ef4444", 0.55), 0, -0.05, 0, [1, 1.1, 0.55]);
  B.ball(0.22, EM("#ef4444", 0.55), 0.2, 0.2, 0, [1, 1, 0.55]);
  B.ball(0.22, EM("#ef4444", 0.55), -0.2, 0.2, 0, [1, 1, 0.55]);
  g.add(B.done()); return g;
}
function buildMedical() { // safed board laal cross (professionals)
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.07, 1.5, M("#6b7280", 0.6), 0, 0.75, 0, [0, 0, 0], 10);
  B.box(1.2, 1.2, 0.12, M("#ffffff", 0.6), 0, 2.05, 0, 0.1);
  B.box(0.3, 0.85, 0.08, M("#dc2626", 0.6), 0, 2.05, 0.1, 0.03);
  B.box(0.85, 0.3, 0.08, M("#dc2626", 0.6), 0, 2.05, 0.1, 0.03);
  g.add(B.done()); return g;
}

const F_ = (p: Partial<Face>): Face => ({ eyes: "O", mouth: "line", brows: { ang: 0.05, height: 0.01 }, ...p });
const panic = F_({ mouth: "o", mouthOpen: 0.85, brows: { ang: -0.32, height: 0.09 } });
const pain = F_({ eyes: "line", mouth: "teeth", brows: { ang: 0.3, height: -0.02 } });
const smile = F_({ mouth: "smile", mouthOpen: 0.7, brows: { ang: 0.1, height: 0.03 } });
const proud = F_({ mouth: "smile", mouthOpen: 0.55, brows: { ang: 0.16, height: 0.02 } });
const stern = F_({ mouth: "teeth", brows: { ang: 0.34, height: -0.02 } });
const standFeet = { footR: { p: [-0.35, -1.18, 0.08] as V3, heading: 0 }, footL: { p: [0.35, -1.18, 0.08] as V3, heading: 0 } };
const kneelFeet = { footR: { p: [-0.62, -1.18, -0.25] as V3, heading: 0 }, footL: { p: [0.42, -1.18, 0.3] as V3, heading: 0 } };
const pressHands = { handR: [1.28, 0.1, 0.68] as V3, handL: [1.12, 0.28, 0.74] as V3 };
const PRESS_SCENES = [4, 5, 6, 9, 21];
const HPOSES: Partial<Pose3>[] = [
  { handR: [0.95, 1.8, 0.6], handL: [-0.85, 1.3, 0.6], head: { turn: 0.45, tilt: 0.14 }, face: panic },   // 0 hook
  { handR: [0.9, 1.9, 0.6], handL: [-0.9, 1.9, 0.6], head: { turn: 0.3, tilt: 0.08 }, face: stern },     // 1 minutes
  { handR: [1.2, 0.7, 0.68], handL: [-0.7, 1.0, 0.6], head: { turn: 0.45, tilt: 0.22 }, face: stern },   // 2 peek
  { handR: [1.3, 1.7, 0.62], handL: [-0.8, 1.1, 0.6], head: { turn: -0.45, tilt: 0 }, face: stern },     // 3 point 911
  { ...pressHands, head: { turn: 0.4, tilt: 0.22 }, face: stern },                                        // 4 press
  { ...pressHands, head: { turn: 0.4, tilt: 0.22 }, face: stern },                                        // 5 gauze press
  { ...pressHands, head: { turn: 0.35, tilt: 0.18 }, face: stern },                                       // 6 don't let go
  { handR: [1.15, 0.9, 0.68], handL: [-0.6, 0.9, 0.62], head: { turn: 0.5, tilt: 0.18 }, face: stern },   // 7 pack
  { handR: [1.05, 1.55, 0.64], handL: [-0.75, 1.1, 0.6], head: { turn: 0.35, tilt: 0.06 }, face: proud }, // 8 neck/shoulder/groin
  { ...pressHands, head: { turn: 0.4, tilt: 0.22 }, face: stern },                                        // 9 press packing
  { handR: [1.0, 1.75, 0.62], handL: [-0.85, 1.3, 0.6], head: { turn: 0.3, tilt: 0.05 }, face: stern },   // 10 split
  { handR: [1.05, 1.5, 0.64], handL: [-0.8, 1.15, 0.6], head: { turn: 0.4, tilt: 0.08 }, face: proud },   // 11 tourniquet place
  { handR: [1.2, 0.85, 0.68], handL: [-0.65, 0.95, 0.62], head: { turn: 0.5, tilt: 0.2 }, face: stern },   // 12 2-3 inch
  { handR: [1.2, 0.95, 0.68], handL: [-0.65, 1.0, 0.62], head: { turn: 0.5, tilt: 0.16 }, face: stern },   // 13 never joint
  { handR: [1.25, 1.0, 0.7], handL: [0.75, 0.65, 0.68], head: { turn: 0.5, tilt: 0.18 }, face: stern },   // 14 windlass
  { handR: [1.15, 1.15, 0.68], handL: [-0.7, 0.95, 0.62], head: { turn: 0.45, tilt: 0.14 }, face: proud },// 15 note time
  { handR: [0.9, 1.35, 0.64], handL: [-0.8, 1.05, 0.6], head: { turn: 0.45, tilt: 0.1 }, face: proud },   // 16 hurt/saving
  { handR: [0.95, 1.85, 0.6], handL: [-0.95, 1.85, 0.6], head: { turn: 0.3, tilt: 0.05 }, face: stern },  // 17 never loosen
  { handR: [1.0, 1.75, 0.62], handL: [-0.85, 1.35, 0.6], head: { turn: 0.3, tilt: 0.03 }, face: proud },  // 18 recap
  { handR: [1.05, 1.55, 0.64], handL: [-0.75, 1.05, 0.6], head: { turn: -0.35, tilt: 0.05 }, face: proud },// 19 tell responders
  { handR: [0.95, 1.5, 0.62], handL: [-0.8, 1.1, 0.6], head: { turn: 0.35, tilt: 0.05 }, face: proud },   // 20 time helps
  { ...pressHands, head: { turn: 0.4, tilt: 0.22 }, face: stern },                                        // 21 keep pressure
  { handR: [1.0, 1.9, 0.58], handL: [-0.72, 0.62, 0.62], head: { turn: 0.3, tilt: 0.03 }, face: smile },  // 22 comment
];
const BLINKS = [108, 201, 316, 428, 503, 614, 712, 826, 901, 1010, 1117, 1198, 1292, 1393, 1478, 1583, 1663, 1764, 1860, 1950, 2063, 2144, 2258, 2363, 2465]; // natural blink every 2.5-3.8s (Ali 26 Dec)
function heroPose(sc: number, F: number): Pose3 {
  const t = F / FPS;
  const pose: Pose3 = JSON.parse(JSON.stringify({ hips: [0, 0, 0], turn: 0, ...kneelFeet, face: smile, ...HPOSES[sc] }));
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
  if (sc === 0) { pose.hips[1] += Math.abs(Math.sin(t * 6.4)) * 0.05;
    pose.handR[0] += Math.sin(F * 1.9) * 0.16; pose.handR[1] += Math.cos(F * 1.9) * 0.13; }
  if (sc === 1) { pose.handR[0] = 0.9 + Math.sin(F * 2.2) * 0.22; pose.handL[0] = -0.9 + Math.cos(F * 2.2) * 0.22;
    if (pose.head) pose.head.turn += Math.sin(t * 5.2) * 0.14; }
  if (sc === 2) { const lift = Math.max(0, Math.sin(t * 2.6)); // kapda utha kar dekhna, phir wapas
    pose.handR = [1.24, 0.28 + lift * 0.55, 0.68]; pose.lean = [0.26 - lift * 0.12, 0]; pose.hips[1] -= 0.14; }
  if (sc === 3) { pose.handR = [1.3 + Math.sin(F * 2.6) * 0.08, 1.72, 0.62]; pose.lean = [-0.06, 0]; }
  if (PRESS_SCENES.includes(sc)) { // press hard: jism ka wazan, haath jamay, halka dabao taal
    const pu = Math.max(0, Math.sin(t * 3.2));
    pose.hips[1] -= 0.2 + pu * 0.05; pose.lean = [0.36 + pu * 0.05, 0];
    pose.handR = [1.28, 0.08 - pu * 0.05, 0.68];
    pose.handL = [1.12, 0.26 - pu * 0.05, 0.74];
  }
  if (sc === 6 && pose.head) pose.head.turn += Math.sin(t * 5.0) * 0.13; // sar mana karta
  if (sc === 7) { const push = Math.max(0, Math.sin(t * 4.2)); // packing andar dabana
    pose.handR = [1.12, 0.72 - push * 0.22, 0.68]; pose.lean = [0.28, 0]; pose.hips[1] -= 0.12; }
  if (sc === 8) { pose.handR = [1.05, 1.55 + Math.sin(t * 3.0) * 0.09, 0.64]; }
  if (sc === 12 || sc === 13) { pose.handR[1] += Math.sin(t * 3.4) * 0.05; pose.lean = [0.24, 0]; pose.hips[1] -= 0.12; }
  if (sc === 14) { const tw = Math.sin(t * 6.0); // windlass ghumana
    pose.handR = [1.22 + tw * 0.16, 1.0 + Math.cos(t * 6.0) * 0.16, 0.7];
    pose.handL = [0.78 - tw * 0.1, 0.68, 0.68]; pose.lean = [0.26, 0]; pose.hips[1] -= 0.12; }
  if (sc === 15) { pose.handR = [1.12 + Math.sin(t * 5.0) * 0.07, 1.12 + Math.cos(t * 5.0) * 0.05, 0.68]; } // waqt likhna
  if (sc === 17) { pose.handR[0] = 0.95 + Math.sin(F * 2.4) * 0.18; pose.handL[0] = -0.95 + Math.cos(F * 2.4) * 0.18;
    if (pose.head) pose.head.turn += Math.sin(t * 5.0) * 0.13; }
  if (sc === 18) { pose.handR[0] = 1.0 + Math.sin(F * 2.0) * 0.16; pose.handR[1] = 1.75 + Math.cos(F * 2.0) * 0.08; }
  if (sc === 22) { pose.handR[0] = 1.0 + Math.sin(F * 2.2) * 0.2;
    pose.handR[1] = 1.92 + Math.cos(F * 2.2) * 0.08;
    pose.handL = [-0.72, 0.6 + Math.sin(t * 3.4) * 0.07, 0.64];
    pose.hips[1] += Math.abs(Math.sin(t * 3.6)) * 0.045; }
  return pose;
}
function victimPose(sc: number, F: number): Pose3 {
  const t = F / FPS;
  const pose: Pose3 = JSON.parse(JSON.stringify({
    hips: [0, 0, 0], turn: 0, ...standFeet,
    handR: [0.85, 0.35, 0.5], handL: [-0.85, 0.35, 0.5],
    head: { turn: -0.15, tilt: 0.05 }, face: pain,
  }));
  pose.hips[1] += Math.sin(t * 2.2) * 0.02; // saans
  pose.handR[1] += Math.sin(t * 2.2) * 0.04;
  if (sc >= 16) pose.face = { ...pain, mouth: "o", mouthOpen: 0.4 }; // dard ke baad sakoon saans
  if (sc === 22) { pose.handR[1] += Math.max(0, Math.sin(t * 2.4)) * 0.16; pose.face = { ...smile, mouthOpen: 0.4 }; }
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
  // horizontal rang-bandiyan topic rang par (garage sarmayi, laal strip)
  flat(28,0.42,"#dc2626",0,7.95,-3.52);
  flat(28,1.5,"#94a3b8",0,4.9,-3.53,0,0.42);
  flat(28,0.9,"#475569",0,2.15,-3.53,0,0.48);
  // converging zameen lakeerein subject/vanishing point ki taraf
  for (const sx of [-2.6,-1.3,0,1.3,2.6]) {
    const len=7.5, ang=Math.atan2(3.2, sx===0?0.001:-sx)*0+Math.atan2(-sx,7.5);
    const m=new THREE.Mesh(new THREE.BoxGeometry(0.07,0.02,len),
      new THREE.MeshBasicMaterial({color:"#f8fafc",transparent:true,opacity:0.38,depthWrite:false}));
    m.position.set(sx*0.62,0.015,0.4); m.rotation.y=ang; m.userData.noInk=true; g.add(m);
  }
  // kata hua foreground prop: workbench/table kinara neeche-left kinare se kata, tang zameen par
  const fg=new THREE.Group(); fg.name="bgFg";
  const benchTop=new THREE.Mesh(new THREE.BoxGeometry(3.0,0.16,1.0),M("#78716c",0.7));
  benchTop.position.set(-2.85,0.4,2.25); fg.add(benchTop);
  const benchBody=new THREE.Mesh(new THREE.BoxGeometry(2.8,0.62,0.88),M("#44403c",0.85));
  benchBody.position.set(-2.9,0.0,2.25); fg.add(benchBody);
  const drawer=new THREE.Mesh(new THREE.BoxGeometry(1.15,0.34,0.05),M("#57534e",0.8));
  drawer.position.set(-2.1,0.08,2.71); fg.add(drawer);
  const drawerPull=new THREE.Mesh(new THREE.BoxGeometry(0.42,0.06,0.06),M("#d6d3d1",0.5));
  drawerPull.position.set(-2.1,0.08,2.76); fg.add(drawerPull);
  // dusra kata prop right kinare: kata toolbox zameen par
  const toolbox=new THREE.Mesh(new THREE.BoxGeometry(1.05,0.5,0.62),M("#b91c1c",0.65));
  toolbox.position.set(2.3,0.02,2.25); fg.add(toolbox);
  const toolboxLid=new THREE.Mesh(new THREE.BoxGeometry(1.1,0.13,0.66),M("#7f1d1d",0.6));
  toolboxLid.position.set(2.3,0.33,2.25); fg.add(toolboxLid);
  const toolboxHandle=new THREE.Mesh(new THREE.TorusGeometry(0.24,0.045,8,20,Math.PI),M("#292524",0.6));
  toolboxHandle.position.set(2.3,0.4,2.25); fg.add(toolboxHandle);
  const sh=new THREE.Mesh(new THREE.CircleGeometry(1.0,28),
    new THREE.MeshBasicMaterial({color:"#1c1917",transparent:true,opacity:0.42,depthWrite:false}));
  sh.rotation.x=-Math.PI/2; sh.scale.set(1.15,0.2,1); sh.position.set(-2.7,0.02,2.32); sh.userData.noInk=true; fg.add(sh);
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
  root.add(bgStyleLayer());
  // khoon ka daira (graphic nahi, sirf laal nishan) zakhami ke neeche right
  const pool = new THREE.Mesh(new THREE.CircleGeometry(0.85, 36),
    new THREE.MeshBasicMaterial({ color: "#b91c1c", transparent: true, opacity: 0.75, depthWrite: false }));
  pool.rotation.x = -Math.PI / 2; pool.position.set(1.15, 0.03, 0.55); pool.scale.set(1.25, 0.7, 1);
  pool.userData.noInk = true; pool.renderOrder = 2; root.add(pool);
  // zakham pad: safed pad + laal nishan, zakhami ki tang par saaf alag
  const pad = new THREE.Group();
  const padB = new Builder();
  padB.box(0.62, 0.5, 0.1, M("#ffffff", 0.85), 0, 0, 0, 0.08);
  padB.ball(0.17, M("#dc2626", 0.7), 0, 0, 0.07, [1.2, 0.9, 0.45]);
  pad.add(padB.done()); pad.position.set(0.62, 0.98, 0.62); pad.rotation.z = -0.15; root.add(pad);
  // tang par bandha tourniquet (scenes 12+): laal strap zakham se oopar (torso taraf)
  const legStrap = new THREE.Group();
  const strapB = new Builder();
  strapB.box(0.3, 0.78, 0.34, M("#dc2626", 0.6), 0, 0, 0, 0.08);
  strapB.cyl(0.045, 0.72, M("#f8fafc", 0.5), 0, 0.48, 0.12, [0, 0, Math.PI / 2.4], 10);
  legStrap.add(strapB.done()); legStrap.position.set(0.3, 0.92, 0.55); root.add(legStrap);

  const clock = buildClock(); clock.position.set(1.55, 3.9, -1.2); root.add(clock);
  const phone = buildPhone(); phone.position.set(1.6, 3.75, -0.8); phone.rotation.z = 0.12; root.add(phone);
  const kit = buildKit(); root.add(kit);
  const gauze = buildGauze(); gauze.position.set(1.5, 3.7, -1.0); root.add(gauze);
  const packing = buildPacking(); packing.position.set(1.35, 3.65, -1.1); root.add(packing);
  const tourniquet = buildTourniquet(); tourniquet.position.set(1.45, 3.55, -1.0); root.add(tourniquet);
  const ruler = buildRuler(); ruler.position.set(1.35, 3.15, -0.9); root.add(ruler);
  const marker = buildMarker(); marker.position.set(1.7, 3.35, -0.8); root.add(marker);
  const heart = buildHeart(); heart.position.set(1.5, 3.8, -1.0); root.add(heart);
  const medical = buildMedical(); medical.position.set(1.42, 0.02, -2.0); root.add(medical);
  // press teer neeche (dabao)
  const arrow = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.62, 0.05), EM("#16a34a", 0.9));
  arrow.add(shaft);
  const ahead = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.34, 14), EM("#16a34a", 0.9));
  ahead.position.y = -0.48; ahead.rotation.x = Math.PI; arrow.add(ahead);
  arrow.position.set(0.62, 2.0, 0.3); root.add(arrow);

  const chipAt = (lines2: string[], w: number, x = 0.1, y = 5.42, accent?: string) => {
    const c = chip(lines2, w, accent); c.position.set(x, y, 0.25); root.add(c); return c;
  };
  const chips: Record<string, THREE.Mesh> = {
    minutes: chipAt(["KILLS IN", "MINUTES"], 2.7, 0.1, 5.42, "#fca5a5"),
    noPeek: chipAt(["DON'T LIFT", "TO PEEK"], 2.8, 0.1, 5.42, "#fca5a5"),
    call: chipAt(["YOU — CALL", "911 NOW"], 2.8, 0.1, 5.42, "#fde047"),
    press: chipAt(["PRESS HARD", "BOTH HANDS"], 2.9, 0.1, 5.42, "#a3e635"),
    gauze: chipAt(["CLEAN CLOTH", "OR GAUZE"], 2.8, 0.1, 5.42, "#a3e635"),
    dontLetGo: chipAt(["DON'T LET GO", "PRESSURE = CARE"], 3.0, 0.1, 5.42, "#a3e635"),
    pack: chipAt(["DEEP WOUND?", "PACK IT TIGHT"], 3.0, 0.1, 5.42, "#fde047"),
    neck: chipAt(["NECK"], 1.5, -1.55, 5.35, "#fde047"),
    shoulder: chipAt(["SHOULDER"], 2.0, 0, 5.62, "#fde047"),
    groin: chipAt(["GROIN"], 1.5, 1.55, 5.35, "#fde047"),
    pressPack: chipAt(["PRESS ON TOP", "HARD"], 2.8, 0.1, 5.42, "#a3e635"),
    split: chipAt(["ARM / LEG", "STILL BLEEDING?"], 3.0, 0.1, 5.42, "#fca5a5"),
    tqPlace: chipAt(["TOURNIQUET", "EARNS ITS PLACE"], 3.0, 0.1, 5.42, "#fde047"),
    inches: chipAt(["2–3 INCHES", "ABOVE WOUND"], 2.9, 0.1, 5.42, "#a3e635"),
    noJoint: chipAt(["NEVER ON", "A JOINT"], 2.7, 0.1, 5.42, "#fca5a5"),
    windlass: chipAt(["PULL TIGHT", "TWIST WINDLASS"], 3.0, 0.1, 5.42, "#a3e635"),
    noteTime: chipAt(["LOCK IT", "NOTE THE TIME"], 2.9, 0.1, 5.42, "#a3e635"),
    hurt: chipAt(["IT HURTS", "IT SAVES"], 2.7, 0.1, 5.42, "#fde047"),
    neverLoosen: chipAt(["NEVER LOOSEN", "IT YOURSELF"], 3.0, 0.1, 5.42, "#fca5a5"),
    recapPress: chipAt(["PRESS"], 1.6, -1.55, 5.35, "#a3e635"),
    recapPack: chipAt(["PACK"], 1.5, 0, 5.62, "#fde047"),
    recapTq: chipAt(["TOURNIQUET"], 2.1, 1.5, 5.35, "#fca5a5"),
    tell: chipAt(["TELL THEM", "THE TIME"], 2.8, 0.1, 5.42, "#fde047"),
    plan: chipAt(["TIME HELPS", "THE PLAN"], 2.8, 0.1, 5.42, "#a3e635"),
    keepPress: chipAt(["KEEP PRESSING", "HELP IS COMING"], 3.0, 0.1, 5.42, "#a3e635"),
    pressPanic: chipAt(["PRESS OR", "PANIC?"], 2.6, 0.1, 5.42, "#fde047"),
  };
  const xIcon = icon("x", 1.2); root.add(xIcon);
  const tickIcon = icon("tick", 1.2); root.add(tickIcon);
  const chars = new THREE.Group(); chars.scale.setScalar(D); root.add(chars);

  const apply = (sc: number, F: number) => {
    const t = F / FPS, q = sceneQ(F), e = ease(q);
    pool.visible = sc <= 14;
    if (pool.visible) pool.scale.set(1.1 + e * 0.35, 0.62 + e * 0.2, 1);
    pad.visible = sc !== 22;
    if (sc === 2) pad.position.y = 0.98 + Math.max(0, Math.sin(t * 2.6)) * 0.3; // pad utha kar dekhna
    else pad.position.y = 0.98;
    legStrap.visible = sc >= 12;
    if (legStrap.visible) legStrap.rotation.z = sc === 14 ? Math.sin(t * 6.0) * 0.08 : 0;
    clock.visible = [1, 15, 19, 20].includes(sc);
    if (clock.visible) clock.rotation.z = Math.sin(t * 6.0) * 0.06;
    phone.visible = sc === 3 || sc === 19;
    if (phone.visible) { phone.position.y = 3.75 + Math.sin(t * 4.4) * 0.06; phone.rotation.z = 0.12 + Math.sin(t * 6.0) * 0.05; }
    kit.visible = [10, 11, 22].includes(sc);
    if (kit.visible) { kit.position.set(1.62, sc === 22 ? 0.62 : 3.55 + Math.sin(t * 3.0) * 0.05, sc === 22 ? 0.2 : -1.1);
      kit.rotation.z = Math.sin(t * 3.0) * 0.03; }
    gauze.visible = sc === 5;
    if (gauze.visible) gauze.rotation.z = Math.sin(t * 4.0) * 0.06;
    packing.visible = sc === 7 || sc === 8;
    if (packing.visible) packing.position.y = 3.65 + Math.sin(t * 3.2) * 0.05;
    tourniquet.visible = [11, 14].includes(sc);
    if (tourniquet.visible) tourniquet.rotation.z = sc === 14 ? Math.sin(t * 6.0) * 0.12 : Math.sin(t * 3.0) * 0.04;
    ruler.visible = sc === 12 || sc === 13;
    marker.visible = sc === 15;
    if (marker.visible) marker.rotation.z = Math.sin(t * 5.0) * 0.1;
    heart.visible = sc === 16;
    if (heart.visible) heart.scale.setScalar(1 + Math.max(0, Math.sin(t * 5.5)) * 0.2);
    medical.visible = sc === 21;
    arrow.visible = PRESS_SCENES.includes(sc) || sc === 18;
    if (arrow.visible) { const pu = Math.max(0, Math.sin(t * 3.2));
      arrow.position.y = 2.12 - pu * 0.22; arrow.scale.setScalar(1 + pu * 0.08); }
    const show = (c: THREE.Mesh, on: boolean) => { c.visible = on;
      if (on) c.scale.setScalar(0.94 + Math.sin(t * 3.6) * 0.035); };
    show(chips.minutes, sc === 1); show(chips.noPeek, sc === 2); show(chips.call, sc === 3);
    show(chips.press, sc === 4); show(chips.gauze, sc === 5); show(chips.dontLetGo, sc === 6);
    show(chips.pack, sc === 7); show(chips.neck, sc === 8); show(chips.shoulder, sc === 8); show(chips.groin, sc === 8);
    show(chips.pressPack, sc === 9); show(chips.split, sc === 10); show(chips.tqPlace, sc === 11);
    show(chips.inches, sc === 12); show(chips.noJoint, sc === 13); show(chips.windlass, sc === 14);
    show(chips.noteTime, sc === 15); show(chips.hurt, sc === 16); show(chips.neverLoosen, sc === 17);
    show(chips.recapPress, sc === 18); show(chips.recapPack, sc === 18); show(chips.recapTq, sc === 18);
    show(chips.tell, sc === 19); show(chips.plan, sc === 20); show(chips.keepPress, sc === 21);
    show(chips.pressPanic, sc === 22);
    const xOn = [2, 13, 17].includes(sc), tickOn = [4, 6, 9, 12, 14, 15, 18, 21].includes(sc);
    xIcon.visible = xOn; tickIcon.visible = tickOn;
    const popS = 1 + Math.sin(t * 4.2) * 0.06;
    xIcon.position.set(-1.58, 4.32, -0.6); xIcon.scale.setScalar(popS * 0.82);
    tickIcon.position.set(1.55, 4.32, -0.6); tickIcon.scale.setScalar(popS * 0.82);
  };
  return {
    root, chars, apply,
    load: async () => { /* sarmayi garage hi background hai */ },
    update: (sc: number, cam: THREE.PerspectiveCamera) => {
      const e = L.blend("afternoon", "afternoon", 0);
      e.character.color = "#ffffff"; e.character.ambient = "#e2e8f0";
      L.light.fit(cam, 40, 26); scene.userData.camera = cam;
      INK.color.set("#1c1917");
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
const PUNCH: [string, number][] = [["pouring", 0], ["minutes", 0], ["peek", 0], ["point", 0],
  ["press", 0], ["gauze", 0], ["check", 0], ["deep", 0], ["neck", 0], ["packing", 0],
  ["split", 0], ["tourniquet", 0], ["inches", 0], ["joint", 0], ["windlass", 0], ["time", 0],
  ["hurt", 0], ["loosen", 0], ["first", 0], ["responders", 0], ["plan", 0], ["professionals", 0],
  ["panic", 0]];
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
  if (PRESS_SCENES.includes(sc)) tgt[1] -= 0.25;
  return {
    pos: [mix(a[0], b[0], e) + sway, mix(a[1], b[1], e) + Math.sin(F * 0.1) * 0.02, mix(a[2], b[2], e)],
    target: tgt,
    fov: c.fov + mix(1.0, -1.0, e) - punchAt(F),
  };
};
// madadgar left ghutno par, zakhami leta hua neeche right — mixup nahi
const heroAt = (sc: number, F: number): { pos: V3; scale: number; rotZ?: number } => {
  const t = F / FPS, bob = Math.abs(Math.sin(t * 3.4)) * 0.035;
  if (sc === 22) return { pos: [-1.05, 1.12 + bob, 0.05], scale: 1.86 };
  return { pos: [-1.12, 1.0 + bob, 0.05], scale: 1.86 };
};
const victimAt = (): { pos: V3; scale: number; rotZ?: number } =>
  ({ pos: [0.55, 0.9, 0.02], scale: 1.66, rotZ: Math.PI / 2 - 0.06 });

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
    const a = mk(heroAt(sc, F), heroPose(sc, F), heroStyle);
    const b = mk(victimAt(), victimPose(sc, F), victimStyle);
    W.siteLight(W.chars, e); invalidate();
    return () => { W.chars.remove(a.wrap); W.chars.remove(b.wrap);
      disposeCharacter(a.g); disposeCharacter(b.g); };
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
        <div style={{ fontSize: 76, whiteSpace: "nowrap" }}>JUST HOLD</div>
        <div style={{ fontSize: 100, whiteSpace: "nowrap" }}><span style={{ color: "#fca5a5" }}>A CLOTH?</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#64748b" }}>
    <ThreeCanvas width={WIDTH} height={HEIGHT} gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 60, near: 0.05, far: 400 }}>
      <Inner />
    </ThreeCanvas>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 82% 72% at 50% 46%, rgba(0,0,0,0) 58%, rgba(30,27,24,0.34) 100%)", pointerEvents: "none" }} />
    <Hook />
    <Captions />
  </AbsoluteFill>
);

const Root: React.FC = () => (
  <Composition id="ChristmasFilm" component={Film} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);
registerRoot(Root);
