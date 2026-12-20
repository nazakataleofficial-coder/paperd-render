// PaperD Films A01 · "Goldfish Remember Way More Than 3 Seconds"
// Correction angle locked: the 3-second claim has no traced study; goldfish learn
// feeding time (Gee et al. 1994 lever, 4 weeks) and smells (3+ months).
// Caveat in script scene 9: NOT perfect/unlimited memory — task + training.
// Painted tank world, Style-8 captions, hook first 5s. No render yet.
import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, continueRender, delayRender, registerRoot, Composition, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { Builder } from "../../kit/builder";
import { inkOutline, INK } from "../../kit/ink";
import { mountLights, skyUrls } from "./lights";
import { mix, clamp, ramp } from "../../kit/character/motion";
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
const STARTS = ["Do goldfish", "That famous", "But when", "In one experiment", "Then the lever",
  "After four", "They were not", "Goldfish can also", "That does not", "So three", "Would your"].map(seqF);
export const BOUNDS = [0, ...STARTS.slice(1).map((f) => Math.max(1, f - 5)), FRAMES];
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < 11; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };

function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const waterTex = tex(1024, 1024, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 1024);
  gr.addColorStop(0, "#0e5a7a"); gr.addColorStop(0.55, "#0a3d63"); gr.addColorStop(1, "#062544");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  // god rays from the surface
  g.fillStyle = "rgba(186,230,253,0.13)";
  for (let i = 0; i < 5; i++) {
    const x = 90 + i * 205;
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 70, 0); g.lineTo(x + 230, 1024); g.lineTo(x + 60, 1024); g.closePath(); g.fill();
  }
  for (let i = 0; i < 170; i++) {
    g.fillStyle = `rgba(224,242,254,${0.14 + (i % 4) * 0.09})`;
    g.beginPath(); g.arc((i * 173) % 1024, (i * 271) % 1024, 1.6 + (i % 3) * 1.6, 0, 7); g.fill();
  }
  // distant plant silhouettes
  g.fillStyle = "rgba(6,60,52,0.55)";
  for (let i = 0; i < 9; i++) {
    const x = 40 + i * 118, h = 210 + (i % 4) * 70;
    g.beginPath(); g.ellipse(x, 1024 - h / 2, 26, h / 2, (i % 3 - 1) * 0.16, 0, 7); g.fill();
  }
});
const chipTex = (lines: string[], accent = "#7dd3fc") => tex(640, 320, (g) => {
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
const M = (color: string, rough = 0.85) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 });
const MB = (color: string, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
const EM = (color: string, i = 1.4) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: i, roughness: 0.45 });
function chip(lines: string[], w: number, accent?: string) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 2),
    new THREE.MeshBasicMaterial({ map: chipTex(lines, accent), transparent: true, depthWrite: false }));
  m.userData.noInk = true; m.renderOrder = 5;
  return m;
}

