import * as THREE from 'three';
import { addObstacle, pointOn, segBox, slab, yawForDir, type Ctx } from './level';
import type { Obstacle } from './types';

const C = {
  apron: 0xf5c518,
  carpet: 0xd8382f,
  mat: 0x1f6fd6,
  matSeam: 0x124f9e,
  matTrim: 0xf4f6f8,
  leather: 0x7d4426,
  leatherTop: 0xc4844c,
  chrome: 0xd4dae0,
  frame: 0x2c4a7c,
  barWood: 0xe0aa63,
  beam: 0xc9955a,
  suede: 0xf0d3a4,
  rubber: 0x22262c,
};

/**
 * Gymnastics hall floor with its apparatus in three east-west lines, each with a run-up from the lane:
 * vaulting horse then crash mat, parallel bars, balance beam then crash mat.
 * The crash mats sit a little south of their lines so a rider who rolls into one glances off instead of stopping.
 */
export function gymnastics(ctx: Ctx) {
  slab(ctx, -3, 18.5, -38.5, -13, C.apron, 0.012);
  slab(ctx, -2.2, 17.7, -37.7, -13.8, C.carpet, 0.024);

  vaultingHorse(ctx, 3, -33, 5.8, -33);
  landingMat(ctx, 2.2, 6.6, -34.3, -31.7);
  springboard(ctx, 1.2, -31.4);
  crashMat(ctx, 10.4, -32.2, 13.8, -32.2);

  parallelBars(ctx, 2, -25.5, 8, -25.5);
  landingMat(ctx, 1, 9, -27, -24);

  balanceBeam(ctx, -1, -18, 7, -18);
  landingMat(ctx, -2, 8, -19.4, -16.6);
  crashMat(ctx, 12, -17.2, 15.4, -17.2);
}

/** A thin floor mat, ridden over, split into panels. */
function landingMat(ctx: Ctx, x0: number, x1: number, z0: number, z1: number) {
  slab(ctx, x0, x1, z0, z1, C.mat, 0.045);
  for (let x = x0 + 2; x < x1 - 0.5; x += 2) slab(ctx, x - 0.04, x + 0.04, z0, z1, C.matSeam, 0.052);
}

/** Two thick stacked mats: something to land a slide on. */
function crashMat(ctx: Ctx, ax: number, az: number, bx: number, bz: number) {
  const o = addObstacle(ctx, 'mat', ax, az, bx, bz, 0.8, 0.55);
  segBox(ctx, o, 1.6, 0.26, 0, C.mat);
  segBox(ctx, o, 1.52, 0.04, 0.26, C.matTrim, 0, 0, 0.08);
  segBox(ctx, o, 1.6, 0.25, 0.3, C.mat);
  const yaw = yawForDir(o.dx, o.dz);
  for (const t of [0.8, o.len - 0.8]) {
    for (const side of [-1, 1]) {
      const [x, z] = pointOn(o, t, side * 0.815);
      ctx.solid.box(0.5, 0.07, 0.03, C.matTrim, x, 0.42, z, yaw);
    }
  }
}

/** The classic leather horse: a rounded, eight-sided barrel with a padded top on four splayed legs. */
function vaultingHorse(ctx: Ctx, ax: number, az: number, bx: number, bz: number) {
  const top = 0.95;
  const o = addObstacle(ctx, 'vault', ax, az, bx, bz, 0.3, top);
  const yaw = yawForDir(o.dx, o.dz);
  const radius = 0.32;
  // Height of a flat face above the barrel's axis, so the top face sits at `top`.
  const y = top - radius * Math.cos(Math.PI / 8);
  const end = 0.24;
  const along = (geo: THREE.BufferGeometry, color: number, t: number) => {
    const [x, z] = pointOn(o, t);
    ctx.solid.add(geo, color, x, y, z, 0, yaw, -Math.PI / 2);
  };
  const drum = (r0: number, r1: number, len: number) =>
    new THREE.CylinderGeometry(r1, r0, len, 8, 1, false, Math.PI / 8);
  along(drum(radius, radius, o.len - end * 2), C.leather, o.len / 2);
  along(drum(radius * 0.62, radius, end), C.leather, o.len - end / 2);
  along(drum(radius, radius * 0.62, end), C.leather, end / 2);
  for (const t of [end + 0.12, o.len - end - 0.12]) along(drum(radius + 0.012, radius + 0.012, 0.1), C.suede, t);
  segBox(ctx, o, 0.27, 0.03, top - 0.022, C.leatherTop, 0, 0, end * 2 + 0.5);
  const splay = 0.3;
  for (const t of [0.5, o.len - 0.5]) {
    for (const side of [-1, 1]) {
      const [x, z] = pointOn(o, t, side * 0.3);
      ctx.solid.box(0.12, 0.54, 0.12, C.chrome, x, 0.26, z, yaw, -side * splay);
      const [fx, fz] = pointOn(o, t, side * 0.39);
      ctx.solid.box(0.24, 0.06, 0.24, C.rubber, fx, 0.06, fz, yaw);
    }
    const [x, z] = pointOn(o, t);
    ctx.solid.box(0.08, 0.08, 0.6, C.chrome, x, 0.24, z, yaw);
  }
}

