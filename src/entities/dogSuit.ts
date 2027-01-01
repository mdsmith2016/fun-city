import * as THREE from 'three';
import { StaticBatch } from '../utils/batch';
import { flatMaterial, mulberry32 } from '../utils/lowpoly';

/** A person in a golden cavapoo suit: hood with the face showing, long ears, paws, tail and collar. */
const FUR = 0xefb56c;
const FUR_DEEP = 0xcc8540;
const FUR_LIGHT = 0xffe5b8;
const FUR_EAR = 0xb96f30;
const NOSE = 0x17130f;
const TAG = 0xffc21c;
const COLLARS = [0xe5262f, 0x1e88e5, 0x22b573, 0x8e44d6, 0xf72585];

export function randomCollar(not: number): number {
  const others = COLLARS.filter((c) => c !== not);
  return others[Math.floor(Math.random() * others.length)];
}

/** The rig joints the suit hangs on, in their own local frames. */
export interface DogSuitJoints {
  hips: THREE.Mesh;
  trunk: THREE.Object3D;
  neck: THREE.Object3D;
  head: THREE.Object3D;
  arms: ReadonlyArray<{ shoulder: THREE.Object3D; elbow: THREE.Object3D }>;
  legs: ReadonlyArray<{ thigh: THREE.Object3D; knee: THREE.Object3D; foot: THREE.Object3D }>;
}

const CURL = new THREE.IcosahedronGeometry(1, 0);
const TAG_DISC = new THREE.CylinderGeometry(1, 1, 1, 10);
/** Narrow at the top, wide at the bottom; scaled flat to make an ear. */
const EAR = new THREE.CylinderGeometry(0.55, 1, 1, 7);

type Spot = [x: number, y: number, z: number];

/** Merges one joint's worth of suit into a single mesh. */
function sew(joint: THREE.Object3D, seed: number, build: (batch: StaticBatch, curls: Curls) => void): void {
  const batch = new StaticBatch();
  const rand = mulberry32(seed);
  build(batch, (size, spots, tones = [FUR, FUR, FUR, FUR_LIGHT, FUR_DEEP]) => {
    const vary = () => size * (0.75 + rand() * 0.5);
    for (const [x, y, z] of spots) {
      const tone = tones[Math.floor(rand() * tones.length)];
      batch.add(CURL, tone, x, y, z, rand() * 3, rand() * 3, rand() * 3, vary(), vary(), vary());
    }
  });
  joint.add(batch.build({ cast: true }));
}

/** Uneven tufts of radius about `size` at each spot. */
type Curls = (size: number, spots: Spot[], tones?: number[]) => void;

/** Spots around a limb at height `y`. */
const ring = (y: number, r: number, count: number): Spot[] =>
  Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2;
    return [Math.sin(a) * r, y + (i % 2) * 0.018, Math.cos(a) * r];
  });

export function wearDogSuit(joints: DogSuitJoints, collar: number): void {
  joints.hips.material = flatMaterial(FUR);
  joints.hips.scale.set(0.38, 0.21, 0.27);
  sewHead(joints.head);
  sewTrunk(joints.trunk, collar);
  sew(joints.neck, 3, (b) => b.box(0.15, 0.13, 0.15, FUR, 0, 0.035, 0));
  joints.arms.forEach(({ shoulder, elbow }, i) => {
    sew(shoulder, 10 + i, (b, curls) => {
      b.box(0.145, 0.3, 0.145, FUR, 0, -0.135, 0);
      curls(0.045, [[0, 0.015, 0.03], [0.04, -0.02, -0.04], [-0.02, -0.16, -0.065]]);
    });
    sew(elbow, 20 + i, (b, curls) => {
      b.box(0.12, 0.24, 0.12, FUR, 0, -0.12, 0);
      curls(0.044, ring(-0.225, 0.062, 7));
      b.box(0.135, 0.11, 0.135, FUR_LIGHT, 0, -0.315, 0);
      curls(0.032, [[-0.042, -0.37, 0.035], [0, -0.376, 0.042], [0.042, -0.37, 0.035]], [FUR_LIGHT]);
    });
  });
  joints.legs.forEach(({ thigh, knee, foot }, i) => {
    sew(thigh, 30 + i, (b) => b.box(0.18, 0.46, 0.18, FUR, 0, -0.225, 0));
    sew(knee, 40 + i, (b, curls) => {
      b.box(0.155, 0.45, 0.155, FUR, 0, -0.225, 0);
      curls(0.052, ring(-0.37, 0.08, 8));
    });
    // The sole stays where the shoe's was, so the paw meets the deck and the road the same way.
    sew(foot, 50 + i, (b, curls) => {
      b.box(0.18, 0.105, 0.27, FUR_LIGHT, 0, -0.0575, 0.04);
      curls(0.038, [[-0.056, -0.07, 0.18], [0, -0.066, 0.192], [0.056, -0.07, 0.18]], [FUR_LIGHT]);
    });
  });
}

