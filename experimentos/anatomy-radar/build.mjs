/* Tablero de match de Radar · figura "anatomy"
   Cuatro correderas (skills 40 %, experiencia 30 %, seniority 20 %, idioma 10 %) alimentan, por cable, un reloj
   comparador de 0 a 100. Un semaforo marca el nivel y un tope corredizo limita las skills a 40 cuando falta un
   requisito imprescindible. Los pesos, los umbrales y el tope son los del caso de estudio de Contratacion.pro.

   Uso:  node build.mjs            -> radar-match.html (tema oscuro)
         node build.mjs --light    -> radar-match-light.html
   Importa el kit de la skill "anatomy" desde su carpeta en el equipo. */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SKILL = "C:/Users/aless/.claude/skills/anatomy";
const k = await import(pathToFileURL(`${SKILL}/kit/iso-kit.mjs`).href);
const { kitScript } = await import(pathToFileURL(`${SKILL}/scripts/inline-kit.mjs`).href);

const HERE = dirname(fileURLToPath(import.meta.url));
const theme = process.argv.includes("--light") ? "light" : "dark";

const WIDTH = 820;
const HEIGHT = 400;

/* ---------- Modelo (la verdad del caso) ---------- */
const DIMS = [
  { id: "skills", label: "SKILLS", weight: 40, y: -56 },
  { id: "exp", label: "EXPER.", weight: 30, y: -30 },
  { id: "senior", label: "SENIOR.", weight: 20, y: -4 },
  { id: "idioma", label: "IDIOMA", weight: 10, y: 22 },
];
const CAP = 40; // si falta un imprescindible, las skills se limitan a 40
const PRESETS = [
  { name: "Perfil A", scores: [92, 85, 80, 70], cap: false },
  { name: "Perfil B", scores: [72, 66, 70, 50], cap: false },
  { name: "Perfil C", scores: [88, 70, 60, 40], cap: true },
];

/* ---------- Geometria ---------- */
const PLATE = { x: -176, y: -96, w: 366, d: 182, r: 9 };
const PLATE_H = 12;
const FOOT_H = 5;

const TRACK_X = -140;
const TRACK_W = 126;
const ORIGIN_X = -128; // centro de la corredera con puntaje 0 (un punto = una unidad)
const CAR = { w: 20, d: 14 };
const CAR_Z = 4;
const CAR_TOP = 12;

const STOP_AT = ORIGIN_X + CAP + CAR.w / 2 + 3; // tope: el borde de la corredera llega aqui con puntaje 40
const BLOCK = { x: STOP_AT - 3, w: 6, d: 8 };
const BLOCK_TOP = 15;
const BLOCK_TRAVEL = 12;

const CONSOLE = { x: 48, y: -78, w: 94, d: 96, r: 6 };
const CONSOLE_H = 22;
const DIAL = [95, -30];
const DIAL_R = 34;
const DIAL_H = 10;
const DIAL_TOP = CONSOLE_H + DIAL_H;
const SWEEP = [-0.75 * Math.PI, 1.5 * Math.PI];
const GLAND_X = 54;
const GLANDS = DIMS.map((_, i) => -64 + i * 14);

const TOWER = [166, -30];
const LAMPS = [
  { id: "green", z: 38, tone: "green" },
  { id: "yellow", z: 50, tone: "mid" },
  { id: "red", z: 62, tone: "red" },
];
const TOWER_TOP = 76;

const P = k.fitProjection(
  [...k.boxCorners(PLATE, -PLATE_H - FOOT_H, 0), [TOWER[0], TOWER[1], TOWER_TOP + 3], [DIAL[0], DIAL[1], DIAL_TOP + 4]],
  WIDTH,
  HEIGHT,
  { pad: 22, azimuth: 58 },
);

const at = (point) => k.iso(point, P);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const D = (points, style) => k.dotsSvg(points, style);
const byDepth = (points) => [...points].sort((a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P));
const angleOf = (score) => SWEEP[0] + (score / 100) * SWEEP[1];
const polar = (radius, score, z) => [DIAL[0] + Math.sin(angleOf(score)) * radius, DIAL[1] - Math.cos(angleOf(score)) * radius, z];

