// PaperD Films Survival Week 05 · "A Mountain Lion Watches You. Don't Run."
// Facts/caveat: NPS mountain lion safety (never run/crouch/turn back, face it,
// eye contact, look bigger, loud voice, lift kids without bending, back away,
// never approach, fight back if attacked; Southern California father + rock).
// Character FINAL lock: gol face + wahi torso, patli kaali lakir tangen/baazu,
// chhote haath 0.48, bandhe baal (ponytail), narangi trail-runner top.
// Background pathreela bhoora pahar (purple nahi), caption Style 8, hook pehle 5s,
// camera subject par continuously TEZ, asal character movement har scene.
// EK mountain lion har scene, character se saaf faasla — mixup bilkul nahi.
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
// 18 scenes, har beat ka subject wahi jis ki VO baat kare
const STARTS = ["A mountain lion", "Running feels", "Running can trigger", "Crouching is",
  "Turning your back", "So stop", "Do not approach", "Now make yourself", "Speak loudly",
  "Pick up small", "Back away slowly", "Most lions want", "But if it",
  "Stay on your", "Aim for the", "The National Park", "He fought off",
  "People have survived", "Remember", "Face it", "Keep children close", "Would you run"].map(seqF);
export const BOUNDS = [0, ...STARTS.slice(1).map((f) => Math.max(1, f - 5)), FRAMES];
const NSC = 22;
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < NSC; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };
const ease = (q: number) => q * q * (3 - 2 * q);

const heroStyle: Style3 = {
  stripeA: "#ea580c", stripeB: "#9a3412", bandana: "#7c2d12", dots: "#fff7ed",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  mark: { t: "freckles" },
  hat: null,
  hair: { color: "#3b2416", theta: 0.95, amp: 0.04, spikes: 3, tufts: 0, vol: 0.02 },
  ponytail: { color: "#3b2416", band: "#ea580c", az: -1.95, length: 0.42 },
  clothes: [
    { t: "plain", color: "#ea580c" },
    { t: "panel", s0: 0.04, s1: 1.16, a: 0.07, color: "#c2410c" },
    { t: "band", s0: 0.52, s1: 0.64, color: "#f97316" },
    { t: "band", s0: 0.02, s1: 0.1, color: "#431407" },
    { t: "buttons", ang: 0.3, s0: 0.3, s1: 0.95, n: 3, r: 0.035, color: "#ffedd5" },
  ],
};
const childStyle: Style3 = {
  stripeA: "#0ea5e9", stripeB: "#0369a1", bandana: "#075985", dots: "#fff7ed",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  hat: null,
  hair: { color: "#3b2416", theta: 0.95, amp: 0.04, spikes: 3, tufts: 0, vol: 0.02 },
  clothes: [{ t: "plain", color: "#0ea5e9" }, { t: "band", s0: 0.52, s1: 0.64, color: "#0284c7" }],
};

