import * as THREE from 'three';
import { StaticBatch, type ColorFn } from '../utils/batch';
import { mulberry32 } from '../utils/lowpoly';
import { tower } from './level';
import { makeClouds, makeSky, makeWater, type Backdrop } from './skyline';

/**
 * Low-poly Perth backdrop: a landmark collage across the Swan River to the north (-Z), not a real viewpoint.
 *   left         Swan Bell Tower, city towers behind
 *   mid-left     Crawley Edge Boatshed on its jetty, out in the river
 *   centre       Spanda, the nested rings at Elizabeth Quay
 *   right        Matagarup Bridge
 * The camera rides about 2 m up, so anything flat on the far side disappears edge-on. The beach is therefore
 * a sloped bank, and the far landmarks stand on its crest.
 */

export const PERTH_SKY_TOP = 0x1566cf;
export const PERTH_SKY_HORIZON = 0xb9e2fb;

/** The scene's haze and clear colour have to match the sky dome, or the far shore fades to the wrong blue. */
export function applyPerthSky(scene: THREE.Scene): void {
  (scene.background as THREE.Color).set(PERTH_SKY_HORIZON);
  (scene.fog as THREE.Fog).color.set(PERTH_SKY_HORIZON);
}

/** Brighter than 1 so faces turned toward the viewer still come out white under the low front light. */
const WHITE = new THREE.Color(1.55, 1.57, 1.6);

const WATER_Y = -1.3;
const LAND_Y = 14;
const SHORE_Z = -214;
const CREST_Z = -264;

/** The near edge of the river: the top of the plaza's seawall. */
const NEAR_BANK_Z = -44;

const BELL = { x: -121, z: -280, yaw: 0.36 };
// Well out in the river, so it slides less across the far landmarks as the skater moves along the water.
const SHED = { x: -42, z: -180, scale: 1.25, jettyX: -20 };
const SPANDA = { x: 6, z: -268 };
const BRIDGE = { x: 90, z: -204 };

const icosa = new THREE.IcosahedronGeometry(1, 0);

export function buildPerthBackdrop(): Backdrop {
  const group = new THREE.Group();
  const sky = makeSky(PERTH_SKY_TOP, PERTH_SKY_HORIZON);
  group.add(sky);
  group.add(makeWater(0x227fb8));
  // Cloud undersides only catch the dim ground light, so overdrive the colour to keep them white.
  group.add(makeClouds(5, new THREE.Color(6.5, 8, 10.5)));

  const far = new StaticBatch();
  addFarShore(far);
  addFarBush(far);
  addCbd(far);
  addBellTower(far);
  addBoatshed(far);
  addSpanda(far);
  addMatagarupBridge(far);
  addNearSuburbs(far);
  const farMesh = far.build();
  farMesh.frustumCulled = false;
  group.add(farMesh);

  return {
    group,
    followCamera(pos) {
      sky.position.copy(pos);
    },
    setPirateShip() {},
  };
}

// --- Geometry helpers ------------------------------------------------------------

type Point = [x: number, y: number, z: number];

function triangles(positions: number[]): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

function quad(out: number[], a: Point, b: Point, c: Point, d: Point) {
  out.push(...a, ...b, ...c, ...a, ...c, ...d);
}

/**
 * Sweeps an n-sided section along a path. `size` gives the half-width in the path's XY plane and the
 * half-depth along Z at each point, so a strand can taper.
 */
