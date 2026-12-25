// PaperD Films · "Your Eyes Can Change What You Hear"
// Fact lock: McGurk effect — the brain mixes the heard sound with lip
// movement, so audio "ba" + lips shaping "ga" is heard as "da"
// (J Neurosci 2018 38:1835; Front Hum Neurosci 2021 15:616049). Caveat in
// script, said plainly: "Your ears are not broken at all. Your brain is
// simply using your eyes too." Painted room, Style-8 captions, hook first
// 5s, loop ending. Camera keeps moving on the subject the whole time
// (Ali 24 Dec 09:56 PKT). Local only.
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
const STARTS = ["Is he", "With your", "Now open", "His lips", "So why", "That strange",
  "Your brain never", "When your", "The sound", "Your ears", "Try it"].map(seqF);
export const BOUNDS = [0, ...STARTS.slice(1).map((f) => Math.max(1, f - 5)), FRAMES];
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < 11; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };

// McGurk lock (Ali 24 Dec 2026 pass variants picture): gol face + wahi torso,
// sirf baal/dressing topic wali — bhoore baal, neeli jacket with pocket, headphones.
const heroStyle: Style3 = {
  stripeA: "#2563eb", stripeB: "#dbeafe", bandana: "#1e3a8a", dots: "#eff6ff",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  mark: { t: "freckles" },
  hat: { t: "phones", color: "#312e81", pad: "#7c3aed" },
  hair: { color: "#4a2c14", theta: 0.62, amp: 0.1, spikes: 7, tufts: 5, vol: 0.03 },
  clothes: [
    { t: "plain", color: "#2563eb" },
    { t: "panel", s0: 0.1, s1: 0.46, a: 0.3, color: "#3b82f6" },
    { t: "band", s0: 0.02, s1: 0.1, color: "#1d4ed8" },
    { t: "band", s0: 1.04, s1: 1.18, color: "#1e40af" },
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
  gr.addColorStop(0, "#06202b"); gr.addColorStop(0.55, "#0b3a4a"); gr.addColorStop(1, "#0f4c5c"); // deep teal sound-studio wall (Ali 24 Dec: bg per video, not purple)
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 110; i++) {
    g.fillStyle = `rgba(165,243,252,${0.1 + (i % 4) * 0.07})`;
    g.beginPath(); g.arc((i * 173) % 1024, (i * 271) % 1024, 2 + (i % 3) * 1.6, 0, 7); g.fill();
  }
  for (let i = 0; i < 30; i++) {
    g.fillStyle = "rgba(34,211,238,0.09)";
    g.beginPath(); g.ellipse((i * 211) % 1024, (i * 307) % 1024, 70 + (i % 5) * 24, 30 + (i % 4) * 10, i, 0, 7); g.fill();
  }
});
const woodTex = tex(1024, 512, (g) => {
  g.fillStyle = "#5b3a1e"; g.fillRect(0, 0, 1024, 512);
  for (let r = 0; r < 6; r++) {
    g.fillStyle = r % 2 ? "#6b4525" : "#4e3018"; g.fillRect(0, r * 86, 1024, 82);
    g.fillStyle = "rgba(24,12,2,0.6)"; g.fillRect(0, r * 86 + 80, 1024, 5);
    g.strokeStyle = "rgba(255,205,150,0.15)"; g.lineWidth = 3;
    for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(0, r * 86 + 14 + k * 15);
      g.bezierCurveTo(300, r * 86 + 8 + k * 15, 700, r * 86 + 22 + k * 15, 1024, r * 86 + 12 + k * 15); g.stroke(); }
  }
});
woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping; woodTex.repeat.set(2, 1);
const chipTex = (lines: string[], accent = "#fde047") => tex(640, 320, (g) => {
  g.clearRect(0, 0, 640, 320);
  g.beginPath(); g.roundRect(14, 14, 612, 292, 46);
  g.fillStyle = "rgba(42,10,74,0.94)"; g.fill();
  g.lineWidth = 12; g.strokeStyle = "#c084fc"; g.stroke();
  g.textAlign = "center";
  const n = lines.length;
  lines.forEach((ln, i) => {
    const size = ln.length > 13 ? 52 : ln.length > 10 ? 64 : ln.length > 8 ? 76 : 104;
    g.font = `900 ${size}px Arial`;
    g.fillStyle = i === 0 ? accent : "#ffffff";
    g.fillText(ln, 320, 160 + (i - (n - 1) / 2) * 104 + size * 0.36);
  });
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

/* ---------- hero props: speaker lips panel, brain, eye+ear blend ---------- */
function buildLipsPanel() {
  // the speaker: big round face in a frame, oversized lips are the subject
  const g = new THREE.Group(); const B = new Builder();
  B.box(2.3, 2.7, 0.14, M("#172554", 0.7), 0, 0, -0.06, 0.05);
  B.box(2.44, 0.16, 0.2, M("#2563eb", 0.7), 0, 1.38, 0, 0.03);
  B.box(2.44, 0.16, 0.2, M("#2563eb", 0.7), 0, -1.38, 0, 0.03);
  B.box(0.16, 2.7, 0.2, M("#1e40af", 0.7), -1.2, 0, 0, 0.03);
  B.box(0.16, 2.7, 0.2, M("#1e40af", 0.7), 1.2, 0, 0, 0.03);
  g.add(B.done());
  const face = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.84, 0.16, 40), MB("#FFD9B3")); face.userData.noInk = true;
  face.rotation.x = Math.PI / 2; face.position.set(0, 0.18, 0.06); g.add(face);
  // speaker hair: brown cap arc on top of the round face
  const hair = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.17, 12, 40, Math.PI), M("#4a2c14", 0.85));
  hair.position.set(0, 0.24, 0.1); hair.scale.set(1, 0.92, 0.6); g.add(hair);
  const eyes: THREE.Group[] = [];
  for (const sd of [-1, 1]) {
    const e = new THREE.Group();
    const white = new THREE.Mesh(new THREE.SphereGeometry(0.15, 18, 14), MB("#ffffff"));
    white.scale.set(0.85, 1.1, 0.45); white.userData.noInk = true; e.add(white);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.065, 14, 10), MB("#1e1b4b"));
    pupil.position.set(-0.03, 0.01, 0.055); pupil.scale.set(0.85, 1.1, 0.5); pupil.userData.noInk = true; e.add(pupil);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.055, 0.05), M("#4a2c14", 0.8));
    brow.position.set(0, 0.18, 0.04); brow.rotation.z = sd * -0.12; e.add(brow);
    e.position.set(sd * 0.34, 0.52, 0.16); g.add(e); eyes.push(e);
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), MB("#f9a8d4", 0.75));
    cheek.scale.set(1.2, 0.7, 0.3); cheek.position.set(sd * 0.55, 0.08, 0.15); cheek.userData.noInk = true; g.add(cheek);
  }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 10), M("#f2b98a", 0.8));
  nose.scale.set(0.8, 1.15, 0.6); nose.position.set(0, 0.22, 0.17); g.add(nose);
  // oversized lips: upper + lower + dark mouth opening (shape = ba / ga / da)
  const lips = new THREE.Group(); lips.position.set(0, -0.34, 0.16); g.add(lips);
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.34, 24, 18), MB("#450a0a"));
  mouth.scale.set(1.05, 0.5, 0.35); mouth.position.z = 0.01; mouth.userData.noInk = true; lips.add(mouth);
  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 12), M("#f472b6", 0.7));
  tongue.scale.set(1.1, 0.45, 0.4); tongue.position.set(0, -0.1, 0.05); lips.add(tongue);
  const upper = new THREE.Mesh(new THREE.SphereGeometry(0.36, 24, 16), M("#e11d48", 0.65));
  upper.scale.set(1.25, 0.42, 0.5); upper.position.set(0, 0.14, 0.06); lips.add(upper);
  const lower = new THREE.Mesh(new THREE.SphereGeometry(0.36, 24, 16), M("#fb7185", 0.65));
  lower.scale.set(1.2, 0.48, 0.5); lower.position.set(0, -0.16, 0.06); lips.add(lower);
  // sound waves leaving the mouth, both sides
  const waves: THREE.Mesh[] = [];
  for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) {
    const w = new THREE.Mesh(new THREE.TorusGeometry(0.24 + i * 0.17, 0.035, 8, 32, Math.PI * 0.9),
      EM(i % 2 ? "#67e8f9" : "#fde047", 1.2));
    w.position.set(sd * 0.52, -0.34, 0.14);
    w.rotation.z = sd > 0 ? -Math.PI * 0.45 : Math.PI * 0.55;
    w.userData.noInk = true; w.userData.sd = sd; w.userData.i = i; g.add(w); waves.push(w);
  }
  // green "all fine" check badge (caveat scene)
  const badge = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.08, 32), EM("#22c55e", 0.7));
  disc.rotation.x = Math.PI / 2; badge.add(disc);
  const tickA = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.3, 0.06), MB("#ffffff"));
  tickA.position.set(-0.11, -0.05, 0.06); tickA.rotation.z = 0.7; tickA.userData.noInk = true; badge.add(tickA);
  const tickB = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 0.06), MB("#ffffff"));
  tickB.position.set(0.1, 0.03, 0.06); tickB.rotation.z = -0.55; tickB.userData.noInk = true; badge.add(tickB);
  badge.position.set(0.95, 1.15, 0.2); g.add(badge);
  g.userData = { lips, upper, lower, mouth, tongue, waves, badge, eyes };
  return g;
}
function setLips(panel: THREE.Group, shape: number, t: number) {
  // shape 0 = ba (lips meet), 1 = ga (open round), 0.55 = da (in between)
  const u = panel.userData, talkCycle = 0.5 + 0.5 * Math.sin(t * 7.5);
  const open = 0.12 + shape * 0.75 * (0.55 + 0.45 * talkCycle);
  u.upper.position.y = 0.05 + open * 0.17;
  u.lower.position.y = -0.07 - open * 0.2;
  u.mouth.scale.set(1.05 - shape * 0.18, 0.14 + open * 0.62, 0.35);
  u.tongue.position.y = -0.04 - open * 0.13;
  u.lips.scale.setScalar(1 + Math.sin(t * 7.5) * 0.02);
  (u.waves as THREE.Mesh[]).forEach((w) => {
    const p = (t * 0.9 + (w.userData.i as number) * 0.33) % 1;
    w.scale.setScalar(0.8 + p * 0.55);
    (w.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.5 - p * 0.9;
  });
}
function buildBrain() {
  const g = new THREE.Group(); const B = new Builder();
  const pink = M("#f472b6", 0.75), pinkD = M("#ec4899", 0.8), pinkL = M("#f9a8d4", 0.7);
  for (const sd of [-1, 1]) {
    B.ball(0.56, pink, sd * 0.38, 0.12, 0, [1, 0.92, 0.95]);
    B.ball(0.43, pinkL, sd * 0.5, 0.46, 0.08, [1, 0.9, 0.9]);
    B.ball(0.4, pinkD, sd * 0.56, -0.2, 0.1, [1, 0.9, 0.9]);
    B.ball(0.36, pink, sd * 0.25, 0.6, -0.12, [1, 0.85, 0.9]);
  }
  B.ball(0.3, pinkD, 0, -0.55, -0.1, [1.3, 0.75, 0.9]);
  g.add(B.done());
  const sparks: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    const sp = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), EM("#67e8f9", 1.8));
    sp.position.set(Math.cos(a) * 0.82, Math.sin(a) * 0.58 + 0.12, 0.42);
    sp.userData.noInk = true; g.add(sp); sparks.push(sp);
  }
  g.userData.sparks = sparks;
  return g;
}
function buildBlend() {
  // big eye + big ear + plus, arrow down into the brain (scenes 6-7)
  const g = new THREE.Group(); const B = new Builder();
  B.box(2.3, 1.55, 0.12, M("#c7d2fe", 0.9), 0, 0.42, -0.08, 0.05);
  g.add(B.done());
  const eye = new THREE.Group();
  const white = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 18), MB("#ffffff"));
  white.scale.set(1.25, 0.82, 0.4); white.userData.noInk = true; eye.add(white);
  const iris = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 14), EM("#2563eb", 0.7));
  iris.scale.set(1, 1, 0.45); iris.position.z = 0.1; iris.userData.noInk = true; eye.add(iris);
  const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), MB("#111827"));
  pupil.scale.set(1, 1, 0.5); pupil.position.z = 0.17; pupil.userData.noInk = true; eye.add(pupil);
  eye.position.set(-0.58, 0.45, 0.05); g.add(eye);
  const ear = new THREE.Group();
  const outer = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.13, 14, 36, Math.PI * 1.55), M("#FFD9B3", 0.8));
  outer.rotation.z = -2.42; outer.scale.set(0.85, 1.15, 0.7); ear.add(outer);
  const innerEar = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.07, 12, 28, Math.PI * 1.4), M("#f2a65a", 0.8));
  innerEar.rotation.z = -2.3; innerEar.position.z = 0.05; ear.add(innerEar);
  const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), M("#FFD9B3", 0.8));
  lobe.scale.set(0.9, 1.2, 0.7); lobe.position.set(-0.08, -0.38, 0); ear.add(lobe);
  ear.position.set(0.62, 0.48, 0.05); g.add(ear);
  const PB = new Builder();
  PB.box(0.34, 0.11, 0.08, EM("#f59e0b", 1.0), 0.02, 0.45, 0.08, 0.02);
  PB.box(0.11, 0.34, 0.08, EM("#f59e0b", 1.0), 0.02, 0.45, 0.08, 0.02);
  // arrow down from eye+ear into the brain below
  PB.cyl(0.07, 0.4, EM("#22c55e", 1.0), 0.02, -0.55, 0.05, [0, 0, 0], 14);
  PB.cyl(0.02, 0.34, EM("#16a34a", 1.0), 0.02, -0.9, 0.05, [0, 0, 0], 18, 0.2);
  g.add(PB.done());
  g.userData = { eye, ear };
  return g;
}

