// PaperD Films Survival Week 18 · "Stuck on Train Tracks? Get Out Now."
// Operation Lifesaver: sab bahar, patri se door, train nazar na aye tab bhi;
// freight 55mph mile se zyada mein rukti; neela ENS sign call + crossing ID,
// na mile to 911; train aye to 45 degree patri se DOOR lekin train ki TARAF
// (malba aage udta hai). Naqsha scene mein direction saaf: train LEFT se
// RIGHT ja rahi, green escape teer neeche-left 45°, red malba raasta right.
// Character FINAL lock: gol face + wahi torso, patli kaali lakir tangen/baazu,
// chhote haath 0.48, chhote kaale baal, driver shirt (narangi). Hero LEFT,
// car/train/sign RIGHT — mixup bilkul nahi (Ali Bear reject sabak).
// Background din ki roshni, teal-neela aasmaan, peela crossing nishan
// (purple nahi), caption Style 8, hook 5s, camera continuously TEZ.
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
const STARTS = ["Your car stalls", "Those extra seconds", "Operation Lifesaver says",
  "Everyone out", "Do it even", "And a freight train", "The engineer cannot",
  "Once you are clear", "Call the number", "In Valhalla in",
  "Now the strange part", "Away from the tracks", "Because crash debris",
  "Run away from the train", "Run diagonally toward it", "Never climb back",
  "Get out", "Would you stay"].map(seqF);
export const BOUNDS = [0, ...STARTS.slice(1).map((f) => Math.max(1, f - 5)), FRAMES];
const NSC = 18;
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < NSC; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };
const ease = (q: number) => q * q * (3 - 2 * q);

const driverStyle: Style3 = {
  stripeA: "#9a3412", stripeB: "#c2410c", bandana: "#9a3412", dots: "#fef3c7",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  hat: null,
  hair: { color: "#171717", theta: 0.9, amp: 0.02, spikes: 2, tufts: 0, vol: 0.015 },
  clothes: [
    { t: "plain", color: "#ea580c" },
    { t: "band", s0: 0.5, s1: 0.58, color: "#fef3c7" },
    { t: "buttons", ang: 0.3, s0: 0.28, s1: 0.92, n: 3, r: 0.035, color: "#ffffff" },
  ],
};

