// PaperD Films Survival Week 09 · "Run From a Moose. Never From a Bear."
// Facts/caveat: NPS moose safety (Alaska moose bear se zyada zakhmi karte hain,
// charge par bhaago + darakht/gaari/pathar darmiyan, gir jao to ball ban kar
// sar/gardan dhako still raho, cow+calf sab se khatarnak, 25 yards se qareeb
// kabhi nahi, kaan peeche/gardan baal/honth chaatna nishani).
// Character FINAL lock: gol face + wahi torso, patli kaali lakir tangen/baazu,
// chhote haath 0.48, chhote bhoore baal, laal flannel hiker shirt.
// Background thanda sabz jangal (purple nahi), caption Style 8, hook pehle 5s,
// camera subject par continuously TEZ, asal character movement har scene.
// EK moose har scene, character se saaf faasla — mixup bilkul nahi (Ali 25 Dec).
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
// 22 scenes, har beat ka subject wahi jis ki VO baat kare
const STARTS = ["A moose charges", "With a bear", "Try that with a moose", "The rule flips",
  "The National Park Service", "More than bears do", "A charging moose", "So run immediately",
  "A tree a car", "Keep that barrier", "If you fall", "Curl into a ball",
  "Then stay completely still", "Getting up too soon", "The most dangerous moose",
  "She will defend", "So never approach", "Ears back", "Those are warnings",
  "Bear stand", "That distance protects", "Which rule surprised you"].map(seqF);
export const BOUNDS = [0, ...STARTS.slice(1).map((f) => Math.max(1, f - 5)), FRAMES];
const NSC = 22;
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < NSC; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };
const ease = (q: number) => q * q * (3 - 2 * q);

const heroStyle: Style3 = {
  stripeA: "#b91c1c", stripeB: "#450a0a", bandana: "#450a0a", dots: "#fef2f2",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  mark: { t: "freckles" },
  hat: null,
  hair: { color: "#4a2c14", theta: 0.95, amp: 0.04, spikes: 3, tufts: 0, vol: 0.02 },
  clothes: [
    { t: "plain", color: "#b91c1c" },
    { t: "panel", s0: 0.04, s1: 1.16, a: 0.07, color: "#7f1d1d" },
    { t: "band", s0: 0.34, s1: 0.44, color: "#450a0a" },
    { t: "band", s0: 0.68, s1: 0.78, color: "#450a0a" },
    { t: "band", s0: 0.02, s1: 0.1, color: "#450a0a" },
    { t: "buttons", ang: 0.3, s0: 0.3, s1: 0.95, n: 3, r: 0.035, color: "#fef2f2" },
  ],
};

