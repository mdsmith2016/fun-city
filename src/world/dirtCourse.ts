import * as THREE from 'three';
import { StaticBatch } from '../utils/batch';
import { mulberry32 } from '../utils/lowpoly';
import { clamp, lerp, smoothstep } from '../utils/math';
import type { CircleCollider } from './types';

/**
 * Skate Cousins' dirt-bike course. The dirt is a heightfield on a grid: the mesh and `height` read the same
 * triangles, so what you ride is exactly what you see. Everything here is in block-local coordinates except
 * what `buildDirtCourse` hands back.
 */
export interface DirtCourse {
  /** Art in block-local coordinates: add it to the block's group. */
  group: THREE.Group;
  /** Colliders in world coordinates. */
  circles: CircleCollider[];
  /** Ground height at a world position; 0 everywhere off the course. */
  height: (x: number, z: number) => number;
}

/** The course's patch of the block. The ground is 0 on and beyond its edge. */
const SITE = { minX: -58, maxX: -27, minZ: -40, maxZ: 12 };
const CELL = 0.5;
const COLS = (SITE.maxX - SITE.minX) / CELL;
const ROWS = (SITE.maxZ - SITE.minZ) / CELL;

// The loop is a stadium: two straights joined by half circles.
const MID_X = -42.5;
const TURN_R = 7.5;
const NORTH_Z = -27.5;
const SOUTH_Z = -1;
const EAST_X = MID_X + TURN_R;
const WEST_X = MID_X - TURN_R;
const HALF_TRACK = 2.2;

const TABLE_FOOT_Z = -10;
const ROLLERS_Z = -25;
const DOUBLE_Z = -10.5;
const GATE_Z = -4;

/** Signed distance from the loop's centreline, positive towards the outside. */
const offTrack = (x: number, z: number) => Math.hypot(x - MID_X, z - clamp(z, NORTH_Z, SOUTH_Z)) - TURN_R;

/** 1 across the crown of a mound, easing to 0 over `fall` metres either side. */
const shoulder = (off: number, crown: number, fall: number) => 1 - smoothstep((Math.abs(off) - crown) / fall);

/** A jump face: eases in at the foot and is still climbing at the lip, which is what throws the rider. */
const kicker = (u: number) => Math.pow(u, 1.6);

/** East straight, ridden northwards. */
function tabletop(x: number, z: number): number {
  const s = TABLE_FOOT_Z - z;
  if (s <= 0 || s >= 10.5) return 0;
  const profile = s < 3 ? kicker(s / 3) : s < 7 ? 1 : 1 - smoothstep((s - 7) / 3.5);
  return 0.95 * profile * shoulder(x - EAST_X, 1.7, 2.2);
}

/** West straight, ridden southwards: three rollers, then a small double. */
function rollers(x: number, z: number): number {
  const s = z - ROLLERS_Z;
  if (s <= 0 || s >= 12) return 0;
  return 0.16 * (1 - Math.cos((s / 4) * Math.PI * 2)) * shoulder(x - WEST_X, 1.8, 1.2);
}

function double(x: number, z: number): number {
  const s = z - DOUBLE_Z;
  if (s <= 0 || s >= 8) return 0;
  const profile =
    s < 2 ? 0.6 * kicker(s / 2)
    : s < 3.4 ? lerp(0.6, 0.12, smoothstep((s - 2) / 1.4))
    : s < 5 ? lerp(0.12, 0.55, smoothstep((s - 3.4) / 1.6))
    : 0.55 * (1 - smoothstep((s - 5) / 3));
  return profile * shoulder(x - WEST_X, 1.7, 1.7);
}

/** The banked north turn. */
function berm(x: number, z: number): number {
  if (z >= NORTH_Z) return 0;
  const angle = Math.atan2(NORTH_Z - z, x - MID_X);
  const r = Math.hypot(x - MID_X, z - NORTH_Z);
  const across = r < 9.8 ? smoothstep((r - 7) / 2.8) : 1 - smoothstep((r - 9.8) / 2.2);
  return 0.9 * across * smoothstep(angle / 0.7) * smoothstep((Math.PI - angle) / 0.7);
}

const design = (x: number, z: number) => Math.max(tabletop(x, z), rollers(x, z), double(x, z), berm(x, z));