/* ---------- hero goldfish (faces +x, tail pivot wags, fins flap, mouth breathes) ---------- */
function buildFish() {
  const g = new THREE.Group();
  const orange = M("#f97316", 0.55), orangeD = M("#ea580c", 0.6), cream = M("#ffedd5", 0.7), finM = M("#fdba74", 0.65);
  const B = new Builder();
  B.ball(0.62, orange, 0, 0, 0, [1.45, 1.02, 0.78]);            // body
  B.ball(0.5, cream, 0.22, -0.3, 0, [1.25, 0.72, 0.66]);        // belly
  B.ball(0.34, orangeD, 0.62, 0.12, 0, [1.0, 0.92, 0.8]);       // head dome
  B.ball(0.3, finM, -0.08, 0.62, 0, [1.5, 0.55, 0.22]);         // dorsal fin
  for (const s of [-1, 1]) B.ball(0.13, M("#f9a8d4", 0.8), 0.66, -0.14, s * 0.34, [0.9, 0.7, 0.45]); // cheeks
  g.add(B.done());
  // tail: two-lobed flowing fin on a pivot
  const tail = new THREE.Group(); tail.position.set(-0.82, 0.02, 0); g.add(tail);
  const TB = new Builder();
  TB.ball(0.42, finM, -0.34, 0.3, 0, [1.25, 0.85, 0.2]);
  TB.ball(0.42, finM, -0.34, -0.3, 0, [1.25, 0.85, 0.2]);
  TB.ball(0.3, orangeD, -0.12, 0, 0, [1.1, 0.8, 0.3]);
  tail.add(TB.done());
  // pectoral fins on pivots
  const fins: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const fin = new THREE.Group(); fin.position.set(0.28, -0.28, s * 0.42); g.add(fin);
    const FB = new Builder(); FB.ball(0.17, finM, -0.06, -0.08, s * 0.16, [1.15, 0.6, 0.18]); fin.add(FB.done());
    fins.push(fin);
  }
  // eyes (big, both sides of head) + mouth
  const EB = new Builder();
  for (const s of [-1, 1]) {
    EB.ball(0.145, MB("#ffffff"), 0.72, 0.24, s * 0.3, [0.85, 1, 0.7]);
    EB.ball(0.082, MB("#1e1b4b"), 0.8, 0.24, s * 0.36, [0.7, 1, 0.6]);
    EB.ball(0.03, MB("#ffffff"), 0.84, 0.31, s * 0.4);
  }
  const eyes = EB.done(false); eyes.traverse((o) => { o.userData.noInk = true; }); g.add(eyes);
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.042, 10, 22), M("#c2410c", 0.6));
  mouth.position.set(0.88, -0.15, 0); mouth.rotation.y = Math.PI / 2; g.add(mouth);
  const gill = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.028, 8, 26, Math.PI * 1.15), orangeD);
  gill.position.set(0.38, 0.02, 0.44); gill.rotation.z = Math.PI * 0.92; g.add(gill);
  g.userData.parts = { tail, fins, mouth, eyes };
  return g;
}

