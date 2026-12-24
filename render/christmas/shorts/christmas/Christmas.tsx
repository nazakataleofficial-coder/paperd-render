// PaperD Films · "You Cannot Hum With Your Nose Pinched"
// Fact (2 sources, see paperd-hum-script.md): with lips closed a hum's air exits
// through the nose; pinching it seals the last exit, pressure builds above the
// vocal folds, airflow stalls and vibration stops. Caveat scene 9: a split-second
// buzz is possible while cheeks stretch, but it cannot keep going.
// Painted room world, Style-8 captions, hook first 5s. No render yet.
import React, { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { AbsoluteFill, continueRender, delayRender, registerRoot, Composition, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { Builder } from "../../kit/builder";
import { inkOutline, INK } from "../../kit/ink";
import { mountLights, skyUrls } from "./lights";
import { mix, clamp, ramp, blinkAt, talk } from "../../kit/character/motion";
import { buildCharacter, disposeCharacter, type Env, type Style3 } from "../../kit/character/build";
import { type Pose3, type V3 as PV3, type Face } from "../../kit/character/skeleton";
import { applySiteLight } from "../../kit/character/paint";
import { WORDS } from "./words";

export const FPS = 30, WIDTH = 1080, HEIGHT = 1920;
export const FRAMES = WORDS[WORDS.length - 1].f1 + 52;
const norm = (s: string) => s.replace(/[^a-z0-9]/gi, "").toLowerCase();
let seqCursor = 0;
const seqF = (seq: string) => {
  const want = seq.split(" ").map(norm);
  for (let i = seqCursor; i + want.length <= WORDS.length; i++)
    if (want.every((w, k) => norm(WORDS[i + k].t) === w)) { seqCursor = i + want.length; return WORDS[i].f0; }
  return 0;
};
const wf = (word: string, k = 0) => WORDS.filter((w) => norm(w.t) === norm(word))[k]?.f0 ?? 0;
const STARTS = ["Why did", "The sound", "Here is", "It starts", "But with", "So it takes",
  "Pinch your nose, and", "Air pressure", "It may buzz", "So your hum", "Did yours"].map(seqF);
export const BOUNDS = [0, ...STARTS.slice(1).map((f) => Math.max(1, f - 5)), FRAMES];
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < 11; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };

// Hum v5 (Ali 23 Dec): alag face topic ke hisab se — ghungrale baal, freckles, teal hoodie; tangen/baazu patli lakir lock.
const heroStyle: Style3 = {
  stripeA: "#0f766e", stripeB: "#14b8a6", bandana: "#1e3a5f", dots: "#fff7ed",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  hat: null,
  hair: { color: "#2b1a12", theta: 0.92, amp: 0.13, spikes: 13, tufts: 5, vol: 0.035 },
  mark: { t: "freckles" },
  clothes: [
    { t: "plain", color: "#0d9488" },
    { t: "panel", s0: 0.08, s1: 0.42, a: 0.46, color: "#0f766e" },
    { t: "band", s0: 0.02, s1: 0.12, color: "#115e59" },
  ],
};
const pinchAt = (sc: number, F: number) => {
  if (sc === 0) return ramp(F, wf("pinch", 0) - 4, wf("pinch", 0) + 14);
  if (sc === 1) return 1;
  if (sc === 2) return 1 - ramp(F, BOUNDS[2], BOUNDS[2] + 16);
  if (sc === 3 || sc === 4 || sc === 5) return 0;
  if (sc === 6) return ramp(F, wf("pinch", 1) - 4, wf("pinch", 1) + 14);
  if (sc === 10) return 1 - ramp(F, BOUNDS[10] + 6, BOUNDS[10] + 26);
  return 1;
};
const humPose = (sc: number, F: number): Pose3 => {
  const t = F / FPS, pinch = pinchAt(sc, F);
  const face: Face = { eyes: "O", mouth: pinch > 0.5 ? "line" : "smile", mouthOpen: 0.6,
    brows: { ang: pinch > 0.5 ? -0.2 : 0.12, height: 0.03 + pinch * 0.05 },
    blink: blinkAt(F, [140, 330, 520, 700, 900, 1100, 1300, 1500, 1700]),
    look: [0.45, 0.2] };
  const tk = talk(F, WORDS);
  if (tk.talking && pinch < 0.5) { face.mouth = "talk"; face.talk = tk.mouth; }
  const downL: PV3 = [-0.78, 0.55 + Math.sin(t * 2.0 + 1) * 0.05, 0.55];
  const noseL: PV3 = [-0.06, 1.25, 0.92];
  const handL: PV3 = sc === 2 && pinch < 0.5 ? [-0.9, 1.05 + Math.sin(t * 3.4) * 0.08, 0.6]
    : [mix(downL[0], noseL[0], pinch), mix(downL[1], noseL[1], pinch), mix(downL[2], noseL[2], pinch)];
  const handR: PV3 = sc === 10 ? [0.95, 1.45 + Math.sin(t * 7) * 0.12, 0.6]
    : [0.78, 0.55 + Math.sin(t * 2.0) * 0.05, 0.55];
  return { hips: [0, Math.abs(Math.sin(t * 2.1)) * 0.03, 0], turn: 0.12,
    footR: { p: [-0.35, -1.18, 0.08], heading: 0 }, footL: { p: [0.35, -1.18, 0.08], heading: 0 },
    handR, handL, rubber: pinch > 0.4 ? { L: [[-0.62, 0.82, 0.95], [-0.36, 1.18, 1.05], noseL] as PV3[], r: 1.0 } : undefined, elbowPoleR: [1.2, 0.2, 0.4], elbowPoleL: [-1.5, 0.5, 0.9], head: { turn: 0.15, tilt: Math.sin(t * 1.6) * 0.04 + pinch * 0.06 }, face };
};

function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const wallTex = tex(1024, 1024, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 1024);
  gr.addColorStop(0, "#fde8c8"); gr.addColorStop(0.6, "#f9cf9f"); gr.addColorStop(1, "#f0b27e");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  // painted sun arcs + dots (warm room, never blue/empty)
  g.strokeStyle = "rgba(234,88,12,0.35)"; g.lineWidth = 26;
  for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(512, 430, 150 + i * 95, Math.PI, 0); g.stroke(); }
  for (let i = 0; i < 90; i++) {
    g.fillStyle = `rgba(194,65,12,${0.1 + (i % 3) * 0.07})`;
    g.beginPath(); g.arc((i * 173) % 1024, (i * 291) % 1024, 4 + (i % 3) * 3, 0, 7); g.fill();
  }
  g.fillStyle = "rgba(146,64,14,0.5)"; g.fillRect(0, 880, 1024, 18); // skirting line
});
const floorTex = tex(1024, 512, (g) => {
  g.fillStyle = "#b45309"; g.fillRect(0, 0, 1024, 512);
  for (let r = 0; r < 6; r++) {
    g.fillStyle = ["#c2610f", "#a34d08", "#cd6d18"][r % 3]; g.fillRect(0, r * 86, 1024, 82);
    g.fillStyle = "rgba(69,26,3,0.55)"; g.fillRect(0, r * 86 + 82, 1024, 4);
    for (let i = 0; i < 14; i++) {
      g.strokeStyle = "rgba(120,53,15,0.4)"; g.lineWidth = 3;
      g.beginPath(); g.moveTo((i * 149 + r * 61) % 1024, r * 86 + 18 + (i % 4) * 14);
      g.lineTo(((i * 149 + r * 61) % 1024) + 90, r * 86 + 22 + (i % 4) * 14); g.stroke();
    }
  }
});
const chipTex = (lines: string[], accent = "#fde047") => tex(640, 320, (g) => {
  g.clearRect(0, 0, 640, 320);
  g.beginPath(); g.roundRect(14, 14, 612, 292, 46);
  g.fillStyle = "rgba(42,10,74,0.94)"; g.fill();
  g.lineWidth = 12; g.strokeStyle = "#c084fc"; g.stroke();
  g.textAlign = "center";
  lines.forEach((ln, i) => {
    const size = ln.length > 14 ? 48 : ln.length > 11 ? 58 : ln.length > 8 ? 72 : 100;
    g.font = `900 ${size}px Arial`;
    g.fillStyle = i === 0 ? accent : "#ffffff";
    g.fillText(ln, 320, 160 + (i - (lines.length - 1) / 2) * 100 + size * 0.36);
  });
});
const noteTex = tex(160, 200, (g) => {
  g.clearRect(0, 0, 160, 200); g.fillStyle = "#7c3aed";
  g.beginPath(); g.ellipse(52, 164, 34, 25, -0.35, 0, 7); g.fill();
  g.fillRect(78, 26, 11, 140);
  g.beginPath(); g.moveTo(89, 26); g.quadraticCurveTo(150, 48, 138, 108);
  g.quadraticCurveTo(126, 66, 89, 58); g.closePath(); g.fill();
});
const M = (color: string, rough = 0.85) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 });
const MB = (color: string, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
const EM = (color: string, i = 1.4) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: i, roughness: 0.45 });
function chip(lines: string[], w: number, accent?: string) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 2),
    new THREE.MeshBasicMaterial({ map: chipTex(lines, accent), transparent: true, depthWrite: false }));
  m.userData.noInk = true; m.renderOrder = 5;
  return m;
}
const SKIN = "#f0a868", SKIN_D = "#d98a4b";

