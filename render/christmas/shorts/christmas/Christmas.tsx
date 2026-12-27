// PaperD Films Survival Week 07 · "Bees Are Chasing You. Don't Jump in Water."
// CDC: Africanized bees paani ke oopar mandlati hain, saans par phir kaatengi.
// Ek akeli bee = still, swarm = bhaago/dhako/andar — farq har scene saaf.
// Character FINAL lock: gol face + wahi torso, patli kaali lakir tangen/baazu,
// chhote haath 0.48, mali topi + hari mali shirt. Background peela-neela bagh
// + pool (purple nahi), caption Style 8, hook pehle 5s, camera continuously
// TEZ, asal movement har scene. Swarm character se hamesha alag faaslay par —
// mixup bilkul nahi (Ali 25 Dec Bear reject wala sabak).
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
const STARTS = ["Bees are chasing", "That is the first idea", "It feels clever", "Africanized bees",
  "The CDC warns", "And the moment", "Swatting is just", "So do the opposite", "Cover your mouth",
  "Protect your eyes", "Head for the nearest", "Close the door", "Do not stop", "Once inside",
  "Scrape sideways", "Trouble breathing", "Use epinephrine", "One last difference",
  "But a swarm", "Never hide in water", "They will be waiting", "Pool or run"].map(seqF);
// monotonic guard: koi START 0 ya peeche gire to pichle se aage rakho (scene timing hifazat)
for (let i = 1; i < STARTS.length; i++) if (STARTS[i] <= STARTS[i - 1]) STARTS[i] = STARTS[i - 1] + 30;
export const BOUNDS = [0, ...STARTS.slice(1).map((f) => Math.max(1, f - 5)), FRAMES];
const NSC = 22;
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < NSC; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };
const ease = (q: number) => q * q * (3 - 2 * q);

const gardenerStyle: Style3 = {
  stripeA: "#15803d", stripeB: "#166534", bandana: "#14532d", dots: "#fef9c3",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  hat: { t: "straw", color: "#e7c46a", band: "#15803d", scale: 0.85 },
  hair: { color: "#2b1a0e", theta: 0.9, amp: 0.04, spikes: 3, tufts: 0, vol: 0.02 },
  clothes: [
    { t: "plain", color: "#15803d" },
    { t: "band", s0: 0.52, s1: 0.64, color: "#facc15" },
    { t: "buttons", ang: 0.3, s0: 0.3, s1: 0.9, n: 3, r: 0.035, color: "#fef9c3" },
  ],
};

