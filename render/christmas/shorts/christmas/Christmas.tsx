// PaperD Films · "This Video Can Make You Itch"
// Facts: Holle et al. 2012 (PNAS) 21/33 scratched at least once = 64%, more likely than
// tapping control; brain regions linked to real itch active. Papoiu et al. 2011: scratching
// videos raised itch, especially atopic dermatitis. Caveat scene 10: most, not all.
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
import { mix, clamp, ramp, blinkAt, talk } from "../../kit/character/motion";
import { WORDS } from "./words";

export const FPS = 30, WIDTH = 1080, HEIGHT = 1920;
const D = 0.5;
export const FRAMES = WORDS[WORDS.length - 1].f1 + 52;
const norm = (s: string) => s.replace(/[^a-z0-9]/gi, "").toLowerCase();
const seqF = (seq: string) => {
  const want = seq.split(" ").map(norm);
  for (let i = 0; i + want.length <= WORDS.length; i++)
    if (want.every((w, k) => norm(WORDS[i + k].t) === w)) return WORDS[i].f0;
  return 0;
};
const wf = (word: string, k = 0) => WORDS.filter((w) => norm(w.t) === norm(word))[k]?.f0 ?? 0;
const STARTS = ["Why are", "Nothing bit", "That is", "In one", "Twenty-one",
  "They were", "Brain scans", "So your", "Another study", "That does", "So if"].map(seqF);
export const BOUNDS = [0, ...STARTS.slice(1).map((f) => Math.max(1, f - 5)), FRAMES];
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < 11; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };

const heroStyle: Style3 = {
  stripeA: "#0f766e", stripeB: "#f59e0b", bandana: "#7c3aed", dots: "#fff7ed",
  skin: "#FFE9D2", skinShade: [0.96, 0.8, 0.68], width: 1.12, hat: null, size: 1.06,
  clothes: [
    { t: "plain", color: "#ffffff" },
    { t: "open", s0: 0.1, s1: 1.32, a0: 0.12, a1: 0.24, inner: "#0f766e" },
    { t: "band", s0: 0.3, s1: 0.44, color: "#cbd5e1" },
    { t: "buttons", ang: 0.3, s0: 0.62, s1: 1.05, n: 2, r: 0.034, color: "#0f766e" },
  ],
};
const tvStyle: Style3 = {
  stripeA: "#f59e0b", stripeB: "#dc2626", bandana: "#dc2626", dots: "#fff7ed",
  skin: "#F5C99B", skinShade: [0.92, 0.74, 0.58], width: 1.12, hat: null, size: 1.06,
  clothes: [
    { t: "plain", color: "#f59e0b" },
    { t: "band", s0: 0.3, s1: 0.44, color: "#b45309" },
    { t: "buttons", ang: 0.14, s0: 0.62, s1: 1.05, n: 2, r: 0.034, color: "#7c2d12" },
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
  gr.addColorStop(0, "#312e81"); gr.addColorStop(0.6, "#4338ca"); gr.addColorStop(1, "#5b21b6");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 130; i++) {
    g.fillStyle = `rgba(255,240,200,${0.25 + (i % 4) * 0.14})`;
    g.beginPath(); g.arc((i * 173) % 1024, (i * 271) % 1024, 2 + (i % 3) * 1.6, 0, 7); g.fill();
  }
  for (let i = 0; i < 50; i++) {
    g.fillStyle = `rgba(192,132,252,0.10)`;
    g.beginPath(); g.ellipse((i * 211) % 1024, (i * 307) % 1024, 70 + (i % 5) * 24, 30 + (i % 4) * 10, i, 0, 7); g.fill();
  }
});
const floorTex = tex(1024, 512, (g) => {
  g.fillStyle = "#3b2a63"; g.fillRect(0, 0, 1024, 512);
  for (let r = 0; r < 8; r++) {
    g.fillStyle = r % 2 ? "#46336f" : "#34245a"; g.fillRect(0, r * 64, 1024, 62);
    g.fillStyle = "rgba(20,10,40,0.55)"; g.fillRect(0, r * 64 + 60, 1024, 4);
  }
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(3, 2);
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

/* ---------- props ---------- */
function buildBrain() {
  const g = new THREE.Group(); const B = new Builder();
  const pink = M("#f472b6", 0.75), pinkD = M("#ec4899", 0.8), pinkL = M("#f9a8d4", 0.7);
  // two hemispheres from clustered lobes
  for (const s of [-1, 1]) {
    B.ball(0.62, pink, s * 0.42, 0.15, 0, [1, 0.92, 0.95]);
    B.ball(0.48, pinkL, s * 0.55, 0.52, 0.08, [1, 0.9, 0.9]);
    B.ball(0.44, pinkD, s * 0.62, -0.22, 0.1, [1, 0.9, 0.9]);
    B.ball(0.4, pink, s * 0.28, 0.68, -0.12, [1, 0.85, 0.9]);
    B.ball(0.36, pinkL, s * 0.78, 0.25, -0.18, [1, 0.9, 0.85]);
  }
  B.ball(0.34, pinkD, 0, -0.62, -0.1, [1.3, 0.75, 0.9]); // cerebellum
  B.cyl(0.14, 0.5, M("#f9a8d4", 0.8), 0, -0.95, -0.15);
  // fold squiggles (torus arcs)
  g.add(B.done());
  const folds = new THREE.Group();
  const foldPos: [number, number, number][] = [[-0.55, 0.45, 0.55], [0.5, 0.6, 0.5], [-0.3, -0.1, 0.62], [0.65, -0.05, 0.52], [0.05, 0.75, 0.42], [-0.75, 0.05, 0.42]];
  foldPos.forEach((p, i) => {
    const tor = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.045, 8, 20, Math.PI * 1.3), M("#be185d", 0.8));
    tor.position.set(...p); tor.rotation.z = i * 1.1; folds.add(tor);
  });
  g.add(folds);
  // spark nodes that light up
  const sparks: THREE.Mesh[] = [];
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * Math.PI * 2;
    const sp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), EM("#fde047", 1.8));
    sp.position.set(Math.cos(a) * 0.85, Math.sin(a) * 0.62 + 0.15, 0.45);
    sp.userData.noInk = true; g.add(sp); sparks.push(sp);
  }
  g.userData.sparks = sparks;
  return g;
}
function buildBulb(s = 1) {
  const g = new THREE.Group(); const B = new Builder();
  B.ball(0.34, EM("#fde047", 1.6), 0, 0, 0, [1, 1.12, 1]);
  B.cyl(0.13, 0.2, M("#94a3b8", 0.5), 0, -0.42, 0, [0, 0, 0], 12);
  B.cyl(0.15, 0.07, M("#64748b", 0.5), 0, -0.54, 0, [0, 0, 0], 12);
  g.add(B.done());
  const rays = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    const ray = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.3, 0.04), MB("#fde047", 0.95));
    ray.position.set(Math.cos(a) * 0.58, Math.sin(a) * 0.58, -0.05);
    ray.rotation.z = a - Math.PI / 2; ray.userData.noInk = true; rays.add(ray);
  }
  g.add(rays); g.userData.rays = rays;
  g.scale.setScalar(s);
  return g;
}
function buildTV() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(2.35, 2.9, 0.16, M("#1e1b4b", 0.55), 0, 0, -0.18, 0.06);
  B.box(2.08, 2.62, 0.1, M("#164e63", 0.6), 0, 0, -0.1, 0.04);
  B.box(0.9, 0.16, 0.5, M("#312e81", 0.6), 0, -1.62, -0.05, 0.03);
  B.cyl(0.07, 0.35, M("#475569", 0.5), 0, -1.45, -0.08);
  for (const sd of [-1, 1]) B.cyl(0.025, 0.85, M("#94a3b8", 0.4), sd * 0.45, 1.78, -0.18, [0, 0, sd * 0.5], 8);
  B.ball(0.07, EM("#ef4444", 1.4), 0.92, -1.32, -0.05);
  g.add(B.done());
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.95, 2.48), EM("#155e75", 0.55));
  screen.position.z = -0.04; screen.userData.noInk = true; g.add(screen);
  return g;
}
function buildDots() {
  // 33 people: 21 lit (scratched) + 12 grey
  const g = new THREE.Group(); const dots: THREE.Mesh[] = [];
  for (let i = 0; i < 33; i++) {
    const col = i % 6, row = Math.floor(i / 6);
    const lit = i < 21;
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10),
      lit ? EM("#f59e0b", 1.25) : M("#64748b", 0.85));
    d.position.set(-0.85 + col * 0.34, 0.85 - row * 0.34, 0);
    d.userData.lit = lit; d.userData.noInk = !lit; g.add(d); dots.push(d);
  }
  g.userData.dots = dots; return g;
}
function buildEyes() {
  const g = new THREE.Group(); const pupils: THREE.Mesh[] = [];
  for (const sd of [-1, 1]) {
    const white = new THREE.Mesh(new THREE.SphereGeometry(0.42, 22, 16), MB("#ffffff"));
    white.scale.set(1.15, 0.82, 0.45); white.position.set(sd * 0.52, 0, 0); white.userData.noInk = true; g.add(white);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), MB("#1e1b4b"));
    pupil.scale.set(1, 1, 0.5); pupil.position.set(sd * 0.52, 0, 0.16); pupil.userData.noInk = true; g.add(pupil); pupils.push(pupil);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), MB("#ffffff"));
    glint.position.set(sd * 0.52 + 0.07, 0.08, 0.24); glint.userData.noInk = true; g.add(glint);
  }
  g.userData.pupils = pupils; return g;
}
function buildBug() {
  const g = new THREE.Group(); const B = new Builder();
  B.ball(0.34, M("#65a30d", 0.8), 0, 0, 0, [1, 1.15, 0.8]);
  B.ball(0.2, M("#3f6212", 0.8), 0, 0.42, 0.05);
  for (const sd of [-1, 1]) for (let i = 0; i < 3; i++)
    B.cyl(0.035, 0.55, M("#365314", 0.8), sd * 0.42, 0.22 - i * 0.26, 0, [0, 0, sd * (1.1 - i * 0.25)], 8);
  B.ball(0.07, MB("#ffffff"), -0.09, 0.5, 0.2); B.ball(0.07, MB("#ffffff"), 0.09, 0.5, 0.2);
  g.add(B.done());
  for (const r of [0.72, -0.72]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.14, 0.05), EM("#dc2626", 0.9));
    bar.position.z = 0.32; bar.rotation.z = r; bar.userData.noInk = true; g.add(bar);
  }
  return g;
}
function buildSparkles(n = 16) {
  const g = new THREE.Group(); const stars: THREE.Mesh[] = [];
  for (let i = 0; i < n; i++) {
    const st = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), EM(i % 3 ? "#fde047" : "#f472b6", 1.7));
    st.userData.seed = i * 2.399; st.userData.noInk = true; g.add(st); stars.push(st);
  }
  g.userData.stars = stars; return g;
}
function buildArrow() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.09, 0.85, EM("#38bdf8", 1.2), 0, 0, 0, [0, 0, Math.PI / 2], 12);
  B.cyl(0.24, 0.45, EM("#38bdf8", 1.2), 0.62, 0, 0, [0, 0, -Math.PI / 2], 14, 0.02);
  g.add(B.done()); return g;
}