function sweep(path: Point[], size: (i: number) => [number, number], sides = 4): THREE.BufferGeometry {
  const rings = path.map(([x, y, z], i) => {
    const prev = path[Math.max(0, i - 1)];
    const next = path[Math.min(path.length - 1, i + 1)];
    const len = Math.hypot(next[0] - prev[0], next[1] - prev[1]) || 1;
    const nx = -(next[1] - prev[1]) / len;
    const ny = (next[0] - prev[0]) / len;
    const [w, d] = size(i);
    // Corners sit at 45 degrees for a 4-sided section, giving flat front and top faces.
    const grow = sides === 4 ? Math.SQRT2 : 1;
    return Array.from({ length: sides }, (_, k): Point => {
      const a = ((k + 0.5) / sides) * Math.PI * 2;
      const u = Math.cos(a) * w * grow;
      return [x + nx * u, y + ny * u, z + Math.sin(a) * d * grow];
    });
  });
  const out: number[] = [];
  for (let i = 0; i < rings.length - 1; i++) {
    for (let k = 0; k < sides; k++) {
      const j = (k + 1) % sides;
      quad(out, rings[i][k], rings[i][j], rings[i + 1][j], rings[i + 1][k]);
    }
  }
  for (const [ring, flip] of [[rings[0], true], [rings[rings.length - 1], false]] as const) {
    for (let k = 1; k < sides - 1; k++) {
      out.push(...ring[0], ...ring[flip ? k + 1 : k], ...ring[flip ? k : k + 1]);
    }
  }
  return triangles(out);
}

/** Gable end / pitched roof: unit width and height, unit depth, base at y = 0. */
const prism = (() => {
  const shape = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 1)]);
  return new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
})();

/** Deterministic per-facet shade so big flat areas don't look like plastic. */
function mottled(colors: number[]): ColorFn {
  return (x, _y, z) => {
    const h = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
    return colors[Math.floor((h - Math.floor(h)) * colors.length)];
  };
}

// --- Far shore: beach, flat land behind it ---------------------------------------

function addFarShore(batch: StaticBatch) {
  const xs: number[] = [];
  for (let x = -4000; x < 4000; x += Math.abs(x) < 720 || x === -720 ? 24 : 205) xs.push(x);
  xs.push(4000);

  // [z, y, how much of the shoreline wobble applies]
  const rows: Array<[number, number, number]> = [
    [SHORE_Z + 2, -2.6, 1],
    [SHORE_Z, -0.9, 1],
    [SHORE_Z - 3, -0.2, 1],
    [SHORE_Z - 12, 2.6, 0.9],
    [CREST_Z + 22, 8.5, 0.5],
    [CREST_Z, LAND_Y, 0],
    [CREST_Z - 60, LAND_Y, 0],
    [-3450, LAND_Y, 0],
  ];
  const bands: number[][] = [
    [0xf7f5ea],
    [0xfbf8ec],
    [0xcbaa72, 0xd3b47c],
    [0xf5dca6, 0xefd296, 0xf9e4b2],
    [0xf9e7b9, 0xf3dca6, 0xfdeec6],
    [0xe6d3a0, 0xdcc791],
    [0x7f9152, 0x748a4c, 0x8b9a5a],
  ];
  const at = (x: number, r: number): Point => {
    const [z, y, wobble] = rows[r];
    // Ripple the middle of the slope so the flat shading gives the sand some form.
    const ripple = r === 4 ? Math.sin(x * 0.047) * 1.4 + Math.sin(x * 0.113) * 0.7 : 0;
    return [x, y + ripple, z + wobble * (Math.sin(x * 0.023) * 5 + Math.sin(x * 0.061 + 1.7) * 2.5)];
  };
  bands.forEach((colors, r) => {
    const out: number[] = [];
    for (let i = 0; i < xs.length - 1; i++) {
      quad(out, at(xs[i], r), at(xs[i + 1], r), at(xs[i + 1], r + 1), at(xs[i], r + 1));
    }
    batch.add(triangles(out), mottled(colors));
  });
  // Rows 3 to 5 are the dry face of the bank.
  addBeachLife(batch, (x, z) => {
    for (let r = 3; r < 5; r++) {
      const [, y0, z0] = at(x, r);
      const [, y1, z1] = at(x, r + 1);
      if (z >= z1) return y0 + ((y1 - y0) * (z0 - z)) / (z0 - z1);
    }
    return LAND_Y;
  });
}

