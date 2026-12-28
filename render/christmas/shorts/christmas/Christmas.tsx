// PaperD Films Survival Week 13 · "An Alligator Chases You. Don't Zigzag."
// Facts: UF/IFAS UW230 (zigzag myth, run fast+straight, nest charge, never
// feed, illegal in Florida) + FWC fact sheet (fight back, poke eyes,
// medical care, infection). Verified 26 Dec 2026 on ask.ifas.ufl.edu.
// Character FINAL lock: gol face + wahi torso, patli kaali lakir tangen/baazu,
// chhote haath 0.48, fishing cap + fishing vest. Background gehra sabz daldal
// (purple nahi), caption Style 8, hook pehle 5s, camera continuously TEZ.
// EK alligator har scene, character se saaf faasla — mixup nahi (Ali 25 Dec).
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
// 24 scenes, har beat ka subject wahi jis ki VO baat kare
const STARTS = ["An alligator is chasing", "That famous advice", "Zigzagging means",
  "And territory is usually", "It is not built", "So run straight",
  "Straight is the shortest", "Every second in a zigzag", "Do not stop for a photo",
  "If it grabs you", "Make noise", "Alligators often let go",
  "Then get medical care", "Bites often turn", "The danger rises near a nest",
  "A mother guarding babies", "And never feed", "Fed alligators lose",
  "In Florida feeding", "Straight line", "Keep pets leashed",
  "Distance first", "Assume swamp water", "Would you zigzag"].map(seqF);
export const BOUNDS = [0, ...STARTS.slice(1).map((f) => Math.max(1, f - 5)), FRAMES];
const NSC = 24;
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < NSC; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };
const ease = (q: number) => q * q * (3 - 2 * q);

const heroStyle: Style3 = {
  stripeA: "#4d7c0f", stripeB: "#365314", bandana: "#1a2e05", dots: "#fefce8",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  mark: { t: "freckles" },
  hat: { t: "cap", color: "#3f6212", visor: "#1a2e05", band: "#65a30d" },
  hair: { color: "#4a2c14", theta: 0.95, amp: 0.04, spikes: 3, tufts: 0, vol: 0.02 },
  clothes: [
    { t: "plain", color: "#78716c" },
    { t: "panel", s0: 0.04, s1: 1.16, a: 0.07, color: "#57534e" },
    { t: "band", s0: 0.52, s1: 0.64, color: "#a8a29e" },
    { t: "band", s0: 0.02, s1: 0.1, color: "#44403c" },
    { t: "buttons", ang: 0.3, s0: 0.3, s1: 0.95, n: 3, r: 0.035, color: "#fef3c7" },
  ],
};