function sampleGrid(): (x: number, z: number) => number {
  const grid = new Float64Array((COLS + 1) * (ROWS + 1));
  for (let j = 1; j < ROWS; j++) {
    for (let i = 1; i < COLS; i++) {
      grid[j * (COLS + 1) + i] = design(SITE.minX + i * CELL, SITE.minZ + j * CELL);
    }
  }
  const at = (i: number, j: number) => grid[j * (COLS + 1) + i];
  return (x, z) => {
    const u = (x - SITE.minX) / CELL;
    const v = (z - SITE.minZ) / CELL;
    if (!(u > 0 && u < COLS && v > 0 && v < ROWS)) return 0;
    const i = Math.floor(u);
    const j = Math.floor(v);
    const fx = u - i;
    const fz = v - j;
    // Each cell is two triangles split from its (0,0) corner to its (1,1) corner, as drawn by buildDirt.
    return fx > fz
      ? at(i, j) + (at(i + 1, j) - at(i, j)) * fx + (at(i + 1, j + 1) - at(i + 1, j)) * fz
      : at(i, j) + (at(i + 1, j + 1) - at(i, j + 1)) * fx + (at(i, j + 1) - at(i, j)) * fz;
  };
}

// --- dirt ---------------------------------------------------------------------

const DIRT = 0x9c6a40;
const RUT = 0x74492b;
const LOOSE = 0xb0845a;
/** Off the track, dirt thinner than this is left off so the mounds get a clean edge. */
const VERGE = 0.012;

/** Bands across the track, by distance from the centreline. Each is cut cleanly out of the heightfield. */
const BANDS: ReadonlyArray<{ from: number; to: number; color: number }> = [
  { from: -Infinity, to: -HALF_TRACK, color: LOOSE },
  { from: -HALF_TRACK, to: -0.95, color: DIRT },
  { from: -0.95, to: -0.65, color: RUT },
  { from: -0.65, to: 0.45, color: DIRT },
  { from: 0.45, to: 0.75, color: RUT },
  { from: 0.75, to: 1.35, color: DIRT },
  { from: 1.35, to: 1.5, color: RUT },
  { from: 1.5, to: HALF_TRACK, color: DIRT },
  { from: HALF_TRACK, to: Infinity, color: LOOSE },
];

interface Vertex {
  x: number;
  y: number;
  z: number;
  off: number;
}

/** Keep the part of a convex polygon where `side` is positive. */
function clip(poly: Vertex[], side: (v: Vertex) => number): Vertex[] {
  const out: Vertex[] = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length];
    const sa = side(a);
    const sb = side(b);
    if (sa >= 0) out.push(a);
    if (sa >= 0 !== sb >= 0) {
      const t = sa / (sa - sb);
      out.push({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t), off: lerp(a.off, b.off, t) });
    }
  });
  return out;
}

function buildDirt(height: (x: number, z: number) => number): THREE.Mesh {
  const positions = new Map<number, number[]>([DIRT, RUT, LOOSE].map((c) => [c, []]));
  const vertex = (i: number, j: number): Vertex => {
    const x = SITE.minX + i * CELL;
    const z = SITE.minZ + j * CELL;
    return { x, y: height(x, z), z, off: offTrack(x, z) };
  };
  const emit = (triangle: Vertex[]) => {
    for (const band of BANDS) {
      let poly = clip(clip(triangle, (v) => v.off - band.from), (v) => band.to - v.off);
      // Flat ground is only dirt on the track itself; off it the paving shows.
      if (band.color === LOOSE) poly = clip(poly, (v) => v.y - VERGE);
      const out = positions.get(band.color)!;
      for (let k = 1; k + 1 < poly.length; k++) {
        for (const v of [poly[0], poly[k], poly[k + 1]]) out.push(v.x, v.y, v.z);
      }
    }
  };
  for (let j = 0; j < ROWS; j++) {
    for (let i = 0; i < COLS; i++) {
      emit([vertex(i, j), vertex(i, j + 1), vertex(i + 1, j + 1)]);
      emit([vertex(i, j), vertex(i + 1, j + 1), vertex(i + 1, j)]);
    }
  }

  const batch = new StaticBatch();
  const rand = mulberry32(7);
  const shade = new THREE.Color();
  for (const [color, list] of positions) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(list, 3));
    geo.computeVertexNormals();
    // Crests catch a little more light, which makes the jumps and banking readable from the saddle.
    batch.add(geo, (_x, y) => shade.set(color).multiplyScalar(0.92 + rand() * 0.1 + y * 0.22));
    geo.dispose();
  }
  // Start line.
  batch.box(HALF_TRACK * 2, 0.01, 0.25, 0xeeeeea, EAST_X, 0.008, GATE_Z);

  const mesh = batch.build({ receive: true });
  // Flat dirt lies in the same plane as the paving; bias it forward instead of raising it off the height it's ridden at.
  const material = (mesh.material as THREE.Material).clone();
  material.polygonOffset = true;
  material.polygonOffsetFactor = -2;
  material.polygonOffsetUnits = -2;
  mesh.material = material;
  return mesh;
}