function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// thanda sabz jangal: darmiyan saaf, kinaron par pine darakht, purple nahi
const forestTex = tex(1024, 1024, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 1024);
  gr.addColorStop(0, "#14532d"); gr.addColorStop(0.55, "#166534"); gr.addColorStop(1, "#052e16");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = "rgba(254,249,195,0.12)"; g.beginPath(); g.arc(850, 120, 70, 0, 7); g.fill();
  for (const [x, h] of [[60, 760], [180, 620], [860, 700], [960, 800]] as [number, number][]) {
    g.fillStyle = "#3f2a14"; g.fillRect(x - 13, 1024 - h * 0.42, 26, h * 0.42);
    g.fillStyle = "rgba(6,60,32,0.92)";
    for (let i = 0; i < 4; i++) {
      const wdt = 150 - i * 28, y0 = 1024 - h * 0.35 - i * h * 0.17;
      g.beginPath(); g.moveTo(x - wdt / 2, y0); g.lineTo(x, y0 - h * 0.3); g.lineTo(x + wdt / 2, y0); g.fill();
    }
  }
  g.fillStyle = "rgba(220,252,231,0.05)";
  g.beginPath(); g.moveTo(380, 0); g.lineTo(520, 0); g.lineTo(700, 1024); g.lineTo(460, 1024); g.fill();
});
const floorTex = tex(1024, 512, (g) => {
  g.fillStyle = "#2f5d33"; g.fillRect(0, 0, 1024, 512);
  g.fillStyle = "rgba(134,239,172,0.28)";
  g.beginPath(); g.ellipse(512, 270, 470, 110, 0, 0, 7); g.fill();
  for (let i = 0; i < 46; i++) { g.fillStyle = "rgba(20,70,35,0.55)";
    g.beginPath(); g.ellipse((i * 173) % 1024, 60 + (i * 97) % 390, 15 + (i % 4) * 7, 6 + (i % 3) * 3, 0, 0, 7); g.fill(); }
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
// Alaska naqsha board (sada shakal + naam)
const alaskaTex = tex(640, 480, (g) => {
  g.fillStyle = "#0c4a6e"; g.fillRect(0, 0, 640, 480);
  g.fillStyle = "#e0f2fe";
  g.beginPath();
  const pts: [number, number][] = [[90,120],[210,60],[380,50],[520,110],[560,200],[470,250],[520,330],[430,300],[380,380],[300,320],[210,350],[150,270],[80,220]];
  g.moveTo(pts[0][0], pts[0][1]); pts.forEach((p) => g.lineTo(p[0], p[1])); g.closePath(); g.fill();
  g.fillStyle = "#082f49"; g.font = "900 64px Arial"; g.textAlign = "center";
  g.fillText("ALASKA", 320, 215);
  g.fillStyle = "#dc2626"; g.beginPath(); g.arc(430, 300, 16, 0, 7); g.fill();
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

/* ---------- bara asal moose: lambi tangen, lamba chehra, bare chapte seeng ---------- */
function buildMoose(antlers = true) {
  const g = new THREE.Group(); const B = new Builder();
  const furM = M("#5b4028", 1), darkM = M("#241407", 0.95), muzM = M("#a98a68", 0.95), antM = M("#d6c3a3", 0.85);
  B.ball(1, furM, 0, 2.35, -0.3, [0.95, 0.92, 1.6]);                    // bara jism ooncha
  B.ball(0.78, furM, 0, 2.55, 0.75, [0.98, 1.0, 0.95]);                 // kandhe ka kubad (hump)
  B.ball(0.8, furM, 0, 2.3, -1.15, [1.0, 0.92, 0.9]);                   // pichla hissa
  B.ball(0.55, M("#4a3421", 1), 0, 1.95, 0.1, [0.85, 0.6, 1.5]);        // pait
  g.add(B.done());
  const head = new THREE.Group(); head.position.set(0, 3.15, 1.45); g.add(head);
  const HB = new Builder();
  HB.ball(0.52, furM, 0, 0.1, 0, [0.92, 1.0, 1.05]);                    // khopdi
  HB.ball(0.34, muzM, 0, -0.42, 0.42, [0.82, 1.25, 1.0]);               // lamba chehra/muzzle latka
  HB.ball(0.2, M("#8a6f4d", 0.9), 0, -0.78, 0.55, [1.15, 0.7, 0.9]);    // bara naak/munh
  HB.ball(0.055, darkM, -0.13, -0.72, 0.72); HB.ball(0.055, darkM, 0.13, -0.72, 0.72); // nathne
  HB.ball(0.09, EM("#451a03", 0.7), -0.34, 0.28, 0.34); HB.ball(0.09, EM("#451a03", 0.7), 0.34, 0.28, 0.34);
  HB.ball(0.028, EM("#ffffff", 0.9), -0.31, 0.34, 0.41); HB.ball(0.028, EM("#ffffff", 0.9), 0.37, 0.34, 0.41);
  HB.cyl(0.07, 0.55, furM, 0, -0.95, 0.18, [0.25, 0, 0], 10, 0.11);     // bell (gale ki latkan)
  head.add(HB.done());
  // kaan alag group (nishani scene: kaan peeche)
  const ears: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const ear = new THREE.Group(); ear.position.set(s * 0.42, 0.42, -0.08); head.add(ear);
    const EB = new Builder();
    EB.ball(0.2, furM, s * 0.14, 0.1, 0, [1.15, 1.35, 0.5]);
    EB.ball(0.11, muzM, s * 0.16, 0.12, 0.07, [1, 1.3, 0.4]);
    ear.add(EB.done()); ears.push(ear);
  }
  if (antlers) {
    // bare chapte palmate seeng dono taraf, saaf nazar ayen
    for (const s of [-1, 1]) {
      const AB = new Builder();
      AB.cyl(0.09, 0.75, antM, s * 0.55, 0.62, -0.05, [0, 0, s * -1.05], 10, 0.06); // beam bahar
      AB.ball(0.62, antM, s * 1.08, 1.05, -0.12, [1.1, 1.35, 0.22]);               // chapta palm
      for (let i = 0; i < 5; i++) {                                                  // oopar nokain (tines)
        const a = -0.7 + i * 0.35;
        AB.cyl(0.045, 0.42, antM, s * 1.02 + Math.sin(a) * 0.48, 1.52 + Math.cos(a) * 0.14, -0.12,
          [0, 0, -a * 0.8], 8, 0.008);
      }
      AB.cyl(0.05, 0.5, antM, s * 0.52, 0.42, 0.42, [1.15, 0, s * -0.35], 8, 0.01);  // brow tine aage
      AB.cyl(0.04, 0.34, antM, s * 0.66, 0.3, 0.55, [1.3, 0, s * -0.2], 8, 0.008);
      head.add(AB.done());
    }
  }
  const legs: THREE.Group[] = [];
  for (const [lx, lz] of [[-0.55, 0.85], [0.55, 0.85], [-0.58, -1.2], [0.58, -1.2]] as [number, number][]) {
    const leg = new THREE.Group(); leg.position.set(lx, 2.05, lz); g.add(leg);
    const LB = new Builder();
    LB.cyl(0.17, 1.95, furM, 0, -0.95, 0, [0, 0, 0], 12, 0.23);          // lambi patli tang
    LB.ball(0.19, M("#d8c9ae", 1), 0, -1.62, 0, [1, 0.9, 1]);            // halka nichla hissa
    LB.box(0.3, 0.18, 0.44, darkM, 0, -1.98, 0.08, 0.05);                // bara khur
    leg.add(LB.done()); legs.push(leg);
  }
  g.userData = { head, legs, ears };
  return g;
}
function animMoose(moose: THREE.Group, mode: string, F: number) {
  const t = F / FPS;
  const { head, legs, ears } = moose.userData as { head: THREE.Group; legs: THREE.Group[]; ears: THREE.Group[] };
  const run = mode === "charge" || mode === "leave" || mode === "circle";
  const sp = mode === "charge" ? 10.5 : 8;
  legs.forEach((leg, i) => {
    const ph = (i === 0 || i === 3) ? 0 : Math.PI;
    leg.rotation.x = run ? Math.sin(t * sp + ph) * 0.58
      : mode === "stomp" && i === 1 ? -0.85 + Math.max(0, Math.sin(t * 5.2)) * 0.95
      : Math.sin(t * 1.4 + i * 1.7) * 0.04;
  });
  moose.position.y += run ? Math.abs(Math.sin(t * sp)) * 0.09 : Math.sin(t * 1.8) * 0.015;
  head.rotation.x = mode === "charge" ? 0.34 + Math.sin(t * sp) * 0.07
    : mode === "warn" ? 0.18 + Math.sin(t * 3.4) * 0.05
    : mode === "sniff" ? 0.42 + Math.sin(t * 2.6) * 0.08
    : Math.sin(t * (run ? sp : 1.7)) * 0.05;
  head.rotation.z = Math.sin(t * 1.9) * 0.03;
  ears.forEach((ear, i) => {
    ear.rotation.z = mode === "warn" ? (i === 0 ? 0.85 : -0.85) : Math.sin(t * 2.3 + i * 2) * 0.1;
    ear.rotation.x = mode === "warn" ? -0.5 : 0;
  });
}

/* ---------- chhota bear icon-prop (sirf bear-rule scenes, moose se alag) ---------- */
function buildBearMini() {
  const g = new THREE.Group(); const B = new Builder();
  const furM = M("#6b4423", 1), muzM = M("#c8a06a", 0.95), darkM = M("#241407", 0.95);
  B.ball(0.85, furM, 0, 1.25, -0.2, [0.95, 0.9, 1.45]);
  B.ball(0.55, furM, 0, 1.85, 0.85, [1, 0.95, 1]);
  B.ball(0.2, furM, -0.38, 2.32, 0.7); B.ball(0.2, furM, 0.38, 2.32, 0.7);
  B.ball(0.3, muzM, 0, 1.62, 1.28, [1, 0.75, 0.9]);
  B.ball(0.11, darkM, 0, 1.74, 1.52);
  for (const [lx, lz] of [[-0.45, 0.55], [0.45, 0.55], [-0.48, -0.85], [0.48, -0.85]] as [number, number][]) {
    B.cyl(0.22, 1.0, furM, lx, 0.5, lz, [0, 0, 0], 12, 0.26);
    B.ball(0.26, furM, lx, 0.12, lz + 0.1, [1, 0.55, 1.25]);
  }
  g.add(B.done());
  return g;
}
/* ---------- barrier props: darakht / gaari / pathar ---------- */
function buildTree() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.34, 3.6, M("#4a2f18", 1), 0, 1.8, 0, [0, 0, 0], 14, 0.24);
  for (let i = 0; i < 4; i++) {
    const y = 3.1 + i * 0.85, r = 1.35 - i * 0.26;
    B.ball(r, M(i % 2 ? "#15803d" : "#166534", 1), 0, y, 0, [1, 0.72, 1]);
  }
  B.ball(0.5, M("#14532d", 1), -0.85, 0.35, 0.2, [1.3, 0.75, 1]);
  B.ball(0.42, M("#15803d", 1), 0.9, 0.3, 0.15, [1.3, 0.75, 1]);
  g.add(B.done());
  return g;
}
function buildCar() {
  const g = new THREE.Group(); const B = new Builder();
  const bodyM = M("#2563eb", 0.55), glassM = M("#bfdbfe", 0.35), darkM = M("#111827", 0.9);
  B.box(3.1, 0.85, 1.5, bodyM, 0, 0.85, 0, 0.18);
  B.box(1.7, 0.75, 1.38, glassM, -0.15, 1.6, 0, 0.16);
  B.box(1.78, 0.16, 1.44, bodyM, -0.15, 2.02, 0, 0.06);
  for (const [x, z] of [[-1.05, 0.72], [1.05, 0.72], [-1.05, -0.72], [1.05, -0.72]] as [number, number][]) {
    B.cyl(0.42, 0.3, darkM, x, 0.42, z, [Math.PI / 2, 0, 0], 18);
    B.cyl(0.2, 0.34, M("#e5e7eb", 0.5), x, 0.42, z, [Math.PI / 2, 0, 0], 14);
  }
  B.ball(0.14, EM("#fde68a", 1.2), 1.52, 0.95, 0.45); B.ball(0.14, EM("#fde68a", 1.2), 1.52, 0.95, -0.45);
  g.add(B.done());
  return g;
}
function buildBoulder() {
  const g = new THREE.Group(); const B = new Builder();
  B.ball(1.05, M("#78716c", 1), 0, 0.95, 0, [1.15, 0.95, 1]);
  B.ball(0.65, M("#a8a29e", 1), -0.55, 1.45, 0.25, [1.1, 0.8, 1]);
  B.ball(0.45, M("#57534e", 1), 0.75, 0.45, 0.4, [1.2, 0.7, 1]);
  g.add(B.done());
  return g;
}
function buildEdgeTrees() {
  const g = new THREE.Group(); const B = new Builder();
  for (const [x, z, sc] of [[-2.85, -2.1, 1.0], [2.9, -2.1, 1.08], [-3.0, -0.9, 0.6], [3.05, -0.85, 0.62]] as [number, number, number][]) {
    B.cyl(0.2 * sc, 2.4 * sc, M("#3f2a14", 1), x, 1.2 * sc, z, [0, 0, 0], 10, 0.13 * sc);
    for (let i = 0; i < 3; i++)
      B.ball((1.0 - i * 0.24) * sc, M("#14532d", 1), x, (2.3 + i * 0.72) * sc, z, [1, 0.78, 1]);
  }
  for (const x of [-2.55, 2.6]) {
    B.ball(0.5, M("#166534", 1), x, 0.4, -1.5, [1.3, 0.8, 1]);
    B.ball(0.36, M("#22c55e", 1), x + (x < 0 ? 0.35 : -0.35), 0.52, -1.4, [1.2, 0.8, 1]);
  }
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
  { handR: [1.0, 1.9, 0.6], handL: [-0.95, 1.8, 0.6], head: { turn: 0.45, tilt: -0.06 }, face: panic },    // 0 hook
  { handR: [1.12, 1.3, 0.6], handL: [-1.05, 1.3, 0.6], head: { turn: 0.42, tilt: 0 }, face: proud },        // 1 bear stand
  { handR: [0.95, 1.75, 0.6], handL: [-0.9, 1.45, 0.6], head: { turn: 0.5, tilt: 0.1 }, face: panic },       // 2 stomped
  { handR: [0.85, 1.0, 0.62], handL: [-0.8, 1.35, 0.62], head: { turn: 0.65, tilt: 0.05 }, face: panic },    // 3 rule flips run
  { handR: [1.05, 1.55, 0.62], handL: [-0.85, 1.1, 0.6], head: { turn: 0.45, tilt: 0.02 }, face: blank },    // 4 Alaska NPS
  { handR: [1.0, 1.85, 0.6], handL: [-0.9, 1.3, 0.6], head: { turn: 0.42, tilt: -0.04 }, face: blank },      // 5 more than bears
  { handR: [0.95, 1.8, 0.6], handL: [-0.92, 1.7, 0.6], head: { turn: 0.48, tilt: -0.05 }, face: panic },     // 6 not bluffing
  { handR: [0.85, 1.0, 0.62], handL: [-0.8, 1.35, 0.62], head: { turn: 0.65, tilt: 0.05 }, face: panic },    // 7 run tree
  { handR: [0.9, 1.45, 0.62], handL: [-0.85, 1.15, 0.6], head: { turn: 0.5, tilt: 0.04 }, face: stern },      // 8 car boulder
  { handR: [0.85, 1.0, 0.62], handL: [-0.8, 1.35, 0.62], head: { turn: 0.65, tilt: 0.05 }, face: panic },    // 9 barrier circle
  { handR: [0.55, 1.95, 0.62], handL: [-0.55, 1.95, 0.62], head: { turn: 0.3, tilt: 0.35 }, face: panic },   // 10 fall ball
  { handR: [0.5, 2.0, 0.62], handL: [-0.5, 2.0, 0.62], head: { turn: 0.25, tilt: 0.4 }, face: blank },       // 11 cover head
  { handR: [0.5, 2.0, 0.62], handL: [-0.5, 2.0, 0.62], head: { turn: 0.3, tilt: 0.38 }, face: blank },       // 12 still leaves
  { handR: [0.8, 1.5, 0.6], handL: [-0.78, 1.3, 0.6], head: { turn: 0.48, tilt: 0.12 }, face: panic },       // 13 getting up
  { handR: [1.08, 1.9, 0.58], handL: [-1.02, 1.85, 0.58], head: { turn: 0.45, tilt: -0.04 }, face: panic },  // 14 cow calf
  { handR: [0.95, 1.65, 0.6], handL: [-0.9, 1.5, 0.6], head: { turn: 0.45, tilt: -0.02 }, face: stern },      // 15 defend baby
  { handR: [1.12, 1.4, 0.6], handL: [-1.0, 1.25, 0.6], head: { turn: 0.42, tilt: 0.02 }, face: stern },       // 16 25 yards
  { handR: [1.05, 1.7, 0.62], handL: [-0.85, 1.15, 0.6], head: { turn: 0.5, tilt: 0.03 }, face: blank },      // 17 warning signs
  { handR: [0.95, 1.85, 0.6], handL: [-0.92, 1.75, 0.6], head: { turn: 0.48, tilt: -0.05 }, face: panic },   // 18 warnings charge
  { handR: [0.85, 1.0, 0.62], handL: [-0.8, 1.35, 0.62], head: { turn: 0.6, tilt: 0.03 }, face: stern },     // 19 bear stand moose run
  { handR: [1.0, 1.6, 0.6], handL: [-0.88, 1.25, 0.6], head: { turn: 0.4, tilt: 0.02 }, face: smile },       // 20 distance escape
  { handR: [1.0, 1.85, 0.58], handL: [-0.72, 0.62, 0.62], head: { turn: 0.35, tilt: 0.03 }, face: smile },   // 21 comment
];
const BLINKS = [108, 184, 287, 385, 499, 588, 677, 764, 876, 956, 1069, 1178, 1291, 1402, 1493, 1605, 1704, 1789, 1882, 1994, 2096, 2201, 2290, 2391, 2466, 2549, 2629]; // natural blink every 2.5-3.8s (Ali 26 Dec)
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
  const runPose = (speed: number) => {
    const sn = Math.sin(t * speed), c = Math.cos(t * speed);
    pose.turn = -0.5; pose.lean = [-0.14, 0];
    pose.footR.p = [-0.35 + sn * 0.5, -1.18 + Math.max(0, c) * 0.42, 0.1];
    pose.footL.p = [0.35 - sn * 0.5, -1.18 + Math.max(0, -c) * 0.42, 0.1];
    pose.handR = [0.8 + c * 0.28, 1.05 + sn * 0.3, 0.65];
    pose.handL = [-0.78 - c * 0.28, 1.05 - sn * 0.3, 0.65];
    pose.hips[1] += Math.abs(Math.sin(t * speed)) * 0.09;
    if (pose.head) pose.head.turn = 0.72 + Math.sin(t * 3.2) * 0.08; };
  if (sc === 0 || sc === 6 || sc === 18) { pose.hips[1] += Math.abs(Math.sin(t * 6.4)) * 0.06;
    pose.handR[0] += Math.sin(F * 1.9) * 0.2; pose.handR[1] += Math.cos(F * 1.9) * 0.16;
    pose.handL[0] += Math.cos(F * 1.9) * 0.2; pose.handL[1] += Math.sin(F * 1.9) * 0.16;
    if (pose.head) pose.head.turn += Math.sin(t * 5.0) * 0.1; }
  if ([3, 7, 9, 19].includes(sc)) runPose(11);
  if (sc === 1 || sc === 16) { pose.footR.p[0] = -0.52; pose.footL.p[0] = 0.52; pose.hips[1] -= 0.04; }
  if (sc === 2) { pose.lean = [0.3, 0.22]; pose.hips[1] -= 0.22; // girne ko
    pose.footR.p = [-0.55, -1.18, 0.08]; pose.footL.p = [0.3, -0.92, 0.08];
    pose.handR[1] += Math.sin(F * 2.4) * 0.14; pose.handL[1] += Math.cos(F * 2.4) * 0.14; }
  if (sc === 4 || sc === 5 || sc === 17) { pose.handR[1] += Math.sin(t * 3.0) * 0.07;
    pose.footR.p[0] = -0.48; pose.footL.p[0] = 0.48; }
  if (sc === 8) { pose.lean = [0.12, -0.18]; pose.hips[1] -= 0.14; // gaari peeche jhankna
    pose.handR[1] += Math.sin(t * 3.4) * 0.06; }
  if ([10, 11, 12].includes(sc)) { // ball ban kar simta, haath sar/gardan par, still
    pose.lean = [1.18, 0]; pose.hips[1] -= 0.95;
    pose.footR.p = [-0.42, -1.18, 0.28]; pose.footL.p = [0.42, -1.18, 0.28];
    pose.handR = [0.48, 1.98, 0.62]; pose.handL = [-0.48, 1.98, 0.62];
    if (pose.head) { pose.head.tilt = 0.42; pose.head.turn = 0.3 + Math.sin(t * 0.9) * 0.03; }
    pose.face.eyesY = Math.sin(t * 1.1) * 0.02; }
  if (sc === 13) { const up = Math.sin(Math.min(1, q * 1.6) * Math.PI); // uthna phir simatna
    pose.lean = [0.95 - up * 0.55, 0]; pose.hips[1] -= 0.78 - up * 0.42;
    pose.footR.p = [-0.46, -1.18, 0.2]; pose.footL.p = [0.46, -1.18, 0.2];
    pose.handR = [0.6, 1.9 - up * 0.3, 0.62]; pose.handL = [-0.6, 1.9 - up * 0.3, 0.62]; }
  if (sc === 14 || sc === 15) { const w = Math.sin(t * 2.0);
    pose.handR = [1.05 + w * 0.12, 1.9 + Math.cos(t * 2.0) * 0.06, 0.58];
    pose.handL = [-1.0 - w * 0.12, 1.85 + Math.sin(t * 2.0 + 1) * 0.06, 0.58];
    pose.footR.p[0] = -0.5; pose.footL.p[0] = 0.5; }
  if (sc === 20) { pose.handR[1] = 1.58 + Math.sin(t * 2.4) * 0.06; }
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
  // horizontal rang-bandiyan topic rang par: gehra hara jangal, sunehri strip
  flat(28,0.42,"#ca8a04",0,7.95,-3.52);
  flat(28,1.5,"#166534",0,4.9,-3.53,0,0.5);
  flat(28,0.9,"#052e16",0,2.15,-3.53,0,0.6);
  // converging zameen lakeerein subject/vanishing point ki taraf
  for (const sx of [-2.6,-1.3,0,1.3,2.6]) {
    const len=7.5, ang=Math.atan2(3.2, sx===0?0.001:-sx)*0+Math.atan2(-sx,7.5);
    const m=new THREE.Mesh(new THREE.BoxGeometry(0.07,0.02,len),
      new THREE.MeshBasicMaterial({color:"#bbf7d0",transparent:true,opacity:0.4,depthWrite:false}));
    m.position.set(sx*0.62,0.015,0.4); m.rotation.y=ang; m.userData.noInk=true; g.add(m);
  }
  // kata hua foreground prop neeche kinare par (caption ke oopar nahi), saaya right
  const fg=new THREE.Group(); fg.name="bgFg";
  // kati lakdi baarh left kinare se, khambe zameen mein
  for (const px of [-3.35,-2.45,-1.6]) {
    const post=new THREE.Mesh(new THREE.CylinderGeometry(0.1,0.12,1.35,10),M("#713f12",0.9));
    post.position.set(px,0.6,2.22); fg.add(post);
    const cap=new THREE.Mesh(new THREE.CylinderGeometry(0.12,0.12,0.07,10),M("#d6a35c",0.85));
    cap.position.set(px,1.3,2.22); fg.add(cap);
  }
  for (const ry of [1.0,0.58]) {
    const rail=new THREE.Mesh(new THREE.CylinderGeometry(0.085,0.085,3.5,10),M("#92400e",0.88));
    rail.position.set(-2.5,ry,2.3); rail.rotation.z=Math.PI/2-0.03; fg.add(rail);
  }
  // dusra kata prop right kinare: kata thunth, oopar chaalla
  const stump=new THREE.Mesh(new THREE.CylinderGeometry(0.44,0.52,0.88,16),M("#5b3a17",0.95));
  stump.position.set(2.12,0.4,2.25); fg.add(stump);
  const stumpTop=new THREE.Mesh(new THREE.CylinderGeometry(0.4,0.4,0.06,16),M("#e7c99a",0.85));
  stumpTop.position.set(2.12,0.87,2.25); fg.add(stumpTop);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(0.22,0.025,8,24),M("#b45309",0.85));
  ring.position.set(2.12,0.91,2.25); ring.rotation.x=Math.PI/2; fg.add(ring);
  const sprig=new THREE.Mesh(new THREE.SphereGeometry(0.26,12,9),M("#15803d",0.9));
  sprig.position.set(1.62,0.18,2.42); sprig.scale.set(1.3,0.65,0.8); fg.add(sprig);
  const sh=new THREE.Mesh(new THREE.CircleGeometry(1.5,28),
    new THREE.MeshBasicMaterial({color:"#052e16",transparent:true,opacity:0.32,depthWrite:false}));
  sh.rotation.x=-Math.PI/2; sh.scale.set(1.25,0.22,1); sh.position.set(-2.05,0.02,2.38); sh.userData.noInk=true; fg.add(sh);
  g.add(fg);
  return g;
}