/* ---------- hero: big painted head, real arm-to-nose pinch, blink, cheek puff ---------- */
function buildHero() {
  const g = new THREE.Group();
  const B = new Builder();
  // legs + shoes (feet planted on the rug, frame bottom filled)
  for (const s of [-1, 1]) {
    B.cyl(0.17, 0.95, M("#334155", 0.9), s * 0.3, 0.62, 0, [0, 0, s * 0.05], 12);
    B.ball(0.21, M("#dc2626", 0.6), s * 0.33, 0.13, 0.14, [1.05, 0.55, 1.55]);
    B.box(0.42, 0.1, 0.62, M("#fff7ed", 0.7), s * 0.33, 0.05, 0.15, 0.04);
  }
  // torso: teal sweater + belly + collar
  B.ball(0.72, M("#0f766e", 0.85), 0, 1.72, 0, [1.02, 1.12, 0.78]);
  B.ball(0.5, M("#14b8a6", 0.85), 0, 1.5, 0.3, [1.05, 0.95, 0.62]);
  B.cyl(0.34, 0.22, M("#f59e0b", 0.8), 0, 2.42, 0.05, [0.25, 0, 0], 18);
  g.add(B.done());
  // left arm (viewer left): hangs, waves in comment scene
  const armL = new THREE.Group(); armL.position.set(-0.68, 2.18, 0.55); g.add(armL);
  const LB = new Builder();
  LB.cyl(0.16, 0.92, M("#0f766e", 0.85), 0, -0.42, 0, [0, 0, 0], 12);
  LB.ball(0.19, M(SKIN, 0.7), 0, -0.95, 0.03, [0.92, 1.08, 0.92]);
  armL.add(LB.done()); armL.rotation.z = 0.32;
  // right arm: the pinching arm (shoulder pivot, hand reaches the nose)
  const armR = new THREE.Group(); armR.position.set(0.68, 2.18, 1.08); g.add(armR);
  const RB = new Builder();
  RB.cyl(0.16, 0.92, M("#0f766e", 0.85), 0, -0.42, 0, [0, 0, 0], 12);
  RB.ball(0.2, M(SKIN, 0.7), 0, -0.96, 0.05, [0.92, 1.1, 0.92]);
  RB.ball(0.09, M(SKIN_D, 0.7), -0.13, -1.08, 0.12); // thumb
  RB.ball(0.09, M(SKIN_D, 0.7), 0.13, -1.08, 0.12);  // finger (pinch pair)
  armR.add(RB.done()); armR.rotation.z = -0.32;
  // head group (bob/tilt/shake) — warm skin, never blue
  const head = new THREE.Group(); head.position.set(0, 3.28, 0.08); g.add(head);
  const HB = new Builder();
  HB.ball(0.92, M(SKIN, 0.68), 0, 0, 0, [0.98, 1.04, 0.92]);
  HB.ball(0.94, M("#292524", 0.95), 0, 0.34, -0.2, [1.0, 0.82, 0.94]);       // hair cap
  HB.ball(0.34, M("#292524", 0.95), -0.52, 0.72, 0.28, [1.25, 0.62, 0.9]);  // fringe swoop
  for (const s of [-1, 1]) HB.ball(0.2, M(SKIN_D, 0.7), s * 0.9, -0.08, 0, [0.45, 0.8, 0.7]); // ears
  head.add(HB.done());
  // cheeks (puff scale animated)
  const cheeks: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 14), M("#f6b57e", 0.7));
    c.position.set(s * 0.52, -0.42, 0.66); c.scale.set(1, 0.82, 0.62); head.add(c); cheeks.push(c);
    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10), MB("#f472b6", 0.55));
    blush.position.set(s * 0.58, -0.34, 0.86); blush.scale.set(1.2, 0.7, 0.35); blush.userData.noInk = true; head.add(blush);
  }
  // nose (the star): bridge + tip + nostrils
  const NB = new Builder();
  NB.ball(0.2, M(SKIN_D, 0.65), 0, -0.12, 0.86, [0.78, 1.25, 0.95]);
  NB.ball(0.17, M(SKIN, 0.65), 0, -0.34, 0.94, [1.05, 0.8, 0.85]);
  head.add(NB.done());
  for (const s of [-1, 1]) {
    const n = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), MB("#7c2d12"));
    n.position.set(s * 0.09, -0.44, 1.04); n.userData.noInk = true; head.add(n);
  }
  // eyes + brows (blink = scale y)
  const eyes: THREE.Group[] = [], brows: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const eye = new THREE.Group(); eye.position.set(s * 0.36, 0.22, 0.8); head.add(eye);
    const EB = new Builder();
    EB.ball(0.17, MB("#ffffff"), 0, 0, 0, [0.9, 1.12, 0.55]);
    EB.ball(0.088, MB("#1c1917"), 0.02, -0.01, 0.085, [0.9, 1.05, 0.55]);
    EB.ball(0.032, MB("#ffffff"), 0.055, 0.05, 0.13);
    const em = EB.done(false); em.traverse((o) => { o.userData.noInk = true; }); eye.add(em);
    eyes.push(eye);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.075, 0.05), M("#292524", 0.9));
    brow.position.set(s * 0.37, 0.44, 0.88); brow.rotation.z = s * -0.12; head.add(brow); brows.push(brow);
  }
  // mouth: sealed line (hum) + open mouth (release), toggled
  const mouthLine = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 10, 24, Math.PI * 0.85), M("#9a3412", 0.6));
  mouthLine.position.set(0, -0.6, 0.86); mouthLine.rotation.z = Math.PI * 1.07; mouthLine.scale.set(1, 0.24, 1); head.add(mouthLine);
  const mouthOpen = new THREE.Group(); mouthOpen.position.set(0, -0.66, 0.82); head.add(mouthOpen);
  const OB = new Builder();
  OB.ball(0.21, M("#7f1d1d", 0.55), 0, 0, 0, [1.15, 0.85, 0.5]);
  OB.ball(0.13, M("#f472b6", 0.6), 0, -0.09, 0.07, [1.15, 0.55, 0.5]);
  OB.box(0.3, 0.09, 0.05, MB("#ffffff"), 0, 0.12, 0.08, 0.02);
  mouthOpen.add(OB.done(false)); mouthOpen.visible = false;
  g.userData.parts = { head, armL, armR, eyes, brows, cheeks, mouthLine, mouthOpen };
  return g;
}

