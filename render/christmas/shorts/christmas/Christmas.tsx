// PaperD Films Survival Week 12 · "A Dog Is Charging You. Become a Tree."
// Facts/caveat: CDC dog safety + AVMA (be a tree: still, side-on, hands low
// clasped, eyes down; barrier bag/jacket/bicycle; ball if knocked down;
// wash bite + medical advice, rabies unknown; lowers risk, no guarantee).
// Character FINAL lock: gol face + wahi torso, patli kaali lakir tangen/baazu,
// chhote haath 0.48, chhote bhoore baal, neela runner top.
// Background halka sabz park (purple nahi), caption Style 8, hook pehle 5s,
// camera subject par continuously TEZ, asal character movement har scene.
// EK dog har scene, character se saaf faasla — mixup bilkul nahi (Ali 25 Dec).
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
const STARTS = ["A dog is charging", "Running wakes", "Shouting makes", "Staring into",
  "So do the opposite", "Stand completely still", "Hands low", "Let it come close",
  "Most dogs lose", "Wait until it turns", "No running", "If an attack looks",
  "Your bag", "If it knocks you", "Hands over your ears", "Do not scream",
  "If it bites", "Then get medical", "Every dog is different", "Tree side on",
  "Teach children this", "A calm tree is", "Quiet feet", "Would you run"].map(seqF);
export const BOUNDS = [0, ...STARTS.slice(1).map((f) => Math.max(1, f - 5)), FRAMES];
const NSC = 24;
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < NSC; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };
const ease = (q: number) => q * q * (3 - 2 * q);

const heroStyle: Style3 = {
  stripeA: "#2563eb", stripeB: "#1e3a8a", bandana: "#172554", dots: "#eff6ff",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  mark: { t: "freckles" },
  hat: null,
  hair: { color: "#4a2c14", theta: 0.95, amp: 0.04, spikes: 3, tufts: 0, vol: 0.02 },
  clothes: [
    { t: "plain", color: "#2563eb" },
    { t: "panel", s0: 0.04, s1: 1.16, a: 0.07, color: "#1d4ed8" },
    { t: "band", s0: 0.52, s1: 0.64, color: "#60a5fa" },
    { t: "band", s0: 0.02, s1: 0.1, color: "#172554" },
    { t: "buttons", ang: 0.3, s0: 0.3, s1: 0.95, n: 3, r: 0.035, color: "#dbeafe" },
  ],
};
const childStyle: Style3 = {
  stripeA: "#f59e0b", stripeB: "#b45309", bandana: "#78350f", dots: "#fffbeb",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  hat: null,
  hair: { color: "#4a2c14", theta: 0.95, amp: 0.04, spikes: 3, tufts: 0, vol: 0.02 },
  clothes: [{ t: "plain", color: "#f59e0b" }, { t: "band", s0: 0.52, s1: 0.64, color: "#d97706" }],
};