const F_ = (p: Partial<Face>): Face => ({ eyes: "O", mouth: "line", brows: { ang: 0.05, height: 0.01 }, ...p });
const blank = F_({ mouth: "o", mouthOpen: 0.55, brows: { ang: -0.22, height: 0.06 } });
const smile = F_({ mouth: "smile", mouthOpen: 0.7, brows: { ang: 0.1, height: 0.03 } });
const proud = F_({ mouth: "smile", mouthOpen: 0.55, brows: { ang: 0.16, height: 0.02 } });
const standFeet = { footR: { p: [-0.35, -1.18, 0.08] as V3, heading: 0 }, footL: { p: [0.35, -1.18, 0.08] as V3, heading: 0 } };
// hero scratch targets: R hand crosses to L forearm / neck / head / shoulder; L arm held out
const POSES: Partial<Pose3>[] = [
  { handR: [-0.52, 0.92, 0.62], handL: [-0.95, 0.78, 0.55], head: { turn: -0.35, tilt: 0.18 }, face: blank },
  { handR: [0.58, 1.34, 0.62], handL: [-0.8, 0.62, 0.6], head: { turn: 0.3, tilt: -0.22 }, face: blank },
  { handR: [-0.52, 0.92, 0.62], handL: [-0.95, 0.78, 0.55], turn: 0.25, head: { turn: 0.55, tilt: 0.1 }, face: blank },
  { handR: [0.55, 1.15, 0.65], handL: [-0.75, 0.65, 0.6], turn: 0.25, head: { turn: 0.6, tilt: 0.04 }, face: smile },
  { handR: [-0.52, 0.92, 0.62], handL: [-0.95, 0.78, 0.55], head: { turn: 0.4, tilt: 0.12 }, face: blank },
  { handR: [-0.45, 1.05, 0.62], handL: [-0.95, 0.85, 0.55], head: { turn: -0.3, tilt: 0.14 }, face: blank },
  { handR: [0.3, 1.88, 0.45], handL: [-0.8, 0.65, 0.6], head: { turn: 0.45, tilt: -0.16 }, face: blank },
  { handR: [0.3, 1.88, 0.45], handL: [-0.85, 0.7, 0.6], head: { turn: 0.55, tilt: -0.1 }, face: blank },
  { handR: [-0.52, 0.92, 0.62], handL: [-0.95, 0.78, 0.55], turn: 0.2, head: { turn: 0.5, tilt: 0.1 }, face: blank },
  { handR: [0.7, 0.72, 0.65], handL: [-0.7, 0.72, 0.65], lean: [0, 0.1], head: { turn: 0.35, tilt: 0.2 }, face: smile },
  { handR: [-0.52, 0.92, 0.62], handL: [-0.95, 0.78, 0.55], head: { turn: 0.15, tilt: 0.14 }, face: smile },
];
const BLINKS = [150, 320, 500, 680, 860, 1040, 1220, 1400, 1580, 1760];
function animPose(sc: number, F: number): Pose3 {
  const t = F / FPS;
  const pose: Pose3 = JSON.parse(JSON.stringify({ hips: [0, 0, 0], turn: 0, ...standFeet, face: smile, ...POSES[sc] }));
  const breath = Math.sin(t * 2.6);
  pose.hips[1] += breath * 0.016 + Math.abs(Math.sin(t * 2.9)) * 0.02;
  if (pose.head) { pose.head.tilt = (pose.head.tilt ?? 0) + Math.sin(t * 1.3) * 0.03;
    pose.head.turn = (pose.head.turn ?? 0) + Math.sin(t * 0.9) * 0.04; }
  pose.face.blink = Math.max(pose.face.blink ?? 0, blinkAt(F, BLINKS));
  pose.face.eyesY = 0.02 + Math.sin(t * 0.75) * 0.012;
  pose.face.look = [sc === 2 || sc === 3 || sc === 8 ? 0.55 : -0.3, 0.25];
  const tk = talk(F, WORDS);
  if (tk.talking) { pose.face.mouth = "talk"; pose.face.talk = tk.mouth; }
  // real scratching: fast small back-and-forth of the R hand on the target spot
  const scratchScenes = [0, 1, 2, 4, 5, 6, 7, 8, 10];
  if (scratchScenes.includes(sc)) {
    const sp = sc === 10 && F >= wf("Where") ? 0.35 : 1;
    pose.handR[0] += Math.sin(F * 1.55) * 0.085 * sp;
    pose.handR[1] += Math.cos(F * 1.55) * 0.06 * sp;
    pose.hips[0] += Math.sin(F * 1.55) * 0.012 * sp;
    if (pose.head) pose.head.tilt = (pose.head.tilt ?? 0) + Math.sin(F * 1.55) * 0.02 * sp;
  }
  if (sc === 3) { pose.handR[1] += Math.sin(t * 3.6) * 0.08; } // pointing at TV
  if (sc === 9) { pose.handR[0] += Math.sin(F * 1.2) * 0.06; pose.handL[0] -= Math.sin(F * 1.2) * 0.06; } // shrug
  if (sc === 10 && F >= wf("Where")) { pose.handR = [0.95, 1.35, 0.65]; pose.handR[1] += Math.sin(t * 4.5) * 0.07; }
  return pose;
}
// second character (on TV / beside hero): scratching, or tapping in scene 6
function tvPose(sc: number, F: number): Pose3 {
  const tapping = sc === 5;
  const pose: Pose3 = JSON.parse(JSON.stringify({ hips: [0, 0, 0], turn: -0.15, ...standFeet, face: blank,
    handR: tapping ? [-0.55, 1.0, 0.62] : [-0.52, 0.92, 0.62],
    handL: [-0.95, 0.8, 0.55], head: { turn: -0.3, tilt: 0.16 } }));
  pose.face.blink = Math.max(pose.face.blink ?? 0, blinkAt(F, BLINKS.map((x) => x + 70)));
  if (tapping) { pose.handR[1] += Math.abs(Math.sin(F * 0.85)) * 0.16; pose.handR[0] += Math.sin(F * 0.85) * 0.02; }
  else { pose.handR[0] += Math.sin(F * 1.7 + 2) * 0.085; pose.handR[1] += Math.cos(F * 1.7 + 2) * 0.06; }
  if (pose.head) pose.head.tilt = (pose.head.tilt ?? 0) + Math.sin(F * 0.11) * 0.04;
  return pose;
}

