// PaperD Films Survival Week 17 · "A Deer Jumps Out. Don't Swerve."
// CAR drivers only (pehla frame/jumla car saaf). Wisconsin DOT: brake firmly,
// lane mein raho, swerve oncoming/tree/pole mein le jata hai; ek hiran matlab
// aur bhi; hit ho to safe jagah + hazards + law enforcement, zakhmi hiran ko
// haath nahi. Motorcycle rule ALAG hai (brake pehle, sirf lane ke andar jagah
// ho to controlled swerve) — aakhri scenes mein saaf.
// Character FINAL lock: gol face + wahi torso, patli kaali lakir tangen/baazu,
// chhote haath 0.48, chhote bhoore baal, driver jacket + seatbelt patti.
// Driver LEFT, car DARMIYAN neeche, hiran RIGHT — teeno saaf alag, mixup
// bilkul nahi (Ali 25 Dec Bear reject wala sabak). Background gehra neela
// raat jungle sadak + headlights (purple nahi), caption Style 8, hook 5s,
// camera continuously TEZ subject par.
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
const STARTS = ["A deer jumps", "In a car", "Your hands want", "But swerving throws",
  "Transportation officials say", "Both hands on", "Brake hard and straight",
  "If the hit cannot", "Wisconsin alone counted", "And one deer is",
  "So after the first", "Dawn and dusk are", "If you do hit",
  "Call law enforcement", "One last warning riders", "Brake hard first",
  "Drivers remember", "Would you swerve or"].map(seqF);
export const BOUNDS = [0, ...STARTS.slice(1).map((f) => Math.max(1, f - 5)), FRAMES];
const NSC = 18;
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < NSC; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };
const ease = (q: number) => q * q * (3 - 2 * q);

const driverStyle: Style3 = {
  stripeA: "#1e3a5f", stripeB: "#274b73", bandana: "#1e3a5f", dots: "#facc15",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  hat: null,
  hair: { color: "#4a2c14", theta: 0.9, amp: 0.02, spikes: 2, tufts: 0, vol: 0.015 },
  clothes: [
    { t: "plain", color: "#1e40af" },
    { t: "band", s0: 0.5, s1: 0.58, color: "#facc15" },
    { t: "buttons", ang: 0.3, s0: 0.28, s1: 0.92, n: 3, r: 0.035, color: "#e5e7eb" },
  ],
};

