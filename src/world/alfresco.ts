import * as THREE from 'three';
import { addCircle, addObstacle, pointOn, segBox, slab, type Ctx } from './level';

const C = {
  paver: 0xe6cb9f,
  paverB: 0xdcbd8d,
  grout: 0xb49a73,
  timber: 0xa8652f,
  timberLight: 0xbb763a,
  timberDark: 0x7b461f,
  stainless: 0xc3cad1,
  stainlessDark: 0x8b939b,
  hotplate: 0x33373c,
  black: 0x1e2126,
  gas: 0x2f8f5b,
  sausage: 0xa4452c,
  shell: 0x2796ee,
  shellDark: 0x1c74c4,
  sand: 0xf3dc9f,
  bucket: 0xe04438,
  spade: 0xf5c518,
};

/** Over-bright, so white still reads white on faces the sun misses, such as the ceiling. */
const WHITE = new THREE.Color(1.35, 1.35, 1.36);
const WHITE_SHADE = new THREE.Color(2.8, 3.05, 3.6);
const ROOF_RIB = new THREE.Color(0.72, 0.75, 0.8);

const ROOF = { x0: 0, x1: 12, z0: 1, z1: 11, eaves: 3.4, ridge: 4.8, overhang: 0.35 };
/** Centre line of the table and barbecue, running east from the lane. */
const AXIS_Z = 6;

/** A backyard patio: gabled white roof, timber table and benches, flat-top barbecue, clam-shell sandpit. */
export function alfresco(ctx: Ctx) {
  paving(ctx, -1, 16, -0.5, 12.5);
  roof(ctx);
  table(ctx, 2.8, 7.4);
  barbecue(ctx, 9.4, 11.8);
  sandpit(ctx, 14.1, 8.8);
}

function paving(ctx: Ctx, x0: number, x1: number, z0: number, z1: number) {
  slab(ctx, x0, x1, z0, z1, C.grout, 0.012);
  for (let x = x0; x < x1; x += 1) {
    for (let z = z0; z < z1; z += 1) {
      slab(ctx, x + 0.03, x + 0.97, z + 0.03, z + 0.97, (x - x0 + z - z0) % 2 ? C.paver : C.paverB, 0.026);
    }
  }
}

function roof(ctx: Ctx) {
  const { x0, x1, z0, z1, eaves, ridge, overhang } = ROOF;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const half = (z1 - z0) / 2;
  const pitch = Math.atan2(ridge - eaves, half);
  const slope = (half + overhang) / Math.cos(pitch);
  const length = x1 - x0 + overhang * 2;

  for (const x of [x0, cx, x1]) {
    for (const z of [z0, z1]) {
      ctx.solid.box(0.14, eaves, 0.14, WHITE, x, eaves / 2, z);
      ctx.solid.box(0.3, 0.08, 0.3, C.stainlessDark, x, 0.04, z);
      addCircle(ctx, x, z, 0.1, eaves);
    }
  }
  for (const z of [z0, z1]) ctx.solid.box(x1 - x0 + 0.2, 0.2, 0.16, WHITE, cx, eaves, z);

  for (const side of [-1, 1]) {
    // `side` -1 is the north slope, which rises toward +Z.
    const roll = side * pitch;
    const midZ = cz + side * ((half + overhang) / 2);
    const midY = ridge - ((half + overhang) / 2) * Math.tan(pitch) + 0.14;
    ctx.solid.box(length, 0.06, slope, WHITE, cx, midY, midZ, 0, roll);
    ctx.solid.box(length - 0.1, 0.03, slope - 0.05, WHITE_SHADE, cx, midY - 0.06, midZ, 0, roll);
    for (let x = x0; x <= x1 + 0.01; x += 1.5) ctx.solid.box(0.07, 0.05, slope, ROOF_RIB, x, midY + 0.05, midZ, 0, roll);
    for (const x of [x0, cx, x1]) {
      ctx.solid.box(0.12, 0.14, half / Math.cos(pitch), WHITE, x, (eaves + ridge) / 2, cz + side * (half / 2), 0, roll);
    }
  }
  ctx.solid.box(length, 0.12, 0.3, WHITE, cx, ridge + 0.18, cz);
  // Gable ends stay open: just a tie beam and a king post.
  for (const x of [x0, x1]) {
    ctx.solid.box(0.12, 0.14, z1 - z0, WHITE, x, eaves, cz);
    ctx.solid.box(0.1, ridge - eaves, 0.1, WHITE, x, (eaves + ridge) / 2, cz);
  }
}