function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// halka sabz park: darmiyan saaf, kinaron par darakht, purple nahi
const parkTex = tex(1024, 1024, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 1024);
  gr.addColorStop(0, "#bae6fd"); gr.addColorStop(0.42, "#a7d7a0"); gr.addColorStop(1, "#4d7c0f");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = "rgba(254,249,195,0.95)"; g.beginPath(); g.arc(870, 120, 58, 0, 7); g.fill();
  g.fillStyle = "rgba(255,255,255,0.85)";
  for (const [x, y, s] of [[180, 110, 1], [520, 80, 0.7]] as [number, number, number][]) {
    g.beginPath(); g.ellipse(x, y, 90 * s, 30 * s, 0, 0, 7); g.ellipse(x + 60 * s, y + 8, 70 * s, 24 * s, 0, 0, 7); g.fill();
  }
  for (const x of [40, 960]) { // kinare ke darakht
    g.fillStyle = "#5b3a1e"; g.fillRect(x - 16, 470, 32, 554);
    g.fillStyle = "rgba(54,104,32,0.92)";
    g.beginPath(); g.arc(x, 420, 120, 0, 7); g.arc(x + (x < 512 ? 70 : -70), 480, 86, 0, 7); g.fill();
  }
  g.fillStyle = "rgba(255,255,255,0.07)";
  g.beginPath(); g.moveTo(380, 0); g.lineTo(520, 0); g.lineTo(700, 1024); g.lineTo(460, 1024); g.fill();
});
const floorTex = tex(1024, 512, (g) => {
  g.fillStyle = "#65a30d"; g.fillRect(0, 0, 1024, 512);
  g.fillStyle = "rgba(214,178,128,0.75)"; // park path darmiyan
  g.beginPath(); g.ellipse(512, 280, 500, 105, 0, 0, 7); g.fill();
  for (let i = 0; i < 60; i++) { g.fillStyle = i % 3 ? "rgba(77,124,15,0.55)" : "rgba(163,230,53,0.5)";
    g.beginPath(); g.ellipse((i * 173) % 1024, 30 + (i * 97) % 450, 16 + (i % 4) * 7, 6 + (i % 3) * 3, 0, 0, 7); g.fill(); }
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(2, 1);
const chipTex = (lines: string[], accent = "#fde047") => tex(640, 320, (g) => {
  g.clearRect(0, 0, 640, 320);
  g.beginPath(); g.roundRect(14, 14, 612, 292, 46);
  g.fillStyle = "rgba(20,83,45,0.94)"; g.fill();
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

/* ---------- bara asal dog: latke kaan, laal collar, oopar dum ---------- */
function buildDog() {
  const g = new THREE.Group(); const B = new Builder();
  const furM = M("#b07a45", 1), darkM = M("#2b1d12", 0.95), muzM = M("#f3e2c7", 0.95), earM = M("#7c4a21", 1);
  B.ball(1, furM, 0, 1.42, -0.25, [0.9, 0.86, 1.5]);                     // lamba jism
  B.ball(0.74, furM, 0, 1.52, 0.68, [0.96, 0.96, 0.95]);                 // seena
  B.ball(0.76, furM, 0, 1.46, -1.02, [0.98, 0.92, 0.9]);                 // pichla hissa
  B.ball(0.5, muzM, 0, 1.05, 0.3, [0.78, 0.6, 1.45]);                    // halka pait
  B.ball(0.34, M("#8a5a30", 1), -0.55, 1.75, -0.55, [0.5, 0.8, 1.1]);    // peeth ka dhabba
  g.add(B.done());
  const tail = new THREE.Group(); tail.position.set(0, 1.78, -1.62); g.add(tail);
  const TB = new Builder();
  TB.cyl(0.09, 1.05, furM, 0, 0.42, -0.3, [-0.55, 0, 0], 12, 0.06);      // dum oopar uthi
  TB.ball(0.11, muzM, 0, 0.86, -0.58, [1, 1.2, 1]);
  tail.add(TB.done());
  const head = new THREE.Group(); head.position.set(0, 1.98, 1.3); g.add(head);
  const HB = new Builder();
  HB.ball(0.56, furM, 0, 0, 0, [1, 0.94, 0.98]);                         // gol khopdi
  HB.ball(0.38, muzM, 0, -0.28, 0.44, [0.92, 0.66, 1.05]);               // lambi thoothni
  HB.ball(0.14, darkM, 0, -0.12, 0.84, [1.2, 0.8, 0.7]);                 // kaali naak
  HB.ball(0.085, darkM, -0.26, 0.18, 0.47); HB.ball(0.085, darkM, 0.26, 0.18, 0.47); // aankhein
  HB.ball(0.028, EM("#ffffff", 0.9), -0.23, 0.23, 0.54); HB.ball(0.028, EM("#ffffff", 0.9), 0.29, 0.23, 0.54);
  HB.cyl(0.5, 0.2, M("#dc2626", 0.8), 0, -0.52, -0.28, [0.5, 0, 0], 20, 0.5); // laal collar
  HB.ball(0.09, EM("#fbbf24", 0.7), 0, -0.78, 0.02, [1, 1.15, 0.4]);     // tag
  head.add(HB.done());
  const ears: THREE.Group[] = [];
  for (const ex of [-0.5, 0.5]) {
    const ear = new THREE.Group(); ear.position.set(ex, 0.42, -0.05); head.add(ear);
    const EB = new Builder();
    EB.ball(0.24, earM, ex < 0 ? -0.1 : 0.1, -0.34, 0, [0.72, 1.55, 0.5]); // latka kaan
    ear.add(EB.done()); ears.push(ear);
  }
  const jaw = new THREE.Group(); jaw.position.set(0, -0.42, 0.2); head.add(jaw);
  const JB = new Builder();
  JB.ball(0.3, muzM, 0, -0.06, 0.3, [0.88, 0.48, 1.0]);
  JB.ball(0.18, M("#f472b6", 0.7), 0, 0.02, 0.52, [0.7, 0.3, 1.0]);       // zubaan
  for (const tx of [-0.16, 0.16]) JB.cyl(0.03, 0.17, M("#fefce8", 0.6), tx, 0.08, 0.56, [Math.PI, 0, 0], 8, 0.005);
  jaw.add(JB.done());
  const legs: THREE.Group[] = [];
  for (const [lx, lz] of [[-0.5, 0.72], [0.5, 0.72], [-0.54, -1.02], [0.54, -1.02]] as [number, number][]) {
    const leg = new THREE.Group(); leg.position.set(lx, 1.22, lz); g.add(leg);
    const LB = new Builder();
    LB.cyl(0.18, 1.16, furM, 0, -0.55, 0, [0, 0, 0], 14, 0.22);
    LB.ball(0.24, muzM, 0, -1.14, 0.12, [1, 0.56, 1.3]);                  // panja
    leg.add(LB.done()); legs.push(leg);
  }
  g.userData = { head, jaw, legs, tail, ears };
  return g;
}
function animDog(dog: THREE.Group, mode: string, F: number) {
  const t = F / FPS;
  const { head, jaw, legs, tail, ears } = dog.userData as
    { head: THREE.Group; jaw: THREE.Group; legs: THREE.Group[]; tail: THREE.Group; ears: THREE.Group[] };
  const run = mode === "charge" || mode === "chase" || mode === "leave" || mode === "lunge";
  const sp = mode === "charge" || mode === "chase" ? 12 : 9;
  legs.forEach((leg, i) => {
    const ph = (i === 0 || i === 3) ? 0 : Math.PI;
    leg.rotation.x = run ? Math.sin(t * sp + ph) * 0.7 : Math.sin(t * 1.5 + i * 1.7) * 0.04;
  });
  dog.position.y += run ? Math.abs(Math.sin(t * sp)) * 0.1 : Math.sin(t * 2.0) * 0.018;
  head.rotation.x = mode === "sniff" ? 0.55 + Math.sin(t * 7) * 0.07
    : mode === "bark" ? -0.18 + Math.sin(t * 9) * 0.09
    : mode === "stare" ? 0.05 : Math.sin(t * (run ? sp : 1.9)) * 0.055;
  head.rotation.z = mode === "bored" ? Math.sin(t * 1.4) * 0.14 : Math.sin(t * 2.2) * 0.03;
  jaw.rotation.x = mode === "bark" || mode === "lunge"
    ? 0.3 + Math.abs(Math.sin(t * 9)) * 0.42 : 0.05 + Math.max(0, Math.sin(t * 2.4)) * 0.06;
  tail.rotation.y = Math.sin(t * (mode === "bark" || mode === "charge" ? 3.2 : 7.5)) *
    (mode === "bark" || mode === "charge" ? 0.18 : 0.42);               // khush dum tez, ghussa dum sakht
  ears.forEach((ear, i) => { ear.rotation.x = run ? Math.sin(t * sp + i) * 0.35 : Math.sin(t * 2.4 + i * 2) * 0.07; });
}

/* ---------- props: darakht kinare, bag, bicycle, nalka, medical sign ---------- */
function buildParkProps() {
  const g = new THREE.Group(); const B = new Builder();
  for (const [x, z, sc] of [[-2.7, -2.1, 1.0], [2.75, -2.1, 1.05], [-2.85, -0.8, 0.5], [2.9, -0.75, 0.55]] as [number, number, number][]) {
    B.ball(0.55 * sc, M("#4d7c0f", 1), x, 0.38 * sc, z, [1.35, 0.8, 1]);  // jhaadi kinare
    B.ball(0.38 * sc, M("#65a30d", 1), x + (x < 0 ? 0.4 : -0.4), 0.5 * sc, z + 0.1, [1.2, 0.8, 1]);
  }
  g.add(B.done());
  return g;
}
function buildTree() { // become-a-tree wala bara darakht, character ke peeche left
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.3, 3.6, M("#5b3a1e", 1), 0, 1.8, 0, [0, 0, 0.03], 14, 0.2);
  B.ball(1.25, M("#3f6212", 1), 0, 4.15, 0, [1.15, 0.95, 1]);
  B.ball(0.9, M("#65a30d", 1), -0.75, 3.6, 0.15, [1.1, 0.85, 1]);
  B.ball(0.85, M("#4d7c0f", 1), 0.78, 3.7, -0.1, [1.1, 0.85, 1]);
  g.add(B.done());
  return g;
}
function buildBag() { // bara backpack darmiyan rukawat
  const g = new THREE.Group(); const B = new Builder();
  B.box(0.95, 1.35, 0.55, M("#0f766e", 0.9), 0, 0.72, 0, 0.16);
  B.box(0.7, 0.55, 0.18, M("#14b8a6", 0.9), 0, 0.5, 0.36, 0.08);
  B.box(0.8, 0.18, 0.6, M("#134e4a", 0.9), 0, 1.42, 0, 0.07);
  B.cyl(0.06, 0.8, M("#f59e0b", 0.8), -0.3, 0.78, 0.34, [0, 0, 0], 10);
  B.cyl(0.06, 0.8, M("#f59e0b", 0.8), 0.3, 0.78, 0.34, [0, 0, 0], 10);
  g.add(B.done());
  return g;
}
function buildBicycle() {
  const g = new THREE.Group();
  const wheel = (x: number) => {
    const w = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.05, 10, 36), M("#1f2937", 0.7));
    w.position.set(x, 0.55, 0); g.add(w);
    const hub = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), M("#9ca3af", 0.5));
    hub.position.set(x, 0.55, 0); g.add(hub);
  };
  wheel(-0.75); wheel(0.75);
  const B = new Builder();
  B.cyl(0.045, 1.35, M("#dc2626", 0.6), 0, 0.92, 0, [0, 0, Math.PI / 2.35], 10);
  B.cyl(0.045, 1.15, M("#dc2626", 0.6), -0.28, 0.95, 0, [0, 0, -0.62], 10);
  B.cyl(0.045, 0.85, M("#dc2626", 0.6), 0.52, 0.95, 0, [0, 0, 0.5], 10);
  B.box(0.42, 0.09, 0.3, M("#374151", 0.8), -0.52, 1.42, 0, 0.04);         // seat
  B.cyl(0.04, 0.72, M("#6b7280", 0.5), 0.78, 1.48, 0, [Math.PI / 2, 0, 0], 10); // handle
  B.box(0.5, 0.8, 0.08, M("#ea580c", 0.9), 0.72, 1.05, 0.3, 0.03, [0.15, 0, 0.12]); // jacket handle par
  g.add(B.done());
  return g;
}
function buildFaucet() { // zakham dhona: bara nalka + paani + jhaag
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.16, 2.2, M("#9ca3af", 0.45), 0.55, 1.1, 0, [0, 0, 0], 14);
  B.cyl(0.14, 1.15, M("#d1d5db", 0.45), 0, 2.18, 0, [0, 0, Math.PI / 2], 14);
  B.cyl(0.17, 0.34, M("#6b7280", 0.45), -0.52, 2.02, 0, [0, 0, 0], 14);
  B.ball(0.2, M("#dc2626", 0.6), 0.55, 2.42, 0, [1.25, 0.55, 1.25]);      // handle
  B.box(1.7, 0.22, 1.0, M("#e5e7eb", 0.6), -0.25, 0.32, 0.1, 0.08);       // basin
  B.cyl(0.09, 1.55, M("#7dd3fc", 0.3), -0.52, 1.12, 0, [0, 0, 0], 12, 0.12); // paani ki dhaar
  for (let i = 0; i < 9; i++)
    B.ball(0.1 + (i % 3) * 0.045, M("#ffffff", 0.4), -0.85 + (i % 4) * 0.24, 0.5 + (i % 2) * 0.13, 0.22 - (i % 3) * 0.16);
  g.add(B.done());
  return g;
}
function buildMedical() { // safed board laal cross
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.07, 1.7, M("#6b7280", 0.6), 0, 0.85, 0, [0, 0, 0], 10);
  B.box(1.35, 1.35, 0.12, M("#ffffff", 0.6), 0, 2.25, 0, 0.1);
  B.box(0.34, 0.95, 0.08, M("#dc2626", 0.6), 0, 2.25, 0.1, 0.03);
  B.box(0.95, 0.34, 0.08, M("#dc2626", 0.6), 0, 2.25, 0.1, 0.03);
  g.add(B.done());
  return g;
}