function parallelBars(ctx: Ctx, ax: number, az: number, bx: number, bz: number) {
  const gap = 0.44;
  const top = 0.85;
  const len = Math.hypot(bx - ax, bz - az);
  const nx = (-(bz - az) / len) * gap;
  const nz = ((bx - ax) / len) * gap;
  let bar!: Obstacle;
  for (const side of [-1, 1]) {
    bar = addObstacle(ctx, 'rail', ax + nx * side, az + nz * side, bx + nx * side, bz + nz * side, 0.05, top);
    segBox(ctx, bar, 0.11, 0.1, top - 0.1, C.barWood);
    const yaw = yawForDir(bar.dx, bar.dz);
    for (const t of [0.9, bar.len - 0.9]) {
      const [x, z] = pointOn(bar, t);
      ctx.solid.box(0.1, top - 0.1, 0.1, C.chrome, x, (top - 0.1) / 2, z, yaw);
      ctx.solid.box(0.16, 0.16, 0.16, C.frame, x, 0.36, z, yaw);
      const [lx, lz] = pointOn(bar, t, side * 0.22);
      ctx.solid.box(0.07, 0.07, 0.5, C.frame, lx, 0.1, lz, yaw);
    }
  }
  // Floor frame under both bars, drawn about the centre line.
  const mid: Obstacle = { ...bar, ax, az, bx, bz };
  const yaw = yawForDir(mid.dx, mid.dz);
  for (const side of [-1, 1]) segBox(ctx, mid, 0.14, 0.08, 0.02, C.frame, side * (gap + 0.44), 0, 1);
  for (const t of [0.9, mid.len - 0.9]) {
    const [x, z] = pointOn(mid, t);
    ctx.solid.box(0.14, 0.08, (gap + 0.5) * 2, C.frame, x, 0.06, z, yaw);
  }
}

function balanceBeam(ctx: Ctx, ax: number, az: number, bx: number, bz: number) {
  const top = 0.65;
  const o = addObstacle(ctx, 'beam', ax, az, bx, bz, 0.08, top);
  segBox(ctx, o, 0.16, 0.14, top - 0.17, C.beam);
  segBox(ctx, o, 0.14, 0.03, top - 0.03, C.suede);
  const yaw = yawForDir(o.dx, o.dz);
  for (const t of [0.7, o.len - 0.7]) {
    for (const side of [-1, 1]) {
      const [x, z] = pointOn(o, t, side * 0.17);
      ctx.solid.box(0.13, 0.56, 0.1, C.frame, x, 0.26, z, yaw, -side * 0.55);
    }
    const [x, z] = pointOn(o, t);
    ctx.solid.box(0.24, 0.08, 0.9, C.frame, x, 0.05, z, yaw);
    ctx.solid.box(0.3, 0.08, 0.22, C.chrome, x, top - 0.2, z, yaw);
  }
}

/** Decoration beside the vault's run-up: a sloped board rising toward +X. */
function springboard(ctx: Ctx, x: number, z: number) {
  const tilt = 0.2;
  ctx.solid.box(1.15, 0.06, 0.66, C.rubber, x, 0.04, z);
  ctx.solid.box(1.2, 0.07, 0.7, C.mat, x, 0.18, z, 0, 0, tilt);
  ctx.solid.box(0.12, 0.02, 0.7, C.matTrim, x + 0.33, 0.29, z, 0, 0, tilt);
  ctx.solid.box(0.16, 0.22, 0.6, C.rubber, x + 0.35, 0.14, z);
}