function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// din: teal-neela aasmaan, suraj, door pahariyan, kinaron par darakht
const wallTex = tex(1024, 1024, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 1024);
  gr.addColorStop(0, "#0e7490"); gr.addColorStop(0.45, "#38bdf8");
  gr.addColorStop(0.78, "#bae6fd"); gr.addColorStop(1, "#fef3c7");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = "#fde047"; g.beginPath(); g.arc(150, 140, 62, 0, 7); g.fill();
  g.fillStyle = "rgba(255,255,255,0.9)";
  for (const [x, y, s] of [[330, 150, 1], [700, 110, 1.3], [880, 220, 0.8]] as const) {
    g.beginPath(); g.ellipse(x, y, 90 * s, 34 * s, 0, 0, 7); g.fill();
    g.beginPath(); g.ellipse(x + 55 * s, y + 12 * s, 70 * s, 28 * s, 0, 0, 7); g.fill();
  }
  g.fillStyle = "#2f7d5b";
  g.beginPath(); g.moveTo(0, 1024); g.lineTo(0, 820); g.quadraticCurveTo(260, 700, 520, 830);
  g.quadraticCurveTo(780, 730, 1024, 840); g.lineTo(1024, 1024); g.closePath(); g.fill();
  const pine = (x: number, h: number, col: string) => {
    g.fillStyle = "#5b3a1e"; g.fillRect(x - 9, 1024 - h * 0.2, 18, h * 0.2);
    g.fillStyle = col;
    for (let k = 0; k < 3; k++) {
      const w = h * (0.42 - k * 0.1), y = 1024 - h * 0.16 - k * h * 0.26;
      g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x + w / 2, y); g.lineTo(x, y - h * 0.34); g.closePath(); g.fill();
    }
  };
  pine(60, 520, "#14532d"); pine(965, 540, "#14532d"); pine(880, 400, "#166534");
  g.fillStyle = "#3f6212"; g.fillRect(0, 972, 1024, 52);
});
// zameen: bajri + patri ke sleeper (rails 3D mein alag chamkengi)
const floorTex = tex(1024, 512, (g) => {
  g.fillStyle = "#78716c"; g.fillRect(0, 0, 1024, 512);
  g.fillStyle = "rgba(255,255,255,0.14)";
  for (let i = 0; i < 420; i++) g.fillRect((i * 173) % 1024, (i * 97) % 512, 6, 6);
  g.fillStyle = "#44403c";
  for (let x = 10; x < 1024; x += 86) g.fillRect(x, 150, 52, 212);
  g.fillStyle = "#facc15"; g.fillRect(0, 486, 1024, 14);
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
// NEELA ENS sign — asal jaisa: neela board, safed harf, number + crossing ID
const ensTex = tex(640, 800, (g) => {
  g.fillStyle = "#1d4ed8"; g.fillRect(0, 0, 640, 800);
  g.lineWidth = 18; g.strokeStyle = "#ffffff"; g.strokeRect(18, 18, 604, 764);
  g.textAlign = "center"; g.fillStyle = "#ffffff";
  g.font = "900 64px Arial"; g.fillText("EMERGENCY", 320, 110);
  g.font = "900 52px Arial"; g.fillText("NOTIFICATION", 320, 180);
  g.font = "700 40px Arial"; g.fillText("CALL THIS NUMBER", 320, 268);
  g.font = "900 92px Arial"; g.fillStyle = "#fde047"; g.fillText("1-800-555", 320, 390);
  g.fillText("-RAIL", 320, 492);
  g.fillStyle = "#ffffff"; g.font = "700 42px Arial";
  g.fillText("CROSSING ID", 320, 606);
  g.font = "900 84px Arial"; g.fillStyle = "#fde047"; g.fillText("123 456 A", 320, 706);
});
// 45° NAQSHA (oopar se): train LEFT->RIGHT, car patri par, green escape
// neeche-left 45° (train ki taraf + patri se door), red malba raasta right.
const mapTex = tex(1024, 900, (g) => {
  g.fillStyle = "#fefce8"; g.fillRect(0, 0, 1024, 900);
  g.lineWidth = 16; g.strokeStyle = "#164e63"; g.strokeRect(14, 14, 996, 872);
  // patri band darmiyan
  g.fillStyle = "#a8a29e"; g.fillRect(30, 330, 964, 190);
  g.fillStyle = "#57534e";
  for (let x = 50; x < 980; x += 64) g.fillRect(x, 345, 34, 160);
  g.fillStyle = "#e7e5e4"; g.fillRect(30, 378, 964, 16); g.fillRect(30, 456, 964, 16);
  g.textAlign = "center"; g.fillStyle = "#44403c"; g.font = "900 40px Arial";
  g.fillText("T R A C K S", 250, 318);
  // train left, rukh right
  g.fillStyle = "#b91c1c"; g.beginPath(); g.roundRect(56, 356, 250, 138, 26); g.fill();
  g.fillStyle = "#7f1d1d"; g.fillRect(56, 356, 250, 34);
  g.fillStyle = "#ffffff"; g.font = "900 54px Arial"; g.fillText("TRAIN", 181, 448);
  // train ki direction teer (right)
  g.strokeStyle = "#b91c1c"; g.lineWidth = 22; g.lineCap = "round";
  g.beginPath(); g.moveTo(330, 425); g.lineTo(430, 425); g.stroke();
  g.fillStyle = "#b91c1c"; g.beginPath();
  g.moveTo(430, 388); g.lineTo(492, 425); g.lineTo(430, 462); g.closePath(); g.fill();
  // car patri par center-right
  g.fillStyle = "#2563eb"; g.beginPath(); g.roundRect(560, 368, 170, 114, 30); g.fill();
  g.fillStyle = "#bae6fd"; g.fillRect(600, 386, 90, 78);
  g.fillStyle = "#1e3a8a"; g.font = "900 40px Arial"; g.fillText("CAR", 645, 318);
  // malba raasta: car se right, laal shaded + teer
  g.fillStyle = "rgba(220,38,38,0.28)"; g.fillRect(730, 330, 250, 190);
  g.strokeStyle = "#dc2626"; g.lineWidth = 20;
  g.beginPath(); g.moveTo(752, 425); g.lineTo(900, 425); g.stroke();
  g.fillStyle = "#dc2626"; g.beginPath();
  g.moveTo(900, 390); g.lineTo(962, 425); g.lineTo(900, 460); g.closePath(); g.fill();
  g.font = "900 44px Arial"; g.fillText("DEBRIS", 855, 575);
  g.font = "900 36px Arial"; g.fillText("FLIES THIS WAY", 855, 622);
  // green escape: car se neeche-left bilkul 45°
  g.strokeStyle = "#16a34a"; g.lineWidth = 34;
  g.beginPath(); g.moveTo(600, 505); g.lineTo(360, 745); g.stroke();
  g.fillStyle = "#16a34a"; g.beginPath();
  g.moveTo(292, 812); g.lineTo(322, 706); g.lineTo(428, 736); g.closePath(); g.fill();
  // 45° arc + label
  g.strokeStyle = "#15803d"; g.lineWidth = 8;
  g.beginPath(); g.arc(600, 505, 150, Math.PI / 2, Math.PI * 0.75); g.stroke();
  g.fillStyle = "#15803d"; g.font = "900 72px Arial"; g.fillText("45°", 540, 712);
  g.font = "900 52px Arial"; g.textAlign = "left";
  g.fillText("YOU RUN", 96, 800);
  g.font = "900 40px Arial"; g.fillText("TOWARD TRAIN,", 96, 850);
  g.fillText("AWAY FROM TRACKS", 560, 850);
  // shakhs nishan escape ke aakhir par
  g.fillStyle = "#ea580c"; g.beginPath(); g.arc(300, 800, 30, 0, 7); g.fill();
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

/* ---------- props: car / train / crossing / sign / naqsha SAAF ALAG ---------- */
function buildWheel() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.5, 0.34, M("#111827", 0.95), 0, 0, 0, [Math.PI / 2, 0, 0], 28);
  B.cyl(0.27, 0.38, M("#cbd5e1", 0.45), 0, 0, 0.02, [Math.PI / 2, 0, 0], 24);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    B.box(0.11, 0.42, 0.06, M("#475569", 0.5), Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0.22, 0.02, [0, 0, a + Math.PI / 2]);
  }
  B.ball(0.1, M("#1f2937", 0.5), 0, 0, 0.24, [1, 1, 0.6]);
  g.add(B.done()); return g;
}
function buildCar() {
  const g = new THREE.Group(); const B = new Builder();
  const body = M("#dc2626", 0.42), dark = M("#991b1b", 0.5), glass = M("#bae6fd", 0.25);
  B.box(3.7, 0.82, 1.12, body, 0, 1.02, 0, 0.22);
  B.box(3.74, 0.2, 1.16, dark, 0, 0.68, 0, 0.08);
  B.box(1.72, 0.78, 1.04, body, -0.3, 1.78, 0, 0.2);
  B.box(1.82, 0.16, 1.1, dark, -0.3, 2.2, 0, 0.07);
  B.box(0.72, 0.54, 0.06, glass, 0.18, 1.82, 0.54, 0.08);
  B.box(0.72, 0.56, 0.06, glass, -0.68, 1.82, 0.54, 0.08);
  B.box(0.12, 0.62, 0.07, dark, -0.2, 1.82, 0.55, 0.03);
  B.box(1.5, 0.66, 0.05, M("#ef4444", 0.45), -0.2, 1.05, 0.58, 0.1);
  B.box(0.34, 0.08, 0.06, M("#111827", 0.5), 0.32, 1.28, 0.62, 0.03);
  B.box(3.5, 0.12, 0.05, M("#eff6ff", 0.5), 0, 0.92, 0.59, 0.04);
  B.ball(0.17, EM("#fde68a", 1.2), 1.82, 1.12, 0.34, [0.7, 1, 1.3]);
  B.ball(0.14, EM("#ef4444", 0.9), -1.84, 1.14, 0.34, [0.7, 1, 1.3]);
  B.box(0.52, 0.24, 0.05, M("#ffffff", 0.5), 1.35, 0.72, 0.6, 0.03);
  g.add(B.done());
  const wheels: THREE.Group[] = [];
  for (const x of [-1.28, 1.28]) {
    const w = buildWheel(); w.position.set(x, 0.5, 0.42); g.add(w); wheels.push(w);
  }
  // khula darwaza (scene 2/3): alag panel side par ghuma hua
  const door = new THREE.Group(); const DB = new Builder();
  DB.box(0.95, 1.25, 0.08, body, 0, 0, 0, 0.08);
  DB.box(0.7, 0.5, 0.05, glass, 0, 0.3, 0.05, 0.06);
  door.add(DB.done()); door.position.set(-1.15, 1.35, 0.75); door.rotation.y = -0.9;
  door.visible = false; g.add(door);
  // engine dhuwan: band gaari ka nishan
  const smoke: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.22 + i * 0.07, 14, 10),
      new THREE.MeshStandardMaterial({ color: "#e7e5e4", transparent: true, opacity: 0.75, roughness: 1 }));
    s.position.set(1.95 + i * 0.16, 1.75 + i * 0.34, 0.2); s.userData.noInk = true;
    g.add(s); smoke.push(s);
  }
  return { g, wheels, door, smoke };
}
// Freight train side profile, munh RIGHT (direction saaf). Bara, laal engine
// + do dabbe, pahiye patri par. Character/car se alag jagah par hi ayegi.
function buildTrain() {
  const g = new THREE.Group(); const B = new Builder();
  const red = M("#b91c1c", 0.45), dark = M("#450a0a", 0.6), grey = M("#374151", 0.55);
  // engine body (right wala hissa munh hai)
  B.box(3.4, 1.5, 1.15, red, 0.6, 1.85, 0, 0.12);
  B.box(3.5, 0.34, 1.2, dark, 0.6, 1.02, 0, 0.06);
  B.box(1.25, 1.05, 1.1, red, -0.55, 3.05, 0, 0.1);            // cab
  B.box(1.35, 0.16, 1.18, dark, -0.55, 3.62, 0, 0.05);
  B.box(0.95, 0.62, 0.06, M("#bae6fd", 0.25), -0.5, 3.18, 0.57, 0.06); // cab khirki
  B.box(1.9, 0.5, 1.0, M("#7f1d1d", 0.5), 1.35, 2.82, 0, 0.08);       // oopar hissa
  B.cyl(0.16, 0.55, dark, 2.0, 3.3, 0, [0, 0, 0], 14);               // exhaust
  B.ball(0.2, EM("#fef08a", 1.8), 2.32, 2.15, 0.3, [0.7, 1, 1]);      // headlight
  B.box(0.5, 0.75, 1.1, grey, 2.42, 0.78, 0, 0.06, [0, 0, -0.35]);    // cowcatcher
  B.box(3.2, 0.18, 0.06, M("#fde047", 0.5), 0.6, 1.55, 0.6, 0.03);    // peeli patti
  // dabbe peeche (left)
  const carCols = ["#1d4ed8", "#15803d"];
  carCols.forEach((col, i) => {
    const x = -2.75 - i * 2.55;
    B.box(2.35, 1.75, 1.12, M(col, 0.55), x, 2.0, 0, 0.08);
    B.box(2.45, 0.2, 1.18, dark, x, 2.96, 0, 0.05);
    B.box(2.45, 0.3, 1.18, dark, x, 1.05, 0, 0.05);
    for (let k = 0; k < 4; k++)
      B.box(0.12, 1.5, 0.05, M("#111827", 0.6), x - 0.85 + k * 0.57, 2.0, 0.58, 0.02);
  });
  g.add(B.done());
  // HEADLIGHT GLOW: halo gola + aage phailti roshni ki cone
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.46, 18, 14),
    new THREE.MeshBasicMaterial({ color: "#fef08a", transparent: true, opacity: 0.34, depthWrite: false }));
  glow.position.set(2.36, 2.15, 0.42); glow.userData.noInk = true; g.add(glow);
  const beam = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2.6, 20, 1, true),
    new THREE.MeshBasicMaterial({ color: "#fde68a", transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }));
  beam.rotation.z = Math.PI / 2; beam.position.set(3.65, 2.05, 0.42); beam.userData.noInk = true; g.add(beam);
  const wheels: THREE.Group[] = [];
  for (const x of [1.9, 0.9, -0.4, -1.3, -2.9, -3.9, -5.4, -6.4]) {
    const w = new THREE.Group(); const WB = new Builder();
    WB.cyl(0.42, 0.2, M("#111827", 0.7), 0, 0, 0, [Math.PI / 2, 0, 0], 24);
    WB.cyl(0.16, 0.24, M("#9ca3af", 0.45), 0, 0, 0.02, [Math.PI / 2, 0, 0], 16);
    w.add(WB.done()); w.position.set(x, 0.44, 0.45); g.add(w); wheels.push(w);
  }
  return { g, wheels, glow, beam };
}
// crossing nishan: khamba + safed X crossbuck + do laal battiyan
function buildCrossing() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.09, 3.4, M("#6b7280", 0.55), 0, 1.7, 0, [0, 0, 0], 12);
  B.box(1.7, 0.3, 0.07, M("#f8fafc", 0.5), 0, 3.25, 0.06, 0.05, [0, 0, 0.62]);
  B.box(1.7, 0.3, 0.07, M("#f8fafc", 0.5), 0, 3.25, 0.06, 0.05, [0, 0, -0.62]);
  B.box(0.95, 0.52, 0.16, M("#111827", 0.6), 0, 2.45, 0.05, 0.06);
  g.add(B.done());
  const lamps: THREE.Mesh[] = []; const halos: THREE.Mesh[] = [];
  for (const x of [-0.26, 0.26]) {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), EM("#ef4444", 2.0));
    l.position.set(x, 2.45, 0.18); g.add(l); lamps.push(l);
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12),
      new THREE.MeshBasicMaterial({ color: "#ef4444", transparent: true, opacity: 0.3, depthWrite: false }));
    h.position.set(x, 2.45, 0.22); h.userData.noInk = true; g.add(h); halos.push(h);
  }
  return { g, lamps, halos };
}
function buildEnsSign() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.08, 2.2, M("#6b7280", 0.55), 0, 1.1, -0.06, [0, 0, 0], 12);
  g.add(B.done());
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 2.19),
    new THREE.MeshBasicMaterial({ map: ensTex }));
  board.position.set(0, 2.55, 0); board.userData.noInk = true; g.add(board);
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.82, 2.26, 0.07), M("#1e3a8a", 0.6));
  back.position.set(0, 2.55, -0.05); g.add(back);
  return g;
}
function buildMap() {
  const g = new THREE.Group();
  const board = new THREE.Mesh(new THREE.PlaneGeometry(3.55, 3.12),
    new THREE.MeshBasicMaterial({ map: mapTex }));
  board.userData.noInk = true; g.add(board);
  const back = new THREE.Mesh(new THREE.BoxGeometry(3.65, 3.22, 0.08), M("#164e63", 0.6));
  back.position.z = -0.06; g.add(back);
  return g;
}
function buildClock() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.85, 0.14, M("#f8fafc", 0.5), 0, 0, 0, [Math.PI / 2, 0, 0], 36);
  B.cyl(0.92, 0.1, M("#dc2626", 0.5), 0, 0, -0.04, [Math.PI / 2, 0, 0], 36);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    B.ball(0.055, M("#111827", 0.6), Math.cos(a) * 0.68, Math.sin(a) * 0.68, 0.09, [1, 1, 0.5]);
  }
  g.add(B.done());
  const hands: THREE.Group[] = [];
  for (const [len, col] of [[0.52, "#111827"], [0.72, "#dc2626"]] as const) {
    const h = new THREE.Group(); const HB = new Builder();
    HB.box(0.07, len, 0.04, M(col, 0.5), 0, len / 2, 0.1, 0.02);
    h.add(HB.done()); g.add(h); hands.push(h);
  }
  return { g, hands };
}
function buildBag() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(0.95, 1.15, 0.5, M("#0f766e", 0.7), 0, 0.58, 0, 0.16);
  B.box(0.7, 0.5, 0.08, M("#115e59", 0.7), 0, 0.55, 0.27, 0.08);
  B.box(0.55, 0.12, 0.1, M("#facc15", 0.6), 0, 1.28, 0, 0.05);
  B.cyl(0.05, 0.5, M("#374151", 0.6), -0.2, 1.15, 0, [0, 0, 0.3], 8);
  B.cyl(0.05, 0.5, M("#374151", 0.6), 0.2, 1.15, 0, [0, 0, -0.3], 8);
  g.add(B.done()); return g;
}
function buildPhone() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(0.52, 0.95, 0.08, M("#111827", 0.6), 0, 0, 0, 0.06);
  B.box(0.42, 0.78, 0.03, EM("#38bdf8", 0.55), 0, 0.02, 0.05, 0.03);
  B.ball(0.1, EM("#22c55e", 1.0), 0, 0.14, 0.09, [1, 1, 0.5]);
  B.box(0.3, 0.07, 0.03, M("#ffffff", 0.5), 0, -0.22, 0.09, 0.03);
  g.add(B.done()); return g;
}
function buildKey() {
  const g = new THREE.Group(); const B = new Builder();
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.09, 12, 32), M("#f59e0b", 0.35));
  rim.position.set(-0.45, 0.35, 0); g.add(rim);
  B.box(0.95, 0.16, 0.09, M("#fbbf24", 0.35), 0.25, 0.02, 0, 0.04, [0, 0, -0.5]);
  B.box(0.16, 0.34, 0.09, M("#f59e0b", 0.35), 0.62, -0.28, 0, 0.03, [0, 0, -0.5]);
  B.box(0.16, 0.26, 0.09, M("#f59e0b", 0.35), 0.42, -0.34, 0, 0.03, [0, 0, -0.5]);
  g.add(B.done()); return g;
}
function buildScreen() { // dispatcher screen: patri line + laal signal
  const g = new THREE.Group();
  const scrTex = tex(640, 480, (c) => {
    c.fillStyle = "#082f49"; c.fillRect(0, 0, 640, 480);
    c.strokeStyle = "#38bdf8"; c.lineWidth = 10;
    c.beginPath(); c.moveTo(40, 300); c.lineTo(600, 300); c.stroke();
    c.beginPath(); c.moveTo(40, 370); c.lineTo(600, 370); c.stroke();
    c.fillStyle = "#f8fafc"; c.font = "900 44px Arial"; c.textAlign = "center";
    c.fillText("RAILROAD DISPATCH", 320, 84);
    c.fillStyle = "#ef4444"; c.beginPath(); c.arc(470, 190, 52, 0, 7); c.fill();
    c.fillStyle = "#ffffff"; c.font = "900 40px Arial"; c.fillText("STOP", 470, 206);
    c.fillStyle = "#b91c1c"; c.beginPath(); c.roundRect(90, 240, 170, 84, 16); c.fill();
    c.fillStyle = "#ffffff"; c.font = "900 38px Arial"; c.fillText("TRAIN", 175, 296);
    c.fillStyle = "#fde047"; c.font = "900 36px Arial";
    c.fillText("WARNING SENT", 320, 448);
  });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.88),
    new THREE.MeshBasicMaterial({ map: scrTex }));
  board.userData.noInk = true; g.add(board);
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.98, 0.09), M("#111827", 0.6));
  back.position.z = -0.06; g.add(back);
  return g;
}
function buildDebris() {
  const g = new THREE.Group(); const B = new Builder();
  const cols = ["#dc2626", "#6b7280", "#374151", "#f59e0b"];
  const chunks: THREE.Mesh[] = [];
  for (let i = 0; i < 9; i++) {
    const s = 0.16 + (i % 3) * 0.09;
    const m = new THREE.Mesh(new THREE.BoxGeometry(s * 1.6, s, s),
      M(cols[i % 4], 0.6));
    m.userData.seed = i; g.add(m); chunks.push(m);
  }
  void B;
  return { g, chunks };
}
function buildArrow(color: string) {
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.7, 0.2, 0.09, EM(color, 0.9), -0.25, 0, 0, 0.05);
  B.box(0.62, 0.62, 0.09, EM(color, 0.9), 0.82, 0, 0, 0.05, [0, 0, Math.PI / 4]);
  g.add(B.done()); return g;
}

