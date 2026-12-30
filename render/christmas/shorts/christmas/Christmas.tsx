// PaperD Films Survival Week 23 · "Anaphylaxis? Use Epinephrine, Not Allergy Pills." slot 2 Jan 22:00 PKT
// MedlinePlus/CDC: epinephrine PEHLE foran, phir 911, ER lazmi chahe behtar ho.
// Antihistamine sirf khujli, anaphylaxis ka ilaaj nahi. Dusri dose device hidayat par.
// Character FINAL lock: gol face + wahi torso, patli kaali lakir tangen/baazu, chhote haath 0.48,
// hero safed shirt + kaala apron LEFT, dost neeli shirt CENTER-RIGHT, prop FAR RIGHT — mixup bilkul nahi (Ali Bear sabak).
// Background garam cream restaurant (purple nahi), caption Style 8, hook 5s, camera continuously TEZ.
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
const STARTS = ["His lips are", "No That pill", "This is anaphylaxis",
  "Antihistamines may calm", "They cannot open", "Epinephrine can In",
  "Do not wait", "Press the auto-injector", "It can go",
  "Then call nine", "Lay him on", "If breathing is",
  "If he vomits", "If symptoms do", "Guidelines allow that",
  "And go to", "Symptoms can return", "Epinephrine first Emergency",
  "Would you have"].map(seqF);
export const BOUNDS = [0, ...STARTS.slice(1).map((f) => Math.max(1, f - 5)), FRAMES];
const NSC = 19;
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < NSC; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };
const ease = (q: number) => q * q * (3 - 2 * q);

const homeStyle: Style3 = {
  stripeA: "#f8fafc", stripeB: "#e2e8f0", bandana: "#111827", dots: "#f8fafc",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  hat: null,
  hair: { color: "#4a2c14", theta: 1.05, amp: 0.05, spikes: 3, tufts: 1, vol: 0.05 },
  clothes: [
    { t: "plain", color: "#f8fafc" },
    { t: "band", s0: 0.28, s1: 0.72, color: "#111827" },
    { t: "band", s0: 0.82, s1: 0.92, color: "#b45309" },
  ],
};
const victimStyle: Style3 = {
  stripeA: "#2563eb", stripeB: "#1d4ed8", bandana: "#1e3a8a", dots: "#dbeafe",
  skin: "#FFC4A3", skinShade: [0.96, 0.62, 0.48], width: 1.32, size: 1.06,
  hat: null,
  hair: { color: "#1f130c", theta: 0.98, amp: 0.04, spikes: 2, tufts: 0, vol: 0.03 },
  clothes: [
    { t: "plain", color: "#2563eb" },
    { t: "band", s0: 0.3, s1: 0.42, color: "#ffffff" },
    { t: "band", s0: 0.78, s1: 0.9, color: "#334155" },
  ],
};

