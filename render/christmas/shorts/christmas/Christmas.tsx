// PaperD Films Survival Week 16 · "Your Tire Blows Out. Don't Brake Hard."
// AAA: dono haath steering mazboot, gaari seedhi, brake slam nahi, accelerator
// achanak nahi chhodna; speed maintain sirf safe ho to, hard accelerate kabhi
// nahi; stable/slow ke baad halki brake + shoulder; shoulder unsafe ho to
// tyre change nahi, madad bulao.
// Character FINAL lock: gol face + wahi torso, patli kaali lakir tangen/baazu,
// chhote haath 0.48, chhote kaale baal, kaali driver jacket. Driver LEFT alag
// khada, car RIGHT bara saaf prop — character/car/tyre/steering mixup bilkul
// nahi. Background neela highway shaam ki roshni (purple nahi), caption
// Style 8, hook pehle 5s, camera continuously TEZ subject par.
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
const STARTS = ["Your tire blows out", "That instinct feels right", "Bang",
  "Slam the brakes now", "Yank the steering", "Here is what AAA",
  "Keep the car pointing", "Do not slam the brakes", "Sudden changes break",
  "If it is safe", "Let the car slow", "Front tire gone", "Rear tire gone",
  "Same answer both", "Only when the car", "Hazards on",
  "Changing a tire beside", "So remember", "Would you brake"].map(seqF);
export const BOUNDS = [0, ...STARTS.slice(1).map((f) => Math.max(1, f - 5)), FRAMES];
const NSC = 19;
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < NSC; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };
const ease = (q: number) => q * q * (3 - 2 * q);