function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// gehra neela raat jungle: chaand, sitare, pine darakht kinaron par, darmiyan saaf
const wallTex = tex(1024, 1024, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 1024);
  gr.addColorStop(0, "#0b1e3a"); gr.addColorStop(0.5, "#123a6b");
  gr.addColorStop(0.78, "#1d4e7a"); gr.addColorStop(1, "#0f2f4a");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = "#fef9c3"; g.beginPath(); g.arc(840, 150, 52, 0, 7); g.fill();
  g.fillStyle = "rgba(255,255,255,0.85)";
  for (let i = 0; i < 70; i++) g.fillRect((i * 137) % 1024, (i * 89) % 520, 4, 4);
  const pine = (x: number, h: number, col: string) => {
    g.fillStyle = "#3b2412"; g.fillRect(x - 9, 1024 - h * 0.22, 18, h * 0.22);
    g.fillStyle = col;
    for (let k = 0; k < 3; k++) {
      const w = h * (0.42 - k * 0.1), y = 1024 - h * 0.18 - k * h * 0.26;
      g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x + w / 2, y); g.lineTo(x, y - h * 0.34); g.closePath(); g.fill();
    }
  };
  pine(70, 560, "#0d3b2e"); pine(190, 430, "#11503c"); pine(950, 580, "#0d3b2e");
  pine(835, 440, "#11503c"); pine(300, 330, "#0a3226"); pine(725, 340, "#0a3226");
  g.fillStyle = "#0a2e22"; g.fillRect(0, 960, 1024, 64);
});
const floorTex = tex(1024, 512, (g) => {
  g.fillStyle = "#1c2733"; g.fillRect(0, 0, 1024, 512);
  g.fillStyle = "rgba(255,255,255,0.07)";
  for (let i = 0; i < 260; i++) g.fillRect((i * 173) % 1024, (i * 97) % 512, 5, 5);
  g.fillStyle = "#f8fafc"; g.fillRect(0, 26, 1024, 16); g.fillRect(0, 470, 1024, 16);
  g.fillStyle = "#facc15";
  for (let x = 20; x < 1024; x += 190) g.fillRect(x, 238, 110, 24);
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(2, 1);
const chipTex = (lines: string[], accent = "#fde047") => tex(640, 320, (g) => {
  g.clearRect(0, 0, 640, 320);
  g.beginPath(); g.roundRect(14, 14, 612, 292, 46);
  g.fillStyle = "rgba(10,30,58,0.95)"; g.fill();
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

/* ---------- props: car / hiran / steering / seatbelt / bike SAAF ALAG ---------- */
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
  const body = M("#2563eb", 0.42), dark = M("#1e3a8a", 0.5), glass = M("#bae6fd", 0.25);
  B.box(3.7, 0.82, 1.12, body, 0, 1.02, 0, 0.22);
  B.box(3.74, 0.2, 1.16, dark, 0, 0.68, 0, 0.08);
  B.box(1.72, 0.78, 1.04, body, -0.3, 1.78, 0, 0.2);
  B.box(1.82, 0.16, 1.1, dark, -0.3, 2.2, 0, 0.07);
  B.box(0.72, 0.54, 0.06, glass, 0.18, 1.82, 0.54, 0.08);
  B.box(0.72, 0.56, 0.06, glass, -0.68, 1.82, 0.54, 0.08);
  B.box(0.12, 0.62, 0.07, dark, -0.2, 1.82, 0.55, 0.03);
  B.box(1.5, 0.66, 0.05, M("#3b82f6", 0.45), -0.2, 1.05, 0.58, 0.1);
  B.box(0.34, 0.08, 0.06, M("#111827", 0.5), 0.32, 1.28, 0.62, 0.03);
  B.box(3.5, 0.12, 0.05, M("#eff6ff", 0.5), 0, 0.92, 0.59, 0.04);
  B.ball(0.17, EM("#fde68a", 1.4), 1.82, 1.12, 0.34, [0.7, 1, 1.3]);
  B.ball(0.14, EM("#ef4444", 0.9), -1.84, 1.14, 0.34, [0.7, 1, 1.3]);
  B.box(0.22, 0.34, 1.14, M("#374151", 0.6), 1.88, 0.72, 0, 0.08);
  B.box(0.22, 0.34, 1.14, M("#374151", 0.6), -1.88, 0.72, 0, 0.08);
  B.box(0.52, 0.24, 0.05, M("#ffffff", 0.5), 1.35, 0.72, 0.6, 0.03);
  B.box(0.3, 0.2, 0.08, dark, 0.86, 1.62, 0.62, 0.05);
  g.add(B.done());
  const wheels: THREE.Group[] = [];
  for (const x of [-1.28, 1.28]) {
    const w = buildWheel(); w.position.set(x, 0.5, 0.42); g.add(w); wheels.push(w);
  }
  // headlight beam: aage ki taraf halki roshni ka cone, hiran tak nahi chipka
  const beam = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2.6, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: "#fde68a", transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }));
  beam.rotation.z = Math.PI / 2 + 0.1; beam.position.set(3.05, 1.05, 0.3); beam.userData.noInk = true;
  g.add(beam);
  const hazMat = EM("#f59e0b", 1.6); const haz: THREE.Mesh[] = [];
  for (const x of [1.86, -1.86]) {
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), hazMat);
    h.position.set(x, 1.42, 0.42); h.scale.set(0.8, 1, 1.2); h.visible = false;
    g.add(h); haz.push(h);
  }
  // brake roshni (laal tez) peeche
  const brake = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), EM("#ef4444", 2.0));
  brake.position.set(-1.88, 1.14, 0.42); brake.scale.set(0.7, 1, 1.3); brake.visible = false;
  g.add(brake);
  return { g, wheels, haz, brake, beam };
}
// Hiran side profile, munh LEFT (car ki taraf). Bara saaf, tangen patli.
function buildDeer(small = false) {
  const g = new THREE.Group(); const B = new Builder();
  const fur = M("#9a6a3f", 0.9), furD = M("#7c5230", 0.9), cream = M("#e8d5b5", 0.9);
  // jism
  B.ball(0.62, fur, 0, 1.55, 0, [1.45, 1.0, 0.72]);
  B.ball(0.5, cream, 0.05, 1.38, 0.18, [1.3, 0.8, 0.55]); // pait halka
  // gardan + sar (left oopar)
  B.cyl(0.21, 0.85, fur, -0.82, 2.0, 0, [0, 0, 0.65], 14);
  B.ball(0.34, fur, -1.18, 2.42, 0, [1.25, 0.95, 0.8]); // sar
  B.ball(0.2, cream, -1.52, 2.3, 0.05, [1.2, 0.8, 0.7]); // munh/thoothni
  B.ball(0.075, M("#1a120b", 0.6), -1.72, 2.36, 0.1); // naak
  B.ball(0.085, M("#120c07", 0.4), -1.3, 2.52, 0.26); // aankh
  B.ball(0.03, EM("#ffffff", 1.2), -1.33, 2.56, 0.33); // aankh chamak (headlight)
  // kaan
  B.ball(0.17, furD, -0.95, 2.68, 0.14, [1.5, 0.55, 0.4]);
  B.ball(0.15, furD, -1.02, 2.72, -0.16, [1.4, 0.5, 0.35]);
  // seeng (antlers) — dono taraf shaakhain
  for (const zz of [0.16, -0.16]) {
    B.cyl(0.035, 0.75, M("#d9c39a", 0.8), -1.05, 3.05, zz, [0, 0, -0.35], 8);
    B.cyl(0.028, 0.45, M("#d9c39a", 0.8), -1.22, 3.18, zz, [0, 0, 0.55], 8);
    B.cyl(0.028, 0.4, M("#d9c39a", 0.8), -0.92, 3.3, zz, [0, 0, -0.9], 8);
    B.cyl(0.024, 0.34, M("#d9c39a", 0.8), -1.12, 3.42, zz, [0, 0, 0.25], 8);
  }
  // tangen: patli, khur kaale
  const legs: THREE.Group[] = [];
  for (const [lx, lz] of [[-0.62, 0.24], [-0.5, -0.24], [0.62, 0.24], [0.74, -0.24]] as const) {
    const leg = new THREE.Group(); const LB = new Builder();
    LB.cyl(0.11, 0.75, fur, 0, -0.36, 0, [0, 0, 0.06], 10, 0.075);
    LB.cyl(0.065, 0.72, furD, 0.03, -1.02, 0, [0, 0, -0.04], 10, 0.05);
    LB.box(0.2, 0.1, 0.13, M("#2b1c10", 0.8), 0.0, -1.42, 0, 0.03);
    leg.add(LB.done()); leg.position.set(lx, 1.48, lz); g.add(leg); legs.push(leg);
  }
  // dum chhoti safed neeche
  B.ball(0.17, cream, 0.92, 1.78, 0, [0.8, 1.25, 0.6]);
  // safed dhabbe peeth par
  for (let i = 0; i < 7; i++)
    B.ball(0.07, cream, -0.5 + (i % 4) * 0.34, 1.92 - Math.floor(i / 4) * 0.3, 0.4, [1, 1, 0.4]);
  g.add(B.done());
  if (small) g.scale.setScalar(0.62);
  return { g, legs };
}
function buildSteering() {
  const g = new THREE.Group(); const B = new Builder();
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.11, 14, 44), M("#111827", 0.55));
  g.add(rim);
  B.box(1.14, 0.13, 0.1, M("#374151", 0.55), 0, -0.05, 0, 0.05);
  B.box(0.13, 0.62, 0.1, M("#374151", 0.55), 0, -0.34, 0, 0.05);
  B.cyl(0.2, 0.14, M("#6b7280", 0.5), 0, 0, 0.03, [Math.PI / 2, 0, 0], 24);
  B.ball(0.09, EM("#facc15", 0.8), 0, 0, 0.12, [1, 1, 0.6]);
  B.ball(0.11, EM("#22c55e", 0.9), -0.62, 0, 0.08);
  B.ball(0.11, EM("#22c55e", 0.9), 0.62, 0, 0.08);
  g.add(B.done()); return g;
}
function buildSeatbelt() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(0.95, 1.5, 0.22, M("#64748b", 0.8), 0, 0, -0.12, 0.14); // seat peeth
  B.box(0.2, 1.85, 0.07, M("#dc2626", 0.6), 0.02, 0.05, 0.06, 0.03, [0, 0, 0.62]); // tirchhi patti
  B.box(0.34, 0.3, 0.12, M("#9ca3af", 0.45), -0.34, -0.52, 0.12, 0.04); // buckle
  B.box(0.16, 0.14, 0.06, EM("#facc15", 0.7), -0.34, -0.52, 0.2, 0.02);
  g.add(B.done()); return g;
}
function buildPhone() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(0.52, 0.95, 0.08, M("#111827", 0.6), 0, 0, 0, 0.06);
  B.box(0.42, 0.78, 0.03, EM("#38bdf8", 0.55), 0, 0.02, 0.05, 0.03);
  B.ball(0.09, M("#ffffff", 0.5), 0, 0.18, 0.09, [1, 1, 0.5]);
  g.add(B.done()); return g;
}
function buildBike() {
  const g = new THREE.Group(); const B = new Builder();
  const red = M("#dc2626", 0.45), dark = M("#111827", 0.6);
  for (const x of [-0.95, 0.95]) {
    const w = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.11, 12, 32), dark);
    w.position.set(x, 0.52, 0); g.add(w);
    B.cyl(0.13, 0.14, M("#9ca3af", 0.45), x, 0.52, 0, [Math.PI / 2, 0, 0], 16);
  }
  B.box(1.35, 0.3, 0.3, red, -0.05, 1.12, 0, 0.12, [0, 0, 0.1]); // tank/body
  B.box(0.85, 0.16, 0.34, dark, -0.55, 1.32, 0, 0.06, [0, 0, 0.06]); // seat
  B.cyl(0.055, 1.05, M("#9ca3af", 0.45), 0.78, 1.0, 0, [0, 0, 0.42], 10); // front fork
  B.box(0.62, 0.09, 0.09, dark, 0.62, 1.58, 0, 0.04, [0, 0, -0.25]); // handle
  B.ball(0.15, EM("#fde68a", 1.3), 0.95, 1.32, 0.1, [0.8, 1, 1]); // headlight
  B.box(0.55, 0.42, 0.36, M("#374151", 0.6), -0.05, 0.72, 0, 0.08); // engine
  B.cyl(0.07, 0.95, M("#cbd5e1", 0.4), -0.55, 0.62, 0.16, [0, 0, Math.PI / 2 - 0.14], 12); // exhaust
  g.add(B.done()); return g;
}
function buildTreePole() { // darakht + khamba alag alag (scene 3 khatre)
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.16, 1.7, M("#4a2f18", 0.9), -0.85, 0.85, 0, [0, 0, 0], 12);
  B.ball(0.72, M("#166534", 0.9), -0.85, 2.15, 0, [1, 1.2, 0.8]);
  B.ball(0.52, M("#15803d", 0.9), -0.45, 1.75, 0.1, [1, 1, 0.8]);
  B.cyl(0.09, 2.6, M("#6b7280", 0.6), 0.85, 1.3, 0, [0, 0, 0], 12); // khamba
  B.box(0.85, 0.1, 0.1, M("#4b5563", 0.6), 0.85, 2.42, 0, 0.03);
  B.ball(0.13, EM("#fde68a", 1.1), 0.85, 2.2, 0.12); // street light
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
  { handR: [1.1, 1.6, 0.6], handL: [-0.85, 1.2, 0.6], head: { turn: 0.5, tilt: 0.14 }, face: panic },     // 0 hook deer jumps
  { handR: [1.05, 1.8, 0.62], handL: [-0.9, 1.65, 0.62], head: { turn: 0.4, tilt: 0.06 }, face: stern },  // 1 swerve kills
  { handR: [1.1, 1.85, 0.62], handL: [-0.9, 1.5, 0.62], head: { turn: 0.45, tilt: 0.1 }, face: panic },   // 2 hands yank
  { handR: [1.15, 1.5, 0.62], handL: [-0.8, 1.15, 0.6], head: { turn: 0.5, tilt: 0.08 }, face: panic },    // 3 oncoming/tree/pole
  { handR: [1.05, 1.35, 0.64], handL: [-0.85, 1.35, 0.64], head: { turn: 0.42, tilt: 0.05 }, face: proud },// 4 brake firm lane
  { handR: [1.05, 1.4, 0.64], handL: [-0.85, 1.4, 0.64], head: { turn: 0.45, tilt: 0.03 }, face: calm },  // 5 both hands eyes
  { handR: [1.1, 1.3, 0.62], handL: [-0.8, 1.1, 0.6], head: { turn: 0.45, tilt: 0.06 }, face: proud },    // 6 brake straight seatbelt
  { handR: [1.05, 1.45, 0.62], handL: [-0.85, 1.25, 0.6], head: { turn: 0.48, tilt: 0.1 }, face: stern },  // 7 controlled hit
  { handR: [1.25, 1.85, 0.62], handL: [-0.8, 1.1, 0.6], head: { turn: 0.5, tilt: 0.05 }, face: stern },   // 8 Wisconsin 17,793 number
  { handR: [1.25, 1.45, 0.62], handL: [-0.7, 1.1, 0.6], head: { turn: 0.5, tilt: 0.08 }, face: stern },    // 9 rarely alone
  { handR: [1.2, 1.35, 0.62], handL: [-0.75, 1.05, 0.6], head: { turn: 0.48, tilt: 0.06 }, face: calm },   // 10 slow scan edges
  { handR: [1.1, 1.5, 0.62], handL: [-0.85, 1.15, 0.6], head: { turn: 0.42, tilt: 0.05 }, face: calm },    // 11 dawn dusk phone away
  { handR: [1.15, 1.3, 0.62], handL: [-0.75, 1.05, 0.6], head: { turn: 0.48, tilt: 0.08 }, face: proud },  // 12 pull off hazards
  { handR: [0.95, 1.95, 0.58], handL: [-0.9, 1.6, 0.62], head: { turn: 0.35, tilt: 0.05 }, face: stern },  // 13 call, don't touch
  { handR: [1.1, 1.7, 0.62], handL: [-0.85, 1.35, 0.6], head: { turn: 0.45, tilt: 0.06 }, face: stern },   // 14 riders warning
  { handR: [1.05, 1.4, 0.64], handL: [-0.85, 1.4, 0.64], head: { turn: 0.48, tilt: 0.05 }, face: proud },  // 15 bike brake first
  { handR: [1.1, 1.7, 0.62], handL: [-0.85, 1.35, 0.6], head: { turn: 0.4, tilt: 0.04 }, face: proud },    // 16 recap
  { handR: [1.0, 1.95, 0.58], handL: [-0.72, 0.62, 0.62], head: { turn: 0.3, tilt: 0.03 }, face: smile },  // 17 comment
];
const BLINKS = [99, 202, 291, 366, 467, 556, 631, 723, 818, 914, 1010, 1123, 1205, 1294, 1394, 1497, 1578, 1690, 1799, 1881, 1963, 2063, 2172, 2249, 2324, 2401, 2486]; // natural blink every 2.5-3.8s (Ali 26 Dec)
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
  if (sc === 0) { pose.hips[1] += Math.abs(Math.sin(t * 6.4)) * 0.05;
    pose.handR[0] += Math.sin(F * 1.9) * 0.14; pose.handR[1] += Math.cos(F * 1.9) * 0.11; }
  if ([1, 13].includes(sc)) { pose.handR[0] += Math.sin(F * 2.3) * 0.16;
    pose.handL[0] += Math.cos(F * 2.3) * 0.16;
    if (pose.head) pose.head.turn += Math.sin(t * 5.0) * 0.13; }
  if (sc === 2) { // wheel ghumane ki koshish, phir rokna
    pose.handR[0] += Math.sin(t * 4.6) * 0.18; pose.handL[0] -= Math.sin(t * 4.6) * 0.18;
    pose.handR[1] += Math.cos(t * 4.6) * 0.12; pose.handL[1] -= Math.cos(t * 4.6) * 0.12; }
  if (sc === 3 || sc === 10) { // sar idhar udhar scan
    if (pose.head) pose.head.turn += Math.sin(t * 2.6) * 0.22;
    pose.handR[0] += Math.sin(t * 2.6) * 0.14; }
  if ([4, 5, 15].includes(sc)) { // grip kasna 9/3
    pose.handR[0] += Math.sin(F * 3.1) * 0.045; pose.handL[0] -= Math.sin(F * 3.1) * 0.045;
    pose.handR[1] += Math.cos(F * 3.1) * 0.04; pose.handL[1] += Math.cos(F * 3.1) * 0.04;
    pose.lean = [0.08, 0]; }
  if (sc === 6 || sc === 7) { pose.lean = [0.12, 0]; pose.hips[1] -= Math.abs(Math.sin(t * 3.0)) * 0.03; }
  if (sc === 9) { pose.handR[0] = 1.25 + Math.sin(t * 3.2) * 0.13; }
  if (sc === 11) { pose.handL[1] = 1.0 - Math.max(0, Math.sin(t * 2.2)) * 0.25; } // phone neeche
  if (sc === 12) { pose.handR[0] = 1.15 + Math.sin(t * 3.4) * 0.13; }
  if (sc === 14) { pose.handR[1] += Math.sin(t * 4.0) * 0.09; } // warning ungli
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
  // horizontal rang-bandiyan topic rang par (raat jungle gehra hara, headlight peeli strip, purple nahi)
  // wall z=-3.6 hai, is liye bandiyan us ke aage -3.52/-3.53 par
  flat(28,0.42,"#facc15",0,7.8,-3.52);
  flat(28,1.5,"#0d3b2e",0,4.9,-3.53,0,0.55);
  flat(28,0.9,"#0a2e22",0,2.15,-3.53,0,0.6);
  // converging zameen lakeerein subject/vanishing point ki taraf
  for (const sx of [-2.6,-1.3,0,1.3,2.6]) {
    const len=7.5, ang=Math.atan2(-sx,7.5);
    const m=new THREE.Mesh(new THREE.BoxGeometry(0.07,0.02,len),
      new THREE.MeshBasicMaterial({color:"#fef9c3",transparent:true,opacity:0.38,depthWrite:false}));
    m.position.set(sx*0.62,0.015,0.4); m.rotation.y=ang; m.userData.noInk=true; g.add(m);
  }
  // kata hua foreground prop: baarh + jhaari neeche-right kinare se kati, khambe/jhaari zameen par, saaya right
  const fg=new THREE.Group(); fg.name="bgFg";
  for (const ry of [0.52,0.3]) {
    const rail=new THREE.Mesh(new THREE.BoxGeometry(2.6,0.11,0.1),M("#5b3a1e",0.85));
    rail.position.set(2.37,ry,2.18); rail.rotation.z=-0.04; fg.add(rail);
  }
  for (const px of [1.62,2.42,3.22]) {
    const post=new THREE.Mesh(new THREE.BoxGeometry(0.15,0.9,0.15),M("#3b2412",0.9));
    post.position.set(px,0.14,2.15); fg.add(post);
    const base=new THREE.Mesh(new THREE.BoxGeometry(0.32,0.08,0.32),M("#2a1a0c",0.9));
    base.position.set(px,-0.06,2.15); fg.add(base);
  }
  for (const [bx,by,br,bc] of [[1.57,0.1,0.42,"#166534"],[2.12,0.2,0.58,"#14532d"],[2.77,0.28,0.72,"#0d3b2e"],[2.42,0.4,0.45,"#1c6b3c"]] as const) {
    const bush=new THREE.Mesh(new THREE.SphereGeometry(br,18,14),M(bc,0.95));
    bush.position.set(bx,by,2.3); bush.scale.set(1.15,0.6,0.8); fg.add(bush);
  }
  const sh=new THREE.Mesh(new THREE.CircleGeometry(1.5,28),
    new THREE.MeshBasicMaterial({color:"#04150e",transparent:true,opacity:0.4,depthWrite:false}));
  sh.rotation.x=-Math.PI/2; sh.scale.set(1.25,0.22,1); sh.position.set(2.52,0.02,2.42); sh.userData.noInk=true; fg.add(sh);
  g.add(fg);
  return g;
}