function plate() {
  const out = [`<path class="iso-halo" d="${k.haloOf(PLATE, -PLATE_H - FOOT_H, PLATE_H, P)}"/>`];
  for (const [x, y] of byDepth(k.corners(PLATE, 22))) {
    out.push(S(k.cylinder(x, y, 7, -PLATE_H - FOOT_H, 1.6, P, 28), { tone: "lo" }));
    out.push(S(k.cylinder(x, y, 5.4, -PLATE_H - FOOT_H + 1.6, FOOT_H - 1.6, P, 28), { tone: "mid" }));
  }
  out.push(S(k.slabOf(PLATE, -PLATE_H, PLATE_H, P, 8, 1.6), { tone: "mid" }));
  out.push(L(k.planOutline(k.insetPlan(PLATE, 5), 0, P), { tone: "lo" }));
  const screws = k.corners(PLATE, 10);
  out.push(L(screws.map(([x, y]) => k.ring(x, y, 2.2, 0, P, 16)).join(""), { tone: "lo" }));
  out.push(D(screws.map(([x, y]) => at([x, y, 0])), { size: 0.5 }));
  const strip = { x: -150, y: PLATE.y + PLATE.d - 17, w: 318, d: 8, r: 1 };
  out.push(S(k.slabOf(strip, 0, 0.6, P, 3), { tone: "lo", crease: "none" }));
  const ticks = k.topTicks(strip.x + 4, strip.x + strip.w - 4, 4, 5, strip.y + 0.8, 0.6, [1.8, 3.2], P);
  out.push(L(ticks.minor, { tone: "lo" }), L(ticks.major, { tone: "mid" }));
  out.push(k.faceTextSvg(k.topMatrix([strip.x + 5, strip.y + 3.4], 0.6, P, "x"), "RADAR · MATCH = 40 SKILLS + 30 EXPER. + 20 SENIOR. + 10 IDIOMA", { size: 2.9, tone: "mid" }));
  out.push(D([at([strip.x + 2, strip.y + 4, 0.6]), at([strip.x + strip.w - 2, strip.y + 4, 0.6])], { size: 0.45 }));
  return out.join("");
}

/* Una corredera: carril con ranura, topes, regla, placa con el peso, y la corredera (que se mueve) */
function channel(dim) {
  const cy = dim.y;
  const out = [];
  const track = { x: TRACK_X, y: cy - 8, w: TRACK_W, d: 16, r: 3 };
  out.push(S(k.slabOf(track, 0, CAR_Z, P, 4, 0.5), { tone: "mid" }));
  out.push(L(k.lineOnTop([TRACK_X, cy], [TRACK_X + TRACK_W, cy], CAR_Z, P), { tone: "faint" }));
  out.push(D([at([TRACK_X + 4, cy - 5, CAR_Z]), at([TRACK_X + 4, cy + 5, CAR_Z]), at([TRACK_X + TRACK_W - 4, cy - 5, CAR_Z]), at([TRACK_X + TRACK_W - 4, cy + 5, CAR_Z])], { size: 0.42 }));
  for (const x of [TRACK_X - 5, TRACK_X + TRACK_W]) {
    out.push(S(k.slabOf({ x, y: cy - 9, w: 5, d: 18, r: 1.2 }, 0, 7, P, 3, 0.4), { tone: "mid" }));
    out.push(D([at([x + 2.5, cy - 5, 7]), at([x + 2.5, cy + 5, 7])], { size: 0.4 }));
  }
  /* regla de 0 a 100 */
  const strip = { x: ORIGIN_X - 4, y: cy + 10, w: 108, d: 5, r: 1 };
  out.push(S(k.slabOf(strip, 0, 0.8, P, 3), { tone: "lo", crease: "none" }));
  const ticks = k.topTicks(ORIGIN_X, ORIGIN_X + 100, 5, 4, strip.y + 0.4, 0.8, [1.3, 2.4], P);
  out.push(L(ticks.minor, { tone: "lo" }), L(ticks.major, { tone: "mid" }));
  /* placa con el nombre y el peso */
  const plateLabel = { x: -170, y: cy - 7, w: 26, d: 14, r: 2 };
  out.push(S(k.slabOf(plateLabel, 0, 2, P, 3, 0.3), { tone: "mid" }));
  out.push(L(k.planOutline(k.insetPlan(plateLabel, 1.6), 2, P, 3), { tone: "faint" }));
  out.push(k.faceTextSvg(k.topMatrix([plateLabel.x + 3, plateLabel.y + 5.4], 2, P, "x"), dim.label, { size: 2.8, tone: "lo" }));
  out.push(k.faceTextSvg(k.topMatrix([plateLabel.x + 3, plateLabel.y + 11.2], 2, P, "x"), `${dim.weight} %`, { size: 5, tone: "hi" }));
  out.push(D([at([plateLabel.x + 2, plateLabel.y + 2, 2]), at([plateLabel.x + plateLabel.w - 2, plateLabel.y + 2, 2])], { size: 0.38 }));
  return out.join("");
}