function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// pathreela bhoora pahar: darmiyan saaf, kinaron par chotiyan, purple nahi
const mountainTex = tex(1024, 1024, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 1024);
  gr.addColorStop(0, "#a67c52"); gr.addColorStop(0.55, "#7d5a3c"); gr.addColorStop(1, "#543d28");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = "rgba(254,243,199,0.10)"; g.beginPath(); g.arc(150, 130, 74, 0, 7); g.fill();
  for (const [x, h, w] of [[-40, 560, 420], [700, 640, 460]] as [number, number, number][]) {
    g.fillStyle = "rgba(87,64,43,0.85)";
    g.beginPath(); g.moveTo(x, 1024); g.lineTo(x + w / 2, 1024 - h); g.lineTo(x + w, 1024); g.fill();
    g.fillStyle = "rgba(231,229,228,0.8)";
    g.beginPath(); g.moveTo(x + w / 2 - 52, 1024 - h + 108); g.lineTo(x + w / 2, 1024 - h); g.lineTo(x + w / 2 + 52, 1024 - h + 108);
    g.lineTo(x + w / 2 + 18, 1024 - h + 84); g.lineTo(x + w / 2 - 14, 1024 - h + 96); g.fill();
  }
  g.fillStyle = "rgba(255,237,213,0.06)";
  g.beginPath(); g.moveTo(360, 0); g.lineTo(500, 0); g.lineTo(680, 1024); g.lineTo(450, 1024); g.fill();
});
const floorTex = tex(1024, 512, (g) => {
  g.fillStyle = "#8a6a48"; g.fillRect(0, 0, 1024, 512);
  g.fillStyle = "rgba(214,178,128,0.55)";
  g.beginPath(); g.ellipse(512, 270, 470, 110, 0, 0, 7); g.fill();
  for (let i = 0; i < 42; i++) { g.fillStyle = "rgba(120,90,60,0.5)";
    g.beginPath(); g.ellipse((i * 173) % 1024, 60 + (i * 97) % 390, 14 + (i % 4) * 7, 6 + (i % 3) * 3, 0, 0, 7); g.fill(); }
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(2, 1);
const chipTex = (lines: string[], accent = "#fde047") => tex(640, 320, (g) => {
  g.clearRect(0, 0, 640, 320);
  g.beginPath(); g.roundRect(14, 14, 612, 292, 46);
  g.fillStyle = "rgba(5,46,22,0.94)"; g.fill();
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


/* ---------- bara asal mountain lion (cougar): lamba jism, lambi dum, koi ayaal nahi ---------- */
function buildLion() {
  const g = new THREE.Group(); const B = new Builder();
  const furM = M("#c19a6b", 1), darkM = M("#2b1d12", 0.95), muzM = M("#efe3d0", 0.95), tipM = M("#4a3421", 1);
  B.ball(1, furM, 0, 1.5, -0.25, [0.92, 0.88, 1.55]);                    // lamba patla jism
  B.ball(0.72, furM, 0, 1.58, 0.72, [0.95, 0.95, 0.95]);                 // seena/kandhe
  B.ball(0.78, furM, 0, 1.52, -1.05, [0.98, 0.92, 0.9]);                 // pichla hissa
  B.ball(0.5, muzM, 0, 1.12, 0.35, [0.8, 0.62, 1.5]);                    // halka pait
  g.add(B.done());
  // lambi dum: peeche curve, kaala sira
  const tail = new THREE.Group(); tail.position.set(0, 1.72, -1.68); g.add(tail);
  const TB = new Builder();
  TB.cyl(0.11, 1.5, furM, 0, -0.55, -0.42, [0.62, 0, 0], 12, 0.085);
  TB.ball(0.14, tipM, 0, -1.18, -0.88, [1, 1.25, 1]);
  tail.add(TB.done());
  const head = new THREE.Group(); head.position.set(0, 2.02, 1.32); g.add(head);
  const HB = new Builder();
  HB.ball(0.56, furM, 0, 0, 0, [1, 0.94, 0.98]);                         // gol khopdi
  HB.ball(0.19, furM, -0.4, 0.46, -0.1, [1, 1, 0.55]); HB.ball(0.19, furM, 0.4, 0.46, -0.1, [1, 1, 0.55]); // chhote gol kaan
  HB.ball(0.1, tipM, -0.4, 0.5, -0.2); HB.ball(0.1, tipM, 0.4, 0.5, -0.2);
  HB.ball(0.36, muzM, 0, -0.26, 0.42, [1.0, 0.68, 0.95]);                // safed thoothni
  HB.ball(0.13, M("#9d4e4e", 0.7), 0, -0.1, 0.76, [1.25, 0.75, 0.7]);    // naak
  HB.ball(0.09, EM("#d97706", 0.85), -0.25, 0.16, 0.48); HB.ball(0.09, EM("#d97706", 0.85), 0.25, 0.16, 0.48); // amber aankhein
  HB.ball(0.042, darkM, -0.25, 0.16, 0.56); HB.ball(0.042, darkM, 0.25, 0.16, 0.56);
  HB.ball(0.025, EM("#ffffff", 0.9), -0.22, 0.21, 0.58); HB.ball(0.025, EM("#ffffff", 0.9), 0.28, 0.21, 0.58);
  head.add(HB.done());
  const jaw = new THREE.Group(); jaw.position.set(0, -0.36, 0.24); head.add(jaw);
  const JB = new Builder();
  JB.ball(0.3, muzM, 0, -0.08, 0.28, [0.9, 0.5, 0.95]);
  JB.ball(0.17, M("#7f1d1d", 0.8), 0, 0.03, 0.38, [0.85, 0.38, 0.85]);
  for (const tx of [-0.17, 0.17]) JB.cyl(0.032, 0.2, M("#fefce8", 0.6), tx, 0.1, 0.5, [Math.PI, 0, 0], 8, 0.005); // bare daant
  jaw.add(JB.done());
  const legs: THREE.Group[] = [];
  for (const [lx, lz] of [[-0.52, 0.78], [0.52, 0.78], [-0.56, -1.08], [0.56, -1.08]] as [number, number][]) {
    const leg = new THREE.Group(); leg.position.set(lx, 1.28, lz); g.add(leg);
    const LB = new Builder();
    LB.cyl(0.2, 1.22, furM, 0, -0.58, 0, [0, 0, 0], 14, 0.24);
    LB.ball(0.26, furM, 0, -1.2, 0.12, [1, 0.58, 1.3]);                  // bara panja
    for (let cI = -1; cI <= 1; cI++)
      LB.cyl(0.032, 0.24, M("#e7e5e4", 0.55), cI * 0.14, -1.26, 0.44, [Math.PI / 2.25, 0, 0], 8, 0.005);
    leg.add(LB.done()); legs.push(leg);
  }
  g.userData = { head, jaw, legs, tail };
  return g;
}
function animLion(lion: THREE.Group, mode: string, F: number) {
  const t = F / FPS;
  const { head, jaw, legs, tail } = lion.userData as { head: THREE.Group; jaw: THREE.Group; legs: THREE.Group[]; tail: THREE.Group };
  const run = mode === "chase" || mode === "leave" || mode === "lunge";
  const sp = mode === "lunge" ? 8.5 : 11;
  legs.forEach((leg, i) => {
    const ph = (i === 0 || i === 3) ? 0 : Math.PI;
    leg.rotation.x = run ? Math.sin(t * sp + ph) * 0.66
      : mode === "crouch" ? (i < 2 ? 0.5 : -0.35) + Math.sin(t * 2.2 + i) * 0.03
      : Math.sin(t * 1.5 + i * 1.7) * 0.045;
  });
  lion.position.y += run ? Math.abs(Math.sin(t * sp)) * 0.1 : Math.sin(t * 2.0) * 0.018;
  head.rotation.x = mode === "roar" || mode === "fight" ? -0.24 + Math.sin(t * 6) * 0.06
    : mode === "crouch" ? 0.3 : Math.sin(t * (run ? sp : 1.9)) * 0.055;
  head.rotation.z = mode === "listen" ? Math.sin(t * 1.6) * 0.13 : Math.sin(t * 2.2) * 0.03;
  jaw.rotation.x = mode === "roar" || mode === "fight" || mode === "lunge"
    ? 0.34 + Math.max(0, Math.sin(t * 5.4)) * 0.3 : 0.04 + Math.max(0, Math.sin(t * 1.8)) * 0.05;
  tail.rotation.y = Math.sin(t * (mode === "crouch" ? 4.6 : 2.4)) * (mode === "crouch" ? 0.4 : 0.22); // dum hilna = tension
  if (mode === "rear") { legs[0].rotation.x = -0.95 + Math.sin(t * 6.5) * 0.3; legs[1].rotation.x = -0.95 + Math.cos(t * 6.5) * 0.3; }
}


/* ---------- pathar set kinaron par, darmiyan saaf ---------- */
function buildRocks() {
  const g = new THREE.Group(); const B = new Builder();
  for (const [x, z, sc] of [[-2.6, -2.0, 1.0], [2.65, -2.0, 1.1], [-2.75, -0.9, 0.55], [2.8, -0.85, 0.6]] as [number, number, number][]) {
    B.ball(0.62 * sc, M("#78716c", 1), x, 0.3 * sc, z, [1.3, 0.72, 1]);
    B.ball(0.42 * sc, M("#a8a29e", 1), x + (x < 0 ? 0.4 : -0.4), 0.42 * sc, z + 0.12, [1.15, 0.7, 1]);
  }
  // jhaadi kinare par (hook scene aankhein yahin se)
  for (const x of [-2.45, 2.5]) {
    B.ball(0.5, M("#4d7c0f", 1), x, 0.42, -1.55, [1.3, 0.8, 1]);
    B.ball(0.36, M("#65a30d", 1), x + (x < 0 ? 0.35 : -0.35), 0.55, -1.45, [1.2, 0.8, 1]);
  }
  g.add(B.done());
  return g;
}
function buildRockLocal() {
  const g = new THREE.Group(); const B = new Builder();
  B.ball(0.3, M("#78716c", 1), 0, 0, 0, [1.25, 0.85, 1]);
  B.ball(0.19, M("#a8a29e", 1), 0.14, 0.13, 0.08, [1.1, 0.8, 1]);
  g.add(B.done());
  return g;
}
function buildStickLocal() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.04, 1.3, M("#54381f", 1), 0, 0.5, 0, [0, 0, 0.22], 10, 0.022);
  g.add(B.done());
  return g;
}
// jacket khuli hui: dono panel side par phailay (look bigger)
function buildJacketLocal() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(0.52, 0.95, 0.07, M("#c2410c", 0.9), -0.62, 0.62, 0.18, 0.03, [0, 0.5, 0.32]);
  B.box(0.52, 0.95, 0.07, M("#c2410c", 0.9), 0.62, 0.62, 0.18, 0.03, [0, -0.5, -0.32]);
  B.box(0.1, 0.9, 0.05, M("#ffedd5", 0.9), -0.38, 0.62, 0.3, 0.02, [0, 0.3, 0.18]);
  B.box(0.1, 0.9, 0.05, M("#ffedd5", 0.9), 0.38, 0.62, 0.3, 0.02, [0, -0.3, -0.18]);
  g.add(B.done());
  return g;
}

const F_ = (p: Partial<Face>): Face => ({ eyes: "O", mouth: "line", brows: { ang: 0.05, height: 0.01 }, ...p });
const panic = F_({ mouth: "o", mouthOpen: 0.85, brows: { ang: -0.32, height: 0.09 } });
const blank = F_({ mouth: "o", mouthOpen: 0.55, brows: { ang: -0.22, height: 0.06 } });
const smile = F_({ mouth: "smile", mouthOpen: 0.7, brows: { ang: 0.1, height: 0.03 } });
const proud = F_({ mouth: "smile", mouthOpen: 0.55, brows: { ang: 0.16, height: 0.02 } });
const stern = F_({ mouth: "teeth", brows: { ang: 0.34, height: -0.02 } });
const standFeet = { footR: { p: [-0.35, -1.18, 0.08] as V3, heading: 0 }, footL: { p: [0.35, -1.18, 0.08] as V3, heading: 0 } };
// haath hamesha torso ke saamne (z 0.55+), patli kaali lakir kandhe se haath tak saaf
const POSES: Partial<Pose3>[] = [
  { handR: [1.0, 1.85, 0.6], handL: [-0.95, 1.75, 0.6], head: { turn: 0.42, tilt: -0.06 }, face: panic },   // 0 hook
  { handR: [0.85, 1.0, 0.62], handL: [-0.8, 1.35, 0.62], head: { turn: 0.65, tilt: 0.08 }, face: panic },   // 1 bhaagna=prey
  { handR: [0.85, 1.0, 0.62], handL: [-0.8, 1.35, 0.62], head: { turn: 0.65, tilt: 0.08 }, face: panic },   // 2 chase
  { handR: [0.7, 0.55, 0.62], handL: [-0.7, 0.55, 0.62], head: { turn: 0.3, tilt: 0.3 }, face: blank },     // 3 jhukna
  { handR: [0.8, 0.95, 0.3], handL: [-0.8, 0.95, 0.3], head: { turn: 0, tilt: 0.12 }, face: blank },        // 4 peeth
  { handR: [1.12, 1.25, 0.6], handL: [-1.05, 1.25, 0.6], head: { turn: 0.4, tilt: 0 }, face: proud },       // 5 stop face
  { handR: [1.15, 1.35, 0.6], handL: [-0.85, 1.1, 0.6], head: { turn: 0.45, tilt: 0.03 }, face: proud },    // 6 rasta do
  { handR: [1.05, 2.08, 0.58], handL: [-1.0, 2.03, 0.58], head: { turn: 0.38, tilt: -0.05 }, face: proud }, // 7 bara dikho
  { handR: [1.0, 1.55, 0.62], handL: [-0.9, 1.4, 0.62], head: { turn: 0.42, tilt: -0.04 }, face: stern },   // 8 chillana
  { handR: [0.62, 1.05, 0.68], handL: [-0.62, 1.05, 0.68], head: { turn: 0.4, tilt: 0.02 }, face: stern },  // 9 bachay uthao
  { handR: [1.02, 1.95, 0.58], handL: [-0.97, 1.9, 0.58], head: { turn: 0.4, tilt: 0 }, face: proud },      // 10 peeche hato
  { handR: [0.95, 1.5, 0.6], handL: [-0.85, 1.35, 0.6], head: { turn: 0.42, tilt: 0.04 }, face: smile },    // 11 doori
  { handR: [1.0, 1.7, 0.62], handL: [-0.92, 1.45, 0.62], head: { turn: 0.45, tilt: -0.06 }, face: stern },  // 12 play dead nahi
  { handR: [0.98, 1.9, 0.66], handL: [-0.9, 1.55, 0.62], head: { turn: 0.45, tilt: -0.05 }, face: stern },  // 13 pathar/lathi
  { handR: [1.05, 1.85, 0.7], handL: [-0.85, 1.35, 0.62], head: { turn: 0.48, tilt: -0.04 }, face: stern }, // 14 chehra nishana
  { handR: [0.9, 1.45, 0.62], handL: [-0.85, 1.15, 0.6], head: { turn: 0.4, tilt: 0.03 }, face: blank },   // 15 NPS kahani
  { handR: [1.0, 1.95, 0.66], handL: [-0.95, 1.3, 0.62], head: { turn: 0.45, tilt: -0.06 }, face: stern },  // 16 walid pathar
  { handR: [0.98, 1.85, 0.6], handL: [-0.9, 1.5, 0.6], head: { turn: 0.4, tilt: -0.02 }, face: proud },     // 17 ladna bachata
  { handR: [1.05, 1.7, 0.6], handL: [-1.0, 1.7, 0.6], head: { turn: 0.35, tilt: 0 }, face: stern },         // 18 recap mana
  { handR: [1.02, 2.0, 0.58], handL: [-0.97, 1.95, 0.58], head: { turn: 0.4, tilt: -0.02 }, face: proud },  // 19 face/big/back
  { handR: [0.7, 1.0, 0.64], handL: [-0.85, 1.25, 0.6], head: { turn: 0.25, tilt: 0.06 }, face: smile },    // 20 bachay qareeb
  { handR: [1.0, 1.85, 0.58], handL: [-0.72, 0.62, 0.62], head: { turn: 0.35, tilt: 0.03 }, face: smile },  // 21 comment
];
const BLINKS = [97, 191, 293, 399, 479, 571, 663, 774, 853, 948, 1036, 1122, 1222, 1330, 1444, 1533, 1628, 1718, 1806, 1917, 2004, 2079, 2184, 2283, 2362, 2456, 2545, 2649]; // natural blink every 2.5-3.8s (Ali 26 Dec)
function animPose(sc: number, F: number): Pose3 {
  const t = F / FPS, q = sceneQ(F);
  const pose: Pose3 = JSON.parse(JSON.stringify({ hips: [0, 0, 0], turn: 0, ...standFeet, face: smile, ...POSES[sc] }));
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
  const runPose = (speed: number) => { // asal bhaagna: tangen cycle, baazu pump
    const sn = Math.sin(t * speed), c = Math.cos(t * speed);
    pose.turn = -0.5; pose.lean = [-0.14, 0];
    pose.footR.p = [-0.35 + sn * 0.5, -1.18 + Math.max(0, c) * 0.42, 0.1];
    pose.footL.p = [0.35 - sn * 0.5, -1.18 + Math.max(0, -c) * 0.42, 0.1];
    pose.handR = [0.8 + c * 0.28, 1.05 + sn * 0.3, 0.65];
    pose.handL = [-0.78 - c * 0.28, 1.05 - sn * 0.3, 0.65];
    pose.hips[1] += Math.abs(Math.sin(t * speed)) * 0.09;
    if (pose.head) pose.head.turn = 0.72 + Math.sin(t * 3.2) * 0.08; };
  if (sc === 0) { pose.hips[1] += Math.abs(Math.sin(t * 6.4)) * 0.06;
    pose.handR[0] += Math.sin(F * 1.9) * 0.2; pose.handR[1] += Math.cos(F * 1.9) * 0.16;
    pose.handL[0] += Math.cos(F * 1.9) * 0.2; pose.handL[1] += Math.sin(F * 1.9) * 0.16;
    if (pose.head) pose.head.turn += Math.sin(t * 5.0) * 0.1; }
  if (sc === 1 || sc === 2) runPose(11);
  if (sc === 3) { pose.lean = [0.42, 0]; pose.hips[1] -= 0.34; // jhuka hua, chhota
    pose.footR.p[0] = -0.42; pose.footL.p[0] = 0.42;
    pose.handR[1] += Math.sin(t * 3.0) * 0.05; pose.handL[1] += Math.cos(t * 3.0) * 0.05; }
  if (sc === 4) { pose.turn = Math.PI; // peeth lion ki taraf (ghalat)
    pose.hips[1] -= 0.06; pose.lean = [0.1, 0];
    if (pose.head) pose.head.turn = Math.sin(t * 2.2) * 0.12; }
  if (sc === 5 || sc === 19) { pose.footR.p[0] = -0.52; pose.footL.p[0] = 0.52; pose.hips[1] -= 0.04; }
  if (sc === 6) { pose.handR = [1.18, 1.38 + Math.sin(t * 3.2) * 0.08, 0.62]; // rasta ishara
    pose.footR.p[0] = -0.48; pose.footL.p[0] = 0.48; }
  if (sc === 7 || sc === 10) { const w = Math.sin(t * 1.9); // baazu oopar lehrana
    pose.handR = [1.05 + w * 0.14, 2.08 + Math.cos(t * 1.9) * 0.07, 0.58];
    pose.handL = [-1.0 - w * 0.14, 2.03 + Math.sin(t * 1.9 + 1) * 0.07, 0.58];
    pose.footR.p[0] = -0.5; pose.footL.p[0] = 0.5; }
  if (sc === 8) { pose.handR = [1.02 + Math.sin(F * 2.6) * 0.1, 1.6 + Math.cos(F * 2.6) * 0.1, 0.64]; // chillana ishara
    pose.hips[1] += Math.abs(Math.sin(t * 4.8)) * 0.05;
    pose.footR.p[0] = -0.52; pose.footL.p[0] = 0.52; }
  if (sc === 9) { pose.footR.p[0] = -0.46; pose.footL.p[0] = 0.46; // seedha khada, jhuka nahi
    pose.handR = [0.6, 1.08 + Math.sin(t * 2.6) * 0.03, 0.7];
    pose.handL = [-0.6, 1.08 + Math.cos(t * 2.6) * 0.03, 0.7]; }
  if (sc === 10) { const step = Math.sin(t * 3.6); // ulta kadam aahista
    pose.footR.p = [-0.5, -1.18 + Math.max(0, step) * 0.16, 0.08 - Math.max(0, step) * 0.2];
    pose.footL.p = [0.5, -1.18 + Math.max(0, -step) * 0.16, 0.08 - Math.max(0, -step) * 0.2]; }
  if (sc === 11) { pose.handR[1] = 1.45 + Math.sin(t * 2.2) * 0.06; pose.handL[1] = 1.3 + Math.cos(t * 2.2) * 0.06; }
  if (sc === 12 || sc === 17) { const sw = Math.sin(t * 7.0); // ladna tayyar, haath zor se
    pose.handR = [1.0 + sw * 0.3, 1.75 + Math.cos(t * 7.0) * 0.28, 0.64];
    pose.handL = [-0.92 - sw * 0.18, 1.45 + Math.sin(t * 7.0 + 1) * 0.16, 0.62];
    pose.hips[1] += Math.abs(Math.sin(t * 7.0)) * 0.06;
    pose.footR.p[0] = -0.52; pose.footL.p[0] = 0.52; }
  if (sc === 13 || sc === 14 || sc === 16) { const sw = Math.sin(t * 7.4); // pathar waar
    pose.handR = [1.0 + sw * 0.34, 1.92 + Math.cos(t * 7.4) * 0.3, 0.68];
    pose.handL = [-0.9 - sw * 0.2, 1.45 + Math.sin(t * 7.4 + 1) * 0.18, 0.62];
    pose.hips[1] += Math.abs(Math.sin(t * 7.4)) * 0.07; pose.lean = [sw * 0.1, 0];
    pose.footR.p[0] = -0.52; pose.footL.p[0] = 0.52; }
  if (sc === 15) { pose.handR = [0.92, 1.5 + Math.sin(t * 2.6) * 0.1, 0.64]; // kahani ishara
    pose.handL = [-0.85, 1.18 + Math.cos(t * 2.6) * 0.07, 0.62]; }
  if (sc === 18) { const idx = Math.min(2, Math.floor(q * 3));
    pose.handR = [[-0.75, 1.98, 0.6], [0.55, 2.08, 0.6], [1.08, 1.9, 0.6]][idx] as V3;
    pose.handR[1] += Math.sin(F * 2.6) * 0.05;
    if (pose.head) pose.head.turn = [-0.35, 0.15, 0.5][idx]; }
  if (sc === 20) { pose.handR = [0.68, 1.02 + Math.sin(t * 2.8) * 0.04, 0.66]; }
  if (sc === 21) { pose.handR[0] = 1.0 + Math.sin(F * 2.2) * 0.2;
    pose.handR[1] = 1.88 + Math.cos(F * 2.2) * 0.08;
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
  // horizontal rang-bandiyan topic rang par: bhoora pahaar, rust strip
  flat(28,0.42,"#c2410c",0,7.95,-3.52);
  flat(28,1.5,"#7d5a3c",0,4.9,-3.53,0,0.5);
  flat(28,0.9,"#543d28",0,2.15,-3.53,0,0.6);
  // converging zameen lakeerein subject/vanishing point ki taraf
  for (const sx of [-2.6,-1.3,0,1.3,2.6]) {
    const len=7.5, ang=Math.atan2(3.2, sx===0?0.001:-sx)*0+Math.atan2(-sx,7.5);
    const m=new THREE.Mesh(new THREE.BoxGeometry(0.07,0.02,len),
      new THREE.MeshBasicMaterial({color:"#e7c99a",transparent:true,opacity:0.5,depthWrite:false}));
    m.position.set(sx*0.62,0.015,0.4); m.rotation.y=ang; m.userData.noInk=true; g.add(m);
  }
  // kata hua foreground prop neeche kinare par (caption ke oopar nahi), saaya right
  const fg=new THREE.Group(); fg.name="bgFg";
  // kati chattan left kinare se, bunyaad zameen mein judi
  const rock=(r:number,c:string,x:number,y:number,z:number,sx:number,sy:number) => {
    const m=new THREE.Mesh(new THREE.SphereGeometry(r,18,14),M(c,0.95));
    m.position.set(x,y,z); m.scale.set(sx,sy,0.8); fg.add(m); return m;
  };
  rock(0.9,"#78716c",-2.45,0.32,2.25,1.25,0.78);
  rock(0.55,"#57534e",-1.55,0.18,2.38,1.15,0.72);
  rock(0.42,"#a8a29e",-2.8,0.68,2.3,1.1,0.65);
  rock(0.22,"#44403c",-1.15,0.02,2.45,1.2,0.6);
  // dusra kata prop right kinare: sookhi jhaari, tehniyan zameen se
  for (const rz of [-0.5,-0.2,0.15,0.45]) {
    const twig=new THREE.Mesh(new THREE.CylinderGeometry(0.025,0.045,1.15,7),M("#5b4028",0.9));
    twig.position.set(2.05+rz*0.35,0.48,2.22); twig.rotation.z=rz; fg.add(twig);
  }
  for (const [bx,by,br,bc] of [[2.0,0.78,0.38,"#65a30d"],[2.38,0.95,0.44,"#3f6212"],[1.68,0.55,0.32,"#84cc16"],[2.2,0.48,0.32,"#4d7c0f"]] as [number,number,number,string][]) {
    const blob=new THREE.Mesh(new THREE.SphereGeometry(br,14,11),M(bc,0.95));
    blob.position.set(bx,by,2.22); blob.scale.set(1.15,0.8,0.8); fg.add(blob);
  }
  const sh=new THREE.Mesh(new THREE.CircleGeometry(1.5,28),
    new THREE.MeshBasicMaterial({color:"#3a2a1a",transparent:true,opacity:0.32,depthWrite:false}));
  sh.rotation.x=-Math.PI/2; sh.scale.set(1.25,0.22,1); sh.position.set(-2.05,0.02,2.38); sh.userData.noInk=true; fg.add(sh);
  g.add(fg);
  return g;
}

function mountWorld(scene: THREE.Scene, gl: THREE.WebGLRenderer) {
  gl.shadowMap.enabled = false; gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.18;
  const L = mountLights(scene, gl);
  const root = new THREE.Group(); scene.add(root);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(26, 18), MT(mountainTex, 0.98));
  wall.position.set(0, 4.2, -3.6); wall.userData.noInk = true; root.add(wall);
  const warmKey = new THREE.PointLight("#fff2cc", 18, 20, 1.6); warmKey.position.set(-1.8, 4.6, 3.4); root.add(warmKey);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 15), MT(floorTex, 0.95));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -0.02, 1.6); floor.receiveShadow = true; floor.userData.noInk = true; root.add(floor);
  root.add(bgStyleLayer());
  root.add(buildRocks());
  const lion = buildLion(); root.add(lion);
  // awaz lehren (chillana scene)
  const waves: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const w = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 8, 40, Math.PI * 1.15),
      new THREE.MeshBasicMaterial({ color: "#fbbf24", transparent: true, opacity: 0.8, depthWrite: false }));
    w.rotation.z = -Math.PI * 0.58; w.userData.noInk = true; w.renderOrder = 4;
    root.add(w); waves.push(w);
  }
  // VFX: panjon ke paas dhool ke gubbar (harkat walay scenes)
  const dust: THREE.Mesh[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 9),
      new THREE.MeshBasicMaterial({ color: "#d6b98a", transparent: true, opacity: 0.4, depthWrite: false }));
    d.userData.noInk = true; d.renderOrder = 3; root.add(d); dust.push(d);
  }
  // VFX: zameen par panjay nishan ki qataar, lehar ki tarah roshan hoti
  const pawPrints: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const pg = new THREE.Group();
    const pad = new THREE.Mesh(new THREE.CircleGeometry(0.13, 16),
      new THREE.MeshBasicMaterial({ color: "#4a3421", transparent: true, opacity: 0.55, depthWrite: false }));
    pad.rotation.x = -Math.PI / 2; pad.scale.set(1, 1.25, 1); pad.userData.noInk = true; pg.add(pad);
    for (const tx of [-0.11, 0, 0.11]) {
      const toe = new THREE.Mesh(new THREE.CircleGeometry(0.045, 10),
        new THREE.MeshBasicMaterial({ color: "#4a3421", transparent: true, opacity: 0.55, depthWrite: false }));
      toe.rotation.x = -Math.PI / 2; toe.position.set(tx, 0, -0.19); toe.userData.noInk = true; pg.add(toe);
    }
    pg.position.set(2.45 - i * 0.34, 0.025, -1.55 + (i % 2 ? 0.22 : -0.05));
    pg.rotation.y = 0.5; root.add(pg); pawPrints.push(pg as unknown as THREE.Mesh);
  }
  const chipAt = (lines2: string[], w: number, x = 0.1, y = 5.42, accent?: string) => {
    const c = chip(lines2, w, accent); c.position.set(x, y, 0.25); root.add(c); return c;
  };
  const chips: Record<string, THREE.Mesh> = {
    prey: chipAt(["RUNNING", "= PREY"], 2.7, 0.1, 5.42, "#fca5a5"),
    chase: chipAt(["A CHASE", "YOU LOSE"], 2.6, 0.1, 5.42, "#fca5a5"),
    crouch: chipAt(["NEVER", "CROUCH"], 2.5, 0.1, 5.42, "#fca5a5"),
    back: chipAt(["DON'T TURN", "YOUR BACK"], 2.8, 0.1, 5.42, "#fca5a5"),
    stop: chipAt(["STOP.", "FACE IT."], 2.6, 0.1, 5.42, "#a3e635"),
    wayOut: chipAt(["GIVE IT", "A WAY OUT"], 2.7, 0.1, 5.42, "#a3e635"),
    bigger: chipAt(["LOOK", "BIGGER"], 2.4, 0.35, 5.42, "#a3e635"),
    shout: chipAt(["SHOUT", "LOUD!"], 2.4, 0.1, 5.42, "#fde047"),
    kids: chipAt(["LIFT KIDS", "STAY TALL"], 2.8, 0.1, 5.42, "#a3e635"),
    backAway: chipAt(["BACK AWAY", "SLOWLY"], 2.7, 0.1, 5.42, "#a3e635"),
    distance: chipAt(["IT WANTS", "DISTANCE"], 2.7, 0.1, 5.42, "#fde047"),
    playDead: chipAt(["NEVER", "PLAY DEAD"], 2.7, 0.1, 5.42, "#fca5a5"),
    feet: chipAt(["STAY ON", "YOUR FEET"], 2.7, 0.1, 5.42, "#fde047"),
    face: chipAt(["AIM FOR", "THE FACE"], 2.7, 0.1, 5.42, "#fca5a5"),
    story: chipAt(["REAL STORY", "NPS"], 2.7, 0.1, 5.42, "#fde047"),
    rock: chipAt(["HE USED", "A ROCK"], 2.6, 0.1, 5.42, "#a3e635"),
    fighting: chipAt(["FIGHTING", "CAN SAVE YOU"], 2.9, 0.1, 5.42, "#a3e635"),
    noRun: chipAt(["NEVER RUN"], 1.9, -1.45, 5.35, "#fca5a5"),
    noCrouch: chipAt(["NO CROUCH"], 1.9, 0, 5.62, "#fca5a5"),
    noTurn: chipAt(["NO TURNING"], 1.9, 1.45, 5.35, "#fca5a5"),
    faceBig: chipAt(["FACE IT"], 1.7, -1.45, 5.35, "#a3e635"),
    lookBig: chipAt(["LOOK BIG"], 1.7, 0, 5.62, "#a3e635"),
    backSlow: chipAt(["BACK AWAY"], 1.8, 1.45, 5.35, "#a3e635"),
    kidsClose: chipAt(["KEEP KIDS", "CLOSE"], 2.7, 0.1, 5.42, "#a3e635"),
    standTall: chipAt(["STAND", "TALL?"], 2.4, 0.1, 5.42, "#a3e635"),
  };
  const xIcon = icon("x", 1.2); root.add(xIcon);
  const tickIcon = icon("tick", 1.2); root.add(tickIcon);
  const chars = new THREE.Group(); chars.scale.setScalar(D); root.add(chars);

  const apply = (sc: number, F: number) => {
    const t = F / FPS, q = sceneQ(F), e = ease(q);
    waves.forEach((w, i) => {
      w.visible = sc === 8;
      if (!w.visible) return;
      const u = (t * 0.6 + i / 3) % 1;
      w.position.set(mix(-0.42, 0.42, u), 2.85 + Math.sin(u * 5) * 0.06, 0.1);
      w.scale.setScalar(0.55 + u * 1.6);
      (w.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - u);
    });
    // ---- EK lion, character left, lion right, saaf faasla, size consistent ----
    lion.visible = true; lion.rotation.set(0, 0, 0);
    const LS = 1.04; // bara lion, poori video ek size
    let mode = "idle";
    const place = (x: number, y: number, z: number, ry: number, sc2 = LS) => {
      lion.position.set(x, y, z); lion.scale.setScalar(sc2); lion.rotation.y = ry; };
    if (sc === 0) { mode = "crouch"; place(1.72, -0.18, -1.95, -1.05); }              // jhaadi kinare, dekh raha
    else if (sc === 1) { mode = "crouch"; place(1.7, -0.18, -1.95, -1.05); }          // shikaar par nazar
    else if (sc === 2) { mode = "lunge"; place(mix(1.85, 1.62, e), 0.12, -1.95, -Math.PI / 2); } // chhalang chase
    else if (sc === 3) { mode = "crouch"; place(1.68, -0.15, -1.95, -1.02); }
    else if (sc === 4) { mode = "idle"; place(mix(1.85, 1.66, e), 0, -1.95, -1.02); } // peeche qareeb aata
    else if (sc === 5) { mode = "listen"; place(1.66, 0, -1.95, -1.0); }              // aankh se aankh
    else if (sc === 6) { mode = "listen"; place(1.7, 0, -2.0, -1.0); }
    else if (sc === 7) { mode = "listen"; place(1.7, 0, -2.0, -1.0); }
    else if (sc === 8) { mode = "listen"; place(1.7, 0, -2.0, -1.0); }
    else if (sc === 9) { mode = "idle"; place(1.72, 0, -2.05, -1.0); }
    else if (sc === 10) { mode = "idle"; place(1.74, 0, -2.05, -1.0); }
    else if (sc === 11) { mode = "leave"; place(mix(1.7, 2.05, e), 0, mix(-2.0, -2.6, e), mix(-1.0, Math.PI / 2.4, e), mix(LS, 0.92, e)); }
    else if (sc === 12) { mode = "lunge"; place(mix(1.82, 1.64, e), 0.1, -1.95, -1.05); }
    else if (sc === 13) { mode = "fight"; place(1.66, 0.04, -1.95, -1.0); lion.rotation.x = -0.14; }
    else if (sc === 14) { mode = "roar"; place(1.66, 0, -1.95, -1.0); }
    else if (sc === 15) { mode = "idle"; place(1.72, 0, -2.05, -1.0); }
    else if (sc === 16) { mode = "rear"; const rec = ease(clamp((q - 0.45) / 0.35));
      place(mix(1.64, 1.9, rec), 0.06, -1.95, -1.0); lion.rotation.x = -0.2; }
    else if (sc === 17) { mode = "leave"; place(mix(1.72, 1.95, e), 0, -2.15, mix(-1.0, Math.PI / 2.4, e), 0.96); }
    else if (sc === 18) { mode = "listen"; place(1.74, 0, -2.1, -1.0, 0.98); }
    else if (sc === 19) { mode = "listen"; place(1.74, 0, -2.1, -1.0, 0.98); }
    else if (sc === 20) { mode = "idle"; place(1.8, 0, -2.3, -1.0, 0.9); }            // door, khatra kam
    else if (sc === 21) { mode = "leave"; place(mix(1.38, 1.66, e), 0, -2.2, Math.PI / 2, 0.9); }
    animLion(lion, mode, F);
    // VFX harkat: dhool panjon se uthti, peeche phailti, ghayab
    const dusty = ["lunge", "fight", "leave", "rear", "crouch"].includes(mode);
    dust.forEach((d, i) => {
      d.visible = dusty;
      if (!dusty) return;
      const u = (t * 0.9 + i / 7) % 1;
      d.position.set(lion.position.x - 0.55 + (i % 3) * 0.45 + u * 0.55,
        0.1 + u * 0.34, lion.position.z + 0.55 + (i % 2) * 0.3);
      d.scale.setScalar(0.85 + u * 1.9);
      (d.material as THREE.MeshBasicMaterial).opacity = 0.58 * (1 - u);
    });
    pawPrints.forEach((pg, i) => {
      const pulse = 0.45 + 0.35 * Math.max(0, Math.sin(t * 2.6 - i * 0.9));
      pg.traverse((o) => { const mm = (o as THREE.Mesh).material as THREE.MeshBasicMaterial;
        if (mm && mm.transparent) mm.opacity = pulse; });
    });

    const show = (c: THREE.Mesh, on: boolean) => { c.visible = on;
      if (on) c.scale.setScalar(0.94 + Math.sin(t * 3.6) * 0.035); };
    show(chips.prey, sc === 1); show(chips.chase, sc === 2); show(chips.crouch, sc === 3);
    show(chips.back, sc === 4); show(chips.stop, sc === 5); show(chips.wayOut, sc === 6);
    show(chips.bigger, sc === 7); show(chips.shout, sc === 8); show(chips.kids, sc === 9);
    show(chips.backAway, sc === 10); show(chips.distance, sc === 11); show(chips.playDead, sc === 12);
    show(chips.feet, sc === 13); show(chips.face, sc === 14); show(chips.story, sc === 15);
    show(chips.rock, sc === 16); show(chips.fighting, sc === 17);
    show(chips.noRun, sc === 18); show(chips.noCrouch, sc === 18); show(chips.noTurn, sc === 18);
    show(chips.faceBig, sc === 19); show(chips.lookBig, sc === 19); show(chips.backSlow, sc === 19);
    show(chips.kidsClose, sc === 20); show(chips.standTall, sc === 21);
    const xOn = [1, 2, 3, 4, 12].includes(sc), tickOn = [5, 7, 9, 10, 19].includes(sc);
    xIcon.visible = xOn; tickIcon.visible = tickOn;
    const popS = 1 + Math.sin(t * 4.2) * 0.06;
    xIcon.position.set(-1.58, 4.32, -0.6); xIcon.scale.setScalar(popS * 0.82);
    tickIcon.position.set(0.28, 4.32, -0.6); tickIcon.scale.setScalar(popS * 0.82);
  };
  return {
    root, chars, apply,
    load: async () => { /* painted pahar hi background hai */ },
    update: (sc: number, cam: THREE.PerspectiveCamera) => {
      const e = L.blend("afternoon", "afternoon", 0);
      e.character.color = "#fff6e8"; e.character.ambient = "#f3e8d8";
      L.light.fit(cam, 40, 26); scene.userData.camera = cam;
      INK.color.set("#2b1d12");
      return e;
    },
    siteLight: (group: THREE.Object3D, e: { character: { color: string; ambient: string } }) =>
      applySiteLight(group, { color: e.character.color, ambient: e.character.ambient, lamps: [] }),
  };
}