const F_ = (p: Partial<Face>): Face => ({ eyes: "O", mouth: "line", brows: { ang: 0.05, height: 0.01 }, ...p });
const panic = F_({ mouth: "o", mouthOpen: 0.85, brows: { ang: -0.32, height: 0.09 } });
const blank = F_({ mouth: "o", mouthOpen: 0.55, brows: { ang: -0.22, height: 0.06 } });
const smile = F_({ mouth: "smile", mouthOpen: 0.7, brows: { ang: 0.1, height: 0.03 } });
const proud = F_({ mouth: "smile", mouthOpen: 0.55, brows: { ang: 0.16, height: 0.02 } });
const stern = F_({ mouth: "teeth", brows: { ang: 0.34, height: -0.02 } });
const calm = F_({ mouth: "line", brows: { ang: 0.02, height: 0 } });
const standFeet = { footR: { p: [-0.35, -1.18, 0.08] as V3, heading: 0 }, footL: { p: [0.35, -1.18, 0.08] as V3, heading: 0 } };
// TREE POSE saaf: side-on halka turn, haath neeche bandhe darmiyan, sar jhuka, nazar neeche
const treePose: Partial<Pose3> = { handR: [0.1, 0.4, 0.82], handL: [-0.1, 0.4, 0.82],
  head: { turn: 0.18, tilt: 0.38 }, face: calm };