/* ---------- props ---------- */
function buildClock() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.78, 0.16, M("#7c3aed", 0.55), 0, 0, 0, [Math.PI / 2, 0, 0], 36);
  B.cyl(0.66, 0.18, M("#fff7ed", 0.5), 0, 0, 0.01, [Math.PI / 2, 0, 0], 36);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    B.ball(i % 3 === 0 ? 0.055 : 0.032, M("#334155", 0.5), Math.sin(a) * 0.53, Math.cos(a) * 0.53, 0.11);
  }
  g.add(B.done());
  // highlighted one-hour wedge (12 to 1)
  const wedge = new THREE.Mesh(new THREE.CircleGeometry(0.62, 24, Math.PI / 2 - Math.PI / 6, Math.PI / 6),
    new THREE.MeshBasicMaterial({ color: "#fbbf24", transparent: true, opacity: 0.75, depthWrite: false }));
  wedge.position.z = 0.105; wedge.userData.noInk = true; g.add(wedge);
  const mkHand = (len: number, w: number, col: string) => {
    const pivot = new THREE.Group(); pivot.position.z = 0.14;
    const hand = new THREE.Mesh(new THREE.BoxGeometry(w, len, 0.03), MB(col));
    hand.position.y = len / 2 - 0.06; hand.userData.noInk = true; pivot.add(hand); g.add(pivot);
    return pivot;
  };
  const hour = mkHand(0.4, 0.075, "#1e1b4b"), minute = mkHand(0.58, 0.05, "#dc2626");
  const pin = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), EM("#f59e0b", 0.9));
  pin.position.z = 0.16; pin.userData.noInk = true; g.add(pin);
  g.userData.hands = { hour, minute, wedge };
  return g;
}
function buildLever() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(0.95, 0.22, 0.7, M("#475569", 0.5), 0, -0.55, 0, 0.05);
  B.box(0.7, 0.5, 0.55, M("#64748b", 0.5), 0, -0.22, 0, 0.05);
  B.cyl(0.16, 0.34, M("#f59e0b", 0.45), 0.52, -0.34, 0, [0, 0, 0], 18); // food hopper
  g.add(B.done());
  const stick = new THREE.Group(); stick.position.set(-0.08, 0.02, 0); g.add(stick);
  const SB = new Builder();
  SB.cyl(0.045, 0.95, M("#e2e8f0", 0.35), 0, 0.45, 0, [0, 0, 0], 12);
  SB.ball(0.15, EM("#ef4444", 0.85), 0, 0.98, 0);
  stick.add(SB.done());
  g.userData.stick = stick;
  return g;
}
function buildMagnifierPaper() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.15, 1.45, 0.05, M("#fff7ed", 0.65), 0, 0, 0, 0.03);
  for (let i = 0; i < 5; i++) B.box(0.82 - (i % 2) * 0.22, 0.07, 0.03, M("#cbd5e1", 0.6), -0.05, 0.48 - i * 0.22, 0.045, 0.02);
  B.ball(0.17, EM("#fbbf24", 0.9), 0.34, 0.52, 0.06); // question seal
  g.add(B.done());
  const mag = new THREE.Group(); mag.position.set(0.42, -0.28, 0.3); mag.rotation.z = -0.5; g.add(mag);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.06, 12, 36), M("#7c3aed", 0.45)); mag.add(ring);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.38, 32),
    new THREE.MeshBasicMaterial({ color: "#bae6fd", transparent: true, opacity: 0.35, depthWrite: false }));
  glass.userData.noInk = true; mag.add(glass);
  const MB2 = new Builder(); MB2.cyl(0.055, 0.62, M("#92400e", 0.6), 0, -0.68, 0, [0, 0, 0], 12); mag.add(MB2.done());
  // red X over the myth paper
  for (const r of [0.7, -0.7]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.13, 0.04), EM("#dc2626", 0.8));
    bar.position.z = 0.12; bar.rotation.z = r; bar.userData.noInk = true; g.add(bar);
  }
  g.userData.mag = mag;
  return g;
}
function buildCalendar() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.25, 1.35, 0.09, M("#fff7ed", 0.6), 0, 0, 0, 0.04);
  B.box(1.25, 0.34, 0.1, M("#dc2626", 0.55), 0, 0.52, 0.01, 0.04);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++)
    B.box(0.11, 0.11, 0.03, M(r * 7 + c < 26 ? "#fbbf24" : "#e2e8f0", 0.55), -0.45 + c * 0.15, 0.22 - r * 0.2, 0.06, 0.02);
  for (const s of [-1, 1]) B.cyl(0.045, 0.22, M("#475569", 0.4), s * 0.38, 0.76, 0, [0, 0, 0], 10);
  g.add(B.done());
  return g;
}
function buildBell() {
  const g = new THREE.Group(); const B = new Builder();
  B.ball(0.42, EM("#f59e0b", 0.75), 0, 0, 0, [1.15, 0.78, 1.15]);
  B.cyl(0.5, 0.1, M("#b45309", 0.45), 0, -0.3, 0, [0, 0, 0], 26);
  B.ball(0.09, M("#92400e", 0.5), 0, 0.38, 0);
  g.add(B.done());
  return g;
}
function buildPlant(h: number, col: string) {
  const g = new THREE.Group(); const B = new Builder();
  for (let i = 0; i < 5; i++) {
    const lean = (i - 2) * 0.16;
    B.cyl(0.13, h * (0.75 + (i % 3) * 0.18), M(col, 0.9), (i - 2) * 0.17, h * 0.42, (i % 2) * 0.12 - 0.06, [0, 0, lean], 8, 0.015);
    B.ball(0.19, M(col, 0.9), (i - 2) * 0.17 - Math.sin(lean) * h * 0.8, h * (0.82 + (i % 3) * 0.16), (i % 2) * 0.12 - 0.06, [0.75, 1.6, 0.75]);
  }
  g.add(B.done());
  return g;
}
function buildCastle() {
  const g = new THREE.Group(); const B = new Builder(); const stone = M("#a8a29e", 0.9), roof = M("#7c3aed", 0.7);
  B.box(1.1, 0.85, 0.7, stone, 0, 0.42, 0, 0.05);
  for (const s of [-1, 1]) {
    B.cyl(0.24, 1.25, stone, s * 0.62, 0.62, 0, [0, 0, 0], 14);
    B.cyl(0.34, 0.55, roof, s * 0.62, 1.5, 0, [0, 0, 0], 14, 0.02);
  }
  B.box(0.4, 0.6, 0.1, M("#44403c", 0.8), 0, 0.3, 0.36, 0.08);
  B.ball(0.11, EM("#fde047", 1.1), 0, 0.68, 0.37);
  g.add(B.done());
  return g;
}