function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// gehra sabz daldal: darmiyan saaf, kinaron par cypress + reeds, purple nahi
const swampTex = tex(1024, 1024, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 1024);
  gr.addColorStop(0, "#14532d"); gr.addColorStop(0.45, "#166534"); gr.addColorStop(1, "#052e16");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = "rgba(254,249,195,0.85)"; g.beginPath(); g.arc(512, 130, 62, 0, 7); g.fill();
  g.fillStyle = "rgba(220,252,231,0.16)";
  g.beginPath(); g.moveTo(430, 0); g.lineTo(600, 0); g.lineTo(760, 1024); g.lineTo(360, 1024); g.fill();
  for (const x of [30, 994]) {
    g.fillStyle = "#3f2d18"; g.fillRect(x - 20, 300, 40, 724);
    g.fillStyle = "rgba(21,80,40,0.95)";
    g.beginPath(); g.arc(x, 300, 150, 0, 7); g.arc(x + (x < 512 ? 90 : -90), 380, 100, 0, 7); g.fill();
    g.strokeStyle = "rgba(134,239,172,0.5)"; g.lineWidth = 7;
    for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(x + (x < 512 ? 30 + i * 22 : -30 - i * 22), 430);
      g.quadraticCurveTo(x + (x < 512 ? 50 + i * 22 : -50 - i * 22), 560, x + (x < 512 ? 34 + i * 22 : -34 - i * 22), 680); g.stroke(); }
  }
});
const floorTex = tex(1024, 512, (g) => {
  g.fillStyle = "#3f6212"; g.fillRect(0, 0, 1024, 512);
  g.fillStyle = "rgba(14,90,80,0.9)"; // daldal paani peeche dayen
  g.beginPath(); g.ellipse(800, 90, 420, 120, 0, 0, 7); g.fill();
  g.fillStyle = "rgba(125,211,252,0.35)";
  for (let i = 0; i < 14; i++) { g.beginPath(); g.ellipse(560 + (i * 67) % 440, 40 + (i * 31) % 110, 34, 5, 0, 0, 7); g.fill(); }
  g.fillStyle = "rgba(190,160,105,0.65)"; // mitti ka kinara darmiyan
  g.beginPath(); g.ellipse(420, 330, 520, 120, 0, 0, 7); g.fill();
  for (let i = 0; i < 50; i++) { g.fillStyle = i % 3 ? "rgba(54,83,20,0.55)" : "rgba(163,230,53,0.45)";
    g.beginPath(); g.ellipse((i * 173) % 1024, 180 + (i * 97) % 320, 15 + (i % 4) * 7, 6 + (i % 3) * 3, 0, 0, 7); g.fill(); }
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(2, 1);
const chipTex = (lines: string[], accent = "#fde047") => tex(640, 320, (g) => {
  g.clearRect(0, 0, 640, 320);
  g.beginPath(); g.roundRect(14, 14, 612, 292, 46);
  g.fillStyle = "rgba(5,46,22,0.94)"; g.fill();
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

/* ---------- bara asal alligator: lamba neeche jism, chaura munh, daant,
   aankh ke ubhaar, peeth ke scutes, lambi dum. Munh bayen (-x) taraf. ---------- */
function buildGator() {
  const g = new THREE.Group(); const B = new Builder();
  const skinM = M("#4a6741", 1), darkM = M("#2f4429", 1), bellyM = M("#c9c39a", 0.95);
  B.ball(1, skinM, 0.15, 0.52, 0, [1.55, 0.52, 0.72]);                    // lamba jism
  B.ball(0.8, bellyM, 0.05, 0.34, 0, [1.5, 0.42, 0.62]);                  // halka pait
  for (let i = 0; i < 7; i++) {                                           // peeth ke scutes
    const x = -0.85 + i * 0.34;
    B.ball(0.13, darkM, x, 0.98 - Math.abs(i - 3) * 0.03, -0.2, [1, 0.75, 1]);
    B.ball(0.13, darkM, x, 0.98 - Math.abs(i - 3) * 0.03, 0.2, [1, 0.75, 1]);
  }
  for (let i = 0; i < 5; i++) {                                           // dum ke hisse, patle hote hue
    const x = 1.55 + i * 0.34, s = 0.42 - i * 0.075;
    B.ball(s, i % 2 ? darkM : skinM, x, 0.46 - i * 0.03, Math.sin(i * 1.1) * 0.14, [1.25, 0.62, 0.8]);
  }
  g.add(B.done());
  const head = new THREE.Group(); head.position.set(-1.15, 0.55, 0); g.add(head);
  const HB = new Builder();
  HB.ball(0.55, skinM, 0, 0.08, 0, [1.05, 0.62, 0.95]);                   // khopdi
  HB.box(0.95, 0.3, 0.78, skinM, -0.62, -0.02, 0, 0.13);                  // chaura oopar wala jabda
  HB.ball(0.3, darkM, -1.02, 0.1, 0, [0.8, 0.5, 1.15]);                   // naak ka sira
  for (const ez of [-0.3, 0.3]) {
    HB.ball(0.17, darkM, 0.12, 0.42, ez, [1, 0.8, 1]);                    // aankh ka ubhaar
    HB.ball(0.095, M("#fbbf24", 0.5), 0.02, 0.47, ez * 1.06);             // peeli aankh
    HB.ball(0.045, M("#111827", 0.4), -0.04, 0.48, ez * 1.1);             // putli
    HB.ball(0.05, darkM, -1.08, 0.22, ez * 0.55);                         // nathna
  }
  for (let i = 0; i < 6; i++) for (const tz of [-0.34, 0.34])              // oopar ke daant
    HB.cyl(0.035, 0.2, M("#fefce8", 0.55), -0.98 + i * 0.17, -0.24, tz, [Math.PI, 0, 0], 8, 0.006);
  head.add(HB.done());
  const jaw = new THREE.Group(); jaw.position.set(0.18, -0.22, 0); head.add(jaw);
  const JB = new Builder();
  JB.box(1.05, 0.18, 0.66, bellyM, -0.62, -0.05, 0, 0.08);               // neeche wala jabda
  JB.ball(0.3, M("#b91c1c", 0.7), -0.45, 0.05, 0, [1.5, 0.32, 0.85]);     // munh ke andar laal
  for (let i = 0; i < 5; i++) for (const tz of [-0.28, 0.28])
    JB.cyl(0.03, 0.16, M("#fefce8", 0.55), -0.92 + i * 0.18, 0.1, tz, [0, 0, 0], 8, 0.006);
  jaw.add(JB.done());
  const legs: THREE.Group[] = [];
  for (const [lx, lz] of [[-0.72, -0.52], [-0.72, 0.52], [0.95, -0.55], [0.95, 0.55]] as [number, number][]) {
    const leg = new THREE.Group(); leg.position.set(lx, 0.48, lz); g.add(leg);
    const LB = new Builder();
    LB.ball(0.3, skinM, 0, -0.08, lz > 0 ? 0.16 : -0.16, [0.85, 0.8, 1.15]); // phaili taang
    LB.box(0.5, 0.14, 0.34, darkM, -0.12, -0.4, lz > 0 ? 0.34 : -0.34, 0.05); // panja
    for (let ci = 0; ci < 3; ci++)
      LB.cyl(0.028, 0.16, M("#e7e5e4", 0.55), -0.42, -0.42, (lz > 0 ? 0.34 : -0.34) + (ci - 1) * 0.11, [0, 0, Math.PI / 2.4], 8, 0.005);
    leg.add(LB.done()); legs.push(leg);
  }
  g.userData = { head, jaw, legs };
  return g;
}
function animGator(gator: THREE.Group, mode: string, F: number) {
  const t = F / FPS;
  const { head, jaw, legs } = gator.userData as
    { head: THREE.Group; jaw: THREE.Group; legs: THREE.Group[] };
  const run = mode === "charge" || mode === "chase" || mode === "lunge";
  const sp = mode === "slow" ? 4.5 : 10;
  legs.forEach((leg, i) => {
    const ph = (i === 0 || i === 3) ? 0 : Math.PI;
    leg.rotation.z = (run || mode === "slow") ? Math.sin(t * sp + ph) * 0.5 : Math.sin(t * 1.4 + i * 1.7) * 0.03;
  });
  gator.position.y += run ? Math.abs(Math.sin(t * sp)) * 0.07 : Math.sin(t * 1.8) * 0.014;
  gator.rotation.y += run ? Math.sin(t * sp * 0.5) * 0.05 : Math.sin(t * 0.9) * 0.012; // jism ka lehrana
  head.rotation.z = mode === "snap" ? Math.sin(t * 9) * 0.1 : Math.sin(t * (run ? sp * 0.5 : 1.6)) * 0.04;
  head.rotation.y = mode === "eye" ? 0.25 : Math.sin(t * 1.3) * 0.03;
  jaw.rotation.z = mode === "charge" || mode === "lunge" || mode === "snap"
    ? -(0.34 + Math.abs(Math.sin(t * 7)) * 0.3) : mode === "hiss" ? -0.42
    : -(0.06 + Math.max(0, Math.sin(t * 2.0)) * 0.05);
}

/* ---------- props: reeds kinare, ghonsla+ande, phone, medical, khana, qanoon board, raste ---------- */
function buildSwampProps() {
  const g = new THREE.Group(); const B = new Builder();
  for (const [x, z] of [[-2.85, -1.6], [-2.6, -2.5], [2.9, -2.6], [2.65, -0.9]] as [number, number][]) {
    for (let i = 0; i < 5; i++)
      B.cyl(0.035, 1.5 + (i % 3) * 0.35, M(i % 2 ? "#65a30d" : "#4d7c0f", 1),
        x + (i - 2) * 0.14, 0.8, z + (i % 2) * 0.12, [(i - 2) * 0.06, 0, (i - 2) * 0.09], 8, 0.012);
    B.ball(0.16, M("#78350f", 1), x + 0.1, 1.75, z, [0.6, 1.8, 0.6]);      // cattail
  }
  B.ball(0.5, M("#365314", 1), -2.8, 0.3, -0.7, [1.3, 0.75, 1]);
  B.ball(0.45, M("#3f6212", 1), 2.85, 0.28, -1.8, [1.3, 0.75, 1]);
  g.add(B.done());
  return g;
}
function buildNest() {
  const g = new THREE.Group(); const B = new Builder();
  B.ball(0.95, M("#713f12", 1), 0, 0.18, 0, [1.35, 0.5, 1]);              // ghonslay ka teela
  B.ball(0.7, M("#854d0e", 1), 0, 0.42, 0, [1.25, 0.45, 0.95]);
  for (let i = 0; i < 6; i++)
    B.ball(0.17, M("#fefce8", 0.6), -0.5 + (i % 3) * 0.48, 0.72, -0.22 + Math.floor(i / 3) * 0.44, [0.85, 1.15, 0.85]);
  g.add(B.done());
  return g;
}
function buildPhone() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(0.62, 1.15, 0.09, M("#111827", 0.5), 0, 0, 0, 0.07);
  B.box(0.52, 0.98, 0.03, EM("#bae6fd", 0.55), 0, 0.02, 0.06, 0.03);
  B.ball(0.09, M("#dc2626", 0.5), 0, -0.32, 0.09, [1, 1, 0.4]);           // record button
  g.add(B.done());
  return g;
}
function buildMedical() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.07, 1.7, M("#6b7280", 0.6), 0, 0.85, 0, [0, 0, 0], 10);
  B.box(1.35, 1.35, 0.12, M("#ffffff", 0.6), 0, 2.25, 0, 0.1);
  B.box(0.34, 0.95, 0.08, M("#dc2626", 0.6), 0, 2.25, 0.1, 0.03);
  B.box(0.95, 0.34, 0.08, M("#dc2626", 0.6), 0, 2.25, 0.1, 0.03);
  g.add(B.done());
  return g;
}
function buildFood() { // khane ka thaila phenkne ke liye
  const g = new THREE.Group(); const B = new Builder();
  B.ball(0.52, M("#d6d3d1", 0.85), 0, 0.45, 0, [0.95, 1.05, 0.8]);
  B.cyl(0.2, 0.3, M("#a8a29e", 0.85), 0, 1.05, 0, [0, 0, 0.15], 12, 0.1);
  B.ball(0.2, M("#f59e0b", 0.7), -0.18, 0.5, 0.34, [1, 0.8, 0.4]);
  g.add(B.done());
  return g;
}
function buildLawBoard() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.08, 2.0, M("#57534e", 0.7), -0.55, 1.0, 0, [0, 0, 0], 10);
  B.cyl(0.08, 2.0, M("#57534e", 0.7), 0.55, 1.0, 0, [0, 0, 0], 10);
  B.box(1.8, 1.15, 0.12, M("#fef3c7", 0.7), 0, 2.3, 0, 0.06);
  B.box(1.55, 0.2, 0.05, M("#dc2626", 0.6), 0, 2.62, 0.08, 0.02);
  B.box(1.3, 0.14, 0.05, M("#44403c", 0.6), 0, 2.3, 0.08, 0.02);
  B.box(1.3, 0.14, 0.05, M("#44403c", 0.6), 0, 2.02, 0.08, 0.02);
  g.add(B.done());
  return g;
}
function pathLine(points: [number, number][], color: string) {
  const pts = points.map(([x, z]) => new THREE.Vector3(x, 0.045, z));
  const curve = new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.05);
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.055, 8),
    new THREE.MeshBasicMaterial({ color }));
  m.userData.noInk = true; m.renderOrder = 3;
  return m;
}

