// PaperD Films Survival Week 29 · "Hotel Fire Tonight? Find Two Exits First." slot 5 Jan 2027 05:30 PKT
// Audit 27 Dec script (233 lafz): check-in par unpack se pehle plan parho, DO qareebi exit, darwaze gin lo, floor alarms dekho,
// smoke alarm+sprinkler wala hotel. Alarm: lift KABHI nahi seedhiyan, darwaza peeche walay haath se,
// garam ho to mat kholo, dhuwan ke neeche jhuk kar, dono band to darwaza band + geela towel + 911
// (hotel/floor/kamra) + khirki ishara. Staff/responder hidayat sab se pehle.
// Character FINAL lock: gol face + wahi torso, patli kaali lakir tangen/baazu, chhote haath 0.48,
// saaf bhoore baal + neeli travel jacket LEFT bara saaf, prop FAR RIGHT bara, overlap mixup bilkul nahi.
// Background gehra neela hotel corridor laal exit signs (PURPLE NAHI), caption Style 8, hook pehle 5s,
// camera continuously TEZ subject par, asal character movement.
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
// 20 beats: do exits (4) aur ginay darwaze (5,6) alag alag saaf steps hain
const STARTS = ["If this hotel", "In smoke and", "At check-in before", "read the evacuation",
  "Find the two", "Then count the", "Those counted doors", "Also find the",
  "Choose hotels with", "Now the alarm", "Never take the", "Before opening your",
  "If it feels", "If the hallway", "The freshest air", "If both routes",
  "Seal the cracks", "Signal at the", "Two exits", "Do you check"].map(seqF);
export const BOUNDS = [0, ...STARTS.slice(1).map((f) => Math.max(1, f - 5)), FRAMES];
const NSC = 20;
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < NSC; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };
const ease = (q: number) => q * q * (3 - 2 * q);

const heroStyle: Style3 = {
  stripeA: "#2563eb", stripeB: "#1d4ed8", bandana: "#b91c1c", dots: "#ffffff",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  hat: null, // topi nahi, safar wala
  hair: { color: "#5b3a1e", theta: 0.9, amp: 0.045, spikes: 5, tufts: 2, vol: 0.07 }, // saaf bhoore baal
  clothes: [
    { t: "plain", color: "#2563eb" },              // neeli travel jacket
    { t: "band", s0: 0.3, s1: 0.37, color: "#ffffff" },
    { t: "band", s0: 0.55, s1: 0.6, color: "#facc15" },
    { t: "band", s0: 0.86, s1: 0.96, color: "#1e40af" },
  ],
};