/* ---------- world ---------- */
function mountWorld(scene: THREE.Scene, gl: THREE.WebGLRenderer) {
  gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.2;
  const L = mountLights(scene, gl);
  const root = new THREE.Group(); scene.add(root);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), new THREE.MeshBasicMaterial({ map: waterTex }));
  back.position.set(0, 5, -9); back.userData.noInk = true; root.add(back);
  const warmKey = new THREE.PointLight("#ffd9a0", 15, 18, 1.7); warmKey.position.set(-1.6, 4.4, 3.2); root.add(warmKey);
  const aquaGlow = new THREE.PointLight("#38bdf8", 11, 13, 1.8); aquaGlow.position.set(0.6, 3.8, 1.8); root.add(aquaGlow);
  // sandy floor + pebbles
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 16), M("#e7c98a", 0.96));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.02, 1.5); ground.receiveShadow = true; ground.userData.noInk = true; root.add(ground);
  const pebB = new Builder();
  const pebCols = ["#d97706", "#0369a1", "#be185d", "#4d7c0f", "#7e22ce", "#e2e8f0"];
  for (let i = 0; i < 46; i++)
    pebB.ball(0.055 + (i % 4) * 0.022, M(pebCols[i % 6], 0.7), -3.3 + ((i * 1.37) % 6.6), 0.05, -1.6 + ((i * 0.83) % 3.6), [1.25, 0.55, 1]);
  const pebbles = pebB.done(false); pebbles.traverse((o) => { o.userData.noInk = true; }); root.add(pebbles);
  const castle = buildCastle(); castle.position.set(-1.95, 0, -2.2); castle.scale.setScalar(0.95); root.add(castle);
  const plantCols = ["#15803d", "#16a34a", "#0d9488"];
  [[-3.0, -1.7, 2.3], [3.05, -1.8, 2.6], [-1.5, -2.6, 1.7], [1.7, -2.7, 1.9]].forEach(([x, z, h], i) => {
    const p = buildPlant(h, plantCols[i % 3]); p.position.set(x, 0, z); root.add(p);
  });
  const fg = new THREE.Group();
  for (const s of [-1, 1]) {
    const p = buildPlant(1.9, s < 0 ? "#166534" : "#0f766e"); p.position.set(s * 2.25, -0.25, 2.7); fg.add(p);
    const rockB = new Builder();
    rockB.ball(0.55, M("#78716c", 0.95), s * 1.75, 0.02, 2.45, [1.3, 0.6, 0.9]);
    rockB.ball(0.36, M("#a8a29e", 0.95), s * 1.25, 0.0, 2.75, [1.2, 0.55, 0.9]);
    fg.add(rockB.done());
  }
  root.add(fg);
  // rising bubbles
  const dotTex = tex(128, 128, (g) => {
    g.strokeStyle = "rgba(224,242,254,0.95)"; g.lineWidth = 7;
    g.beginPath(); g.arc(64, 64, 48, 0, 7); g.stroke();
    g.fillStyle = "rgba(255,255,255,0.85)";
    g.beginPath(); g.arc(44, 42, 11, 0, 7); g.fill();
  });
  const bubbles: THREE.Sprite[] = [];
  for (let i = 0; i < 42; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, transparent: true, opacity: 0.75, depthWrite: false }));
    sp.scale.setScalar(0.09 + (i % 4) * 0.05); sp.userData.seed = i * 37.7; root.add(sp); bubbles.push(sp);
  }
  /* actors */
  const hero = buildFish(); root.add(hero);
  const clock = buildClock(); clock.position.set(1.35, 3.35, -0.85); clock.scale.setScalar(1.15); root.add(clock);
  const lever = buildLever(); lever.position.set(1.45, 2.15, -0.55); lever.scale.setScalar(1.25); root.add(lever);
  const paper = buildMagnifierPaper(); paper.position.set(1.3, 3.2, -0.8); paper.rotation.z = -0.06; root.add(paper);
  const calendar = buildCalendar(); calendar.position.set(1.15, 4.0, -0.95); calendar.scale.setScalar(0.92); root.add(calendar);
  const bell = buildBell(); bell.position.set(1.72, 4.35, -0.8); bell.scale.setScalar(0.92); root.add(bell);
  // food pellets (lever scenes) + smell dots (scene 8) + flakes from top (scene 11)
  const pellets: THREE.Mesh[] = [];
  for (let i = 0; i < 9; i++) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), EM("#b45309", 0.55));
    p.userData.seed = i; p.userData.noInk = true; root.add(p); pellets.push(p);
  }
  const smellCols = ["#f472b6", "#a3e635", "#fbbf24", "#38bdf8", "#c084fc"];
  const smells: THREE.Mesh[] = [];
  for (let i = 0; i < 15; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), EM(smellCols[i % 5], 1.15));
    s.userData.seed = i * 2.399; s.userData.noInk = true; root.add(s); smells.push(s);
  }
  const flakes: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.025, 10), EM("#d97706", 0.6));
    f.userData.seed = i; f.userData.noInk = true; root.add(f); flakes.push(f);
  }
  const chips: Record<string, THREE.Mesh> = {};
  const mkChip = (key: string, lines: string[], x: number, y: number, w = 2.4, accent?: string) => {
    const c = chip(lines, w, accent); c.position.set(x, y, 0.9); root.add(c); chips[key] = c;
  };
  mkChip("myth", ["3 SECONDS?", "REALLY?"], 0.25, 5.5, 2.45, "#fca5a5");
  mkChip("nostudy", ["NO STUDY", "BEHIND IT"], 0.25, 5.5, 2.5, "#fca5a5");
  mkChip("longer", ["REMEMBER", "FAR LONGER"], 0.25, 5.5, 2.6, "#a3e635");
  mkChip("lever", ["LEVER = FOOD", "8 GOLDFISH"], 0.1, 5.5, 2.75);
  mkChip("onehour", ["ONE HOUR", "SAME TIME"], 0.1, 5.5, 2.55, "#fbbf24");
  mkChip("weeks", ["4 WEEKS", "PRESSING EARLY"], 0.1, 5.5, 2.9, "#fbbf24");
  mkChip("dinner", ["DINNER", "IS COMING"], 0.25, 5.5, 2.4, "#a3e635");
  mkChip("smells", ["SMELLS KEPT", "3+ MONTHS"], 0.25, 5.5, 2.7, "#f472b6");
  mkChip("caveat", ["NOT PERFECT", "FOREVER"], 0.25, 5.5, 2.65, "#fca5a5");
  mkChip("wayoff", ["3 SECONDS?", "WAY OFF"], 0.25, 5.5, 2.45, "#fde047");
  mkChip("wait", ["WAIT FOR YOU?", "TELL ME BELOW"], 0.25, 5.5, 2.85, "#fde047");
  inkOutline(root, { width: 0.015, min: 1.4, max: 3.6, filter: (m) => !m.userData.noInk });

  const apply = (sc: number, F: number) => {
    const t = F / FPS, q = sceneQ(F);
    // hero placement per scene (VO subject, large, never cropped); scene 10 = scene 0 pose (loop)
    const heroPose: Record<number, [number, number, number]> = {
      0: [-0.32, 3.0, 1.15], 1: [-0.85, 3.05, 1.02], 2: [-0.3, 3.05, 1.28],
      3: [-0.8, 2.95, 1.05], 4: [-0.68, 3.0, 1.0], 5: [-0.8, 2.95, 1.05],
      6: [-0.4, 3.05, 1.24], 7: [-0.5, 3.0, 1.15], 8: [-0.4, 3.05, 1.18],
      9: [-0.32, 3.0, 1.15], 10: [-0.25, 2.9, 1.18],
    };
    const [hx, hy, hs] = heroPose[sc];
    const swim = sc === 3 || sc === 5 ? Math.sin(q * Math.PI * 2) * 0.34 : Math.sin(t * 1.15) * 0.09;
    hero.position.set(hx + swim, hy + Math.sin(t * 1.9) * 0.09, -0.55);
    hero.scale.setScalar(hs);
    hero.rotation.y = -0.32 + Math.sin(t * 0.8) * 0.13 + (sc === 3 || sc === 5 ? Math.cos(q * Math.PI * 2) * 0.22 : 0);
    hero.rotation.z = Math.sin(t * 1.4) * 0.045;
    const parts = hero.userData.parts as { tail: THREE.Group; fins: THREE.Group[]; mouth: THREE.Mesh; eyes: THREE.Group };
    parts.tail.rotation.y = Math.sin(t * 6.2) * 0.42;
    parts.fins.forEach((fin, i) => { fin.rotation.x = (i === 0 ? -1 : 1) * (0.25 + Math.sin(t * 5.1) * 0.4); });
    const mouthOpen = 0.75 + Math.max(0, Math.sin(t * 2.6)) * 0.55;
    parts.mouth.scale.set(1, mouthOpen, 1);
    clock.visible = sc === 0 || sc === 4 || sc === 5;
    if (clock.visible) {
      const hands = clock.userData.hands as { hour: THREE.Group; minute: THREE.Group; wedge: THREE.Mesh };
      if (sc === 0) { // myth: hands spin fast, 3 seconds ticking away
        hands.minute.rotation.z = -t * 4.2; hands.hour.rotation.z = -t * 0.35;
        clock.position.set(1.45, 3.35 + Math.sin(t * 2.2) * 0.05, -0.85); clock.scale.setScalar(1.0);
      } else if (sc === 4) { // one hour only: minute sweeps to the wedge and stops
        const sweep = ramp(F, BOUNDS[4] + 8, wf("hour") + 26);
        hands.minute.rotation.z = -sweep * Math.PI * 2; hands.hour.rotation.z = -sweep * (Math.PI / 6);
        clock.position.set(1.35, 3.35, -0.85); clock.scale.setScalar(1.22);
      } else { // pressing early: minute approaching the hour
        hands.minute.rotation.z = -(0.72 + q * 0.24) * Math.PI * 2; hands.hour.rotation.z = -0.16 * Math.PI;
        clock.position.set(1.72, 3.15, -0.9); clock.scale.setScalar(0.66);
      }
      (hands.wedge.material as THREE.MeshBasicMaterial).opacity = sc === 0 ? 0.25 : 0.8;
    }
    lever.visible = sc === 3 || sc === 5 || sc === 6;
    if (lever.visible) {
      const stick = lever.userData.stick as THREE.Group;
      const press = sc === 6 ? Math.max(0, Math.sin(t * 3.4)) : Math.max(0, Math.sin(q * Math.PI * 4));
      stick.rotation.z = -0.12 - press * 0.5;
      lever.position.set(sc === 6 ? 1.55 : 1.45, sc === 6 ? 2.0 : 2.15, -0.55);
    }
    pellets.forEach((p, i) => {
      p.visible = sc === 3 || sc === 5 || sc === 6;
      if (!p.visible) return;
      const u = (F * 0.016 + i / 9) % 1;
      p.position.set(1.98 + Math.sin(i * 2.7) * 0.16, 2.05 - u * 1.5, -0.5 + Math.cos(i * 1.9) * 0.14);
      p.scale.setScalar(1 - u * 0.35);
    });
    paper.visible = sc === 1;
    if (paper.visible) {
      const mag = paper.userData.mag as THREE.Group;
      mag.position.x = 0.42 + Math.sin(t * 1.7) * 0.22; mag.position.y = -0.28 + Math.cos(t * 1.3) * 0.18;
      paper.rotation.z = -0.06 + Math.sin(t * 1.1) * 0.03;
    }
    calendar.visible = sc === 5;
    if (calendar.visible) calendar.rotation.y = Math.sin(t * 1.6) * 0.14;
    bell.visible = sc === 6;
    if (bell.visible) { bell.rotation.z = Math.sin(t * 7.5) * 0.22; bell.position.y = 4.35 + Math.abs(Math.sin(t * 7.5)) * 0.06; }
    smells.forEach((s, i) => {
      s.visible = sc === 2 || sc === 7 || sc === 8;
      if (!s.visible) return;
      const seed = s.userData.seed as number;
      const u = (F * 0.011 + i / 15) % 1;
      const ang = seed + u * 2.4, r = 2.05 - u * 1.15;
      s.position.set(hero.position.x + 0.55 + Math.cos(ang) * r, hero.position.y + 0.25 + Math.sin(ang) * r * 0.8, -0.3);
      s.scale.setScalar((sc === 7 ? 1.05 : 0.8) + u * 0.8);
    });
    flakes.forEach((f, i) => {
      f.visible = sc === 10;
      if (!f.visible) return;
      const u = (F * 0.009 + i / 12) % 1;
      f.position.set(-0.9 + ((i * 0.37) % 1.9) + Math.sin(F * 0.05 + i) * 0.12, 5.6 - u * 2.9, -0.35);
      f.rotation.set(F * 0.04 + i, i * 1.3, 0);
    });
    const show = (key: string, on: boolean, popFrom = BOUNDS[sc]) => {
      const c = chips[key]; c.visible = on;
      if (on) c.scale.setScalar(0.84 + ramp(F, popFrom, popFrom + 11) * 0.16 + Math.sin(t * 3) * 0.012);
    };
    show("myth", false); show("nostudy", sc === 1, wf("no"));
    show("longer", sc === 2, wf("remember")); show("lever", sc === 3, wf("lever"));
    show("onehour", sc === 4, wf("one", 1)); show("weeks", sc === 5, wf("weeks"));
    show("dinner", sc === 6, wf("dinner")); show("smells", sc === 7, wf("smells"));
    show("caveat", sc === 8, wf("perfect")); show("wayoff", sc === 9, wf("off"));
    show("wait", sc === 10, wf("wait"));
    bubbles.forEach((sp) => {
      const seed = sp.userData.seed as number;
      const y = 0.25 + ((seed + F * 0.017 * (1 + (seed % 3) * 0.35)) % 6.1);
      sp.position.set(-3.3 + ((seed * 3.1) % 6.6) + Math.sin(F * 0.035 + seed) * 0.14, y, -0.7 - (seed % 4) * 0.55);
    });
  };
  return {
    root, apply,
    load: async () => { await L.load(skyUrls(staticFile)); },
    update: (cam: THREE.PerspectiveCamera) => {
      const e = L.blend("afternoon", "afternoon", 0);
      e.character.color = "#ffe0bd"; e.character.ambient = "#bfe3f2";
      L.light.fit(cam, 40, 26); scene.userData.camera = cam;
      INK.color.set("#0b2a3d");
      return e;
    },
  };
}