/** Umbrellas on the sand and tufts of dune grass below the crest. */
function addBeachLife(batch: StaticBatch, sandY: (x: number, z: number) => number) {
  const rand = mulberry32(41);
  const shade = new THREE.ConeGeometry(1, 1, 8);
  for (let i = 0; i < 34; i++) {
    const x = (rand() - 0.5) * 760;
    const z = SHORE_Z - 13 - rand() * 12;
    const color = [0xe4483c, 0x2a7fd4, 0xffc62e, 0x17a589][Math.floor(rand() * 4)];
    const y = sandY(x, z);
    batch.box(0.35, 4.6, 0.35, 0xf2f2ee, x, y + 1.4, z);
    batch.add(shade, color, x, y + 4, z, 0, rand(), 0, 2.9, 1.3, 2.9);
  }
  for (let i = 0; i < 150; i++) {
    const x = (rand() - 0.5) * 1300;
    const z = CREST_Z + 3 + rand() * 16;
    const s = 0.7 + rand() * 1.3;
    batch.add(icosa, rand() < 0.5 ? 0x93a35c : 0xa9ad6a, x, sandY(x, z), z, 0, rand() * 3, 0, s * 2, s, s);
  }
}

// --- Trees and houses -------------------------------------------------------------

function gumTree(batch: StaticBatch, x: number, y: number, z: number, s: number, rand: () => number) {
  const leaf = [0x55753f, 0x668248, 0x4a6b3c, 0x748b4e][Math.floor(rand() * 4)];
  batch.box(0.7 * s, 5 * s, 0.7 * s, 0xd9cfbd, x, y + 2.5 * s, z);
  batch.add(icosa, leaf, x, y + 6.2 * s, z, 0, rand() * 3, 0, 3.8 * s, 2.7 * s, 3.4 * s);
  batch.add(icosa, leaf, x + 2 * s, y + 4.8 * s, z + 0.6 * s, 0, rand() * 3, 0, 2.5 * s, 1.9 * s, 2.3 * s);
}

const pineCone = new THREE.ConeGeometry(1, 1, 7);

/** Norfolk Island pine. */
function pine(batch: StaticBatch, x: number, y: number, z: number, s: number) {
  [[4, 6, 5], [3.1, 5.5, 8.5], [2.2, 5, 11.8]].forEach(([r, h, cy]) => {
    batch.add(pineCone, 0x2f5b3b, x, y + cy * s, z, 0, 0, 0, r * s, h * s, r * s);
  });
  batch.box(0.8 * s, 3 * s, 0.8 * s, 0x6b4a32, x, y + 1.5 * s, z);
}

function house(batch: StaticBatch, x: number, y: number, z: number, rand: () => number) {
  const w = 10 + rand() * 9;
  const d = 8 + rand() * 5;
  const h = 4 + rand() * 3;
  const walls = [0xf1e9da, 0xe8d3b0, 0xf6f3ec, 0xd8a98a][Math.floor(rand() * 4)];
  const roof = [0xc4623f, 0xb3553a, 0x8d9499, 0xd07a4c][Math.floor(rand() * 4)];
  batch.box(w, h, d, walls, x, y + h / 2, z);
  batch.add(prism, roof, x, y + h, z, 0, 0, 0, w + 1, h * 0.6, d + 1);
}

/** Gum and pine masses along the top of the bank, kept out from in front of the landmarks. */
function addFarBush(batch: StaticBatch) {
  const rand = mulberry32(17);
  const clear: Array<[number, number]> = [
    [BELL.x - 28, BELL.x + 28],
    [SPANDA.x - 32, SPANDA.x + 32],
  ];
  const blocked = (x: number) => clear.some(([a, b]) => x > a && x < b);

  for (let x = -760; x < 760; x += 6 + rand() * 9) {
    const z = CREST_Z - 5 - rand() * 14;
    if (blocked(x)) continue;
    if (rand() < 0.16) pine(batch, x, LAND_Y, z, 0.8 + rand() * 0.35);
    else if (rand() < 0.1) house(batch, x, LAND_Y, z, rand);
    else gumTree(batch, x, LAND_Y, z, 0.7 + rand() * 0.55, rand);
  }
  for (let i = 0; i < 140; i++) {
    const x = (rand() - 0.5) * 1700;
    const z = CREST_Z - 70 - rand() * 150;
    if (rand() < 0.18) house(batch, x, LAND_Y, z, rand);
    else gumTree(batch, x, LAND_Y, z, 1 + rand() * 0.6, rand);
  }
  // Sparse, oversized clumps for the distance and the long reaches east and west.
  for (let i = 0; i < 90; i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * (760 + rand() * 1500);
    gumTree(batch, x, LAND_Y, CREST_Z - 8 - rand() * 320, 1.8 + rand() * 1.2, rand);
  }
}