type Cam = { pos: V3; target: V3; fov: number };
// TEZ camera: har scene mein bara push/pan, sway tez, punch zoom beat par
const CAMS: Cam[] = Array.from({ length: NSC }, (_, i) => ({
  pos: [0.02 + (i % 3 - 1) * 0.1, 3.3, 8.65] as V3,
  target: [0, 2.62, -0.9] as V3, fov: 58,
}));
const PUNCH: [string, number][] = [["watching", 0], ["run", 0], ["prey", 0], ["chase", 0],
  ["crouching", 0], ["back", 0], ["stop", 0], ["bigger", 0], ["shout", 0], ["children", 0],
  ["slowly", 0], ["distance", 0], ["attacks", 0], ["feet", 0], ["face", 0], ["father", 0],
  ["rock", 0], ["survived", 0], ["never", 0], ["tall", 0], ["below", 0]];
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
  if (sc === 3) tgt[1] -= 0.3;
  return {
    pos: [mix(a[0], b[0], e) + sway, mix(a[1], b[1], e) + Math.sin(F * 0.1) * 0.02, mix(a[2], b[2], e)],
    target: tgt,
    fov: c.fov + mix(1.0, -1.0, e) - punchAt(F),
  };
};
const heroAt = (sc: number, F: number): { pos: V3; scale: number; rotZ: number } => {
  const t = F / FPS;
  const bob = Math.abs(Math.sin(t * 3.4)) * 0.035;
  if (sc === 1 || sc === 2) return { pos: [-1.22, 1.2 + Math.abs(Math.sin(t * 11)) * 0.045, 0.05], scale: 1.86, rotZ: 0 };
  if (sc === 3) return { pos: [-1.3, 0.92 + bob, 0.05], scale: 1.86, rotZ: 0 };
  if (sc === 18 || sc === 19) return { pos: [-0.98, 1.2 + bob, 0.08], scale: 1.84, rotZ: 0 };
  if (sc === 21) return { pos: [-0.98, 1.2 + bob, 0.08], scale: 1.84, rotZ: 0 };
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
    if (sc === 7) wrap.add(buildJacketLocal());
    const g = buildCharacter(pose, heroStyle, env);
    wrap.add(g);
    if ([13, 14, 16].includes(sc)) {
      const rock = buildRockLocal();
      rock.position.set(pose.handR[0] - 0.12, pose.handR[1] + 0.18, pose.handR[2] + 0.05);
      rock.scale.setScalar(1.15);
      wrap.add(rock);
    }
    if (sc === 13) {
      const stick = buildStickLocal();
      stick.position.set(pose.handL[0], pose.handL[1] - 0.1, pose.handL[2]);
      wrap.add(stick);
    }
    // bachay wala dusra character: hero ke saamne alag, mixup nahi
    let childG: THREE.Group | null = null;
    if ([9, 16, 20].includes(sc)) {
      const childWrap = new THREE.Group();
      const lift = sc === 9;
      childWrap.position.set(S.pos[0] / D + (lift ? 0.78 : -0.88), (lift ? 1.14 : 0.62) / D, S.pos[2] / D + 0.55);
      childWrap.scale.setScalar(1.02);
      const childPose: Pose3 = JSON.parse(JSON.stringify({ hips: [0, 0, 0], turn: 0, ...standFeet,
        handR: [0.85, 1.7, 0.6], handL: [-0.85, 1.7, 0.6],
        head: { turn: 0.4, tilt: 0 }, face: panic }));
      childPose.hips[1] += Math.abs(Math.sin(F / FPS * 5.2)) * 0.04;
      childPose.handR[1] += Math.sin(F * 2.4) * 0.12;
      childPose.handL[1] += Math.cos(F * 2.4) * 0.12;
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
        <div style={{ fontSize: 80, whiteSpace: "nowrap" }}>WOULD YOU</div>
        <div style={{ fontSize: 96, whiteSpace: "nowrap" }}><span style={{ color: "#fca5a5" }}>RUN?</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#543d28" }}>
    <ThreeCanvas width={WIDTH} height={HEIGHT} gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 60, near: 0.05, far: 400 }}>
      <Inner />
    </ThreeCanvas>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 82% 72% at 50% 46%, rgba(0,0,0,0) 58%, rgba(43,29,18,0.35) 100%)", pointerEvents: "none" }} />
    <Hook />
    <Captions />
  </AbsoluteFill>
);

const Root: React.FC = () => (
  <Composition id="ChristmasFilm" component={Film} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);
registerRoot(Root);