function carriage(dim) {
  const cy = dim.y;
  const x0 = ORIGIN_X - CAR.w / 2;
  const plan = { x: x0, y: cy - CAR.d / 2, w: CAR.w, d: CAR.d, r: 2 };
  const out = [`<path class="iso-halo" d="${k.haloOf(k.insetPlan(plan, 2), CAR_Z, 0.1, P)}" style="filter:blur(3px)"/>`];
  out.push(S(k.slabOf(plan, CAR_Z, CAR_TOP - CAR_Z, P, 4, 0.5), { tone: "hi", crease: "lo" }));
  out.push(L(k.planOutline(k.insetPlan(plan, 2.4), CAR_TOP, P, 3), { tone: "faint" }));
  out.push(S(k.cylinder(ORIGIN_X, cy, 4.2, CAR_TOP, 4, P, 28), { tone: "mid" }));
  out.push(L(k.knurl(ORIGIN_X, cy, 4.2, CAR_TOP, CAR_TOP + 4, 22, P), { tone: "lo" }));
  out.push(L(k.lineOnTop([ORIGIN_X, cy], [ORIGIN_X + 4.2, cy], CAR_TOP + 4, P), { tone: "hi" }));
  out.push(D([at([ORIGIN_X, cy, CAR_TOP + 4])], { size: 0.45, tone: "hi" }));
  const stud = [ORIGIN_X + 6.4, cy + 4.2, CAR_TOP];
  out.push(D([at([x0 + 3, cy - 4.4, CAR_TOP]), at([x0 + 3, cy + 4.4, CAR_TOP])], { size: 0.4, tone: "lo" }));
  out.push(D([at(stud)], { size: 1.1, tone: "hi" }));
  return out.join("");
}

