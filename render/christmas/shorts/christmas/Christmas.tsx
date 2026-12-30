// PaperD Films Survival Week 20 · "Wildfire Near? Leave Before Flames Arrive."
// Ready.gov guidance: EVACUATION ORDER = LEAVE IMMEDIATELY (sab se oopar,
// chips mein saaf); unsafe lage to order se pehle niklo; zone/route/go-bag/
// pets pehle tayyar; bag+pets lo, darwaze/khidkiyan band, official route,
// shortcut nahi; dhuwan sholon se pehle, N95 madad kapda kaafi nahi (aag se
// nahi bachata); phanso to 911 + location + lights on; ghar ke liye wapas
// kabhi nahi, authorities safe kahein tabhi return.
// Character FINAL lock: gol face + wahi torso, patli kaali lakir tangen/baazu,
// chhote haath 0.48, bandhe baal + ghar ke kapde + go-bag strap. Hero LEFT,
// aag/ghar/phone/bag RIGHT saaf faasla, mixup bilkul nahi (Ali Bear sabak).
// Background narangi dhuwan aasman (purple nahi), caption Style 8, hook 5s,
// camera continuously TEZ subject par, asal character movement har scene.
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
const STARTS = ["A wildfire is", "By the time flames", "Ready.gov says",
  "And if it feels", "The time to prepare", "Know your evacuation",
  "Keep a go-bag", "When the order comes", "Close windows and",
  "Roads close fast", "Smoke arrives long", "An N95 mask",
  "Wear long sleeves", "If you get trapped", "Never go back",
  "And do not return", "Order means go", "Would you pack"].map(seqF);
export const BOUNDS = [0, ...STARTS.slice(1).map((f) => Math.max(1, f - 5)), FRAMES];
const NSC = 18;
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < NSC; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };
const ease = (q: number) => q * q * (3 - 2 * q);

const homeStyle: Style3 = {
  stripeA: "#0e7490", stripeB: "#155e75", bandana: "#164e63", dots: "#cffafe",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  hat: null,
  hair: { color: "#1f130c", theta: 0.98, amp: 0.03, spikes: 2, tufts: 0, vol: 0.02 },
  clothes: [
    { t: "plain", color: "#0e7490" },
    { t: "band", s0: 0.3, s1: 0.42, color: "#f59e0b" },
    { t: "band", s0: 0.78, s1: 0.9, color: "#164e63" },
  ],
};