const F_ = (p: Partial<Face>): Face => ({ eyes: "O", mouth: "line", brows: { ang: 0.05, height: 0.01 }, ...p });
const blank = F_({ mouth: "o", mouthOpen: 0.55, brows: { ang: -0.22, height: 0.06 } });
const smile = F_({ mouth: "smile", mouthOpen: 0.7, brows: { ang: 0.1, height: 0.03 } });
const proud = F_({ mouth: "smile", mouthOpen: 0.55, brows: { ang: 0.16, height: 0.02 } });
const stare = F_({ mouth: "o", mouthOpen: 0.3, brows: { ang: 0.18, height: 0.05 } });
const standFeet = { footR: { p: [-0.35, -1.18, 0.08] as V3, heading: 0 }, footL: { p: [0.35, -1.18, 0.08] as V3, heading: 0 } };
// Hands always out at the sides / pointing, in front of the torso (z 0.6) so the
// thin black arm line reads shoulder -> hand and never hides behind the hoodie.
const POSES: Partial<Pose3>[] = [
  { handR: [1.05, 1.5, 0.6], handL: [-0.85, 0.85, 0.6], head: { turn: 0.42, tilt: -0.04 }, face: blank },
  { handR: [0.95, 1.2, 0.6], handL: [-0.9, 1.0, 0.6], head: { turn: 0.3, tilt: 0.06 }, face: smile },
  { handR: [1.0, 1.35, 0.6], handL: [-0.9, 1.05, 0.6], head: { turn: 0.45, tilt: 0.02 }, face: stare },
  { handR: [1.05, 1.45, 0.6], handL: [-0.85, 0.9, 0.6], head: { turn: 0.42, tilt: -0.06 }, face: blank },
  { handR: [1.05, 1.6, 0.6], handL: [-0.95, 1.5, 0.6], head: { turn: 0.4, tilt: -0.08 }, face: blank },
  { handR: [1.0, 1.45, 0.6], handL: [-0.9, 1.1, 0.6], head: { turn: 0.42, tilt: -0.04 }, face: proud },
  { handR: [1.0, 1.3, 0.6], handL: [-0.85, 0.85, 0.6], head: { turn: 0.45, tilt: 0.03 }, face: proud },
  { handR: [0.95, 1.15, 0.6], handL: [-0.85, 0.8, 0.6], head: { turn: 0.4, tilt: 0.1 }, face: smile },
  { handR: [1.05, 1.55, 0.6], handL: [-0.9, 0.95, 0.6], head: { turn: 0.42, tilt: -0.1 }, face: proud },
  { handR: [1.05, 1.5, 0.6], handL: [-0.95, 1.4, 0.6], head: { turn: 0.42, tilt: -0.05 }, face: smile },
  { handR: [1.05, 1.75, 0.55], handL: [-0.85, 0.9, 0.6], head: { turn: 0.4, tilt: 0.02 }, face: smile },
];
const BLINKS = [170, 360, 540, 760, 940, 1120, 1300, 1480, 1660];
function animPose(sc: number, F: number): Pose3 {
  const t = F / FPS, q = sceneQ(F);
  const pose: Pose3 = JSON.parse(JSON.stringify({ hips: [0, 0, 0], turn: 0, ...standFeet, face: smile, ...POSES[sc] }));
  const breath = Math.sin(t * 2.6);
  pose.hips[1] += breath * 0.03 + Math.abs(Math.sin(t * 2.9)) * 0.045;
  pose.hips[0] += Math.sin(t * 1.45) * 0.05;
  if (pose.head) { pose.head.tilt = (pose.head.tilt ?? 0) + Math.sin(t * 1.3) * 0.09;
    pose.head.turn = (pose.head.turn ?? 0) + Math.sin(t * 0.9) * 0.11; }
  pose.handL[1] += breath * 0.05 + Math.sin(t * 2.9 + 1.4) * 0.09;
  pose.handL[0] += Math.cos(t * 2.2) * 0.07;
  pose.handR[1] += Math.sin(t * 2.9) * 0.08;
  pose.handR[0] += Math.sin(t * 1.9 + 0.6) * 0.06;
  pose.face.blink = Math.max(pose.face.blink ?? 0, blinkAt(F, BLINKS));
  // eyes shut for the listening test (scene 1, and again in the loop scene)
  if (sc === 1) pose.face.blink = 0.94;
  if (sc === 0 && F >= wf("Close")) pose.face.blink = Math.min(0.94, (F - wf("Close")) / 12);
  if (sc === 10 && F >= wf("closed", 1) && F < wf("What")) pose.face.blink = 0.94;
  pose.face.eyesY = Math.sin(t * 0.75) * 0.012;
  const tk = talk(F, WORDS);
  if (tk.talking) { pose.face.mouth = "talk"; pose.face.talk = tk.mouth; }
  if (sc === 2 || sc === 3) { // pointing at the lips, tapping each syllable
    pose.handR[1] += Math.abs(Math.sin(t * 4.4)) * 0.07;
    if (pose.head) pose.head.tilt = (pose.head.tilt ?? 0) + Math.sin(t * 4.4) * 0.02;
  }
  if (sc === 1 && pose.head) pose.head.tilt = (pose.head.tilt ?? 0) + Math.sin(t * 2.2) * 0.05; // listening sway
  if (sc === 4) { pose.hips[1] += Math.abs(Math.sin(t * 5.2)) * 0.04;
    pose.handR[1] += Math.sin(F * 1.6) * 0.06; pose.handL[1] += Math.cos(F * 1.6) * 0.06; }
  if (sc === 6 || sc === 7) pose.handR[0] += Math.sin(F * 1.2) * 0.08;
  if (sc === 7 && pose.head) pose.head.tilt = (pose.head.tilt ?? 0) + Math.sin(t * 1.8) * 0.04;
  if (sc === 9 && pose.head) pose.head.turn = (pose.head.turn ?? 0) + Math.sin(t * 3.4) * 0.09; // "not broken" head shake
  if (sc === 10) pose.handR[0] = 1.05 + Math.sin(F * 1.9) * 0.13; // wave to comments
  return pose;
}