/* Tope corredizo de las skills: cae sobre el carril cuando falta un imprescindible */
function stopHardware() {
  const cy = DIMS[0].y;
  const out = [];
  const ledge = { x: BLOCK.x - 4, y: cy - 22, w: 14, d: 14, r: 2 };
  out.push(S(k.slabOf(ledge, 0, CAR_Z, P, 3, 0.4), { tone: "mid" }));
  out.push(L(k.lineOnTop([ledge.x + 7, ledge.y + 2], [ledge.x + 7, ledge.y + ledge.d - 1], CAR_Z, P), { tone: "faint" }));
  out.push(D([at([ledge.x + 3, ledge.y + 3, CAR_Z]), at([ledge.x + 11, ledge.y + 3, CAR_Z])], { size: 0.4 }));
  const relay = { x: -104, y: -93, w: 30, d: 16, r: 3 };
  out.push(S(k.slabOf(relay, 0, 13, P, 4, 0.6), { tone: "mid" }));
  out.push(L(k.planOutline(k.insetPlan(relay, 3), 13, P, 3), { tone: "faint" }));
  out.push(D([at([relay.x + 6, relay.y + 5, 13]), at([relay.x + relay.w - 6, relay.y + 5, 13])], { size: 0.42 }));
  out.push(k.faceTextSvg(k.topMatrix([relay.x + 5, relay.y + 12], 13, P, "x"), "TOPE 40", { size: 3, tone: "lo" }));
  return out.join("");
}
const RELAY_DOT = [-79, -78, 13];
function block() {
  const cy = DIMS[0].y;
  const plan = { x: BLOCK.x, y: cy - BLOCK.d / 2, w: BLOCK.w, d: BLOCK.d, r: 1 };
  const out = [];
  out.push(S(k.slabOf(plan, CAR_Z, BLOCK_TOP - CAR_Z, P, 3, 0.4), { tone: "hi", crease: "lo" }));
  out.push(L(k.planOutline(k.insetPlan(plan, 1.2), BLOCK_TOP, P, 2), { tone: "faint" }));
  out.push(D([at([BLOCK.x + BLOCK.w / 2, cy - 2.4, BLOCK_TOP])], { size: 0.9, tone: "hi" }));
  return out.join("");
}

function consoleBox() {
  const out = [`<path class="iso-halo" d="${k.haloOf(CONSOLE, 0, CONSOLE_H, P)}"/>`];
  out.push(S(k.slabOf(CONSOLE, 0, CONSOLE_H, P, 6, 0.8), { tone: "mid", inner: L(k.sideSeam(CONSOLE, 8, P, 6), { tone: "faint" }) }));
  out.push(L(k.planOutline(k.insetPlan(CONSOLE, 3.5), CONSOLE_H, P, 4), { tone: "faint" }));
  const screws = k.corners(CONSOLE, 7);
  out.push(L(screws.map(([x, y]) => k.ring(x, y, 2, CONSOLE_H, P, 14)).join(""), { tone: "lo" }));
  out.push(D(screws.map(([x, y]) => at([x, y, CONSOLE_H])), { size: 0.45 }));
  const label = { x: 60, y: 8, w: 70, d: 8, r: 1.5 };
  out.push(S(k.slabOf(label, CONSOLE_H, 0.8, P, 3), { tone: "lo", crease: "none" }));
  out.push(k.faceTextSvg(k.topMatrix([label.x + 4, label.y + 5.6], CONSOLE_H + 0.8, P, "x"), "RADAR · MATCH 0–100", { size: 3.4, tone: "mid" }));
  for (const [i, y] of GLANDS.entries()) {
    out.push(S(k.cylinder(GLAND_X, y, 2.6, CONSOLE_H, 2.2, P, 16), { tone: "mid" }));
    out.push(D([at([GLAND_X, y, CONSOLE_H + 2.2])], { size: 0.6, tone: "hi" }));
    void i;
  }
  return out.join("");
}