const POSES: Partial<Pose3>[] = [
  { handR: [1.0, 1.85, 0.6], handL: [-0.95, 1.75, 0.6], head: { turn: 0.42, tilt: -0.06 }, face: panic },   // 0 hook charge
  { handR: [0.85, 1.0, 0.62], handL: [-0.8, 1.35, 0.62], head: { turn: 0.65, tilt: 0.08 }, face: panic },   // 1 bhaagna
  { handR: [1.02, 1.6, 0.64], handL: [-0.9, 1.4, 0.62], head: { turn: 0.45, tilt: -0.05 }, face: stern },   // 2 chillana
  { handR: [0.8, 0.95, 0.6], handL: [-0.8, 0.95, 0.6], head: { turn: 0.55, tilt: 0.02 }, face: stern },     // 3 ghoorna
  { ...treePose },                                                                                            // 4 darakht bano
  { ...treePose },                                                                                            // 5 side-on still
  { ...treePose },                                                                                            // 6 haath bandhe nazar neeche
  { ...treePose },                                                                                            // 7 soonghne do
  { ...treePose },                                                                                            // 8 bore ho kar jata
  { ...treePose, head: { turn: 0.4, tilt: 0.3 } },                                                            // 9 peeche hato
  { ...treePose, head: { turn: 0.35, tilt: 0.28 } },                                                          // 10 bhaagna nahi
  { handR: [0.95, 1.25, 0.66], handL: [-0.75, 1.05, 0.62], head: { turn: 0.45, tilt: 0.02 }, face: stern }, // 11 bag darmiyan
  { handR: [0.9, 1.35, 0.64], handL: [-0.8, 1.1, 0.62], head: { turn: 0.42, tilt: 0.03 }, face: proud },    // 12 jacket/bicycle
  { handR: [0.62, 1.8, 0.5], handL: [-0.62, 1.8, 0.5], head: { turn: 0.1, tilt: 0.42 }, face: panic },      // 13 ball bano
  { handR: [0.62, 1.85, 0.5], handL: [-0.62, 1.85, 0.5], head: { turn: 0.05, tilt: 0.45 }, face: blank },   // 14 kaan/gardan
  { handR: [0.62, 1.85, 0.5], handL: [-0.62, 1.85, 0.5], head: { turn: 0.05, tilt: 0.45 }, face: calm },    // 15 stillness
  { handR: [1.05, 1.15, 0.66], handL: [-0.72, 0.85, 0.62], head: { turn: 0.45, tilt: 0.22 }, face: blank }, // 16 zakham dho
  { handR: [0.72, 1.95, 0.55], handL: [-0.8, 1.05, 0.6], head: { turn: 0.3, tilt: 0.05 }, face: blank },   // 17 medical/phone
  { ...treePose, head: { turn: 0.38, tilt: 0.3 } },                                                           // 18 har dog alag
  { ...treePose },                                                                                            // 19 recap
  { handR: [0.85, 1.45, 0.64], handL: [-0.7, 0.9, 0.62], head: { turn: 0.2, tilt: 0.12 }, face: smile },    // 20 bachay sikhao
  { ...treePose, face: proud },                                                                               // 21 calm tree
  { ...treePose, face: proud },                                                                               // 22 quiet feet/hands
  { handR: [1.0, 1.85, 0.58], handL: [-0.72, 0.62, 0.62], head: { turn: 0.35, tilt: 0.03 }, face: smile },  // 23 comment
];
const BLINKS = [96, 201, 310, 413, 518, 631, 714, 792, 907, 982, 1070, 1172, 1279, 1367, 1475, 1565, 1640, 1717, 1812, 1918, 2000, 2115, 2206, 2293, 2378, 2468, 2558, 2635]; // natural blink every 2.5-3.8s (Ali 26 Dec)
const TREE_SCENES = [4, 5, 6, 7, 8, 9, 10, 18, 19, 21, 22];
function animPose(sc: number, F: number): Pose3 {
  const t = F / FPS, q = sceneQ(F);
  const pose: Pose3 = JSON.parse(JSON.stringify({ hips: [0, 0, 0], turn: 0, ...standFeet, face: smile, ...POSES[sc] }));
  const breath = Math.sin(t * 2.6);
  pose.face.blink = Math.max(pose.face.blink ?? 0, blinkAt(F, BLINKS));
  const tk = talk(F, WORDS);
  if (TREE_SCENES.includes(sc)) {
    // TREE POSE: jism bilkul still, sirf saans + aankh — yehi asal sabak hai,
    // camera tez hilta rahe ga taake frame static na lage
    pose.turn = 0.32;
    pose.hips[1] += breath * 0.012;
    pose.face.eyesY = -0.02 + Math.sin(t * 0.8) * 0.006; // nazar neeche
    if (pose.head) pose.head.tilt = (pose.head.tilt ?? 0) + Math.sin(t * 1.1) * 0.012;
    if (sc === 9 || sc === 10) { const step = Math.sin(t * 2.2); // aahista ulta kadam
      pose.footR.p = [-0.35, -1.18 + Math.max(0, step) * 0.1, 0.08 - Math.max(0, step) * 0.14];
      pose.footL.p = [0.35, -1.18 + Math.max(0, -step) * 0.1, 0.08 - Math.max(0, -step) * 0.14]; }
    return pose;
  }
  pose.hips[1] += breath * 0.016 + Math.abs(Math.sin(t * 3.4)) * 0.025;
  if (pose.head) { pose.head.tilt = (pose.head.tilt ?? 0) + Math.sin(t * 1.7) * 0.03;
    pose.head.turn = (pose.head.turn ?? 0) + Math.sin(t * 1.2) * 0.045; }
  pose.handL[1] += breath * 0.02 + Math.sin(F * 2.6 + 1.4) * 0.015;
  pose.handR[1] += Math.sin(F * 2.9) * 0.015;
  pose.face.eyesY = Math.sin(t * 0.9) * 0.012;
  if (tk.talking) { pose.face.mouth = "talk"; pose.face.talk = tk.mouth; }
  if (sc === 0) { pose.hips[1] += Math.abs(Math.sin(t * 6.4)) * 0.06;
    pose.handR[0] += Math.sin(F * 1.9) * 0.2; pose.handR[1] += Math.cos(F * 1.9) * 0.16;
    pose.handL[0] += Math.cos(F * 1.9) * 0.2; pose.handL[1] += Math.sin(F * 1.9) * 0.16;
    if (pose.head) pose.head.turn += Math.sin(t * 5.0) * 0.1; }
  if (sc === 1) { const sn = Math.sin(t * 11), c = Math.cos(t * 11); // asal bhaagna
    pose.turn = -0.5; pose.lean = [-0.14, 0];
    pose.footR.p = [-0.35 + sn * 0.5, -1.18 + Math.max(0, c) * 0.42, 0.1];
    pose.footL.p = [0.35 - sn * 0.5, -1.18 + Math.max(0, -c) * 0.42, 0.1];
    pose.handR = [0.8 + c * 0.28, 1.05 + sn * 0.3, 0.65];
    pose.handL = [-0.78 - c * 0.28, 1.05 - sn * 0.3, 0.65];
    pose.hips[1] += Math.abs(Math.sin(t * 11)) * 0.09;
    if (pose.head) pose.head.turn = 0.72 + Math.sin(t * 3.2) * 0.08; }
  if (sc === 2) { pose.handR = [1.02 + Math.sin(F * 2.6) * 0.1, 1.6 + Math.cos(F * 2.6) * 0.1, 0.64];
    pose.hips[1] += Math.abs(Math.sin(t * 4.8)) * 0.05;
    pose.footR.p[0] = -0.52; pose.footL.p[0] = 0.52; }
  if (sc === 3) { pose.lean = [0.16, 0]; pose.footR.p[0] = -0.46; pose.footL.p[0] = 0.46;
    if (pose.head) pose.head.turn = 0.58 + Math.sin(t * 1.4) * 0.04; }
  if (sc === 11 || sc === 12) { pose.handR = [0.95, 1.28 + Math.sin(t * 3.0) * 0.07, 0.66];
    pose.footR.p[0] = -0.5; pose.footL.p[0] = 0.5; }
  if ([13, 14, 15].includes(sc)) { // ball: simta jism, haath kaan/gardan par, still
    pose.lean = [0.52, 0]; pose.hips[1] -= 0.52;
    pose.footR.p = [-0.3, -0.62, 0.42]; pose.footL.p = [0.3, -0.62, 0.42];
    pose.handR = [0.6, 1.82 + Math.sin(t * 2.2) * 0.015, 0.5];
    pose.handL = [-0.6, 1.82 + Math.cos(t * 2.2) * 0.015, 0.5]; }
  if (sc === 16) { pose.handR = [1.05 + Math.sin(t * 6.5) * 0.12, 1.12 + Math.cos(t * 6.5) * 0.08, 0.66]; } // ragadna
  if (sc === 17) { pose.handR = [0.7, 1.98 + Math.sin(t * 2.4) * 0.03, 0.55]; }
  if (sc === 20) { pose.handR = [0.85, 1.45 + Math.sin(t * 2.8) * 0.09, 0.64]; }
  if (sc === 23) { pose.handR[0] = 1.0 + Math.sin(F * 2.2) * 0.2;
    pose.handR[1] = 1.88 + Math.cos(F * 2.2) * 0.08;
    pose.handL = [-0.72, 0.6 + Math.sin(t * 3.4) * 0.07, 0.64];
    pose.hips[1] += Math.abs(Math.sin(t * 3.6)) * 0.045; }
  void q;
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
  // horizontal rang-bandiyan topic rang par (park hara, sunehri strip)
  flat(28,0.42,"#f59e0b",0,7.95,-3.52);
  flat(28,1.5,"#65a30d",0,4.9,-3.53,0,0.45);
  flat(28,0.9,"#365314",0,2.15,-3.53,0,0.42);
  // converging zameen lakeerein subject/vanishing point ki taraf
  for (const sx of [-2.6,-1.3,0,1.3,2.6]) {
    const len=7.5, ang=Math.atan2(3.2, sx===0?0.001:-sx)*0+Math.atan2(-sx,7.5);
    const m=new THREE.Mesh(new THREE.BoxGeometry(0.07,0.02,len),
      new THREE.MeshBasicMaterial({color:"#fef9c3",transparent:true,opacity:0.4,depthWrite:false}));
    m.position.set(sx*0.62,0.015,0.4); m.rotation.y=ang; m.userData.noInk=true; g.add(m);
  }
  // kata hua foreground prop: park baarh neeche-left kinare se kati, khambe zameen par
  const fg=new THREE.Group(); fg.name="bgFg";
  for (const ry of [0.42,0.14]) {
    const rail=new THREE.Mesh(new THREE.BoxGeometry(2.9,0.13,0.1),M("#fef3c7",0.75));
    rail.position.set(-2.85,ry,2.25); rail.rotation.z=0.03; fg.add(rail);
  }
  for (const px of [-3.6,-2.95,-2.3,-1.65]) {
    const picket=new THREE.Mesh(new THREE.BoxGeometry(0.17,0.95,0.12),M("#fde68a",0.8));
    picket.position.set(px,0.12,2.22); fg.add(picket);
    const tip=new THREE.Mesh(new THREE.ConeGeometry(0.13,0.22,4),M("#fde68a",0.8));
    tip.position.set(px,0.68,2.22); tip.rotation.y=Math.PI/4; fg.add(tip);
  }
  // dusra kata prop right kinare: kata jhaad zameen se juda
  const bush=new THREE.Mesh(new THREE.SphereGeometry(0.55,18,14),M("#3f6212",0.9));
  bush.position.set(2.25,0.12,2.2); bush.scale.set(1.15,0.75,0.8); fg.add(bush);
  const bush2=new THREE.Mesh(new THREE.SphereGeometry(0.38,16,12),M("#4d7c0f",0.9));
  bush2.position.set(1.95,0.34,2.25); bush2.scale.set(1.1,0.8,0.8); fg.add(bush2);
  const sh=new THREE.Mesh(new THREE.CircleGeometry(1.0,28),
    new THREE.MeshBasicMaterial({color:"#1a2e05",transparent:true,opacity:0.42,depthWrite:false}));
  sh.rotation.x=-Math.PI/2; sh.scale.set(1.15,0.2,1); sh.position.set(-2.7,0.02,2.32); sh.userData.noInk=true; fg.add(sh);
  g.add(fg);
  return g;
}