function mountWorld(scene: THREE.Scene, gl: THREE.WebGLRenderer) {
  gl.shadowMap.enabled = false; gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.18;
  const L = mountLights(scene, gl);
  const root = new THREE.Group(); scene.add(root);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(26, 18), MT(forestTex, 0.98));
  wall.position.set(0, 4.2, -3.6); wall.userData.noInk = true; root.add(wall);
  const warmKey = new THREE.PointLight("#fff2cc", 18, 20, 1.6); warmKey.position.set(-1.8, 4.6, 3.4); root.add(warmKey);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 15), MT(floorTex, 0.95));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -0.02, 1.6); floor.receiveShadow = true; floor.userData.noInk = true; root.add(floor);
  root.add(bgStyleLayer());
  root.add(buildEdgeTrees());
  const moose = buildMoose(true); root.add(moose);
  const cow = buildMoose(false); root.add(cow);            // cow: seeng nahi
  const calf = buildMoose(false); root.add(calf);
  const bearMini = buildBearMini(); root.add(bearMini);
  const tree = buildTree(); tree.position.set(0.15, 0, -1.55); root.add(tree);
  const car = buildCar(); car.position.set(0.2, 0, -1.7); car.rotation.y = 0.12; root.add(car);
  const boulder = buildBoulder(); boulder.position.set(1.15, 0, -2.35); root.add(boulder);
  const alaska = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 1.61),
    new THREE.MeshBasicMaterial({ map: alaskaTex, transparent: false }));
  alaska.position.set(0.05, 3.35, -2.7); alaska.userData.noInk = true; alaska.renderOrder = 3; root.add(alaska);
  // 25 yards lakeer zameen par
  const line = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 3.6), EM("#fde047", 0.9));
  line.position.set(0.25, 0.03, -0.9); line.userData.noInk = true; root.add(line);
  // muqabla bars (moose bara, bear chhota)
  const barMoose = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1, 0.3), M("#dc2626", 0.8));
  barMoose.position.set(-0.15, 0.5, -2.5); root.add(barMoose);
  const barBear = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1, 0.3), M("#78716c", 0.8));
  barBear.position.set(0.62, 0.5, -2.5); root.add(barBear);
  // VFX: nathnon se saans ki bhaap + khuron ki dhool
  const breathPuffs: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 9),
      new THREE.MeshBasicMaterial({ color: "#e0f2fe", transparent: true, opacity: 0.45, depthWrite: false }));
    b.userData.noInk = true; b.renderOrder = 4; root.add(b); breathPuffs.push(b);
  }
  const hoofDust: THREE.Mesh[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 9),
      new THREE.MeshBasicMaterial({ color: "#c9b18a", transparent: true, opacity: 0.4, depthWrite: false }));
    d.userData.noInk = true; d.renderOrder = 3; root.add(d); hoofDust.push(d);
  }
  const chipAt = (lines2: string[], w: number, x = 0.1, y = 5.42, accent?: string) => {
    const c = chip(lines2, w, accent); c.position.set(x, y, 0.25); root.add(c); return c;
  };
  const chips: Record<string, THREE.Mesh> = {
    bearStand: chipAt(["BEAR:", "STAND"], 2.4, 0.1, 5.42, "#a3e635"),
    stomped: chipAt(["YOU GET", "STOMPED"], 2.6, 0.1, 5.42, "#fca5a5"),
    flips: chipAt(["RULE FLIPS:", "RUN!"], 2.7, 0.1, 5.42, "#fde047"),
    nps: chipAt(["NPS", "ALASKA"], 2.4, 0.1, 5.42, "#fde047"),
    more: chipAt(["MORE THAN", "BEARS"], 2.7, 0.1, 5.42, "#fca5a5"),
    bluff: chipAt(["NOT", "BLUFFING"], 2.6, 0.1, 5.42, "#fca5a5"),
    bigBetween: chipAt(["SOMETHING BIG", "BETWEEN YOU"], 3.0, 0.1, 5.42, "#a3e635"),
    treeCar: chipAt(["TREE · CAR", "BOULDER"], 2.8, 0.1, 5.42, "#a3e635"),
    barrier: chipAt(["KEEP THE", "BARRIER"], 2.7, 0.1, 5.42, "#a3e635"),
    fall: chipAt(["IF YOU FALL", "CHANGE"], 2.7, 0.1, 5.42, "#fde047"),
    ball: chipAt(["CURL INTO", "A BALL"], 2.7, 0.1, 5.42, "#a3e635"),
    still: chipAt(["STAY STILL", "UNTIL IT LEAVES"], 3.0, 0.1, 5.42, "#a3e635"),
    tooSoon: chipAt(["TOO SOON =", "ATTACK AGAIN"], 3.0, 0.1, 5.42, "#fca5a5"),
    cowCalf: chipAt(["COW + CALF", "MOST DANGEROUS"], 3.0, 0.1, 5.42, "#fca5a5"),
    defend: chipAt(["SHE DEFENDS", "THE BABY"], 2.8, 0.1, 5.42, "#fca5a5"),
    yards: chipAt(["25 YARDS", "NEVER CLOSER"], 2.9, 0.1, 5.42, "#fde047"),
    ears: chipAt(["EARS BACK", "HAIR UP · LIPS"], 3.0, 0.1, 5.42, "#fca5a5"),
    warnings: chipAt(["WARNINGS!", "CHARGE IN SECONDS"], 3.1, 0.1, 5.42, "#fca5a5"),
    recapBear: chipAt(["BEAR: STAND"], 1.9, -1.45, 5.35, "#a3e635"),
    recapMoose: chipAt(["MOOSE: RUN"], 1.9, 1.45, 5.35, "#fde047"),
    escape: chipAt(["DISTANCE =", "ESCAPE ROUTE"], 2.9, 0.1, 5.42, "#a3e635"),
    surprised: chipAt(["WHICH RULE", "SURPRISED YOU?"], 3.0, 0.1, 5.42, "#fde047"),
  };
  const xIcon = icon("x", 1.2); root.add(xIcon);
  const tickIcon = icon("tick", 1.2); root.add(tickIcon);
  const chars = new THREE.Group(); chars.scale.setScalar(D); root.add(chars);

  const apply = (sc: number, F: number) => {
    const t = F / FPS, q = sceneQ(F), e = ease(q);
    // ---- EK moose, character left, moose right, saaf faasla, size consistent ----
    moose.visible = ![1, 14, 15].includes(sc);
    cow.visible = calf.visible = [14, 15].includes(sc);
    bearMini.visible = [1, 19].includes(sc);
    tree.visible = [7, 8, 9, 21].includes(sc);
    car.visible = sc === 8;
    boulder.visible = sc === 8;
    alaska.visible = sc === 4;
    line.visible = sc === 16;
    barMoose.visible = barBear.visible = sc === 5;
    if (sc === 5) {
      barMoose.scale.y = 2.6; barMoose.position.y = 1.3;
      barBear.scale.y = 1.25; barBear.position.y = 0.62;
    }
    moose.rotation.set(0, 0, 0);
    const MS = 0.92; // bara moose, poori video ek size
    let mode = "idle";
    const place = (x: number, y: number, z: number, ry: number, sc2 = MS) => {
      moose.position.set(x, y, z); moose.scale.setScalar(sc2); moose.rotation.y = ry; };
    if (sc === 0) { mode = "charge"; place(mix(2.05, 1.78, e), 0, -1.95, -1.02); }
    else if (sc === 2) { mode = "stomp"; place(1.72, 0, -1.95, -1.02); }
    else if (sc === 3) { mode = "charge"; place(mix(2.0, 1.8, e), 0, -2.0, -1.02); }
    else if (sc === 4) { mode = "idle"; place(1.95, 0, -2.25, -1.0, 0.82); }
    else if (sc === 5) { mode = "idle"; place(2.05, 0, -2.35, -1.0, 0.8); }
    else if (sc === 6) { mode = "charge"; place(mix(2.02, 1.74, e), 0, -1.95, -1.02); }
    else if (sc === 7) { mode = "charge"; place(mix(2.0, 1.82, e), 0, -1.95, -1.05); }
    else if (sc === 8) { mode = "idle"; place(2.02, 0, -2.1, -1.05, 0.88); }
    else if (sc === 9) { mode = "circle"; place(mix(1.95, 1.7, e), 0, mix(-2.15, -1.8, e), -1.1); }
    else if (sc === 10) { mode = "charge"; place(mix(1.95, 1.76, e), 0, -1.95, -1.02); }
    else if (sc === 11) { mode = "sniff"; place(1.78, 0, -1.95, -1.02); }
    else if (sc === 12) { mode = "leave"; place(mix(1.78, 2.15, e), 0, mix(-1.95, -2.55, e), mix(-1.02, Math.PI / 2.3, e), mix(MS, 0.84, e)); }
    else if (sc === 13) { mode = "charge"; place(mix(2.05, 1.8, e), 0, -2.05, -1.02, 0.88); }
    else if (sc === 16) { mode = "warn"; place(1.85, 0, -2.15, -1.0, 0.88); }
    else if (sc === 17) { mode = "warn"; place(1.68, 0, -1.9, -0.92); }
    else if (sc === 18) { mode = "charge"; place(mix(2.0, 1.72, e), 0, -1.95, -1.02); }
    else if (sc === 19) { mode = "charge"; place(1.9, 0, -2.1, -1.02, 0.86); }
    else if (sc === 20) { mode = "idle"; place(2.05, 0, -2.45, -1.0, 0.8); }
    else if (sc === 21) { mode = "leave"; place(mix(1.95, 2.15, e), 0, -2.4, Math.PI / 2.3, 0.82); }
    if (moose.visible) animMoose(moose, mode, F);
    if (cow.visible) {
      cow.rotation.set(0, -1.0, 0); cow.scale.setScalar(0.9);
      cow.position.set(sc === 15 ? mix(1.95, 1.8, e) : 1.92, 0, -2.05);
      animMoose(cow, sc === 15 ? "charge" : "warn", F);
      calf.rotation.set(0, -0.9, 0); calf.scale.setScalar(0.5);
      calf.position.set(2.35, 0, -1.55);
      animMoose(calf, "idle", F);
    }
    // VFX harkat: bhaap nathnon se aage-neeche phailti, dhool khuron se peeche
    const vfxSrc = moose.visible ? moose : (cow.visible ? cow : null);
    const breathOn = !!vfxSrc && ["charge", "warn", "sniff", "stomp", "idle"].includes(mode) || cow.visible;
    breathPuffs.forEach((b, i) => {
      b.visible = !!breathOn && !!vfxSrc;
      if (!b.visible || !vfxSrc) return;
      const u = (t * 0.75 + i / 5) % 1;
      b.position.set(vfxSrc.position.x - 1.5 - u * 0.65,
        2.18 - u * 0.4 + Math.sin(u * 6 + i) * 0.05, vfxSrc.position.z + 1.0);
      b.scale.setScalar(0.6 + u * 1.9);
      (b.material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - u);
    });
    const dustOn = !!vfxSrc && (["charge", "stomp", "circle", "leave"].includes(mode) || (cow.visible && sc === 15));
    hoofDust.forEach((d, i) => {
      d.visible = dustOn;
      if (!dustOn || !vfxSrc) return;
      const u = (t * 1.1 + i / 7) % 1;
      d.position.set(vfxSrc.position.x - 0.5 + (i % 3) * 0.5 + u * 0.6,
        0.1 + u * 0.3, vfxSrc.position.z + 0.75 + (i % 2) * 0.35);
      d.scale.setScalar(0.7 + u * 1.6);
      (d.material as THREE.MeshBasicMaterial).opacity = 0.4 * (1 - u);
    });
    if (bearMini.visible) {
      bearMini.rotation.y = -1.0;
      if (sc === 1) { bearMini.position.set(1.72, 0, -2.0); bearMini.scale.setScalar(0.95); }
      else if (sc === 5) { bearMini.position.set(1.28, 0, -2.75); bearMini.scale.setScalar(0.55); }
      else { bearMini.position.set(0.3, 0, -2.75); bearMini.scale.setScalar(0.58); }
    }
    const show = (c: THREE.Mesh, on: boolean) => { c.visible = on;
      if (on) c.scale.setScalar(0.94 + Math.sin(t * 3.6) * 0.035); };
    show(chips.bearStand, sc === 1); show(chips.stomped, sc === 2); show(chips.flips, sc === 3);
    show(chips.nps, sc === 4); show(chips.more, sc === 5); show(chips.bluff, sc === 6);
    show(chips.bigBetween, sc === 7); show(chips.treeCar, sc === 8); show(chips.barrier, sc === 9);
    show(chips.fall, sc === 10); show(chips.ball, sc === 11); show(chips.still, sc === 12);
    show(chips.tooSoon, sc === 13); show(chips.cowCalf, sc === 14); show(chips.defend, sc === 15);
    show(chips.yards, sc === 16); show(chips.ears, sc === 17); show(chips.warnings, sc === 18);
    show(chips.recapBear, sc === 19); show(chips.recapMoose, sc === 19);
    show(chips.escape, sc === 20); show(chips.surprised, sc === 21);
    const xOn = [2, 6, 13, 14, 18].includes(sc), tickOn = [1, 3, 7, 11, 19].includes(sc);
    xIcon.visible = xOn; tickIcon.visible = tickOn;
    const popS = 1 + Math.sin(t * 4.2) * 0.06;
    xIcon.position.set(-1.58, 4.32, -0.6); xIcon.scale.setScalar(popS * 0.82);
    tickIcon.position.set(0.28, 4.32, -0.6); tickIcon.scale.setScalar(popS * 0.82);
  };
  return {
    root, chars, apply,
    load: async () => { /* painted jangal hi background hai */ },
    update: (sc: number, cam: THREE.PerspectiveCamera) => {
      const e = L.blend("afternoon", "afternoon", 0);
      e.character.color = "#fff6e8"; e.character.ambient = "#e8f3e2";
      L.light.fit(cam, 40, 26); scene.userData.camera = cam;
      INK.color.set("#1c2b16");
      return e;
    },
    siteLight: (group: THREE.Object3D, e: { character: { color: string; ambient: string } }) =>
      applySiteLight(group, { color: e.character.color, ambient: e.character.ambient, lamps: [] }),
  };
}