// --- props ----------------------------------------------------------------------

const TYRE = new THREE.CylinderGeometry(1, 1, 1, 10);
const PENNANT = new THREE.ConeGeometry(0.16, 0.44, 3);

const C = {
  tyre: 0x25272c,
  hole: 0x0e0f12,
  paint: 0xeeeeea,
  straw: 0xdcb64e,
  twine: 0x8f6f2a,
  post: 0x3a4048,
  black: 0x1b1c20,
  red: 0xd7372f,
  yellow: 0xffc928,
  blue: 0x2f74d0,
  steel: 0x9aa1a9,
};

interface Props {
  batch: StaticBatch;
  /** Block-local; shifted into world space on the way out. */
  circles: CircleCollider[];
  height: (x: number, z: number) => number;
}

function tyreStack({ batch, circles, height }: Props, x: number, z: number, painted = false): void {
  const y = height(x, z);
  for (let i = 0; i < 3; i++) {
    const color = painted && i === 2 ? C.paint : C.tyre;
    batch.add(TYRE, color, x, y + 0.11 + i * 0.22, z, 0, i * 0.3, 0, 0.42, 0.2, 0.42);
  }
  batch.add(TYRE, C.hole, x, y + 0.66, z, 0, 0, 0, 0.2, 0.02, 0.2);
  circles.push({ x, z, r: 0.42, height: 0.66 });
}

/** `yaw` 0 lays the bale's length along x. */
function hayBale({ batch, circles, height }: Props, x: number, z: number, yaw = 0): void {
  const y = height(x, z);
  const dx = Math.cos(yaw);
  const dz = -Math.sin(yaw);
  batch.box(1.15, 0.52, 0.56, C.straw, x, y + 0.26, z, yaw);
  for (const end of [-0.3, 0.3]) {
    batch.box(0.07, 0.54, 0.58, C.twine, x + dx * end, y + 0.27, z + dz * end, yaw);
    // Two circles cover the oblong better than one.
    circles.push({ x: x + dx * end * 0.9, z: z + dz * end * 0.9, r: 0.3, height: 0.52 });
  }
}

/** Small pennant on a thin pole. No collider: you ride straight through. */
function flag({ batch, height }: Props, x: number, z: number, color: number): void {
  const y = height(x, z);
  batch.box(0.045, 1.15, 0.045, C.paint, x, y + 0.575, z);
  batch.add(PENNANT, color, x + 0.22, y + 1.0, z, 0, 0, -Math.PI / 2, 1, 1, 0.12);
}

/** Two posts and a chequered banner, high enough for riders and the camera to pass under. */
function startGate({ batch, circles, height }: Props): void {
  const span = HALF_TRACK + 0.55;
  for (const side of [-1, 1]) {
    const x = EAST_X + side * span;
    batch.box(0.16, 2.85, 0.16, C.post, x, height(x, GATE_Z) + 1.425, GATE_Z);
    circles.push({ x, z: GATE_Z, r: 0.14, height: 2.85 });
  }
  const columns = 18;
  const w = (span * 2) / columns;
  for (let i = 0; i < columns; i++) {
    for (let j = 0; j < 2; j++) {
      batch.box(w, 0.16, 0.06, (i + j) % 2 ? C.black : C.paint, EAST_X - span + (i + 0.5) * w, 2.6 + j * 0.16, GATE_Z);
    }
  }
}