function table(ctx: Ctx, x0: number, x1: number) {
  const top = 0.75;
  const o = addObstacle(ctx, 'table', x0, AXIS_Z, x1, AXIS_Z, 0.55, top);
  for (let i = 0; i < 4; i++) {
    segBox(ctx, o, 0.26, 0.09, top - 0.09, i % 2 ? C.timber : C.timberLight, -0.41 + i * 0.275);
  }
  for (const t of [0.5, o.len - 0.5]) {
    const [x, z] = pointOn(o, t);
    ctx.solid.box(0.16, top - 0.09, 0.62, C.timberDark, x, (top - 0.09) / 2, z);
    ctx.solid.box(0.22, 0.09, 0.96, C.timberDark, x, 0.05, z);
  }
  segBox(ctx, o, 0.1, 0.1, 0.26, C.timberDark, 0, 0, 1);

  for (const offset of [-1.15, 1.15]) {
    const seat = addObstacle(ctx, 'bench', x0 + 0.2, AXIS_Z + offset, x1 - 0.2, AXIS_Z + offset, 0.2, 0.45);
    segBox(ctx, seat, 0.4, 0.09, 0.36, C.timber);
    for (const t of [0.4, seat.len - 0.4]) {
      const [x, z] = pointOn(seat, t);
      ctx.solid.box(0.14, 0.36, 0.32, C.timberDark, x, 0.18, z);
    }
  }
}

/** Stainless trolley barbecue with a flat hotplate, side shelves, its hood swung back and a gas bottle. */
function barbecue(ctx: Ctx, x0: number, x1: number) {
  const top = 0.9;
  const o = addObstacle(ctx, 'bbq', x0, AXIS_Z, x1, AXIS_Z, 0.34, top);
  const cx = (x0 + x1) / 2;
  const shelf = 0.5;
  const body = o.len - shelf * 2;

  ctx.solid.box(body, 0.58, 0.64, C.stainless, cx, 0.47, AXIS_Z);
  ctx.solid.box(body + 0.04, 0.12, 0.7, C.stainlessDark, cx, 0.8, AXIS_Z);
  ctx.solid.box(body - 0.12, 0.04, 0.56, C.hotplate, cx, top - 0.02, AXIS_Z);
  ctx.solid.box(0.03, 0.46, 0.02, C.black, cx, 0.45, AXIS_Z + 0.33);
  for (const side of [-1, 1]) {
    ctx.solid.box(0.05, 0.22, 0.04, C.black, cx + side * 0.1, 0.48, AXIS_Z + 0.34);
    for (const k of [0.25, 0.55]) ctx.solid.box(0.09, 0.08, 0.06, C.black, cx + side * k, 0.8, AXIS_Z + 0.37);
    for (const z of [-0.24, 0.24]) ctx.solid.box(0.18, 0.18, 0.09, C.black, cx + side * (body / 2 - 0.12), 0.09, AXIS_Z + z);
    const sx = cx + side * (body / 2 + shelf / 2);
    ctx.solid.box(shelf, 0.07, 0.6, C.stainless, sx, top - 0.035, AXIS_Z);
    ctx.solid.box(0.06, 0.06, 0.5, C.black, cx + side * (o.len / 2 - 0.02), top - 0.12, AXIS_Z);
  }
  for (let i = 0; i < 4; i++) ctx.solid.box(0.07, 0.035, 0.24, C.sausage, cx - 0.3 + i * 0.13, top + 0.012, AXIS_Z + 0.1);

  // Hood: a half drum tipped back behind the plate.
  const hood = new THREE.CylinderGeometry(0.29, 0.29, body, 10, 1, false, 0, Math.PI);
  hood.rotateZ(Math.PI / 2);
  ctx.solid.add(hood, C.stainless, cx, 1.12, AXIS_Z - 0.53, -1.25);
  ctx.solid.box(body, 0.03, 0.58, C.stainlessDark, cx, 1.12, AXIS_Z - 0.53, 0, -1.25);
  ctx.solid.box(body - 0.16, 0.02, 0.44, C.hotplate, cx, 1.13, AXIS_Z - 0.505, 0, -1.25);
  ctx.solid.box(body * 0.7, 0.05, 0.05, C.black, cx, 1.41, AXIS_Z - 0.8);

  const gasX = x1 - 0.26;
  ctx.solid.add(new THREE.CylinderGeometry(0.19, 0.19, 0.48, 10), C.gas, gasX, 0.3, AXIS_Z);
  ctx.solid.add(new THREE.CylinderGeometry(0.1, 0.19, 0.1, 10), C.gas, gasX, 0.59, AXIS_Z);
  ctx.solid.add(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 8), C.stainless, gasX, 0.69, AXIS_Z);
}