function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// gehra neela hotel corridor: darwaze, kamra plates, laal EXIT sign — purple nahi
const wallTex = tex(1024, 1024, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 1024);
  gr.addColorStop(0, "#172f4d"); gr.addColorStop(0.55, "#1e3a5f"); gr.addColorStop(1, "#274b73");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = "#0f2238"; g.fillRect(0, 0, 1024, 120); // chhat patti
  for (const x of [40, 300, 560, 820]) { // corridor darwaze peeche
    g.fillStyle = "#7c4a21"; g.beginPath(); g.roundRect(x, 420, 165, 440, 12); g.fill();
    g.fillStyle = "#96602c"; g.beginPath(); g.roundRect(x + 18, 448, 129, 384, 9); g.fill();
    g.fillStyle = "#facc15"; g.beginPath(); g.arc(x + 132, 650, 11, 0, 7); g.fill();
    g.fillStyle = "#fef3c7"; g.beginPath(); g.roundRect(x + 38, 362, 90, 42, 8); g.fill(); // kamra number plate
  }
  g.fillStyle = "#b91c1c"; g.beginPath(); g.roundRect(412, 140, 200, 76, 12); g.fill(); // laal exit sign door
  g.fillStyle = "#ffffff"; g.textAlign = "center"; g.font = "900 52px Arial"; g.fillText("EXIT", 512, 196);
  g.fillStyle = "rgba(250,204,21,0.85)"; g.fillRect(0, 872, 1024, 16); // carpet kinara sunehra
});
const floorTex = tex(1024, 512, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, "#7f1d1d"); gr.addColorStop(0.55, "#991b1b"); gr.addColorStop(1, "#7f1d1d");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
  g.strokeStyle = "rgba(250,204,21,0.5)"; g.lineWidth = 8;
  for (let y = 60; y < 512; y += 110) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }
  for (let i = 0; i < 14; i++) { g.fillStyle = "rgba(254,243,199,0.35)";
    g.beginPath(); g.arc((i * 173) % 1024, 40 + (i % 5) * 104, 15, 0, 7); g.fill(); }
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(2, 1);
const chipTex = (lines: string[], accent = "#fde047") => tex(640, 320, (g) => {
  g.clearRect(0, 0, 640, 320);
  g.beginPath(); g.roundRect(14, 14, 612, 292, 46);
  g.fillStyle = "rgba(15,34,56,0.97)"; g.fill();
  g.lineWidth = 12; g.strokeStyle = "#fbbf24"; g.stroke();
  g.textAlign = "center";
  const n = lines.length;
  lines.forEach((ln, i) => {
    const size = ln.length > 19 ? 40 : ln.length > 17 ? 44 : ln.length > 14 ? 52 : ln.length > 11 ? 62 : ln.length > 8 ? 76 : 100;
    g.font = `900 ${size}px Arial`;
    g.fillStyle = i === 0 ? accent : "#ffffff";
    g.fillText(ln, 320, 160 + (i - (n - 1) / 2) * (n > 2 ? 84 : 100) + size * 0.36);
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
const board = (B: Builder) => B.box(1.7, 2.2, 0.12, M("#dbeafe", 0.6), 0, 1.62, 0, 0.08);
function arrow(B: Builder, x: number, y: number, z: number, rotZ: number, color: string, s = 1) {
  B.box(0.72 * s, 0.2 * s, 0.08, EM(color, 1.05), x, y, z, 0.04, [0, 0, rotZ]);
  const hx = x + Math.cos(rotZ) * 0.48 * s, hy = y + Math.sin(rotZ) * 0.48 * s;
  B.box(0.34 * s, 0.34 * s, 0.08, EM(color, 1.05), hx, hy, z, 0.03, [0, 0, rotZ + Math.PI / 4]);
}
function numSign(txt: string, w: number, bg = "#451a03", fg = "#ffffff") {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w),
    new THREE.MeshBasicMaterial({ map: tex(320, 320, (g) => {
      g.fillStyle = bg; g.beginPath(); g.roundRect(10, 10, 300, 300, 52); g.fill();
      g.lineWidth = 14; g.strokeStyle = "#fbbf24"; g.stroke();
      g.fillStyle = fg; g.textAlign = "center"; g.font = `900 ${txt.length >= 6 ? 76 : txt.length > 2 ? 118 : txt.length > 1 ? 170 : 220}px Arial`;
      g.fillText(txt, 160, 238);
    }), transparent: true, depthWrite: false }));
  m.userData.noInk = true; m.renderOrder = 6;
  return m;
}
function slash(B: Builder, x: number, y: number, z: number, s = 1) { // laal kata nishan
  B.box(0.95 * s, 0.14 * s, 0.07, EM("#dc2626", 1.15), x, y, z, 0.03, [0, 0, -0.6]);
}
function smellWaves(B: Builder, x: number, y: number, z: number, color = "#84cc16") {
  for (let i = 0; i < 3; i++)
    B.ball(0.13, EM(color, 0.95), x + (i - 1) * 0.3, y + Math.abs(i - 1) * -0.08 + 0.1, z, [0.65, 1.7, 0.5]);
}
function switchPlate(B: Builder, x: number, y: number, z: number, s = 1, on = false) {
  B.box(0.62 * s, 0.95 * s, 0.14, M("#f8fafc", 0.5), x, y, z, 0.08 * s);
  B.box(0.3 * s, 0.48 * s, 0.16, M(on ? "#facc15" : "#cbd5e1", 0.5), x, y, z + 0.1, 0.05 * s, [on ? -0.35 : 0.35, 0, 0]);
  B.ball(0.05 * s, M("#64748b", 0.5), x, y + 0.38 * s, z + 0.1);
  B.ball(0.05 * s, M("#64748b", 0.5), x, y - 0.38 * s, z + 0.1);
}
function phoneProp(B: Builder, x: number, y: number, z: number, s = 1, screen = "#e0f2fe") {
  B.box(0.66 * s, 1.28 * s, 0.15, M("#111827", 0.55), x, y, z, 0.12 * s);
  B.box(0.52 * s, 1.08 * s, 0.06, EM(screen, 0.9), x, y, z + 0.1, 0.07 * s);
}
function doorProp(B: Builder, x: number, y: number, z: number, s = 1, open = false) {
  B.box(0.95 * s, 1.9 * s, 0.16, M("#92400e", 0.7), x, y, z, 0.06);
  B.box(0.78 * s, 1.7 * s, 0.1, M(open ? "#14532d" : "#b45309", 0.7), x, y, z + 0.08, 0.05);
  B.ball(0.09 * s, EM("#facc15", 0.9), x + 0.3 * s, y, z + 0.18);
}
function houseProp(B: Builder, x: number, y: number, z: number, s = 1) {
  B.box(1.05 * s, 0.85 * s, 0.4, M("#fecaca", 0.8), x, y, z, 0.05);
  B.box(1.25 * s, 0.5 * s, 0.46, M("#b91c1c", 0.75), x, y + 0.62 * s, z, 0.05, [0, 0, 0.0]);
  B.box(0.34 * s, 0.55 * s, 0.08, M("#92400e", 0.7), x, y - 0.14 * s, z + 0.22, 0.04);
  B.box(0.26 * s, 0.26 * s, 0.08, EM("#fde68a", 1.0), x - 0.34 * s, y + 0.14 * s, z + 0.22, 0.03);
  B.box(0.26 * s, 0.26 * s, 0.08, EM("#fde68a", 1.0), x + 0.34 * s, y + 0.14 * s, z + 0.22, 0.03);
}


/* ---------- props FAR RIGHT bare saaf ---------- */
function exitSign(B: Builder, x: number, y: number, z: number, s = 1, dim = false) {
  B.box(1.05 * s, 0.44 * s, 0.14, dim ? M("#7f1d1d", 0.7) : EM("#dc2626", 1.15), x, y, z, 0.06 * s);
  B.box(0.92 * s, 0.32 * s, 0.06, dim ? M("#991b1b", 0.7) : EM("#ef4444", 1.25), x, y, z + 0.08, 0.04 * s);
}
function exitText(g: THREE.Group, x: number, y: number, z: number, w: number, dim = false) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.34),
    new THREE.MeshBasicMaterial({ map: tex(512, 176, (c) => {
      c.clearRect(0, 0, 512, 176); c.textAlign = "center"; c.font = "900 118px Arial";
      c.fillStyle = dim ? "rgba(254,202,202,0.55)" : "#ffffff"; c.fillText("EXIT", 256, 132);
    }), transparent: true, depthWrite: false }));
  m.userData.noInk = true; m.renderOrder = 6; m.position.set(x, y, z); g.add(m);
}
function smoke(B: Builder, x: number, y: number, z: number, n = 5, col = "#94a3b8") {
  for (let i = 0; i < n; i++)
    B.ball(0.24 + (i % 3) * 0.07, M(col, 0.95), x + (i - (n - 1) / 2) * 0.34, y + ((i * 37) % 3 - 1) * 0.13, z, [1.25, 0.8, 0.6]);
}
function flames(B: Builder, x: number, y: number, z: number, s = 1) {
  for (let i = -1; i <= 1; i++) {
    B.ball(0.2 * s, EM("#f97316", 1.25), x + i * 0.3 * s, y, z, [0.8, 1.5, 0.6]);
    B.ball(0.12 * s, EM("#facc15", 1.35), x + i * 0.3 * s, y - 0.05 * s, z + 0.06, [0.75, 1.4, 0.55]);
  }
}
function suitcase(B: Builder, x: number, y: number, z: number, s = 1) {
  B.box(0.72 * s, 0.95 * s, 0.3, M("#b45309", 0.65), x, y, z, 0.09 * s);
  B.box(0.72 * s, 0.14 * s, 0.34, M("#78350f", 0.65), x, y + 0.18 * s, z, 0.04);
  B.box(0.72 * s, 0.14 * s, 0.34, M("#78350f", 0.65), x, y - 0.22 * s, z, 0.04);
  B.cyl(0.04 * s, 0.4 * s, M("#334155", 0.5), x - 0.14 * s, y + 0.66 * s, z, [0, 0, 0], 10);
  B.cyl(0.04 * s, 0.4 * s, M("#334155", 0.5), x + 0.14 * s, y + 0.66 * s, z, [0, 0, 0], 10);
  B.box(0.4 * s, 0.08 * s, 0.1, M("#111827", 0.55), x, y + 0.88 * s, z, 0.03);
}
function clockProp(B: Builder, x: number, y: number, z: number, s = 1) {
  B.cyl(0.46 * s, 0.12, M("#f8fafc", 0.5), x, y, z, [Math.PI / 2, 0, 0], 32);
  B.cyl(0.5 * s, 0.08, M("#1e3a5f", 0.55), x, y, z - 0.04, [Math.PI / 2, 0, 0], 32);
}
function clockHands(g: THREE.Group, x: number, y: number, z: number, w: number, txt: string) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w),
    new THREE.MeshBasicMaterial({ map: tex(320, 320, (c) => {
      c.clearRect(0, 0, 320, 320); c.strokeStyle = "#1e3a5f"; c.lineCap = "round";
      c.lineWidth = 20; c.beginPath(); c.moveTo(160, 160); c.lineTo(160, 62); c.stroke();
      c.lineWidth = 26; c.beginPath(); c.moveTo(160, 160); c.lineTo(228, 196); c.stroke();
      c.fillStyle = "#dc2626"; c.beginPath(); c.arc(160, 160, 17, 0, 7); c.fill();
      c.fillStyle = "#1e3a5f"; c.textAlign = "center"; c.font = "900 44px Arial"; c.fillText(txt, 160, 272);
    }), transparent: true, depthWrite: false }));
  m.userData.noInk = true; m.renderOrder = 6; m.position.set(x, y, z); g.add(m);
}
function buildHook() { // dhuwan bhara corridor, exit sign dhundla, aag kinare
  const g = new THREE.Group(); const B = new Builder(); board(B);
  exitSign(B, 0.1, 2.62, 0.3, 1.05, true);
  smoke(B, 0.05, 2.15, 0.42, 5);
  smoke(B, -0.1, 1.72, 0.46, 4, "#64748b");
  doorProp(B, -0.52, 1.28, 0.2, 0.62);
  flames(B, 0.58, 1.18, 0.36, 0.95);
  g.add(B.done()); exitText(g, 0.1, 2.62, 0.48, 0.95, true); return g;
}
function buildVanish() { // sign dhuwan mein gayab
  const g = new THREE.Group(); const B = new Builder(); board(B);
  exitSign(B, 0, 2.45, 0.26, 1.15, true);
  smoke(B, 0, 2.45, 0.5, 6, "#475569");
  smoke(B, 0, 1.95, 0.52, 5, "#64748b");
  smoke(B, 0, 1.45, 0.5, 5, "#94a3b8");
  B.ball(0.2, M("#ffffff", 0.6), 0.5, 1.02, 0.4, [1.35, 0.75, 0.6]); // aankh dhundli
  B.ball(0.09, M("#111827", 0.5), 0.5, 1.02, 0.52);
  slash(B, 0.5, 1.02, 0.58, 0.7);
  g.add(B.done()); exitText(g, 0, 2.45, 0.44, 1.0, true); return g;
}
function buildCheckIn() { // check-in: bara band suitcase aage, desk+bell+key card — unpack se pehle
  const g = new THREE.Group(); const B = new Builder(); board(B);
  doorProp(B, -0.52, 2.3, 0.2, 0.55, true); // kamray ka darwaza peeche oopar
  suitcase(B, -0.42, 1.1, 0.44, 1.05); // band suitcase bara saaf, abhi khula nahi
  B.box(0.95, 0.16, 0.42, M("#7c4a21", 0.65), 0.38, 1.58, 0.36, 0.05); // check-in desk oopar
  B.box(0.82, 0.85, 0.34, M("#96602c", 0.7), 0.38, 1.08, 0.32, 0.05); // desk jism farsh tak
  B.ball(0.2, EM("#facc15", 1.0), 0.1, 1.82, 0.48, [1.15, 0.72, 0.8]); // desk bell
  B.cyl(0.14, 0.07, M("#334155", 0.5), 0.1, 1.68, 0.48, [0, 0, 0], 18);
  B.box(0.5, 0.32, 0.06, EM("#38bdf8", 0.95), 0.55, 1.95, 0.5, 0.04, [0, 0, -0.15]); // key card
  g.add(B.done());
  const n = numSign("KEY", 0.44, "#075985", "#bae6fd"); n.position.set(0.5, 2.52, 0.46); g.add(n); return g;
}
function buildPlan() { // darwaze par evacuation plan, do raaste
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.box(1.25, 1.6, 0.12, M("#fef3c7", 0.6), 0, 1.95, 0.3, 0.05); // plan kagaz
  B.box(1.05, 0.16, 0.06, EM("#dc2626", 0.95), 0, 2.6, 0.4, 0.03); // sir-khata patti
  B.box(0.14, 1.0, 0.06, M("#1e3a5f", 0.6), 0, 1.95, 0.4, 0.02); // corridor
  B.box(0.85, 0.13, 0.06, EM("#16a34a", 1.05), -0.05, 2.28, 0.42, 0.02); // raasta 1
  B.box(0.85, 0.13, 0.06, EM("#f59e0b", 1.05), 0.05, 1.62, 0.42, 0.02); // raasta 2
  B.ball(0.13, EM("#2563eb", 1.1), 0, 1.95, 0.46); // tum yahan
  exitSign(B, -0.55, 2.28, 0.4, 0.42); exitSign(B, 0.55, 1.62, 0.4, 0.42);
  g.add(B.done());
  const n = numSign("YOU", 0.5, "#1e3a5f", "#bfdbfe"); n.position.set(0, 1.12, 0.44); g.add(n); return g;
}
function buildTwoExits() { // DO bare exit dono taraf, ek nahi
  const g = new THREE.Group(); const B = new Builder(); board(B);
  exitSign(B, -0.48, 2.5, 0.3, 0.92); exitSign(B, 0.48, 2.5, 0.3, 0.92);
  arrow(B, -0.42, 1.95, 0.44, Math.PI, "#16a34a", 0.9);
  arrow(B, 0.42, 1.95, 0.44, 0, "#16a34a", 0.9);
  doorProp(B, -0.5, 1.3, 0.2, 0.58, true); doorProp(B, 0.5, 1.3, 0.2, 0.58, true);
  g.add(B.done()); exitText(g, -0.48, 2.5, 0.48, 0.82); exitText(g, 0.48, 2.5, 0.48, 0.82);
  const n = numSign("2", 0.56, "#14532d", "#bbf7d0"); n.position.set(0, 1.32, 0.5); g.add(n); return g;
}
function buildCountDoors() { // corridor darwaze number ke sath ginay
  const g = new THREE.Group(); const B = new Builder(); board(B);
  for (let i = 0; i < 3; i++) doorProp(B, -0.56 + i * 0.56, 1.95, 0.2, 0.72, i === 2);
  arrow(B, 0.1, 1.18, 0.46, 0, "#16a34a", 1.0);
  exitSign(B, 0.56, 2.78, 0.3, 0.55);
  g.add(B.done()); exitText(g, 0.56, 2.78, 0.46, 0.5);
  ["1", "2", "3"].forEach((t, i) => { const n = numSign(t, 0.42, "#1e3a5f", "#bfdbfe");
    n.position.set(-0.56 + i * 0.56, 2.62, 0.44); g.add(n); }); return g;
}
function buildHandWall() { // andhere mein haath deewar par darwaze mehsoos
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.box(1.5, 2.0, 0.1, M("#0f2238", 0.85), 0, 1.85, 0.22, 0.05); // andheri deewar
  for (let i = 0; i < 3; i++) B.box(0.34, 1.35, 0.08, M("#274b73", 0.8), -0.5 + i * 0.5, 1.8, 0.3, 0.04);
  B.ball(0.24, M("#FFD9B3", 0.7), 0.18, 2.15, 0.48, [1.15, 0.85, 0.55]); // haath deewar par
  for (let i = 0; i < 4; i++) B.cyl(0.045, 0.34, M("#FFD9B3", 0.7), 0.02 + i * 0.11, 2.42, 0.48, [0, 0, 0.15], 8);
  arrow(B, 0.15, 1.15, 0.46, 0, "#facc15", 0.95);
  g.add(B.done());
  ["1", "2", "3"].forEach((t, i) => { const n = numSign(t, 0.4, "#713f12", "#fde68a");
    n.position.set(-0.5 + i * 0.5, 2.72, 0.42); g.add(n); }); return g;
}
function buildAlarmSpot() { // floor ka fire alarm pehle se dekha
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.box(0.62, 0.85, 0.2, EM("#dc2626", 1.05), -0.25, 2.1, 0.32, 0.08); // pull station
  B.box(0.4, 0.18, 0.08, M("#ffffff", 0.55), -0.25, 2.32, 0.44, 0.03);
  B.box(0.34, 0.3, 0.1, M("#7f1d1d", 0.6), -0.25, 1.92, 0.46, 0.04); // handle
  B.cyl(0.3, 0.16, EM("#ef4444", 1.2), 0.52, 2.55, 0.36, [Math.PI / 2, 0, 0], 24); // ghanti alarm
  for (let i = 0; i < 3; i++)
    B.ball(0.09, EM("#facc15", 1.1), 0.52, 2.98 + i * 0.02, 0.44, [1.7 + i * 0.6, 0.42, 0.5]);
  arrow(B, 0.3, 1.35, 0.46, 0.6, "#16a34a", 0.9);
  g.add(B.done());
  const n = numSign("FIRE", 0.62, "#7f1d1d", "#fecaca"); n.position.set(-0.25, 1.28, 0.44); g.add(n); return g;
}
function buildSprinkler() { // smoke alarm + sprinkler chhat par
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.box(1.5, 0.18, 0.3, M("#e2e8f0", 0.7), 0, 2.82, 0.3, 0.04); // chhat
  B.cyl(0.34, 0.18, M("#f8fafc", 0.55), -0.45, 2.6, 0.36, [0, 0, 0], 28); // smoke alarm
  B.ball(0.09, EM("#dc2626", 1.3), -0.45, 2.48, 0.44);
  B.cyl(0.06, 0.4, M("#94a3b8", 0.45), 0.45, 2.58, 0.36, [0, 0, 0], 12); // sprinkler pipe
  B.cyl(0.2, 0.08, EM("#f59e0b", 0.95), 0.45, 2.36, 0.4, [0, 0, 0], 20);
  for (let i = 0; i < 9; i++) // paani ki boondein
    B.ball(0.055, EM("#38bdf8", 1.1), 0.45 + ((i % 3) - 1) * 0.26, 2.05 - Math.floor(i / 3) * 0.3, 0.44, [0.7, 1.5, 0.6]);
  flames(B, -0.45, 1.25, 0.36, 0.8); slash(B, -0.45, 1.3, 0.56, 0.85);
  g.add(B.done());
  const n = numSign("✓", 0.5, "#14532d", "#bbf7d0"); n.position.set(0.55, 1.28, 0.44); g.add(n); return g;
}
function build3am() { // raat 3 baje alarm, bistar se jagna
  const g = new THREE.Group(); const B = new Builder(); board(B);
  clockProp(B, 0.42, 2.5, 0.3, 0.95);
  B.box(1.35, 0.32, 0.4, M("#f8fafc", 0.75), -0.05, 1.28, 0.3, 0.08); // bistar
  B.box(1.35, 0.2, 0.44, M("#2563eb", 0.8), -0.05, 1.48, 0.32, 0.07); // kambal
  B.box(0.5, 0.18, 0.4, M("#ffffff", 0.75), -0.5, 1.62, 0.34, 0.07); // takiya
  B.cyl(0.26, 0.14, EM("#dc2626", 1.25), -0.58, 2.55, 0.36, [Math.PI / 2, 0, 0], 24); // alarm ghanti
  for (let i = 0; i < 3; i++)
    B.ball(0.09, EM("#facc15", 1.15), -0.58, 2.92, 0.44, [1.6 + i * 0.55, 0.42, 0.5]);
  g.add(B.done()); clockHands(g, 0.42, 2.5, 0.44, 0.84, "3 AM"); return g;
}
function buildStairs() { // lift KATI, seedhiyan hari
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.box(0.72, 1.5, 0.16, M("#94a3b8", 0.5), -0.48, 2.05, 0.26, 0.05); // lift darwaze
  B.box(0.06, 1.5, 0.06, M("#475569", 0.5), -0.48, 2.05, 0.36, 0.02);
  slash(B, -0.48, 2.05, 0.5, 1.1);
  for (let i = 0; i < 4; i++) B.box(0.62, 0.16, 0.3, M("#16a34a", 0.7), 0.32 + i * 0.1, 1.35 + i * 0.34, 0.32, 0.04); // seedhiyan
  arrow(B, 0.42, 2.78, 0.46, 0.7, "#16a34a", 0.85);
  g.add(B.done());
  const n = numSign("LIFT", 0.56, "#7f1d1d", "#fecaca"); n.position.set(-0.48, 1.12, 0.44); g.add(n); return g;
}
function buildTouchDoor(hot: boolean) { // darwaza peeche walay haath se / garam kata
  const g = new THREE.Group(); const B = new Builder(); board(B);
  doorProp(B, -0.18, 1.9, 0.2, 1.05);
  if (hot) { flames(B, 0.55, 2.45, 0.36, 0.9); flames(B, 0.6, 1.55, 0.36, 0.75);
    slash(B, -0.18, 1.9, 0.52, 1.15); }
  else { B.ball(0.26, M("#FFD9B3", 0.7), 0.42, 2.2, 0.5, [0.75, 1.2, 0.55]); // haath ki peeth
    for (let i = 0; i < 3; i++) B.ball(0.1, EM("#f59e0b", 1.05), 0.1, 2.55 - i * 0.34, 0.5, [1.5, 0.45, 0.5]); }
  g.add(B.done());
  const n = numSign(hot ? "HOT!" : "BACK", 0.58, hot ? "#7f1d1d" : "#713f12", hot ? "#fecaca" : "#fde68a");
  n.position.set(0.52, 1.05, 0.44); g.add(n); return g;
}
function buildStayLow() { // dhuwan oopar, saaf hawa neeche
  const g = new THREE.Group(); const B = new Builder(); board(B);
  smoke(B, 0, 2.62, 0.42, 5, "#475569"); smoke(B, 0, 2.28, 0.46, 5, "#64748b");
  B.box(1.5, 0.42, 0.2, EM("#bae6fd", 0.75), 0, 1.32, 0.34, 0.08); // saaf hawa teh farsh qareeb
  arrow(B, 0.15, 1.32, 0.52, 0, "#0284c7", 0.95);
  exitSign(B, 0.5, 1.85, 0.3, 0.55);
  g.add(B.done()); exitText(g, 0.5, 1.85, 0.46, 0.5);
  const n = numSign("LOW", 0.56, "#075985", "#bae6fd"); n.position.set(-0.52, 1.82, 0.44); g.add(n); return g;
}
function buildBlocked() { // dono raaste band, kamray ka darwaza band
  const g = new THREE.Group(); const B = new Builder(); board(B);
  exitSign(B, -0.5, 2.62, 0.3, 0.8, true); exitSign(B, 0.5, 2.62, 0.3, 0.8, true);
  smoke(B, -0.5, 2.2, 0.46, 3, "#475569"); smoke(B, 0.5, 2.2, 0.46, 3, "#475569");
  flames(B, -0.52, 1.62, 0.38, 0.8); flames(B, 0.52, 1.62, 0.38, 0.8);
  doorProp(B, 0, 1.32, 0.24, 0.78);
  g.add(B.done()); exitText(g, -0.5, 2.62, 0.46, 0.72, true); exitText(g, 0.5, 2.62, 0.46, 0.72, true); return g;
}
function buildTowel911() { // geela towel dararon mein + phone 911
  const g = new THREE.Group(); const B = new Builder(); board(B);
  doorProp(B, -0.45, 2.05, 0.2, 0.95);
  B.cyl(0.13, 0.95, M("#38bdf8", 0.75), -0.45, 1.18, 0.44, [0, 0, Math.PI / 2], 14); // geela towel neeche darar
  for (let i = 0; i < 4; i++) B.ball(0.05, EM("#0284c7", 1.1), -0.75 + i * 0.2, 0.98, 0.48, [0.7, 1.5, 0.6]);
  phoneProp(B, 0.5, 1.95, 0.3, 1.1, "#dcfce7");
  g.add(B.done());
  const n = numSign("911", 0.68, "#14532d", "#bbf7d0"); n.position.set(0.5, 2.08, 0.52); g.add(n);
  const r = numSign("RM 412", 0.6, "#1e3a5f", "#bfdbfe"); r.position.set(0.48, 1.08, 0.44); g.add(r); return g;
}
function buildWindow() { // khirki se ishara, responders neeche
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.box(0.95, 1.35, 0.14, EM("#bae6fd", 0.8), -0.3, 2.25, 0.28, 0.06); // khirki
  B.box(0.95, 0.09, 0.08, M("#f8fafc", 0.6), -0.3, 2.25, 0.38, 0.03);
  B.box(0.09, 1.35, 0.08, M("#f8fafc", 0.6), -0.3, 2.25, 0.38, 0.03);
  B.box(0.55, 0.4, 0.07, EM("#f8fafc", 1.05), 0.45, 2.62, 0.46, 0.04, [0, 0, 0.35]); // kapda lehrata
  B.box(0.9, 0.36, 0.36, EM("#dc2626", 0.95), 0.25, 1.25, 0.34, 0.08); // fire truck neeche
  B.box(0.4, 0.3, 0.34, EM("#ef4444", 0.95), 0.78, 1.42, 0.34, 0.07);
  for (const dx of [-0.05, 0.55]) B.cyl(0.13, 0.12, M("#111827", 0.8), dx, 1.02, 0.5, [Math.PI / 2, 0, 0], 16);
  B.ball(0.1, EM("#38bdf8", 1.3), 0.78, 1.68, 0.44); // siren roshni
  arrow(B, 0.45, 1.95, 0.46, -Math.PI / 2, "#16a34a", 0.8);
  g.add(B.done()); return g;
}
function buildRecap() { // do exit / ginay darwaze / seedhiyan
  const g = new THREE.Group(); const B = new Builder(); board(B);
  exitSign(B, -0.48, 2.55, 0.3, 0.8); exitSign(B, 0.48, 2.55, 0.3, 0.8);
  for (let i = 0; i < 3; i++) doorProp(B, -0.5 + i * 0.5, 1.75, 0.2, 0.6, i === 2);
  for (let i = 0; i < 3; i++) B.box(0.5, 0.14, 0.28, M("#16a34a", 0.7), -0.35 + i * 0.3, 1.02 + i * 0.2, 0.34, 0.04);
  slash(B, 0.55, 1.25, 0.5, 0.7); // lift kata chhota
  g.add(B.done()); exitText(g, -0.48, 2.55, 0.46, 0.72); exitText(g, 0.48, 2.55, 0.46, 0.72);
  ["1", "2", "3"].forEach((t, i) => { const n = numSign(t, 0.36, "#1e3a5f", "#bfdbfe");
    n.position.set(-0.5 + i * 0.5, 2.18, 0.42); g.add(n); }); return g;
}
function buildShare() { // hotel + suitcase + share teer
  const g = new THREE.Group(); const B = new Builder(); board(B);
  B.box(0.95, 1.7, 0.36, M("#1e3a5f", 0.75), -0.35, 2.0, 0.28, 0.06); // hotel imarat
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++)
    B.box(0.18, 0.22, 0.06, EM("#fde68a", 1.0), -0.62 + c * 0.27, 1.45 + r * 0.36, 0.48, 0.02);
  exitSign(B, -0.35, 3.0, 0.32, 0.62);
  suitcase(B, 0.52, 1.45, 0.32, 0.9);
  arrow(B, 0.45, 2.5, 0.46, 0.5, "#16a34a", 0.9);
  g.add(B.done()); exitText(g, -0.35, 3.0, 0.48, 0.56); return g;
}