/** A parked bike on its stand, nose towards `yaw` (0 = +z). */
function dirtBike({ batch, circles, height }: Props, x: number, z: number, yaw: number): void {
  const y = height(x, z);
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  /** A box at `along` metres towards the nose and `across` metres to the bike's left. */
  const part = (w: number, h: number, d: number, color: number, across: number, up: number, along: number, pitch = 0) =>
    batch.box(w, h, d, color, x + fz * across + fx * along, y + up, z - fx * across + fz * along, yaw, pitch);
  for (const along of [-0.55, 0.58]) {
    batch.add(TYRE, C.black, x + fx * along, y + 0.3, z + fz * along, 0, yaw, Math.PI / 2, 0.3, 0.13, 0.3);
    batch.add(TYRE, C.steel, x + fx * along, y + 0.3, z + fz * along, 0, yaw, Math.PI / 2, 0.11, 0.15, 0.11);
    part(0.15, 0.04, 0.44, C.red, 0, 0.66, along * 1.04, along < 0 ? 0.16 : -0.14);
  }
  for (const across of [-0.09, 0.09]) part(0.05, 0.72, 0.05, C.steel, across, 0.6, 0.46, -0.42);
  part(0.2, 0.22, 0.4, C.post, 0, 0.42, 0.04);
  part(0.08, 0.08, 0.62, C.post, 0, 0.42, -0.28, -0.2);
  part(0.26, 0.2, 0.36, C.red, 0, 0.7, 0.14);
  part(0.18, 0.09, 0.58, C.black, 0, 0.74, -0.28, -0.05);
  part(0.24, 0.2, 0.22, C.paint, 0, 0.66, -0.34);
  part(0.2, 0.22, 0.05, C.yellow, 0, 0.9, 0.34, -0.3);
  part(0.62, 0.045, 0.045, C.black, 0, 1.0, 0.27);
  part(0.07, 0.07, 0.5, C.steel, -0.15, 0.46, -0.42, 0.18);
  part(0.04, 0.4, 0.04, C.post, 0.2, 0.19, -0.12);
  circles.push({ x, z, r: 0.6, height: 1.0 });
}

function buildProps(props: Props): void {
  // Kept well apart, and clear of the racing line, so no two can pinch a rider between them.
  for (const z of [1.5, -7, -23.5]) hayBale(props, EAST_X + 3.4, z, Math.PI / 2);
  for (const z of [-21, -13, -1]) hayBale(props, WEST_X - 3.4, z, Math.PI / 2);
  hayBale(props, MID_X, 3);
  for (const z of [-7.5, -23.5]) tyreStack(props, EAST_X - 3.4, z, true);
  for (const z of [-19, -11]) tyreStack(props, WEST_X + 3.4, z);
  for (const z of [-9, -20]) tyreStack(props, MID_X, z, true);

  const ring = (cz: number, r: number, degrees: number) => {
    const a = (degrees * Math.PI) / 180;
    return [MID_X + Math.cos(a) * r, cz + Math.sin(a) * r] as const;
  };
  // On the crest of the berm, and round the outside of the south turn.
  [30, 60, 90, 120, 150].forEach((deg, i) => tyreStack(props, ...ring(NORTH_Z, 10.3, -deg), i % 2 === 0));
  for (const deg of [35, 90, 145]) tyreStack(props, ...ring(SOUTH_Z, TURN_R + 3.3, deg), true);
  for (const deg of [62, 118]) hayBale(props, ...ring(SOUTH_Z, TURN_R + 3.3, deg), ((90 - deg) * Math.PI) / 180);

  startGate(props);
  for (const side of [-2.5, 2.5]) {
    flag(props, EAST_X + side, TABLE_FOOT_Z - 3, C.red);
    flag(props, WEST_X + side, DOUBLE_Z + 2, C.yellow);
  }
  for (const z of [NORTH_Z, SOUTH_Z]) flag(props, MID_X, z, C.blue);
  dirtBike(props, -29.4, -0.6, -0.5);
}

export function buildDirtCourse(dz: number): DirtCourse {
  const local = sampleGrid();
  const props: Props = { batch: new StaticBatch(), circles: [], height: local };
  buildProps(props);

  const group = new THREE.Group();
  group.add(buildDirt(local), props.batch.build({ cast: true, receive: true }));
  return {
    group,
    circles: props.circles.map((c) => ({ ...c, z: c.z + dz })),
    height: (x, z) => local(x, z - dz),
  };
}
