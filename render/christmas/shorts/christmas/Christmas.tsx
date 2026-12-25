// PaperD Films Survival Week 01 · "A Bear Is Charging. Don't Run."
// Ali script pass 25 Dec 2026. Facts/caveat: NPS bear safety (bluff charge,
// stand ground, calm voice, pack on, spray; defensive grizzly play dead,
// black bear fight, stalk/tent fight, fur color does not prove species).
// Character FINAL lock: gol face + wahi torso, patli kaali lakir tangen/baazu,
// chhote haath 0.48, sirf baal/dressing topic wali (hiker cap, hari jacket, pack).
// Background gehra sabz jungle (purple nahi), caption Style 8, hook pehle 5s,
// camera subject par continuously TEZ, asal character movement har scene.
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
const STARTS = ["A bear is", "Running feels", "A bear can", "And that tree", "Here is what",
  "Talk in a", "Make yourself", "Keep your pack", "Most charges", "If it keeps",
  "But if it", "A defensive grizzly", "Stay still until", "A black bear", "And any bear",
  "One warning", "So never decide", "Would you run"].map(seqF);
export const BOUNDS = [0, ...STARTS.slice(1).map((f) => Math.max(1, f - 5)), FRAMES];
const NSC = 18;
const sceneOf = (F: number) => { let sc = 0; for (let i = 0; i < NSC; i++) if (F >= BOUNDS[i]) sc = i; return sc; };
const sceneQ = (F: number) => { const sc = sceneOf(F); return clamp((F - BOUNDS[sc]) / Math.max(1, BOUNDS[sc + 1] - BOUNDS[sc])); };
const ease = (q: number) => q * q * (3 - 2 * q);

const heroStyle: Style3 = {
  stripeA: "#15803d", stripeB: "#14532d", bandana: "#b45309", dots: "#fff7ed",
  skin: "#FFD9B3", skinShade: [0.94, 0.74, 0.58], width: 1.32, size: 1.06,
  mark: { t: "freckles" },
  hat: { t: "cap", color: "#b45309", visor: "#78350f", band: "#92400e" },
  hair: { color: "#4a2f1d", theta: 0.95, amp: 0.04, spikes: 3, tufts: 0, vol: 0.02 },
  clothes: [
    { t: "plain", color: "#15803d" },
    { t: "panel", s0: 0.04, s1: 1.16, a: 0.07, color: "#14532d" },
    { t: "band", s0: 0.52, s1: 0.64, color: "#166534" },
    { t: "band", s0: 0.02, s1: 0.1, color: "#78350f" },
    { t: "buttons", ang: 0.3, s0: 0.3, s1: 0.95, n: 3, r: 0.035, color: "#fde68a" },
  ],
};