/* ---------- world: starry purple room, brain right, hero left ---------- */
function mountWorld(scene: THREE.Scene, gl: THREE.WebGLRenderer) {
  gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.18;
  const L = mountLights(scene, gl);
  const root = new THREE.Group(); scene.add(root);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(26, 18), MT(wallTex, 0.95));
  wall.position.set(0, 4.2, -3.4); wall.userData.noInk = true; root.add(wall);
  const warmKey = new THREE.PointLight("#ffd9a0", 18, 20, 1.6); warmKey.position.set(-1.8, 4.6, 3.4); root.add(warmKey);
  const brainGlow = new THREE.PointLight("#f9a8d4", 10, 11, 1.8); brainGlow.position.set(1.2, 3.0, 0.8); root.add(brainGlow);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 15), MT(floorTex, 0.92));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -0.02, 1.6); floor.receiveShadow = true; floor.userData.noInk = true; root.add(floor);
  const RB = new Builder();
  RB.cyl(1.7, 0.05, M("#5b21b6", 0.95), -0.1, 0.03, 1.35, [0, 0, 0], 36);
  RB.cyl(1.3, 0.055, M("#7c3aed", 0.95), -0.1, 0.035, 1.35, [0, 0, 0], 36);
  RB.cyl(0.85, 0.06, M("#c084fc", 0.95), -0.1, 0.04, 1.35, [0, 0, 0], 36);
  RB.box(9, 0.3, 0.12, M("#e9d5ff", 0.85), 0, 0.15, -3.3, 0.02);
  // hanging star lamps fill upper frame
  for (let i = 0; i < 5; i++) {
    const x = -2.6 + i * 1.3;
    RB.cyl(0.02, 0.7 + (i % 3) * 0.25, M("#1f2937", 0.8), x, 6.1, -2.6);
    RB.ball(0.16, EM(i % 2 ? "#fde047" : "#f9a8d4", 1.5), x, 5.65 - (i % 3) * 0.25, -2.6);
  }
  // bookshelf left-back
  RB.box(1.3, 2.6, 0.4, M("#4c1d95", 0.9), -2.42, 1.3, -2.5, 0.03);
  const bookCols = ["#dc2626", "#f59e0b", "#16a34a", "#38bdf8", "#f472b6", "#fde047"];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++)
    RB.box(0.17, 0.62, 0.3, M(bookCols[(r * 5 + c) % 6], 0.85), -2.85 + c * 0.22, 0.62 + r * 0.82, -2.28, 0.01);
  root.add(RB.done());

  const tv = buildTV(); tv.position.set(1.18, 2.85, -0.95); root.add(tv);
  const brain = buildBrain(); brain.position.set(1.15, 3.15, -0.7); brain.scale.setScalar(1.05); root.add(brain);
  const dots = buildDots(); dots.position.set(1.18, 3.15, -0.75); root.add(dots);
  const eyes = buildEyes(); eyes.position.set(1.15, 4.62, -0.7); eyes.scale.setScalar(0.82); root.add(eyes);
  const arrow = buildArrow(); arrow.position.set(1.15, 4.02, -0.6); arrow.scale.setScalar(0.7); arrow.rotation.z = -Math.PI / 2; root.add(arrow);
  const bug = buildBug(); bug.position.set(1.25, 3.3, -0.7); root.add(bug);
  const sparkles = buildSparkles(); root.add(sparkles);
  const bulb = buildBulb(0.85); bulb.position.set(1.55, 4.55, -0.8); root.add(bulb);
  const chipAt = (lines: string[], w: number, accent?: string) => {
    const c = chip(lines, w, accent); c.position.set(0.25, 5.55, -1.0); root.add(c); return c;
  };
  const bitChip = chipAt(["NOTHING BIT YOU", "NOTHING TOUCHED"], 2.7, "#fca5a5");
  const labChip = chipAt(["CONTAGIOUS ITCH", "MEASURED IN A LAB"], 2.8, "#fde047");
  const watchChip = chipAt(["33 PEOPLE", "WATCHED SCRATCHING"], 2.85, "#7dd3fc");
  const pctChip = chipAt(["21 OF 33", "64% SCRATCHED"], 2.6, "#fbbf24");
  const tapChip = chipAt(["SCRATCHING BEAT", "TAPPING"], 2.6, "#fca5a5");
  const brainChip = chipAt(["BRAIN REGIONS", "SWITCHED ON"], 2.65, "#f9a8d4");
  const eyesChip = chipAt(["EYES SAW IT", "BRAIN BUILT IT"], 2.65, "#7dd3fc");
  const dermChip = chipAt(["ITCH ROSE MOST", "ATOPIC DERMATITIS"], 2.9, "#fca5a5");
  const caveatChip = chipAt(["MOST, NOT ALL", "SMALL STUDY"], 2.55, "#86efac");
  const loopChip = chipAt(["YOUR BRAIN", "CAUGHT IT"], 2.45, "#fde047");
  const commentChip = chipAt(["WHERE FIRST?", "TELL ME BELOW"], 2.6, "#7dd3fc");

  inkOutline(root, { width: 0.015, min: 1.4, max: 3.6, filter: (m) => !m.userData.noInk });
  const chars = new THREE.Group(); chars.scale.setScalar(D); root.add(chars);

  const apply = (sc: number, F: number) => {
    const t = F / FPS;
    tv.visible = sc === 0 || sc === 2 || sc === 3 || sc === 5 || sc === 8;
    brain.visible = sc === 6 || sc === 7;
    if (brain.visible) {
      brain.position.y = (sc === 7 ? 2.78 : 3.15) + Math.sin(t * 2.2) * 0.06;
      brain.rotation.y = Math.sin(t * 0.9) * 0.16;
      (brain.userData.sparks as THREE.Mesh[]).forEach((sp, i) => {
        const on = Math.sin(F * 0.32 + i * 1.7) > -0.1;
        sp.scale.setScalar(on ? 1.25 + Math.sin(F * 0.5 + i) * 0.35 : 0.45);
      });
    }
    dots.visible = sc === 4 || sc === 9;
    if (dots.visible) (dots.userData.dots as THREE.Mesh[]).forEach((d, i) => {
      const lit = d.userData.lit as boolean;
      const pop = sc === 4 ? ramp(F, BOUNDS[4] + 6 + i * 2, BOUNDS[4] + 16 + i * 2) : 1;
      d.scale.setScalar((lit ? 1.12 : 0.85) * (0.3 + 0.7 * pop));
    });
    eyes.visible = sc === 7 || sc === 10;
    if (eyes.visible) (eyes.userData.pupils as THREE.Mesh[]).forEach((pu, i) => {
      pu.position.x = (i === 0 ? -0.52 : 0.52) + Math.sin(t * 1.8) * 0.13;
      pu.position.y = Math.cos(t * 1.4) * 0.07;
    });
    arrow.visible = sc === 7;
    if (arrow.visible) arrow.position.y = 4.02 + Math.sin(t * 3.2) * 0.06;
    bug.visible = sc === 1;
    if (bug.visible) { bug.rotation.z = Math.sin(t * 2.4) * 0.08; bug.position.y = 3.3 + Math.sin(t * 2.8) * 0.07; }
    bulb.visible = sc === 2;
    if (bulb.visible) bulb.rotation.z = Math.sin(t * 3.0) * 0.1;
    // itch sparkles around the hero's scratching hand / arm
    const sparkOn = [0, 1, 4, 5, 8, 10].includes(sc);
    sparkles.visible = sparkOn;
    if (sparkOn) (sparkles.userData.stars as THREE.Mesh[]).forEach((st, i) => {
      const seed = st.userData.seed as number;
      const u = (F * 0.02 + i / 16) % 1;
      const cx = sc === 1 ? -0.35 : -1.62, cy = sc === 1 ? 3.55 : 2.45;
      st.position.set(cx + Math.cos(seed + u * 3) * (0.35 + u * 0.55), cy + Math.sin(seed + u * 3) * (0.3 + u * 0.5), 0.35);
      st.rotation.set(F * 0.08 + seed, seed, 0);
      st.scale.setScalar(0.7 + u * 0.8);
    });
    const show = (c: THREE.Mesh, on: boolean, popFrom = BOUNDS[sc]) => {
      c.visible = on;
      if (on) c.scale.setScalar(0.84 + ramp(F, popFrom, popFrom + 11) * 0.16 + Math.sin(t * 3) * 0.012);
    };
    show(bitChip, sc === 1, wf("bit"));
    show(labChip, sc === 2, wf("contagious"));
    show(watchChip, sc === 3, wf("thirty-three"));
    show(pctChip, sc === 4, wf("sixty-four"));
    show(tapChip, sc === 5, wf("tapping"));
    show(brainChip, sc === 6, wf("regions"));
    show(eyesChip, sc === 7, wf("brain", 1));
    show(dermChip, sc === 8, wf("especially"));
    show(caveatChip, sc === 9, wf("most"));
    show(loopChip, sc === 10 && F < wf("Where"), wf("brain", 2));
    show(commentChip, sc === 10 && F >= wf("Where"), wf("Where"));
  };
  return {
    root, chars, apply,
    load: async () => { await L.load(skyUrls(staticFile)); },
    update: (sc: number, cam: THREE.PerspectiveCamera) => {
      const e = L.blend("afternoon", "afternoon", 0);
      e.character.color = "#fff6e8"; e.character.ambient = "#f7e3c8";
      L.light.fit(cam, 40, 26); scene.userData.camera = cam;
      INK.color.set("#1d1030");
      return e;
    },
    siteLight: (group: THREE.Object3D, e: { character: { color: string; ambient: string } }) =>
      applySiteLight(group, { color: e.character.color, ambient: e.character.ambient, lamps: [] }),
  };
}