/* ---------- props (right side, always inside frame) ---------- */
function buildLungs() {
  const g = new THREE.Group(); const B = new Builder();
  for (const s of [-1, 1]) {
    B.ball(0.52, M("#f472b6", 0.65), s * 0.46, -0.28, 0, [0.82, 1.25, 0.72]);
    B.ball(0.36, M("#f9a8d4", 0.65), s * 0.4, -0.05, 0.22, [0.8, 1.1, 0.6]);
  }
  B.cyl(0.13, 0.85, M("#fda4af", 0.6), 0, 0.62, 0, [0, 0, 0], 14);
  for (let i = 0; i < 4; i++) B.cyl(0.155, 0.07, M("#e11d48", 0.6), 0, 0.36 + i * 0.2, 0, [0, 0, 0], 14);
  g.add(B.done());
  return g;
}
function buildLips() {
  const g = new THREE.Group(); const B = new Builder();
  B.ball(0.62, M("#e11d48", 0.5), 0, 0.2, 0, [1.45, 0.52, 0.62]);
  B.ball(0.58, M("#f43f5e", 0.5), 0, -0.24, 0.04, [1.38, 0.55, 0.66]);
  B.box(1.5, 0.07, 0.1, M("#881337", 0.6), 0, -0.02, 0.34, 0.03);
  g.add(B.done());
  const bars: THREE.Mesh[] = [];
  for (const r of [0.62, -0.62]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.17, 0.06), EM("#dc2626", 0.85));
    bar.position.z = 0.5; bar.rotation.z = r; bar.userData.noInk = true; g.add(bar); bars.push(bar);
  }
  g.userData.bars = bars;
  return g;
}
function buildFolds() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.62, 1.7, M("#fda4af", 0.7), 0, 0, -0.18, [0, 0, 0], 22);       // throat tube
  B.cyl(0.5, 1.74, M("#881337", 0.8), 0, 0, -0.05, [0, 0, 0], 22);       // dark airway
  g.add(B.done());
  const folds: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 14), M("#fff7ed", 0.55));
    f.position.set(s * 0.3, 0.08, 0.34); f.scale.set(0.72, 1.5, 0.6); g.add(f); folds.push(f);
    const edge = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), EM("#f59e0b", 0.9));
    edge.position.set(s * 0.13, 0.08, 0.48); edge.scale.set(0.5, 2.1, 0.5); edge.userData.noInk = true; g.add(edge);
    folds.push(edge);
  }
  g.userData.folds = folds;
  return g;
}
function buildExitSign() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.07, 1.5, M("#57534e", 0.6), 0, -0.75, 0, [0, 0, 0], 10);
  B.box(1.25, 0.62, 0.1, M("#15803d", 0.55), 0, 0.32, 0, 0.06);
  g.add(B.done());
  const face = chip(["EXIT →"], 1.15, "#a3e635"); face.position.set(0, 0.32, 0.09); face.scale.setScalar(0.92); g.add(face);
  return g;
}
function buildPadlock() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(0.95, 0.85, 0.34, EM("#f59e0b", 0.55), 0, -0.3, 0, 0.1);
  B.cyl(0.16, 0.1, M("#451a03", 0.6), 0, -0.18, 0.19, [Math.PI / 2, 0, 0], 16);
  B.box(0.11, 0.3, 0.08, M("#451a03", 0.6), 0, -0.42, 0.19, 0.03);
  g.add(B.done());
  const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.085, 12, 28, Math.PI), M("#a8a29e", 0.4));
  shackle.position.y = 0.14; g.add(shackle);
  g.userData.shackle = shackle;
  return g;
}
function buildGauge() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.78, 0.16, M("#7c3aed", 0.55), 0, 0, 0, [Math.PI / 2, 0, 0], 36);
  B.cyl(0.66, 0.18, M("#fff7ed", 0.5), 0, 0, 0.01, [Math.PI / 2, 0, 0], 36);
  g.add(B.done());
  const arc = (a0: number, col: string) => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(0.6, 24, a0, Math.PI / 3),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.8, depthWrite: false }));
    m.position.z = 0.105; m.userData.noInk = true; g.add(m);
  };
  arc(Math.PI * 0.66, "#22c55e"); arc(Math.PI * 0.33, "#f59e0b"); arc(0, "#ef4444");
  const needle = new THREE.Group(); needle.position.z = 0.15; g.add(needle);
  const hand = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.56, 0.03), MB("#1c1917"));
  hand.position.y = 0.22; hand.userData.noInk = true; needle.add(hand);
  const pin = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 10), EM("#dc2626", 0.9));
  pin.position.z = 0.17; pin.userData.noInk = true; g.add(pin);
  g.userData.needle = needle;
  return g;
}
function buildBubble() {
  const g = new THREE.Group(); const B = new Builder();
  B.ball(0.72, M("#ffffff", 0.55), 0, 0.12, 0, [1.3, 0.92, 0.42]);
  B.cyl(0.2, 0.5, M("#ffffff", 0.55), -0.55, -0.62, 0, [0, 0, 0.7], 10, 0.02);
  g.add(B.done());
  const dots: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), EM("#7c3aed", 1.0));
    d.position.set(-0.38 + i * 0.38, 0.12, 0.32); d.userData.noInk = true; g.add(d); dots.push(d);
  }
  g.userData.dots = dots;
  return g;
}
function buildPlant(h: number, col: string) {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.34, 0.5, M("#c2410c", 0.8), 0, 0.25, 0, [0, 0, 0], 16, 0.26);
  for (let i = 0; i < 6; i++) {
    const lean = (i - 2.5) * 0.22;
    const hh = h * (0.72 + (i % 3) * 0.24);
    B.cyl(0.05, hh, M(col, 0.9), (i - 2.5) * 0.09, 0.45 + hh / 2, 0, [0, 0, lean], 8, 0.012);
    B.ball(0.17, M(col, 0.9), (i - 2.5) * 0.09 - Math.sin(lean) * hh, 0.5 + hh, 0, [0.8, 1.5, 0.55]);
  }
  g.add(B.done());
  return g;
}