const F_ = (p: Partial<Face>): Face => ({ eyes: "O", mouth: "line", brows: { ang: 0.05, height: 0.01 }, ...p });
const panic = F_({ mouth: "o", mouthOpen: 0.85, brows: { ang: -0.32, height: 0.09 } });
const smile = F_({ mouth: "smile", mouthOpen: 0.7, brows: { ang: 0.1, height: 0.03 } });
const proud = F_({ mouth: "smile", mouthOpen: 0.55, brows: { ang: 0.16, height: 0.02 } });
const stern = F_({ mouth: "teeth", brows: { ang: 0.34, height: -0.02 } });
const calm = F_({ mouth: "smile", mouthOpen: 0.35, brows: { ang: 0.06, height: 0.02 } });
const standFeet = { footR: { p: [-0.35, -1.18, 0.08] as V3, heading: 0 }, footL: { p: [0.35, -1.18, 0.08] as V3, heading: 0 } };
const HPOSES: Partial<Pose3>[] = [
  { handR: [1.05, 1.7, 0.62], handL: [-0.85, 1.2, 0.6], head: { turn: 0.5, tilt: 0.12 }, face: panic },   // 0 hook key
  { handR: [1.1, 1.9, 0.62], handL: [-0.9, 1.6, 0.62], head: { turn: 0.45, tilt: 0.1 }, face: panic },    // 1 deadly seconds
  { handR: [1.25, 1.45, 0.62], handL: [-0.7, 1.1, 0.6], head: { turn: 0.5, tilt: 0.06 }, face: stern },    // 2 get out away
  { handR: [1.2, 1.35, 0.62], handL: [-0.75, 1.05, 0.6], head: { turn: 0.48, tilt: 0.06 }, face: stern },  // 3 everyone bags
  { handR: [1.15, 1.55, 0.62], handL: [-0.8, 1.2, 0.6], head: { turn: 0.55, tilt: 0.08 }, face: panic },   // 4 no train visible
  { handR: [1.25, 1.5, 0.62], handL: [-0.7, 1.1, 0.6], head: { turn: 0.5, tilt: 0.08 }, face: panic },     // 5 freight mile
  { handR: [1.1, 1.4, 0.62], handL: [-0.85, 1.15, 0.6], head: { turn: 0.48, tilt: 0.06 }, face: stern },   // 6 engineer
  { handR: [1.2, 1.75, 0.62], handL: [-0.75, 1.1, 0.6], head: { turn: 0.45, tilt: 0.04 }, face: proud },   // 7 blue sign
  { handR: [0.95, 1.95, 0.58], handL: [-0.85, 1.25, 0.62], head: { turn: 0.35, tilt: 0.05 }, face: calm }, // 8 call
  { handR: [1.15, 1.45, 0.62], handL: [-0.8, 1.1, 0.6], head: { turn: 0.48, tilt: 0.05 }, face: panic },   // 9 Valhalla 2015
  { handR: [1.2, 1.6, 0.62], handL: [-0.75, 1.15, 0.6], head: { turn: 0.45, tilt: 0.1 }, face: stern },    // 10 strange 45
  { handR: [1.25, 1.4, 0.62], handL: [-0.7, 1.05, 0.6], head: { turn: 0.5, tilt: 0.06 }, face: stern },    // 11 toward train
  { handR: [1.15, 1.5, 0.62], handL: [-0.8, 1.15, 0.6], head: { turn: 0.5, tilt: 0.1 }, face: panic },     // 12 debris forward
  { handR: [1.1, 1.65, 0.62], handL: [-0.85, 1.3, 0.62], head: { turn: 0.45, tilt: 0.1 }, face: panic },   // 13 wrong way
  { handR: [1.2, 1.45, 0.62], handL: [-0.75, 1.1, 0.6], head: { turn: 0.48, tilt: 0.05 }, face: proud },   // 14 diagonal safe
  { handR: [1.05, 1.8, 0.62], handL: [-0.9, 1.5, 0.62], head: { turn: 0.45, tilt: 0.06 }, face: stern },   // 15 never push
  { handR: [1.1, 1.7, 0.62], handL: [-0.85, 1.35, 0.6], head: { turn: 0.4, tilt: 0.04 }, face: proud },    // 16 recap
  { handR: [1.0, 1.95, 0.58], handL: [-0.72, 0.62, 0.62], head: { turn: 0.3, tilt: 0.03 }, face: smile },  // 17 comment
];
const BLINKS = [112, 206, 306, 383, 490, 600, 705, 817, 915, 991, 1069, 1156, 1239, 1335, 1424, 1520, 1632, 1711, 1795, 1901, 1996, 2071, 2152, 2228, 2313, 2426, 2537, 2612, 2695]; // natural blink every 2.5-3.8s (Ali 26 Dec)
function heroPose(sc: number, F: number): Pose3 {
  const t = F / FPS;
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
  if (sc === 0) { // chaabi ghumane ki koshish
    pose.handR[0] += Math.sin(t * 7.0) * 0.12; pose.handR[1] += Math.cos(t * 7.0) * 0.1;
    pose.hips[1] += Math.abs(Math.sin(t * 6.4)) * 0.04; }
  if (sc === 1 || sc === 4) { // sar idhar udhar, ghabrahat
    if (pose.head) pose.head.turn += Math.sin(t * 3.4) * 0.24;
    pose.handR[0] += Math.sin(t * 3.4) * 0.15; }
  if ([2, 3, 7, 10, 11, 14].includes(sc)) { // ishara prop ki taraf
    pose.handR[0] = 1.22 + Math.sin(t * 3.6) * 0.12; }
  if (sc === 5 || sc === 12) { pose.hips[1] += Math.abs(Math.sin(t * 7.2)) * 0.05;
    pose.handR[0] += Math.sin(F * 2.1) * 0.15; pose.handR[1] += Math.cos(F * 2.1) * 0.11; }
  if (sc === 6 || sc === 13 || sc === 15) { // naa mein sar + rokne wala haath
    if (pose.head) pose.head.turn += Math.sin(t * 5.2) * 0.16;
    pose.handR[0] += Math.sin(F * 2.4) * 0.14; pose.handL[0] += Math.cos(F * 2.4) * 0.14; }
  if (sc === 8) { pose.handR[1] = 1.95 + Math.sin(t * 4.6) * 0.05; } // phone kaan par
  if (sc === 9) { if (pose.head) pose.head.turn += Math.sin(t * 5.2) * 0.16; pose.handR[0] = 1.05 + Math.sin(F * 2.4) * 0.14; pose.handL[0] += Math.cos(F * 2.4) * 0.14; }
  if (sc === 16) { const k = Math.floor(t * 2.4) % 3;
    pose.handR = [1.05 + (k % 2) * 0.18, 1.85 - Math.floor(k / 2) * 0.2, 0.62]; }
  if (sc === 17) { pose.handR[0] = 1.0 + Math.sin(F * 2.2) * 0.2;
    pose.handR[1] = 1.97 + Math.cos(F * 2.2) * 0.08;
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
  // horizontal rang-bandiyan topic rang par (teal-neela din, peeli crossing strip, purple nahi)
  // wall z=-3.6 hai, is liye bandiyan us ke aage -3.52/-3.53 par
  flat(28,0.42,"#facc15",0,7.8,-3.52);
  flat(28,1.5,"#0e7490",0,4.9,-3.53,0,0.45);
  flat(28,0.9,"#2f7d5b",0,2.15,-3.53,0,0.5);
  // converging zameen lakeerein subject/vanishing point ki taraf
  for (const sx of [-2.6,-1.3,0,1.3,2.6]) {
    const len=7.5, ang=Math.atan2(-sx,7.5);
    const m=new THREE.Mesh(new THREE.BoxGeometry(0.07,0.02,len),
      new THREE.MeshBasicMaterial({color:"#e7e5e4",transparent:true,opacity:0.35,depthWrite:false}));
    m.position.set(sx*0.62,0.015,0.4); m.rotation.y=ang; m.userData.noInk=true; g.add(m);
  }
  // kata hua foreground prop: crossing barrier neeche-left kinare se kata, khamba zameen par, saaya right
  const fg=new THREE.Group(); fg.name="bgFg";
  const post=new THREE.Mesh(new THREE.BoxGeometry(0.3,1.15,0.3),M("#475569",0.7));
  post.position.set(-2.02,0.32,2.2); fg.add(post);
  const base=new THREE.Mesh(new THREE.BoxGeometry(0.55,0.1,0.55),M("#334155",0.8));
  base.position.set(-2.02,-0.05,2.2); fg.add(base);
  const pivot=new THREE.Mesh(new THREE.CylinderGeometry(0.17,0.17,0.36,16),M("#1f2937",0.6));
  pivot.rotation.x=Math.PI/2; pivot.position.set(-2.02,0.86,2.22); fg.add(pivot);
  const arm=new THREE.Mesh(new THREE.BoxGeometry(2.5,0.2,0.09),M("#f8fafc",0.55));
  arm.position.set(-2.1,0.92,2.24); arm.rotation.z=0.14; fg.add(arm);
  for (const [sx2,sy2] of [[-2.95,0.8],[-2.22,0.9],[-1.5,1.0]] as const) {
    const stripe=new THREE.Mesh(new THREE.BoxGeometry(0.42,0.21,0.1),M("#dc2626",0.55));
    stripe.position.set(sx2,sy2,2.25); stripe.rotation.z=0.14; fg.add(stripe);
  }
  const weight=new THREE.Mesh(new THREE.BoxGeometry(0.34,0.42,0.16),M("#1f2937",0.7));
  weight.position.set(-2.65,0.55,2.22); weight.rotation.z=0.14; fg.add(weight);
  const sh=new THREE.Mesh(new THREE.CircleGeometry(1.5,28),
    new THREE.MeshBasicMaterial({color:"#292524",transparent:true,opacity:0.32,depthWrite:false}));
  sh.rotation.x=-Math.PI/2; sh.scale.set(1.25,0.22,1); sh.position.set(-1.65,0.02,2.35); sh.userData.noInk=true; fg.add(sh);
  g.add(fg);
  return g;
}


/* ---- Train VFX (Ali 27 Dec): speed lines, patri dhool, udte pathar ---- */
function buildTopicVfx() {
  const g = new THREE.Group(); const lines: THREE.Mesh[] = []; const dust: THREE.Mesh[] = []; const stones: THREE.Mesh[] = [];
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.85 + (i % 3) * 0.4, 0.045, 0.045),
      new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.6, depthWrite: false }));
    m.userData.noInk = true; g.add(m); lines.push(m);
  }
  for (let i = 0; i < 12; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.14 + (i % 3) * 0.06, 12, 9),
      new THREE.MeshStandardMaterial({ color: i % 2 ? "#d6d3d1" : "#a8a29e", transparent: true, opacity: 0.55, roughness: 1 }));
    m.userData.noInk = true; g.add(m); dust.push(m);
  }
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.1, 0.1), M(i % 2 ? "#78716c" : "#57534e", 0.85));
    m.userData.noInk = true; g.add(m); stones.push(m);
  }
  g.visible = false; return { g, lines, dust, stones };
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
  const topicVfx = buildTopicVfx(); root.add(topicVfx.g);
  // patri ki do chamakti rails zameen par, car/train inhi par
  const railB = new Builder();
  railB.box(16, 0.09, 0.12, M("#d6d3d1", 0.3), 0, 0.1, -0.85, 0.02);
  railB.box(16, 0.09, 0.12, M("#d6d3d1", 0.3), 0, 0.1, 0.15, 0.02);
  const rails = railB.done(); root.add(rails);

  const car = buildCar(); root.add(car.g);
  const train = buildTrain(); root.add(train.g);
  const crossing = buildCrossing(); crossing.g.position.set(2.35, 0.35, -1.15); crossing.g.scale.setScalar(0.92); root.add(crossing.g);
  const ens = buildEnsSign(); ens.position.set(1.55, 0.5, -0.7); root.add(ens);
  const map = buildMap(); map.position.set(0.55, 2.95, -0.55); root.add(map);
  const clock = buildClock(); clock.g.position.set(1.62, 3.95, -0.7); root.add(clock.g);
  const bag = buildBag(); bag.position.set(1.72, 0.55, -0.35); bag.scale.setScalar(1.25); root.add(bag);
  const phone = buildPhone(); phone.position.set(1.62, 3.9, -0.7); phone.scale.setScalar(1.35); phone.rotation.z = 0.12; root.add(phone);
  const keyProp = buildKey(); keyProp.position.set(1.55, 4.0, -0.6); keyProp.scale.setScalar(1.25); root.add(keyProp);
  const screen = buildScreen(); screen.position.set(1.45, 3.55, -0.75); root.add(screen);
  const debris = buildDebris(); root.add(debris.g);
  const arrowG = buildArrow("#22c55e"); root.add(arrowG);   // escape / sahi rukh
  const arrowR = buildArrow("#dc2626"); root.add(arrowR);   // malba / ghalat rukh
  const arrowL = buildArrow("#f59e0b"); root.add(arrowL);   // dusri taraf train

  const chipAt = (lines2: string[], w: number, accent?: string) => {
    const c = chip(lines2, w, accent); c.position.set(0.1, 5.42, 0.25); root.add(c); return c;
  };
  const chips: Record<string, THREE.Mesh> = {
    deadly: chipAt(["THOSE SECONDS INSIDE", "ARE THE DEADLY ONES"], 3.2, "#fca5a5"),
    getout: chipAt(["GET OUT. GET AWAY", "FROM THE TRACKS"], 3.1, "#a3e635"),
    everyone: chipAt(["EVERYONE OUT", "LEAVE THE BAGS"], 3.0, "#a3e635"),
    notrain: chipAt(["NO TRAIN VISIBLE?", "GET OUT ANYWAY"], 3.1, "#fca5a5"),
    mile: chipAt(["55 MPH FREIGHT TRAIN", "OVER A MILE TO STOP"], 3.3, "#fca5a5"),
    engineer: chipAt(["THE ENGINEER", "CANNOT SAVE YOU"], 3.0, "#fca5a5"),
    bluesign: chipAt(["FIND THE BLUE SIGN", "AT THE CROSSING"], 3.1, "#7dd3fc"),
    call: chipAt(["CALL THE NUMBER", "GIVE THE CROSSING ID"], 3.2, "#a3e635"),
    dispatch: chipAt(["VALHALLA · 2015", "SIX PEOPLE DIED"], 3.1, "#fca5a5"),
    strange: chipAt(["RUN AT 45 DEGREES", "YES, TOWARD THE TRAIN"], 3.3, "#fde047"),
    toward: chipAt(["AWAY FROM TRACKS", "TOWARD THE TRAIN"], 3.1, "#a3e635"),
    debris: chipAt(["DEBRIS FLIES FORWARD", "WITH THE TRAIN"], 3.1, "#fca5a5"),
    wrong: chipAt(["RUN FROM THE TRAIN =", "INSIDE THE DEBRIS PATH"], 3.4, "#fca5a5"),
    diagonal: chipAt(["DIAGONAL + CLEAR", "WRECKAGE FLIES PAST"], 3.2, "#a3e635"),
    never: chipAt(["NEVER RESTART. NEVER PUSH.", "CARS CAN BE REPLACED"], 3.4, "#fca5a5"),
    recap: chipAt(["GET OUT · GET CLEAR", "FIND THE BLUE SIGN"], 3.2, "#a3e635"),
    stay: chipAt(["STAY AND TURN", "THE KEY, OR GET OUT?"], 3.1, "#fde047"),
  };
  const xIcon = icon("x", 1.2); root.add(xIcon);
  const tickIcon = icon("tick", 1.2); root.add(tickIcon);
  const chars = new THREE.Group(); chars.scale.setScalar(D); root.add(chars);

  const apply = (sc: number, F: number) => {
    const t = F / FPS, q = sceneQ(F), e = ease(q);
    // CAR patri par right, hero se alag. Dhuwan band honay ka nishan.
    const carScenes = [0, 1, 2, 3, 9, 15, 17];
    car.g.visible = carScenes.includes(sc);
    if (car.g.visible) {
      car.g.scale.setScalar(0.62);
      car.g.position.set((sc === 9 ? 0.15 + e * 0.55 : 0.55) + Math.sin(t * 9.0) * 0.012, 0.34, -0.35);
      car.g.rotation.z = Math.sin(t * 11.0) * 0.006;
      car.door.visible = sc === 2 || sc === 3;
      car.smoke.forEach((s, i) => {
        s.visible = sc === 0 || sc === 1 || sc === 15;
        const ph = (t * 0.55 + i * 0.25) % 1;
        s.position.y = 1.7 + ph * 1.5; s.position.x = 1.95 + ph * 0.55;
        s.scale.setScalar(0.7 + ph * 0.9);
        (s.material as THREE.MeshStandardMaterial).opacity = 0.8 * (1 - ph);
      });
    }
    // TRAIN: munh RIGHT. 5/6 mein aati hui, 11-14 mein guzarti hui peeche.
    const trainScenes = [5, 6, 11, 12, 13, 14];
    train.g.visible = trainScenes.includes(sc);
    // train qareeb aye to proximity barhe: shake/VFX isi se tez
    const prox = trainScenes.includes(sc) ? (sc >= 11 ? 0.55 + e * 0.45 : 0.3 + e * 0.7) : 0;
    if (train.g.visible) {
      train.g.scale.setScalar(sc >= 11 ? 0.48 : 0.52);
      const run = sc >= 11 ? -1.7 + e * 3.2 : -1.9 + e * 1.1;
      train.g.position.set(run, 0.14 + Math.abs(Math.sin(t * 8.0)) * 0.012, -0.95);
      train.wheels.forEach((w) => { w.rotation.z = -F * 0.22; });
      const pulse = 1 + Math.sin(t * 9.0) * 0.14;
      train.glow.scale.setScalar(pulse * (0.8 + prox * 0.45));
      (train.glow.material as THREE.MeshBasicMaterial).opacity = 0.24 + prox * 0.2;
      (train.beam.material as THREE.MeshBasicMaterial).opacity = 0.1 + prox * 0.12;
    }
    // ZAMEEN SHAKE: poora root halka kaanpta hai, prox ke sath barhta hai
    root.position.set(Math.sin(t * 41.0) * 0.012 * prox, Math.sin(t * 47.0) * 0.01 * prox, 0);
    // SPEED LINES + DHOOL + PATHAR
    topicVfx.g.visible = prox > 0;
    if (topicVfx.g.visible) {
      topicVfx.lines.forEach((m, i) => {
        const ph = (t * (1.1 + prox * 1.3) + i * 0.0625) % 1;
        m.position.set(3.1 - ph * 6.4, 0.85 + (i % 6) * 0.52, 0.3 + (i % 3) * 0.24);
        (m.material as THREE.MeshBasicMaterial).opacity = 0.62 * prox * Math.sin(ph * Math.PI);
      });
      topicVfx.dust.forEach((m, i) => {
        const ph = (t * 0.95 + i * 0.083) % 1;
        m.position.set(1.9 - ph * 3.4, 0.28 + ph * 0.75, 0.25 + (i % 3) * 0.2);
        m.scale.setScalar(0.5 + ph * 1.05);
        (m.material as THREE.MeshStandardMaterial).opacity = 0.4 * prox * (1 - ph);
      });
      topicVfx.stones.forEach((m, i) => {
        const ph = (t * 1.35 + i * 0.1) % 1;
        m.position.set(1.8 - ph * 2.9, 0.3 + Math.sin(ph * Math.PI) * (0.55 + (i % 3) * 0.24), 0.42);
        m.rotation.set(t * (3 + i * 0.4), t * 2.2, t * 3.4 + i);
      });
    }
    // crossing battiyan baari baari chamkein (train walay scenes mein tez)
    crossing.g.visible = [0, 4, 5, 6, 9, 11, 12, 13, 14].includes(sc);
    crossing.lamps.forEach((l, i) => {
      const on = Math.sin(t * (sc >= 11 ? 9.0 : 5.0) + i * Math.PI) > 0;
      (l.material as THREE.MeshStandardMaterial).emissiveIntensity = on ? 2.4 : 0.25;
      const h = crossing.halos[i];
      h.scale.setScalar(on ? 1.25 + Math.sin(t * 9.0) * 0.12 : 0.55);
      (h.material as THREE.MeshBasicMaterial).opacity = on ? 0.38 : 0.05;
    });
    ens.visible = sc === 7 || sc === 8 || sc === 16;
    if (ens.visible) { ens.scale.setScalar(sc === 16 ? 0.62 : 0.95);
      ens.position.set(sc === 16 ? 1.85 : 1.55, 0.5, -0.7);
      ens.rotation.z = Math.sin(t * 2.6) * 0.015; }
    // NAQSHA 10 aur 14: direction ka saboot, bara saaf
    map.visible = sc === 10 || sc === 14;
    if (map.visible) { const s = 0.92 + e * 0.1; map.scale.setScalar(s);
      map.position.set(0.72, 2.95 + Math.sin(t * 2.2) * 0.03, -0.55); }
    clock.g.visible = sc === 1;
    if (clock.g.visible) { clock.hands[0].rotation.z = -t * 1.4; clock.hands[1].rotation.z = -t * 6.0;
      clock.g.scale.setScalar(1.15 + Math.sin(t * 5.0) * 0.04); }
    bag.visible = sc === 3;
    if (bag.visible) bag.rotation.z = Math.sin(t * 3.4) * 0.05;
    phone.visible = sc === 8;
    if (phone.visible) { phone.position.y = 3.9 + Math.sin(t * 4.4) * 0.06;
      phone.rotation.z = 0.12 + Math.sin(t * 6.0) * 0.05; }
    keyProp.visible = sc === 0 || sc === 15 || sc === 17;
    if (keyProp.visible) { keyProp.rotation.z = Math.sin(t * (sc === 0 ? 7.0 : 3.0)) * 0.28;
      keyProp.position.y = 4.0 + Math.sin(t * 4.2) * 0.05; }
    screen.visible = false; // purana dispatch screen Valhalla scene mein nahi
    if (screen.visible) screen.rotation.z = Math.sin(t * 2.8) * 0.02;
    // MALBA train ki direction (right) mein udta hai — 12/13/14
    debris.g.visible = [12, 13, 14].includes(sc);
    if (debris.g.visible) debris.chunks.forEach((m, i) => {
      const ph = (t * 0.5 + i * 0.13) % 1;
      m.position.set(-0.6 + ph * 3.6, 1.15 + Math.sin(ph * Math.PI) * (0.7 + (i % 3) * 0.3), -0.5 + (i % 3) * 0.22);
      m.rotation.set(t * (2 + i), t * 1.7, t * 2.3);
    });
    // teer: green escape diagonal (11), red malba (12/13), peela dusri taraf (4)
    arrowG.visible = sc === 11 || sc === 2 || sc === 16;
    if (arrowG.visible) {
      if (sc === 11) { arrowG.position.set(0.85 + Math.sin(t * 3.6) * 0.08, 3.15, -0.4); arrowG.rotation.z = -Math.PI * 0.75; }
      else if (sc === 2) { arrowG.position.set(1.15, 3.7 + Math.sin(t * 3.6) * 0.07, -0.5); arrowG.rotation.z = -0.5; }
      else { arrowG.position.set(0.35, 3.85, -0.5); arrowG.rotation.z = 0; }
      arrowG.scale.setScalar(sc === 11 ? 0.68 : 1.05);
    }
    arrowR.visible = sc === 12 || sc === 13 || sc === 5;
    if (arrowR.visible) {
      arrowR.position.set(sc === 5 ? 0.75 : 1.0, sc === 5 ? 4.05 : 3.55, -0.5);
      arrowR.rotation.z = 0; arrowR.scale.setScalar(1.0 + Math.sin(t * 4.0) * 0.05);
    }
    arrowL.visible = sc === 4 || sc === 6;
    if (arrowL.visible) {
      arrowL.position.set(0.55, 4.0, -0.5); arrowL.rotation.z = Math.PI;
      arrowL.scale.setScalar(0.95 + Math.sin(t * 3.8) * 0.05);
    }
    const show = (c: THREE.Mesh, on: boolean) => { c.visible = on;
      if (on) c.scale.setScalar(0.94 + Math.sin(t * 3.6) * 0.035); };
    show(chips.deadly, sc === 1); show(chips.getout, sc === 2); show(chips.everyone, sc === 3);
    show(chips.notrain, sc === 4); show(chips.mile, sc === 5); show(chips.engineer, sc === 6);
    show(chips.bluesign, sc === 7); show(chips.call, sc === 8); show(chips.dispatch, sc === 9);
    show(chips.strange, sc === 10); show(chips.toward, sc === 11); show(chips.debris, sc === 12);
    show(chips.wrong, sc === 13); show(chips.diagonal, sc === 14); show(chips.never, sc === 15);
    show(chips.recap, sc === 16); show(chips.stay, sc === 17);
    const xOn = [1, 3, 4, 6, 9, 13, 15].includes(sc), tickOn = [2, 7, 8, 11, 14, 16].includes(sc);
    xIcon.visible = xOn; tickIcon.visible = tickOn;
    const popS = 1 + Math.sin(t * 4.2) * 0.06;
    xIcon.position.set(-1.62, 4.35, -0.6); xIcon.scale.setScalar(popS * 0.82);
    tickIcon.position.set(-1.62, 4.35, -0.6); tickIcon.scale.setScalar(popS * 0.82);
  };
  return {
    root, chars, apply,
    load: async () => { /* din wala crossing hi background hai */ },
    update: (sc: number, cam: THREE.PerspectiveCamera) => {
      const e = L.blend("afternoon", "afternoon", 0);
      e.character.color = "#ffffff"; e.character.ambient = "#e0f2fe";
      L.light.fit(cam, 40, 26); scene.userData.camera = cam;
      INK.color.set("#082f49");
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
const PUNCH: [string, number][] = [["stalls", 0], ["deadly", 0], ["away", 0],
  ["bags", 0], ["either", 0], ["mile", 0], ["cannot", 0], ["blue", 0],
  ["911", 0], ["died", 0], ["forty-five", 0], ["toward", 1], ["debris", 0],
  ["inside", 1], ["diagonally", 0], ["Never", 0], ["clear", 2], ["stay", 0]];
const punchAt = (F: number) => { let v = 0; for (const [w, k] of PUNCH) { const d = F - wf(w, k);
  if (d >= 0 && d < 22) v = Math.max(v, Math.sin(Math.min(1, d / 22) * Math.PI) * 2.2); } return v; };
const camAt = (F: number): Cam => {
  const sc = sceneOf(F), q = sceneQ(F), e = ease(q), c = CAMS[sc];
  const pan = (sc % 2 ? -1 : 1) * 0.16;
  let a: V3 = [c.pos[0] + pan, c.pos[1] + 0.12, c.pos[2] + 0.42];
  let b: V3 = [c.pos[0] - pan * 0.6, c.pos[1] - 0.03, c.pos[2] - 0.3];
  if (sc === 0) { a = [0.3, 3.35, 8.2]; b = [-0.1, 3.25, 7.7]; }
  const sway = Math.sin(F * 0.085) * 0.028;
  // TRAIN SHAKE: train walay scenes mein camera kaanpe, qareeb aye to barhe
  const tProx = [5, 6, 11, 12, 13, 14].includes(sc) ? (sc >= 11 ? 0.55 + e * 0.45 : 0.3 + e * 0.7) : 0;
  const shakeX = Math.sin(F * 2.15) * 0.045 * tProx + Math.sin(F * 3.7) * 0.02 * tProx;
  const shakeY = Math.cos(F * 2.65) * 0.038 * tProx;
  const tgt: V3 = [c.target[0] + Math.sin(F * 0.06) * 0.025, c.target[1] + Math.sin(F * 0.05) * 0.018, c.target[2]];
  return {
    pos: [mix(a[0], b[0], e) + sway + shakeX, mix(a[1], b[1], e) + Math.sin(F * 0.1) * 0.02 + shakeY, mix(a[2], b[2], e)],
    target: tgt,
    fov: c.fov + mix(1.0, -1.0, e) - punchAt(F),
  };
};
// hero LEFT alag khada, car/train right — faasla saaf, mixup nahi.
// 11/14 mein hero diagonal bhaagne ki pose mein halka jhuka.
const heroAt = (sc: number, F: number): { pos: V3; scale: number; rotZ?: number } => {
  const t = F / FPS, bob = Math.abs(Math.sin(t * 3.4)) * 0.035;
  const run = sc === 11 || sc === 14;
  return { pos: [-1.58, 1.12 + bob + (run ? Math.abs(Math.sin(t * 7.0)) * 0.05 : 0), 0.05],
    scale: 1.86, rotZ: run ? 0.07 : 0 };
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
    const a = mk(heroAt(sc, F), heroPose(sc, F), driverStyle);
    W.siteLight(W.chars, e); invalidate();
    return () => { W.chars.remove(a.wrap); disposeCharacter(a.g); };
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
        <div style={{ fontSize: 72, whiteSpace: "nowrap" }}>CAR STUCK ON TRACKS!</div>
        <div style={{ fontSize: 92, whiteSpace: "nowrap" }}><span style={{ color: "#fca5a5" }}>STAY OR GET OUT?</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#38bdf8" }}>
    <ThreeCanvas width={WIDTH} height={HEIGHT} gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 60, near: 0.05, far: 400 }}>
      <Inner />
    </ThreeCanvas>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 82% 72% at 50% 46%, rgba(0,0,0,0) 58%, rgba(8,47,73,0.30) 100%)", pointerEvents: "none" }} />
    <Hook />
    <Captions />
  </AbsoluteFill>
);

const Root: React.FC = () => (
  <Composition id="ChristmasFilm" component={Film} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);
registerRoot(Root);