function dial() {
  const out = [];
  const [x, y] = DIAL;
  out.push(S(k.cylinder(x, y, DIAL_R + 2, CONSOLE_H, 1.6, P, 72), { tone: "lo" }));
  out.push(S(k.cylinder(x, y, DIAL_R, CONSOLE_H + 1.6, DIAL_H - 1.6, P, 72, 0.8), { tone: "hi", crease: "lo" }));
  out.push(L(k.knurl(x, y, DIAL_R, DIAL_TOP - 4, DIAL_TOP, 96, P, 0.3), { tone: "lo" }));
  out.push(L(k.sideArc(x, y, DIAL_R, DIAL_TOP - 4, P, 48), { tone: "faint" }));
  out.push(L(k.ring(x, y, DIAL_R - 2.6, DIAL_TOP, P, 72), { tone: "lo" }));
  const ticks = k.radialTicks(x, y, DIAL_R - 3.4, 50, 5, DIAL_TOP, [1.3, 2.8], P, SWEEP[0], SWEEP[1]);
  out.push(L(ticks.minor, { tone: "lo" }), L(ticks.major, { tone: "mid" }));
  /* franjas del semaforo en el borde del reloj: rojo < 60, intermedio 60-79, verde >= 80 */
  const arc = (from, to, r) => {
    const pts = [];
    for (let s = from; s <= to + 1e-6; s += 1) pts.push(at(polar(r, s, DIAL_TOP)));
    return "M" + pts.map(([px, py]) => `${px.toFixed(1)} ${py.toFixed(1)}`).join("L");
  };
  out.push(L(arc(0, 60, DIAL_R - 6.2), { tone: "red" }), L(arc(60, 80, DIAL_R - 6.2), { tone: "mid" }), L(arc(80, 100, DIAL_R - 6.2), { tone: "green" }));
  for (const s of [0, 20, 40, 60, 80, 100]) {
    const [px, py] = polar(DIAL_R - 13.4, s, DIAL_TOP);
    out.push(k.faceTextSvg(k.topMatrix([px, py + 1.2], DIAL_TOP, P, "x"), String(s), { size: 3.2, tone: "mid", anchor: "middle" }));
  }
  out.push(k.faceTextSvg(k.topMatrix([x, y + 13], DIAL_TOP, P, "x"), "MATCH", { size: 3.4, tone: "lo", anchor: "middle" }));
  out.push(L(k.ring(x, y, 3.4, DIAL_TOP, P, 20), { tone: "mid" }));
  const rim = [0.2, 1.8, 3.4, 4.9].map((a) => [x + Math.sin(a * 1.3 + 0.4) * (DIAL_R - 1.2), y - Math.cos(a * 1.3 + 0.4) * (DIAL_R - 1.2)]);
  void rim;
  return out.join("");
}

const needleAt = (score) => {
  const angle = SWEEP[0] + (score / 100) * SWEEP[1];
  const [x, y] = DIAL;
  return k.lineOnTop([x - Math.sin(angle) * 6, y + Math.cos(angle) * 6], [x + Math.sin(angle) * (DIAL_R - 4.4), y - Math.cos(angle) * (DIAL_R - 4.4)], DIAL_TOP + 0.2, P);
};

function tower() {
  const [x, y] = TOWER;
  const out = [`<path class="iso-halo" d="${k.haloOf({ x: x - 10, y: y - 10, w: 20, d: 20, r: 10 }, 0, 3, P)}"/>`];
  out.push(S(k.cylinder(x, y, 10, 0, 3, P, 36, 0.4), { tone: "lo" }));
  out.push(D([0, 1, 2].map((i) => at([x + Math.cos(i * 2.1 + 0.5) * 7, y + Math.sin(i * 2.1 + 0.5) * 7, 3])), { size: 0.42 }));
  out.push(S(k.cylinder(x, y, 2.6, 3, LAMPS[0].z - 3, P, 20), { tone: "mid", crease: "none" }));
  out.push(L(k.sideArc(x, y, 2.6, 20, P, 12), { tone: "faint" }));
  out.push(S(k.cylinder(x, y, 7.6, LAMPS[0].z - 2, 2, P, 36), { tone: "lo" }));
  for (const lamp of LAMPS) {
    const off = S(k.cylinder(x, y, 7, lamp.z, 10, P, 36, 0.4), { tone: "mid", crease: "lo" });
    const on = S(k.cylinder(x, y, 7, lamp.z, 10, P, 36, 0.4), { tone: "hi", lit: true, crease: "lo" });
    out.push(`<g data-part="lamp-${lamp.id}-off">${off}</g><g data-part="lamp-${lamp.id}-on" style="display:none">${on}</g>`);
    out.push(L(k.sideArc(x, y, 7, lamp.z + 3.4, P, 24) + k.sideArc(x, y, 7, lamp.z + 6.6, P, 24), { tone: lamp.tone }));
    out.push(S(k.cylinder(x, y, 7.6, lamp.z + 10, 2, P, 36), { tone: "lo" }));
  }
  out.push(S(k.cylinder(x, y, 4.2, TOWER_TOP - 2, 4, P, 28), { tone: "mid" }));
  out.push(L(k.knurl(x, y, 4.2, TOWER_TOP - 2, TOWER_TOP + 2, 16, P), { tone: "lo" }));
  return out.join("");
}