function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// narangi dhuwan aasman, door pahariyan, kinaron par pine, darmiyan saaf
const wallTex = tex(1024, 1024, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 1024);
  gr.addColorStop(0, "#7c2d12"); gr.addColorStop(0.5, "#c2410c"); gr.addColorStop(0.82, "#f59e0b"); gr.addColorStop(1, "#fbbf24");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = "rgba(254,243,199,0.9)"; g.beginPath(); g.arc(150, 150, 58, 0, 7); g.fill();
  g.fillStyle = "rgba(69,26,3,0.35)";
  for (let i = 0; i < 7; i++) { g.beginPath(); g.ellipse(120 + i * 140, 120 + (i % 3) * 70, 150, 34, 0, 0, 7); g.fill(); }
  const hill = (x: number, w: number, h: number, col: string) => {
    g.fillStyle = col; g.beginPath(); g.moveTo(x - w / 2, 1024);
    g.quadraticCurveTo(x, 1024 - h * 1.25, x + w / 2, 1024); g.closePath(); g.fill();
  };
  hill(180, 700, 330, "#9a3412"); hill(860, 760, 390, "#7c2d12"); hill(520, 620, 250, "#b45309");
  const pine = (x: number, h: number, col: string) => {
    g.fillStyle = "#2a1608"; g.fillRect(x - 9, 1024 - h * 0.22, 18, h * 0.22);
    g.fillStyle = col;
    for (let k = 0; k < 3; k++) {
      const w = h * (0.42 - k * 0.1), y = 1024 - h * 0.18 - k * h * 0.26;
      g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x + w / 2, y); g.lineTo(x, y - h * 0.34); g.closePath(); g.fill();
    }
  };
  pine(52, 500, "#3f2008"); pine(972, 540, "#3f2008");
});
const floorTex = tex(1024, 512, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, "#d97706"); gr.addColorStop(0.5, "#92400e"); gr.addColorStop(1, "#451a03");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
  g.fillStyle = "rgba(251,191,36,0.22)";
  for (let i = 0; i < 110; i++) { g.beginPath(); g.ellipse((i * 173) % 1024, (i * 97) % 420, 22, 6, 0, 0, 7); g.fill(); }
  g.strokeStyle = "rgba(69,26,3,0.5)"; g.lineWidth = 8;
  for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(0, 70 + i * 95); g.lineTo(1024, 30 + i * 95); g.stroke(); }
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(2, 1);
const chipTex = (lines: string[], accent = "#fde047") => tex(640, 320, (g) => {
  g.clearRect(0, 0, 640, 320);
  g.beginPath(); g.roundRect(14, 14, 612, 292, 46);
  g.fillStyle = "rgba(69,26,3,0.96)"; g.fill();
  g.lineWidth = 12; g.strokeStyle = "#f59e0b"; g.stroke();
  g.textAlign = "center";
  const n = lines.length;
  lines.forEach((ln, i) => {
    let size = ln.length > 17 ? 44 : ln.length > 14 ? 52 : ln.length > 11 ? 62 : ln.length > 8 ? 76 : 100;
    g.font = `900 ${size}px Arial`;
    const tw = g.measureText(ln).width;
    if (tw > 556) { size = Math.floor(size * 556 / tw); g.font = `900 ${size}px Arial`; }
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

/* ---------- props: aag / ghar / phone / bag — sab RIGHT, hero se alag ---------- */
function buildFire() {
  const g = new THREE.Group(); const B = new Builder();
  const flames: [number, number, number, string][] = [
    [-0.75, 1.15, 0.62, "#dc2626"], [-0.25, 1.55, 0.78, "#ea580c"], [0.3, 1.35, 0.7, "#f97316"],
    [0.8, 1.05, 0.55, "#dc2626"], [-0.5, 0.85, 0.5, "#f59e0b"], [0.05, 1.05, 0.58, "#fbbf24"],
    [0.55, 0.8, 0.45, "#f59e0b"], [0.0, 2.05, 0.42, "#ea580c"],
  ];
  flames.forEach(([x, y, r, c]) => B.ball(r, EM(c, 0.95), x, y, 0, [0.52, 1.85, 0.62]));
  B.ball(0.36, M("#57534e", 0.95), -0.4, 2.75, -0.2, [1.25, 0.7, 0.75]); // dhuwan oopar
  B.ball(0.3, M("#78716c", 0.95), 0.35, 2.95, -0.25, [1.25, 0.65, 0.75]);
  B.box(2.1, 0.3, 0.7, M("#292524", 0.95), 0, 0.28, 0, 0.1); // jali zameen
  g.add(B.done()); return g;
}
function buildHouse() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.9, 1.55, 0.85, M("#fef3c7", 0.85), 0, 1.05, 0, 0.06);
  B.box(2.15, 0.22, 1.0, M("#991b1b", 0.8), 0, 2.02, 0, 0.05, [0, 0, 0.32]);
  B.box(2.15, 0.22, 1.0, M("#b91c1c", 0.8), 0, 2.02, 0, 0.05, [0, 0, -0.32]);
  B.box(0.52, 0.95, 0.08, M("#78350f", 0.8), -0.45, 0.78, 0.46, 0.04); // darwaza
  B.ball(0.06, EM("#facc15", 0.9), -0.28, 0.8, 0.52);
  B.box(0.55, 0.55, 0.07, EM("#fde68a", 0.55), 0.5, 1.3, 0.45, 0.03); // khidki
  B.box(0.07, 0.55, 0.05, M("#78350f", 0.8), 0.5, 1.3, 0.5, 0.02);
  B.box(0.55, 0.07, 0.05, M("#78350f", 0.8), 0.5, 1.3, 0.5, 0.02);
  g.add(B.done()); return g;
}
function buildPhone() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(0.95, 1.85, 0.14, M("#111827", 0.45), 0, 1.35, 0, 0.12);
  B.box(0.78, 1.55, 0.05, EM("#dc2626", 0.75), 0, 1.38, 0.09, 0.05); // laal alert screen
  B.ball(0.2, EM("#ffffff", 1.1), 0, 1.85, 0.14); // ghanti gola
  B.box(0.55, 0.13, 0.05, M("#ffffff", 0.6), 0, 1.38, 0.13, 0.03);
  B.box(0.42, 0.13, 0.05, M("#ffffff", 0.6), 0, 1.12, 0.13, 0.03);
  B.ball(0.07, M("#374151", 0.5), 0, 0.52, 0.1);
  g.add(B.done()); return g;
}
function buildMap() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.85, 1.45, 0.09, M("#fefce8", 0.75), 0, 1.45, 0, 0.05);
  B.box(0.5, 0.42, 0.05, M("#fecaca", 0.8), -0.55, 1.78, 0.07, 0.03); // zone
  B.box(0.09, 0.95, 0.05, EM("#16a34a", 0.7), -0.15, 1.25, 0.08, 0.03, [0, 0, -0.55]); // route lakeer
  B.box(0.09, 0.7, 0.05, EM("#16a34a", 0.7), 0.42, 1.05, 0.08, 0.03, [0, 0, 0.9]);
  B.ball(0.13, EM("#dc2626", 1.0), -0.55, 1.78, 0.12);
  B.ball(0.13, EM("#16a34a", 1.0), 0.68, 0.88, 0.12);
  B.box(0.35, 0.35, 0.05, M("#fde68a", 0.8), 0.55, 1.85, 0.07, 0.03);
  g.add(B.done()); return g;
}
function buildCarrier() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.15, 0.85, 0.75, M("#0e7490", 0.6), 0, 0.72, 0, 0.1);
  B.box(0.85, 0.55, 0.06, M("#164e63", 0.6), 0, 0.72, 0.4, 0.04);
  for (let i = 0; i < 4; i++) B.box(0.06, 0.5, 0.04, M("#a5f3fc", 0.5), -0.3 + i * 0.2, 0.72, 0.45, 0.02);
  B.ball(0.24, M("#f59e0b", 0.85), 0, 0.82, 0.3, [1, 0.9, 0.7]); // billi sar jaali peeche
  B.ball(0.09, M("#f59e0b", 0.85), -0.16, 1.05, 0.3); B.ball(0.09, M("#f59e0b", 0.85), 0.16, 1.05, 0.3);
  B.box(0.55, 0.1, 0.12, M("#164e63", 0.6), 0, 1.28, 0, 0.04); // handle
  g.add(B.done()); return g;
}
function buildGoBag() {
  const g = new THREE.Group(); const B = new Builder();
  B.ball(0.78, M("#b45309", 0.7), 0, 1.2, 0, [1, 1.3, 0.72]);
  B.box(0.95, 0.8, 0.18, M("#f59e0b", 0.7), 0, 0.95, 0.48, 0.1); // jeb
  B.box(0.5, 0.12, 0.12, M("#451a03", 0.7), 0, 2.28, 0, 0.04); // handle
  B.box(0.12, 1.25, 0.06, M("#451a03", 0.7), -0.34, 1.35, 0.52, 0.03);
  B.box(0.12, 1.25, 0.06, M("#451a03", 0.7), 0.34, 1.35, 0.52, 0.03);
  B.cyl(0.13, 0.55, M("#38bdf8", 0.4), 0.72, 1.15, 0.25, [0, 0, 0], 12); // paani bottle side
  B.ball(0.15, EM("#facc15", 0.8), 0, 1.95, 0.35);
  g.add(B.done()); return g;
}
function buildRouteSign() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.07, 2.1, M("#57534e", 0.6), 0, 1.05, 0, [0, 0, 0], 10);
  B.box(1.55, 0.52, 0.09, EM("#16a34a", 0.55), 0.25, 2.05, 0, 0.06);
  B.box(0.85, 0.14, 0.05, M("#ffffff", 0.6), 0.1, 2.05, 0.07, 0.03);
  B.box(0.34, 0.34, 0.05, M("#ffffff", 0.6), 0.72, 2.05, 0.07, 0.03, [0, 0, Math.PI / 4]);
  g.add(B.done()); return g;
}
function buildSmoke() {
  const g = new THREE.Group(); const B = new Builder();
  const cols = ["#44403c", "#57534e", "#78716c", "#292524"];
  const balls: [number, number, number][] = [[-0.7, 1.5, 0.62], [0, 1.85, 0.8], [0.7, 1.55, 0.62],
    [-0.35, 1.15, 0.55], [0.4, 1.2, 0.58], [0, 2.4, 0.55], [-0.85, 2.1, 0.45], [0.85, 2.15, 0.45]];
  balls.forEach(([x, y, r], i) => B.ball(r, M(cols[i % 4], 0.98), x, y, 0, [1.25, 0.82, 0.8]));
  g.add(B.done()); return g;
}
function buildMask() {
  const g = new THREE.Group(); const B = new Builder();
  B.ball(0.85, M("#f8fafc", 0.65), 0, 1.5, 0, [1.15, 0.82, 0.5]);
  B.ball(0.34, M("#e2e8f0", 0.65), 0, 1.42, 0.38, [1, 0.85, 0.5]); // valve hissa
  B.ball(0.13, EM("#0e7490", 0.7), 0, 1.42, 0.62);
  B.box(0.85, 0.09, 0.05, M("#94a3b8", 0.7), -0.95, 1.75, -0.1, 0.03, [0, 0, 0.5]); // strap
  B.box(0.85, 0.09, 0.05, M("#94a3b8", 0.7), 0.95, 1.75, -0.1, 0.03, [0, 0, -0.5]);
  g.add(B.done()); return g;
}
function buildCar() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(2.15, 0.62, 0.95, M("#1d4ed8", 0.45), 0, 0.82, 0, 0.16);
  B.box(1.25, 0.58, 0.88, M("#2563eb", 0.45), -0.12, 1.38, 0, 0.14);
  B.box(1.05, 0.4, 0.06, EM("#bae6fd", 0.5), -0.12, 1.42, 0.47, 0.05);
  B.cyl(0.3, 0.22, M("#111827", 0.7), -0.72, 0.32, 0.42, [Math.PI / 2, 0, 0], 16);
  B.cyl(0.3, 0.22, M("#111827", 0.7), 0.72, 0.32, 0.42, [Math.PI / 2, 0, 0], 16);
  B.ball(0.14, EM("#fef08a", 1.6), 1.02, 0.92, 0.42); // headlight
  B.ball(0.14, EM("#fef08a", 1.6), 1.02, 0.92, -0.1);
  g.add(B.done()); return g;
}
function buildBarrier() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(0.16, 1.15, 0.16, M("#57534e", 0.7), -0.8, 0.58, 0, 0.04);
  B.box(0.16, 1.15, 0.16, M("#57534e", 0.7), 0.8, 0.58, 0, 0.04);
  for (let i = 0; i < 5; i++)
    B.box(0.42, 0.3, 0.08, i % 2 ? M("#f8fafc", 0.6) : EM("#dc2626", 0.5), -0.68 + i * 0.34, 1.18, 0.05, 0.03, [0, 0, 0.0]);
  g.add(B.done()); return g;
}
function buildEmbers() {
  const g = new THREE.Group(); const B = new Builder();
  const pts: [number, number][] = [[-0.8, 2.2], [-0.3, 2.6], [0.3, 2.35], [0.8, 2.7], [-0.55, 1.7],
    [0.05, 1.95], [0.6, 1.75], [-0.15, 1.35], [0.45, 1.25], [-0.7, 1.05]];
  pts.forEach(([x, y], i) => B.ball(0.09 + (i % 3) * 0.03, EM(i % 2 ? "#fbbf24" : "#f97316", 1.5), x, y, 0.2));
  B.box(0.85, 0.34, 0.5, M("#292524", 0.8), 0, 0.42, 0, 0.1); // mazboot joota numa block
  B.box(0.85, 0.16, 0.54, M("#78350f", 0.8), 0, 0.2, 0, 0.05);
  g.add(B.done()); return g;
}
function buildArrow(color: string) {
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.7, 0.18, 0.08, EM(color, 0.9), -0.2, 0, 0, 0.05);
  B.box(0.58, 0.58, 0.08, EM(color, 0.9), 0.85, 0, 0, 0.05, [0, 0, Math.PI / 4]);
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
  { handR: [1.15, 1.6, 0.6], handL: [-0.85, 1.2, 0.6], head: { turn: 0.5, tilt: 0.14 }, face: panic },
  { handR: [1.1, 1.75, 0.62], handL: [-0.9, 1.5, 0.62], head: { turn: 0.45, tilt: 0.08 }, face: stern },
  { handR: [1.3, 1.85, 0.62], handL: [-0.7, 1.1, 0.6], head: { turn: 0.5, tilt: 0.06 }, face: stern },
  { handR: [1.2, 1.5, 0.62], handL: [-0.85, 1.15, 0.6], head: { turn: 0.4, tilt: 0.05 }, face: proud },
  { handR: [1.25, 1.7, 0.62], handL: [-0.75, 1.2, 0.6], head: { turn: 0.5, tilt: 0.06 }, face: calm },
  { handR: [1.3, 1.45, 0.62], handL: [-0.7, 1.05, 0.6], head: { turn: 0.5, tilt: 0.06 }, face: proud },
  { handR: [1.2, 1.6, 0.62], handL: [-0.8, 1.15, 0.6], head: { turn: 0.5, tilt: 0.05 }, face: proud },
  { handR: [1.25, 1.35, 0.62], handL: [-0.85, 1.0, 0.6], head: { turn: 0.45, tilt: 0.05 }, face: stern },
  { handR: [1.2, 1.55, 0.62], handL: [-0.8, 1.2, 0.6], head: { turn: 0.5, tilt: 0.05 }, face: calm },
  { handR: [1.15, 1.7, 0.62], handL: [-0.9, 1.4, 0.62], head: { turn: 0.5, tilt: 0.08 }, face: panic },
  { handR: [0.55, 2.0, 0.66], handL: [-0.6, 1.7, 0.62], head: { turn: 0.35, tilt: 0.08 }, face: panic },
  { handR: [0.62, 2.05, 0.66], handL: [-0.45, 2.0, 0.66], head: { turn: 0.3, tilt: 0.04 }, face: calm },
  { handR: [1.15, 1.8, 0.62], handL: [-0.9, 1.45, 0.62], head: { turn: 0.45, tilt: 0.06 }, face: stern },
  { handR: [0.78, 2.1, 0.62], handL: [-0.85, 1.3, 0.6], head: { turn: 0.35, tilt: 0.05 }, face: panic },
  { handR: [1.1, 1.8, 0.62], handL: [-0.9, 1.6, 0.62], head: { turn: 0.4, tilt: 0.05 }, face: stern },
  { handR: [0.8, 1.25, 0.62], handL: [-0.8, 1.25, 0.62], head: { turn: 0.4, tilt: 0.04 }, face: calm },
  { handR: [1.25, 1.9, 0.62], handL: [-0.85, 1.35, 0.6], head: { turn: 0.45, tilt: 0.04 }, face: proud },
  { handR: [1.0, 1.95, 0.58], handL: [-0.72, 0.62, 0.62], head: { turn: 0.3, tilt: 0.03 }, face: smile },
];
const BLINKS = [97, 184, 268, 369, 473, 566, 674, 773, 873, 980, 1094, 1195, 1310, 1405, 1496, 1592, 1672, 1778, 1876, 1981, 2074, 2159, 2265, 2342, 2424]; // natural blink every 2.5-3.8s (Ali 26 Dec)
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
  if ([0, 1, 3, 7, 9].includes(sc)) { // tez nikalne ki harkat
    pose.hips[1] += Math.abs(Math.sin(t * 7.2)) * 0.055;
    pose.handR[0] += Math.sin(t * 7.2) * 0.18; pose.handL[0] -= Math.sin(t * 7.2) * 0.18;
    pose.footR.p[1] += Math.max(0, Math.sin(t * 7.2)) * 0.22;
    pose.footL.p[1] += Math.max(0, -Math.sin(t * 7.2)) * 0.22;
  }
  if (sc === 2 || sc === 16) { pose.handR[0] += Math.sin(t * 4.6) * 0.14; pose.lean = [0.08, 0]; }
  if (sc === 4 || sc === 5 || sc === 6 || sc === 8) { pose.handR[0] = 1.25 + Math.sin(t * 3.6) * 0.13; }
  if (sc === 10) { pose.handR = [0.55 + Math.sin(t * 5.2) * 0.08, 2.0, 0.66];
    if (pose.head) pose.head.tilt += Math.sin(t * 5.2) * 0.06; } // khaansi
  if (sc === 11) { pose.handR = [0.62 + Math.sin(t * 3.4) * 0.09, 2.05, 0.66];
    pose.handL = [-0.45 - Math.sin(t * 3.4) * 0.09, 2.0, 0.66]; }
  if (sc === 12) { pose.handR[0] += Math.sin(F * 2.8) * 0.16; pose.handL[0] -= Math.sin(F * 2.8) * 0.16; }
  if (sc === 13) { pose.handR[1] = 2.1 + Math.sin(t * 4.0) * 0.06; }
  if (sc === 14) { pose.handR[0] += Math.sin(F * 2.3) * 0.16; pose.handL[0] += Math.cos(F * 2.3) * 0.16;
    if (pose.head) pose.head.turn += Math.sin(t * 5.0) * 0.13; }
  if (sc === 15) { pose.hips[1] -= Math.abs(Math.sin(t * 2.0)) * 0.012; }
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
  // horizontal rang-bandiyan topic rang par (narangi dhuwan, peeli strip, purple nahi)
  // wall z=-3.6 hai, is liye bandiyan us ke aage -3.52/-3.53 par
  flat(28,0.42,"#fbbf24",0,7.8,-3.52);
  flat(28,1.5,"#7c2d12",0,4.9,-3.53,0,0.55);
  flat(28,0.9,"#451a03",0,2.15,-3.53,0,0.55);
  // converging zameen lakeerein subject/vanishing point ki taraf
  for (const sx of [-2.6,-1.3,0,1.3,2.6]) {
    const len=7.5, ang=Math.atan2(-sx,7.5);
    const m=new THREE.Mesh(new THREE.BoxGeometry(0.07,0.02,len),
      new THREE.MeshBasicMaterial({color:"#fbbf24",transparent:true,opacity:0.4,depthWrite:false}));
    m.position.set(sx*0.62,0.015,0.4); m.rotation.y=ang; m.userData.noInk=true; g.add(m);
  }
  // kata hua foreground prop: jala darakht left kinare se kata, tana/jarein zameen par, saaya right
  const fg=new THREE.Group(); fg.name="bgFg";
  const trunk=new THREE.Mesh(new THREE.CylinderGeometry(0.15,0.27,2.5,12),M("#2a1608",0.95));
  trunk.position.set(-2.08,0.95,2.18); trunk.rotation.z=0.07; fg.add(trunk);
  for (const [bx,by,bl,ba] of [[-1.78,1.85,0.85,-0.95],[-2.36,2.05,0.7,0.95],[-1.84,1.45,0.65,-1.15]] as const) {
    const branch=new THREE.Mesh(new THREE.CylinderGeometry(0.045,0.09,bl,8),M("#1c0f04",0.95));
    branch.position.set(bx,by,2.18); branch.rotation.z=ba; fg.add(branch);
  }
  for (const rx of [-2.36,-2.1,-1.82]) {
    const rootM=new THREE.Mesh(new THREE.BoxGeometry(0.34,0.12,0.24),M("#2a1608",0.95));
    rootM.position.set(rx,-0.02,2.24); rootM.rotation.z=rx<-2.1?0.22:-0.2; fg.add(rootM);
  }
  for (const [ex,ey] of [[-1.98,0.55],[-2.16,1.05],[-1.96,1.6]] as const) {
    const ember=new THREE.Mesh(new THREE.SphereGeometry(0.055,10,8),EM("#f97316",1.1));
    ember.position.set(ex,ey,2.42); fg.add(ember);
  }
  const sh=new THREE.Mesh(new THREE.CircleGeometry(1.5,28),
    new THREE.MeshBasicMaterial({color:"#2a0e02",transparent:true,opacity:0.4,depthWrite:false}));
  sh.rotation.x=-Math.PI/2; sh.scale.set(1.25,0.22,1); sh.position.set(-1.63,0.02,2.35); sh.userData.noInk=true; fg.add(sh);
  g.add(fg);
  return g;
}