const F_ = (p: Partial<Face>): Face => ({ eyes: "O", mouth: "line", brows: { ang: 0.05, height: 0.01 }, ...p });
const panic = F_({ mouth: "o", mouthOpen: 0.9, brows: { ang: -0.32, height: 0.09 } });
const smile = F_({ mouth: "smile", mouthOpen: 0.7, brows: { ang: 0.1, height: 0.03 } });
const stern = F_({ mouth: "teeth", brows: { ang: 0.34, height: -0.02 } });
const calm = F_({ mouth: "smile", mouthOpen: 0.35, brows: { ang: 0.06, height: 0.02 } });
const sleepy = F_({ mouth: "o", mouthOpen: 0.45, brows: { ang: -0.08, height: -0.03 } });
const standFeet = { footR: { p: [-0.35, -1.18, 0.08] as V3, heading: 0 }, footL: { p: [0.35, -1.18, 0.08] as V3, heading: 0 } };
// hero poses har beat: subject wahi jis ki VO baat kare
const HPOSES: Partial<Pose3>[] = [
  { handR: [1.1, 1.95, 0.66], handL: [-0.7, 1.6, 0.62], head: { turn: 0.55, tilt: 0.1 }, face: panic },    // 0 exit dhoondta khaans ta
  { handR: [0.75, 2.15, 0.7], handL: [-0.75, 2.15, 0.7], head: { turn: 0.45, tilt: 0.06 }, face: panic },  // 1 aankhon par haath sign gayab
  { handR: [1.15, 2.0, 0.66], handL: [-0.6, 1.35, 0.62], head: { turn: 0.55, tilt: 0.02 }, face: stern },   // 2 check-in suitcase/darwaza ishara
  { handR: [1.1, 1.85, 0.66], handL: [-0.6, 1.35, 0.62], head: { turn: 0.55, tilt: 0.08 }, face: calm },    // 3 plan par ungli
  { handR: [1.2, 2.0, 0.66], handL: [-1.0, 2.0, 0.62], head: { turn: 0.4, tilt: 0.02 }, face: stern },      // 4 dono taraf ishara DO exit
  { handR: [1.15, 1.9, 0.66], handL: [-0.6, 1.35, 0.62], head: { turn: 0.55, tilt: 0.04 }, face: calm },    // 5 darwaze gin ta
  { handR: [1.2, 1.85, 0.7], handL: [-0.55, 1.4, 0.62], head: { turn: 0.6, tilt: 0.06 }, face: stern },     // 6 haath deewar par sarakta
  { handR: [1.1, 1.95, 0.66], handL: [-0.6, 1.35, 0.62], head: { turn: 0.55, tilt: 0.02 }, face: calm },    // 7 alarm jagah ishara chhoota nahi
  { handR: [1.05, 2.15, 0.66], handL: [-0.65, 1.4, 0.62], head: { turn: 0.45, tilt: -0.08 }, face: smile }, // 8 chhat ki taraf sar oopar
  { handR: [0.8, 2.0, 0.7], handL: [-0.8, 2.0, 0.7], head: { turn: 0.4, tilt: 0.05 }, face: panic },         // 9 alarm jag gaya
  { handR: [1.15, 1.9, 0.66], handL: [-0.85, 1.7, 0.62], head: { turn: 0.55, tilt: 0.02 }, face: stern },   // 10 lift mana seedhiyan ishara
  { handR: [1.15, 1.95, 0.7], handL: [-0.55, 1.4, 0.62], head: { turn: 0.6, tilt: 0.05 }, face: stern },    // 11 haath ki peeth darwaze par
  { handR: [0.75, 1.8, 0.7], handL: [-0.75, 1.8, 0.7], head: { turn: 0.45, tilt: 0.04 }, face: panic },      // 12 garam peeche hatta sar mana
  { handR: [1.1, 1.55, 0.66], handL: [-0.6, 1.25, 0.62], head: { turn: 0.55, tilt: 0.12 }, face: stern },   // 13 jhuka hua chalta
  { handR: [1.05, 1.4, 0.66], handL: [-0.6, 1.15, 0.62], head: { turn: 0.5, tilt: 0.14 }, face: calm },     // 14 rengta farsh qareeb
  { handR: [1.0, 1.85, 0.66], handL: [-0.6, 1.35, 0.62], head: { turn: 0.5, tilt: 0.04 }, face: panic },    // 15 darwaza band karta
  { handR: [0.62, 1.78, 0.74], handL: [-0.7, 1.3, 0.66], head: { turn: 0.45, tilt: 0.05 }, face: stern },   // 16 towel dabata phone kaan par
  { handR: [1.15, 2.2, 0.66], handL: [-0.6, 1.4, 0.62], head: { turn: 0.5, tilt: -0.04 }, face: panic },    // 17 khirki ishara baazu hilata
  { handR: [1.1, 1.95, 0.66], handL: [-0.65, 1.35, 0.62], head: { turn: 0.5, tilt: 0.02 }, face: smile },   // 18 recap gin kar ishara
  { handR: [1.05, 2.0, 0.66], handL: [-0.6, 1.4, 0.62], head: { turn: 0.3, tilt: 0.02 }, face: smile },     // 19 comment/share ishara
];
const BLINKS = [115, 208, 304, 397, 495, 592, 696, 771, 868, 956, 1042, 1128, 1215, 1302, 1399, 1478, 1588, 1671, 1746, 1847, 1948, 2055, 2147, 2232, 2321, 2425, 2517, 2623]; // natural blink every 2.5-3.8s (Ali 26 Dec)
function heroPose(sc: number, F: number): Pose3 {
  const t = F / FPS, q = sceneQ(F);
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
  if (sc === 0 || sc === 9) { pose.hips[0] += Math.sin(t * 5.2) * 0.04; pose.handR[1] += Math.sin(F * 3.4) * 0.06; } // khaansi/jhatka
  if (sc === 1) { pose.handR[0] += Math.sin(F * 2.8) * 0.1; pose.handL[0] -= Math.sin(F * 2.8) * 0.1; } // dhuwan hatata
  if (sc === 2 || sc === 4 || sc === 5 || sc === 18) { pose.handR[1] += Math.sin(t * 4.4) * 0.09; } // gin kar ishara
  if (sc === 3 || sc === 6) { pose.handR[0] += Math.sin(t * 2.4) * 0.16; } // ungli/haath sarakta
  if (sc === 10) { pose.hips[0] += Math.sin(t * 4.6) * 0.045; pose.handR[0] += Math.sin(F * 3.2) * 0.12; } // seedhiyon taraf
  if (sc === 11) { pose.handR[0] += ease(Math.min(1, q * 1.8)) * 0.14; } // haath darwaze tak
  if (sc === 12) { pose.hips[0] -= ease(Math.min(1, q * 2)) * 0.07;
    if (pose.head) pose.head.turn = (pose.head.turn ?? 0) + Math.sin(F * 1.8) * 0.13; } // peeche sar mana
  if (sc === 13 || sc === 14) { pose.lean = [0.32, 0]; pose.hips[1] -= 0.14; pose.hips[0] += Math.sin(t * 3.8) * 0.04; } // jhuka/rengta
  if (sc === 16) { pose.handL[1] += Math.abs(Math.sin(F * 2.6)) * 0.1; } // towel dabata
  if (sc === 17) { pose.handR[0] += Math.sin(F * 3.6) * 0.2; } // baazu lehrata
  return pose;
}