const WIRE_DOTS = {
  console: [CONSOLE.x + CONSOLE.w, -30, 9],
  tower: [TOWER[0] - 8.4, TOWER[1], 3],
};
function fixedWire() {
  const via = [at([CONSOLE.x + CONSOLE.w + 12, -30, 9]), at([TOWER[0] - 14, TOWER[1], 4])];
  return k.wireSvg(at(WIRE_DOTS.console), at(WIRE_DOTS.tower), { via, tone: "lo", size: 1.1 });
}

/* ---------- Montaje, de atras hacia adelante ---------- */
const body = [plate()];
DIMS.forEach((dim, i) => {
  body.push(channel(dim));
  if (i === 0) body.push(stopHardware());
  body.push(`<g data-part="car${i}" transform="${k.translateAlong(P, [PRESETS[0].scores[i], 0, 0])}">${carriage(dim)}</g>`);
  if (i === 0) body.push(`<g data-part="block" transform="${k.translateAlong(P, [0, -BLOCK_TRAVEL, 0])}">${block()}</g>`);
});
body.push(consoleBox());
body.push(dial());
body.push(`<path data-part="needle" class="iso-line" data-tone="lit" data-free="" d="${needleAt(0)}" style="stroke-width:1.2"/>`);
body.push(S(k.cylinder(DIAL[0], DIAL[1], 2.4, DIAL_TOP, 1.4, P, 20), { tone: "hi", lit: true }));
body.push(fixedWire());
body.push(tower());
/* cables dinamicos: una linea por corredera, mas el cable del tope; las ejecuta el script vivo */
DIMS.forEach((_, i) => body.push(`<g data-part="wire${i}" class="iso-wire" data-tone="lo"><path class="iso-line" data-tone="lo" d=""/></g>`));
body.push(`<g data-part="wire-block" class="iso-wire" data-tone="lo"><path class="iso-line" data-tone="lo" d=""/></g>`);
body.push(D(GLANDS.map((y) => at([GLAND_X, y, CONSOLE_H + 2.2])), { size: 1.1, tone: "hi" }));
body.push(D([at(RELAY_DOT)], { size: 1.1, tone: "hi" }));
body.push(`<g data-part="ghost" style="display:none">${D([at([ORIGIN_X, DIMS[0].y + 12.4, 1])], { size: 1.5, tone: "hi" })}</g>`);

const svg = k.figureSvg({
  width: WIDTH,
  height: HEIGHT,
  label:
    "Tablero de match de Radar: cuatro correderas sobre carriles (skills 40 %, experiencia 30 %, seniority 20 %, idioma 10 %) alimentan por cable un reloj comparador de 0 a 100. Un semáforo de tres lámparas marca el nivel y un tope corredizo limita las skills a 40 cuando falta un requisito imprescindible.",
  body,
});