const F_ = (p: Partial<Face>): Face => ({ eyes: "O", mouth: "line", brows: { ang: 0.05, height: 0.01 }, ...p });
const panic = F_({ mouth: "o", mouthOpen: 0.85, brows: { ang: -0.32, height: 0.09 } });
const blank = F_({ mouth: "o", mouthOpen: 0.55, brows: { ang: -0.22, height: 0.06 } });
const smile = F_({ mouth: "smile", mouthOpen: 0.7, brows: { ang: 0.1, height: 0.03 } });
const proud = F_({ mouth: "smile", mouthOpen: 0.55, brows: { ang: 0.16, height: 0.02 } });
const stern = F_({ mouth: "teeth", brows: { ang: 0.34, height: -0.02 } });
const standFeet = { footR: { p: [-0.35, -1.18, 0.08] as V3, heading: 0 }, footL: { p: [0.35, -1.18, 0.08] as V3, heading: 0 } };
const POSES: Partial<Pose3>[] = [
  { handR: [1.0, 1.85, 0.6], handL: [-0.95, 1.75, 0.6], head: { turn: 0.42, tilt: -0.06 }, face: panic },   // 0 hook
  { handR: [0.85, 1.0, 0.62], handL: [-0.8, 1.35, 0.62], head: { turn: 0.65, tilt: 0.08 }, face: panic },   // 1 myth zigzag
  { handR: [0.8, 1.1, 0.62], handL: [-0.85, 1.25, 0.62], head: { turn: 0.6, tilt: 0.1 }, face: panic },     // 2 ilaqa der
  { handR: [0.95, 1.3, 0.64], handL: [-0.8, 1.1, 0.62], head: { turn: 0.5, tilt: 0.02 }, face: blank },    // 3 ilaqa bacha raha
  { handR: [0.9, 1.45, 0.64], handL: [-0.78, 1.15, 0.62], head: { turn: 0.52, tilt: 0.04 }, face: blank },  // 4 lambi daud nahi
  { handR: [0.85, 1.0, 0.62], handL: [-0.8, 1.35, 0.62], head: { turn: 0.65, tilt: 0.08 }, face: stern },   // 5 seedha bhaago
  { handR: [1.05, 1.2, 0.66], handL: [-0.72, 0.95, 0.62], head: { turn: 0.3, tilt: 0.15 }, face: proud },  // 6 chhota rasta
  { handR: [1.0, 1.7, 0.62], handL: [-0.9, 1.5, 0.62], head: { turn: 0.6, tilt: -0.04 }, face: panic },     // 7 jabda qareeb
  { handR: [0.95, 1.55, 0.7], handL: [-0.7, 0.95, 0.62], head: { turn: 0.45, tilt: 0.05 }, face: stern },   // 8 photo mana
  { handR: [1.05, 1.9, 0.64], handL: [-0.95, 1.7, 0.62], head: { turn: 0.4, tilt: -0.05 }, face: stern },   // 9 pakda, shor
  { handR: [1.25, 1.35, 0.72], handL: [-0.8, 1.0, 0.62], head: { turn: 0.5, tilt: 0.12 }, face: stern },    // 10 aankh par
  { handR: [0.9, 1.5, 0.64], handL: [-0.85, 1.2, 0.62], head: { turn: 0.55, tilt: 0.0 }, face: blank },     // 11 chhod diya
  { handR: [0.95, 1.25, 0.66], handL: [-0.75, 0.9, 0.62], head: { turn: 0.35, tilt: 0.18 }, face: blank },  // 12 medical
  { handR: [0.7, 0.8, 0.66], handL: [-0.65, 0.85, 0.62], head: { turn: 0.25, tilt: 0.4 }, face: panic },    // 13 infection
  { handR: [0.95, 1.85, 0.6], handL: [-0.95, 1.85, 0.6], head: { turn: 0.45, tilt: -0.03 }, face: panic },  // 14 ghonsla
  { handR: [0.85, 1.0, 0.62], handL: [-0.8, 1.35, 0.62], head: { turn: 0.65, tilt: 0.08 }, face: panic },   // 15 maa charge
  { handR: [1.0, 1.6, 0.64], handL: [-0.85, 1.3, 0.62], head: { turn: 0.45, tilt: 0.0 }, face: stern },     // 16 khana mana
  { handR: [0.9, 1.3, 0.64], handL: [-0.8, 1.05, 0.62], head: { turn: 0.5, tilt: 0.03 }, face: blank },     // 17 insaan=khana
  { handR: [1.05, 1.45, 0.66], handL: [-0.72, 0.95, 0.62], head: { turn: 0.35, tilt: 0.05 }, face: proud }, // 18 qanoon
  { handR: [1.0, 1.7, 0.64], handL: [-0.8, 1.1, 0.62], head: { turn: 0.35, tilt: 0.03 }, face: proud },     // 19 recap
  { handR: [0.9, 1.35, 0.64], handL: [-0.75, 0.95, 0.62], head: { turn: 0.4, tilt: 0.1 }, face: blank },     // 20 pets door
  { handR: [1.05, 1.3, 0.66], handL: [-0.7, 0.95, 0.62], head: { turn: 0.32, tilt: 0.06 }, face: proud },   // 21 faasla
  { handR: [0.85, 1.5, 0.64], handL: [-0.8, 1.2, 0.62], head: { turn: 0.5, tilt: 0.15 }, face: blank },     // 22 paani mein chhupa
  { handR: [1.0, 1.85, 0.58], handL: [-0.72, 0.62, 0.62], head: { turn: 0.35, tilt: 0.03 }, face: smile },  // 23 comment
];
const BLINKS = [110, 209, 291, 392, 473, 580, 678, 756, 841, 920, 1004, 1085, 1175, 1259, 1334, 1422, 1506, 1612, 1715, 1812, 1924, 2000, 2085, 2162, 2251, 2334, 2435, 2528, 2610]; // natural blink every 2.5-3.8s (Ali 26 Dec)
const RUN_SCENES = [0, 1, 2, 5, 15];
function animPose(sc: number, F: number): Pose3 {
  const t = F / FPS;
  const pose: Pose3 = JSON.parse(JSON.stringify({ hips: [0, 0, 0], turn: 0, ...standFeet, face: smile, ...POSES[sc] }));
  const breath = Math.sin(t * 2.6);
  pose.face.blink = Math.max(pose.face.blink ?? 0, blinkAt(F, BLINKS));
  const tk = talk(F, WORDS);
  pose.hips[1] += breath * 0.016 + Math.abs(Math.sin(t * 3.4)) * 0.025;
  if (pose.head) { pose.head.tilt = (pose.head.tilt ?? 0) + Math.sin(t * 1.7) * 0.03;
    pose.head.turn = (pose.head.turn ?? 0) + Math.sin(t * 1.2) * 0.045; }
  pose.handL[1] += breath * 0.02 + Math.sin(F * 2.6 + 1.4) * 0.015;
  pose.handR[1] += Math.sin(F * 2.9) * 0.015;
  pose.face.eyesY = Math.sin(t * 0.9) * 0.012;
  if (tk.talking) { pose.face.mouth = "talk"; pose.face.talk = tk.mouth; }
  if (RUN_SCENES.includes(sc)) { const sn = Math.sin(t * 11), c = Math.cos(t * 11);
    pose.turn = -0.5; pose.lean = [-0.14, 0];
    pose.footR.p = [-0.35 + sn * 0.5, -1.18 + Math.max(0, c) * 0.42, 0.1];
    pose.footL.p = [0.35 - sn * 0.5, -1.18 + Math.max(0, -c) * 0.42, 0.1];
    pose.handR = [0.8 + c * 0.28, 1.05 + sn * 0.3, 0.65];
    pose.handL = [-0.78 - c * 0.28, 1.05 - sn * 0.3, 0.65];
    pose.hips[1] += Math.abs(Math.sin(t * 11)) * 0.09;
    if (pose.head) pose.head.turn = 0.72 + Math.sin(t * 3.2) * 0.08; }
  if (sc === 0) { pose.handR[0] += Math.sin(F * 1.9) * 0.14; pose.handL[0] += Math.cos(F * 1.9) * 0.14; }
  if (sc === 6 || sc === 21) { pose.handR = [1.05, 1.22 + Math.sin(t * 3.0) * 0.07, 0.66]; }
  if (sc === 7) { pose.lean = [-0.2, 0]; pose.hips[1] += Math.abs(Math.sin(t * 6.0)) * 0.06;
    pose.handR[0] += Math.sin(F * 2.4) * 0.16; pose.handL[0] += Math.cos(F * 2.4) * 0.16; }
  if (sc === 8) { pose.handR = [0.95 + Math.sin(t * 4.0) * 0.06, 1.55, 0.7];
    if (pose.head) pose.head.turn = 0.45 + Math.sin(t * 5.0) * 0.14; } // sar mana karta
  if (sc === 9) { pose.handR = [1.05 + Math.sin(F * 3.0) * 0.18, 1.9 + Math.cos(F * 3.0) * 0.14, 0.64];
    pose.handL = [-0.95 + Math.cos(F * 3.0) * 0.18, 1.7 + Math.sin(F * 3.0) * 0.14, 0.62];
    pose.hips[1] += Math.abs(Math.sin(t * 7.0)) * 0.05; }
  if (sc === 10) { const jab = Math.max(0, Math.sin(t * 5.5));
    pose.handR = [1.05 + jab * 0.35, 1.35, 0.72]; pose.lean = [0.12, 0]; }
  if (sc === 11) { pose.lean = [-0.18, 0]; pose.hips[1] += Math.abs(Math.sin(t * 5.0)) * 0.05; }
  if (sc === 12) { const step = Math.sin(t * 3.0); // langda kar chalna
    pose.footR.p = [-0.35, -1.18 + Math.max(0, step) * 0.16, 0.08];
    pose.footL.p = [0.35, -1.18 + Math.max(0, -step) * 0.05, 0.08];
    pose.hips[1] += Math.abs(step) * 0.03; }
  if (sc === 13) { pose.handR = [0.7 + Math.sin(t * 2.4) * 0.05, 0.82, 0.66]; }
  if (sc === 14) { pose.footR.p[0] = -0.52; pose.footL.p[0] = 0.52;
    pose.handR[1] += Math.sin(F * 2.2) * 0.08; pose.handL[1] += Math.cos(F * 2.2) * 0.08; }
  if (sc === 16) { pose.handR = [1.0 + Math.sin(t * 5.0) * 0.1, 1.6, 0.64];
    if (pose.head) pose.head.turn = 0.45 + Math.sin(t * 5.0) * 0.13; }
  if (sc === 18) { pose.handR = [1.05, 1.45 + Math.sin(t * 2.8) * 0.08, 0.66]; }
  if (sc === 19) { pose.handR[0] = 1.0 + Math.sin(F * 2.0) * 0.16;
    pose.handR[1] = 1.7 + Math.cos(F * 2.0) * 0.08; }
  if (sc === 23) { pose.handR[0] = 1.0 + Math.sin(F * 2.2) * 0.2;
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
  // horizontal rang-bandiyan topic rang par (daldal gehra hara, ambar strip)
  flat(28,0.42,"#f59e0b",0,7.95,-3.52);
  flat(28,1.5,"#166534",0,4.9,-3.53,0,0.5);
  flat(28,0.9,"#052e16",0,2.15,-3.53,0,0.55);
  // converging zameen lakeerein subject/vanishing point ki taraf
  for (const sx of [-2.6,-1.3,0,1.3,2.6]) {
    const len=7.5, ang=Math.atan2(3.2, sx===0?0.001:-sx)*0+Math.atan2(-sx,7.5);
    const m=new THREE.Mesh(new THREE.BoxGeometry(0.07,0.02,len),
      new THREE.MeshBasicMaterial({color:"#d9f99d",transparent:true,opacity:0.32,depthWrite:false}));
    m.position.set(sx*0.62,0.015,0.4); m.rotation.y=ang; m.userData.noInk=true; g.add(m);
  }
  // kata hua foreground prop: giri lakdi neeche-left kinare se kati, zameen par leti
  const fg=new THREE.Group(); fg.name="bgFg";
  const log=new THREE.Mesh(new THREE.CylinderGeometry(0.3,0.34,2.9,18),M("#57534e",0.9));
  log.rotation.z=Math.PI/2-0.04; log.position.set(-2.85,0.12,2.25); fg.add(log);
  const logTop=new THREE.Mesh(new THREE.CylinderGeometry(0.13,0.15,2.8,12),M("#78716c",0.9));
  logTop.rotation.z=Math.PI/2-0.04; logTop.position.set(-2.85,0.36,2.2); fg.add(logTop);
  const cutEnd=new THREE.Mesh(new THREE.CylinderGeometry(0.3,0.3,0.07,20),M("#d6d3d1",0.85));
  cutEnd.rotation.z=Math.PI/2; cutEnd.position.set(-1.42,0.19,2.25); fg.add(cutEnd);
  const cutRing=new THREE.Mesh(new THREE.TorusGeometry(0.17,0.035,8,24),M("#a8a29e",0.85));
  cutRing.rotation.y=Math.PI/2; cutRing.position.set(-1.38,0.19,2.25); fg.add(cutRing);
  // dusra kata prop right kinare: sarakande guchha zameen se juda
  for (const [px,ph,tilt] of [[1.95,1.05,0.1],[2.12,1.3,-0.06],[2.3,0.9,0.16]] as [number,number,number][]) {
    const reed=new THREE.Mesh(new THREE.CylinderGeometry(0.035,0.05,ph,8),M("#65a30d",0.85));
    reed.position.set(px,ph/2-0.22,2.2); reed.rotation.z=tilt; fg.add(reed);
    const headF=new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.07,0.3,10),M("#92400e",0.85));
    headF.position.set(px-Math.sin(tilt)*ph/2,ph-0.28,2.2); headF.rotation.z=tilt; fg.add(headF);
  }
  const sh=new THREE.Mesh(new THREE.CircleGeometry(1.0,28),
    new THREE.MeshBasicMaterial({color:"#04150a",transparent:true,opacity:0.42,depthWrite:false}));
  sh.rotation.x=-Math.PI/2; sh.scale.set(1.15,0.2,1); sh.position.set(-2.7,0.02,2.32); sh.userData.noInk=true; fg.add(sh);
  g.add(fg);
  return g;
}