const driverStyle: Style3 = {
  stripeA: "#111827", stripeB: "#1f2937", bandana: "#111827", dots: "#facc15",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  hat: null,
  hair: { color: "#0b0b0f", theta: 0.9, amp: 0.02, spikes: 2, tufts: 0, vol: 0.015 },
  clothes: [
    { t: "plain", color: "#111827" },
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
// neela highway shaam: gehra neela aasman, narangi horizon, pahari, guardrail
const wallTex = tex(1024, 1024, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 1024);
  gr.addColorStop(0, "#172554"); gr.addColorStop(0.45, "#1d4ed8");
  gr.addColorStop(0.62, "#38bdf8"); gr.addColorStop(0.8, "#fb923c"); gr.addColorStop(0.92, "#f59e0b"); gr.addColorStop(1, "#92400e");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = "#fef3c7"; g.beginPath(); g.arc(660, 720, 66, 0, 7); g.fill();
  g.fillStyle = "rgba(255,255,255,0.5)";
  for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(110 + i * 165, 110 + (i % 3) * 66, 70, 19, 0, 0, 7); g.fill(); }
  g.fillStyle = "#1e3a5f";
  g.beginPath(); g.moveTo(0, 850); g.lineTo(180, 700); g.lineTo(360, 850); g.lineTo(560, 730);
  g.lineTo(760, 850); g.lineTo(1024, 720); g.lineTo(1024, 1024); g.lineTo(0, 1024); g.closePath(); g.fill();
  // guardrail: safed patti + khambe, subject ke peeche neeche
  g.fillStyle = "#e2e8f0"; g.fillRect(0, 905, 1024, 26);
  g.fillStyle = "#94a3b8";
  for (let x = 30; x < 1024; x += 128) g.fillRect(x, 905, 20, 95);
  g.fillStyle = "#ffffff"; g.textAlign = "center"; g.font = "900 52px Arial";
});
const floorTex = tex(1024, 512, (g) => {
  g.fillStyle = "#1f2937"; g.fillRect(0, 0, 1024, 512);
  g.fillStyle = "rgba(255,255,255,0.08)";
  for (let i = 0; i < 260; i++) g.fillRect((i * 173) % 1024, (i * 97) % 512, 5, 5);
  g.fillStyle = "#f8fafc"; g.fillRect(0, 26, 1024, 16); g.fillRect(0, 470, 1024, 16);
  g.fillStyle = "#facc15";
  for (let x = 20; x < 1024; x += 190) g.fillRect(x, 238, 110, 24);
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(2, 1);
const chipTex = (lines: string[], accent = "#fde047") => tex(640, 320, (g) => {
  g.clearRect(0, 0, 640, 320);
  g.beginPath(); g.roundRect(14, 14, 612, 292, 46);
  g.fillStyle = "rgba(12,26,54,0.95)"; g.fill();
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

/* ---------- props: car/steering/pedals/speedometer SAAF ALAG bare props ---------- */
function buildWheel(flat: boolean) {
  const g = new THREE.Group(); const B = new Builder();
  // tyre: kaala daira + silver hub + spokes — gaari ka pahiya saaf pehchana jaye
  B.cyl(0.5, 0.34, M("#111827", 0.95), 0, 0, 0, [Math.PI / 2, 0, 0], 28);
  B.cyl(0.27, 0.38, M("#cbd5e1", 0.45), 0, 0, 0.02, [Math.PI / 2, 0, 0], 24);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    B.box(0.11, 0.42, 0.06, M("#475569", 0.5), Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0.22, 0.02, [0, 0, a + Math.PI / 2]);
  }
  B.ball(0.1, M("#1f2937", 0.5), 0, 0, 0.24, [1, 1, 0.6]);
  if (flat) { // phata tyre: neeche pichka + rubber ke tukre bahar
    B.box(0.95, 0.16, 0.36, M("#030712", 0.98), 0, -0.46, 0, 0.05);
    B.box(0.34, 0.12, 0.1, M("#030712", 0.98), 0.52, -0.3, 0.14, 0.03, [0, 0, -0.7]);
    B.box(0.3, 0.11, 0.1, M("#1f2937", 0.98), -0.5, -0.36, 0.14, 0.03, [0, 0, 0.6]);
    B.box(0.26, 0.1, 0.09, M("#030712", 0.98), 0.34, 0.42, 0.16, 0.03, [0, 0, 0.9]);
  }
  g.add(B.done());
  if (flat) g.scale.y = 0.78;
  return g;
}
function buildCar() {
  const g = new THREE.Group(); const B = new Builder();
  const body = M("#ea580c", 0.42), dark = M("#9a3412", 0.5), glass = M("#bae6fd", 0.25);
  // neeche wala hissa (bonnet right, boot left) — kashti bilkul nahi
  B.box(3.7, 0.82, 1.12, body, 0, 1.02, 0, 0.22);
  B.box(3.74, 0.2, 1.16, dark, 0, 0.68, 0, 0.08);
  // cabin + chhat
  B.box(1.72, 0.78, 1.04, body, -0.3, 1.78, 0, 0.2);
  B.box(1.82, 0.16, 1.1, dark, -0.3, 2.2, 0, 0.07);
  // sheeshe: aage/peeche alag, darmiyan khamba
  B.box(0.72, 0.54, 0.06, glass, 0.18, 1.82, 0.54, 0.08);
  B.box(0.72, 0.56, 0.06, glass, -0.68, 1.82, 0.54, 0.08);
  B.box(0.12, 0.62, 0.07, dark, -0.2, 1.82, 0.55, 0.03);
  // darwaza, handle, side patti
  B.box(1.5, 0.66, 0.05, M("#f97316", 0.45), -0.2, 1.05, 0.58, 0.1);
  B.box(0.34, 0.08, 0.06, M("#111827", 0.5), 0.32, 1.28, 0.62, 0.03);
  B.box(3.5, 0.12, 0.05, M("#fff7ed", 0.5), 0, 0.92, 0.59, 0.04);
  // headlight (right, aage) + taillight (left, peeche) + bumper
  B.ball(0.17, EM("#fde68a", 1.1), 1.82, 1.12, 0.34, [0.7, 1, 1.3]);
  B.ball(0.14, EM("#ef4444", 0.9), -1.84, 1.14, 0.34, [0.7, 1, 1.3]);
  B.box(0.22, 0.34, 1.14, M("#374151", 0.6), 1.88, 0.72, 0, 0.08);
  B.box(0.22, 0.34, 1.14, M("#374151", 0.6), -1.88, 0.72, 0, 0.08);
  // number plate + side mirror
  B.box(0.52, 0.24, 0.05, M("#ffffff", 0.5), 1.35, 0.72, 0.6, 0.03);
  B.box(0.3, 0.2, 0.08, dark, 0.86, 1.62, 0.62, 0.05);
  g.add(B.done());
  // pahiye alag groups taake flat/normal + spin badal sake
  const mk = (x: number) => {
    const holder = new THREE.Group(); holder.position.set(x, 0.5, 0.42);
    const normal = buildWheel(false), flat = buildWheel(true);
    holder.add(normal, flat); g.add(holder);
    return { holder, normal, flat };
  };
  const rear = mk(-1.28), front = mk(1.28);
  // hazard lights (amber, blink) — car ke dono siro par
  const hazMat = EM("#f59e0b", 1.6);
  const haz: THREE.Mesh[] = [];
  for (const x of [1.86, -1.86]) {
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), hazMat);
    h.position.set(x, 1.42, 0.42); h.scale.set(0.8, 1, 1.2); h.visible = false;
    g.add(h); haz.push(h);
  }
  // dhamaka sitara (hook/bang) front tyre ke paas, character se door
  const burst = new THREE.Group(); const BB = new Builder();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    BB.box(0.12, 0.52, 0.08, EM(i % 2 ? "#facc15" : "#ef4444", 1.2),
      Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0, 0.04, [0, 0, a + Math.PI / 2]);
  }
  burst.add(BB.done()); burst.position.set(1.28, 0.62, 0.95); burst.visible = false; g.add(burst);
  return { g, front, rear, haz, burst };
}
function buildSteering() {
  const g = new THREE.Group(); const B = new Builder();
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.11, 14, 44), M("#111827", 0.55));
  g.add(rim);
  B.box(1.14, 0.13, 0.1, M("#374151", 0.55), 0, -0.05, 0, 0.05);
  B.box(0.13, 0.62, 0.1, M("#374151", 0.55), 0, -0.34, 0, 0.05);
  B.cyl(0.2, 0.14, M("#6b7280", 0.5), 0, 0, 0.03, [Math.PI / 2, 0, 0], 24);
  B.ball(0.09, EM("#facc15", 0.8), 0, 0, 0.12, [1, 1, 0.6]);
  // 9 aur 3 bajay ke nishan (dono haath wali jagah saaf)
  B.ball(0.11, EM("#22c55e", 0.9), -0.62, 0, 0.08);
  B.ball(0.11, EM("#22c55e", 0.9), 0.62, 0, 0.08);
  g.add(B.done()); return g;
}
function buildPedals() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(1.5, 0.14, 0.7, M("#1f2937", 0.7), 0, -0.62, 0, 0.05);
  // brake pedal (chaura, left) + accelerator (lamba patla, right)
  B.box(0.52, 0.66, 0.12, M("#dc2626", 0.55), -0.38, 0.05, 0.1, 0.07, [-0.35, 0, 0]);
  B.box(0.34, 0.85, 0.12, M("#16a34a", 0.55), 0.42, 0.02, 0.1, 0.07, [-0.35, 0, 0]);
  B.box(0.4, 0.1, 0.05, M("#ffffff", 0.5), -0.38, 0.22, 0.22, 0.02, [-0.35, 0, 0]);
  B.box(0.24, 0.1, 0.05, M("#ffffff", 0.5), 0.42, 0.3, 0.22, 0.02, [-0.35, 0, 0]);
  B.cyl(0.05, 0.55, M("#9ca3af", 0.5), -0.38, -0.42, -0.08, [0.5, 0, 0], 10);
  B.cyl(0.05, 0.55, M("#9ca3af", 0.5), 0.42, -0.42, -0.08, [0.5, 0, 0], 10);
  g.add(B.done()); return g;
}
function buildSpeedo() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.66, 0.12, M("#111827", 0.6), 0, 0, -0.04, [Math.PI / 2, 0, 0], 40);
  B.cyl(0.58, 0.14, M("#ffffff", 0.5), 0, 0, 0, [Math.PI / 2, 0, 0], 40);
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.78 - (i / 10) * Math.PI * 1.56;
    B.box(0.05, i % 5 === 0 ? 0.18 : 0.11, 0.04, M(i > 7 ? "#dc2626" : "#111827", 0.5),
      Math.cos(a) * 0.44, Math.sin(a) * 0.44, 0.09, 0.02, [0, 0, a + Math.PI / 2]);
  }
  g.add(B.done());
  const needle = new THREE.Group();
  const NB = new Builder();
  NB.box(0.06, 0.48, 0.04, M("#dc2626", 0.5), 0, 0.2, 0, 0.02);
  needle.add(NB.done()); needle.position.z = 0.12; g.add(needle);
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), M("#111827", 0.5));
  hub.position.z = 0.13; hub.scale.z = 0.6; g.add(hub);
  return { g, needle };
}
function buildPhone() {
  const g = new THREE.Group(); const B = new Builder();
  B.box(0.52, 0.95, 0.08, M("#111827", 0.6), 0, 0, 0, 0.06);
  B.box(0.42, 0.78, 0.03, EM("#38bdf8", 0.55), 0, 0.02, 0.05, 0.03);
  B.ball(0.09, M("#ffffff", 0.5), 0, 0.18, 0.09, [1, 1, 0.5]);
  g.add(B.done()); return g;
}
function buildCone() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.3, 0.78, M("#f97316", 0.6), 0, 0.39, 0, [0, 0, 0], 20, 0.09);
  B.cyl(0.21, 0.18, M("#ffffff", 0.55), 0, 0.42, 0, [0, 0, 0], 20, 0.17);
  B.box(0.66, 0.09, 0.66, M("#c2410c", 0.65), 0, 0.045, 0, 0.03);
  g.add(B.done()); return g;
}
function buildSpare() { // spare tyre + wrench (change wala scene)
  const g = new THREE.Group();
  g.add(buildWheel(false));
  const B = new Builder();
  B.box(0.12, 0.85, 0.08, M("#9ca3af", 0.45), 0.72, 0.1, 0.2, 0.04, [0, 0, 0.5]);
  B.ball(0.15, M("#6b7280", 0.45), 0.52, 0.48, 0.2, [1, 1, 0.6]);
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
  { handR: [1.1, 1.6, 0.6], handL: [-0.85, 1.2, 0.6], head: { turn: 0.5, tilt: 0.14 }, face: panic },    // 0 hook blowout
  { handR: [1.0, 1.9, 0.6], handL: [-0.95, 1.9, 0.6], head: { turn: 0.35, tilt: 0.05 }, face: stern },  // 1 instinct spin
  { handR: [1.15, 1.7, 0.62], handL: [-0.8, 1.3, 0.6], head: { turn: 0.52, tilt: 0.18 }, face: panic },  // 2 bang pulls
  { handR: [1.05, 1.75, 0.62], handL: [-0.9, 1.7, 0.62], head: { turn: 0.35, tilt: 0.05 }, face: stern },// 3 don't slam
  { handR: [1.1, 1.8, 0.62], handL: [-0.9, 1.55, 0.62], head: { turn: 0.4, tilt: 0.06 }, face: stern },  // 4 don't yank
  { handR: [1.05, 1.35, 0.64], handL: [-0.85, 1.35, 0.64], head: { turn: 0.42, tilt: 0.08 }, face: proud },// 5 both hands firm (grip mime)
  { handR: [1.2, 1.45, 0.62], handL: [-0.7, 1.1, 0.6], head: { turn: 0.5, tilt: 0.05 }, face: proud },   // 6 straight
  { handR: [1.1, 1.15, 0.62], handL: [-0.85, 1.5, 0.62], head: { turn: 0.42, tilt: 0.16 }, face: stern }, // 7 pedals no/no
  { handR: [1.05, 1.6, 0.62], handL: [-0.9, 1.3, 0.6], head: { turn: 0.45, tilt: 0.1 }, face: stern },    // 8 sudden grip
  { handR: [1.15, 1.5, 0.62], handL: [-0.75, 1.15, 0.6], head: { turn: 0.48, tilt: 0.06 }, face: calm },  // 9 if safe ease off
  { handR: [1.05, 1.3, 0.62], handL: [-0.8, 1.05, 0.6], head: { turn: 0.45, tilt: 0.08 }, face: calm },   // 10 buying control
  { handR: [1.05, 1.4, 0.64], handL: [-0.85, 1.4, 0.64], head: { turn: 0.5, tilt: 0.12 }, face: stern },  // 11 front fights
  { handR: [1.15, 1.55, 0.62], handL: [-0.8, 1.2, 0.6], head: { turn: 0.55, tilt: 0.14 }, face: panic },  // 12 rear sways
  { handR: [1.0, 1.45, 0.62], handL: [-0.85, 1.25, 0.6], head: { turn: 0.38, tilt: 0.03 }, face: calm },  // 13 calm hands
  { handR: [1.25, 1.3, 0.62], handL: [-0.7, 1.05, 0.6], head: { turn: 0.5, tilt: 0.1 }, face: proud },    // 14 shoulder
  { handR: [0.95, 1.95, 0.58], handL: [-0.8, 1.1, 0.6], head: { turn: 0.35, tilt: 0.05 }, face: proud },  // 15 hazards + phone
  { handR: [1.1, 1.8, 0.62], handL: [-0.9, 1.7, 0.62], head: { turn: 0.4, tilt: 0.06 }, face: stern },    // 16 don't change
  { handR: [1.1, 1.7, 0.62], handL: [-0.85, 1.35, 0.6], head: { turn: 0.4, tilt: 0.04 }, face: proud },   // 17 recap
  { handR: [1.0, 1.95, 0.58], handL: [-0.72, 0.62, 0.62], head: { turn: 0.3, tilt: 0.03 }, face: smile }, // 18 comment
];
const BLINKS = [103, 202, 292, 388, 463, 558, 668, 759, 856, 935, 1040, 1135, 1249, 1355, 1459, 1560, 1640, 1732, 1835, 1950, 2030, 2138, 2242, 2338, 2453, 2537, 2617, 2707]; // natural blink every 2.5-3.8s (Ali 26 Dec)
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
  if (sc === 0 || sc === 2) { pose.hips[1] += Math.abs(Math.sin(t * 6.4)) * 0.05;
    pose.handR[0] += Math.sin(F * 1.9) * 0.14; pose.handR[1] += Math.cos(F * 1.9) * 0.11; }
  if ([1, 3, 4, 7, 16].includes(sc)) { // naa mein sar + haath wave
    pose.handR[0] += Math.sin(F * 2.3) * 0.16; pose.handL[0] += Math.cos(F * 2.3) * 0.16;
    if (pose.head) pose.head.turn += Math.sin(t * 5.0) * 0.13; }
  if (sc === 5 || sc === 11) { // grip kasna: dono haath 9/3 par zor se hilte
    pose.handR[0] += Math.sin(F * 3.1) * 0.045; pose.handL[0] -= Math.sin(F * 3.1) * 0.045;
    pose.handR[1] += Math.cos(F * 3.1) * 0.04; pose.handL[1] += Math.cos(F * 3.1) * 0.04;
    pose.lean = [0.08, 0]; }
  if (sc === 6) { pose.handR[0] = 1.2 + Math.sin(t * 2.8) * 0.12; } // seedha ishara
  if (sc === 9 || sc === 10) { // aahista neeche: ease off haath
    pose.handR[1] = 1.45 - Math.max(0, Math.sin(t * 1.8)) * 0.3; }
  if (sc === 12) { pose.hips[0] += Math.sin(t * 3.6) * 0.06; // sway ke sath jhukna
    if (pose.head) pose.head.turn += Math.sin(t * 3.6) * 0.1; }
  if (sc === 13) { pose.handR[1] += Math.sin(t * 2.0) * 0.05; pose.handL[1] += Math.cos(t * 2.0) * 0.05; }
  if (sc === 14) { pose.handR[0] = 1.25 + Math.sin(t * 3.0) * 0.14; }
  if (sc === 15) { pose.handR = [0.92, 1.98 + Math.sin(F * 2.4) * 0.03, 0.58]; } // phone kaan ke paas, face khula
  if (sc === 17) { const k = Math.floor(t * 2.2) % 4; // chaar qadam ginna
    pose.handR = [1.05 + (k % 2) * 0.18, 1.85 - Math.floor(k / 2) * 0.22, 0.62]; }
  if (sc === 18) { pose.handR[0] = 1.0 + Math.sin(F * 2.2) * 0.2;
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
  // horizontal rang-bandiyan topic rang par (neela highway, narangi-amber strip, purple nahi)
  // wall z=-3.6 hai, is liye bandiyan us ke aage -3.52/-3.53 par
  flat(28,0.42,"#f59e0b",0,7.8,-3.52);
  flat(28,1.5,"#172554",0,4.9,-3.53,0,0.5);
  flat(28,0.9,"#92400e",0,2.15,-3.53,0,0.45);
  // converging zameen lakeerein subject/vanishing point ki taraf
  for (const sx of [-2.6,-1.3,0,1.3,2.6]) {
    const len=7.5, ang=Math.atan2(-sx,7.5);
    const m=new THREE.Mesh(new THREE.BoxGeometry(0.07,0.02,len),
      new THREE.MeshBasicMaterial({color:"#f8fafc",transparent:true,opacity:0.45,depthWrite:false}));
    m.position.set(sx*0.62,0.015,0.4); m.rotation.y=ang; m.userData.noInk=true; g.add(m);
  }
  // kata hua foreground prop: guardrail neeche-left kinare se kata, khambe zameen par, saaya right
  const fg=new THREE.Group(); fg.name="bgFg";
  const railB=new THREE.Mesh(new THREE.BoxGeometry(3.4,0.3,0.12),M("#cbd5e1",0.45));
  railB.position.set(-2.65,0.42,2.25); railB.rotation.z=0.06; fg.add(railB);
  const railB2=new THREE.Mesh(new THREE.BoxGeometry(3.4,0.1,0.13),M("#64748b",0.5));
  railB2.position.set(-2.65,0.24,2.26); railB2.rotation.z=0.06; fg.add(railB2);
  for (const px of [-3.6,-2.7,-1.85]) {
    const post=new THREE.Mesh(new THREE.BoxGeometry(0.16,0.85,0.16),M("#475569",0.7));
    post.position.set(px,0.12,2.22); fg.add(post);
    const base=new THREE.Mesh(new THREE.BoxGeometry(0.34,0.08,0.34),M("#334155",0.8));
    base.position.set(px,-0.06,2.22); fg.add(base);
  }
  const sh=new THREE.Mesh(new THREE.CircleGeometry(1.5,28),
    new THREE.MeshBasicMaterial({color:"#0f172a",transparent:true,opacity:0.35,depthWrite:false}));
  sh.rotation.x=-Math.PI/2; sh.scale.set(1.25,0.22,1); sh.position.set(-2.3,0.02,2.35); sh.userData.noInk=true; fg.add(sh);
  g.add(fg);
  return g;
}