/* ---------- Comportamiento vivo ---------- */
const live = `
const P = ${JSON.stringify(P)};
const DIMS = ${JSON.stringify(DIMS)};
const PRESETS = ${JSON.stringify(PRESETS)};
const CAP = ${CAP}, ORIGIN_X = ${ORIGIN_X}, CAR_TOP = ${CAR_TOP}, BLOCK_TRAVEL = ${BLOCK_TRAVEL};
const DIAL = ${JSON.stringify(DIAL)}, DIAL_R = ${DIAL_R}, DIAL_TOP = ${DIAL_TOP}, SWEEP = ${JSON.stringify(SWEEP)};
const CONSOLE_H = ${CONSOLE_H}, GLAND_X = ${GLAND_X}, GLANDS = ${JSON.stringify(GLANDS)}, RELAY_DOT = ${JSON.stringify(RELAY_DOT)};
const BLOCK = ${JSON.stringify(BLOCK)}, BLOCK_TOP = ${BLOCK_TOP};
const stage = document.querySelector(".iso-stage");
const svg = stage.querySelector("svg");
const part = (name) => svg.querySelector('[data-part="' + name + '"]');
const cars = DIMS.map((_, i) => part("car" + i));
const wires = DIMS.map((_, i) => part("wire" + i).querySelector("path"));
const wireBlock = part("wire-block").querySelector("path");
const blockEl = part("block");
const needle = part("needle");
const ghost = part("ghost");
const lamp = (id, on) => { part("lamp-" + id + "-on").style.display = on ? "" : "none"; part("lamp-" + id + "-off").style.display = on ? "none" : ""; };
const readout = document.querySelector("[data-readout]");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const poly = (pts) => "M" + pts.map((p) => iso(p, P).map((n) => n.toFixed(1)).join(" ")).join("L");
const needleAt = ${needleAt.toString().replace(/k\.lineOnTop/g, "lineOnTop").replace("SWEEP[0]", "SWEEP[0]")};
const bandOf = (score) => (score >= 80 ? "alto match" : score >= 60 ? "posible match" : "bajo match");

let idx = 0, s = PRESETS[0].scores.slice(), pin = 0, ned = { at: 0, rate: 0 };
let clock = 0, touring = true, visible = false, frame = 0, last = 0, idle = 0;
const weighted = () => DIMS.reduce((sum, dim, i) => sum + dim.weight * s[i], 0) / 100;

function draw() {
  const score = weighted();
  DIMS.forEach((dim, i) => {
    cars[i].setAttribute("transform", translateAlong(P, [s[i], 0, 0]));
    wires[i].setAttribute("d", poly([
      [ORIGIN_X + s[i] + 6.4, dim.y + 4.2, CAR_TOP],
      [ORIGIN_X + s[i] + 6.4, dim.y + 4.2, 19],
      [-6, dim.y + 4.2, 19],
      [40, GLANDS[i], 23.5],
      [GLAND_X, GLANDS[i], CONSOLE_H + 2.2],
    ]));
  });
  blockEl.setAttribute("transform", translateAlong(P, [0, -BLOCK_TRAVEL * (1 - pin), 0]));
  wireBlock.setAttribute("d", poly([RELAY_DOT, [RELAY_DOT[0], RELAY_DOT[1] + 3, 17], [BLOCK.x + BLOCK.w / 2, DIMS[0].y - 2.4 - BLOCK_TRAVEL * (1 - pin), BLOCK_TOP]]));
  needle.setAttribute("d", needleAt(clamp(ned.at, 0, 100)));
  const shown = clamp(ned.at, 0, 100);
  lamp("green", shown >= 80);
  lamp("yellow", shown >= 60 && shown < 80);
  lamp("red", shown < 60);
  const capped = PRESETS[idx].cap;
  ghost.style.display = capped && pin > 0.5 ? "" : "none";
  if (capped) ghost.firstElementChild.setAttribute("transform", translateAlong(P, [PRESETS[idx].scores[0], 0, 0]));
  const text = PRESETS[idx].name + " · " + Math.round(shown) + " · " + bandOf(shown) + (capped && pin > 0.5 ? " · skills limitadas a " + CAP : "");
  if (readout.textContent !== text) readout.textContent = text;
  stage.setAttribute("aria-valuenow", String(Math.round(shown)));
  stage.setAttribute("aria-valuetext", text);
}

function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
  last = now;
  const calm = still.matches;
  if (touring) { clock += dt; idx = Math.floor(clock / 4.6) % PRESETS.length; }
  const T = PRESETS[idx];
  /* el tope solo baja cuando las skills ya estan en 40 o menos, y solo sube antes de que las skills pasen de 40 */
  const wantPin = T.cap && s[0] <= CAP + 0.25 ? 1 : 0;
  pin = calm ? wantPin : pin + (wantPin - pin) * (1 - Math.exp(-dt / 0.2));
  if (Math.abs(wantPin - pin) < 0.002) pin = wantPin;
  const reach0 = pin > 0.12 ? CAP : 100;
  const target = [Math.min(T.cap ? CAP : T.scores[0], reach0), T.scores[1], T.scores[2], T.scores[3]];
  s = s.map((v, i) => { const next = calm ? target[i] : v + (target[i] - v) * (1 - Math.exp(-dt / 0.34)); return Math.abs(target[i] - next) < 0.02 ? target[i] : next; });
  const want = weighted();
  const stiff = 300, drag = calm ? 2 * Math.sqrt(300) : 22;
  for (let n = 0; n < 4; n++) { ned.rate += ((want - ned.at) * stiff - ned.rate * drag) * dt / 4; ned.at += ned.rate * dt / 4; }
  if (Math.abs(want - ned.at) < 0.01 && Math.abs(ned.rate) < 0.01) { ned.at = want; ned.rate = 0; }
  draw();
  const settled = !touring && pin === wantPin && s.every((v, i) => v === target[i]) && ned.rate === 0 && ned.at === want;
  frame = visible && !settled ? requestAnimationFrame(tick) : 0;
}
const run = () => { if (!frame && visible) { last = 0; frame = requestAnimationFrame(tick); } };
const pick = (next) => { touring = false; idx = (next + PRESETS.length) % PRESETS.length; clearTimeout(idle); idle = setTimeout(() => { touring = !still.matches; clock = idx * 4.6; run(); }, 4200); run(); };
new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) run(); }, { rootMargin: "120px 0px" }).observe(stage);
if (still.matches) touring = false;
stage.addEventListener("pointermove", (event) => {
  const box = svg.getBoundingClientRect();
  const share = clamp((event.clientX - box.left) / box.width, 0, 0.999);
  const next = Math.floor(share * PRESETS.length);
  if (next !== idx || touring) pick(next);
});
stage.addEventListener("pointerleave", () => pick(idx));
stage.addEventListener("keydown", (event) => {
  let to = null;
  if (event.key === "ArrowRight" || event.key === "ArrowUp") to = idx + 1;
  if (event.key === "ArrowLeft" || event.key === "ArrowDown") to = idx - 1;
  if (event.key >= "1" && event.key <= String(PRESETS.length)) to = Number(event.key) - 1;
  if (to === null) return;
  event.preventDefault();
  pick(to);
});
s = PRESETS[0].scores.slice(); ned.at = weighted();
draw();
`;