function mountWorld(scene: THREE.Scene, gl: THREE.WebGLRenderer) {
  gl.shadowMap.enabled = false; gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.18;
  const L = mountLights(scene, gl);
  const root = new THREE.Group(); scene.add(root);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(26, 18), MT(parkTex, 0.98));
  wall.position.set(0, 4.2, -3.6); wall.userData.noInk = true; root.add(wall);
  const warmKey = new THREE.PointLight("#fff2cc", 18, 20, 1.6); warmKey.position.set(-1.8, 4.6, 3.4); root.add(warmKey);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 15), MT(floorTex, 0.95));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -0.02, 1.6); floor.receiveShadow = true; floor.userData.noInk = true; root.add(floor);
  root.add(bgStyleLayer());
  root.add(buildParkProps());
  const tree = buildTree(); tree.position.set(-2.45, 0, -1.7); root.add(tree);
  const dog = buildDog(); root.add(dog);
  const bag = buildBag(); root.add(bag);
  const bicycle = buildBicycle(); root.add(bicycle);
  const faucet = buildFaucet(); root.add(faucet);
  const medical = buildMedical(); root.add(medical);
  const waves: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const w = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 8, 40, Math.PI * 1.15),
      new THREE.MeshBasicMaterial({ color: "#fbbf24", transparent: true, opacity: 0.8, depthWrite: false }));
    w.rotation.z = -Math.PI * 0.58; w.userData.noInk = true; w.renderOrder = 4;
    root.add(w); waves.push(w);
  }
  const chipAt = (lines2: string[], w: number, x = 0.1, y = 5.42, accent?: string) => {
    const c = chip(lines2, w, accent); c.position.set(x, y, 0.25); root.add(c); return c;
  };
  const chips: Record<string, THREE.Mesh> = {
    chase: chipAt(["RUNNING", "= CHASE"], 2.6, 0.1, 5.42, "#fca5a5"),
    shout: chipAt(["SHOUTING", "MAKES IT WORSE"], 2.9, 0.1, 5.42, "#fca5a5"),
    stare: chipAt(["STARING", "= CHALLENGE"], 2.7, 0.1, 5.42, "#fca5a5"),
    tree: chipAt(["BECOME", "A TREE"], 2.5, 0.1, 5.42, "#a3e635"),
    sideOn: chipAt(["SIDE ON", "STAND STILL"], 2.7, 0.1, 5.42, "#a3e635"),
    handsEyes: chipAt(["HANDS LOW", "EYES DOWN"], 2.7, 0.1, 5.42, "#a3e635"),
    sniff: chipAt(["LET IT", "SNIFF"], 2.3, 0.1, 5.42, "#fde047"),
    boring: chipAt(["BE BORING", "IT LEAVES"], 2.7, 0.1, 5.42, "#a3e635"),
    backOff: chipAt(["BACK OFF", "SLOWLY"], 2.6, 0.1, 5.42, "#a3e635"),
    noRun: chipAt(["NO RUNNING", "NO WAVING"], 2.8, 0.1, 5.42, "#fca5a5"),
    barrier: chipAt(["PUT A BAG", "BETWEEN YOU"], 2.8, 0.1, 5.42, "#fde047"),
    giveThat: chipAt(["GIVE IT", "THAT INSTEAD"], 2.8, 0.1, 5.42, "#a3e635"),
    ball: chipAt(["CURL INTO", "A BALL"], 2.6, 0.1, 5.42, "#fde047"),
    earsNeck: chipAt(["COVER EARS", "AND NECK"], 2.7, 0.1, 5.42, "#a3e635"),
    stillness: chipAt(["STILLNESS", "ENDS IT"], 2.6, 0.1, 5.42, "#a3e635"),
    wash: chipAt(["WASH IT", "SOAP + WATER"], 2.8, 0.1, 5.42, "#7dd3fc"),
    medical: chipAt(["GET MEDICAL", "ADVICE"], 2.8, 0.1, 5.42, "#fca5a5"),
    different: chipAt(["EVERY DOG", "IS DIFFERENT"], 2.8, 0.1, 5.42, "#fde047"),
    recapTree: chipAt(["TREE"], 1.6, -1.5, 5.35, "#a3e635"),
    recapSide: chipAt(["SIDE ON"], 1.8, 0, 5.62, "#a3e635"),
    recapEyes: chipAt(["EYES DOWN"], 1.9, 1.5, 5.35, "#a3e635"),
    teach: chipAt(["TEACH", "CHILDREN"], 2.5, 0.1, 5.42, "#a3e635"),
    calmTree: chipAt(["CALM TREE", "SAFER"], 2.6, 0.1, 5.42, "#a3e635"),
    quiet: chipAt(["QUIET FEET", "QUIET HANDS"], 2.8, 0.1, 5.42, "#a3e635"),
    freeze: chipAt(["RUN OR", "FREEZE?"], 2.5, 0.1, 5.42, "#fde047"),
  };
  // VFX: dhool ke ghubar dog ke panjon se (charge/bark/lunge), zameen se uth kar peeche phailte
  const dust: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 10),
      new THREE.MeshBasicMaterial({ color: "#d6c7ae", transparent: true, opacity: 0.4, depthWrite: false }));
    d.userData.noInk = true; d.renderOrder = 3; root.add(d); dust.push(d);
  }
  const xIcon = icon("x", 1.2); root.add(xIcon);
  const tickIcon = icon("tick", 1.2); root.add(tickIcon);
  const chars = new THREE.Group(); chars.scale.setScalar(D); root.add(chars);

  const apply = (sc: number, F: number) => {
    const t = F / FPS, q = sceneQ(F), e = ease(q);
    waves.forEach((w, i) => {
      w.visible = sc === 2;
      if (!w.visible) return;
      const u = (t * 0.6 + i / 3) % 1;
      w.position.set(mix(-0.42, 0.42, u), 2.85 + Math.sin(u * 5) * 0.06, 0.1);
      w.scale.setScalar(0.55 + u * 1.6);
      (w.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - u);
    });
    tree.visible = [4, 5, 6, 19, 21].includes(sc);
    bag.visible = sc === 11;
    if (bag.visible) { bag.position.set(0.18, 0.02, -1.05); bag.rotation.y = 0.25 + Math.sin(t * 2.2) * 0.05; }
    bicycle.visible = sc === 12;
    if (bicycle.visible) { bicycle.position.set(0.3, 0.02, -1.2); bicycle.rotation.y = -0.35; }
    faucet.visible = sc === 16;
    if (faucet.visible) faucet.position.set(1.15, 0.02, -1.15);
    medical.visible = sc === 17;
    if (medical.visible) medical.position.set(1.55, 0.02, -1.7);
    // ---- EK dog, character left, dog right, saaf faasla, size consistent ----
    dog.visible = ![16, 17].includes(sc);
    dog.rotation.set(0, 0, 0);
    const DS = 1.0;
    let mode = "idle";
    const place = (x: number, y: number, z: number, ry: number, sc2 = DS) => {
      dog.position.set(x, y, z); dog.scale.setScalar(sc2); dog.rotation.y = ry; };
    if (sc === 0) { mode = "charge"; place(mix(2.05, 1.68, e), 0.05, -1.95, -Math.PI / 2); }
    else if (sc === 1) { mode = "chase"; place(1.7, 0.05, -1.95, -Math.PI / 2); }
    else if (sc === 2) { mode = "bark"; place(mix(1.85, 1.66, e), 0, -1.95, -1.05); }
    else if (sc === 3) { mode = "stare"; place(1.66, 0, -1.95, -1.0); }
    else if (sc === 4) { mode = "stare"; place(1.7, 0, -2.0, -1.0); }
    else if (sc === 5) { mode = "idle"; place(1.7, 0, -2.0, -1.0); }
    else if (sc === 6) { mode = "idle"; place(1.68, 0, -2.0, -1.0); }
    else if (sc === 7) { mode = "sniff"; place(mix(1.72, 1.5, e), 0, -1.95, -1.08); } // qareeb soonghta, chipka nahi
    else if (sc === 8) { mode = "bored"; place(mix(1.55, 1.85, e), 0, mix(-1.95, -2.35, e), mix(-1.05, Math.PI / 2.6, e), mix(DS, 0.94, e)); }
    else if (sc === 9) { mode = "leave"; place(mix(1.85, 2.05, e), 0, -2.45, Math.PI / 2.6, 0.92); }
    else if (sc === 10) { mode = "leave"; place(2.0, 0, -2.55, Math.PI / 2.6, 0.9); }
    else if (sc === 11) { mode = "bark"; place(1.78, 0, -2.05, -1.05); } // bag darmiyan, dog peeche
    else if (sc === 12) { mode = "bark"; place(1.95, 0, -2.4, -1.05, 0.94); } // bicycle darmiyan
    else if (sc === 13) { mode = "lunge"; place(mix(1.85, 1.64, e), 0.08, -1.95, -1.05); }
    else if (sc === 14) { mode = "sniff"; place(1.6, 0, -1.95, -1.08); }
    else if (sc === 15) { mode = "bored"; place(mix(1.62, 1.88, e), 0, mix(-1.95, -2.35, e), mix(-1.05, Math.PI / 2.6, e), mix(DS, 0.94, e)); }
    else if (sc === 18) { mode = "idle"; place(1.74, 0, -2.1, -1.0, 0.98); }
    else if (sc === 19) { mode = "idle"; place(1.74, 0, -2.1, -1.0, 0.98); }
    else if (sc === 20) { mode = "idle"; place(1.85, 0, -2.35, -1.0, 0.9); }
    else if (sc === 21) { mode = "leave"; place(mix(1.7, 1.95, e), 0, -2.3, Math.PI / 2.6, 0.92); }
    else if (sc === 22) { mode = "leave"; place(1.95, 0, -2.45, Math.PI / 2.6, 0.9); }
    else if (sc === 23) { mode = "leave"; place(mix(1.5, 1.8, e), 0, -2.3, Math.PI / 2, 0.9); }
    if (dog.visible) animDog(dog, mode, F);
    dust.forEach((d, i) => {
      d.visible = dog.visible && [0, 1, 2, 11, 12, 13].includes(sc);
      if (!d.visible) return;
      const u = (t * 1.3 + i / dust.length) % 1;
      d.position.set(dog.position.x + 0.35 + u * 1.0, 0.1 + u * 0.3, dog.position.z + 0.55 + (i % 3 - 1) * 0.18);
      const ds = 0.55 + u * 1.5; d.scale.set(ds, ds * 0.62, ds);
      (d.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - u);
    });

    const show = (c: THREE.Mesh, on: boolean) => { c.visible = on;
      if (on) c.scale.setScalar(0.94 + Math.sin(t * 3.6) * 0.035); };
    show(chips.chase, sc === 1); show(chips.shout, sc === 2); show(chips.stare, sc === 3);
    show(chips.tree, sc === 4); show(chips.sideOn, sc === 5); show(chips.handsEyes, sc === 6);
    show(chips.sniff, sc === 7); show(chips.boring, sc === 8); show(chips.backOff, sc === 9);
    show(chips.noRun, sc === 10); show(chips.barrier, sc === 11); show(chips.giveThat, sc === 12);
    show(chips.ball, sc === 13); show(chips.earsNeck, sc === 14); show(chips.stillness, sc === 15);
    show(chips.wash, sc === 16); show(chips.medical, sc === 17); show(chips.different, sc === 18);
    show(chips.recapTree, sc === 19); show(chips.recapSide, sc === 19); show(chips.recapEyes, sc === 19);
    show(chips.teach, sc === 20); show(chips.calmTree, sc === 21); show(chips.quiet, sc === 22);
    show(chips.freeze, sc === 23);
    const xOn = [1, 2, 3, 10].includes(sc), tickOn = [4, 5, 6, 8, 15, 19].includes(sc);
    xIcon.visible = xOn; tickIcon.visible = tickOn;
    const popS = 1 + Math.sin(t * 4.2) * 0.06;
    xIcon.position.set(-1.58, 4.32, -0.6); xIcon.scale.setScalar(popS * 0.82);
    tickIcon.position.set(0.28, 4.32, -0.6); tickIcon.scale.setScalar(popS * 0.82);
  };
  return {
    root, chars, apply,
    load: async () => { /* painted park hi background hai */ },
    update: (sc: number, cam: THREE.PerspectiveCamera) => {
      const e = L.blend("afternoon", "afternoon", 0);
      e.character.color = "#fff6e8"; e.character.ambient = "#eef6e8";
      L.light.fit(cam, 40, 26); scene.userData.camera = cam;
      INK.color.set("#2b1d12");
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
const PUNCH: [string, number][] = [["charging", 0], ["chase", 0], ["worse", 0], ["challenge", 0],
  ["tree", 0], ["still", 0], ["clasped", 0], ["sniff", 0], ["interest", 0], ["slowly", 0],
  ["waving", 0], ["certain", 0], ["bicycle", 0], ["ball", 0], ["neck", 0], ["excitement", 0],
  ["bites", 0], ["rabies", 0], ["magic", 0], ["move", 0], ["children", 0], ["safer", 0],
  ["best", 0], ["freeze", 0]];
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
  if ([13, 14, 15].includes(sc)) tgt[1] -= 0.35;
  return {
    pos: [mix(a[0], b[0], e) + sway, mix(a[1], b[1], e) + Math.sin(F * 0.1) * 0.02, mix(a[2], b[2], e)],
    target: tgt,
    fov: c.fov + mix(1.0, -1.0, e) - punchAt(F),
  };
};
const heroAt = (sc: number, F: number): { pos: V3; scale: number; rotZ: number } => {
  const t = F / FPS;
  const bob = Math.abs(Math.sin(t * 3.4)) * 0.035;
  if (sc === 1) return { pos: [-1.22, 1.2 + Math.abs(Math.sin(t * 11)) * 0.045, 0.05], scale: 1.86, rotZ: 0 };
  if ([13, 14, 15].includes(sc)) return { pos: [-1.25, 0.72 + Math.sin(t * 2.2) * 0.015, 0.08], scale: 1.86, rotZ: 0 };
  if (sc === 19 || sc === 20 || sc === 23) return { pos: [-0.98, 1.2 + bob, 0.08], scale: 1.84, rotZ: 0 };
  if (TREE_SCENES.includes(sc)) return { pos: [-1.3, 1.2 + Math.sin(t * 2.6) * 0.012, 0.05], scale: 1.86, rotZ: 0 };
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
    // bachay wala dusra character scene 20: hero ke saamne alag, tree pose seekhta
    let childG: THREE.Group | null = null;
    if (sc === 20) {
      const childWrap = new THREE.Group();
      childWrap.position.set(S.pos[0] / D + 1.55, 0.62 / D, S.pos[2] / D + 0.55);
      childWrap.scale.setScalar(1.02);
      const childPose: Pose3 = JSON.parse(JSON.stringify({ hips: [0, 0, 0], turn: 0.32, ...standFeet,
        handR: [0.1, 0.4, 0.82], handL: [-0.1, 0.4, 0.82],
        head: { turn: 0.18, tilt: 0.38 }, face: calm }));
      childPose.hips[1] += Math.sin(F / FPS * 2.6) * 0.012;
      childG = buildCharacter(childPose, childStyle, env);
      childWrap.add(childG);
      W.chars.add(childWrap);
      (wrap as unknown as { __childWrap?: THREE.Group }).__childWrap = childWrap;
    }
    W.chars.add(wrap);
    W.siteLight(W.chars, e); invalidate();
    return () => { const cw = (wrap as unknown as { __childWrap?: THREE.Group }).__childWrap; if (cw) W.chars.remove(cw); W.chars.remove(wrap); disposeCharacter(g); if (childG) disposeCharacter(childG); };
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
        <div style={{ fontSize: 80, whiteSpace: "nowrap" }}>RUN OR</div>
        <div style={{ fontSize: 96, whiteSpace: "nowrap" }}><span style={{ color: "#fca5a5" }}>SHOUT?</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#4d7c0f" }}>
    <ThreeCanvas width={WIDTH} height={HEIGHT} gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 60, near: 0.05, far: 400 }}>
      <Inner />
    </ThreeCanvas>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 82% 72% at 50% 46%, rgba(0,0,0,0) 58%, rgba(20,50,10,0.32) 100%)", pointerEvents: "none" }} />
    <Hook />
    <Captions />
  </AbsoluteFill>
);

const Root: React.FC = () => (
  <Composition id="ChristmasFilm" component={Film} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);
registerRoot(Root);