function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// gehra sabz painted jungle: canopy, tanay, roshni ki kirnein, jhaadiyan
const jungleTex = tex(1024, 1024, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 1024);
  gr.addColorStop(0, "#14532d"); gr.addColorStop(0.45, "#166534"); gr.addColorStop(1, "#052e16");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 46; i++) { // canopy blobs
    const x = (i * 173) % 1024, y = (i * 131) % 520, r = 60 + (i % 5) * 34;
    g.fillStyle = ["#15803d", "#16a34a", "#14532d", "#22c55e"][i % 4] + "cc";
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  for (let i = 0; i < 9; i++) { // tanay
    const x = 40 + i * 118 + (i % 3) * 22;
    g.fillStyle = i % 2 ? "#3f2a18" : "#54381f";
    g.fillRect(x, 180, 34 + (i % 3) * 10, 844);
    g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(x + 8, 180, 6, 844);
  }
  for (let i = 0; i < 7; i++) { // roshni kirnein
    g.fillStyle = "rgba(254,249,195,0.10)";
    g.beginPath(); const x = 90 + i * 140;
    g.moveTo(x, 0); g.lineTo(x + 70, 0); g.lineTo(x + 190, 1024); g.lineTo(x + 40, 1024); g.fill();
  }
  for (let i = 0; i < 60; i++) { // jhaadi / patte neeche
    const x = (i * 197) % 1024, y = 780 + (i * 89) % 244, r = 34 + (i % 4) * 22;
    g.fillStyle = ["#14532d", "#15803d", "#052e16"][i % 3] + "dd";
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(253,224,71,${0.12 + (i % 3) * 0.1})`;
    g.beginPath(); g.arc((i * 271) % 1024, (i * 337) % 1024, 2.2, 0, 7); g.fill(); }
});
const nightTex = tex(1024, 1024, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 1024);
  gr.addColorStop(0, "#0b1e3a"); gr.addColorStop(0.6, "#10294a"); gr.addColorStop(1, "#04150c");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(255,255,255,${0.35 + (i % 4) * 0.16})`;
    g.beginPath(); g.arc((i * 173) % 1024, (i * 211) % 640, 1.8, 0, 7); g.fill(); }
  g.fillStyle = "#fef9c3"; g.beginPath(); g.arc(830, 150, 62, 0, 7); g.fill();
  g.fillStyle = "#0b1e3a"; g.beginPath(); g.arc(862, 132, 54, 0, 7); g.fill();
  for (let i = 0; i < 9; i++) { const x = 30 + i * 122; g.fillStyle = "#02120a"; g.fillRect(x, 240, 42, 784); }
  for (let i = 0; i < 40; i++) { const x = (i * 197) % 1024, y = 800 + (i * 89) % 224;
    g.fillStyle = "#052e16"; g.beginPath(); g.arc(x, y, 46 + (i % 4) * 20, 0, 7); g.fill(); }
});
const floorTex = tex(1024, 512, (g) => {
  g.fillStyle = "#365314"; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 220; i++) { const x = (i * 149) % 1024, y = (i * 97) % 512;
    g.fillStyle = ["#3f6212", "#4d7c0f", "#2c4a10", "#57534e"][i % 4];
    g.beginPath(); g.ellipse(x, y, 26 + (i % 5) * 12, 10 + (i % 3) * 6, i, 0, 7); g.fill(); }
  g.fillStyle = "rgba(120,83,45,0.55)";
  g.beginPath(); g.ellipse(512, 300, 430, 130, 0, 0, 7); g.fill(); // mitti ka rasta
  for (let i = 0; i < 130; i++) { g.strokeStyle = i % 2 ? "#65a30d" : "#84cc16"; g.lineWidth = 3;
    const x = (i * 131) % 1024, y = (i * 173) % 512;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + 6, y - 22 - (i % 4) * 7); g.stroke(); }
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
const gaugeTex = tex(512, 512, (g) => {
  g.beginPath(); g.arc(256, 256, 246, 0, 7); g.fillStyle = "#fefce8"; g.fill();
  g.lineWidth = 18; g.strokeStyle = "#1c1917"; g.stroke();
  for (let i = 0; i <= 10; i++) { const a = Math.PI * 0.75 + i * Math.PI * 1.5 / 10;
    g.strokeStyle = i >= 8 ? "#dc2626" : "#1c1917"; g.lineWidth = i % 5 ? 8 : 14;
    g.beginPath(); g.moveTo(256 + Math.cos(a) * 188, 256 + Math.sin(a) * 188);
    g.lineTo(256 + Math.cos(a) * 226, 256 + Math.sin(a) * 226); g.stroke(); }
  g.textAlign = "center"; g.fillStyle = "#dc2626"; g.font = "900 118px Arial";
  g.fillText("35", 256, 300); g.fillStyle = "#1c1917"; g.font = "900 62px Arial"; g.fillText("MPH", 256, 378);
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

/* ---------- bara asal bear prop (character se bilkul alag shakal) ---------- */
function buildBear(fur: string, muzzle: string, grizzly = false) {
  const g = new THREE.Group(); const B = new Builder();
  const furM = M(fur, 1), darkM = M("#171310", 0.95), muzM = M(muzzle, 0.95);
  B.ball(1, furM, 0, 1.42, -0.15, [1.08, 0.94, 1.34]);                 // bara jism
  if (grizzly) B.ball(0.62, furM, 0, 2.02, 0.28, [1.05, 0.72, 0.95]);  // kandhe ka kohaan (grizzly)
  B.ball(0.8, furM, 0, 1.62, 0.72, [1.02, 0.9, 0.9]);                  // gardan/seena
  B.ball(0.34, furM, 0, 1.5, -1.42, [0.8, 0.8, 0.7]);                  // dum
  // fur ke guchhe kandhon par
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2;
    B.ball(0.24, furM, Math.cos(a) * 0.92, 1.55 + Math.sin(a) * 0.72, 0.55, [1, 1.25, 1]); }
  g.add(B.done());
  const head = new THREE.Group(); head.position.set(0, 1.78, 1.28); g.add(head);
  const HB = new Builder();
  HB.ball(0.64, furM, 0, 0, 0, [1, 0.94, 0.96]);                       // khopdi
  HB.ball(0.23, furM, -0.44, 0.52, -0.08); HB.ball(0.23, furM, 0.44, 0.52, -0.08); // kaan
  HB.ball(0.12, muzM, -0.44, 0.52, 0.1); HB.ball(0.12, muzM, 0.44, 0.52, 0.1);
  HB.ball(0.42, muzM, 0, -0.24, 0.48, [0.95, 0.72, 1.05]);             // thoothni
  HB.ball(0.17, darkM, 0, -0.06, 0.88, [1.25, 0.8, 0.7]);              // naak
  HB.ball(0.085, darkM, -0.27, 0.2, 0.55); HB.ball(0.085, darkM, 0.27, 0.2, 0.55); // aankhein
  HB.ball(0.03, EM("#ffffff", 0.9), -0.24, 0.24, 0.62); HB.ball(0.03, EM("#ffffff", 0.9), 0.3, 0.24, 0.62);
  head.add(HB.done());
  const jaw = new THREE.Group(); jaw.position.set(0, -0.38, 0.28); head.add(jaw);
  const JB = new Builder();
  JB.ball(0.34, muzM, 0, -0.1, 0.3, [0.9, 0.55, 1.0]);
  JB.ball(0.2, M("#7f1d1d", 0.8), 0, 0.02, 0.42, [0.85, 0.4, 0.9]);    // munh andar
  for (const tx of [-0.2, -0.07, 0.07, 0.2]) JB.cyl(0.035, 0.16, M("#fefce8", 0.6), tx, 0.1, 0.55, [Math.PI, 0, 0], 8, 0.005);
  jaw.add(JB.done());
  const legs: THREE.Group[] = [];
  for (const [lx, lz] of [[-0.66, 0.72], [0.66, 0.72], [-0.68, -0.95], [0.68, -0.95]] as [number, number][]) {
    const leg = new THREE.Group(); leg.position.set(lx, 1.08, lz); g.add(leg);
    const LB = new Builder();
    LB.cyl(0.27, 1.05, furM, 0, -0.5, 0, [0, 0, 0], 14, 0.32);
    LB.ball(0.3, furM, 0, -1.02, 0.14, [1, 0.62, 1.35]);               // panja
    for (let cI = -1; cI <= 1; cI++)
      LB.cyl(0.04, 0.3, M("#e7e5e4", 0.55), cI * 0.17, -1.08, 0.52, [Math.PI / 2.25, 0, 0], 8, 0.006); // nakhun
    leg.add(LB.done()); legs.push(leg);
  }
  g.userData = { head, jaw, legs };
  return g;
}
function animBear(bear: THREE.Group, mode: string, F: number, q: number) {
  const t = F / FPS;
  const { head, jaw, legs } = bear.userData as { head: THREE.Group; jaw: THREE.Group; legs: THREE.Group[] };
  const run = mode === "charge" || mode === "chase" || mode === "bound" || mode === "leave";
  const sp = mode === "bound" ? 7.5 : 10.5;
  legs.forEach((leg, i) => {
    const ph = (i === 0 || i === 3) ? 0 : Math.PI;
    leg.rotation.x = run ? Math.sin(t * sp + ph) * 0.62 : Math.sin(t * 1.6 + i * 1.7) * 0.05;
  });
  bear.position.y += run ? Math.abs(Math.sin(t * sp)) * 0.09 : Math.sin(t * 2.1) * 0.02;
  head.rotation.x = mode === "roar" || mode === "fight" ? -0.28 + Math.sin(t * 6) * 0.07
    : mode === "sniff" ? 0.55 + Math.sin(t * 3.4) * 0.09
    : mode === "listen" ? Math.sin(t * 1.8) * 0.08
    : Math.sin(t * (run ? sp : 2)) * 0.06;
  head.rotation.z = mode === "listen" ? Math.sin(t * 1.5) * 0.14 : Math.sin(t * 2.3) * 0.03;
  jaw.rotation.x = mode === "roar" || mode === "charge" || mode === "fight"
    ? 0.32 + Math.max(0, Math.sin(t * 5.2)) * 0.3 : 0.05 + Math.max(0, Math.sin(t * 1.9)) * 0.06;
  if (mode === "rear") { legs[0].rotation.x = -0.9 + Math.sin(t * 6.5) * 0.3; legs[1].rotation.x = -0.9 + Math.cos(t * 6.5) * 0.3; }
  void q;
}

/* ---------- jungle set, darakht, tent, gauge, saaya ---------- */
function buildJungle() {
  const g = new THREE.Group(); const B = new Builder();
  const trunkM = M("#4a3220", 1), leafM = M("#15803d", 1), leaf2 = M("#166534", 1), bushM = M("#14532d", 1);
  for (const [x, z, s] of [[-2.55, -2.1, 1.15], [2.6, -2.2, 1.25], [-1.9, -2.9, 0.9], [2.0, -3.0, 0.95]] as [number, number, number][]) {
    B.cyl(0.3 * s, 6.4, trunkM, x, 3.0, z, [0, 0, x > 0 ? 0.04 : -0.04], 12, 0.2 * s);
    B.ball(1.25 * s, leafM, x, 6.1, z, [1.25, 0.85, 1]);
    B.ball(0.95 * s, leaf2, x - 0.8 * s, 5.5, z + 0.2, [1.2, 0.8, 1]);
    B.ball(0.9 * s, leafM, x + 0.85 * s, 5.6, z + 0.15, [1.2, 0.8, 1]);
  }
  for (const [x, z, s] of [[-2.3, 0.7, 1], [2.35, 0.6, 1.1], [-1.7, -1.6, 0.8], [1.85, -1.7, 0.85], [0.2, -2.6, 0.9]] as [number, number, number][]) {
    B.ball(0.72 * s, bushM, x, 0.34 * s, z, [1.35, 0.72, 1]);
    B.ball(0.5 * s, leaf2, x + 0.45 * s, 0.42 * s, z + 0.15, [1.2, 0.7, 1]);
  }
  for (let i = 0; i < 26; i++) { // ghaas ke guchhe
    const x = -2.5 + (i * 0.83) % 5.1, z = -1.9 + (i * 0.61) % 3.1;
    B.cyl(0.02, 0.42 + (i % 3) * 0.12, M(i % 2 ? "#65a30d" : "#4d7c0f", 1), x, 0.22, z, [(i % 3 - 1) * 0.22, 0, (i % 4 - 1.5) * 0.18], 6, 0.004);
  }
  for (const [x, z, s] of [[-2.05, -0.7, 0.5], [2.15, -0.9, 0.62], [1.5, 0.9, 0.36]] as [number, number, number][])
    B.ball(s, M("#78716c", 1), x, s * 0.45, z, [1.25, 0.75, 1]);       // pathar
  g.add(B.done());
  return g;
}
function buildTree() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.46, 7.2, M("#54381f", 1), 0, 3.4, 0, [0, 0, 0.03], 16, 0.3);
  for (let i = 0; i < 7; i++) B.box(0.09, 6.6, 0.06, M("#3f2a18", 1), Math.cos(i * 0.9) * 0.44, 3.4, Math.sin(i * 0.9) * 0.44, 0.02);
  B.cyl(0.13, 2.1, M("#54381f", 1), -0.85, 5.6, 0, [0, 0, 1.05], 10, 0.07);
  B.cyl(0.11, 1.8, M("#54381f", 1), 0.8, 6.0, 0, [0, 0, -1.1], 10, 0.06);
  B.ball(1.5, M("#15803d", 1), 0, 7.3, 0, [1.35, 0.85, 1.05]);
  B.ball(1.05, M("#16a34a", 1), -1.25, 6.6, 0.2, [1.25, 0.8, 1]);
  B.ball(1.0, M("#166534", 1), 1.3, 6.8, 0.15, [1.25, 0.8, 1]);
  g.add(B.done());
  return g;
}
function buildTent() {
  const g = new THREE.Group(); const B = new Builder();
  const cone = new THREE.Mesh(new THREE.ConeGeometry(1.85, 2.5, 4, 1), M("#ea580c", 0.9));
  cone.rotation.y = Math.PI / 4; cone.scale.set(1.15, 1, 0.95); cone.position.y = 1.25; g.add(cone);
  B.box(2.9, 0.14, 2.3, M("#9a3412", 0.95), 0, 0.07, 0, 0.03);
  B.cyl(0.045, 2.9, M("#44403c", 0.7), -1.35, 1.25, 0.95, [0, 0, 0.5], 8);
  B.cyl(0.045, 2.9, M("#44403c", 0.7), 1.35, 1.25, 0.95, [0, 0, -0.5], 8);
  g.add(B.done());
  const door = new THREE.Mesh(new THREE.CircleGeometry(0.78, 3), M("#1c0a02", 1));
  door.position.set(0, 0.82, 1.28); door.rotation.z = Math.PI; door.scale.set(1, 1.35, 1);
  door.userData.noInk = true; g.add(door);
  const flap = new THREE.Mesh(new THREE.CircleGeometry(0.62, 3), M("#f97316", 0.9));
  flap.position.set(0.72, 0.78, 1.3); flap.rotation.z = Math.PI + 0.5; flap.scale.set(1, 1.3, 1);
  g.add(flap);
  return g;
}
function buildGauge() {
  const g = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 0.14, 40), M("#1c1917", 0.6));
  disc.rotation.x = Math.PI / 2; g.add(disc);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.98, 40),
    new THREE.MeshBasicMaterial({ map: gaugeTex }));
  face.position.z = 0.08; face.userData.noInk = true; g.add(face);
  const needle = new THREE.Group(); needle.position.z = 0.13; g.add(needle);
  const nm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.82, 0.04), EM("#dc2626", 0.7));
  nm.position.y = 0.34; needle.add(nm);
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), M("#1c1917", 0.5));
  hub.position.z = 0.15; g.add(hub);
  g.userData.needle = needle;
  return g;
}
// character ke sath chalne walay props (local D units): pack + straps, spray, branch
function buildPackLocal(big: boolean) {
  const g = new THREE.Group(); const B = new Builder();
  const s = big ? 1.32 : 1;
  B.box(0.8 * s, 1.05 * s, 0.4, M("#ea580c", 0.9), -0.16, 0.62, -0.36, 0.12);
  B.box(0.66 * s, 0.34 * s, 0.44, M("#c2410c", 0.9), -0.16, 1.06, -0.36, 0.1);
  B.box(0.5 * s, 0.44 * s, 0.12, M("#f59e0b", 0.9), -0.16, 0.5, -0.58, 0.06);
  B.box(0.13, 0.78, 0.06, M("#78350f", 0.9), -0.24, 0.64, 0.33, 0.02, [0, 0, 0.14]);  // straps seenay par
  B.box(0.13, 0.78, 0.06, M("#78350f", 0.9), 0.24, 0.64, 0.33, 0.02, [0, 0, -0.14]);
  B.cyl(0.09, 0.34, M("#0ea5e9", 0.6), -0.62 * s, 0.42, -0.3, [0, 0, 0.15], 12);      // paani bottle
  g.add(B.done());
  return g;
}
function buildSprayLocal() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.115, 0.46, M("#dc2626", 0.55), 0, 0, 0, [0, 0, 0], 16);
  B.cyl(0.12, 0.16, M("#fefce8", 0.6), 0, -0.04, 0, [0, 0, 0], 16);
  B.cyl(0.085, 0.14, M("#1c1917", 0.6), 0, 0.3, 0, [0, 0, 0], 14);
  B.box(0.2, 0.07, 0.09, M("#1c1917", 0.6), 0.08, 0.38, 0, 0.02);
  g.add(B.done());
  return g;
}
function buildBranchLocal() {
  const g = new THREE.Group(); const B = new Builder();
  B.cyl(0.045, 1.25, M("#54381f", 1), 0, 0.5, 0, [0, 0, 0.25], 10, 0.025);
  B.ball(0.24, M("#16a34a", 1), -0.28, 1.12, 0, [1.25, 0.8, 1]);
  B.ball(0.19, M("#15803d", 1), 0.02, 1.28, 0.05, [1.2, 0.8, 1]);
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
  { handR: [0.85, 1.0, 0.62], handL: [-0.8, 1.35, 0.62], head: { turn: 0.65, tilt: 0.08 }, face: panic },   // 1 bhaagna
  { handR: [1.05, 1.6, 0.6], handL: [-0.9, 1.3, 0.6], head: { turn: 0.5, tilt: 0.1 }, face: panic },        // 2 35 mph
  { handR: [0.55, 1.55, 0.62], handL: [-0.85, 1.15, 0.6], head: { turn: 0.45, tilt: -0.18 }, face: blank }, // 3 darakht
  { handR: [1.12, 1.25, 0.6], handL: [-1.05, 1.25, 0.6], head: { turn: 0.4, tilt: 0 }, face: proud },       // 4 stand ground
  { handR: [0.95, 1.3, 0.65], handL: [-0.8, 1.05, 0.62], head: { turn: 0.42, tilt: 0.04 }, face: smile },   // 5 calm talk
  { handR: [1.0, 2.05, 0.58], handL: [-0.95, 2.0, 0.58], head: { turn: 0.38, tilt: -0.05 }, face: proud },  // 6 bara dikho
  { handR: [0.58, 1.38, 0.62], handL: [-0.58, 1.38, 0.62], head: { turn: 0.35, tilt: 0.06 }, face: proud }, // 7 pack straps
  { handR: [1.0, 1.55, 0.6], handL: [-0.9, 1.45, 0.6], head: { turn: 0.45, tilt: -0.04 }, face: panic },    // 8 bluff
  { handR: [0.98, 1.5, 0.85], handL: [-0.8, 1.05, 0.6], head: { turn: 0.45, tilt: 0.02 }, face: stern },    // 9 spray
  { handR: [1.05, 1.6, 0.6], handL: [-1.0, 1.6, 0.6], head: { turn: 0, tilt: 0 }, face: blank },            // 10 split
  { handR: [0.55, 1.88, 0.5], handL: [-0.55, 1.88, 0.5], head: { turn: 0.3, tilt: 0.05 }, face: blank },    // 11 play dead
  { handR: [0.55, 1.88, 0.5], handL: [-0.55, 1.88, 0.5], head: { turn: 0.3, tilt: 0.05 }, face: blank },    // 12 still
  { handR: [0.95, 1.95, 0.62], handL: [-0.9, 1.5, 0.62], head: { turn: 0.45, tilt: -0.08 }, face: stern },  // 13 black bear fight
  { handR: [0.95, 1.45, 0.8], handL: [-0.85, 1.1, 0.6], head: { turn: 0.45, tilt: -0.04 }, face: panic },   // 14 tent/stalk
  { handR: [0.48, 2.02, 0.55], handL: [-0.9, 1.2, 0.6], head: { turn: 0.3, tilt: 0.12 }, face: blank },     // 15 rang
  { handR: [0.95, 1.95, 0.6], handL: [-0.85, 1.0, 0.6], head: { turn: 0.38, tilt: 0 }, face: proud },       // 16 recap
  { handR: [1.0, 1.85, 0.58], handL: [-0.72, 0.62, 0.62], head: { turn: 0.35, tilt: 0.03 }, face: smile },  // 17 comment
];
const BLINKS = [170, 390, 620, 860, 1090, 1330, 1570, 1810, 2050, 2290, 2530];
function animPose(sc: number, F: number): Pose3 {
  const t = F / FPS, q = sceneQ(F);
  const pose: Pose3 = JSON.parse(JSON.stringify({ hips: [0, 0, 0], turn: 0, ...standFeet, face: smile, ...POSES[sc] }));
  const breath = Math.sin(t * 2.6);
  const prone = sc === 11 || sc === 12;
  if (!prone) pose.hips[1] += breath * 0.016 + Math.abs(Math.sin(t * 3.4)) * 0.025;
  if (pose.head) { pose.head.tilt = (pose.head.tilt ?? 0) + Math.sin(t * 1.7) * 0.03;
    pose.head.turn = (pose.head.turn ?? 0) + Math.sin(t * 1.2) * 0.045; }
  if (!prone) { pose.handL[1] += breath * 0.02 + Math.sin(F * 2.6 + 1.4) * 0.015;
    pose.handR[1] += Math.sin(F * 2.9) * 0.015; }
  pose.face.blink = Math.max(pose.face.blink ?? 0, blinkAt(F, BLINKS));
  pose.face.eyesY = Math.sin(t * 0.9) * 0.012;
  const tk = talk(F, WORDS);
  if (tk.talking && !prone) { pose.face.mouth = "talk"; pose.face.talk = tk.mouth; }
  if (sc === 0) { pose.hips[1] += Math.abs(Math.sin(t * 6.4)) * 0.06; // panic haath hilana
    pose.handR[0] += Math.sin(F * 1.9) * 0.2; pose.handR[1] += Math.cos(F * 1.9) * 0.16;
    pose.handL[0] += Math.cos(F * 1.9) * 0.2; pose.handL[1] += Math.sin(F * 1.9) * 0.16;
    if (pose.head) pose.head.turn += Math.sin(t * 5.0) * 0.1; }
  if (sc === 1) { // BHAAGNA asal: tangen cycle, baazu pump, sar peeche bear ki taraf
    const s = Math.sin(t * 11), c = Math.cos(t * 11);
    pose.turn = -0.5; pose.lean = [-0.14, 0];
    pose.footR.p = [-0.35 + s * 0.5, -1.18 + Math.max(0, c) * 0.42, 0.1];
    pose.footL.p = [0.35 - s * 0.5, -1.18 + Math.max(0, -c) * 0.42, 0.1];
    pose.handR = [0.8 + c * 0.28, 1.05 + s * 0.3, 0.65];
    pose.handL = [-0.78 - c * 0.28, 1.05 - s * 0.3, 0.65];
    pose.hips[1] += Math.abs(Math.sin(t * 11)) * 0.09;
    if (pose.head) pose.head.turn = 0.72 + Math.sin(t * 3.2) * 0.08; }
  if (sc === 2) { pose.hips[0] += Math.sin(F * 2.7) * 0.03; // hawa se hilna, gauge ki taraf ishara
    pose.handR = [1.12, 1.85 + Math.sin(F * 2.4) * 0.07, 0.6];
    pose.handL[1] += Math.sin(t * 5.5) * 0.09; }
  if (sc === 3) { pose.handR = [0.5, 1.62 + Math.sin(t * 3.4) * 0.05, 0.62]; // haath munh par, sar oopar
    if (pose.head) pose.head.tilt -= 0.14 + Math.sin(t * 2.6) * 0.04; }
  if (sc === 4) { pose.footR.p[0] = -0.52; pose.footL.p[0] = 0.52; // paon jamaye
    pose.hips[1] -= 0.05; pose.handR[1] += Math.sin(t * 2.2) * 0.05; pose.handL[1] += Math.cos(t * 2.2) * 0.05; }
  if (sc === 5) { const g = Math.sin(t * 2.4); // sakoon se bolna, haath aahista gol
    pose.handR = [0.95 + Math.cos(t * 2.4) * 0.13, 1.32 + g * 0.13, 0.68];
    pose.handL = [-0.8, 1.08 + Math.cos(t * 2.4) * 0.07, 0.62];
    if (pose.head) pose.head.tilt += Math.sin(t * 1.6) * 0.05; }
  if (sc === 6) { const w = Math.sin(t * 1.9); // baazu oopar aahista lehrana, chillana nahi
    pose.handR = [1.02 + w * 0.14, 2.06 + Math.cos(t * 1.9) * 0.07, 0.58];
    pose.handL = [-0.97 - w * 0.14, 2.02 + Math.sin(t * 1.9 + 1) * 0.07, 0.58];
    pose.footR.p[0] = -0.48; pose.footL.p[0] = 0.48; }
  if (sc === 7) { const pull = Math.sin(t * 2.8) * 0.04; // strap kheenchna
    pose.handR = [0.56, 1.4 + pull, 0.64]; pose.handL = [-0.56, 1.4 - pull, 0.64];
    if (pose.head) pose.head.turn = 0.2 + Math.sin(t * 2.0) * 0.1; }
  if (sc === 8) { const calm = ease(clamp((q - 0.55) / 0.35)); // bluff ke baad saans, haath neeche
    pose.handR[1] = mix(1.62 + Math.sin(F * 2.2) * 0.1, 1.12, calm);
    pose.handL[1] = mix(1.52 + Math.cos(F * 2.2) * 0.1, 1.05, calm);
    pose.hips[1] += (1 - calm) * Math.abs(Math.sin(t * 5.6)) * 0.045; }
  if (sc === 9) { pose.handR = [0.98 + Math.sin(F * 3.1) * 0.02, 1.52 + Math.cos(F * 2.7) * 0.025, 0.88]; // spray taan kar, halki kaanp
    pose.handL = [0.72, 1.3 + Math.sin(t * 3.0) * 0.04, 0.8];
    pose.footR.p[0] = -0.5; pose.footL.p[0] = 0.5; }
  if (sc === 10) { if (pose.head) pose.head.turn = Math.sin(t * 2.6) * 0.62; // dono taraf dekhna
    pose.handR[1] += Math.sin(t * 3.2) * 0.08; pose.handL[1] += Math.cos(t * 3.2) * 0.08; }
  if (prone) { pose.footR.p = [-0.68, -1.18, 0.08]; pose.footL.p = [0.68, -1.18, 0.08]; // tangen phaili
    pose.handR = [0.52, 1.9, 0.48]; pose.handL = [-0.52, 1.9, 0.48]; // haath gardan peeche bandhe
    pose.hips[1] += Math.sin(t * 1.8) * 0.006; // sirf halki saans, jism still (VO yahi kehti hai)
    pose.face.eyesY = Math.sin(t * 1.4) * 0.02;
    if (sc === 12 && q > 0.72 && pose.head) pose.head.tilt -= (q - 0.72) * 0.55; } // aakhir mein sar uthana
  if (sc === 13) { const sw = Math.sin(t * 7.2); // branch zor se ghumana, chehre ki taraf waar
    pose.handR = [0.95 + sw * 0.34, 1.95 + Math.cos(t * 7.2) * 0.3, 0.66];
    pose.handL = [-0.9 - sw * 0.2, 1.45 + Math.sin(t * 7.2 + 1) * 0.18, 0.62];
    pose.hips[1] += Math.abs(Math.sin(t * 7.2)) * 0.07; pose.lean = [sw * 0.1, 0];
    pose.footR.p[0] = -0.52; pose.footL.p[0] = 0.52; }
  if (sc === 14) { const fight = ease(clamp((q - 0.52) / 0.2));
    pose.handR = [0.95, 1.5 + fight * Math.sin(t * 7.6) * 0.3, 0.84];
    pose.handL = [-0.85, 1.12 + fight * Math.cos(t * 7.6) * 0.26, 0.62];
    pose.hips[1] += fight * Math.abs(Math.sin(t * 7.6)) * 0.06; }
  if (sc === 15) { pose.handR = [0.46 + Math.sin(F * 2.8) * 0.07, 2.04, 0.55]; // sar khujana
    const shrug = Math.abs(Math.sin(t * 2.4));
    pose.handL[1] = 1.12 + shrug * 0.3;
    if (q > 0.62) { pose.handR = [0.85, 1.5, 0.66 + Math.max(0, Math.sin(t * 4.4)) * 0.24]; // "nahi" haath aage
      if (pose.head) pose.head.turn = 0.35 + Math.sin(t * 6.0) * 0.16; } }
  if (sc === 16) { const idx = Math.min(2, Math.floor(q * 3)); // har icon par ishara
    pose.handR = [[-0.75, 1.98, 0.6], [0.55, 2.08, 0.6], [1.08, 1.9, 0.6]][idx] as V3;
    pose.handR[1] += Math.sin(F * 2.6) * 0.05;
    if (pose.head) pose.head.turn = [-0.35, 0.15, 0.5][idx]; }
  if (sc === 17) { pose.handR[0] = 1.0 + Math.sin(F * 2.2) * 0.2; // wave + neeche comment ki taraf
    pose.handR[1] = 1.88 + Math.cos(F * 2.2) * 0.08;
    pose.handL = [-0.72, 0.6 + Math.sin(t * 3.4) * 0.07, 0.64];
    pose.hips[1] += Math.abs(Math.sin(t * 3.6)) * 0.045; }
  return pose;
}