// --- City towers behind the bell tower ---------------------------------------------

function addCbd(batch: StaticBatch) {
  // [x, z, width, height, body, glass]
  const towers: Array<[number, number, number, number, number, number]> = [
    [-322, -560, 30, 66, 0xd9cdb8, 0x5f86a6],
    [-282, -620, 34, 98, 0xb7c9d8, 0x4f7ea6],
    [-240, -540, 28, 74, 0xe4e0d6, 0x587d99],
    [-200, -650, 36, 132, 0x9fbdd3, 0x3f6f99],
    [-166, -545, 30, 58, 0xcdb9a0, 0x5c7488],
    [-128, -600, 32, 108, 0xd3dee6, 0x5b8db3],
    [-88, -560, 30, 80, 0xa9c2d4, 0x47759b],
    [-52, -640, 34, 94, 0xe6ddcc, 0x6a8ca5],
    [-14, -590, 26, 54, 0xc0cdd8, 0x557f9f],
    [224, -660, 30, 62, 0xd9cdb8, 0x5f86a6],
    [264, -610, 28, 78, 0xb7c9d8, 0x4f7ea6],
    [304, -670, 34, 56, 0xe4e0d6, 0x587d99],
  ];
  for (const [x, z, w, h, body, glass] of towers) tower(batch, x, z, w, w, h, body, glass, 8);
  // Central Park's mast, the one recognisable shape on the skyline.
  batch.add(new THREE.CylinderGeometry(0.6, 1.8, 34, 6), 0xe8ecef, -200, 149, -650);
}

// --- Swan Bell Tower ---------------------------------------------------------------

const GLASS = 0x1f7593;
const MULLION = 0x9fcbdc;
const COPPER = [0x70432f, 0x7c4b35];

/** Radius of the bulb the two copper shells make: widest low down, closing in to the spire at y = 50. */
function bulbRadius(y: number): number {
  const v = Math.min(1, y / 50);
  if (v < 0.28) return 15 * (0.86 + 0.14 * Math.sin((v / 0.28) * (Math.PI / 2)));
  return 4.4 + 10.6 * Math.pow(Math.max(0, Math.cos(((v - 0.28) / 0.72) * (Math.PI / 2))), 0.8);
}

/** A point on a surface of revolution around the tower; `angle` is measured from the front. */
function bellPoint(radius: number, angle: number, y: number): Point {
  const a = angle + BELL.yaw;
  return [BELL.x + Math.sin(a) * radius, LAND_Y + y, BELL.z + Math.cos(a) * radius];
}

/**
 * One copper shell: half the bulb, leaving a vertical slot of glass at the front, drawn to a point against
 * the side of the spire.
 */
function bellShell(batch: StaticBatch, side: 1 | -1, height: number) {
  const rows = 22;
  const cols = 9;
  const edges = (v: number) => {
    const radius = bulbRadius(v * 50);
    const front = v >= 1 ? Math.PI / 2 : Math.asin(Math.min(1, (4.4 + 0.5 * (1 - v)) / radius));
    const closing = Math.min(1, Math.max(0, (v - 0.55) / 0.45));
    const back = Math.PI - (Math.PI / 2) * closing * closing;
    return { radius, front, back };
  };
  const point = (v: number, u: number): Point => {
    const { radius, front, back } = edges(v);
    return bellPoint(radius, side * (front + (back - front) * u), v * height);
  };
  const bands: number[][] = [[], []];
  for (let i = 0; i < rows; i++) {
    const out = bands[Math.floor(i / 2) % 2];
    for (let j = 0; j < cols; j++) {
      const a = point(i / rows, j / cols);
      const b = point(i / rows, (j + 1) / cols);
      const c = point((i + 1) / rows, (j + 1) / cols);
      const d = point((i + 1) / rows, j / cols);
      // Both windings: the shell is seen from inside as well as out.
      quad(out, a, b, c, d);
      quad(out, d, c, b, a);
    }
  }
  bands.forEach((band, i) => batch.add(triangles(band), COPPER[i]));
  const lip = Array.from({ length: rows + 1 }, (_, i) => point(i / rows, 0));
  batch.add(sweep(lip, () => [0.28, 0.28]), 0x6f9c86);
}