/* ---------- world: painted room, hero left, lips panel / brain right, desk fills bottom ---------- */
function mountWorld(scene: THREE.Scene, gl: THREE.WebGLRenderer) {
  gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.18;
  const L = mountLights(scene, gl);
  const root = new THREE.Group(); scene.add(root);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(26, 18), MT(wallTex, 0.95));
  wall.position.set(0, 4.2, -3.4); wall.userData.noInk = true; root.add(wall);
  const warmKey = new THREE.PointLight("#ffe8c0", 18, 20, 1.6); warmKey.position.set(-1.8, 4.6, 3.4); root.add(warmKey);
  const roomGlow = new THREE.PointLight("#22d3ee", 9, 11, 1.8); roomGlow.position.set(1.4, 3.4, 0.8); root.add(roomGlow);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 15), MT(woodTex, 0.92));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -0.02, 1.6); floor.receiveShadow = true; floor.userData.noInk = true; root.add(floor);
  const RB = new Builder();
  // hanging lamps fill upper frame
  for (let i = 0; i < 5; i++) {
    const x = -2.6 + i * 1.3;
    RB.cyl(0.02, 0.7 + (i % 3) * 0.25, M("#1f2937", 0.8), x, 6.1, -2.6);
    RB.ball(0.16, EM(i % 2 ? "#a5f3fc" : "#fde047", 1.5), x, 5.65 - (i % 3) * 0.25, -2.6);
  }
  // bookshelf left-back (inside frame)
  RB.box(1.7, 0.1, 0.42, M("#0f3d4a", 0.85), -1.98, 4.35, -2.7, 0.02);
  RB.box(1.7, 0.1, 0.42, M("#0f3d4a", 0.85), -1.98, 3.55, -2.7, 0.02);
  const bookCols = ["#ef4444", "#22c55e", "#3b82f6", "#f59e0b", "#a855f7", "#06b6d4"];
  for (let i = 0; i < 12; i++) {
    const row = i < 6 ? 0 : 1, k = i % 6;
    RB.box(0.2, 0.52 + (k % 3) * 0.07, 0.3, M(bookCols[i % 6], 0.8),
      -2.62 + k * 0.26, (row ? 3.55 : 4.35) + 0.32 + (k % 3) * 0.035, -2.7, 0.015);
  }
  // dot poster right-back
  RB.box(1.15, 1.6, 0.1, M("#111827", 0.85), 2.35, 4.55, -3.15, 0.03);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++)
    RB.ball(0.09 - r * 0.012, EM(bookCols[(r + c) % 6], 0.9), 2.02 + c * 0.33, 5.05 - r * 0.34, -3.06, [1, 1, 0.4]);
  root.add(RB.done());

  // foreground desk: top + front panel fill the bottom (no empty strip)
  const desk = new THREE.Group(); root.add(desk);
  const TB = new Builder();
  TB.box(4.3, 0.22, 2.1, MT(woodTex, 0.85), 1.9, 0.92, 1.55, 0.04);
  TB.box(4.3, 1.7, 0.24, M("#0e3a45", 0.9), 1.9, 0.05, 2.45, 0.03);
  TB.box(4.3, 0.16, 0.3, M("#155e75", 0.85), 1.9, 0.78, 2.45, 0.02);
  desk.add(TB.done());
  const CB = new Builder();
  for (let i = 0; i < 5; i++) {
    CB.box(0.68, 0.52, 0.06, M(i % 2 ? "#164e63" : "#0e7490", 0.9), 0.35 + i * 0.8, 0.32, 2.6, 0.02);
    CB.ball(0.05, EM("#fde047", 0.9), 0.35 + i * 0.8, 0.32, 2.66);
  }
  desk.add(CB.done());
  // books + mug on the desk
  const FB = new Builder();
  [[0.4, "#ef4444", 0], [0.42, "#3b82f6", 0.14], [0.38, "#22c55e", 0.28]].forEach(([x, col, dy]) => {
    FB.box(0.62, 0.13, 0.46, M(col as string, 0.8), x as number, 1.1 + (dy as number), 1.55, 0.02);
  });
  FB.cyl(0.17, 0.34, EM("#2563eb", 0.35), 1.25, 1.2, 1.6, [0, 0, 0], 20);
  FB.cyl(0.14, 0.05, M("#451a03", 0.6), 1.25, 1.38, 1.6, [0, 0, 0], 20);
  for (let i = 0; i < 4; i++) {
    FB.cyl(0.07, 0.5, EM(bookCols[i], 0.7), 2.15 + i * 0.24, 1.3, 1.7, [0, 0, 0], 12);
    FB.ball(0.05, EM(bookCols[i], 1.2), 2.15 + i * 0.24, 1.62 + (i % 2) * 0.08, 1.7);
  }
  FB.box(1.15, 0.12, 0.3, M("#0f3d4a", 0.85), 2.5, 1.06, 1.7, 0.02);
  root.add(FB.done());

  const lipsPanel = buildLipsPanel(); lipsPanel.position.set(1.05, 3.05, -0.35); root.add(lipsPanel);
  const brain = buildBrain(); brain.position.set(1.05, 3.15, -0.25); brain.scale.setScalar(1.1); root.add(brain);
  const blend = buildBlend(); blend.position.set(1.05, 3.55, -0.3); root.add(blend);
  const brainSmall = buildBrain(); brainSmall.position.set(1.07, 2.05, -0.25); brainSmall.scale.setScalar(0.72); root.add(brainSmall);
  // syllable chips under the lips: BA (heard) / GA (lips) / DA (blended)
  const baChip = chip(["BA"], 1.15, "#4ade80"); baChip.position.set(1.05, 1.42, -0.1); root.add(baChip);
  const gaChip = chip(["GA"], 1.15, "#fb923c"); gaChip.position.set(1.05, 1.42, -0.1); root.add(gaChip);
  const daChip = chip(["DA"], 1.15, "#c084fc"); daChip.position.set(1.05, 1.42, -0.1); root.add(daChip);
  const soundChip = chip(["SOUND: BA"], 1.5, "#4ade80"); soundChip.position.set(0.42, 1.42, -0.1); root.add(soundChip);
  const lipsChip = chip(["LIPS: GA"], 1.5, "#fb923c"); lipsChip.position.set(1.68, 1.42, -0.1); root.add(lipsChip);

  const sparkCols = ["#67e8f9", "#fde047", "#a3e635", "#f472b6", "#c084fc"];
  const sparks: THREE.Mesh[] = [];
  for (let i = 0; i < 16; i++) {
    const sp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), EM(sparkCols[i % 5], 1.5));
    sp.userData.seed = i * 2.399; sp.userData.noInk = true; root.add(sp); sparks.push(sp);
  }
  const chipAt = (lines: string[], w: number, accent?: string) => {
    const c = chip(lines, w, accent); c.position.set(0.25, 5.55, -1.0); root.add(c); return c;
  };
  const closedChip = chipAt(["EYES CLOSED", "JUST LISTEN"], 2.7, "#67e8f9");
  const hearBaChip = chipAt(["YOU HEAR", "CLEAR BA"], 2.5, "#4ade80");
  const watchChip = chipAt(["WATCH HIS", "LIPS NOW"], 2.6, "#fde047");
  const lipsGaChip = chipAt(["LIPS SAY GA", "SOUND SAME"], 2.8, "#fb923c");
  const daChipTop = chipAt(["WHY DOES IT", "SOUND LIKE DA?"], 2.9, "#c084fc");
  const mcgurkChip = chipAt(["THE McGURK", "EFFECT"], 2.6, "#67e8f9");
  const earsChip = chipAt(["EARS + LIPS", "TOGETHER"], 2.7, "#fde047");
  const blendChip = chipAt(["BRAIN BLENDS", "BOTH CLUES"], 2.8, "#4ade80");
  const wasBaChip = chipAt(["SOUND WAS BA", "ALL ALONG"], 2.8, "#4ade80");
  const caveatChip = chipAt(["EARS NOT", "BROKEN"], 2.5, "#4ade80");
  const tryChip = chipAt(["TRY IT AGAIN", "TELL ME BELOW"], 2.8, "#a3e635");

  inkOutline(root, { width: 0.015, min: 1.4, max: 3.6, filter: (m) => !m.userData.noInk });
  const chars = new THREE.Group(); chars.scale.setScalar(D); root.add(chars);

  const apply = (sc: number, F: number) => {
    const t = F / FPS, q = sceneQ(F);
    // lips panel: hook, test scenes, caveat, loop. Shape = what lips do.
    const showLips = sc === 0 || sc === 1 || sc === 2 || sc === 3 || sc === 4 || sc === 8 || sc === 9 || sc === 10;
    lipsPanel.visible = showLips;
    if (showLips) {
      lipsPanel.scale.setScalar(1.0);
      lipsPanel.position.set(1.05, 3.05 + Math.sin(t * 1.8) * 0.03, -0.35);
      let shape = 0.55;
      if (sc === 0) shape = F < wf("ba") ? 0.55 : F < wf("ga") ? 0 : F < wf("da") ? 1 : 0.55;
      else if (sc === 1) shape = 0;                    // heard ba, lips meet
      else if (sc === 2) shape = F >= wf("lips", 0) ? 1 : 0.55;
      else if (sc === 3) shape = 1;                    // lips shaping ga
      else if (sc === 4) shape = 0.55;                 // heard da
      else if (sc === 8) shape = F >= wf("lips", 2) ? 1 : 0;
      else if (sc === 9) shape = 0.55;
      else if (sc === 10) shape = F >= wf("closed", 1) && F < wf("What") ? 0 : 0.55;
      setLips(lipsPanel, shape, t);
      (lipsPanel.userData.badge as THREE.Group).visible = sc === 9 && q > 0.3;
      if (sc === 9) (lipsPanel.userData.badge as THREE.Group).scale.setScalar(0.7 + Math.min(1, (q - 0.3) * 3) * 0.35);
    }
    brain.visible = sc === 5;
    if (brain.visible) {
      brain.position.y = 3.15 + Math.sin(t * 2.2) * 0.06;
      (brain.userData.sparks as THREE.Mesh[]).forEach((sp, i) => sp.scale.setScalar(0.8 + Math.abs(Math.sin(t * 4 + i)) * 0.7));
    }
    blend.visible = sc === 6 || sc === 7;
    brainSmall.visible = sc === 6 || sc === 7;
    if (blend.visible) {
      (blend.userData.eye as THREE.Group).scale.setScalar(1 + Math.sin(t * 3.4) * 0.05);
      (blend.userData.ear as THREE.Group).rotation.z = Math.sin(t * 2.8) * 0.07;
      brainSmall.position.y = 2.05 + Math.sin(t * 2.4) * 0.04;
      (brainSmall.userData.sparks as THREE.Mesh[]).forEach((sp, i) => sp.scale.setScalar(0.8 + Math.abs(Math.sin(t * 4 + i)) * 0.7));
    }
    // syllable chip under the panel follows the story
    baChip.visible = sc === 1 || (sc === 10 && F >= wf("closed", 1) && F < wf("What"));
    gaChip.visible = sc === 3;
    daChip.visible = sc === 4 || (sc === 0 && F >= wf("da"));
    soundChip.visible = sc === 8;
    lipsChip.visible = sc === 8;
    [baChip, gaChip, daChip, soundChip, lipsChip].forEach((c) => {
      if (c.visible) c.scale.setScalar(0.96 + Math.sin(t * 3.6) * 0.04);
    });
    sparks.forEach((sp, i) => {
      const on = sc === 4 || sc === 5 || sc === 9;
      sp.visible = on;
      if (!on) return;
      const seed = sp.userData.seed as number, u = (F * 0.012 + i / 16) % 1;
      const ang = seed + u * 2.6, r = 1.05 - u * 0.3;
      sp.position.set(1.05 + Math.cos(ang) * r, 3.15 + Math.sin(ang) * r * 0.95, 0.1);
      sp.scale.setScalar(0.7 + u * 0.9);
    });
    const show = (c: THREE.Mesh, on: boolean) => { c.visible = on;
      if (on) c.scale.setScalar(0.94 + Math.sin(t * 3.2) * 0.03); };
    show(closedChip, sc === 0 && F >= 155); // after hook text fades, no overlap
    show(hearBaChip, sc === 1);
    show(watchChip, sc === 2);
    show(lipsGaChip, sc === 3);
    show(daChipTop, sc === 4);
    show(mcgurkChip, sc === 5);
    show(earsChip, sc === 6);
    show(blendChip, sc === 7);
    show(wasBaChip, sc === 8);
    show(caveatChip, sc === 9);
    show(tryChip, sc === 10 && F >= wf("Tell"));
  };
  return {
    root, chars, apply,
    load: async () => { await L.load(skyUrls(staticFile)); },
    update: (sc: number, cam: THREE.PerspectiveCamera) => {
      const e = L.blend("afternoon", "afternoon", 0);
      e.character.color = "#fff6e8"; e.character.ambient = "#e8e6f4";
      L.light.fit(cam, 40, 26); scene.userData.camera = cam;
      INK.color.set("#171233");
      return e;
    },
    siteLight: (group: THREE.Object3D, e: { character: { color: string; ambient: string } }) =>
      applySiteLight(group, { color: e.character.color, ambient: e.character.ambient, lamps: [] }),
  };
}