function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// peela-neela bagh: aasman oopar, sooraj, kinaron par darakht/phool, darmiyan saaf
const wallTex = tex(1024, 1024, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 1024);
  gr.addColorStop(0, "#7dd3fc"); gr.addColorStop(0.45, "#bae6fd"); gr.addColorStop(0.78, "#fef9c3"); gr.addColorStop(1, "#bbf7d0");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = "rgba(253,224,71,0.95)"; g.beginPath(); g.arc(735, 130, 62, 0, 7); g.fill();
  g.fillStyle = "rgba(255,255,255,0.85)";
  for (const [x, y, s] of [[180, 150, 1], [520, 95, 0.7], [720, 230, 0.55]] as [number, number, number][]) {
    g.beginPath(); g.ellipse(x, y, 95 * s, 34 * s, 0, 0, 7); g.fill();
    g.beginPath(); g.ellipse(x + 55 * s, y + 8, 70 * s, 28 * s, 0, 0, 7); g.fill();
  }
  for (const x of [245, 785]) { // darakht kinaron par
    g.fillStyle = "#7c4a21"; g.fillRect(x - 18, 430, 36, 420);
    g.fillStyle = "#16a34a"; g.beginPath(); g.arc(x, 370, 82, 0, 7); g.fill();
    g.fillStyle = "#22c55e"; g.beginPath(); g.arc(x + (x < 512 ? 42 : -42), 450, 56, 0, 7); g.fill();
  }
  for (let i = 0; i < 26; i++) { // phool neeche kinaron par
    const x = i % 2 ? 250 + (i * 37) % 150 : 640 + (i * 41) % 150, y = 880 + (i * 53) % 120;
    g.fillStyle = ["#f472b6", "#facc15", "#ffffff", "#fb923c"][i % 4];
    g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill();
  }
});
const floorTex = tex(1024, 512, (g) => {
  g.fillStyle = "#4ade80"; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? "rgba(22,163,74,0.35)" : "rgba(187,247,208,0.35)";
    g.fillRect(0, i * 58, 1024, 54); }
  g.fillStyle = "rgba(254,249,195,0.5)";
  g.beginPath(); g.ellipse(512, 270, 460, 105, 0, 0, 7); g.fill();
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(2, 1);
const chipTex = (lines: string[], accent = "#fde047") => tex(640, 320, (g) => {
  g.clearRect(0, 0, 640, 320);
  g.beginPath(); g.roundRect(14, 14, 612, 292, 46);
  g.fillStyle = "rgba(20,40,20,0.94)"; g.fill();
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

/* ---------- props: har prop alag, character/swarm se mixup nahi ---------- */
function buildBee(s = 1) { // ek bee: peela jism, kaali dhariyan, safed par, dank
  const g = new THREE.Group(); const B = new Builder();
  B.ball(0.3, M("#facc15", 0.75), 0, 0, 0, [1.35, 1, 1]);
  for (const x of [-0.13, 0.1]) B.ball(0.3, M("#1c1917", 0.8), x, 0, 0, [0.34, 1.02, 1.02]);
  B.ball(0.17, M("#292524", 0.85), -0.44, 0.03, 0, [1, 0.95, 0.95]); // sar
  B.ball(0.055, M("#ffffff", 0.5), -0.52, 0.1, 0.11, [1, 1, 0.6]);
  B.ball(0.055, M("#ffffff", 0.5), -0.52, 0.1, -0.11, [1, 1, 0.6]);
  B.cyl(0.001, 0.3, M("#1c1917", 0.8), 0.52, 0, 0, [0, 0, Math.PI / 2], 10, 0.09); // dank
  g.add(B.done());
  const wings: THREE.Mesh[] = [];
  for (const sd of [1, -1]) {
    const w = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10),
      new THREE.MeshStandardMaterial({ color: "#e0f2fe", transparent: true, opacity: 0.75, roughness: 0.3 }));
    w.scale.set(1.25, 0.16, 0.62); w.position.set(-0.02, 0.3, sd * 0.2); w.rotation.x = sd * 0.55;
    w.userData.noInk = true; g.add(w); wings.push(w);
  }
  g.scale.setScalar(s);
  g.userData.wings = wings;
  return g;
}
function buildPool() { // bara neela pool, kinara saaf
  const g = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.38, 0.62, 36), M("#e2e8f0", 0.7));
  rim.position.y = 0.31; g.add(rim);
  const water = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.12, 0.1, 36), EM("#0ea5e9", 0.35));
  water.position.y = 0.6; g.add(water);
  const B = new Builder();
  for (let i = 0; i < 5; i++) B.ball(0.16, M("#bae6fd", 0.4), -0.7 + i * 0.35, 0.68, (i % 2 ? 0.3 : -0.28), [1.4, 0.35, 0.7]);
  g.add(B.done());
  g.scale.set(1.12, 1, 0.8);
  return g;
}
function buildHouse() { // building + darwaza (khulta/band hota hai)
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.9, 2.5, 0.5, M("#fef3c7", 0.9), 0, 1.25, 0, 0.04);
  B.box(2.25, 0.28, 0.85, M("#b45309", 0.9), 0, 2.72, 0, 0.04, [0, 0, 0.0]);
  B.box(0.62, 0.72, 0.1, M("#bae6fd", 0.5), -0.52, 1.85, 0.28, 0.03); // khirki
  B.box(0.08, 0.72, 0.12, M("#92400e", 0.9), -0.52, 1.85, 0.3, 0.02);
  B.box(0.62, 0.08, 0.12, M("#92400e", 0.9), -0.52, 1.85, 0.3, 0.02);
  B.box(0.86, 1.72, 0.08, M("#78350f", 0.9), 0.42, 0.88, 0.26, 0.02); // darwaza frame
  g.add(B.done());
  const doorPivot = new THREE.Group(); doorPivot.position.set(0.05, 0.95, 0.34);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.74, 1.5, 0.07), M("#92400e", 0.85));
  door.position.x = 0.37; doorPivot.add(door);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), EM("#facc15", 0.5));
  knob.position.set(0.64, 0, 0.07); doorPivot.add(knob);
  g.add(doorPivot);
  g.userData.door = doorPivot;
  return g;
}
function buildPhone() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(0.52, 0.95, 0.08, M("#111827", 0.6), 0, 0, 0, 0.06);
  B.box(0.42, 0.78, 0.03, EM("#dc2626", 0.55), 0, 0.02, 0.05, 0.03);
  B.ball(0.09, M("#ffffff", 0.5), 0, 0.18, 0.09, [1, 1, 0.5]);
  g.add(B.done()); return g;
}
function buildStinger() { // card + dank close-up (jild ka gola, dank, zeher boond)
  const g = new THREE.Group(); const B = new Builder();
  B.ball(0.62, M("#FFD9B3", 0.9), 0, 0, 0, [1.15, 0.9, 0.55]);
  B.cyl(0.001, 0.58, M("#1c1917", 0.8), 0.18, 0.5, 0.26, [0, 0, 0.5], 10, 0.11); // dank
  B.ball(0.15, EM("#a3e635", 0.8), 0.42, 0.8, 0.26, [1, 1.25, 0.8]); // zeher ki thaili
  B.box(0.9, 0.58, 0.06, M("#ffffff", 0.6), -0.78, 0.3, 0.3, 0.03, [0, 0, -0.35]); // scrape card
  g.add(B.done()); return g;
}
function buildArrow() { // seedha teer (run direction)
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.09, 1.5, EM("#16a34a", 0.9), 0, 0, 0, [0, 0, Math.PI / 2], 12);
  B.cyl(0.001, 0.55, EM("#16a34a", 0.9), 0.98, 0, 0, [0, 0, -Math.PI / 2], 14, 0.3);
  g.add(B.done()); return g;
}
function buildClock() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.55, 0.1, M("#ffffff", 0.6), 0, 0, 0, [Math.PI / 2, 0, 0], 36);
  B.cyl(0.6, 0.07, M("#dc2626", 0.7), 0, 0, -0.03, [Math.PI / 2, 0, 0], 36);
  B.box(0.07, 0.42, 0.05, M("#1c1917", 0.8), 0, 0.16, 0.08, 0.02);
  B.box(0.36, 0.07, 0.05, M("#1c1917", 0.8), 0.14, 0, 0.08, 0.02);
  g.add(B.done()); return g;
}