/* ---- Topic VFX (Ali 27 Dec): hiran ki harkat ke sath udte pattay ---- */
function buildTopicVfx() {
  const g = new THREE.Group(); const leaves: THREE.Mesh[] = [];
  const cols = ["#22c55e", "#84cc16", "#facc15", "#16a34a"];
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), M(cols[i % 4], 0.9));
    m.scale.set(1.5, 0.45, 0.8); m.userData.noInk = true; g.add(m); leaves.push(m);
  }
  g.visible = false; return { g, leaves };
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
  const car = buildCar(); root.add(car.g);
  const deer = buildDeer(); root.add(deer.g);
  const deer2 = buildDeer(true); root.add(deer2.g);   // dusra hiran kinare (scene 9/10)
  const deer3 = buildDeer(true); root.add(deer3.g);
  const steering = buildSteering(); steering.position.set(1.62, 3.95, -0.7); root.add(steering);
  const belt = buildSeatbelt(); belt.position.set(1.55, 3.82, -0.7); belt.scale.setScalar(1.35); root.add(belt);
  const phone = buildPhone(); phone.position.set(1.62, 3.9, -0.7); phone.scale.setScalar(1.3); phone.rotation.z = 0.12; root.add(phone);
  const bike = buildBike(); root.add(bike);
  const treePole = buildTreePole(); treePole.position.set(1.78, 2.5, -0.9); treePole.scale.setScalar(0.85); root.add(treePole);
  // oncoming car chhoti, ulta rukh, oopar right alag (scene 3)
  const oncoming = buildCar(); oncoming.g.scale.setScalar(0.34);
  oncoming.g.position.set(0.72, 3.78, -0.9); oncoming.g.rotation.y = Math.PI; root.add(oncoming.g);
  // lane seedhi teer
  const arrow = new THREE.Group(); const AB = new Builder();
  AB.box(1.7, 0.16, 0.08, EM("#22c55e", 0.9), -0.2, 0, 0, 0.05);
  AB.box(0.55, 0.55, 0.08, EM("#22c55e", 0.9), 0.85, 0, 0, 0.05, [0, 0, Math.PI / 4]);
  arrow.add(AB.done()); arrow.position.set(0.55, 3.62, -0.6); root.add(arrow);
  // suraj (dawn/dusk scene 11)
  const sun = new THREE.Group(); const SB = new Builder();
  SB.ball(0.42, EM("#fb923c", 1.2), 0, 0, 0, [1, 1, 0.5]);
  sun.add(SB.done()); sun.position.set(0.72, 4.1, -0.9); root.add(sun);

  const chipAt = (lines2: string[], w: number, accent?: string) => {
    const c = chip(lines2, w, accent); c.position.set(0.1, 5.42, 0.25); root.add(c); return c;
  };
  const chips: Record<string, THREE.Mesh> = {
    kill: chipAt(["IN A CAR, SWERVING", "CAN KILL YOU FASTER"], 3.2, "#fca5a5"),
    yank: chipAt(["YOUR HANDS WANT", "TO YANK THE WHEEL"], 3.1, "#fca5a5"),
    danger: chipAt(["ONCOMING TRAFFIC", "TREE · POLE"], 3.0, "#fca5a5"),
    brakeLane: chipAt(["BRAKE FIRMLY", "STAY IN YOUR LANE"], 3.1, "#a3e635"),
    hands: chipAt(["BOTH HANDS ON", "EYES WHERE YOU GO"], 3.1, "#a3e635"),
    belt: chipAt(["BRAKE HARD + STRAIGHT", "SEATBELT DOES ITS JOB"], 3.3, "#a3e635"),
    hit: chipAt(["CONTROLLED HIT BEATS", "A WILD SWERVE"], 3.2, "#fde047"),
    confuse: chipAt(["17,793 DEER CRASHES", "WISCONSIN \u00b7 2025"], 3.1, "#fde047"),
    alone: chipAt(["ONE DEER IS", "RARELY ALONE"], 2.9, "#fde047"),
    scan: chipAt(["SLOW DOWN", "SCAN BOTH EDGES"], 3.0, "#a3e635"),
    dawn: chipAt(["DAWN + DUSK: PRIME TIME", "LIGHTS ON · PHONE AWAY"], 3.4, "#fde047"),
    hazards: chipAt(["PULL SAFELY OFF", "HAZARDS ON"], 3.0, "#a3e635"),
    call: chipAt(["CALL LAW ENFORCEMENT", "NEVER TOUCH THE DEER"], 3.3, "#fca5a5"),
    riders: chipAt(["RIDERS: DIFFERENT RULE", "MOTORCYCLES ≠ CARS"], 3.3, "#fde047"),
    bike: chipAt(["BRAKE HARD FIRST", "SWERVE ONLY IN LANE"], 3.2, "#a3e635"),
    recap: chipAt(["BRAKE · LANE · CONTROL", "DO NOT SWERVE"], 3.2, "#a3e635"),
    hold: chipAt(["SWERVE, OR HOLD", "YOUR LANE?"], 2.9, "#fde047"),
  };
  const xIcon = icon("x", 1.2); root.add(xIcon);
  const tickIcon = icon("tick", 1.2); root.add(tickIcon);
  const chars = new THREE.Group(); chars.scale.setScalar(D); root.add(chars);

  const apply = (sc: number, F: number) => {
    const t = F / FPS, q = sceneQ(F), e = ease(q);
    // CAR: darmiyan neeche, driver se alag, hiran se faasla. Swerve scenes mein ghumti.
    const swerve = [1, 2].includes(sc) ? Math.sin(Math.min(1, q * 1.15) * Math.PI) * 0.3 : 0;
    const braking = [4, 6, 7, 15].includes(sc);
    const bikeSc = sc === 14 || sc === 15;
    car.g.scale.setScalar(bikeSc ? 0.48 : 0.6);
    car.g.position.set((bikeSc ? -0.72 : -0.28) + swerve * 0.9 + Math.sin(t * 2.2) * 0.02,
      0.42 + Math.abs(Math.sin(t * 7.0)) * 0.015, -0.55);
    car.g.rotation.set(0, swerve, braking ? Math.sin(t * 9.0) * 0.012 : 0);
    const wheelSpin = braking || sc >= 12 ? -F * 0.03 : -F * 0.2;
    car.wheels.forEach((w) => { w.rotation.z = wheelSpin; });
    car.brake.visible = braking;
    car.haz.forEach((h) => { h.visible = (sc === 12 || sc === 13) && Math.sin(t * 7.0) > -0.2; });
    car.beam.visible = sc !== 12 && sc !== 13;
    // HIRAN: right alag khada, car se saaf faasla. Kuch scenes mein chhupa/chhota.
    const deerScenes = [0, 1, 3, 7, 8, 9, 10, 13, 17];
    deer.g.visible = deerScenes.includes(sc);
    if (deer.g.visible) {
      const jump = sc === 0 ? Math.abs(Math.sin(Math.min(1, q * 1.6) * Math.PI)) * 0.35 : 0;
      const dart = 0; // number beat: hiran shaant khada, number chip bara
      deer.g.scale.setScalar(0.78);
      deer.g.position.set(1.72 + dart, 0.62 + jump + Math.abs(Math.sin(t * 3.2)) * 0.03, -0.35);
      deer.g.rotation.z = sc === 0 ? -0.1 + q * 0.12 : Math.sin(t * 2.8) * 0.025;
      deer.legs.forEach((leg, i) => {
        leg.rotation.z = sc === 0
          ? Math.sin(t * 9.0 + i * 1.7) * 0.5
          : Math.sin(t * 2.6 + i * 1.7) * 0.07;
      });
    }
    // TOPIC VFX: pattay jhaari/hiran ke gird ghoomte girte hain
    topicVfx.g.visible = [0, 8, 9, 10].includes(sc);
    if (topicVfx.g.visible) topicVfx.leaves.forEach((m, i) => {
      const ph = (t * 0.32 + i * 0.0625) % 1;
      m.position.set(1.15 + (i % 5) * 0.34 + Math.sin(t * 2.1 + i * 1.7) * 0.22,
        2.65 - ph * 2.25, -0.85 + (i % 3) * 0.18);
      m.rotation.set(t * (1.4 + (i % 3) * 0.5) + i, t * 1.1 + i, Math.sin(t * 2.4 + i) * 0.8);
    });
    // dusre hiran kinare se (9/10), pehle se alag peeche
    const extra = sc === 9 || sc === 10;
    deer2.g.visible = extra; deer3.g.visible = extra;
    if (extra) {
      deer2.g.position.set(2.12, 2.28 + Math.abs(Math.sin(t * 3.0)) * 0.04, -1.15);
      deer3.g.position.set(0.88, 2.42 + Math.abs(Math.cos(t * 2.7)) * 0.04, -1.3);
      deer3.g.rotation.y = Math.PI;
      deer2.legs.forEach((leg, i) => { leg.rotation.z = Math.sin(t * 3.4 + i * 1.7) * 0.12; });
      deer3.legs.forEach((leg, i) => { leg.rotation.z = Math.cos(t * 3.1 + i * 1.7) * 0.12; });
    }
    // bare props oopar right, har scene ka subject wahi jis ki VO baat kare
    steering.visible = [2, 4, 5].includes(sc);
    if (steering.visible) steering.rotation.z =
      sc === 2 ? Math.sin(t * 4.6) * 0.42 : Math.sin(t * 2.4) * 0.06;
    belt.visible = sc === 6;
    if (belt.visible) belt.rotation.z = Math.sin(t * 3.2) * 0.04;
    phone.visible = sc === 11 || sc === 13;
    if (phone.visible) { phone.position.y = 3.9 + Math.sin(t * 4.4) * 0.06;
      phone.rotation.z = (sc === 11 ? 0.5 : 0.12) + Math.sin(t * 6.0) * 0.05; }
    bike.visible = sc === 14 || sc === 15;
    if (bike.visible) {
      bike.scale.setScalar(0.85);
      bike.position.set(1.58 + (sc === 15 ? Math.sin(Math.min(1, q * 1.2) * Math.PI) * 0.16 : 0),
        0.55 + Math.abs(Math.sin(t * 6.0)) * 0.02, -0.3);
      bike.rotation.z = sc === 15 ? Math.sin(t * 5.0) * 0.03 : 0;
    }
    treePole.visible = sc === 3;
    oncoming.g.visible = sc === 3;
    if (oncoming.g.visible) oncoming.g.position.x = 0.72 + Math.sin(t * 3.0) * 0.08;
    arrow.visible = sc === 16;
    if (arrow.visible) arrow.position.x = 0.55 + Math.sin(t * 3.6) * 0.12;
    sun.visible = sc === 11;
    if (sun.visible) sun.position.y = 4.1 + Math.sin(t * 2.4) * 0.07;
    const show = (c: THREE.Mesh, on: boolean) => { c.visible = on;
      if (on) c.scale.setScalar(0.94 + Math.sin(t * 3.6) * 0.035); };
    show(chips.kill, sc === 1); show(chips.yank, sc === 2); show(chips.danger, sc === 3);
    show(chips.brakeLane, sc === 4); show(chips.hands, sc === 5); show(chips.belt, sc === 6);
    show(chips.hit, sc === 7); show(chips.confuse, sc === 8); show(chips.alone, sc === 9);
    show(chips.scan, sc === 10); show(chips.dawn, sc === 11); show(chips.hazards, sc === 12);
    show(chips.call, sc === 13); show(chips.riders, sc === 14); show(chips.bike, sc === 15);
    show(chips.recap, sc === 16); show(chips.hold, sc === 17);
    const xOn = [1, 2, 3, 13].includes(sc), tickOn = [4, 5, 6, 10, 12, 15, 16].includes(sc);
    xIcon.visible = xOn; tickIcon.visible = tickOn;
    const popS = 1 + Math.sin(t * 4.2) * 0.06;
    xIcon.position.set(-1.62, 4.35, -0.6); xIcon.scale.setScalar(popS * 0.82);
    tickIcon.position.set(-1.62, 4.35, -0.6); tickIcon.scale.setScalar(popS * 0.82);
    void e;
  };
  return {
    root, chars, apply,
    load: async () => { /* raat jungle hi background hai */ },
    update: (sc: number, cam: THREE.PerspectiveCamera) => {
      const e = L.blend("afternoon", "afternoon", 0);
      e.character.color = "#ffffff"; e.character.ambient = "#dbeafe";
      L.light.fit(cam, 40, 26); scene.userData.camera = cam;
      INK.color.set("#0a1e38");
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
const PUNCH: [string, number][] = [["jumps", 0], ["kill", 0], ["yank", 0], ["oncoming", 0],
  ["firmly", 0], ["Eyes", 0], ["straight", 0], ["controlled", 0], ["crashes", 0], ["alone", 0],
  ["scan", 0], ["prime", 0], ["hazards", 0], ["Never", 0], ["motorcycles", 0], ["inside", 0],
  ["remember", 0], ["hold", 0]];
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
// driver LEFT alag khada, car darmiyan, hiran right — faasla saaf, mixup nahi
const heroAt = (sc: number, F: number): { pos: V3; scale: number; rotZ?: number } => {
  const t = F / FPS, bob = Math.abs(Math.sin(t * 3.4)) * 0.035;
  void sc;
  return { pos: [-1.58, 1.12 + bob, 0.05], scale: 1.86 };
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
        <div style={{ fontSize: 72, whiteSpace: "nowrap" }}>DEER IN THE ROAD!</div>
        <div style={{ fontSize: 92, whiteSpace: "nowrap" }}><span style={{ color: "#fca5a5" }}>SWERVE OR BRAKE?</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#123a6b" }}>
    <ThreeCanvas width={WIDTH} height={HEIGHT} gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 60, near: 0.05, far: 400 }}>
      <Inner />
    </ThreeCanvas>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 82% 72% at 50% 46%, rgba(0,0,0,0) 58%, rgba(12,26,54,0.34) 100%)", pointerEvents: "none" }} />
    <Hook />
    <Captions />
  </AbsoluteFill>
);

const Root: React.FC = () => (
  <Composition id="ChristmasFilm" component={Film} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);
registerRoot(Root);