function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// garam cream restaurant: kinaron par khirkiyan/menu, darmiyan saaf
const wallTex = tex(1024, 1024, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 1024);
  gr.addColorStop(0, "#fef3c7"); gr.addColorStop(0.55, "#fde68a"); gr.addColorStop(1, "#fcd34d");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  const win = (x: number) => {
    g.fillStyle = "#92400e"; g.beginPath(); g.roundRect(x, 130, 190, 330, 26); g.fill();
    g.fillStyle = "#bae6fd"; g.beginPath(); g.roundRect(x + 18, 148, 154, 294, 18); g.fill();
    g.strokeStyle = "#92400e"; g.lineWidth = 12;
    g.beginPath(); g.moveTo(x + 95, 148); g.lineTo(x + 95, 442); g.moveTo(x + 18, 295); g.lineTo(x + 172, 295); g.stroke();
    g.fillStyle = "rgba(255,255,255,0.75)"; g.beginPath(); g.ellipse(x + 62, 205, 34, 16, 0, 0, 7); g.fill();
  };
  win(36); win(798);
  g.fillStyle = "#7c2d12"; g.beginPath(); g.roundRect(392, 92, 240, 120, 20); g.fill();
  g.fillStyle = "#fef3c7"; g.textAlign = "center"; g.font = "900 52px Arial"; g.fillText("MENU", 512, 152);
  g.fillRect(432, 172, 160, 10);
  for (const x of [150, 512, 874]) {
    g.strokeStyle = "#78350f"; g.lineWidth = 7; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 66); g.stroke();
    g.fillStyle = "#f59e0b"; g.beginPath(); g.moveTo(x - 44, 112); g.lineTo(x + 44, 112); g.lineTo(x + 20, 64); g.lineTo(x - 20, 64); g.closePath(); g.fill();
    g.fillStyle = "rgba(255,240,180,0.9)"; g.beginPath(); g.arc(x, 118, 17, 0, 7); g.fill();
  }
  g.fillStyle = "rgba(146,64,14,0.55)"; g.fillRect(0, 800, 1024, 14);
});
const floorTex = tex(1024, 512, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, "#b45309"); gr.addColorStop(0.5, "#92400e"); gr.addColorStop(1, "#78350f");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
  g.strokeStyle = "rgba(69,26,3,0.65)"; g.lineWidth = 7;
  for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(0, 40 + i * 72); g.lineTo(1024, 20 + i * 72); g.stroke(); }
  g.fillStyle = "rgba(254,243,199,0.22)";
  for (let i = 0; i < 80; i++) { g.beginPath(); g.ellipse((i * 173) % 1024, (i * 97) % 460, 26, 6, 0, 0, 7); g.fill(); }
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(2, 1);
const chipTex = (lines: string[], accent = "#fde047") => tex(640, 320, (g) => {
  g.clearRect(0, 0, 640, 320);
  g.beginPath(); g.roundRect(14, 14, 612, 292, 46);
  g.fillStyle = "rgba(69,26,3,0.96)"; g.fill();
  g.lineWidth = 12; g.strokeStyle = "#dc2626"; g.stroke();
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

/* ---------- props: hero LEFT, dost CENTER-RIGHT, prop FAR RIGHT, faasla saaf ---------- */
function buildPills() { // goli strip
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.15, 1.9, 0.12, M("#e2e8f0", 0.45), 0, 1.55, 0, 0.1);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) {
    B.cyl(0.21, 0.1, EM(r === 0 && c === 0 ? "#facc15" : "#38bdf8", 0.75), -0.28 + c * 0.56, 2.18 - r * 0.44, 0.1, [Math.PI/2,0,0], 16);
    B.box(0.3, 0.07, 0.05, M("#ffffff", 0.6), -0.28 + c * 0.56, 2.18 - r * 0.44, 0.17, 0.02);
  }
  B.cyl(0.07, 0.55, M("#64748b", 0.6), 0, 0.35, 0, [0,0,0], 10);
  g.add(B.done()); return g;
}
function buildClock() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.85, 0.16, M("#f8fafc", 0.55), 0, 1.85, 0, [Math.PI/2,0,0], 28);
  B.cyl(0.72, 0.18, M("#fef3c7", 0.55), 0, 1.85, 0.02, [Math.PI/2,0,0], 28);
  B.box(0.09, 0.62, 0.06, EM("#dc2626", 0.9), 0.18, 2.05, 0.16, 0.02, [0,0,-0.6]);
  B.box(0.08, 0.45, 0.06, M("#111827", 0.6), -0.14, 1.98, 0.16, 0.02, [0,0,0.7]);
  B.ball(0.12, M("#111827", 0.6), 0, 1.85, 0.18);
  B.box(0.2, 0.8, 0.2, M("#92400e", 0.7), 0, 0.55, 0, 0.04);
  g.add(B.done()); return g;
}
function buildBodyBoard() { // jism diagram laal lehren
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.5, 2.35, 0.12, M("#fff7ed", 0.6), 0, 1.6, 0, 0.08);
  B.ball(0.34, M("#FFC4A3", 0.7), 0, 2.42, 0.12);
  B.box(0.62, 1.05, 0.1, M("#2563eb", 0.7), 0, 1.62, 0.12, 0.16);
  B.box(0.2, 0.85, 0.08, M("#334155", 0.7), -0.2, 0.78, 0.12, 0.06, [0,0,0.1]);
  B.box(0.2, 0.85, 0.08, M("#334155", 0.7), 0.2, 0.78, 0.12, 0.06, [0,0,-0.1]);
  for (let i = 0; i < 5; i++) B.ball(0.13, EM("#dc2626", 1.1), -0.52 + (i % 3) * 0.52, 2.25 - Math.floor(i / 3) * 0.95 - (i % 2) * 0.3, 0.2, [1.3, 0.55, 0.5]);
  g.add(B.done()); return g;
}
function buildHives() { // khujli daanay board
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.55, 1.9, 0.12, M("#FFD9B3", 0.75), 0, 1.65, 0, 0.14);
  const pos: [number, number][] = [[-0.45,2.25],[0.1,2.4],[0.5,2.1],[-0.2,1.85],[0.42,1.6],[-0.5,1.45],[0.05,1.2],[0.52,1.05],[-0.42,0.95]];
  pos.forEach(([x,y], i) => B.ball(i % 3 === 0 ? 0.2 : 0.15, EM("#ef4444", 0.85), x, y, 0.14, [1, 0.8, 0.45]));
  B.cyl(0.07, 0.55, M("#92400e", 0.7), 0, 0.42, 0, [0,0,0], 10);
  g.add(B.done()); return g;
}
function buildAirway() { // band hoti saans naali + BP gauge girta
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.6, 2.3, 0.12, M("#fff7ed", 0.6), 0, 1.62, 0, 0.08);
  B.cyl(0.3, 1.5, M("#fda4af", 0.65), -0.32, 1.72, 0.14, [0,0,0], 18);
  B.cyl(0.13, 1.52, M("#7f1d1d", 0.6), -0.32, 1.72, 0.2, [0,0,0], 14); // tang naali
  B.ball(0.34, EM("#ef4444", 0.9), -0.62, 2.15, 0.18, [0.75, 1.1, 0.6]);
  B.ball(0.34, EM("#ef4444", 0.9), -0.02, 2.15, 0.18, [0.75, 1.1, 0.6]);
  B.cyl(0.42, 0.12, M("#f8fafc", 0.5), 0.42, 1.15, 0.16, [Math.PI/2,0,0], 24); // BP gauge
  B.box(0.07, 0.34, 0.05, EM("#dc2626", 1.0), 0.3, 1.02, 0.26, 0.02, [0,0,0.9]); // sui neeche
  B.ball(0.09, M("#111827", 0.6), 0.42, 1.15, 0.27);
  g.add(B.done()); return g;
}
function buildInjector() { // bara auto-injector laal/safed
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.34, 2.15, M("#f8fafc", 0.45), 0, 1.5, 0, [0,0,0.1], 20);
  B.cyl(0.37, 0.62, EM("#dc2626", 0.95), -0.1, 2.62, 0, [0,0,0.1], 20); // laal topi
  B.cyl(0.36, 0.5, M("#2563eb", 0.5), 0.08, 0.68, 0, [0,0,0.1], 20);
  B.box(0.5, 0.85, 0.06, EM("#facc15", 0.8), 0.02, 1.62, 0.34, 0.04);
  B.box(0.36, 0.12, 0.05, M("#111827", 0.6), 0.02, 1.82, 0.39, 0.02);
  B.box(0.36, 0.12, 0.05, M("#111827", 0.6), 0.02, 1.55, 0.39, 0.02);
  B.cyl(0.05, 0.5, M("#94a3b8", 0.4), 0.14, 0.24, 0, [0,0,0.1], 8); // sui taraf
  g.add(B.done()); return g;
}
function buildThigh() { // jaangh board, injector dabta nishan
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.7, 2.1, 0.12, M("#fff7ed", 0.6), 0, 1.58, 0, 0.08);
  B.cyl(0.46, 1.7, M("#334155", 0.75), -0.28, 1.55, 0.16, [0,0,0.16], 18); // pant jaangh
  B.ball(0.3, EM("#facc15", 1.1), -0.05, 1.95, 0.34, [1, 1, 0.45]); // nishan
  B.cyl(0.17, 1.15, M("#f8fafc", 0.45), 0.42, 2.05, 0.3, [0,0,0.75], 16);
  B.cyl(0.19, 0.34, EM("#dc2626", 0.95), 0.78, 2.42, 0.3, [0,0,0.75], 16);
  g.add(B.done()); return g;
}
function buildPhone() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(0.95, 1.85, 0.14, M("#111827", 0.45), 0, 1.35, 0, 0.12);
  B.box(0.78, 1.55, 0.05, EM("#dc2626", 0.8), 0, 1.38, 0.09, 0.05);
  B.ball(0.2, EM("#ffffff", 1.1), 0, 1.85, 0.14);
  B.box(0.55, 0.13, 0.05, M("#ffffff", 0.6), 0, 1.38, 0.13, 0.03);
  B.box(0.42, 0.13, 0.05, M("#ffffff", 0.6), 0, 1.12, 0.13, 0.03);
  g.add(B.done()); return g;
}
function buildMat() { // leta hua dost ke neeche saaf mat
  const g = new THREE.Group(); const B = new Builder();
  B.box(2.5, 0.22, 1.0, M("#0ea5e9", 0.7), 0, 0.42, 0, 0.09);
  B.box(0.62, 0.3, 0.8, M("#f8fafc", 0.65), -0.85, 0.62, 0, 0.1); // takiya
  g.add(B.done()); return g;
}
function buildChair() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.15, 0.18, 0.95, M("#92400e", 0.75), 0, 0.95, 0, 0.05);
  B.box(1.15, 1.5, 0.16, M("#b45309", 0.75), 0, 1.78, -0.42, 0.05);
  for (const x of [-0.45, 0.45]) for (const z of [-0.35, 0.35])
    B.cyl(0.07, 0.95, M("#78350f", 0.8), x, 0.48, z, [0,0,0], 10);
  g.add(B.done()); return g;
}
function buildCard() { // instruction card
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.6, 2.15, 0.12, M("#ffffff", 0.6), 0, 1.62, 0, 0.07);
  B.box(1.3, 0.34, 0.06, EM("#dc2626", 0.85), 0, 2.42, 0.1, 0.04);
  for (let i = 0; i < 5; i++) {
    B.box(0.16, 0.16, 0.05, EM("#16a34a", 0.9), -0.55, 1.98 - i * 0.3, 0.12, 0.03);
    B.box(0.85, 0.1, 0.05, M("#334155", 0.65), 0.12, 1.98 - i * 0.3, 0.12, 0.02);
  }
  g.add(B.done()); return g;
}
function buildHospital() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.95, 2.6, 0.18, M("#f8fafc", 0.6), 0, 1.62, 0, 0.06);
  B.box(0.62, 0.2, 0.08, EM("#dc2626", 1.1), 0, 2.52, 0.14, 0.03);
  B.box(0.2, 0.62, 0.08, EM("#dc2626", 1.1), 0, 2.52, 0.14, 0.03);
  B.box(0.95, 1.55, 0.1, M("#0369a1", 0.6), 0, 1.08, 0.12, 0.05);
  B.box(0.08, 1.55, 0.06, M("#e0f2fe", 0.6), 0, 1.08, 0.19, 0.02);
  for (const x of [-0.68, 0.68]) B.box(0.4, 0.5, 0.06, EM("#bae6fd", 0.7), x, 1.72, 0.13, 0.04);
  g.add(B.done()); return g;
}
function buildAmbulance() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(2.2, 1.25, 0.95, M("#f8fafc", 0.55), 0, 1.15, 0, 0.1);
  B.box(0.75, 0.8, 0.9, M("#e2e8f0", 0.55), 1.35, 0.95, 0, 0.1);
  B.box(0.6, 0.42, 0.06, EM("#bae6fd", 0.6), 1.35, 1.12, 0.48, 0.04);
  B.box(0.65, 0.2, 0.06, EM("#dc2626", 0.9), -0.35, 1.35, 0.5, 0.03);
  B.box(0.2, 0.65, 0.06, EM("#dc2626", 0.9), -0.35, 1.35, 0.5, 0.03);
  B.ball(0.16, EM("#dc2626", 1.6), -0.55, 1.95, 0.25);
  B.ball(0.16, EM("#2563eb", 1.6), 0.05, 1.95, 0.25);
  B.cyl(0.3, 0.22, M("#111827", 0.7), -0.75, 0.32, 0.42, [Math.PI/2,0,0], 16);
  B.cyl(0.3, 0.22, M("#111827", 0.7), 0.95, 0.32, 0.42, [Math.PI/2,0,0], 16);
  g.add(B.done()); return g;
}
function buildWarning() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.55, 1.55, 0.12, EM("#facc15", 0.55), 0, 1.95, 0, 0.08, [0,0,Math.PI/4]);
  B.box(0.2, 0.85, 0.08, M("#111827", 0.6), 0, 2.05, 0.12, 0.04);
  B.ball(0.14, M("#111827", 0.6), 0, 1.42, 0.12);
  B.cyl(0.08, 0.95, M("#57534e", 0.6), 0, 0.5, 0, [0,0,0], 10);
  g.add(B.done()); return g;
}