function mountWorld(scene: THREE.Scene, gl: THREE.WebGLRenderer) {
  gl.shadowMap.enabled = false; gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.18;
  const L = mountLights(scene, gl);
  const root = new THREE.Group(); scene.add(root);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(26, 18), MT(jungleTex, 0.98));
  wall.position.set(0, 4.2, -3.6); wall.userData.noInk = true; root.add(wall);
  const night = new THREE.Mesh(new THREE.PlaneGeometry(26, 18), MT(nightTex, 0.98));
  night.position.set(0, 4.2, -3.5); night.userData.noInk = true; root.add(night);
  const warmKey = new THREE.PointLight("#fff2cc", 18, 20, 1.6); warmKey.position.set(-1.8, 4.6, 3.4); root.add(warmKey);
  const leafGlow = new THREE.PointLight("#bbf7d0", 7, 11, 1.8); leafGlow.position.set(1.7, 4.0, 0.8); root.add(leafGlow);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 15), MT(floorTex, 0.95));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -0.02, 1.6); floor.receiveShadow = true; floor.userData.noInk = true; root.add(floor);
  root.add(buildJungle());
  const tree = buildTree(); tree.position.set(1.3, 0, -1.7); root.add(tree);
  const tent = buildTent(); tent.position.set(-0.55, 0, -1.35); tent.scale.setScalar(1.12); root.add(tent);
  const gauge = buildGauge(); gauge.position.set(-0.35, 4.35, -0.7); root.add(gauge);

  const bear = buildBear("#7c4a2d", "#c8a165", true); root.add(bear);        // grizzly (asal)
  const bearBlack = buildBear("#26221f", "#8a6b4a", false); root.add(bearBlack);
  const bearBrown = buildBear("#5b3a24", "#a97e52", false); root.add(bearBrown); // bhoora black bear (rang wala scene)

  // awaz ki lehren (calm talk)
  const waves: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const w = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 8, 40, Math.PI * 1.15),
      new THREE.MeshBasicMaterial({ color: "#a3e635", transparent: true, opacity: 0.8, depthWrite: false }));
    w.rotation.z = -Math.PI * 0.58; w.userData.noInk = true; w.renderOrder = 4;
    root.add(w); waves.push(w);
  }
  // bara saaya (make yourself bigger)
  const shadowFig = new THREE.Group();
  const shM = new THREE.MeshBasicMaterial({ color: "#052e16", transparent: true, opacity: 0.55, depthWrite: false });
  const shBody = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), shM);
  shBody.scale.set(0.95, 1.5, 0.2); shBody.position.y = 1.7; shadowFig.add(shBody);
  const shHead = new THREE.Mesh(new THREE.SphereGeometry(0.72, 24, 18), shM);
  shHead.position.y = 3.55; shadowFig.add(shHead);
  for (const sx of [-1, 1]) { const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 1.9, 10), shM);
    arm.position.set(sx * 1.05, 2.9, 0); arm.rotation.z = sx * -0.65; shadowFig.add(arm); }
  shadowFig.position.set(-1.0, 0, -1.9); root.add(shadowFig);
  // split divider
  const divider = new THREE.Mesh(new THREE.BoxGeometry(0.07, 5.6, 0.07), EM("#fde047", 1.5));
  divider.position.set(0, 2.9, -0.9); root.add(divider);
  // speed lines (35 mph + charge)
  const lines: THREE.Mesh[] = [];
  for (let i = 0; i < 20; i++) {
    const ln = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.035, 0.035),
      new THREE.MeshBasicMaterial({ color: "#fef9c3", transparent: true, opacity: 0.7, depthWrite: false }));
    ln.userData.seed = i * 1.618; ln.userData.noInk = true; ln.renderOrder = 3;
    root.add(ln); lines.push(ln);
  }
  // patte urte hue (charge/bluff/fight)
  const leaves: THREE.Mesh[] = [];
  for (let i = 0; i < 16; i++) {
    const lf = new THREE.Mesh(new THREE.CircleGeometry(0.09, 6),
      new THREE.MeshBasicMaterial({ color: i % 2 ? "#65a30d" : "#a3e635", transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }));
    lf.userData.seed = i * 2.399; lf.userData.noInk = true; root.add(lf); leaves.push(lf);
  }

  const chipAt = (lines2: string[], w: number, x = 0.1, y = 5.42, accent?: string) => {
    const c = chip(lines2, w, accent); c.position.set(x, y, 0.25); root.add(c); return c;
  };
  const chips: Record<string, THREE.Mesh> = {
    runWrong: chipAt(["RUNNING", "= WRONG"], 2.7, 0.1, 5.42, "#fca5a5"),
    mph: chipAt(["35 MPH", "TOO FAST"], 2.6, 0.95, 5.42, "#fca5a5"),
    tree: chipAt(["BEARS", "CLIMB TOO"], 2.6, -0.55, 5.42, "#fca5a5"),
    stand: chipAt(["STOP.", "STAND GROUND"], 2.9, 0.1, 5.42, "#a3e635"),
    calm: chipAt(["TALK", "CALMLY"], 2.4, 0.1, 5.42, "#a3e635"),
    bigger: chipAt(["LOOK", "BIGGER"], 2.4, 0.35, 5.42, "#a3e635"),
    pack: chipAt(["KEEP PACK", "ON"], 2.6, 0.35, 5.42, "#a3e635"),
    bluff: chipAt(["MOSTLY", "A BLUFF"], 2.6, 0.1, 5.42, "#fde047"),
    spray: chipAt(["BEAR SPRAY", "READY"], 2.8, 0.1, 5.42, "#a3e635"),
    split: chipAt(["CONTACT?", "RULE SPLITS"], 2.9, 0, 5.55, "#fde047"),
    grizzlyLab: chipAt(["GRIZZLY"], 1.7, -1.3, 4.62, "#fbbf24"),
    blackLab: chipAt(["BLACK BEAR"], 1.9, 1.3, 4.62, "#e7e5e4"),
    playDead: chipAt(["PLAY DEAD", "STAY STILL"], 2.8, -0.35, 5.42, "#fde047"),
    still: chipAt(["WAIT UNTIL", "IT LEAVES"], 2.8, -0.35, 5.42, "#fde047"),
    fightBlack: chipAt(["NEVER PLAY DEAD", "FIGHT BACK!"], 3.0, 0, 5.42, "#fca5a5"),
    tent: chipAt(["STALKED? TENT?", "FIGHT!"], 2.9, 0.1, 5.42, "#fca5a5"),
    color: chipAt(["COLOR CAN", "LIE!"], 2.5, 0, 5.55, "#fde047"),
    brownLab: chipAt(["BROWN ≠", "GRIZZLY"], 1.8, -1.35, 4.55, "#fbbf24"),
    recap1: chipAt(["STAND"], 1.55, -1.35, 5.35, "#a3e635"),
    recap2: chipAt(["SPEAK"], 1.55, 0, 5.6, "#a3e635"),
    recap3: chipAt(["SPRAY"], 1.55, 1.35, 5.35, "#a3e635"),
    comment: chipAt(["HOLD YOUR", "GROUND?"], 2.7, 0.1, 5.42, "#a3e635"),
  };
  const xIcon = icon("x", 1.2); root.add(xIcon);
  const tickIcon = icon("tick", 1.2); root.add(tickIcon);

  const chars = new THREE.Group(); chars.scale.setScalar(D); root.add(chars);

  const apply = (sc: number, F: number) => {
    const t = F / FPS, q = sceneQ(F), e = ease(q);
    night.visible = sc === 14;
    tree.visible = sc === 3 || sc === 17;
    tent.visible = sc === 14;
    gauge.visible = sc === 2;
    if (gauge.visible) (gauge.userData.needle as THREE.Group).rotation.z =
      mix(2.35, -1.15, ease(clamp(q * 1.7))) + Math.sin(t * 9) * 0.05;
    shadowFig.visible = sc === 6;
    if (shadowFig.visible) { const s = 0.92 + Math.sin(t * 1.9) * 0.07; shadowFig.scale.set(s, s, 1); }
    divider.visible = sc === 10;
    waves.forEach((w, i) => {
      w.visible = sc === 5;
      if (!w.visible) return;
      const u = (t * 0.55 + i / 3) % 1;
      w.position.set(mix(-0.35, 0.75, u), 2.85 + Math.sin(u * 5) * 0.06, 0.1);
      w.scale.setScalar(0.55 + u * 1.5);
      (w.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - u);
    });
    const speedOn = sc === 0 || sc === 2 || sc === 1;
    lines.forEach((ln, i) => {
      ln.visible = speedOn;
      if (!speedOn) return;
      const seed = ln.userData.seed as number, u = (F * 0.045 + seed) % 1;
      ln.position.set(2.6 - u * 5.2, 0.5 + (seed * 3.7 % 4.4), -1.1 + (i % 3) * 0.45);
      ln.scale.x = 0.7 + u * 1.1;
    });
    const leafOn = [0, 1, 8, 13, 14].includes(sc);
    leaves.forEach((lf, i) => {
      lf.visible = leafOn;
      if (!leafOn) return;
      const seed = lf.userData.seed as number, u = (F * 0.016 + i / 16) % 1;
      lf.position.set(1.3 + Math.cos(seed + u * 4) * (0.4 + u * 1.5), 0.3 + u * 2.6, -0.5 + Math.sin(seed) * 0.5);
      lf.rotation.set(t * 3 + seed, t * 2.2, seed);
    });

    // ---- bear placement har scene (subject VO wala) ----
    bear.visible = true; bearBlack.visible = false; bearBrown.visible = false;
    bear.rotation.set(0, 0, 0); bearBlack.rotation.set(0, 0, 0); bearBrown.rotation.set(0, 0, 0);
    let mode = "idle";
    if (sc === 0) { mode = "charge"; // frame bhar kar charge, camera ki taraf
      bear.position.set(mix(1.35, 0.82, e), 0, mix(-2.1, -0.55, e));
      bear.scale.setScalar(mix(1.02, 1.38, e)); bear.rotation.y = -0.32; }
    else if (sc === 1) { mode = "chase"; bear.position.set(0.98, 0, -1.3);
      bear.scale.setScalar(1.05); bear.rotation.y = -Math.PI / 2 + 0.35; }
    else if (sc === 2) { mode = "charge"; bear.position.set(mix(1.75, 0.82, ease(clamp(q * 1.4))), 0, -1.4);
      bear.scale.setScalar(1.06); bear.rotation.y = -Math.PI / 2 + 0.3; }
    else if (sc === 3) { mode = "charge"; // tanay par charhta bear
      bear.position.set(1.22, mix(0.1, 1.55, e), -1.05);
      bear.scale.setScalar(0.98); bear.rotation.set(-1.12, -0.18, 0); }
    else if (sc === 4) { mode = "idle"; bear.position.set(1.3, 0, -2.0); bear.scale.setScalar(0.98); bear.rotation.y = -0.4; }
    else if (sc === 5) { mode = "listen"; bear.position.set(1.22, 0, -1.55); bear.scale.setScalar(1.12); bear.rotation.y = -0.42; }
    else if (sc === 6) { mode = "listen"; bear.position.set(1.32, 0, -1.7); bear.scale.setScalar(1.08); bear.rotation.y = -0.45; }
    else if (sc === 7) { mode = "idle"; bear.position.set(1.42, 0, -2.05); bear.scale.setScalar(0.95); bear.rotation.y = -0.45; }
    else if (sc === 8) { // bluff: bounds mein qareeb, phir ruk kar mud jana
      const approach = ease(clamp(q / 0.55)), veer = ease(clamp((q - 0.62) / 0.34));
      mode = q < 0.6 ? "bound" : "leave";
      bear.position.set(mix(mix(1.65, 0.62, approach), 1.85, veer), 0, mix(mix(-1.9, -0.95, approach), -1.8, veer));
      bear.scale.setScalar(mix(1.0, 1.24, approach) - veer * 0.18);
      bear.rotation.y = mix(-0.5, Math.PI / 2.4, veer); }
    else if (sc === 9) { mode = "roar"; bear.position.set(1.28, 0, -1.5); bear.scale.setScalar(1.16); bear.rotation.y = -0.45; }
    else if (sc === 10) { mode = "idle"; bear.position.set(-1.2, 0, -1.65); bear.scale.setScalar(0.94); bear.rotation.y = 0.4;
      bearBlack.visible = true; bearBlack.position.set(1.2, 0, -1.65); bearBlack.scale.setScalar(0.92); bearBlack.rotation.y = -0.4;
      animBear(bearBlack, "idle", F + 40, q); }
    else if (sc === 11) { mode = "sniff"; bear.position.set(1.05, 0, -1.15); bear.scale.setScalar(1.24); bear.rotation.y = -0.55; }
    else if (sc === 12) { mode = "leave"; bear.position.set(mix(1.0, 1.95, e), 0, mix(-1.2, -2.1, e));
      bear.scale.setScalar(mix(1.2, 0.92, e)); bear.rotation.y = mix(-0.5, Math.PI / 2.2, e); }
    else if (sc === 13) { mode = "fight"; bear.visible = false;
      bearBlack.visible = true;
      bearBlack.position.set(1.22 + Math.sin(t * 7.2) * 0.07, 0.12, -1.35);
      bearBlack.scale.setScalar(1.18); bearBlack.rotation.set(-0.3, -0.45, 0);
      animBear(bearBlack, "rear", F, q); }
    else if (sc === 14) { mode = "roar"; bear.visible = false;
      bearBlack.visible = true;
      const recoil = ease(clamp((q - 0.55) / 0.3));
      bearBlack.position.set(mix(1.22, 1.6, recoil), 0, -1.6);
      bearBlack.scale.setScalar(1.2); bearBlack.rotation.y = -0.5;
      animBear(bearBlack, recoil > 0.4 ? "rear" : "roar", F, q); }
    else if (sc === 15) { mode = "idle"; bear.position.set(1.18, 0, -1.7); bear.scale.setScalar(0.92); bear.rotation.y = -0.42;
      bearBrown.visible = true; bearBrown.position.set(-1.18, 0, -1.7); bearBrown.scale.setScalar(0.9); bearBrown.rotation.y = 0.42;
      animBear(bearBrown, "listen", F + 70, q); }
    else if (sc === 16) { mode = "listen"; bear.position.set(1.5, 0, -2.15); bear.scale.setScalar(0.9); bear.rotation.y = -0.5; }
    else if (sc === 17) { mode = "leave"; bear.position.set(mix(1.35, 1.95, e), 0, -2.5);
      bear.scale.setScalar(0.82); bear.rotation.y = Math.PI / 2.6; }
    if (bear.visible) animBear(bear, mode, F, q);

    const show = (c: THREE.Mesh, on: boolean) => { c.visible = on;
      if (on) c.scale.setScalar(0.94 + Math.sin(t * 3.6) * 0.035); };
    show(chips.runWrong, sc === 1); show(chips.mph, sc === 2); show(chips.tree, sc === 3);
    show(chips.stand, sc === 4); show(chips.calm, sc === 5); show(chips.bigger, sc === 6);
    show(chips.pack, sc === 7); show(chips.bluff, sc === 8); show(chips.spray, sc === 9);
    show(chips.split, sc === 10); show(chips.grizzlyLab, sc === 10); show(chips.blackLab, sc === 10);
    show(chips.playDead, sc === 11); show(chips.still, sc === 12); show(chips.fightBlack, sc === 13);
    show(chips.tent, sc === 14); show(chips.color, sc === 15); show(chips.brownLab, sc === 15);
    show(chips.recap1, sc === 16); show(chips.recap2, sc === 16); show(chips.recap3, sc === 16);
    show(chips.comment, sc === 17);
    const xOn = [1, 2, 3].includes(sc), tickOn = [4, 6, 7, 9, 16].includes(sc);
    xIcon.visible = xOn; tickIcon.visible = tickOn;
    const popS = 1 + Math.sin(t * 4.2) * 0.06;
    xIcon.scale.setScalar(popS); tickIcon.scale.setScalar(popS);
    xIcon.position.set(sc === 3 ? -1.55 : 1.62, 4.35, -0.6);
    tickIcon.position.set(1.62, 4.35, -0.6);
  };
  return {
    root, chars, apply,
    load: async () => { /* painted jungle hi background hai, HDR sky skip */ },
    update: (sc: number, cam: THREE.PerspectiveCamera) => {
      const e = L.blend("afternoon", "afternoon", 0);
      e.character.color = "#fff6e8"; e.character.ambient = "#e8f4ee";
      L.light.fit(cam, 40, 26); scene.userData.camera = cam;
      INK.color.set("#10231f");
      return e;
    },
    siteLight: (group: THREE.Object3D, e: { character: { color: string; ambient: string } }) =>
      applySiteLight(group, { color: e.character.color, ambient: e.character.ambient, lamps: [] }),
  };
}