type Cam = { pos: V3; target: V3; fov: number };
type V3 = [number, number, number];
const CAMS: Cam[] = Array.from({ length: 11 }, (_, i) => ({
  pos: [0.12 - (i % 3) * 0.05, 3.12, 7.1] as V3, target: [0, 2.52, -0.8] as V3, fov: 60,
}));
const PUNCH_WORDS = ["three", "study", "remember", "lever", "one", "weeks", "dinner", "months", "perfect", "off", "wait"];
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
  W.update(cam);
  W.apply(sceneOf(F), F);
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
        <div style={{ fontSize: 92, whiteSpace: "nowrap" }}>3-SECOND MEMORY?</div>
        <div style={{ fontSize: 92, whiteSpace: "nowrap" }}>TOTAL <span style={{ color: "#fca5a5" }}>MYTH</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#0a3d63" }}>
    <ThreeCanvas width={WIDTH} height={HEIGHT} gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 60, near: 0.05, far: 400 }}>
      <Inner />
    </ThreeCanvas>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 82% 72% at 50% 46%, rgba(0,0,0,0) 58%, rgba(3,20,40,0.4) 100%)", pointerEvents: "none" }} />
    <Hook />
    <Captions />
  </AbsoluteFill>
);

const Root: React.FC = () => (
  <Composition id="ChristmasFilm" component={Film} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);
registerRoot(Root);