function addBellTower(batch: StaticBatch) {
  const { x, z } = BELL;
  const y = LAND_Y;
  const drum = (rTop: number, rBottom: number, y0: number, h: number, color: number, sides = 10) =>
    batch.add(new THREE.CylinderGeometry(rTop, rBottom, h, sides), color, x, y + y0 + h / 2, z);

  // Glass core: a drum just inside the shells up to its flat top, then the spire.
  const core: Array<[height: number, radius: number]> = [
    ...[0, 5, 10, 16, 22, 28, 33, 37].map((h): [number, number] => [h, bulbRadius(h) - 1]),
    [37.4, 6.2], [50, 3.9], [70, 1.5],
  ];
  const coreRadius = (h: number) => {
    const i = Math.max(1, core.findIndex(([top]) => top >= h));
    const [h0, r0] = core[i - 1];
    const [h1, r1] = core[i];
    return r0 + ((r1 - r0) * (h - h0)) / (h1 - h0);
  };
  const profile = core.map(([h, r]) => new THREE.Vector2(r, h));
  batch.add(new THREE.LatheGeometry(profile, 20), GLASS, x, y, z);
  for (let h = 6; h < 68; h += 5.2) drum(coreRadius(h + 0.45) + 0.15, coreRadius(h) + 0.15, h, 0.45, MULLION, 20);
  for (const angle of [-0.2, 0, 0.2]) {
    const line = core.slice(0, 8).map(([h, r]) => bellPoint(r + 0.15, angle, h));
    batch.add(sweep(line, () => [0.16, 0.16]), MULLION);
  }

  drum(15.5, 16.5, -0.5, 2.2, 0xd9d2c3, 18);
  drum(0.7, 1.8, 69.5, 8, 0xd5d9dc, 6);
  drum(0.35, 0.55, 77.5, 8, 0xe8ecef, 5);
  bellShell(batch, -1, 50);
  bellShell(batch, 1, 53);
}

// --- Crawley Edge Boatshed -----------------------------------------------------------