/* ---- Topic VFX (Ali 27 Dec): phate tyre se dhool + chingari ---- */
function buildTopicVfx() {
  const g = new THREE.Group(); const dust: THREE.Mesh[] = []; const sparks: THREE.Mesh[] = [];
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.13 + (i % 3) * 0.05, 12, 9),
      new THREE.MeshStandardMaterial({ color: i % 2 ? "#a8a29e" : "#78716c", transparent: true, opacity: 0.55, roughness: 1 }));
    m.userData.noInk = true; g.add(m); dust.push(m);
  }
  for (let i = 0; i < 12; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.035, 0.035), EM(i % 2 ? "#facc15" : "#f97316", 1.6));
    m.userData.noInk = true; g.add(m); sparks.push(m);
  }
  g.visible = false; return { g, dust, sparks };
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
  const car = buildCar(); car.g.scale.setScalar(0.82); root.add(car.g);
  const steering = buildSteering(); steering.position.set(1.58, 3.82, -0.7); root.add(steering);
  const pedals = buildPedals(); pedals.position.set(1.5, 3.78, -0.7); pedals.scale.setScalar(1.35); root.add(pedals);
  const speedo = buildSpeedo(); speedo.g.position.set(1.58, 3.85, -0.7); root.add(speedo.g);
  const phone = buildPhone(); phone.position.set(1.55, 3.78, -0.7); phone.scale.setScalar(1.3); phone.rotation.z = 0.12; root.add(phone);
  const spare = buildSpare(); spare.position.set(1.55, 3.85, -0.7); spare.scale.setScalar(1.15); root.add(spare);
  const cones = [buildCone(), buildCone(), buildCone()];
  cones.forEach((c, i) => { c.position.set(-0.75 + i * 1.35, 0.02, 1.15); c.scale.setScalar(0.9); root.add(c); });
  // lane seedhi teer (scene 6): car ke oopar saaf
  const arrow = new THREE.Group(); const AB = new Builder();
  AB.box(1.7, 0.16, 0.08, EM("#22c55e", 0.9), -0.2, 0, 0, 0.05);
  AB.box(0.55, 0.55, 0.08, EM("#22c55e", 0.9), 0.85, 0, 0, 0.05, [0, 0, Math.PI / 4]);
  arrow.add(AB.done()); arrow.position.set(0.85, 3.55, -0.6); root.add(arrow);

  const chipAt = (lines2: string[], w: number, x = 0.1, y = 5.42, accent?: string) => {
    const c = chip(lines2, w, accent); c.position.set(x, y, 0.25); root.add(c); return c;
  };
  const chips: Record<string, THREE.Mesh> = {
    blowout: chipAt(["TIRE BLOWOUT!", "BRAKE OR HOLD?"], 3.0, 0.1, 5.42, "#fca5a5"),
    instinct: chipAt(["THAT INSTINCT", "CAN SPIN YOU"], 3.0, 0.1, 5.42, "#fca5a5"),
    bang: chipAt(["BANG! THE CAR", "PULLS HARD"], 2.9, 0.1, 5.42, "#fca5a5"),
    noSlam: chipAt(["DON'T SLAM", "THE BRAKES"], 2.9, 0.1, 5.42, "#fca5a5"),
    noYank: chipAt(["DON'T YANK", "THE STEERING"], 2.9, 0.1, 5.42, "#fca5a5"),
    aaa: chipAt(["AAA: BOTH HANDS", "HOLD IT FIRM"], 3.0, 0.1, 5.42, "#a3e635"),
    straight: chipAt(["KEEP IT STRAIGHT", "SMALL FIXES ONLY"], 3.1, 0.1, 5.42, "#a3e635"),
    pedals: chipAt(["NO BRAKE SLAM", "NO SNAP OFF GAS"], 3.0, 0.1, 5.42, "#fca5a5"),
    grip: chipAt(["SUDDEN MOVES", "BREAK YOUR GRIP"], 3.0, 0.1, 5.42, "#fca5a5"),
    ease: chipAt(["IF SAFE: HOLD SPEED", "THEN EASE OFF SLOWLY"], 3.2, 0.1, 5.42, "#a3e635"),
    control: chipAt(["LET IT SLOW ITSELF", "YOU'RE BUYING CONTROL"], 3.2, 0.1, 5.42, "#a3e635"),
    front: chipAt(["FRONT TIRE GONE?", "STEERING FIGHTS YOU"], 3.1, 0.1, 5.42, "#fde047"),
    rear: chipAt(["REAR TIRE GONE?", "THE BACK WILL SWAY"], 3.1, 0.1, 5.42, "#fde047"),
    calm: chipAt(["SAME ANSWER:", "CALM HANDS, NO SUDDEN"], 3.1, 0.1, 5.42, "#a3e635"),
    shoulder: chipAt(["STABLE + SLOW?", "THEN THE SHOULDER"], 3.0, 0.1, 5.42, "#a3e635"),
    hazards: chipAt(["HAZARDS ON", "STOP AWAY, CALL HELP"], 3.1, 0.1, 5.42, "#a3e635"),
    change: chipAt(["DON'T CHANGE IT", "BESIDE FAST TRAFFIC"], 3.1, 0.1, 5.42, "#fca5a5"),
    recap: chipAt(["GRIP · STRAIGHT", "EASE OFF · PULL OVER"], 3.2, 0.1, 5.42, "#a3e635"),
    nerve: chipAt(["BRAKE, OR HOLD", "YOUR NERVE?"], 2.9, 0.1, 5.42, "#fde047"),
  };
  const xIcon = icon("x", 1.2); root.add(xIcon);
  const tickIcon = icon("tick", 1.2); root.add(tickIcon);
  const chars = new THREE.Group(); chars.scale.setScalar(D); root.add(chars);

  const apply = (sc: number, F: number) => {
    const t = F / FPS, q = sceneQ(F), e = ease(q);
    // car: right side bara prop, driver se saaf faasla; raftaar scene se ghatti
    const speed = sc < 9 ? 1 : sc < 14 ? 0.45 : 0.06;
    const pull = [0, 2, 3, 11].includes(sc) ? Math.sin(t * 5.2) * 0.05 : 0;
    const sway = sc === 12 ? Math.sin(t * 3.6) * 0.09 : 0;
    const spin = [1, 3, 4].includes(sc) ? Math.sin(Math.min(1, q * 1.2) * Math.PI) * 0.34 : 0;
    car.g.position.set(0.78 + (sc >= 14 ? 0.2 : 0) + Math.sin(t * 2.2) * 0.03 * speed,
      0.58 + Math.abs(Math.sin(t * 7.0)) * 0.025 * speed, -0.15);
    car.g.rotation.set(0, spin, pull + sway);
    // tyre halat: front phata (12 mein rear demo), 13 dono diagram
    const frontFlat = sc !== 12, rearFlat = sc === 12 || sc === 13;
    car.front.normal.visible = !frontFlat; car.front.flat.visible = frontFlat;
    car.rear.normal.visible = !rearFlat; car.rear.flat.visible = rearFlat;
    const spinW = -F * 0.22 * speed;
    car.front.normal.rotation.z = spinW; car.rear.normal.rotation.z = spinW;
    car.front.flat.rotation.z = Math.sin(t * 9.0) * 0.06 * speed;
    car.rear.flat.rotation.z = Math.sin(t * 9.0 + 1.0) * 0.06 * speed;
    car.burst.visible = sc === 0 || sc === 2;
    if (car.burst.visible) { const s = 0.85 + Math.sin(t * 10.0) * 0.18; car.burst.scale.setScalar(s);
      car.burst.rotation.z = t * 1.6; }
    // TOPIC VFX: dhool peeche-left udti, chingari tyre se bahar girti (gravity)
    topicVfx.g.visible = [0, 1, 2, 11, 12].includes(sc);
    if (topicVfx.g.visible) {
      topicVfx.g.position.set(1.82, 0.72, 0.72);
      topicVfx.dust.forEach((m, i) => {
        const ph = (t * 0.85 + i * 0.11) % 1;
        m.position.set(-ph * 1.25, -0.12 + ph * 0.5 + Math.sin(ph * 6 + i) * 0.06, (i % 3 - 1) * 0.14);
        m.scale.setScalar(0.7 + ph * 1.7);
        (m.material as THREE.MeshStandardMaterial).opacity = 0.55 * (1 - ph);
      });
      topicVfx.sparks.forEach((m, i) => {
        const ph = (t * 1.7 + i * 0.083) % 1, a = -0.5 + (i % 6) * 0.32;
        m.position.set(Math.cos(a) * ph * 0.95, Math.sin(a) * ph * 0.8 - ph * ph * 0.75, 0.16);
        m.rotation.z = a - ph * 1.1; m.scale.setScalar(1 - ph * 0.55);
      });
    }
    const hazOn = sc === 15 || sc === 16;
    car.haz.forEach((h) => { h.visible = hazOn && Math.sin(t * 7.0) > -0.2; });
    // bare props, har scene ka subject wahi jis ki VO baat kare
    steering.visible = [4, 5, 11, 13].includes(sc);
    if (steering.visible) steering.rotation.z =
      sc === 4 ? Math.sin(t * 6.0) * 0.4 : sc === 11 ? Math.sin(t * 7.5) * 0.22 : Math.sin(t * 2.4) * 0.06;
    pedals.visible = sc === 3 || sc === 7;
    if (pedals.visible) pedals.rotation.z = Math.sin(t * 3.4) * 0.04;
    speedo.g.visible = sc === 9 || sc === 10;
    if (speedo.g.visible) // sui aahista girti: ease off saaf nazar aye
      speedo.needle.rotation.z = mix(1.05, -0.55, sc === 9 ? e * 0.55 : 0.55 + e * 0.45);
    phone.visible = sc === 15;
    if (phone.visible) { phone.position.y = 3.78 + Math.sin(t * 4.4) * 0.06;
      phone.rotation.z = 0.12 + Math.sin(t * 6.0) * 0.05; }
    spare.visible = sc === 16;
    if (spare.visible) spare.rotation.z = Math.sin(t * 3.2) * 0.06;
    cones.forEach((c, i) => { c.visible = sc === 14 || sc === 15 || sc === 16;
      if (c.visible) c.rotation.z = Math.sin(t * 3.0 + i) * 0.03; });
    arrow.visible = sc === 6;
    if (arrow.visible) arrow.position.x = 0.85 + Math.sin(t * 3.6) * 0.12;
    const show = (c: THREE.Mesh, on: boolean) => { c.visible = on;
      if (on) c.scale.setScalar(0.94 + Math.sin(t * 3.6) * 0.035); };
    show(chips.blowout, false);
    show(chips.instinct, sc === 1); show(chips.bang, sc === 2);
    show(chips.noSlam, sc === 3); show(chips.noYank, sc === 4); show(chips.aaa, sc === 5);
    show(chips.straight, sc === 6); show(chips.pedals, sc === 7); show(chips.grip, sc === 8);
    show(chips.ease, sc === 9); show(chips.control, sc === 10); show(chips.front, sc === 11);
    show(chips.rear, sc === 12); show(chips.calm, sc === 13); show(chips.shoulder, sc === 14);
    show(chips.hazards, sc === 15); show(chips.change, sc === 16); show(chips.recap, sc === 17);
    show(chips.nerve, sc === 18);
    const xOn = [1, 3, 4, 7, 8, 16].includes(sc), tickOn = [5, 6, 9, 10, 13, 14, 15, 17].includes(sc);
    xIcon.visible = xOn; tickIcon.visible = tickOn;
    const popS = 1 + Math.sin(t * 4.2) * 0.06;
    xIcon.position.set(-1.58, 4.32, -0.6); xIcon.scale.setScalar(popS * 0.82);
    tickIcon.position.set(-1.58, 4.32, -0.6); tickIcon.scale.setScalar(popS * 0.82);
    void e;
  };
  return {
    root, chars, apply,
    load: async () => { /* neela highway hi background hai */ },
    update: (sc: number, cam: THREE.PerspectiveCamera) => {
      const e = L.blend("afternoon", "afternoon", 0);
      e.character.color = "#ffffff"; e.character.ambient = "#dbeafe";
      L.light.fit(cam, 40, 26); scene.userData.camera = cam;
      INK.color.set("#0c1a36");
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
const PUNCH: [string, number][] = [["blows", 0], ["spin", 0], ["Bang", 0], ["weight", 0],
  ["sideways", 0], ["firm", 0], ["straight", 0], ["snap", 0], ["grip", 0], ["safe", 0],
  ["control", 0], ["hardest", 0], ["sway", 0], ["Calm", 0], ["shoulder", 0], ["Hazards", 0],
  ["deadlier", 0], ["remember", 0], ["nerve", 0]];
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
// driver LEFT alag khada, car RIGHT — faasla saaf, mixup nahi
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
        <div style={{ fontSize: 72, whiteSpace: "nowrap" }}>TIRE BLOWOUT!</div>
        <div style={{ fontSize: 92, whiteSpace: "nowrap" }}><span style={{ color: "#fca5a5" }}>BRAKE OR HOLD?</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#1d4ed8" }}>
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