const F_ = (p: Partial<Face>): Face => ({ eyes: "O", mouth: "line", brows: { ang: 0.05, height: 0.01 }, ...p });
const panic = F_({ mouth: "o", mouthOpen: 0.85, brows: { ang: -0.32, height: 0.09 } });
const smile = F_({ mouth: "smile", mouthOpen: 0.7, brows: { ang: 0.1, height: 0.03 } });
const stern = F_({ mouth: "teeth", brows: { ang: 0.34, height: -0.02 } });
const calm = F_({ mouth: "smile", mouthOpen: 0.35, brows: { ang: 0.06, height: 0.02 } });
const standFeet = { footR: { p: [-0.35, -1.18, 0.08] as V3, heading: 0 }, footL: { p: [0.35, -1.18, 0.08] as V3, heading: 0 } };
const HPOSES: Partial<Pose3>[] = Array.from({ length: NSC }, (_, i) => ({
  handR: [1.2, 1.65, 0.62] as V3, handL: [-0.85, 1.2, 0.6] as V3,
  head: { turn: 0.45, tilt: 0.06 },
  face: [0,1,2,6,13,16].includes(i) ? panic : [5,7,9,15,17].includes(i) ? stern : calm,
}));
HPOSES[1] = { handR: [0.9, 1.9, 0.66], handL: [-0.9, 1.9, 0.66], head: { turn: 0.35, tilt: 0.05 }, face: stern }; // goli mana
HPOSES[6] = { handR: [0.9, 1.9, 0.66], handL: [-0.9, 1.9, 0.66], head: { turn: 0.35, tilt: 0.05 }, face: stern }; // intezar mana
HPOSES[9] = { handR: [0.55, 2.0, 0.66], handL: [-0.7, 1.25, 0.6], head: { turn: 0.3, tilt: 0.06 }, face: panic }; // 911 phone
const VPOSES: Partial<Pose3>[] = Array.from({ length: NSC }, () => ({
  handR: [0.62, 1.95, 0.55] as V3, handL: [-0.62, 1.95, 0.55] as V3, // haath gale par
  head: { turn: -0.25, tilt: 0.22 }, face: panic,
}));
VPOSES[3] = { handR: [0.85, 1.1, 0.6], handL: [-0.85, 1.1, 0.6], head: { turn: -0.2, tilt: 0.14 }, face: stern }; // khujli
VPOSES[11] = { handR: [0.8, 1.0, 0.55], handL: [-0.8, 1.0, 0.55], head: { turn: -0.2, tilt: 0.1 }, face: panic }; // betha saans
VPOSES[15] = { handR: [0.85, 1.45, 0.6], handL: [-0.85, 1.45, 0.6], head: { turn: -0.2, tilt: 0.05 }, face: calm };
VPOSES[17] = { handR: [0.85, 1.45, 0.6], handL: [-0.85, 1.45, 0.6], head: { turn: -0.2, tilt: 0.05 }, face: calm };
VPOSES[18] = { handR: [0.9, 1.6, 0.6], handL: [-0.9, 1.6, 0.6], head: { turn: -0.2, tilt: 0.04 }, face: smile };
const BLINKS = [110, 192, 288, 368, 458, 538, 645, 745, 849, 943, 1058, 1145, 1242, 1327, 1415, 1517, 1597, 1699, 1810, 1900, 1981, 2059, 2167, 2282, 2362, 2464, 2558, 2636, 2711]; // natural blink every 2.5-3.8s (Ali 26 Dec)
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
  if ([0, 2, 5, 7, 13].includes(sc)) { pose.handR[0] += Math.sin(t * 4.6) * 0.14; pose.lean = [0.08, 0]; }
  if ([1, 6].includes(sc)) { pose.handR[0] += Math.sin(F * 2.8) * 0.16; pose.handL[0] -= Math.sin(F * 2.8) * 0.16; }
  if (sc === 9) { pose.handR = [0.55 + Math.sin(t * 5.2) * 0.05, 2.0, 0.66]; }
  if (sc === 17) { pose.handR[0] = 1.2 + Math.sin(F * 2.2) * 0.2; pose.handR[1] = 1.7 + Math.cos(F * 2.2) * 0.1; }
  if (sc === 18) { pose.handR[0] = 1.0 + Math.sin(F * 2.2) * 0.2; pose.handR[1] = 1.9 + Math.cos(F * 2.2) * 0.08;
    pose.hips[1] += Math.abs(Math.sin(t * 3.6)) * 0.045; }
  return pose;
}
function victimPose(sc: number, F: number): Pose3 {
  const t = F / FPS;
  const pose: Pose3 = JSON.parse(JSON.stringify({ hips: [0, 0, 0], turn: 0, ...standFeet, face: panic, ...VPOSES[sc] }));
  const wob = [15, 17, 18].includes(sc) ? 0.02 : 0.06;
  pose.hips[0] += Math.sin(t * 2.2) * wob;
  pose.hips[1] += Math.sin(t * 3.1) * 0.02;
  if (pose.head) { pose.head.tilt = (pose.head.tilt ?? 0) + Math.sin(t * 1.9) * (wob + 0.02);
    pose.head.turn = (pose.head.turn ?? 0) + Math.sin(t * 1.3) * 0.06; }
  pose.handR[1] += Math.sin(F * 2.4) * 0.02; pose.handL[1] += Math.cos(F * 2.4) * 0.02;
  pose.face.blink = Math.max(pose.face.blink ?? 0, blinkAt(F + 90, BLINKS));
  pose.face.eyesY = Math.sin(t * 0.8) * 0.014;
  if (sc === 3) { pose.handR[0] += Math.sin(F * 3.4) * 0.12; pose.handL[0] -= Math.cos(F * 3.4) * 0.12; } // khujana
  return pose;
}