/* ---------- world ---------- */
function mountWorld(scene: THREE.Scene, gl: THREE.WebGLRenderer) {
  gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.18;
  const L = mountLights(scene, gl);
  const root = new THREE.Group(); scene.add(root);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(30, 18), new THREE.MeshBasicMaterial({ map: wallTex }));
  back.position.set(0, 4.6, -3.4); back.userData.noInk = true; root.add(back);
  const warmKey = new THREE.PointLight("#ffd9a0", 16, 18, 1.7); warmKey.position.set(-1.8, 4.8, 3.4); root.add(warmKey);
  const fill = new THREE.PointLight("#fff1d6", 8, 13, 1.8); fill.position.set(1.4, 3.6, 2.6); root.add(fill);
  // wooden floor + rug fill the whole bottom (no empty strip)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 14),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 2.2); floor.receiveShadow = true; floor.userData.noInk = true; root.add(floor);
  const rug = new THREE.Mesh(new THREE.CircleGeometry(2.5, 40), M("#7c3aed", 0.95));
  rug.rotation.x = -Math.PI / 2; rug.position.set(-0.2, 0.02, 0.7); rug.scale.set(1.25, 0.72, 1); rug.userData.noInk = true; root.add(rug);
  const rugIn = new THREE.Mesh(new THREE.CircleGeometry(1.95, 40), M("#a855f7", 0.95));
  rugIn.rotation.x = -Math.PI / 2; rugIn.position.set(-0.2, 0.035, 0.7); rugIn.scale.set(1.25, 0.72, 1); rugIn.userData.noInk = true; root.add(rugIn);
  // window + plant + lamp dress the room edges
  const winB = new Builder();
  winB.box(1.5, 1.9, 0.1, M("#fff7ed", 0.7), 0, 0, 0, 0.04);
  winB.box(1.28, 1.68, 0.12, EM("#fde68a", 0.55), 0, 0, 0.01, 0.03);
  winB.box(0.09, 1.68, 0.14, M("#fff7ed", 0.7), 0, 0, 0.02, 0.02);
  winB.box(1.28, 0.09, 0.14, M("#fff7ed", 0.7), 0, 0, 0.02, 0.02);
  winB.ball(0.26, EM("#fbbf24", 1.2), -0.32, 0.42, 0.1);
  const win = winB.done(false); win.position.set(-1.62, 4.6, -3.2); win.traverse((o) => { o.userData.noInk = true; }); root.add(win);
  const plant = buildPlant(1.25, "#15803d"); plant.position.set(1.92, 0, -1.5); root.add(plant);
  const plant2 = buildPlant(0.85, "#16a34a"); plant2.position.set(-1.98, 0, -0.9); root.add(plant2);

  const hero = buildHero(); hero.visible = false; root.add(hero); // purana alag character band: ek hi base character chalega
  const chars = new THREE.Group(); chars.scale.setScalar(0.5); root.add(chars);
  const lungs = buildLungs(); lungs.position.set(1.32, 3.35, -0.75); root.add(lungs);
  const lips = buildLips(); lips.position.set(1.28, 3.5, -0.7); root.add(lips);
  const folds = buildFolds(); folds.position.set(1.3, 3.45, -0.8); root.add(folds);
  const exitSign = buildExitSign(); exitSign.position.set(1.45, 3.15, -0.85); root.add(exitSign);
  const padlock = buildPadlock(); padlock.position.set(1.32, 3.5, -0.7); root.add(padlock);
  const gauge = buildGauge(); gauge.position.set(1.35, 3.95, -0.85); root.add(gauge);
  const bubble = buildBubble(); bubble.position.set(1.25, 3.9, -0.7); root.add(bubble);
  // music notes streaming from the nose (die when pinched)
  const notes: THREE.Sprite[] = [];
  for (let i = 0; i < 7; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: noteTex, transparent: true, depthWrite: false }));
    sp.userData.seed = i / 7; root.add(sp); notes.push(sp);
  }
  // air dots (mouth bounce / nose road / throat rise)
  const dots: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), EM("#38bdf8", 1.15));
    d.userData.seed = i / 12; d.userData.noInk = true; root.add(d); dots.push(d);
  }
  const chips: Record<string, THREE.Mesh> = {};
  const mkChip = (key: string, lines: string[], w = 2.55, accent?: string) => {
    const c = chip(lines, w, accent); c.position.set(0.18, 5.12, 0.9); root.add(c); chips[key] = c;
  };
  mkChip("hook", ["PINCH YOUR", "NOSE SHUT"], 2.6, "#fca5a5");
  mkChip("stops", ["SOUND STOPS", "INSTANTLY"], 2.65, "#fca5a5");
  mkChip("notlips", ["NOT MADE", "BY YOUR LIPS"], 2.7);
  mkChip("folds", ["VOCAL FOLDS", "VIBRATE"], 2.6, "#a3e635");
  mkChip("sealed", ["MOUTH", "SEALED SHUT"], 2.6, "#fca5a5");
  mkChip("road", ["ONLY EXIT:", "YOUR NOSE"], 2.6, "#a3e635");
  mkChip("closed", ["LAST EXIT", "CLOSED"], 2.5, "#fca5a5");
  mkChip("pressure", ["PRESSURE", "BUILDS UP"], 2.6, "#fbbf24");
  mkChip("buzz", ["SPLIT SECOND", "ONLY"], 2.65, "#fbbf24");
  mkChip("loop", ["ONLY EXIT", "WAS CLOSED"], 2.65, "#fde047");
  mkChip("comment", ["DID YOURS", "STOP TOO?"], 2.55, "#fde047");
  inkOutline(root, { width: 0.015, min: 1.4, max: 3.6, filter: (m) => !m.userData.noInk });

  const P = hero.userData.parts as {
    head: THREE.Group; armL: THREE.Group; armR: THREE.Group; eyes: THREE.Group[];
    brows: THREE.Mesh[]; cheeks: THREE.Mesh[]; mouthLine: THREE.Mesh; mouthOpen: THREE.Group;
  };
  const apply = (sc: number, F: number) => {
    const t = F / FPS, q = sceneQ(F);
    // pinch amount 0..1 (word-anchored): up at "pinch", held, released for the comment
    let pinch = 0;
    if (sc === 0) pinch = ramp(F, wf("pinch", 0) - 4, wf("pinch", 0) + 14);
    else if (sc === 1) pinch = 1;
    else if (sc === 2 || sc === 3 || sc === 4 || sc === 5) pinch = sc === 2 ? 1 - ramp(F, BOUNDS[2], BOUNDS[2] + 16) : 0;
    else if (sc === 6) pinch = ramp(F, wf("pinch", 1) - 4, wf("pinch", 1) + 14);
    else if (sc === 10) pinch = 1 - ramp(F, BOUNDS[10] + 6, BOUNDS[10] + 26);
    else pinch = 1;
    // humming strength: notes flow only while the nose exit is open
    let hum = 0;
    if (sc === 0) hum = (1 - pinch) * ramp(F, wf("hum", 1), wf("hum", 1) + 10);
    else if (sc === 2 || sc === 3 || sc === 5) hum = 1 - pinch;
    else if (sc === 4) hum = 0.85;
    else if (sc === 8) hum = Math.max(0, 1 - ramp(F, wf("buzz"), wf("second"))) * 0.9;
    else if (sc === 10) hum = 1 - pinch;
    // hero body language
    const shake = (sc === 7 || sc === 9) ? Math.sin(t * 22) * 0.012 * pinch : 0;
    hero.position.x = -0.62 + (sc === 3 || sc === 7 ? 0.14 : 0) + shake;
    hero.position.y = 0.32 + Math.abs(Math.sin(t * 2.1)) * 0.035;
    hero.rotation.y = 0.14 + Math.sin(t * 0.85) * 0.07;
    P.head.rotation.z = Math.sin(t * 1.6) * 0.045 + pinch * 0.06;
    P.head.rotation.x = Math.sin(t * 2.3) * 0.03 - pinch * 0.05;
    P.head.position.y = 3.28 + Math.sin(t * 3.1) * 0.025 * (0.4 + hum);
    // pinching arm swings up over to the nose; other arm gestures/waves
    P.armR.rotation.z = mix(-0.32 + Math.sin(t * 2.0) * 0.1, 3.87, pinch);
    P.armR.rotation.x = 0;
    P.armL.rotation.z = sc === 10 ? -2.55 + Math.sin(t * 7) * 0.4
      : sc === 2 ? 1.15 + Math.sin(t * 3.4) * 0.16 : 0.32 + Math.sin(t * 2.0 + 1) * 0.12;
    // face: blink, brows up when pinched, cheeks puff under pressure
    const blink = (F % 97) < 4 ? 0.12 : 1;
    const wide = 1 + pinch * 0.22;
    P.eyes.forEach((e) => e.scale.set(wide, blink * wide, 1));
    P.brows.forEach((b, i) => { b.position.y = 0.44 + pinch * 0.1; b.rotation.z = (i === 0 ? 1 : -1) * (-0.12 - pinch * 0.3); });
    const puff = 1 + pinch * (sc === 7 ? 0.55 + q * 0.3 : sc === 8 ? 0.5 : 0.34) + Math.sin(t * 5) * 0.03 * hum;
    P.cheeks.forEach((c) => c.scale.set(puff, 0.82 * puff, 0.62 * puff));
    const open = sc === 10 && pinch < 0.4;
    P.mouthOpen.visible = open; P.mouthLine.visible = !open;
    // props per scene (VO subject on the right)
    lungs.visible = sc === 1;
    if (lungs.visible) { const s = 1 + Math.sin(t * 4.4) * 0.07; lungs.scale.set(s, 1 + Math.sin(t * 4.4) * 0.1, 1); }
    lips.visible = sc === 2 || sc === 4;
    if (lips.visible) {
      (lips.userData.bars as THREE.Mesh[]).forEach((b) => { b.visible = sc === 2; });
      lips.scale.setScalar(1 + Math.sin(t * 3.2) * 0.04);
      lips.rotation.z = Math.sin(t * 1.8) * 0.04;
    }
    folds.visible = sc === 3 || sc === 7;
    if (folds.visible) {
      const vib = sc === 3 ? Math.sin(t * 34) * 0.055 : Math.sin(t * 34) * 0.055 * Math.max(0, 1 - q * 1.6);
      const baseX = [-0.3, -0.13, 0.3, 0.13];
      (folds.userData.folds as THREE.Mesh[]).forEach((f, i) => {
        f.position.x = baseX[i] + (baseX[i] < 0 ? Math.abs(vib) : -Math.abs(vib)) * (i % 2 === 0 ? 1 : 1.5);
      });
    }
    exitSign.visible = sc === 5;
    if (exitSign.visible) { exitSign.rotation.y = Math.sin(t * 2.2) * 0.12; exitSign.scale.setScalar(1.28); }
    padlock.visible = sc === 6;
    if (padlock.visible) {
      padlock.rotation.z = Math.sin(t * 5.5) * 0.07 * pinch;
      (padlock.userData.shackle as THREE.Mesh).position.y = 0.14 - pinch * 0.1;
      padlock.scale.setScalar(0.9 + pinch * 0.18);
    }
    gauge.visible = sc === 7 || sc === 8;
    if (gauge.visible) {
      const needle = gauge.userData.needle as THREE.Group;
      const k = sc === 7 ? ramp(F, wf("pressure"), wf("dies")) : 1 - ramp(F, BOUNDS[8] + 30, BOUNDS[8] + 90) * 0.25;
      needle.rotation.z = mix(2.25, -2.25, k) + (k > 0.85 ? Math.sin(t * 26) * 0.05 : 0);
      gauge.scale.setScalar(sc === 8 ? 0.95 : 0.62);
      gauge.position.set(sc === 8 ? 1.35 : 1.78, sc === 8 ? 4.0 : 4.38, -0.85);
    }
    bubble.visible = sc === 10;
    if (bubble.visible) (bubble.userData.dots as THREE.Mesh[]).forEach((d, i) =>
      { d.position.y = 0.12 + Math.max(0, Math.sin(t * 6 - i * 0.9)) * 0.14; });
    // notes: stream up-right from the nose while humming, fall grey when dead
    notes.forEach((sp, i) => {
      const seed = sp.userData.seed as number;
      const u = (F * 0.012 + seed) % 1;
      sp.visible = hum > 0.04;
      if (!sp.visible) return;
      sp.position.set(-0.68 + u * 1.7 + Math.sin(u * 9 + i) * 0.16,
        3.62 + u * 1.35 + Math.sin(u * 12 + i * 2) * 0.1, 0.55);
      sp.scale.set(0.34 + u * 0.3, 0.43 + u * 0.38, 1);
      (sp.material as THREE.SpriteMaterial).opacity = hum * Math.sin(Math.min(1, u * 1.15) * Math.PI) * 0.95;
      (sp.material as THREE.SpriteMaterial).rotation = Math.sin(u * 7 + i) * 0.35;
    });
    // air dots tell the route story
    dots.forEach((d, i) => {
      const seed = d.userData.seed as number;
      const u = (F * 0.016 + seed) % 1;
      d.visible = sc === 3 || sc === 4 || sc === 5;
      if (!d.visible) return;
      if (sc === 5) { // nose road: hero nose -> EXIT sign
        d.position.set(mix(-0.45, 1.5, u), 3.55 + Math.sin(u * Math.PI) * 0.85 + Math.sin(i * 2.4) * 0.07, 0.35);
      } else if (sc === 4) { // trapped air bouncing behind sealed lips
        d.position.set(1.28 + Math.sin(u * Math.PI * 4 + i) * 0.42, 3.5 + Math.cos(u * Math.PI * 3 + i * 1.7) * 0.3, 0.15);
      } else { // rising through the throat past the folds
        d.position.set(1.3 + Math.sin(i * 2.1) * 0.16, mix(2.75, 4.35, u), 0.05);
      }
      d.scale.setScalar(0.75 + u * 0.7);
    });
    const show = (key: string, on: boolean, popFrom = BOUNDS[sc]) => {
      const c = chips[key]; c.visible = on;
      if (on) c.scale.setScalar(0.84 + ramp(F, popFrom, popFrom + 11) * 0.16 + Math.sin(t * 3) * 0.012);
    };
    show("hook", sc === 0 && F >= 150, 150); // pehle 5s sirf bara Hook overlay, chip overlap nahi
    show("stops", sc === 1, wf("stops"));
    show("notlips", sc === 2, wf("not"));
    show("folds", sc === 3, wf("vocal", 0));
    show("sealed", sc === 4, wf("sealed"));
    show("road", sc === 5, wf("only", 0));
    show("closed", sc === 6, wf("close"));
    show("pressure", sc === 7, wf("pressure"));
    show("buzz", sc === 8, wf("split"));
    show("loop", sc === 9, wf("only", 1));
    show("comment", sc === 10, wf("stop"));
  };
  return {
    root, chars, apply,
    siteLight: (group: THREE.Object3D, e: { character: { color: string; ambient: string } }) =>
      applySiteLight(group, { color: e.character.color, ambient: e.character.ambient, lamps: [] }),
    load: async () => { await L.load(skyUrls(staticFile)); },
    update: (cam: THREE.PerspectiveCamera) => {
      const e = L.blend("afternoon", "afternoon", 0);
      e.character.color = "#fff6e8"; e.character.ambient = "#f7e3c8";
      L.light.fit(cam, 40, 26); scene.userData.camera = cam;
      INK.color.set("#431407");
      return e;
    },
  };
}