const F_ = (p: Partial<Face>): Face => ({ eyes: "O", mouth: "line", brows: { ang: 0.05, height: 0.01 }, ...p });
const panic = F_({ mouth: "o", mouthOpen: 0.85, brows: { ang: -0.32, height: 0.09 } });
const blank = F_({ mouth: "o", mouthOpen: 0.55, brows: { ang: -0.22, height: 0.06 } });
const smile = F_({ mouth: "smile", mouthOpen: 0.7, brows: { ang: 0.1, height: 0.03 } });
const proud = F_({ mouth: "smile", mouthOpen: 0.55, brows: { ang: 0.16, height: 0.02 } });
const stern = F_({ mouth: "teeth", brows: { ang: 0.34, height: -0.02 } });
const standFeet = { footR: { p: [-0.35, -1.18, 0.08] as V3, heading: 0 }, footL: { p: [0.35, -1.18, 0.08] as V3, heading: 0 } };
// mali poses — haath hamesha saamne saaf, patli lakir nazar aye
const POSES: Partial<Pose3>[] = [
  { handR: [1.0, 1.85, 0.6], handL: [-0.9, 1.3, 0.6], head: { turn: 0.5, tilt: -0.05 }, face: panic }, // 0 hook
  { handR: [1.15, 1.45, 0.62], handL: [-0.8, 1.15, 0.6], head: { turn: 0.55, tilt: 0.05 }, face: proud }, // 1 pool ishara
  { handR: [0.95, 1.9, 0.6], handL: [-0.9, 1.9, 0.6], head: { turn: 0.3, tilt: 0 }, face: stern }, // 2 trap mana
  { handR: [0.85, 1.25, 0.6], handL: [-0.85, 1.25, 0.6], head: { turn: 0.5, tilt: -0.12 }, face: panic }, // 3 oopar dekho
  { handR: [0.85, 1.2, 0.6], handL: [-0.85, 1.2, 0.6], head: { turn: 0.5, tilt: -0.14 }, face: panic }, // 4 wait
  { handR: [0.95, 1.95, 0.6], handL: [-0.9, 1.85, 0.6], head: { turn: 0.45, tilt: -0.1 }, face: panic }, // 5 sting again
  { handR: [1.05, 2.0, 0.6], handL: [-1.0, 1.95, 0.6], head: { turn: 0.4, tilt: 0 }, face: panic }, // 6 swat (ghalat)
  { handR: [0.95, 1.5, 0.62], handL: [-0.85, 1.15, 0.6], head: { turn: 0.35, tilt: 0.05 }, face: stern }, // 7 run
  { handR: [0.42, 1.62, 0.66], handL: [-0.42, 1.62, 0.66], head: { turn: 0.3, tilt: 0.08 }, face: stern }, // 8 cover
  { handR: [0.62, 1.78, 0.62], handL: [-0.62, 1.78, 0.62], head: { turn: 0.3, tilt: 0.1 }, face: stern }, // 9 face bachao
  { handR: [1.15, 1.55, 0.62], handL: [-0.85, 1.2, 0.6], head: { turn: 0.55, tilt: 0 }, face: stern }, // 10 building ishara
  { handR: [0.95, 1.45, 0.62], handL: [-0.85, 1.25, 0.6], head: { turn: 0.45, tilt: 0 }, face: proud }, // 11 darwaza band
  { handR: [0.95, 1.9, 0.6], handL: [-0.9, 1.9, 0.6], head: { turn: 0.35, tilt: 0 }, face: stern }, // 12 mat laro
  { handR: [1.1, 1.5, 0.64], handL: [-0.75, 1.15, 0.6], head: { turn: 0.5, tilt: 0.06 }, face: proud }, // 13 scrape ishara
  { handR: [1.15, 1.35, 0.64], handL: [-0.75, 1.1, 0.6], head: { turn: 0.5, tilt: 0.06 }, face: stern }, // 14 sideways
  { handR: [0.5, 1.55, 0.62], handL: [-0.8, 1.15, 0.6], head: { turn: 0.3, tilt: 0.05 }, face: panic }, // 15 emergency, gale par haath
  { handR: [0.85, 1.2, 0.6], handL: [-0.85, 1.2, 0.6], head: { turn: 0.3, tilt: 0.16 }, face: blank }, // 16 allergy chakkar
  { handR: [0.72, 0.95, 0.55], handL: [-0.72, 0.95, 0.55], head: { turn: 0.5, tilt: 0 }, face: proud }, // 17 akeli bee STILL
  { handR: [0.95, 1.6, 0.62], handL: [-0.85, 1.2, 0.6], head: { turn: 0.35, tilt: 0.05 }, face: stern }, // 18 swarm run
  { handR: [0.95, 1.9, 0.6], handL: [-0.9, 1.9, 0.6], head: { turn: 0.4, tilt: 0 }, face: stern }, // 19 never water
  { handR: [0.42, 1.62, 0.66], handL: [-0.42, 1.62, 0.66], head: { turn: 0.3, tilt: 0.08 }, face: proud }, // 20 covered recap
  { handR: [1.0, 1.85, 0.58], handL: [-0.72, 0.62, 0.62], head: { turn: 0.3, tilt: 0.03 }, face: smile }, // 21 comment
];
const BLINKS = [95, 186, 265, 360, 467, 550, 627, 726, 807, 920, 1030, 1127, 1212, 1315, 1418, 1503, 1578, 1654, 1738, 1850, 1962, 2071, 2185, 2262, 2354, 2446, 2527, 2641]; // natural blink every 2.5-3.8s (Ali 26 Dec)
function poseAt(sc: number, F: number): Pose3 {
  const t = F / FPS;
  const pose: Pose3 = JSON.parse(JSON.stringify({ hips: [0, 0, 0], turn: 0, ...standFeet, face: smile, ...POSES[sc] }));
  const breath = Math.sin(t * 2.6);
  pose.hips[1] += breath * 0.016 + Math.abs(Math.sin(t * 3.4)) * 0.025;
  if (pose.head) { pose.head.tilt = (pose.head.tilt ?? 0) + Math.sin(t * 1.7) * 0.03;
    pose.head.turn = (pose.head.turn ?? 0) + Math.sin(t * 1.2) * 0.045; }
  pose.handL[1] += breath * 0.02 + Math.sin(F * 2.6 + 1.4) * 0.015;
  pose.handR[1] += Math.sin(F * 2.9) * 0.015;
  pose.face.blink = Math.max(pose.face.blink ?? 0, blinkAt(F, BLINKS));
  pose.face.eyesY = Math.sin(t * 0.9) * 0.012;
  const tk = talk(F, WORDS);
  if (tk.talking && sc !== 17) { pose.face.mouth = "talk"; pose.face.talk = tk.mouth; }
  const runPose = (speed: number) => { // asal bhaagna: tangen/baazu taal mein
    const ph = t * speed;
    pose.footR.p = [Math.sin(ph) * 0.62, -1.18 + Math.max(0, Math.cos(ph)) * 0.34, 0.08];
    pose.footL.p = [Math.sin(ph + Math.PI) * 0.62, -1.18 + Math.max(0, Math.cos(ph + Math.PI)) * 0.34, 0.08];
    pose.handR[0] = 0.95 + Math.sin(ph + Math.PI) * 0.34; pose.handR[1] = 1.5 + Math.cos(ph) * 0.16;
    pose.handL[0] = -0.85 + Math.sin(ph) * 0.34; pose.handL[1] = 1.2 + Math.cos(ph + Math.PI) * 0.16;
    pose.lean = [0.16, 0]; pose.hips[1] += Math.abs(Math.sin(ph)) * 0.07;
  };
  if (sc === 0) { pose.hips[1] += Math.abs(Math.sin(t * 6.4)) * 0.05;
    pose.handR[0] += Math.sin(F * 1.9) * 0.16; pose.handR[1] += Math.cos(F * 1.9) * 0.13; }
  if (sc === 2 || sc === 12 || sc === 19) { // dono haath mana
    pose.handR[0] = 0.95 + Math.sin(F * 2.2) * 0.22; pose.handL[0] = -0.9 + Math.cos(F * 2.2) * 0.22;
    if (pose.head) pose.head.turn += Math.sin(t * 5.2) * 0.14; }
  if (sc === 6) { // haath marna (ghalat tareeqa dikhana hai)
    pose.handR = [1.05 + Math.sin(F * 3.1) * 0.42, 2.0 + Math.cos(F * 3.1) * 0.3, 0.6];
    pose.handL = [-1.0 + Math.cos(F * 2.7) * 0.42, 1.95 + Math.sin(F * 2.7) * 0.3, 0.6];
    pose.hips[1] += Math.abs(Math.sin(t * 7.0)) * 0.05; }
  if (sc === 7 || sc === 18) runPose(10.5);
  if (sc === 8 || sc === 20) { runPose(9.0); // bhaagte hue munh dhaka
    pose.handR = [0.42, 1.62 + Math.sin(t * 9.0) * 0.04, 0.66];
    pose.handL = [-0.42, 1.62 + Math.cos(t * 9.0) * 0.04, 0.66]; }
  if (sc === 9) { pose.hips[1] += Math.abs(Math.sin(t * 5.6)) * 0.04;
    if (pose.head) pose.head.turn += Math.sin(t * 4.6) * 0.12; }
  if (sc === 10) runPose(9.5);
  if (sc === 13 || sc === 14) { pose.handR[0] = 1.12 + Math.sin(t * 5.2) * 0.18; } // scrape ishara
  if (sc === 16) { pose.lean = [0.1, Math.sin(t * 2.2) * 0.09]; } // chakkar
  if (sc === 17) { // STILL: harkat bilkul kam, sirf saans/aankhein
    pose.hips[1] = breath * 0.008; pose.handR[1] = 0.95; pose.handL[1] = 0.95;
    if (pose.head) { pose.head.turn = 0.5 + Math.sin(t * 0.8) * 0.02; pose.head.tilt = 0; } }
  if (sc === 21) { pose.handR[0] = 1.0 + Math.sin(F * 2.2) * 0.2;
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
  // horizontal rang-bandiyan topic rang par: aasmaani/hara bagh, shehad peeli strip
  flat(28,0.42,"#facc15",0,7.95,-3.52);
  flat(28,1.5,"#38bdf8",0,4.9,-3.53,0,0.35);
  flat(28,0.9,"#16a34a",0,2.15,-3.53,0,0.35);
  // converging zameen lakeerein subject/vanishing point ki taraf
  for (const sx of [-2.6,-1.3,0,1.3,2.6]) {
    const len=7.5, ang=Math.atan2(3.2, sx===0?0.001:-sx)*0+Math.atan2(-sx,7.5);
    const m=new THREE.Mesh(new THREE.BoxGeometry(0.07,0.02,len),
      new THREE.MeshBasicMaterial({color:"#fef9c3",transparent:true,opacity:0.5,depthWrite:false}));
    m.position.set(sx*0.62,0.015,0.4); m.rotation.y=ang; m.userData.noInk=true; g.add(m);
  }
  // kata hua foreground prop neeche kinare par (caption ke oopar nahi), saaya right
  const fg=new THREE.Group(); fg.name="bgFg";
  // kate phool left kinare se, tane zameen se jude
  const flower=(x:number,h:number,petal:string,center:string,z:number) => {
    const stem=new THREE.Mesh(new THREE.CylinderGeometry(0.035,0.05,h,8),M("#15803d",0.85));
    stem.position.set(x,h/2-0.05,z); stem.rotation.z=(x+2.1)*0.08; fg.add(stem);
    const leaf=new THREE.Mesh(new THREE.SphereGeometry(0.2,12,9),M("#22c55e",0.9));
    leaf.position.set(x+0.16,h*0.42,z); leaf.scale.set(1.4,0.35,0.6); leaf.rotation.z=-0.5; fg.add(leaf);
    const hx=x-(x+2.1)*0.08*h*0.5;
    for (let i=0;i<6;i++) {
      const a=i*Math.PI/3;
      const p=new THREE.Mesh(new THREE.SphereGeometry(0.15,12,9),M(petal,0.7));
      p.position.set(hx+Math.cos(a)*0.2,h+Math.sin(a)*0.2,z); p.scale.set(1,1,0.45); fg.add(p);
    }
    const c=new THREE.Mesh(new THREE.SphereGeometry(0.14,14,11),M(center,0.75));
    c.position.set(hx,h,z+0.05); c.scale.set(1,1,0.6); fg.add(c);
  };
  flower(-2.6,1.12,"#f472b6","#facc15",2.2);
  flower(-2.1,1.3,"#ffffff","#f59e0b",2.3);
  flower(-1.65,0.98,"#facc15","#92400e",2.38);
  // dusra kata prop right kinare: shaakh patton ke sath, kinare se kati
  const branch=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.09,2.3,9),M("#713f12",0.9));
  branch.position.set(2.55,0.88,2.2); branch.rotation.z=1.15; fg.add(branch);
  for (const [lx,ly,lr] of [[1.8,0.68,0.32],[2.1,0.95,0.38],[2.45,0.75,0.32],[2.7,1.12,0.36]] as [number,number,number][]) {
    const lf=new THREE.Mesh(new THREE.SphereGeometry(lr,13,10),M("#16a34a",0.9));
    lf.position.set(lx,ly,2.22); lf.scale.set(1.25,0.7,0.7); fg.add(lf);
  }
  flower(1.68,0.78,"#f472b6","#facc15",2.42);
  const sh=new THREE.Mesh(new THREE.CircleGeometry(1.5,28),
    new THREE.MeshBasicMaterial({color:"#14532d",transparent:true,opacity:0.32,depthWrite:false}));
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
  const sunKey = new THREE.PointLight("#fff7cc", 18, 20, 1.6); sunKey.position.set(2.2, 5.2, 3.4); root.add(sunKey);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 15), MT(floorTex, 0.95));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -0.02, 1.6); floor.receiveShadow = true; floor.userData.noInk = true; root.add(floor);
  root.add(bgStyleLayer());
  const pool = buildPool(); pool.position.set(1.5, 0, -1.15); root.add(pool);
  const house = buildHouse(); house.position.set(1.55, 0, -1.5); house.scale.setScalar(1.08); root.add(house);
  const phone = buildPhone(); phone.position.set(1.72, 3.5, -0.9); phone.rotation.z = 0.12; root.add(phone);
  const stinger = buildStinger(); stinger.position.set(1.45, 3.35, -0.95); root.add(stinger);
  const arrow = buildArrow(); arrow.position.set(0.55, 0.95, -0.5); root.add(arrow);
  const clock = buildClock(); clock.position.set(1.7, 3.7, -0.95); root.add(clock);
  // kapda munh/naak par (scene 8/20) — aankhein khuli
  const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.46, 0.06), M("#16a34a", 0.95));
  cloth.userData.noInk = true; root.add(cloth);
  // SWARM: 14 bees, ek jhund, character se hamesha alag
  const swarm = new THREE.Group(); root.add(swarm);
  const bees: { g: THREE.Group; base: V3; ph: number }[] = [];
  const rng = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
  for (let i = 0; i < 14; i++) {
    const b = buildBee(0.54 + rng(i, 1) * 0.26);
    const base: V3 = [(rng(i, 2) - 0.5) * 1.15, (rng(i, 3) - 0.5) * 1.05, (rng(i, 4) - 0.5) * 0.7];
    b.position.set(...base); swarm.add(b);
    bees.push({ g: b, base, ph: rng(i, 5) * Math.PI * 2 });
  }
  const singleBee = buildBee(1.7); singleBee.position.set(1.55, 3.45, -0.7); root.add(singleBee);
  const chipAt = (lines2: string[], w: number, accent?: string) => {
    const c = chip(lines2, w, accent); c.position.set(0.1, 5.42, 0.25); root.add(c); return c;
  };
  const chips: Record<string, THREE.Mesh> = {
    hide: chipAt(["HIDE", "UNDERWATER?"], 2.8, "#fca5a5"),
    trap: chipAt(["IT'S", "A TRAP"], 2.5, "#fca5a5"),
    dontLeave: chipAt(["THEY DON'T", "LEAVE"], 2.7, "#fca5a5"),
    waitAir: chipAt(["THEY WAIT", "FOR AIR"], 2.7, "#fca5a5"),
    stingAgain: chipAt(["STING", "AGAIN!"], 2.5, "#fca5a5"),
    dontSwat: chipAt(["DON'T", "SWAT"], 2.5, "#fca5a5"),
    runStraight: chipAt(["RUN", "STRAIGHT"], 2.6, "#a3e635"),
    cover: chipAt(["COVER MOUTH", "+ NOSE"], 2.9, "#a3e635"),
    face: chipAt(["PROTECT", "YOUR FACE"], 2.7, "#a3e635"),
    inside: chipAt(["BUILDING OR CAR", "GET INSIDE"], 3.0, "#a3e635"),
    closeDoor: chipAt(["CLOSE", "THE DOOR"], 2.7, "#a3e635"),
    dontFight: chipAt(["DON'T FIGHT", "OUTSIDE"], 2.8, "#fca5a5"),
    scrape: chipAt(["SCRAPE OUT", "STINGERS"], 2.8, "#fde047"),
    sideways: chipAt(["SCRAPE SIDEWAYS", "DON'T SQUEEZE"], 3.0, "#fca5a5"),
    emergency: chipAt(["CALL", "EMERGENCY"], 2.7, "#fde047"),
    allergy: chipAt(["ALLERGY CAN", "KILL IN MINUTES"], 3.0, "#fca5a5"),
    oneBee: chipAt(["ONE BEE?", "STAY STILL"], 2.8, "#a3e635"),
    swarmRun: chipAt(["SWARM? RUN", "COVER, INSIDE"], 2.9, "#a3e635"),
    neverWater: chipAt(["NEVER HIDE", "IN WATER"], 2.8, "#fca5a5"),
    covered: chipAt(["FACE, EYES, AIRWAY", "KEEP COVERED"], 3.1, "#a3e635"),
    poolOrRun: chipAt(["POOL", "OR RUN?"], 2.5, "#a3e635"),
  };
  const xIcon = icon("x", 1.2); root.add(xIcon);
  const tickIcon = icon("tick", 1.2); root.add(tickIcon);
  const chars = new THREE.Group(); chars.scale.setScalar(D); root.add(chars);

  const apply = (sc: number, F: number) => {
    const t = F / FPS, q = sceneQ(F), e = ease(q);
    const poolSc = [0, 1, 2, 3, 4, 5, 19].includes(sc);
    pool.visible = poolSc;
    if (poolSc) pool.position.y = Math.sin(t * 2.4) * 0.015;
    house.visible = [10, 11, 21].includes(sc);
    if (house.visible) {
      const door = house.userData.door as THREE.Group;
      door.rotation.y = sc === 10 ? -ease(Math.min(1, q * 1.6)) * 1.9
        : sc === 11 ? -1.9 * (1 - ease(Math.min(1, q * 2.2))) : 0;
    }
    phone.visible = sc === 15;
    if (phone.visible) { phone.position.y = 3.5 + Math.sin(t * 4.4) * 0.06; phone.rotation.z = 0.12 + Math.sin(t * 6.0) * 0.05; }
    stinger.visible = sc === 13 || sc === 14;
    if (stinger.visible) { stinger.position.y = 3.35 + Math.sin(t * 3.0) * 0.04;
      stinger.rotation.z = sc === 14 ? Math.sin(t * 5.2) * 0.05 : 0; }
    arrow.visible = sc === 7 || sc === 18;
    if (arrow.visible) { arrow.position.x = 0.55 + Math.sin(t * 4.4) * 0.12; arrow.scale.setScalar(1 + Math.sin(t * 4.4) * 0.05); }
    clock.visible = sc === 16;
    if (clock.visible) clock.rotation.z = Math.sin(t * 6.0) * 0.06;
    cloth.visible = sc === 8 || sc === 20;
    if (cloth.visible) cloth.position.set(-0.4, 2.68 + Math.sin(t * 9.0) * 0.02, 0.78);
    // swarm hamesha character se alag: aam tor par right oopar, run scene mein peeche left
    const swarmOn = ![13, 14, 15, 16, 17, 21].includes(sc); // andar walay scenes mein swarm nahi
    swarm.visible = swarmOn;
    if (swarmOn) {
      const behind = sc === 7 || sc === 8 || sc === 18 || sc === 20;
      const cx = behind ? -1.38 : 1.38, cy = behind ? 3.9 : 3.95;
      swarm.position.set(cx + Math.sin(t * 1.9) * 0.1, cy + Math.sin(t * 2.6) * 0.09, -0.75);
      for (const b of bees) {
        b.g.position.set(
          b.base[0] + Math.sin(t * 3.1 + b.ph) * 0.14,
          b.base[1] + Math.cos(t * 3.7 + b.ph * 1.3) * 0.13,
          b.base[2] + Math.sin(t * 2.3 + b.ph) * 0.08);
        b.g.rotation.set(Math.sin(t * 4.0 + b.ph) * 0.18, Math.cos(t * 3.3 + b.ph) * 0.35, Math.sin(t * 5.1 + b.ph) * 0.15);
        for (const w of b.g.userData.wings as THREE.Mesh[]) w.rotation.x = (w.position.z > 0 ? 1 : -1) * (0.55 + Math.sin(F * 2.4 + b.ph) * 0.5);
      }
    }
    singleBee.visible = sc === 17;
    if (singleBee.visible) {
      singleBee.position.set(1.55 + Math.sin(t * 1.6) * 0.12, 3.45 + Math.cos(t * 2.1) * 0.1, -0.7);
      singleBee.rotation.y = Math.sin(t * 1.3) * 0.3;
      for (const w of singleBee.userData.wings as THREE.Mesh[]) w.rotation.x = (w.position.z > 0 ? 1 : -1) * (0.55 + Math.sin(F * 2.4) * 0.5);
    }
    const show = (c: THREE.Mesh, on: boolean) => { c.visible = on;
      if (on) c.scale.setScalar(0.94 + Math.sin(t * 3.6) * 0.035); };
    show(chips.hide, sc === 1); show(chips.trap, sc === 2); show(chips.dontLeave, sc === 3);
    show(chips.waitAir, sc === 4); show(chips.stingAgain, sc === 5); show(chips.dontSwat, sc === 6);
    show(chips.runStraight, sc === 7); show(chips.cover, sc === 8); show(chips.face, sc === 9);
    show(chips.inside, sc === 10); show(chips.closeDoor, sc === 11); show(chips.dontFight, sc === 12);
    show(chips.scrape, sc === 13); show(chips.sideways, sc === 14); show(chips.emergency, sc === 15);
    show(chips.allergy, sc === 16); show(chips.oneBee, sc === 17); show(chips.swarmRun, sc === 18);
    show(chips.neverWater, sc === 19); show(chips.covered, sc === 20); show(chips.poolOrRun, sc === 21);
    const xOn = [2, 6, 12, 14, 19].includes(sc), tickOn = [7, 8, 11, 17, 18, 20].includes(sc);
    xIcon.visible = xOn; tickIcon.visible = tickOn;
    const popS = 1 + Math.sin(t * 4.2) * 0.06;
    xIcon.position.set(-1.62, 4.35, -0.6); xIcon.scale.setScalar(popS * 0.82);
    tickIcon.position.set(0.32, 4.35, -0.6); tickIcon.scale.setScalar(popS * 0.82);
    void e;
  };
  return {
    root, chars, apply,
    load: async () => { /* peela-neela bagh hi background hai */ },
    update: (sc: number, cam: THREE.PerspectiveCamera) => {
      const e = L.blend("afternoon", "afternoon", 0);
      e.character.color = "#fff6e8"; e.character.ambient = "#e8f2d8";
      L.light.fit(cam, 40, 26); scene.userData.camera = cam;
      INK.color.set("#2a1c08");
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
const PUNCH: [string, number][] = [["pool", 0], ["underwater", 0], ["killed", 0], ["hover", 0],
  ["air", 0], ["sting", 0], ["swarm", 0], ["fast", 0], ["shirt", 0], ["most", 0], ["inside", 0],
  ["wall", 0], ["distance", 0], ["stingers", 0], ["venom", 0], ["emergency", 0], ["deadly", 0],
  ["still", 0], ["inside", 1], ["waiting", 0], ["covered", 0], ["garden", 0]];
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
// mali left-center, swarm/pool/building right — har scene saaf faasla
const charAt = (sc: number, F: number): { pos: V3; scale: number } => {
  const t = F / FPS, bob = Math.abs(Math.sin(t * 3.4)) * 0.035;
  if ([7, 8, 10, 18, 20].includes(sc)) return { pos: [-0.55, 1.2 + bob, 0.05], scale: 1.86 };
  if (sc === 17) return { pos: [-0.85, 1.2, 0.05], scale: 1.86 };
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
    const g = buildCharacter(poseAt(sc, F), gardenerStyle, env);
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
        <div style={{ fontSize: 80, whiteSpace: "nowrap" }}>JUMP IN</div>
        <div style={{ fontSize: 96, whiteSpace: "nowrap" }}><span style={{ color: "#fca5a5" }}>THE POOL?</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#bae6fd" }}>
    <ThreeCanvas width={WIDTH} height={HEIGHT} gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 60, near: 0.05, far: 400 }}>
      <Inner />
    </ThreeCanvas>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 82% 72% at 50% 46%, rgba(0,0,0,0) 58%, rgba(20,50,20,0.3) 100%)", pointerEvents: "none" }} />
    <Hook />
    <Captions />
  </AbsoluteFill>
);

const Root: React.FC = () => (
  <Composition id="ChristmasFilm" component={Film} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);
registerRoot(Root);