type Cam = { pos: V3; target: V3; fov: number };
const CAMS: Cam[] = Array.from({ length: NSC }, (_, i) => ({
  pos: [0.02 + (i % 3 - 1) * 0.1, 3.3, 8.85] as V3,
  target: [0, 2.62, -0.9] as V3, fov: 58,
}));
const PUNCH: [string, number][] = [["charges", 0], ["stand", 0], ["stomped", 0], ["flips", 0],
  ["Alaska", 0], ["bears", 1], ["bluffing", 0], ["immediately", 0], ["boulder", 0],
  ["barrier", 0], ["fall", 0], ["ball", 0], ["still", 0], ["restart", 0], ["calf", 0],
  ["defend", 0], ["twenty-five", 0], ["Ears", 0], ["warnings", 0], ["run", 2], ["escape", 0], ["below", 0]];
const punchAt = (F: number) => { let v = 0; for (const [w, k] of PUNCH) { const d = F - wf(w, k);
  if (d >= 0 && d < 22) v = Math.max(v, Math.sin(Math.min(1, d / 22) * Math.PI) * 2.2); } return v; };
const camAt = (F: number): Cam => {
  const sc = sceneOf(F), q = sceneQ(F), e = ease(q), c = CAMS[sc];
  const pan = (sc % 2 ? -1 : 1) * 0.16;
  let a: V3 = [c.pos[0] + pan, c.pos[1] + 0.12, c.pos[2] + 0.42];
  let b: V3 = [c.pos[0] - pan * 0.6, c.pos[1] - 0.03, c.pos[2] - 0.3];
  if (sc === 0) { a = [0.3, 3.35, 8.5]; b = [-0.1, 3.25, 7.95]; }
  const sway = Math.sin(F * 0.085) * 0.028;
  const tgt: V3 = [c.target[0] + Math.sin(F * 0.06) * 0.025, c.target[1] + Math.sin(F * 0.05) * 0.018, c.target[2]];
  if ([10, 11, 12, 13].includes(sc)) tgt[1] -= 0.35;
  return {
    pos: [mix(a[0], b[0], e) + sway, mix(a[1], b[1], e) + Math.sin(F * 0.1) * 0.02, mix(a[2], b[2], e)],
    target: tgt,
    fov: c.fov + mix(1.0, -1.0, e) - punchAt(F),
  };
};
const heroAt = (sc: number, F: number): { pos: V3; scale: number; rotZ: number } => {
  const t = F / FPS;
  const bob = Math.abs(Math.sin(t * 3.4)) * 0.035;
  if ([3, 7, 9, 19].includes(sc)) return { pos: [-1.22, 1.2 + Math.abs(Math.sin(t * 11)) * 0.045, 0.05], scale: 1.86, rotZ: 0 };
  if ([10, 11, 12].includes(sc)) return { pos: [-1.3, 0.78 + bob * 0.3, 0.05], scale: 1.86, rotZ: 0 };
  if (sc === 13) return { pos: [-1.3, 0.92 + bob * 0.4, 0.05], scale: 1.86, rotZ: 0 };
  if (sc === 2) return { pos: [-1.3, 1.0 + bob, 0.05], scale: 1.86, rotZ: 0 };
  if (sc === 8) return { pos: [-1.42, 1.12 + bob, 0.05], scale: 1.86, rotZ: 0 };
  if (sc === 19 || sc === 21) return { pos: [-0.98, 1.2 + bob, 0.08], scale: 1.84, rotZ: 0 };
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
    W.chars.add(wrap);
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
        <div style={{ fontSize: 76, whiteSpace: "nowrap" }}>BEAR RULE</div>
        <div style={{ fontSize: 96, whiteSpace: "nowrap" }}><span style={{ color: "#fca5a5" }}>HERE?</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#052e16" }}>
    <ThreeCanvas width={WIDTH} height={HEIGHT} gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 60, near: 0.05, far: 400 }}>
      <Inner />
    </ThreeCanvas>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 82% 72% at 50% 46%, rgba(0,0,0,0) 58%, rgba(5,40,20,0.35) 100%)", pointerEvents: "none" }} />
    <Hook />
    <Captions />
  </AbsoluteFill>
);

const Root: React.FC = () => (
  <Composition id="ChristmasFilm" component={Film} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);
registerRoot(Root);