type Cam = { pos: V3; target: V3; fov: number };
const CAMS: Cam[] = Array.from({ length: 11 }, (_, i) => ({
  pos: [0.12 + (i % 3) * 0.05, 3.12, 7.15 - (i % 2) * 0.18] as V3,
  target: [0, 2.5, -0.8] as V3, fov: 60,
}));
const PUNCH: [string, number][] = [["scratching", 0], ["bit", 0], ["contagious", 0], ["thirty-three", 0],
  ["sixty-four", 0], ["tapping", 0], ["regions", 0], ["brain", 1], ["especially", 0], ["most", 0], ["Where", 0]];
const punchAt = (F: number) => { let v = 0; for (const [w, k] of PUNCH) { const d = F - wf(w, k);
  if (d >= 0 && d < 26) v = Math.max(v, Math.sin(Math.min(1, d / 26) * Math.PI) * 3.0); } return v; };
const camAt = (F: number): Cam => {
  const sc = sceneOf(F), q = sceneQ(F), e = q * q * (3 - 2 * q), c = CAMS[sc];
  const dir = new THREE.Vector3(c.pos[0] - c.target[0], c.pos[1] - c.target[1], c.pos[2] - c.target[2]).normalize();
  const pan = (sc % 2 ? -1 : 1) * 0.14;
  let a: V3 = [c.pos[0] + dir.x * 0.5 + pan, c.pos[1] + dir.y * 0.5 + 0.12, c.pos[2] + dir.z * 0.5];
  let b: V3 = [c.pos[0] - dir.x * 0.28 - pan * 0.35, c.pos[1] - dir.y * 0.28 - 0.03, c.pos[2] - dir.z * 0.28];
  if (sc === 0) a = [...CAMS[0].pos] as V3;
  if (sc === 10) { a = b; b = [...CAMS[0].pos] as V3; }
  const sway = Math.sin(F * 0.045) * 0.028;
  return {
    pos: [mix(a[0], b[0], e) + sway, mix(a[1], b[1], e) + Math.sin(F * 0.06) * 0.017, mix(a[2], b[2], e)],
    target: [c.target[0] + Math.sin(F * 0.04) * 0.02, c.target[1], c.target[2]],
    fov: c.fov + mix(1.1, -1.1, e) - punchAt(F),
  };
};
const heroAt = (sc: number, F: number): { pos: V3; scale: number } => {
  const t = F / FPS;
  const bob = Math.abs(Math.sin(t * 2.9)) * 0.035;
  return { pos: [-0.92, 1.24 + bob, 0.05], scale: 1.86 };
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
    const localCam = camD.clone().sub(wrap.position).divideScalar(S.scale);
    const env: Env = { cam: [localCam.x, localCam.y, localCam.z], light: [keyD.x, keyD.y, keyD.z],
      shadow: e.character.shadow, shadowStrength: e.character.shadowStrength, shadowLength: e.character.shadowLength };
    const g = buildCharacter(animPose(sc, F), heroStyle, env);
    wrap.add(g);
    W.chars.add(wrap);
    let wrap2: THREE.Group | null = null, g2: THREE.Group | null = null;
    if ([0, 2, 3, 5, 8].includes(sc)) {
      wrap2 = new THREE.Group();
      const s2 = 1.12;
      wrap2.position.set(1.18 / D, 2.12 / D, -0.5 / D);
      wrap2.scale.setScalar(s2);
      const localCam2 = camD.clone().sub(wrap2.position).divideScalar(s2);
      const env2: Env = { cam: [localCam2.x, localCam2.y, localCam2.z], light: [keyD.x, keyD.y, keyD.z],
        shadow: e.character.shadow, shadowStrength: e.character.shadowStrength, shadowLength: e.character.shadowLength };
      g2 = buildCharacter(tvPose(sc, F), tvStyle, env2);
      wrap2.add(g2); W.chars.add(wrap2);
    }
    W.siteLight(W.chars, e); invalidate();
    return () => { W.chars.remove(wrap); disposeCharacter(g);
      if (wrap2 && g2) { W.chars.remove(wrap2); disposeCharacter(g2); } };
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
        <div style={{ fontSize: 92, whiteSpace: "nowrap" }}>THIS VIDEO CAN</div>
        <div style={{ fontSize: 92, whiteSpace: "nowrap" }}>MAKE YOU <span style={{ color: "#c084fc" }}>ITCH</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#312e81" }}>
    <ThreeCanvas width={WIDTH} height={HEIGHT} gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 60, near: 0.05, far: 400 }}>
      <Inner />
    </ThreeCanvas>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 82% 72% at 50% 46%, rgba(0,0,0,0) 58%, rgba(20,8,40,0.35) 100%)", pointerEvents: "none" }} />
    <Hook />
    <Captions />
  </AbsoluteFill>
);

const Root: React.FC = () => (
  <Composition id="ChristmasFilm" component={Film} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);
registerRoot(Root);