const cardBody = k.plateHtml({
  fig: "Fig 1",
  title: "Tablero de match · Radar",
  hint: "Pasa el cursor para cambiar de perfil",
  readout: "Perfil A · 85 · alto match",
  keys: [
    { mark: "lit", label: "Aguja y lámpara: el puntaje y su nivel" },
    { mark: "raised", label: "Correderas y tope: las cuatro dimensiones y el imprescindible" },
  ],
  caption:
    "Cuatro correderas, una por dimensión, alimentan por cable un reloj de 0 a 100: skills 40 %, experiencia 30 %, seniority 20 % e idioma 10 %. Verde desde 80, amarillo de 60 a 79, rojo por debajo de 60. En el perfil C falta un requisito imprescindible: el tope cae sobre el carril y las skills no pasan de 40, aunque el perfil tenga 88.",
  body: `<div class="iso-stage" tabindex="0" role="slider" aria-label="Tablero de match de Radar: usa las flechas o 1, 2 y 3 para cambiar de perfil" aria-valuemin="0" aria-valuemax="100" aria-valuenow="85">${svg}</div>`,
});

const file = theme === "light" ? "radar-match-light.html" : "radar-match.html";
writeFileSync(join(HERE, file), k.pageHtml({ title: "Tablero de match · Radar", theme, body: cardBody, script: kitScript() + live, width: 860 }));
console.log("wrote", file);