/* ---- Topic VFX (Ali 27 Dec): udti chingari + uthta dhuwan ---- */
function buildTopicVfx() {
  const g = new THREE.Group(); const sparks: THREE.Mesh[] = []; const puffs: THREE.Mesh[] = [];
  for (let i = 0; i < 18; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.045 + (i % 3) * 0.02, 8, 6),
      EM(i % 2 ? "#fbbf24" : "#f97316", 1.7));
    m.userData.noInk = true; g.add(m); sparks.push(m);
  }
  for (let i = 0; i < 9; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.3 + (i % 3) * 0.1, 14, 10),
      new THREE.MeshStandardMaterial({ color: i % 2 ? "#57534e" : "#44403c", transparent: true, opacity: 0.6, roughness: 1 }));
    m.scale.set(1.3, 0.75, 0.8); m.userData.noInk = true; g.add(m); puffs.push(m);
  }
  g.visible = false; return { g, sparks, puffs };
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
  const fire = buildFire(); root.add(fire);
  const house = buildHouse(); root.add(house);
  const phone = buildPhone(); root.add(phone);
  const map = buildMap(); root.add(map);
  const carrier = buildCarrier(); root.add(carrier);
  const bag = buildGoBag(); root.add(bag);
  const sign = buildRouteSign(); root.add(sign);
  const smoke = buildSmoke(); root.add(smoke);
  const mask = buildMask(); root.add(mask);
  const car = buildCar(); root.add(car);
  const barrier = buildBarrier(); root.add(barrier);
  const embers = buildEmbers(); root.add(embers);
  const arrowOut = buildArrow("#22c55e"); arrowOut.position.set(0.2, 4.15, -0.7); root.add(arrowOut);

  const chipAt = (lines2: string[], w: number, accent?: string) => {
    const c = chip(lines2, w, accent); c.position.set(0.1, 5.42, 0.25); root.add(c); return c;
  };
  const chips: Record<string, THREE.Mesh> = {
    route: chipAt(["FLAMES HERE?", "ROUTE ALREADY GONE"], 3.3, "#fca5a5"),
    order: chipAt(["EVACUATION ORDER?", "LEAVE IMMEDIATELY"], 3.4, "#fca5a5"),
    early: chipAt(["FEELS UNSAFE?", "LEAVE BEFORE ORDER"], 3.4, "#a3e635"),
    prepare: chipAt(["PREPARE BEFORE", "SMOKE FILLS THE SKY"], 3.3, "#fde047"),
    zone: chipAt(["KNOW YOUR ZONE", "ROUTE + PETS READY"], 3.3, "#a3e635"),
    gobag: chipAt(["GO-BAG READY", "MEDS · DOCS · WATER"], 3.3, "#a3e635"),
    grab: chipAt(["ORDER COMES:", "BAG + PETS. GO."], 3.1, "#fca5a5"),
    close: chipAt(["CLOSE DOORS/WINDOWS", "OFFICIAL ROUTE ONLY"], 3.5, "#a3e635"),
    shortcut: chipAt(["NO SHORTCUTS", "ROADS CLOSE FAST"], 3.1, "#fca5a5"),
    smoke: chipAt(["SMOKE FIRST", "SMOKE CAN DROP YOU"], 3.2, "#fca5a5"),
    n95: chipAt(["N95 HELPS BREATHE", "CLOTH IS NOT ENOUGH"], 3.5, "#a3e635"),
    sleeves: chipAt(["LONG SLEEVES", "STURDY SHOES · EMBERS"], 3.4, "#fde047"),
    trapped: chipAt(["TRAPPED? CALL 911", "LOCATION + LIGHTS ON"], 3.4, "#fca5a5"),
    never: chipAt(["NEVER GO BACK", "FOR THE HOUSE"], 3.0, "#fca5a5"),
    return: chipAt(["RETURN ONLY WHEN", "AUTHORITIES SAY SAFE"], 3.4, "#fde047"),
    recap: chipAt(["ORDER = GO NOW", "SMOKE = GO EARLIER"], 3.3, "#a3e635"),
    question: chipAt(["PACK, OR LEAVE?", "TELL ME BELOW"], 3.0, "#fde047"),
  };
  const xIcon = icon("x", 1.2); root.add(xIcon);
  const tickIcon = icon("tick", 1.2); root.add(tickIcon);
  const chars = new THREE.Group(); chars.scale.setScalar(D); root.add(chars);

  const apply = (sc: number, F: number) => {
    const t = F / FPS, q = sceneQ(F);
    // AAG: right alag, hero tak kabhi nahi aati (mixup nahi)
    fire.visible = [0, 1, 9, 14].includes(sc);
    if (fire.visible) {
      fire.scale.setScalar(sc === 0 ? 0.95 : 1.08);
      fire.position.set(sc === 14 ? 2.18 : 1.78, 0.5, -0.5);
      fire.rotation.z = Math.sin(t * 3.1) * 0.025;
      fire.scale.y = fire.scale.x * (1 + Math.sin(t * 6.2) * 0.045);
    }
    // TOPIC VFX: chingari sholon se uthti, dhuwan oopar phailta hai
    topicVfx.g.visible = [0, 1, 9, 10, 12, 13, 14, 16].includes(sc);
    if (topicVfx.g.visible) {
      topicVfx.sparks.forEach((m, i) => {
        const ph = (t * 0.62 + i * 0.055) % 1;
        m.position.set(1.05 + (i % 6) * 0.3 + Math.sin(t * 3.1 + i * 1.9) * 0.16 + ph * 0.35,
          0.95 + ph * 2.7, 0.3 + (i % 3) * 0.18);
        m.scale.setScalar(1 - ph * 0.45);
      });
      topicVfx.puffs.forEach((m, i) => {
        const ph = (t * 0.34 + i * 0.11) % 1;
        m.position.set(1.15 + (i % 4) * 0.42 + ph * 0.55, 2.5 + ph * 1.7, -0.15 + (i % 3) * 0.14);
        m.scale.set(1.3 + ph * 1.1, 0.75 + ph * 0.6, 0.8);
        (m.material as THREE.MeshStandardMaterial).opacity = 0.6 * (1 - ph * 0.8);
      });
    }
    house.visible = [3, 8, 14, 15].includes(sc);
    if (house.visible) { house.scale.setScalar(sc === 15 ? 0.8 : sc === 14 ? 0.82 : 0.98);
      house.position.set(sc === 14 ? 0.82 : sc === 8 ? 1.35 : 1.72, 0.5, -0.55); }
    phone.visible = [2, 13, 16].includes(sc);
    if (phone.visible) { phone.scale.setScalar(sc === 13 ? 0.72 : 1.18);
      phone.position.set(sc === 13 ? 2.55 : sc === 16 ? 0.72 : 1.72,
        0.55 + Math.abs(Math.sin(t * 4.4)) * 0.05, -0.45);
      phone.rotation.z = Math.sin(t * 7.0) * 0.03; }
    map.visible = [4, 5].includes(sc);
    if (map.visible) { map.scale.setScalar(1.12); map.position.set(sc === 5 ? 1.38 : 1.72, 0.72, -0.5);
      map.rotation.z = Math.sin(t * 2.2) * 0.015; }
    carrier.visible = [5, 7].includes(sc);
    if (carrier.visible) { carrier.scale.setScalar(0.92);
      carrier.position.set(sc === 5 ? 2.3 : 2.32, 0.5, -0.35); }
    bag.visible = [6, 7, 17].includes(sc);
    if (bag.visible) { bag.scale.setScalar(1.14);
      bag.position.set(sc === 7 ? 1.15 : 1.72, 0.5 + Math.abs(Math.sin(t * 3.2)) * 0.04, -0.45); }
    sign.visible = [8, 9].includes(sc);
    if (sign.visible) { sign.scale.setScalar(0.95); sign.position.set(sc === 8 ? 2.45 : 1.15, 0.5, 0.15); }
    smoke.visible = [1, 10, 13, 16].includes(sc);
    if (smoke.visible) { smoke.scale.setScalar(sc === 16 ? 0.62 : sc === 13 ? 0.8 : 1.02);
      smoke.position.set(sc === 16 ? 2.3 : sc === 13 ? 1.55 : 1.72, 0.95 + Math.sin(t * 2.4) * 0.06, -0.75);
      smoke.rotation.z = Math.sin(t * 1.8) * 0.02; }
    mask.visible = sc === 11;
    if (mask.visible) { mask.scale.setScalar(1.15); mask.position.set(1.72, 0.6, -0.4);
      mask.rotation.z = Math.sin(t * 2.6) * 0.03; }
    car.visible = sc === 13;
    if (car.visible) { car.scale.setScalar(1.05); car.position.set(1.15, 0.5, -0.35); }
    barrier.visible = sc === 15;
    if (barrier.visible) { barrier.scale.setScalar(0.9); barrier.position.set(2.05, 0.5, 0.3); }
    embers.visible = sc === 12;
    if (embers.visible) { embers.scale.setScalar(1.25);
      embers.position.set(1.72, 0.5 + Math.sin(t * 3.8) * 0.05, -0.4); }
    arrowOut.visible = [3, 7].includes(sc);
    if (arrowOut.visible) arrowOut.position.x = 0.2 + Math.sin(t * 4.0) * 0.14;
    void q;
    const show = (c: THREE.Mesh, on: boolean) => { c.visible = on;
      if (on) c.scale.setScalar(0.94 + Math.sin(t * 3.6) * 0.035); };
    show(chips.route, sc === 1); show(chips.order, sc === 2); show(chips.early, sc === 3);
    show(chips.prepare, sc === 4); show(chips.zone, sc === 5); show(chips.gobag, sc === 6);
    show(chips.grab, sc === 7); show(chips.close, sc === 8); show(chips.shortcut, sc === 9);
    show(chips.smoke, sc === 10); show(chips.n95, sc === 11); show(chips.sleeves, sc === 12);
    show(chips.trapped, sc === 13); show(chips.never, sc === 14); show(chips.return, sc === 15);
    show(chips.recap, sc === 16); show(chips.question, sc === 17);
    const xOn = [1, 9, 14].includes(sc), tickOn = [2, 3, 6, 8, 16].includes(sc);
    xIcon.visible = xOn; tickIcon.visible = tickOn;
    const popS = 1 + Math.sin(t * 4.2) * 0.06;
    xIcon.position.set(-1.62, 4.35, -0.6); xIcon.scale.setScalar(popS * 0.82);
    tickIcon.position.set(-1.62, 4.35, -0.6); tickIcon.scale.setScalar(popS * 0.82);
  };
  return {
    root, chars, apply,
    load: async () => { /* narangi aasman hi background hai */ },
    update: (sc: number, cam: THREE.PerspectiveCamera) => {
      const e = L.blend("afternoon", "afternoon", 0);
      e.character.color = "#ffffff"; e.character.ambient = "#ffedd5";
      L.light.fit(cam, 40, 26); scene.userData.camera = cam;
      INK.color.set("#431407");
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
const PUNCH: [string, number][] = [["wildfire", 0], ["flames", 0], ["evacuate", 0], ["unsafe", 0],
  ["prepare", 0], ["evacuation", 0], ["go-bag", 0], ["order", 1], ["Close", 0], ["shortcut", 0],
  ["Smoke", 0], ["N95", 0], ["Embers", 0], ["trapped", 0], ["Never", 0], ["return", 0],
  ["Order", 0], ["pack", 0]];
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
// hero LEFT alag, aag/props RIGHT — faasla saaf, mixup nahi
const heroAt = (sc: number, F: number): { pos: V3; scale: number; rotZ?: number } => {
  const t = F / FPS, bob = Math.abs(Math.sin(t * 3.4)) * 0.035;
  void sc;
  return { pos: [-1.42, 1.12 + bob, 0.05], scale: 1.86 };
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
    const a = mk(heroAt(sc, F), heroPose(sc, F), homeStyle);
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
        <div style={{ fontSize: 84, whiteSpace: "nowrap" }}>WILDFIRE NEAR!</div>
        <div style={{ fontSize: 92, whiteSpace: "nowrap" }}><span style={{ color: "#fca5a5" }}>WAIT OR LEAVE?</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#c2410c" }}>
    <ThreeCanvas width={WIDTH} height={HEIGHT} gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 60, near: 0.05, far: 400 }}>
      <Inner />
    </ThreeCanvas>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 82% 72% at 50% 46%, rgba(0,0,0,0) 58%, rgba(67,20,7,0.32) 100%)", pointerEvents: "none" }} />
    <Hook />
    <Captions />
  </AbsoluteFill>
);

const Root: React.FC = () => (
  <Composition id="ChristmasFilm" component={Film} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);
registerRoot(Root);