type Cam = { pos: V3; target: V3; fov: number };
type V3 = [number, number, number];
const CAMS: Cam[] = Array.from({ length: 11 }, (_, i) => ({
  pos: [0.1 - (i % 3) * 0.05, 3.12, 7.1] as V3, target: [0, 2.52, -0.8] as V3, fov: 60,
}));
const PUNCH_WORDS = ["die", "stops", "lips", "vibrate", "sealed", "nose", "exit", "pressure", "buzz", "closed", "stop"];
const punchAt = (F: number) => { let v = 0; for (const w of PUNCH_WORDS) { const d = F - wf(w);
  if (d >= 0 && d < 26) v = Math.max(v, Math.sin(Math.min(1, d / 26) * Math.PI) * 3.0); } return v; };
const camAt = (F: number): Cam => {
  const sc = sceneOf(F), q = sceneQ(F), e = q * q * (3 - 2 * q), c = CAMS[sc];
  const dir = new THREE.Vector3(c.pos[0] - c.target[0], c.pos[1] - c.target[1], c.pos[2] - c.target[2]).normalize();
  const pan = (sc % 2 ? -1 : 1) * 0.15;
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

const Inner: React.FC = () => {
  const F = useCurrentFrame();
  const { camera, scene, gl, advance, invalidate } = useThree(), cam = camera as THREE.PerspectiveCamera;
  const W = useMemo(() => mountWorld(scene, gl), [scene, gl]);
  const [handle] = useState(() => delayRender("skies"));
  useEffect(() => { (async () => { try { await W.load(); } catch (e) { console.error(e); }
    advance(performance.now()); requestAnimationFrame(() => { advance(performance.now()); continueRender(handle); }); })(); }, [W, handle, advance]);
  const c = camAt(F);
  cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(new THREE.Vector3(...c.target));
  cam.fov = c.fov; cam.near = 0.05; cam.far = 400; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  W.root.updateMatrixWorld(true);
  const e = W.update(cam);
  W.apply(sceneOf(F), F);
  const camD = W.chars.worldToLocal(cam.position.clone());
  const keyD = new THREE.Vector3(...(e as any).character.key.dir);
  useLayoutEffect(() => {
    const wrap = new THREE.Group();
    const pos: PV3 = [-0.7, 1.72 + Math.abs(Math.sin(F / FPS * 2.1)) * 0.035, -0.1];
    const scale = 2.32;
    wrap.position.set(pos[0] / 0.5, pos[1] / 0.5, pos[2] / 0.5);
    wrap.scale.setScalar(scale);
    const localCam = camD.clone().sub(wrap.position).divideScalar(scale);
    const env: Env = { cam: [localCam.x, localCam.y, localCam.z], light: [keyD.x, keyD.y, keyD.z],
      shadow: (e as any).character.shadow, shadowStrength: (e as any).character.shadowStrength,
      shadowLength: (e as any).character.shadowLength };
    const g = buildCharacter(humPose(sceneOf(F), F), heroStyle, env);
    wrap.add(g); W.chars.add(wrap);
    W.siteLight(W.chars, e as any); invalidate();
    return () => { W.chars.remove(wrap); disposeCharacter(g); };
  });
  invalidate();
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
        <div style={{ fontSize: 92, whiteSpace: "nowrap" }}>PINCH YOUR NOSE</div>
        <div style={{ fontSize: 92, whiteSpace: "nowrap" }}>HUM <span style={{ color: "#fca5a5" }}>DIES?</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#f9cf9f" }}>
    <ThreeCanvas width={WIDTH} height={HEIGHT} gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 60, near: 0.05, far: 400 }}>
      <Inner />
    </ThreeCanvas>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 82% 72% at 50% 46%, rgba(0,0,0,0) 58%, rgba(67,20,7,0.38) 100%)", pointerEvents: "none" }} />
    <Hook />
    <Captions />
  </AbsoluteFill>
);

const Root: React.FC = () => (
  <Composition id="ChristmasFilm" component={Film} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);
registerRoot(Root);