function mountWorld(scene: THREE.Scene, gl: THREE.WebGLRenderer) {
  gl.shadowMap.enabled = false; gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.18;
  const L = mountLights(scene, gl);
  const root = new THREE.Group(); scene.add(root);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(26, 18), MT(swampTex, 0.98));
  wall.position.set(0, 4.2, -3.6); wall.userData.noInk = true; root.add(wall);
  const warmKey = new THREE.PointLight("#fff2cc", 18, 20, 1.6); warmKey.position.set(-1.8, 4.6, 3.4); root.add(warmKey);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 15), MT(floorTex, 0.95));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -0.02, 1.6); floor.receiveShadow = true; floor.userData.noInk = true; root.add(floor);
  root.add(bgStyleLayer());
  root.add(buildSwampProps());
  const gator = buildGator(); root.add(gator);
  const nest = buildNest(); root.add(nest);
  const phone = buildPhone(); root.add(phone);
  const medical = buildMedical(); root.add(medical);
  const food = buildFood(); root.add(food);
  const law = buildLawBoard(); root.add(law);
  const zigPath = pathLine([[-2.2, -0.55], [-1.2, -1.25], [-0.2, -0.5], [0.8, -1.2], [1.9, -0.55]], "#ef4444");
  root.add(zigPath);
  const straightPath = pathLine([[-2.3, -0.85], [2.1, -0.85]], "#a3e635");
  root.add(straightPath);
  const chipAt = (lines2: string[], w: number, x = 0.1, y = 5.42, accent?: string) => {
    const c = chip(lines2, w, accent); c.position.set(x, y, 0.25); root.add(c); return c;
  };
  const chips: Record<string, THREE.Mesh> = {
    myth: chipAt(["ZIGZAG", "= MYTH"], 2.5, 0.1, 5.42, "#fca5a5"),
    territory: chipAt(["MORE TIME", "IN ITS LAND"], 2.8, 0.1, 5.42, "#fca5a5"),
    defending: chipAt(["IT DEFENDS", "TERRITORY"], 2.7, 0.1, 5.42, "#fde047"),
    notLong: chipAt(["NOT BUILT FOR", "A LONG CHASE"], 2.9, 0.1, 5.42, "#fde047"),
    straight: chipAt(["RUN STRAIGHT", "AWAY FROM WATER"], 3.0, 0.1, 5.42, "#a3e635"),
    shortest: chipAt(["STRAIGHT =", "SHORTEST WAY"], 2.8, 0.1, 5.42, "#a3e635"),
    reach: chipAt(["EVERY SECOND", "IT CAN REACH YOU"], 3.0, 0.1, 5.42, "#fca5a5"),
    noPhoto: chipAt(["NO PHOTO", "DON'T TURN BACK"], 3.0, 0.1, 5.42, "#fca5a5"),
    fight: chipAt(["GRABBED?", "FIGHT BACK!"], 2.7, 0.1, 5.42, "#fde047"),
    eyes: chipAt(["POKE THE", "EYES"], 2.4, 0.1, 5.42, "#a3e635"),
    letGo: chipAt(["IT OFTEN", "LETS GO"], 2.6, 0.1, 5.42, "#a3e635"),
    medical: chipAt(["MEDICAL CARE", "IMMEDIATELY"], 2.9, 0.1, 5.42, "#fca5a5"),
    infection: chipAt(["BITES =", "INFECTION RISK"], 2.9, 0.1, 5.42, "#fca5a5"),
    nest: chipAt(["NEST + BABIES", "= MORE DANGER"], 3.0, 0.1, 5.42, "#fca5a5"),
    mother: chipAt(["MOTHER MAY", "CHARGE SOONER"], 2.9, 0.1, 5.42, "#fca5a5"),
    neverFeed: chipAt(["NEVER FEED", "AN ALLIGATOR"], 2.9, 0.1, 5.42, "#fca5a5"),
    linkFood: chipAt(["PEOPLE =", "FOOD TO IT"], 2.7, 0.1, 5.42, "#fde047"),
    illegal: chipAt(["ILLEGAL", "IN FLORIDA"], 2.7, 0.1, 5.42, "#fca5a5"),
    recapStraight: chipAt(["STRAIGHT"], 1.9, -1.55, 5.35, "#a3e635"),
    recapAway: chipAt(["FROM WATER"], 2.0, 0, 5.62, "#a3e635"),
    recapFight: chipAt(["FIGHT"], 1.5, 1.55, 5.35, "#fde047"),
    pets: chipAt(["PETS LEASHED", "AWAY FROM EDGE"], 3.0, 0.1, 5.42, "#fde047"),
    distance: chipAt(["DISTANCE FIRST", "CHEAPEST SAFETY"], 3.0, 0.1, 5.42, "#a3e635"),
    hides: chipAt(["ASSUME ONE", "IS HIDING"], 2.7, 0.1, 5.42, "#fde047"),
    comment: chipAt(["ZIGZAG OR", "STRAIGHT?"], 2.6, 0.1, 5.42, "#fde047"),
  };
  // VFX: pani ke chheente alligator ke sar/jism ke kinare se, parabola mein uth kar girte
  const splash: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8),
      new THREE.MeshBasicMaterial({ color: "#bae6fd", transparent: true, opacity: 0.85, depthWrite: false }));
    d.userData.noInk = true; d.renderOrder = 3; root.add(d); splash.push(d);
  }
  const xIcon = icon("x", 1.2); root.add(xIcon);
  const tickIcon = icon("tick", 1.2); root.add(tickIcon);
  const chars = new THREE.Group(); chars.scale.setScalar(D); root.add(chars);

  const apply = (sc: number, F: number) => {
    const t = F / FPS, q = sceneQ(F), e = ease(q);
    nest.visible = [3, 14, 15].includes(sc);
    if (nest.visible) nest.position.set(2.15, 0.02, -2.75);
    phone.visible = sc === 8;
    if (phone.visible) { phone.position.set(0.15, 1.85, -1.3); phone.rotation.y = -0.3; }
    medical.visible = sc === 12;
    if (medical.visible) medical.position.set(1.35, 0.02, -1.9);
    food.visible = [16, 17].includes(sc);
    if (food.visible) food.position.set(0.35, 0.02, -1.35);
    law.visible = sc === 18;
    if (law.visible) law.position.set(1.35, 0.02, -2.1);
    zigPath.visible = [1, 2, 6, 7].includes(sc);
    straightPath.visible = [5, 6, 19, 23].includes(sc);
    // ---- EK alligator, character left, alligator right, saaf faasla, size consistent ----
    gator.visible = ![12, 18].includes(sc);
    gator.rotation.set(0, 0, 0);
    let mode = "idle";
    const place = (x: number, y: number, z: number, s = 1) => {
      gator.position.set(x, y, z); gator.scale.setScalar(s); };
    if (sc === 0) { mode = "charge"; place(mix(1.95, 1.72, e), 0.02, -1.95); }
    else if (sc === 1) { mode = "chase"; place(1.78, 0.02, -2.1); }
    else if (sc === 2) { mode = "chase"; place(1.8, 0.02, -2.15); }
    else if (sc === 3) { mode = "hiss"; place(1.62, 0.02, -2.05); }
    else if (sc === 4) { mode = "slow"; place(mix(1.7, 1.92, e), 0.02, -2.1); }
    else if (sc === 5) { mode = "chase"; place(1.85, 0.02, -2.2); }
    else if (sc === 6) { mode = "idle"; place(1.9, 0.02, -2.35, 0.94); }
    else if (sc === 7) { mode = "snap"; place(mix(1.82, 1.66, e), 0.02, -2.0); }
    else if (sc === 8) { mode = "idle"; place(1.9, 0.02, -2.35, 0.94); }
    else if (sc === 9) { mode = "snap"; place(1.62, 0.02, -2.0); }
    else if (sc === 10) { mode = "hiss"; place(1.58, 0.02, -1.95); }
    else if (sc === 11) { mode = "slow"; place(mix(1.62, 1.95, e), 0.02, -2.15); }
    else if (sc === 13) { mode = "idle"; place(1.95, 0.02, -2.5, 0.9); }
    else if (sc === 14) { mode = "hiss"; place(1.55, 0.02, -2.0); }
    else if (sc === 15) { mode = "charge"; place(mix(1.85, 1.68, e), 0.02, -2.0); }
    else if (sc === 16) { mode = "idle"; place(1.85, 0.02, -2.3, 0.94); }
    else if (sc === 17) { mode = "slow"; place(mix(1.95, 1.78, e), 0.02, -2.25, 0.94); }
    else if (sc === 19) { mode = "idle"; place(1.9, 0.02, -2.4, 0.92); }
    else if (sc === 20) { mode = "idle"; place(1.95, 0.02, -2.55, 0.88); }
    else if (sc === 21) { mode = "idle"; place(2.0, 0.02, -2.65, 0.85); }
    else if (sc === 22) { mode = "idle"; place(1.85, 0.0, -2.7, 0.88); } // paani mein aadha chhupa
    else if (sc === 23) { mode = "idle"; place(1.95, 0.02, -2.55, 0.88); }
    if (gator.visible) animGator(gator, mode, F);
    splash.forEach((d, i) => {
      d.visible = gator.visible && [0, 1, 2, 3, 7, 9, 10, 14, 15, 22].includes(sc);
      if (!d.visible) return;
      const u = (t * 1.6 + i / splash.length) % 1;
      const spread = (i % 4 - 1.5) * 0.34;
      d.position.set(gator.position.x - 0.55 + spread + (u - 0.5) * 0.55,
        0.16 + u * (1 - u) * 1.7, gator.position.z + 0.62 + (i % 3 - 1) * 0.16);
      const ds = 0.8 + Math.sin(u * Math.PI) * 0.7; d.scale.set(ds, ds * 1.35, ds);
      (d.material as THREE.MeshBasicMaterial).opacity = 0.9 * Math.sin(u * Math.PI);
    });

    const show = (c: THREE.Mesh, on: boolean) => { c.visible = on;
      if (on) c.scale.setScalar(0.94 + Math.sin(t * 3.6) * 0.035); };
    show(chips.myth, sc === 1); show(chips.territory, sc === 2); show(chips.defending, sc === 3);
    show(chips.notLong, sc === 4); show(chips.straight, sc === 5); show(chips.shortest, sc === 6);
    show(chips.reach, sc === 7); show(chips.noPhoto, sc === 8); show(chips.fight, sc === 9);
    show(chips.eyes, sc === 10); show(chips.letGo, sc === 11); show(chips.medical, sc === 12);
    show(chips.infection, sc === 13); show(chips.nest, sc === 14); show(chips.mother, sc === 15);
    show(chips.neverFeed, sc === 16); show(chips.linkFood, sc === 17); show(chips.illegal, sc === 18);
    show(chips.recapStraight, sc === 19); show(chips.recapAway, sc === 19); show(chips.recapFight, sc === 19);
    show(chips.pets, sc === 20); show(chips.distance, sc === 21); show(chips.hides, sc === 22);
    show(chips.comment, sc === 23);
    const xOn = [1, 8, 16, 18].includes(sc), tickOn = [5, 6, 10, 11, 19].includes(sc);
    xIcon.visible = xOn; tickIcon.visible = tickOn;
    const popS = 1 + Math.sin(t * 4.2) * 0.06;
    xIcon.position.set(-1.58, 4.32, -0.6); xIcon.scale.setScalar(popS * 0.82);
    tickIcon.position.set(0.28, 4.32, -0.6); tickIcon.scale.setScalar(popS * 0.82);
  };
  return {
    root, chars, apply,
    load: async () => { /* painted daldal hi background hai */ },
    update: (sc: number, cam: THREE.PerspectiveCamera) => {
      const e = L.blend("afternoon", "afternoon", 0);
      e.character.color = "#fff6e8"; e.character.ambient = "#e8f2e2";
      L.light.fit(cam, 40, 26); scene.userData.camera = cam;
      INK.color.set("#1a2e05");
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
const PUNCH: [string, number][] = [["chasing", 0], ["myth", 0], ["territory", 0], ["defending", 0],
  ["chase", 0], ["straight", 0], ["shortest", 0], ["reach", 0], ["photo", 0], ["grabs", 0],
  ["eyes", 0], ["go", 1], ["medical", 0], ["infections", 0], ["nest", 0], ["charge", 0],
  ["never", 0], ["food", 0], ["illegal", 0], ["grabbed", 0], ["leashed", 0], ["distance", 0],
  ["hides", 0], ["straight", 2]];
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
const heroAt = (sc: number, F: number): { pos: V3; scale: number; rotZ: number } => {
  const t = F / FPS;
  const bob = Math.abs(Math.sin(t * 3.4)) * 0.035;
  if (sc === 1 || sc === 2) return { pos: [-1.3 + Math.sin(t * 2.6) * 0.34, 1.2 + Math.abs(Math.sin(t * 11)) * 0.045, 0.05], scale: 1.86, rotZ: 0 }; // zigzag bhaagna
  if (RUN_SCENES.includes(sc)) return { pos: [-1.22, 1.2 + Math.abs(Math.sin(t * 11)) * 0.045, 0.05], scale: 1.86, rotZ: 0 };
  if (sc === 19 || sc === 23) return { pos: [-0.98, 1.2 + bob, 0.08], scale: 1.84, rotZ: 0 };
  return { pos: [-1.3, 1.2 + bob, 0.05], scale: 1.86, rotZ: 0 };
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
    const pose = animPose(sc, F);
    const g = buildCharacter(pose, heroStyle, env);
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
        <div style={{ fontSize: 76, whiteSpace: "nowrap" }}>WOULD YOU</div>
        <div style={{ fontSize: 100, whiteSpace: "nowrap" }}><span style={{ color: "#fca5a5" }}>ZIGZAG?</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#14532d" }}>
    <ThreeCanvas width={WIDTH} height={HEIGHT} gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 60, near: 0.05, far: 400 }}>
      <Inner />
    </ThreeCanvas>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 82% 72% at 50% 46%, rgba(0,0,0,0) 58%, rgba(5,46,22,0.36) 100%)", pointerEvents: "none" }} />
    <Hook />
    <Captions />
  </AbsoluteFill>
);

const Root: React.FC = () => (
  <Composition id="ChristmasFilm" component={Film} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);
registerRoot(Root);