/** Hood, ears, topknot and nose. The face box underneath is the rig's own. */
function sewHead(head: THREE.Object3D): void {
  sew(head, 1, (b, curls) => {
    b.box(0.33, 0.09, 0.31, FUR, 0, 0.14, -0.01);
    b.box(0.33, 0.29, 0.07, FUR, 0, -0.015, -0.145);
    for (const side of [-1, 1]) b.box(0.06, 0.29, 0.29, FUR, side * 0.135, -0.015, -0.005);
    b.box(0.23, 0.055, 0.28, FUR, 0, -0.135, 0);

    // A clean edge round the opening reads as a hood; curls here would read as a lion's mane.
    b.box(0.25, 0.028, 0.03, FUR_DEEP, 0, 0.108, 0.137);
    b.box(0.25, 0.028, 0.03, FUR_DEEP, 0, -0.122, 0.137);
    for (const side of [-1, 1]) b.box(0.028, 0.23, 0.03, FUR_DEEP, side * 0.125, -0.007, 0.137);

    // Close tones, packed over the back and crown: it should read as a curly coat rather than spots.
    curls(0.048, [
      [-0.1, 0.185, 0.07], [0.105, 0.18, 0.06], [-0.115, 0.18, -0.06], [0.1, 0.188, -0.04],
      [-0.125, 0.125, -0.175], [-0.045, 0.14, -0.18], [0.05, 0.12, -0.178], [0.128, 0.138, -0.17],
      [-0.085, 0.062, -0.182], [0.005, 0.048, -0.185], [0.095, 0.052, -0.18], [-0.128, -0.012, -0.175],
      [-0.035, -0.028, -0.182], [0.055, -0.018, -0.18], [0.13, -0.035, -0.17], [-0.09, -0.098, -0.175],
      [0.008, -0.108, -0.18], [0.1, -0.095, -0.172],
    ], [FUR, FUR, FUR, FUR, FUR_DEEP, FUR_LIGHT]);
    // Forelock and chin tuft, softening the square of the opening.
    curls(0.036, [[-0.085, 0.14, 0.135], [-0.028, 0.15, 0.142], [0.03, 0.145, 0.14], [0.087, 0.14, 0.135]], [FUR, FUR_LIGHT]);
    curls(0.03, [[-0.07, -0.16, 0.115], [0, -0.17, 0.12], [0.07, -0.16, 0.115]], [FUR]);
    // Topknot.
    curls(0.06, [[0, 0.22, 0.04], [-0.055, 0.205, -0.01], [0.055, 0.205, -0.01], [0, 0.25, -0.015]], [FUR_LIGHT, FUR]);

    // Ears: long smooth flaps hanging close against the hood, ending in a mop of curls. Set back so the
    // face still shows from the side.
    for (const side of [-1, 1]) {
      b.box(0.08, 0.055, 0.16, FUR_EAR, side * 0.18, 0.15, -0.075, 0, 0, -side * 0.3);
      b.add(EAR, FUR_EAR, side * 0.215, -0.052, -0.075, 0, 0, side * 0.1, 0.062, 0.41, 0.13);
      curls(0.043, [[side * 0.26, -0.14, -0.115], [side * 0.265, -0.17, -0.03], [side * 0.24, -0.06, -0.065]], [FUR_EAR, FUR_DEEP]);
      curls(0.06, [[side * 0.238, -0.25, -0.16], [side * 0.255, -0.275, -0.075], [side * 0.238, -0.245, 0.01]], [
        FUR_EAR, FUR_DEEP,
      ]);
    }

    // A dog nose painted on her own, with the line down to where a mouth would be.
    b.box(0.054, 0.022, 0.035, NOSE, 0, -0.022, 0.135);
    b.box(0.028, 0.018, 0.035, NOSE, 0, -0.04, 0.135);
    b.box(0.008, 0.024, 0.012, NOSE, 0, -0.059, 0.128);
  });
}

/** Body of the suit with its chest ruff and tail, plus the collar and tag. */
function sewTrunk(trunk: THREE.Object3D, collar: number): void {
  sew(trunk, 2, (b, curls) => {
    b.box(0.4, 0.53, 0.27, FUR, 0, 0.265, 0);
    b.box(0.26, 0.38, 0.02, FUR_LIGHT, 0, 0.29, 0.138);
    curls(0.048, [
      [-0.09, 0.43, 0.14], [-0.03, 0.4, 0.155], [0.04, 0.405, 0.15], [0.1, 0.43, 0.14],
      [-0.065, 0.34, 0.145], [0.01, 0.32, 0.155], [0.07, 0.34, 0.145], [-0.02, 0.25, 0.15], [0.05, 0.22, 0.14],
    ], [FUR_LIGHT]);
    curls(0.05, [
      [-0.19, 0.5, 0.05], [0.19, 0.5, 0.05], [-0.17, 0.51, -0.08], [0.17, 0.51, -0.08],
      [-0.09, 0.4, -0.14], [0.08, 0.31, -0.14],
    ]);

    // Tail: a plume sticking well out behind, curling up at the end and staying clear under the ears.
    curls(0.056, [[0, 0, -0.17], [0, -0.005, -0.24]], [FUR]);
    curls(0.08, [[0, 0.03, -0.32]], [FUR, FUR_DEEP]);
    curls(0.115, [[0, 0.09, -0.43]], [FUR]);
    curls(0.085, [[-0.055, 0.07, -0.43], [0.055, 0.07, -0.43], [0, 0.07, -0.49]], [FUR, FUR_LIGHT]);
    curls(0.095, [[0, 0.19, -0.44]], [FUR_LIGHT]);

    b.box(0.32, 0.07, 0.3, collar, 0, 0.543, 0);
    b.box(0.022, 0.05, 0.022, TAG, 0, 0.502, 0.16);
    b.add(TAG_DISC, TAG, 0, 0.45, 0.174, Math.PI / 2, 0, 0, 0.056, 0.022, 0.056);
  });
}