function addBoatshed(batch: StaticBatch) {
  const { x, z, scale, jettyX } = SHED;
  // Faces down its own jetty, which lands on the plaza's seawall.
  const yaw = Math.atan2(jettyX - x, NEAR_BANK_Z - z);
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const floor = 0.4;
  // Local frame: +z is out of the front door, along the jetty.
  const place = (
    w: number, h: number, d: number, color: THREE.ColorRepresentation,
    lx: number, y: number, lz: number, roll = 0,
  ) => batch.box(w, h, d, color, x + lx * cos + lz * sin, y, z - lx * sin + lz * cos, yaw, 0, roll);
  // The shed itself, with heights measured from its floor, before scaling.
  const box = (
    w: number, h: number, d: number, color: THREE.ColorRepresentation,
    lx: number, y: number, lz: number, roll = 0,
  ) => place(w * scale, h * scale, d * scale, color, lx * scale, floor + y * scale, lz * scale, roll);

  const width = 21;
  const depth = 15;
  const eaves = 8.4;
  const rise = 6;
  const front = depth / 2;
  const blue = 0x58a4e8;
  const white = WHITE;

  box(width, eaves, depth, blue, 0, eaves / 2, 0);
  batch.add(prism, blue, x, floor + eaves * scale, z, 0, yaw, 0, width * scale, rise * scale, depth * scale);
  for (let h = 1.3; h < eaves; h += 1.3) box(width + 0.1, 0.16, depth + 0.1, 0x3f86c9, 0, h, 0);

  const pitch = Math.atan2(rise, width / 2);
  const slope = Math.hypot(width / 2, rise) + 1.4;
  for (const side of [-1, 1]) {
    const lx = side * (slope / 2) * Math.cos(pitch);
    const y = eaves + rise + 0.45 - (slope / 2) * Math.sin(pitch);
    box(slope, 0.5, depth + 1.6, 0x7b8a9c, lx, y, 0, -side * pitch);
    box(slope, 0.95, 0.5, white, lx, y - 0.1, front + 1, -side * pitch);
  }

  box(3.4, 6, 0.4, white, 0, 3, front + 0.15);
  for (const side of [-1, 1]) {
    box(3.2, 3.8, 0.4, white, side * 6.4, 4.2, front + 0.15);
    box(0.25, 3.8, 0.2, 0x8fa8bd, side * 6.4, 4.2, front + 0.4);
    box(3.2, 0.25, 0.2, 0x8fa8bd, side * 6.4, 4.2, front + 0.4);
    box(0.5, 8.9, 0.4, white, (side * width) / 2, 4.4, front);
  }
  box(1, 2.4, 0.6, 0x2f5f9e, 0, eaves + 1.5, front + 0.2);
  box(1.3, 0.8, 0.8, 0xe3b72d, 0, eaves, front + 0.2);

  box(width + 0.6, 0.7, depth + 0.6, 0xd8d2c4, 0, -0.2, 0);
  const stiltHeight = floor - WATER_Y + 1;
  for (const lx of [-9.4, -3.2, 3.2, 9.4]) {
    for (const lz of [-6, 6]) {
      place(1.1, stiltHeight, 1.1, 0x5a4636, lx * scale, floor - stiltHeight / 2, lz * scale);
    }
  }

  // Deck top sits just under the seawall's, so the near end disappears into it.
  const deckTop = -0.02;
  const start = front * scale;
  const end = Math.hypot(jettyX - x, NEAR_BANK_Z - z);
  place(2.6, 0.55, end - start, 0xe2c99e, 0, deckTop - 0.275, (start + end) / 2);
  const postHeight = deckTop - WATER_Y + 1;
  for (let lz = start + 4; lz < end - 2; lz += 8) {
    for (const side of [-1, 1]) {
      place(0.5, postHeight, 0.5, 0x5a4636, side * 1, deckTop - 0.5 - postHeight / 2, lz);
    }
  }
}

// --- Spanda, Elizabeth Quay -------------------------------------------------------------

function addSpanda(batch: StaticBatch) {
  const { x, z } = SPANDA;
  batch.add(new THREE.CylinderGeometry(28, 29, 1, 20), 0xe6ded0, x, LAND_Y, z - 12, 0, 0, 0, 1, 1, 0.65);

  // Largest at the front; the centre of each oval sits above the ground so its legs splay into it.
  const heights = [66, 50, 37, 27, 18.5, 12];
  heights.forEach((h, i) => {
    const k = 0.8;
    const b = h / (1 + k);
    const a = h * 0.34;
    const start = Math.acos(k);
    const steps = 44;
    const path = Array.from({ length: steps + 1 }, (_, s): Point => {
      const t = start + ((Math.PI * 2 - start * 2) * s) / steps;
      return [x + Math.sin(t) * a, LAND_Y + k * b - Math.cos(t) * b, z - i * 5];
    });
    const thick = 0.55 + 0.45 * Math.sqrt(h / heights[0]);
    const radius = (s: number): [number, number] => {
      const r = thick * (2.4 - 1.35 * ((path[s][1] - LAND_Y) / h));
      return [r, r];
    };
    batch.add(sweep(path, radius, 6), WHITE);
  });
}

// --- Matagarup Bridge ---------------------------------------------------------------------

// [x from the middle, height above water]: shore end, small swan neck, dip, tall arch, dip, neck, shore end.
const NECKS: Array<[number, number]> = [
  [-64, 10], [-46, 31], [-27, 2], [0, 60], [27, 2], [47, 36], [64, 10],
];
const DECK_Y = WATER_Y + 10;