/* ---- Background style v4 (Ali PASS 27 Dec): 3 layers, rang-bandiyan,
   converging zameen lakeerein, kata hua foreground prop ---- */
function bgStyleLayer(): THREE.Group {
  const g = new THREE.Group();
  const flat = (w: number, h: number, c: string, x: number, y: number, z: number, rz = 0, op = 1) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: c, transparent: op < 1, opacity: op, depthWrite: op >= 1 }));
    m.position.set(x, y, z); m.rotation.z = rz; m.userData.noInk = true; g.add(m); return m;
  };
  const box = (w: number, h: number, d: number, c: string, x: number, y: number, z: number, rz = 0, ry = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(c, 0.7));
    m.position.set(x, y, z); m.rotation.z = rz; m.rotation.y = ry; return m;
  };
  const cyl = (r0: number, r1: number, h: number, c: string, x: number, y: number, z: number, rz = 0) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 20), M(c, 0.65));
    m.position.set(x, y, z); m.rotation.z = rz; return m;
  };
  const shadow = (x: number, z: number, sx: number, c = "#1c1917", op = 0.3) => {
    const sh = new THREE.Mesh(new THREE.CircleGeometry(1.2, 28),
      new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; sh.scale.set(sx, 0.2, 1); sh.position.set(x, 0.02, z);
    sh.userData.noInk = true; return sh;
  };
  // horizontal rang-bandiyan topic rang par (restaurant: teal strip, garam bandiyan), purple nahi
  flat(28, 0.42, "#0f766e", 0, 7.95, -3.55);
  flat(28, 1.5, "#f59e0b", 0, 4.9, -3.56, 0, 0.28);
  flat(28, 0.9, "#92400e", 0, 2.15, -3.56, 0, 0.22);
  // converging zameen lakeerein subject/vanishing point ki taraf
  for (const sx of [-2.6, -1.3, 0, 1.3, 2.6]) {
    const len = 7.5, ang = Math.atan2(-sx, 7.5);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.02, len),
      new THREE.MeshBasicMaterial({ color: "#fde68a", transparent: true, opacity: 0.5, depthWrite: false }));
    m.position.set(sx * 0.62, 0.015, 0.4); m.rotation.y = ang; m.userData.noInk = true; g.add(m);
  }
  // kata foreground: table kinara neeche-left se kata, pedestal zameen par, saaya right
  const fg = new THREE.Group(); fg.name = "bgFg";
  fg.add(shadow(-2.15, 2.48, 1.25, "#451a03", 0.34));
  const topEdge = cyl(1.08, 1.08, 0.1, "#b45309", -2.65, 0.6, 2.32); topEdge.scale.x = 1.35; fg.add(topEdge);
  const topFace = cyl(1.02, 1.02, 0.08, "#fff7ed", -2.65, 0.67, 2.32); topFace.scale.x = 1.35; fg.add(topFace);
  fg.add(cyl(0.13, 0.16, 0.78, "#78350f", -2.4, 0.2, 2.32));          // pedestal zameen tak
  const base = cyl(0.44, 0.5, 0.09, "#451a03", -2.4, -0.03, 2.34); fg.add(base); // base zameen par
  const plate = cyl(0.34, 0.26, 0.06, "#e7e5e4", -2.05, 0.74, 2.36); fg.add(plate);
  const peanut = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), M("#d6a35c", 0.8));
  peanut.scale.set(1.35, 0.62, 0.9); peanut.position.set(-2.05, 0.8, 2.38); fg.add(peanut);
  // dusra kata prop right kinare: kursi ki back, tangen zameen par
  fg.add(shadow(2.25, 2.45, 0.75, "#451a03", 0.3));
  fg.add(box(0.95, 0.95, 0.14, "#115e59", 2.15, 0.68, 2.28, -0.05));
  fg.add(box(0.95, 0.16, 0.5, "#0f766e", 2.15, 0.34, 2.4, -0.03));
  for (const px of [1.82, 2.48]) fg.add(box(0.14, 0.72, 0.14, "#134e4a", px, 0.08, 2.34));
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
  root.add(bgStyleLayer()); // bg v4: props se pehle
  const pills = buildPills(); root.add(pills);
  const clock = buildClock(); root.add(clock);
  const body = buildBodyBoard(); root.add(body);
  const hives = buildHives(); root.add(hives);
  const airway = buildAirway(); root.add(airway);
  const injector = buildInjector(); root.add(injector);
  const thigh = buildThigh(); root.add(thigh);
  const phone = buildPhone(); root.add(phone);
  const mat = buildMat(); root.add(mat);
  const chair = buildChair(); root.add(chair);
  const card = buildCard(); root.add(card);
  const hospital = buildHospital(); root.add(hospital);
  const amb = buildAmbulance(); root.add(amb);
  const warn = buildWarning(); root.add(warn);
  const chipAt = (lines2: string[], w: number, accent?: string) => {
    const c = chip(lines2, w, accent); c.position.set(0.1, 5.42, 0.25); root.add(c); return c;
  };
  const chips: Record<string, THREE.Mesh> = {
    slow: chipAt(["PILL: TOO SLOW", "AIRWAY CAN CLOSE"], 3.5, "#fca5a5"),
    ana: chipAt(["ANAPHYLAXIS:", "WHOLE-BODY REACTION"], 3.6, "#fca5a5"),
    itch: chipAt(["PILLS CALM ITCHING", "NOT ANAPHYLAXIS"], 3.6, "#fca5a5"),
    throat: chipAt(["CAN'T OPEN THROAT", "OR RAISE BP"], 3.4, "#fca5a5"),
    epi: chipAt(["ONTARIO FATAL CASES", "DELAY WAS A FACTOR"], 3.6, "#a3e635"),
    wait: chipAt(["DON'T WAIT", "TO SEE"], 2.9, "#fca5a5"),
    thigh: chipAt(["OUTER THIGH", "FOLLOW INSTRUCTIONS"], 3.6, "#a3e635"),
    cloth: chipAt(["THROUGH CLOTHING", "IF DIRECTIONS ALLOW"], 3.6, "#7dd3fc"),
    call: chipAt(["THEN CALL 911", "NOT THE END"], 3.3, "#a3e635"),
    lay: chipAt(["LAY BACK, LEGS RAISED", "NO STANDING / WALKING"], 3.6, "#7dd3fc"),
    sit: chipAt(["HARD BREATHING?", "SIT, LEGS EXTENDED"], 3.6, "#7dd3fc"),
    side: chipAt(["VOMITING?", "TURN ON HIS SIDE"], 3.4, "#7dd3fc"),
    second: chipAt(["NOT BETTER / RETURNS?", "SECOND DOSE"], 3.6, "#a3e635"),
    follow: chipAt(["SECOND DOSE AFTER", "5-15 MINUTES"], 3.6, "#7dd3fc"),
    er: chipAt(["EMERGENCY ROOM", "EVEN IF BETTER"], 3.5, "#a3e635"),
    return: chipAt(["CAN RETURN", "HOURS LATER"], 3.2, "#fca5a5"),
    recap: chipAt(["EPINEPHRINE · 911", "HOSPITAL EVERY TIME"], 3.6, "#a3e635"),
    question: chipAt(["WAITED FOR THE PILL?", "TELL ME BELOW"], 3.6, "#fde047"),
  };
  const xIcon = icon("x", 1.2); root.add(xIcon);
  const tickIcon = icon("tick", 1.2); root.add(tickIcon);
  const chars = new THREE.Group(); chars.scale.setScalar(D); root.add(chars);
  const apply = (sc: number, F: number) => {
    const t = F / FPS;
    const place = (g: THREE.Group, on: boolean, x: number, y: number, z: number, s: number) => {
      g.visible = on; if (on) { g.scale.setScalar(s); g.position.set(x, y, z); }
    };
    place(pills, [0, 1, 3, 18].includes(sc), 2.3, 0.5, -0.7, 0.92);
    place(clock, [1, 6, 16].includes(sc), sc === 1 ? 0.02 : 2.25, 0.55, -0.95, sc === 1 ? 0.72 : 0.85);
    if (clock.visible) clock.rotation.z = Math.sin(t * 6.0) * 0.05;
    place(body, sc === 2, 2.25, 0.45, -0.75, 0.88);
    place(hives, sc === 3, 2.3, 0.5, -0.75, 0.88);
    place(airway, sc === 4, 2.22, 0.45, -0.75, 0.88);
    place(injector, [5, 13, 17].includes(sc), 2.3, 0.42, -0.6, sc === 17 ? 0.78 : 0.95);
    if (injector.visible) injector.rotation.z = Math.sin(t * 3.2) * 0.03;
    place(thigh, [7, 8].includes(sc), 2.22, 0.45, -0.75, 0.88);
    place(phone, [9, 17].includes(sc), sc === 17 ? 0.05 : 2.25, sc === 17 ? 2.85 : 0.55 + Math.abs(Math.sin(t * 4.4)) * 0.05, sc === 17 ? -1.15 : -0.55, sc === 17 ? 0.55 : 0.95);
    if (phone.visible) phone.rotation.z = Math.sin(t * 7.0) * 0.03;
    place(mat, [10, 12, 13, 14].includes(sc), 0.92, 0.1, 0.35, 0.95);
    place(chair, sc === 11, 0.92, 0.35, -0.55, 0.95);
    place(card, sc === 14, 2.25, 0.45, -0.75, 0.88);
    place(hospital, [15, 17].includes(sc), sc === 17 ? -2.05 : 2.12, sc === 17 ? 2.55 : 0.4, sc === 17 ? -1.15 : -0.85, sc === 17 ? 0.5 : 0.85);
    place(amb, false, 0.05, 0.42, -1.15, 0.58); // dost se mixup hota tha, hata diya
    place(warn, sc === 16, 2.3, 0.45, -0.7, 0.8);
    if (warn.visible) warn.rotation.z = Math.sin(t * 4.0) * 0.03;
    const show = (c: THREE.Mesh, on: boolean) => { c.visible = on;
      if (on) c.scale.setScalar(0.94 + Math.sin(t * 3.6) * 0.035); };
    show(chips.slow, sc === 1); show(chips.ana, sc === 2); show(chips.itch, sc === 3);
    show(chips.throat, sc === 4); show(chips.epi, sc === 5); show(chips.wait, sc === 6);
    show(chips.thigh, sc === 7); show(chips.cloth, sc === 8); show(chips.call, sc === 9);
    show(chips.lay, sc === 10); show(chips.sit, sc === 11); show(chips.side, sc === 12);
    show(chips.second, sc === 13); show(chips.follow, sc === 14); show(chips.er, sc === 15);
    show(chips.return, sc === 16); show(chips.recap, sc === 17); show(chips.question, sc === 18);
    const xOn = [1, 6, 10].includes(sc), tickOn = [5, 7, 9, 13, 15, 17].includes(sc);
    xIcon.visible = xOn; tickIcon.visible = tickOn;
    const popS = 1 + Math.sin(t * 4.2) * 0.06;
    xIcon.position.set(-1.62, 4.35, -0.6); xIcon.scale.setScalar(popS * 0.82);
    tickIcon.position.set(-1.62, 4.35, -0.6); tickIcon.scale.setScalar(popS * 0.82);
  };
  return {
    root, chars, apply,
    load: async () => { /* garam cream restaurant hi background hai */ },
    update: (sc: number, cam: THREE.PerspectiveCamera) => {
      const e = L.blend("afternoon", "afternoon", 0);
      e.character.color = "#ffffff"; e.character.ambient = "#ffedd5";
      L.light.fit(cam, 40, 26); scene.userData.camera = cam;
      INK.color.set("#451a03");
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
const PUNCH: [string, number][] = [["swelling",0],["pill",0],["slowly",0],["anaphylaxis",0],["itching",0],["throat",0],["Epinephrine",0],["Ontario",0],["raised",0],["fifteen",0],["wait",0],["outer",0],["clothing",0],["call",0],["back",1],["difficult",0],["vomits",0],["second",0],["instructions",1],["emergency",1],["return",1],["first",1],["waited",0]];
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
// hero LEFT alag, dost CENTER-RIGHT, prop FAR RIGHT — faasla saaf, mixup nahi
const heroAt = (sc: number, F: number): { pos: V3; scale: number; rotZ?: number } => {
  const t = F / FPS, bob = Math.abs(Math.sin(t * 3.4)) * 0.035;
  void sc;
  return { pos: [-1.28, 1.12 + bob, 0.05], scale: 1.72 };
};
const victimAt = (sc: number, F: number): { pos: V3; scale: number; rotZ?: number } => {
  const t = F / FPS;
  if ([10, 12, 13, 14].includes(sc)) // peeth bal / karwat leta, mat par, hero se alag
    return { pos: [0.92, 0.78 + Math.sin(t * 2.4) * 0.012, 0.1], scale: 1.45, rotZ: sc === 12 ? -1.25 : -1.42 };
  if (sc === 11) return { pos: [0.92, 1.32 + Math.abs(Math.sin(t * 3.0)) * 0.02, -0.05], scale: 1.5 }; // kursi par betha
  return { pos: [0.92, 1.05 + Math.abs(Math.sin(t * 3.0)) * 0.025, 0.0], scale: 1.58 };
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
    const b = mk(victimAt(sc, F), victimPose(sc, F), victimStyle);
    W.siteLight(W.chars, e); invalidate();
    return () => { W.chars.remove(a.wrap); disposeCharacter(a.g); W.chars.remove(b.wrap); disposeCharacter(b.g); };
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
        <div style={{ fontSize: 84, whiteSpace: "nowrap" }}>PILL ENOUGH?</div>
        <div style={{ fontSize: 80, whiteSpace: "nowrap" }}><span style={{ color: "#fca5a5" }}>EPINEPHRINE FIRST!</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#fde68a" }}>
    <ThreeCanvas width={WIDTH} height={HEIGHT} gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 60, near: 0.05, far: 400 }}>
      <Inner />
    </ThreeCanvas>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 82% 72% at 50% 46%, rgba(0,0,0,0) 58%, rgba(120,53,15,0.35) 100%)", pointerEvents: "none" }} />
    <Hook />
    <Captions />
  </AbsoluteFill>
);

const Root: React.FC = () => (
  <Composition id="ChristmasFilm" component={Film} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);
registerRoot(Root);