/** Scalloped fan outline: hinge at the origin, opening toward +Y of the shape (south once laid flat). */
function shellOutline(radius: number, hinge: number): THREE.Vector2[] {
  const spread = 1.2;
  const scallops = 5;
  const steps = scallops * 6;
  const points = [new THREE.Vector2(-hinge, 0)];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const a = -spread + u * spread * 2;
    const r = radius * (0.88 + 0.12 * Math.abs(Math.sin(u * Math.PI * scallops)));
    points.push(new THREE.Vector2(Math.sin(a) * r, Math.cos(a) * r));
  }
  points.push(new THREE.Vector2(hinge, 0));
  return points;
}

/** A flat slab of the given outline, from height `y` up by `height`. Shape +Y becomes world +Z. */
function slabOf(ctx: Ctx, shape: THREE.Shape, height: number, color: number, x: number, y: number, z: number) {
  const geo = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
  geo.rotateX(Math.PI / 2);
  ctx.solid.add(geo, color, x, y + height, z);
}

function sandpit(ctx: Ctx, x: number, z: number) {
  const radius = 1.85;
  const back = z - 0.9;
  const outer = shellOutline(radius, 0.3);
  const inner = shellOutline(radius - 0.22, 0.2).map((p) => new THREE.Vector2(p.x, p.y + 0.1));

  slabOf(ctx, new THREE.Shape(outer), 0.07, C.shellDark, x, 0.02, back);
  const rim = new THREE.Shape(outer);
  rim.holes.push(new THREE.Path([...inner].reverse()));
  slabOf(ctx, rim, 0.22, C.shell, x, 0.06, back);
  slabOf(ctx, new THREE.Shape(inner), 0.09, C.sand, x, 0.07, back);
  // The hinge and its two little ears, as on a scallop shell.
  ctx.solid.box(0.72, 0.24, 0.26, C.shell, x, 0.16, back - 0.07);
  for (const side of [-1, 1]) ctx.solid.box(0.34, 0.2, 0.3, C.shellDark, x + side * 0.46, 0.14, back + 0.02, side * 0.35);
  // Ribs fanning from the hinge to the dips between the scallops, showing through the sand.
  for (const a of [-0.72, -0.24, 0.24, 0.72]) {
    ctx.solid.box(0.06, 0.03, radius - 0.55, C.shell, x + Math.sin(a) * 0.62, 0.165, back + Math.cos(a) * 0.62, a);
  }

  const bucket = new THREE.CylinderGeometry(0.17, 0.12, 0.28, 10);
  ctx.solid.add(bucket, C.bucket, x + 0.55, 0.3, back + 1.05);
  ctx.solid.add(new THREE.ConeGeometry(0.2, 0.22, 8), C.sand, x - 0.1, 0.25, back + 1.3);
  ctx.solid.box(0.16, 0.04, 0.22, C.spade, x - 0.55, 0.19, back + 0.95, 0.6);
  ctx.solid.box(0.05, 0.04, 0.32, C.spade, x - 0.69, 0.22, back + 0.73, 0.6);
  addCircle(ctx, x + 0.55, back + 1.05, 0.2, 0.3);
}
