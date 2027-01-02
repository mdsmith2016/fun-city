import type * as THREE from 'three';

export type SurfaceKind =
  | 'rail' | 'ledge' | 'wall' | 'bench' | 'curb' | 'barrier'
  | 'beam' | 'vault' | 'mat' | 'table' | 'bbq';

/** A grindable/slideable thing: a line segment on the ground plane with a width and a flat top at height `top`. */
export interface Obstacle {
  kind: SurfaceKind;
  ax: number;
  az: number;
  bx: number;
  bz: number;
  len: number;
  /** Unit direction a -> b. */
  dx: number;
  dz: number;
  /** Half width across the segment. */
  hw: number;
  top: number;
}

/** Solid round thing (tree, lamp post) that blocks ground movement. */
export interface CircleCollider {
  x: number;
  z: number;
  r: number;
  height: number;
}

export interface Bounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface World {
  group: THREE.Group;
  /** Colliders of everything currently unlocked (reassigned when a level unlocks). */
  obstacles: Obstacle[];
  circles: CircleCollider[];
  /** Mutated in place as the playable area grows. */
  bounds: Bounds;
  spawn: { x: number; z: number; heading: number };
  /** Height of the rideable ground at a point; 0 except where a variant has terrain. */
  readonly groundHeight: (x: number, z: number) => number;
  readonly levelCount: number;
  /** Per-level colliders (world space), whether or not the level is unlocked. For placing things on a level. */
  readonly levelData: ReadonlyArray<{ obstacles: readonly Obstacle[]; circles: readonly CircleCollider[]; dz: number }>;
  /** How many levels are unlocked (1..levelCount). */
  readonly unlocked: number;
  /** Z of the construction gate between the unlocked block and the next one (x = 0). */
  readonly gateZ: number;
  /** Which level (1 = furthest from the water) a z coordinate falls in. */
  levelAt(z: number): number;
  /** Unlock the next level. False if everything is already unlocked. */
  unlockNext(): boolean;
  /** Back to the starting levels (a new run). */
  reset(): void;
  /** Animate the gate coming down and the next block rising. */
  update(dt: number): void;
}