type Cam = { pos: V3; target: V3; fov: number };
const CAMS: Cam[] = Array.from({ length: 11 }, (_, i) => ({
  pos: [0.12 + (i % 3) * 0.05, 3.2, 7.15 - (i % 2) * 0.18] as V3,
  target: [0, 2.62, -0.8] as V3, fov: 60,
}));
const PUNCH: [string, number][] = [["ba", 0], ["closed", 0], ["lips", 0], ["ga", 1],
  ["da", 1], ["McGurk", 0], ["alone", 0], ["disagree", 0], ["along", 0], ["broken", 0], ["comments", 0]];
const punchAt = (F: number) => { let v = 0; for (const [w, k] of PUNCH) { const d = F - wf(w, k);
  if (d >= 0 && d < 26) v = Math.max(v, Math.sin(Math.min(1, d / 26) * Math.PI) * 3.0); } return v; };
// Camera NEVER sits still (Ali 24 Dec 09:56, tez 10:33 "camera movement
// focus aur tez kro"): fast push-in/pull-out + pan on the subject every
// scene, plus a constant lively sway/breath. Subject stays big and framed.
const camAt = (F: number): Cam => {
  const sc = sceneOf(F), q = sceneQ(F), e = q * q * (3 - 2 * q), c = CAMS[sc];
  const dir = new THREE.Vector3(c.pos[0] - c.target[0], c.pos[1] - c.target[1], c.pos[2] - c.target[2]).normalize();
  const pan = (sc % 2 ? -1 : 1) * 0.26;
  let a: V3 = [c.pos[0] + dir.x * 0.85 + pan, c.pos[1] + dir.y * 0.85 + 0.2, c.pos[2] + dir.z * 0.85];
  let b: V3 = [c.pos[0] - dir.x * 0.45 - pan * 0.5, c.pos[1] - dir.y * 0.45 - 0.06, c.pos[2] - dir.z * 0.45];
  if (sc === 0) a = [...CAMS[0].pos] as V3;
  if (sc === 10) { a = b; b = [...CAMS[0].pos] as V3; }
  const swayX = Math.sin(F * 0.085) * 0.06 + Math.sin(F * 0.021) * 0.04;
  const swayY = Math.sin(F * 0.11) * 0.04;
  return {
    pos: [mix(a[0], b[0], e) + swayX, mix(a[1], b[1], e) + swayY, mix(a[2], b[2], e) + Math.sin(F * 0.07) * 0.08],
    target: [c.target[0] + Math.sin(F * 0.075) * 0.045, c.target[1] + Math.sin(F * 0.09) * 0.028, c.target[2]],
    fov: c.fov + mix(2.0, -2.0, e) + Math.sin(F * 0.085) * 0.5 - punchAt(F),
  };
};
const heroAt = (sc: number, F: number): { pos: V3; scale: number } => {
  const t = F / FPS;
  const bob = Math.abs(Math.sin(t * 2.9)) * 0.035;
  return { pos: [-0.86, 1.22 + bob, 0.05], scale: 2.12 };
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
  cam.position.set(...c.pos);
  cam.up.set(Math.sin(F * 0.03) * 0.018, 1, 0); // faint living roll, subject stays framed
  cam.lookAt(new THREE.Vector3(...c.target));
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
        <div style={{ fontSize: 88, whiteSpace: "nowrap" }}>BA, GA</div>
        <div style={{ fontSize: 88, whiteSpace: "nowrap" }}><span style={{ color: "#c084fc" }}>OR DA?</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#06202b" }}>
    <ThreeCanvas width={WIDTH} height={HEIGHT} gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 60, near: 0.05, far: 400 }}>
      <Inner />
    </ThreeCanvas>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 82% 72% at 50% 46%, rgba(0,0,0,0) 58%, rgba(10,6,36,0.35) 100%)", pointerEvents: "none" }} />
    <Hook />
    <Captions />
  </AbsoluteFill>
);

const Root: React.FC = () => (
  <Composition id="ChristmasFilm" component={Film} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);
registerRoot(Root);