/* ---- Background style v4 (Ali PASS 27 Dec): 3 layers, rang-bandiyan,
   converging zameen lakeerein, kata hua foreground prop (Tornado recipe) ---- */
function bgStyleLayer(): THREE.Group {
  const g = new THREE.Group();
  const flat = (w:number,h:number,c:string,x:number,y:number,z:number,rz=0,op=1) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w,h),
      new THREE.MeshBasicMaterial({color:c, transparent:op<1, opacity:op, depthWrite:op>=1}));
    m.position.set(x,y,z); m.rotation.z=rz; m.userData.noInk=true; g.add(m); return m;
  };
  // horizontal rang-bandiyan topic rang par (hotel corridor: laal exit strip, neeli + gehri laal bandiyan; purple nahi)
  flat(28,0.42,"#b91c1c",0,7.95,-3.55);
  flat(28,1.5,"#1d4ed8",0,4.9,-3.56,0,0.2);
  flat(28,0.9,"#7f1d1d",0,2.15,-3.56,0,0.32);
  // converging zameen lakeerein subject/vanishing point ki taraf (laal carpet par sunehri)
  for (const sx of [-2.6,-1.3,0,1.3,2.6]) {
    const len=7.5, ang=Math.atan2(-sx,7.5);
    const m=new THREE.Mesh(new THREE.BoxGeometry(0.07,0.02,len),
      new THREE.MeshBasicMaterial({color:"#fde68a",transparent:true,opacity:0.4,depthWrite:false}));
    m.position.set(sx*0.62,0.015,0.4); m.rotation.y=ang; m.userData.noInk=true; g.add(m);
  }
  // kata hua foreground prop: corridor deewar kinara neeche-left kinare se kata, skirting zameen par, saaya right
  const fg=new THREE.Group(); fg.name="bgFg";
  const wallEdge=new THREE.Mesh(new THREE.BoxGeometry(1.05,4.6,0.16),M("#172f4d",0.75));
  wallEdge.position.set(-2.18,1.95,2.22); fg.add(wallEdge);
  const panel=new THREE.Mesh(new THREE.BoxGeometry(0.72,3.7,0.06),M("#274b73",0.8));
  panel.position.set(-2.24,2.05,2.32); fg.add(panel);
  const trim=new THREE.Mesh(new THREE.BoxGeometry(0.08,4.6,0.2),M("#d97706",0.55));
  trim.position.set(-1.68,1.95,2.24); fg.add(trim);
  const sconce=new THREE.Mesh(new THREE.SphereGeometry(0.13,18,14),EM("#fef3c7",1.1));
  sconce.position.set(-1.84,3.25,2.38); fg.add(sconce);
  const sconceArm=new THREE.Mesh(new THREE.BoxGeometry(0.3,0.07,0.07),M("#92400e",0.6));
  sconceArm.position.set(-1.98,3.12,2.34); fg.add(sconceArm);
  const skirting=new THREE.Mesh(new THREE.BoxGeometry(1.25,0.2,0.42),M("#0f2238",0.8));
  skirting.position.set(-2.12,0.0,2.26); fg.add(skirting);
  const sh=new THREE.Mesh(new THREE.CircleGeometry(1.5,28),
    new THREE.MeshBasicMaterial({color:"#450a0a",transparent:true,opacity:0.32,depthWrite:false}));
  sh.rotation.x=-Math.PI/2; sh.scale.set(1.05,0.2,1); sh.position.set(-1.72,0.02,2.4); sh.userData.noInk=true; fg.add(sh);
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
  const warm = new THREE.PointLight("#fbbf24", 10, 18, 1.7); warm.position.set(2.6, 4.8, 2.6); root.add(warm);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 15), MT(floorTex, 0.95));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -0.02, 1.6); floor.receiveShadow = true; floor.userData.noInk = true; root.add(floor);
  root.add(bgStyleLayer());
  const props: Record<string, THREE.Group> = {
    hook: buildHook(), vanish: buildVanish(), checkin: buildCheckIn(), plan: buildPlan(),
    twoexits: buildTwoExits(), count: buildCountDoors(), handwall: buildHandWall(),
    alarmspot: buildAlarmSpot(), sprinkler: buildSprinkler(), threeam: build3am(),
    stairs: buildStairs(), touch: buildTouchDoor(false), hot: buildTouchDoor(true),
    staylow: buildStayLow(), crawl: buildStayLow(), blocked: buildBlocked(),
    towel: buildTowel911(), window: buildWindow(), recap: buildRecap(), share: buildShare(),
  };
  Object.values(props).forEach((p) => root.add(p));
  const chipAt = (lines2: string[], w: number, accent?: string) => {
    const c = chip(lines2, w, accent); c.position.set(0.1, 5.42, 0.25); root.add(c); return c;
  };
  const chips: Record<string, THREE.Mesh> = {
    vanish: chipAt(["SMOKE HIDES", "THE EXIT SIGN"], 3.6, "#fca5a5"),
    checkin: chipAt(["AT CHECK-IN", "BEFORE YOU UNPACK"], 3.9, "#a3e635"),
    plan: chipAt(["READ THE PLAN", "ON YOUR DOOR"], 3.6, "#a3e635"),
    twoexits: chipAt(["TWO EXITS", "NOT ONE. TWO."], 3.4, "#a3e635"),
    count: chipAt(["COUNT THE DOORS", "TO EACH EXIT"], 3.7, "#a3e635"),
    handwall: chipAt(["COUNTED DOORS", "= YOUR MAP"], 3.6, "#fde047"),
    alarmspot: chipAt(["FIND FLOOR", "FIRE ALARMS"], 3.4, "#fde047"),
    sprinkler: chipAt(["SMOKE ALARM", "+ SPRINKLERS"], 3.6, "#a3e635"),
    threeam: chipAt(["ALARM AT 3 AM", "WHAT NOW?"], 3.5, "#fca5a5"),
    stairs: chipAt(["NEVER THE LIFT", "USE THE STAIRS"], 3.7, "#fca5a5"),
    touch: chipAt(["BACK OF HAND", "ON THE DOOR"], 3.6, "#fde047"),
    hot: chipAt(["HOT DOOR?", "DO NOT OPEN"], 3.4, "#fca5a5"),
    staylow: chipAt(["STAY LOW", "UNDER SMOKE"], 3.4, "#7dd3fc"),
    crawl: chipAt(["FRESHEST AIR", "NEAR THE FLOOR"], 3.7, "#7dd3fc"),
    blocked: chipAt(["BOTH BLOCKED?", "DOOR STAYS SHUT"], 3.8, "#fca5a5"),
    towel: chipAt(["WET TOWEL SEAL", "CALL 911: ROOM NO."], 4.0, "#a3e635"),
    window: chipAt(["SIGNAL AT WINDOW", "FOLLOW RESPONDERS"], 4.1, "#a3e635"),
    recap: chipAt(["TWO EXITS", "COUNTED DOORS", "STAIRS, NEVER LIFT"], 4.0, "#a3e635"),
    share: chipAt(["CHECK EXITS?", "SEND TO A TRAVELER"], 4.0, "#a3e635"),
  };
  const xIcon = icon("x", 1.2); root.add(xIcon);
  const tickIcon = icon("tick", 1.2); root.add(tickIcon);
  const chars = new THREE.Group(); chars.scale.setScalar(D); root.add(chars);
  const PROP_SCENE = ["hook", "vanish", "checkin", "plan", "twoexits", "count", "handwall",
    "alarmspot", "sprinkler", "threeam", "stairs", "touch", "hot", "staylow", "crawl",
    "blocked", "towel", "window", "recap", "share"];
  const apply = (sc: number, F: number) => {
    const t = F / FPS;
    for (const [name, g] of Object.entries(props)) {
      const on = PROP_SCENE[sc] === name;
      g.visible = on;
      if (on) { g.scale.setScalar(1.02); g.position.set(1.42, 0.42, -0.7);
        g.rotation.z = Math.sin(t * 3.4) * 0.025; }
    }
    const show = (c: THREE.Mesh, on: boolean) => { c.visible = on;
      if (on) c.scale.setScalar(0.94 + Math.sin(t * 3.6) * 0.035); };
    show(chips.vanish, sc === 1); show(chips.checkin, sc === 2); show(chips.plan, sc === 3);
    show(chips.twoexits, sc === 4); show(chips.count, sc === 5); show(chips.handwall, sc === 6);
    show(chips.alarmspot, sc === 7); show(chips.sprinkler, sc === 8); show(chips.threeam, sc === 9);
    show(chips.stairs, sc === 10); show(chips.touch, sc === 11); show(chips.hot, sc === 12);
    show(chips.staylow, sc === 13); show(chips.crawl, sc === 14); show(chips.blocked, sc === 15);
    show(chips.towel, sc === 16); show(chips.window, sc === 17); show(chips.recap, sc === 18);
    show(chips.share, sc === 19);
    const xOn = [1, 9, 10, 12, 15].includes(sc), tickOn = [2, 3, 4, 5, 8, 13, 16, 17, 18, 19].includes(sc);
    xIcon.visible = xOn; tickIcon.visible = tickOn;
    const popS = 1 + Math.sin(t * 4.2) * 0.06;
    xIcon.position.set(-1.62, 4.35, -0.6); xIcon.scale.setScalar(popS * 0.82);
    tickIcon.position.set(-1.62, 4.35, -0.6); tickIcon.scale.setScalar(popS * 0.82);
  };
  return {
    root, chars, apply,
    load: async () => { /* neela corridor hi background hai */ },
    update: (sc: number, cam: THREE.PerspectiveCamera) => {
      const e = L.blend("afternoon", "afternoon", 0);
      e.character.color = "#ffffff"; e.character.ambient = "#dbeafe";
      L.light.fit(cam, 40, 26); scene.userData.camera = cam;
      INK.color.set("#0f2238");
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
const PUNCH: [string, number][] = [["fire", 0], ["vanish", 0], ["unpack", 0], ["plan", 0],
  ["Two", 1], ["count", 0], ["map", 0], ["alarms", 0], ["sprinklers", 0], ["alarm", 0],
  ["elevator", 0], ["stairs", 0], ["hot", 0], ["low", 0], ["crawl", 0], ["blocked", 0],
  ["towel", 0], ["window", 0], ["lift", 0], ["hotels", 1]];
const punchAt = (F: number) => { let v = 0; for (const [w, k] of PUNCH) { const d = F - wf(w, k);
  if (d >= 0 && d < 22) v = Math.max(v, Math.sin(Math.min(1, d / 22) * Math.PI) * 2.2); } return v; };
const camAt = (F: number): Cam => {
  const sc = sceneOf(F), q = sceneQ(F), e = ease(q), c = CAMS[sc];
  const pan = (sc % 2 ? -1 : 1) * 0.2;
  let a: V3 = [c.pos[0] + pan, c.pos[1] + 0.14, c.pos[2] + 0.45];
  let b: V3 = [c.pos[0] - pan * 0.6, c.pos[1] - 0.04, c.pos[2] - 0.32];
  if (sc === 0) { a = [0.32, 3.38, 8.25]; b = [-0.12, 3.24, 7.68]; }
  if (sc === 4 || sc === 11) { a = [0.42, 3.3, 8.35]; b = [0.18, 3.18, 7.8]; } // do exit / darwaza par tez push
  const sway = Math.sin(F * 0.09) * 0.034;
  const tgt: V3 = [c.target[0] + Math.sin(F * 0.065) * 0.03, c.target[1] + Math.sin(F * 0.055) * 0.02, c.target[2]];
  return {
    pos: [mix(a[0], b[0], e) + sway, mix(a[1], b[1], e) + Math.sin(F * 0.11) * 0.024, mix(a[2], b[2], e)],
    target: tgt,
    fov: c.fov + mix(1.1, -1.1, e) - punchAt(F),
  };
};
// hero LEFT bara saaf neeli travel jacket mein
const heroAt = (sc: number, F: number): { pos: V3; scale: number; rotZ?: number } => {
  const t = F / FPS, bob = Math.abs(Math.sin(t * 3.4)) * 0.035;
  void sc;
  return { pos: [-1.38, 1.0 + bob, 0.05], scale: 1.72 };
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
    const S = heroAt(sc, F), pose = heroPose(sc, F);
    const wrap = new THREE.Group();
    wrap.position.set(S.pos[0] / D, S.pos[1] / D, S.pos[2] / D);
    wrap.scale.setScalar(S.scale);
    if (S.rotZ) wrap.rotation.z = S.rotZ;
    const localCam = camD.clone().sub(wrap.position).divideScalar(S.scale);
    const env: Env = { cam: [localCam.x, localCam.y, localCam.z], light: [keyD.x, keyD.y, keyD.z],
      shadow: e.character.shadow, shadowStrength: e.character.shadowStrength, shadowLength: e.character.shadowLength };
    const g = buildCharacter(pose, heroStyle, env);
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
        <div style={{ fontSize: 84, whiteSpace: "nowrap" }}>HOTEL FIRE TONIGHT?</div>
        <div style={{ fontSize: 76, whiteSpace: "nowrap" }}><span style={{ color: "#fde047" }}>FIND THE EXIT?</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#1e3a5f" }}>
    <ThreeCanvas width={WIDTH} height={HEIGHT} gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 60, near: 0.05, far: 400 }}>
      <Inner />
    </ThreeCanvas>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 82% 72% at 50% 46%, rgba(0,0,0,0) 58%, rgba(15,34,56,0.4) 100%)", pointerEvents: "none" }} />
    <Hook />
    <Captions />
  </AbsoluteFill>
);

const Root: React.FC = () => (
  <Composition id="ChristmasFilm" component={Film} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);
registerRoot(Root);