type Cam = { pos: V3; target: V3; fov: number };
// TEZ camera: har scene mein bara push/pan, sway tez, punch zoom beat par
const CAMS: Cam[] = Array.from({ length: NSC }, (_, i) => ({
  pos: [0.05 + (i % 3 - 1) * 0.24, 3.2 + (i % 2) * 0.16, 7.05 - (i % 2) * 0.35] as V3,
  target: [0, 2.6, -0.8] as V3, fov: 60,
}));
const PUNCH: [string, number][] = [["charging", 0], ["freeze", 0], ["attack", 0], ["climb", 1],
  ["ground", 0], ["calm", 0], ["bigger", 0], ["pack", 0], ["bluffs", 0], ["spray", 0],
  ["contact", 0], ["dead", 0], ["leaves", 0], ["fight", 1], ["prey", 0], ["brown", 0],
  ["never", 1], ["below", 0]];
const punchAt = (F: number) => { let v = 0; for (const [w, k] of PUNCH) { const d = F - wf(w, k);
  if (d >= 0 && d < 22) v = Math.max(v, Math.sin(Math.min(1, d / 22) * Math.PI) * 4.2); } return v; };
const camAt = (F: number): Cam => {
  const sc = sceneOf(F), q = sceneQ(F), e = ease(q), c = CAMS[sc];
  const dir = new THREE.Vector3(c.pos[0] - c.target[0], c.pos[1] - c.target[1], c.pos[2] - c.target[2]).normalize();
  const pan = (sc % 2 ? -1 : 1) * 0.36;
  let a: V3 = [c.pos[0] + dir.x * 0.9 + pan, c.pos[1] + dir.y * 0.9 + 0.24, c.pos[2] + dir.z * 0.9];
  let b: V3 = [c.pos[0] - dir.x * 0.55 - pan * 0.5, c.pos[1] - dir.y * 0.55 - 0.06, c.pos[2] - dir.z * 0.55];
  if (sc === 0) { a = [0.55, 3.6, 8.3]; b = [-0.25, 3.05, 6.35]; }        // tez push-in bear se face par
  if (sc === 2) { a = [1.15, 3.35, 7.3]; b = [-0.85, 3.1, 6.6]; }         // whip pan bear ke sath
  if (sc === 12) { a = b; b = [0.3, 3.7, 8.2]; }                          // pull-out, bear jata hai
  if (sc === 17) { a = b; b = [...CAMS[0].pos] as V3; }
  const sway = Math.sin(F * 0.09) * 0.055;
  const tgt: V3 = [c.target[0] + Math.sin(F * 0.07) * 0.045, c.target[1] + Math.sin(F * 0.05) * 0.03, c.target[2]];
  if (sc === 3) tgt[1] += e * 0.85;                                       // tilt up darakht par
  if (sc === 11 || sc === 12) tgt[1] -= 0.55;                             // leta character frame mein
  return {
    pos: [mix(a[0], b[0], e) + sway, mix(a[1], b[1], e) + Math.sin(F * 0.11) * 0.035, mix(a[2], b[2], e)],
    target: tgt,
    fov: c.fov + mix(1.8, -1.8, e) - punchAt(F),
  };
};
const heroAt = (sc: number, F: number): { pos: V3; scale: number; rotZ: number } => {
  const t = F / FPS, q = sceneQ(F);
  const bob = Math.abs(Math.sin(t * 3.4)) * 0.04;
  if (sc === 0) return { pos: [-1.12, 1.18 + bob, 0.15], scale: 1.95, rotZ: 0 };
  if (sc === 1) return { pos: [-0.72, 1.24 + Math.abs(Math.sin(t * 11)) * 0.05, 0.1], scale: 2.08, rotZ: 0 };
  if (sc === 10 || sc === 15) return { pos: [0, 1.12 + bob, 0.2], scale: 1.82, rotZ: 0 };
  if (sc === 11 || sc === 12) { // khade se pait ke bal letna asal harkat (scene 11 shuru mein)
    const qq = sc === 11 ? Math.min(1, q * 3.4) : 1, ee = ease(qq);
    return { pos: [mix(-0.9, -0.2, ee), mix(1.22, 0.92, ee), 0.35], scale: mix(2.1, 1.8, ee), rotZ: ee * -1.42 }; }
  if (sc === 14) { const out = ease(clamp((q - 0.5) / 0.25)); // tent se bahar nikal kar larna
    return { pos: [mix(-0.55, -0.15, out), 1.18 + bob, mix(-0.15, 0.25, out)], scale: 1.98, rotZ: 0 }; }
  if (sc === 16 || sc === 17) return { pos: [-0.35, 1.22 + bob, 0.1], scale: 2.08, rotZ: 0 };
  return { pos: [-0.95, 1.22 + bob, 0.05], scale: 2.12, rotZ: 0 };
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
    const pack = buildPackLocal(sc === 7);
    wrap.add(pack);
    const g = buildCharacter(pose, heroStyle, env);
    wrap.add(g);
    if (sc === 9 || sc === 14 || sc === 16) {
      const spray = buildSprayLocal();
      spray.position.set(pose.handR[0] + 0.1, pose.handR[1] + 0.16, pose.handR[2] + 0.04);
      spray.rotation.z = -0.45; spray.scale.setScalar(1.4);
      wrap.add(spray);
    }
    if (sc === 13) {
      const branch = buildBranchLocal();
      branch.position.set(pose.handR[0], pose.handR[1] - 0.1, pose.handR[2]);
      wrap.add(branch);
    }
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
        <div style={{ fontSize: 88, whiteSpace: "nowrap" }}>RUN, CLIMB,</div>
        <div style={{ fontSize: 88, whiteSpace: "nowrap" }}>OR <span style={{ color: "#fca5a5" }}>FREEZE?</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#052e16" }}>
    <ThreeCanvas width={WIDTH} height={HEIGHT} gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 60, near: 0.05, far: 400 }}>
      <Inner />
    </ThreeCanvas>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 82% 72% at 50% 46%, rgba(0,0,0,0) 58%, rgba(4,20,10,0.35) 100%)", pointerEvents: "none" }} />
    <Hook />
    <Captions />
  </AbsoluteFill>
);

const Root: React.FC = () => (
  <Composition id="ChristmasFilm" component={Film} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);
registerRoot(Root);