/** Cosine easing between the key points keeps every crest and dip round. */
function neckHeight(x: number): number {
  let i = 0;
  while (i < NECKS.length - 2 && x > NECKS[i + 1][0]) i++;
  const [x0, y0] = NECKS[i];
  const [x1, y1] = NECKS[i + 1];
  const t = Math.min(1, Math.max(0, (x - x0) / (x1 - x0)));
  return WATER_Y + y0 + ((y1 - y0) * (1 - Math.cos(Math.PI * t))) / 2;
}

function addMatagarupBridge(batch: StaticBatch) {
  const { x: cx, z: cz } = BRIDGE;
  const half = NECKS[NECKS.length - 1][0];
  const black = 0x1b2029;
  // Same wave slid sideways in opposite directions, so the strands cross at every crest and dip and
  // swap which one is on the outside, which reads as interlocking necks.
  const strands = [
    { color: WHITE, shift: -4.2, z: cz + 4.5 },
    { color: black, shift: 4.2, z: cz - 4.5 },
  ];

  const steps = 132;
  for (const { color, shift, z } of strands) {
    const path = Array.from({ length: steps + 1 }, (_, i): Point => {
      const x = -half + (2 * half * i) / steps;
      return [cx + x + shift, neckHeight(x), z];
    });
    batch.add(sweep(path, (i) => {
      const lift = (path[i][1] - WATER_Y) / 60;
      return [2.7 - lift * 0.8, 2];
    }), color);

    for (let x = -half + 6; x < half; x += 6.5) {
      const h = neckHeight(x) - DECK_Y;
      if (h > 4) batch.box(0.45, h, 0.45, 0xeef2f5, cx + x + shift, DECK_Y + h / 2, z);
    }
  }

  // Swan heads: each strand's beak carries on past the top of the tall arch.
  for (const { color, shift, z } of strands) {
    const dir = -Math.sign(shift);
    const top = WATER_Y + NECKS[3][1];
    const beak: Point[] = [
      [cx + shift, top, z],
      [cx + shift + dir * 6, top + 1.2, z],
      [cx + shift + dir * 11, top + 4.2, z],
      [cx + shift + dir * 17, top + 8, z],
    ];
    batch.add(sweep(beak, (i) => [1.9 - i * 0.45, 1.6 - i * 0.35]), color);
  }

  batch.box(half * 2 + 8, 1.5, 7, 0x77818c, cx, DECK_Y, cz);
  batch.box(half * 2 + 8, 0.5, 7.4, 0xdfe4e8, cx, DECK_Y + 1, cz);
  // Approaches turn back from both ends to meet the bank.
  const run = cz - (CREST_Z + 24);
  for (const side of [-1, 1]) {
    batch.box(7, 1.5, run + 3.5, 0x77818c, cx + side * (half + 4), DECK_Y, cz - run / 2);
  }
  for (const x of [NECKS[2][0], NECKS[4][0]]) batch.box(16, 2.6, 15, 0xb9bfc4, cx + x, WATER_Y + 0.6, cz);
}

// --- Near bank: low suburbs east, west and south of the plaza ------------------------------

function addNearSuburbs(batch: StaticBatch) {
  const rand = mulberry32(29);
  let placed = 0;
  while (placed < 280) {
    const a = rand() * Math.PI * 2;
    const r = 105 + Math.pow(rand(), 0.8) * 900;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    // The river starts at z = -44 and the playable blocks run down the middle.
    if (z < -30 || (Math.abs(x) < 135 && z < 180)) continue;
    const pick = rand();
    if (pick < 0.46) house(batch, x, 0, z, rand);
    else if (pick < 0.93) gumTree(batch, x, 0, z, 0.9 + rand() * 0.7, rand);
    else if (pick < 0.97) pine(batch, x, 0, z, 0.9 + rand() * 0.5);
    else tower(batch, x, z, 18 + rand() * 12, 18 + rand() * 12, 18 + rand() * 20, 0xe2d8c6, 0x4f7290, 6);
    placed++;
  }
}
