import * as THREE from 'three';
import { getHoodieFrontMaterial, HOODIE_FRONT_PLANE, type HoodieFrontArt } from './hoodieFront';
import { getLongsleeveLogoMaterial, LONGSLEEVE_LOGO_PLANE, type LongsleeveLogo } from './topLogo';
import { wearDogSuit, type DogSuitFlaps } from './dogSuit';
import { flatMaterial } from '../utils/lowpoly';
import { lerp } from '../utils/math';

export type HairStyle = 'short' | 'long' | 'ponytail' | 'bob' | 'buzz';
export type TopStyle = 'tee' | 'hoodie' | 'longsleeve';
export type BottomStyle = 'jeans' | 'flares' | 'shorts' | 'skirt';
/** Fabric pattern for the top. Without one the top is the plain `top` colour. */
export type TopPattern = 'check';

export interface Appearance {
  name: string;
  /** If set, the displayed name alternates between `name` and this every second. */
  altName?: string;
  /** Walks on foot with no board (see Player). */
  walks?: boolean;
  gender: 'male' | 'female';
  /** Children only: 0 smallest .. 1 tallest, which is still smaller than an adult. Unset means an adult. */
  height?: number;
  /** 0 skinny .. 1 heavier. Defaults to 0.5, average. */
  build?: number;
  skin: number;
  hair: number;
  hairStyle: HairStyle;
  cap?: number;
  /** Which way the cap's brim points. Defaults to 'backwards'. */
  capDir?: 'forwards' | 'backwards';
  /** Soft brimless beanie colour (mutually exclusive with cap in practice). */
  beanie?: number;
  /** Black tricorn; replaces other headwear when set. */
  pirateHat?: number;
  /** Show the low-poly pirate ship in the inlet (Pirate James). */
  pirateShip?: boolean;
  top: number;
  topStyle: TopStyle;
  /** 'check' draws a red/black buffalo check (the `top` colour is then only used where plain cloth is needed). */
  topPattern?: TopPattern;
  /** Upper-chest canvas on hoodies (e.g. name checklist). */
  hoodieFront?: HoodieFrontArt;
  /** Which checklist row is ticked when `hoodieFront` is `cltChecklist` (0=JEFF .. 3=MATT). */
  hoodieChecklistTick?: 0 | 1 | 2 | 3;
  /** Printed chest/back graphic on long-sleeve tops. */
  longsleeveLogo?: LongsleeveLogo;
  bottom: number;
  bottomStyle: BottomStyle;
  glasses?: boolean;
  /** Frame colour when glasses are on. Defaults to dark. */
  glassesColor?: number;
  /** Short stubble beard colour. */
  stubble?: number;
  /** Scarf colour: loops the head/neck and hangs down one side of the chest. */
  scarf?: number;
  /** Which side the scarf tail hangs on (skater-local). Defaults to left (-1). */
  scarfSide?: 1 | -1;
  /** Comic swear text mouth that blinks on/off (Lisa only). */
  swearMouth?: boolean;
  /** X eyes and arms-out-front riding stance (Blind Eli). */
  blind?: boolean;
  /** Children only: a furry dog suit worn instead of clothes, hair and shoes. */
  dogSuit?: { collar: number; /** Character select: periodic ollies/tricks to show the suit in motion. */ selectHop?: boolean };
  shoes: number;
  board: number;
}

/** Everything the controller can ask the rig to do. All angles in radians. */
export interface RigPose {
  /** 0 upright .. 1 deep crouch. */
  crouch: number;
  /** Roll of board+rider about the travel axis (lean into turns). */
  lean: number;
  /** Raise everything (board + rider), e.g. sitting on a rail. */
  lift: number;
  /** Extra board-only lift, e.g. mid-flip. */
  boardLift: number;
  boardRoll: number;
  boardYaw: number;
  boardPitch: number;
  /** 0 arms by sides .. 1 arms out. */
  armSpread: number;
  /** Arms swing forward/back. */
  armSwing: number;
  /** 0..1 back leg swings out to push. */
  push: number;
  /** 0..1 back foot comes down on the ground (foot brake). */
  brake: number;
  /** 0..1 arms reaching forward in front of the chest (blind stance). */
  armReach: number;
  /** Walkers only: stride phase (radians) and 0..1 how much of the walk cycle to show. */
  walk: number;
  walkAmt: number;
}

export const neutralPose = (): RigPose => ({
  crouch: 0.2, lean: 0, lift: 0, boardLift: 0, boardRoll: 0, boardYaw: 0, boardPitch: 0,
  armSpread: 0.3, armSwing: 0, push: 0, brake: 0, armReach: 0, walk: 0, walkAmt: 0,
});

const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const WHEEL = new THREE.CylinderGeometry(0.06, 0.06, 0.05, 8);
const SKIRT = new THREE.CylinderGeometry(0.2, 0.3, 0.24, 8);
/** Geometries reused across every rig instance; never dispose these per-rig. */
const SHARED_GEOS = new Set<THREE.BufferGeometry>([UNIT_BOX, WHEEL, SKIRT]);

function box(w: number, h: number, d: number, color: number, x = 0, y = 0, z = 0, cast = true): THREE.Mesh {
  const mesh = new THREE.Mesh(UNIT_BOX, flatMaterial(color));
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y, z);
  mesh.castShadow = cast;
  return mesh;
}

const stubbleMaterials = new Map<number, THREE.MeshLambertMaterial>();

function stubbleBox(w: number, h: number, d: number, color: number, x = 0, y = 0, z = 0): THREE.Mesh {
  let mat = stubbleMaterials.get(color);
  if (!mat) {
    mat = flatMaterial(color).clone();
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = -2;
    mat.polygonOffsetUnits = -2;
    stubbleMaterials.set(color, mat);
  }
  const mesh = new THREE.Mesh(UNIT_BOX, mat);
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y, z);
  mesh.castShadow = false;
  mesh.renderOrder = 2;
  return mesh;
}

/** Buffalo check: red with black bands crossing at half strength. One shared material for every patterned top. */
let checkMaterial: THREE.MeshLambertMaterial | null = null;
const CHECK_TILE = 0.16;

let swearMouthMaterial: THREE.MeshBasicMaterial | null = null;

function getSwearMouthMaterial(): THREE.MeshBasicMaterial {
  if (swearMouthMaterial) return swearMouthMaterial;
  const cv = document.createElement('canvas');
  cv.width = 144;
  cv.height = 52;
  const g = cv.getContext('2d')!;
  g.clearRect(0, 0, cv.width, cv.height);
  g.font =
    'bold 34px "Arial Unicode MS", "Segoe UI Symbol", "Apple Symbols", "Noto Sans Symbols", "DejaVu Sans", sans-serif';
  g.fillStyle = '#8b0000';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('¥#€%', cv.width / 2, cv.height / 2 + 1);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearFilter;
  swearMouthMaterial = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
  return swearMouthMaterial;
}

function getCheckMaterial(): THREE.MeshLambertMaterial {
  if (checkMaterial) return checkMaterial;
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 64;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#c4231f';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = 'rgba(8, 8, 10, 0.62)';
  g.fillRect(32, 0, 32, 64);
  g.fillRect(0, 32, 64, 32);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.NearestFilter;
  tex.anisotropy = 4;
  checkMaterial = new THREE.MeshLambertMaterial({ map: tex, flatShading: true });
  return checkMaterial;
}

/** A box whose texture repeats at a fixed real-world size, so the check stays square on every face. */
function checkBox(w: number, h: number, d: number, x = 0, y = 0, z = 0): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.getAttribute('uv');
  const faceDims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < uv.count; i++) {
    const [fu, fv] = faceDims[Math.floor(i / 4)];
    uv.setXY(i, (uv.getX(i) * fu) / CHECK_TILE, (uv.getY(i) * fv) / CHECK_TILE);
  }
  const mesh = new THREE.Mesh(geo, getCheckMaterial());
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  return mesh;
}

const THIGH = 0.45;
const SHIN = 0.45;
const ANKLE = 0.11;
const DECK_Y = 0.11;
const DECK_HALF_W = 0.11;
/** World distance from the deck top down to the ground. */
const GROUND_BELOW_DECK = 0.125;
/** Ankle height above the deck top when the shoe sole rests on the ground. */
const DECK_TOP_TO_GROUND_ANKLE = ANKLE - GROUND_BELOW_DECK;
const TORSO_H = 0.52;
const HEAD_H = 0.27;

/**
 * Children are the adult rig scaled uniformly about the deck top, so knees, feet and idle bob keep their
 * proportions at any size. Both ranges run from height 0 to height 1.
 */
const CHILD_SCALE = [0.6, 0.88] as const;
/** Caricature: the smaller the child, the bigger the head for the body. */
const CHILD_HEAD_SCALE = [1.45, 1.14] as const;
/** Neck showing between torso and head. */
const CHILD_NECK = 0.085;
/** Width and depth change from build 0 to build 1. */
const BUILD_GIRTH = 0.45;

/** Widen a body part without changing its length. */
function thicken<T extends THREE.Object3D>(part: T, girth: number): T {
  part.scale.x *= girth;
  part.scale.z *= girth;
  part.position.x *= girth;
  part.position.z *= girth;
  return part;
}

interface Leg {
  thigh: THREE.Group;
  knee: THREE.Group;
  foot: THREE.Group;
  side: 1 | -1;
}

/** A child's foot-down target beside the board, and the lean it was worked out for. */
interface PlantSpot {
  x: number;
  y: number;
  z: number;
  /** Highest hip that still reaches the target. */
  hipY: number;
  lean: number;
}

interface Arm {
  shoulder: THREE.Group;
  elbow: THREE.Group;
  side: 1 | -1;
}

/**
 * Low-poly skater + board built from boxes. Rider faces sideways on the board (regular stance):
 * rider +X is board-forward, rider +Z is the chest direction. Poses are applied procedurally,
 * so there are no assets and no skeleton: legs use a tiny 2-bone IK so feet stay planted on the deck.
 */
export class SkaterRig {
  readonly root = new THREE.Group();
  private readonly lean = new THREE.Group();
  private readonly board = new THREE.Group();
  private readonly rider = new THREE.Group();
  private readonly torso = new THREE.Group();
  private readonly hips: THREE.Mesh;
  private readonly head = new THREE.Group();
  /** Children only: joint on top of the torso that carries the neck and head. */
  private readonly neck = new THREE.Group();
  private readonly legs: Leg[] = [];
  private readonly arms: Arm[] = [];
  private readonly skirt?: THREE.Mesh;
  private readonly torsoY = 0.08;
  /** On-foot skater: no board, stands upright and faces forward. */
  private readonly walker: boolean;
  private readonly child: boolean;
  private readonly girth: number;
  private mouth: THREE.Mesh | null = null;
  /** Dog suits only: the loose ears and tail. */
  readonly flaps?: DogSuitFlaps;

  constructor(readonly appearance: Appearance) {
    const a = appearance;
    this.walker = !!a.walks;
    this.child = a.height !== undefined;
    this.girth = 1 + ((a.build ?? 0.5) - 0.5) * BUILD_GIRTH;
    const female = a.gender === 'female';
    const torsoW = female ? 0.38 : 0.44;
    const shoulderX = (torsoW / 2 + 0.06) * this.girth;

    this.root.add(this.lean);
    this.lean.add(this.rider);
    if (!this.walker) {
      this.lean.add(this.board);
      this.buildBoard(a.board);
    }

    this.rider.rotation.order = 'YXZ';
    if (a.height !== undefined) this.rider.scale.setScalar(lerp(...CHILD_SCALE, a.height));
    else if (female) this.rider.scale.setScalar(0.95);

    this.hips = thicken(box(torsoW - 0.04, 0.2, 0.24, a.bottomStyle === 'skirt' ? a.top : a.bottom), this.girth);
    this.rider.add(this.hips);
    if (a.bottomStyle === 'skirt') {
      this.skirt = thicken(new THREE.Mesh(SKIRT, flatMaterial(a.bottom)), this.girth);
      this.skirt.castShadow = true;
      this.rider.add(this.skirt);
    }

    this.rider.add(this.torso);
    // Everything worn on the torso, so build widens it all together.
    const trunk = thicken(new THREE.Group(), this.girth);
    this.torso.add(trunk);
    trunk.add(this.cloth(torsoW, TORSO_H, 0.25, 0, TORSO_H / 2, 0));
    if (this.child) {
      this.neck.position.y = TORSO_H;
      // Sunk a little into the torso so no gap can open; it ends exactly where the head starts.
      this.neck.add(box(0.1, CHILD_NECK + 0.03, 0.1, a.skin, 0, (CHILD_NECK - 0.03) / 2, 0));
      this.torso.add(this.neck);
    } else {
      this.torso.add(box(0.1, 0.1, 0.1, a.skin, 0, 0.55, 0));
    }
    if (a.topStyle === 'hoodie') {
      // A child's hood sits lower so it doesn't ring the neck.
      trunk.add(this.child ? this.cloth(0.28, 0.12, 0.12, 0, 0.5, -0.13) : this.cloth(0.28, 0.16, 0.14, 0, 0.54, -0.12));
      if (!a.hoodieFront) trunk.add(this.cloth(0.3, 0.12, 0.03, 0, 0.14, 0.135));
      if (a.hoodieFront) {
        const panel = new THREE.Mesh(
          new THREE.PlaneGeometry(HOODIE_FRONT_PLANE.w, HOODIE_FRONT_PLANE.h),
          getHoodieFrontMaterial(a.hoodieFront, a.top, a.hoodieChecklistTick ?? 0),
        );
        // In front of torso front face (half depth 0.125); was 0.121 after stubble tweak and buried the decal.
        panel.position.set(0, 0.28, 0.138);
        panel.castShadow = false;
        panel.receiveShadow = false;
        panel.renderOrder = 2;
        trunk.add(panel);
      }
    }
    if (a.topStyle === 'longsleeve' && a.longsleeveLogo) {
      const logoMat = getLongsleeveLogoMaterial(a.longsleeveLogo);
      const { w, h } = LONGSLEEVE_LOGO_PLANE;
      const front = new THREE.Mesh(new THREE.PlaneGeometry(w, h), logoMat);
      front.position.set(0, 0.32, 0.132);
      front.castShadow = false;
      front.receiveShadow = false;
      front.renderOrder = 2;
      trunk.add(front);
      const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), logoMat);
      back.position.set(0, 0.34, -0.132);
      back.rotation.y = Math.PI;
      back.castShadow = false;
      back.receiveShadow = false;
      back.renderOrder = 2;
      trunk.add(back);
    }
    if (a.scarf !== undefined) {
      const c = a.scarf;
      const side = a.scarfSide ?? -1;
      const loopH = 0.03;
      const loopY = 0.54;
      // Neck loop on the torso (sits on body, not the lower face).
      trunk.add(box(0.27, loopH, 0.27, c, 0, loopY, -0.02));
      trunk.add(box(0.29, 0.025, 0.05, c, 0, loopY - 0.004, 0.1));
      const tailH = 0.36;
      const tailY = loopY - loopH / 2 - tailH / 2;
      trunk.add(box(0.038, tailH, 0.028, c, side * 0.1, tailY, 0.12));
    }
    this.buildHead();
    if (a.height !== undefined) {
      const headScale = lerp(...CHILD_HEAD_SCALE, a.height);
      this.head.scale.setScalar(headScale);
      // Measured up from the neck top, so a bigger head grows upward instead of swallowing the neck.
      this.head.position.set(0, CHILD_NECK + (HEAD_H / 2) * headScale, 0);
      this.neck.add(this.head);
    } else {
      this.head.position.set(0, TORSO_H + 0.17, 0);
      this.torso.add(this.head);
    }

    for (const side of [1, -1] as const) {
      this.buildArm(side, shoulderX);
      this.buildLeg(side);
    }

    if (a.dogSuit) {
      // Stripping the finished rig means nothing from the wardrobe can show through the suit.
      this.undress();
      this.addFace();
      const { hips, neck, head, arms, legs } = this;
      this.flaps = wearDogSuit({ hips, trunk, neck, head, arms, legs }, a.dogSuit.collar);
    }
  }

  /** Remove every mesh on the rider except the hips, which the pose code moves. */
  private undress(): void {
    const worn: THREE.Mesh[] = [];
    this.rider.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj !== this.hips) worn.push(obj);
    });
    for (const mesh of worn) {
      mesh.removeFromParent();
      if (!SHARED_GEOS.has(mesh.geometry)) mesh.geometry.dispose();
    }
  }

  private addFace(): void {
    this.head.add(box(0.24, HEAD_H, 0.26, this.appearance.skin));
    if (this.appearance.blind) this.addBlindEyes();
    else for (const x of [-0.06, 0.06]) this.head.add(box(0.035, 0.04, 0.02, 0x1f1f24, x, 0.02, 0.131, false));
  }

  /** A piece of the top: plain colour, or the check pattern when the skater wears one. */
  private cloth(w: number, h: number, d: number, x: number, y: number, z: number): THREE.Mesh {
    return this.appearance.topPattern === 'check' ? checkBox(w, h, d, x, y, z) : box(w, h, d, this.appearance.top, x, y, z);
  }

  private buildBoard(color: number): void {
    this.board.position.y = DECK_Y;
    this.board.rotation.order = 'YXZ';
    this.board.add(box(0.22, 0.03, 0.78, color));
    for (const end of [1, -1]) {
      const kick = box(0.22, 0.03, 0.17, color, 0, 0.035, end * 0.45);
      kick.rotation.x = end * -0.38;
      this.board.add(kick);
      this.board.add(box(0.14, 0.035, 0.07, 0x7b838c, 0, -0.035, end * 0.27, false));
      for (const side of [1, -1]) {
        const wheel = new THREE.Mesh(WHEEL, flatMaterial(0xf2efe6));
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(side * 0.13, -0.05, end * 0.27);
        wheel.castShadow = true;
        this.board.add(wheel);
      }
    }
    this.rider.position.y = DECK_Y + 0.015;
  }

  private buildHead(): void {
    const a = this.appearance;
    this.addFace();
    const hair = a.hair;
    const buzz = a.hairStyle === 'buzz';
    if (a.cap !== undefined) {
      this.head.add(box(0.275, 0.1, 0.3, a.cap, 0, 0.15, -0.01));
      const brimZ = a.capDir === 'forwards' ? 0.22 : -0.22;
      this.head.add(box(0.2, 0.025, 0.12, a.cap, 0, 0.115, brimZ));
    } else if (a.pirateHat !== undefined) {
      const c = a.pirateHat;
      this.head.add(box(0.34, 0.025, 0.34, c, 0, 0.165, 0));
      this.head.add(box(0.14, 0.13, 0.14, c, 0, 0.23, 0));
      for (let i = 0; i < 3; i++) {
        const lobe = box(0.15, 0.055, 0.26, c, 0, 0.205, -0.07);
        lobe.rotation.y = (i * Math.PI * 2) / 3;
        lobe.rotation.x = -0.12;
        this.head.add(lobe);
      }
    } else if (a.beanie !== undefined) {
      const c = a.beanie;
      // Soft dome + folded cuff, no brim.
      this.head.add(box(0.285, 0.11, 0.305, c, 0, 0.17, -0.01));
      this.head.add(box(0.29, 0.045, 0.31, c, 0, 0.105, -0.005));
    } else if (buzz) {
      // Close-cropped: a thin shell hugging the skull.
      this.head.add(box(0.25, 0.03, 0.27, hair, 0, 0.14, 0));
    } else {
      this.head.add(box(0.275, 0.09, 0.295, hair, 0, 0.15, -0.005));
    }
    if (buzz) {
      this.head.add(box(0.252, 0.13, 0.02, hair, 0, 0.07, -0.135));
      for (const x of [-1, 1]) this.head.add(box(0.02, 0.1, 0.2, hair, x * 0.125, 0.085, -0.02));
    } else {
      this.head.add(box(0.275, 0.17, 0.07, hair, 0, 0.04, -0.14));
    }
    if (a.stubble !== undefined) {
      const c = a.stubble;
      const fz = 0.128;
      this.head.add(stubbleBox(0.2, 0.031, 0.034, c, 0, -0.1135, fz));
      const barW = 0.1;
      const barGap = 0.06;
      const barX = (barW + barGap) / 2;
      const barY = -0.09;
      const barH = 0.028;
      const barZ = fz + 0.004;
      this.head.add(stubbleBox(barW, barH, 0.028, c, -barX, barY, barZ));
      this.head.add(stubbleBox(barW, barH, 0.028, c, barX, barY, barZ));
      for (const side of [-1, 1] as const) {
        this.head.add(stubbleBox(0.03, 0.056, 0.16, c, side * 0.114, -0.075, 0.048));
      }
    }
    if (a.glasses) {
      const frame = a.glassesColor ?? 0x16161a;
      for (const x of [-0.065, 0.065]) {
        this.head.add(box(0.1, 0.012, 0.012, frame, x, 0.062, 0.138, false));
        this.head.add(box(0.1, 0.012, 0.012, frame, x, -0.014, 0.138, false));
        this.head.add(box(0.012, 0.088, 0.012, frame, x - 0.05, 0.024, 0.138, false));
        this.head.add(box(0.012, 0.088, 0.012, frame, x + 0.05, 0.024, 0.138, false));
      }
      this.head.add(box(0.03, 0.012, 0.012, frame, 0, 0.05, 0.138, false));
      for (const x of [-0.126, 0.126]) this.head.add(box(0.012, 0.012, 0.15, frame, x, 0.05, 0.062, false));
    }
    switch (a.hairStyle) {
      case 'short':
      case 'buzz':
        break;
      case 'long': {
        // Hang slightly wider and farther back so shoulder sleeves don't z-fight through the hair.
        const [fallH, fallY] = this.child ? [0.4, -0.12] : [0.48, -0.16];
        this.head.add(box(0.295, fallH, 0.085, hair, 0, fallY, -0.17));
        // A child's side locks stop at the jaw so they never hang across the neck.
        const [lockH, lockY] = this.child ? [HEAD_H, 0] : [0.3, -0.02];
        this.head.add(box(0.038, lockH, 0.12, hair, 0.158, lockY, -0.065));
        this.head.add(box(0.038, lockH, 0.12, hair, -0.158, lockY, -0.065));
        break;
      }
      case 'ponytail': {
        const tail = box(0.09, 0.4, 0.09, hair, 0, -0.1, -0.245);
        tail.rotation.x = 0.35;
        this.head.add(tail);
        break;
      }
      case 'bob':
        this.head.add(box(0.31, 0.26, 0.075, hair, 0, -0.03, -0.155));
        this.head.add(box(0.038, 0.22, 0.18, hair, 0.162, -0.01, -0.055));
        this.head.add(box(0.038, 0.22, 0.18, hair, -0.162, -0.01, -0.055));
        break;
    }
    if (a.swearMouth) this.mouth = this.addSwearMouth();
    if (a.blind) {
      // Face the chest / reach direction, not the board's travel axis.
      this.head.rotation.y = 0;
    } else {
      this.head.rotation.y = this.appearance.walks ? 0 : Math.PI / 2;
    }
  }

  private addBlindEyes(): void {
    const ink = 0x1f1f24;
    for (const x of [-0.06, 0.06]) {
      const g = new THREE.Group();
      g.position.set(x, 0.02, 0.131);
      const bar = () => {
        const m = box(0.034, 0.006, 0.012, ink, 0, 0, 0, false);
        m.rotation.z = Math.PI / 4;
        return m;
      };
      g.add(bar());
      const bar2 = box(0.034, 0.006, 0.012, ink, 0, 0, 0, false);
      bar2.rotation.z = -Math.PI / 4;
      g.add(bar2);
      this.head.add(g);
    }
  }

  private applyArms(p: RigPose): void {
    const reach = this.appearance.blind ? p.armReach : 0;
    for (const arm of this.arms) {
      if (reach > 0.01) {
        // Pitch both arms straight forward (+chest), not behind the torso.
        arm.shoulder.rotation.z = arm.side * 0.04;
        arm.shoulder.rotation.x = -(0.52 + reach * 0.82) + Math.min(0.08, p.armSwing * arm.side * 0.5);
        arm.elbow.rotation.x = -0.06 - 0.08 * p.crouch;
      } else {
        arm.shoulder.rotation.z = arm.side * (0.12 + p.armSpread * 1.25);
        arm.shoulder.rotation.x = -p.armSwing * arm.side;
        arm.elbow.rotation.x = -0.35 - 0.2 * p.crouch;
      }
    }
  }

  private addSwearMouth(): THREE.Mesh {
    const mouthW = 0.22;
    const mouthH = 0.07;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(mouthW, mouthH), getSwearMouthMaterial());
    mesh.position.set(0, -0.055, 0.134);
    mesh.rotation.z = (15 * Math.PI) / 180;
    mesh.renderOrder = 2;
    this.head.add(mesh);
    return mesh;
  }

  private updateSwearMouth(): void {
    if (!this.mouth) return;
    this.mouth.visible = Math.floor(performance.now() / 1000) % 2 === 0;
  }

  private buildArm(side: 1 | -1, shoulderX: number): void {
    const a = this.appearance;
    const sleeveLen = a.topStyle === 'tee' ? 0.15 : 0.27;
    const shoulder = new THREE.Group();
    shoulder.position.set(side * shoulderX, 0.47, 0);
    const elbow = new THREE.Group();
    elbow.position.y = -0.27;
    shoulder.add(elbow);
    const g = this.girth;
    shoulder.add(thicken(box(0.12, 0.27, 0.12, a.skin, 0, -0.135, 0), g));
    shoulder.add(thicken(this.cloth(0.135, sleeveLen, 0.135, 0, -sleeveLen / 2 + 0.02, 0), g));
    const longSleeve = a.topStyle !== 'tee';
    elbow.add(thicken(longSleeve ? this.cloth(0.1, 0.26, 0.1, 0, -0.13, 0) : box(0.1, 0.26, 0.1, a.skin, 0, -0.13, 0), g));
    if (longSleeve) elbow.add(thicken(box(0.095, 0.07, 0.095, a.skin, 0, -0.29, 0), g));
    this.torso.add(shoulder);
    this.arms.push({ shoulder, elbow, side });
  }

  private buildLeg(side: 1 | -1): void {
    const a = this.appearance;
    const thigh = new THREE.Group();
    thigh.position.set(side * 0.17, 0, 0);
    thigh.rotation.order = 'ZXY';
    const knee = new THREE.Group();
    knee.position.y = -THIGH;
    const foot = new THREE.Group();
    foot.position.y = -SHIN;
    thigh.add(knee);
    knee.add(foot);

    const longPants = a.bottomStyle === 'jeans' || a.bottomStyle === 'flares';
    const flare = a.bottomStyle === 'flares';
    const g = this.girth;
    if (a.bottomStyle === 'shorts') {
      thigh.add(thicken(box(0.16, 0.3, 0.16, a.bottom, 0, -0.15, 0), g));
      thigh.add(thicken(box(0.13, 0.16, 0.13, a.skin, 0, -0.37, 0), g));
    } else {
      thigh.add(thicken(box(0.16, THIGH, 0.16, longPants ? a.bottom : a.skin, 0, -THIGH / 2, 0), g));
    }
    knee.add(thicken(box(0.135, SHIN, 0.135, longPants ? a.bottom : a.skin, 0, -SHIN / 2, 0), g));
    if (flare) {
      knee.add(thicken(box(0.2, 0.14, 0.22, a.bottom, 0, -SHIN + 0.1, 0.02), g));
      knee.add(thicken(box(0.14, 0.16, 0.07, a.bottom, 0, -SHIN + 0.08, -0.1), g));
    }
    foot.add(box(0.15, 0.07, 0.3, a.shoes, 0, -0.045, 0.06));
    foot.add(box(0.155, 0.03, 0.31, 0xf1efe8, 0, -0.095, 0.06));

    this.rider.add(thigh);
    this.legs.push({ thigh, knee, foot, side });
  }

  /**
   * Walker pose. The rider faces forward (+z). boardRoll / boardPitch / boardYaw are reused as whole-body flip
   * angles, pivoting about the hips so a flip doesn't dig into the floor.
   */
  private applyWalker(p: RigPose): void {
    const pivot = 0.9;
    this.lean.rotation.z = 0;
    this.rider.rotation.set(p.boardPitch, p.boardYaw, p.boardRoll);
    this.rider.position.set(
      pivot * Math.sin(p.boardRoll),
      p.lift + pivot * (2 - Math.cos(p.boardRoll) - Math.cos(p.boardPitch)),
      -pivot * Math.sin(p.boardPitch),
    );

    const len = THIGH + SHIN;
    const stride = 0.5 * p.walkAmt * Math.abs(Math.sin(p.walk));
    const hipY = ANKLE + len * (1 - 0.35 * p.crouch) * Math.cos(stride);
    const bend = Math.acos(Math.min(1, (hipY - ANKLE) / len));

    this.hips.position.y = hipY;
    this.torso.position.y = hipY + this.torsoY;
    this.torso.rotation.x = 0.03 + 0.35 * p.crouch;
    if (this.skirt) this.skirt.position.y = hipY - 0.08;

    for (const leg of this.legs) {
      const phase = p.walk + (leg.side === 1 ? 0 : Math.PI);
      const swing = Math.sin(phase) * 0.5 * p.walkAmt;
      const lift = Math.max(0, Math.cos(phase)) * 0.95 * p.walkAmt;
      leg.thigh.position.y = hipY;
      leg.thigh.rotation.set(-bend - swing, 0, 0);
      leg.knee.rotation.x = 2 * bend + lift;
      leg.foot.rotation.x = -(leg.thigh.rotation.x + leg.knee.rotation.x);
      leg.foot.rotation.z = 0;
    }
    this.applyArms(p);
    this.updateSwearMouth();
  }

  apply(p: RigPose): void {
    if (this.walker) {
      this.applyWalker(p);
      return;
    }
    this.lean.rotation.z = p.lean;

    // A flip pushes the board up into the legs; keep that in proportion to shorter ones.
    const boardLift = this.child ? p.boardLift * this.rider.scale.y : p.boardLift;
    this.board.position.y = DECK_Y + p.lift + boardLift;
    this.board.rotation.set(p.boardPitch, p.boardYaw, p.boardRoll);
    this.rider.position.y = DECK_Y + 0.015 + p.lift;
    this.rider.rotation.y = -Math.PI / 2;

    // Adults swing the back leg out along the board. A child's can't reach past the tail to the ground, so it
    // steps down beside the board on the chest side, and the front knee bends to let it.
    const plant = this.child ? Math.max(p.push, p.brake) : 0;
    const spot = plant > 0.001 ? this.plantSpot(p) : null;
    let hipY = 0.9 - 0.32 * p.crouch;
    if (spot) hipY = lerp(hipY, Math.min(hipY, spot.hipY), plant);
    const reach = Math.min(1, (hipY - ANKLE) / (THIGH + SHIN));
    const bend = Math.acos(reach);

    this.hips.position.y = hipY;
    this.torso.position.y = hipY + this.torsoY;
    this.torso.rotation.x = 0.08 + 0.55 * p.crouch;
    // A child's big head would tip down over the neck as the torso leans in, so it stays upright.
    this.neck.rotation.x = -this.torso.rotation.x;
    if (this.skirt) this.skirt.position.y = hipY - 0.08;

    // Foot brake: back leg straightens and swings out until the shoe touches the ground.
    const brakeAngle = Math.acos(Math.min(1, (hipY + DECK_TOP_TO_GROUND_ANKLE) / (THIGH + SHIN)));

    for (const leg of this.legs) {
      leg.thigh.position.y = hipY;
      const back = leg.side === -1;
      if (back && spot) {
        this.stepDown(leg, hipY, spot, plant);
        continue;
      }
      const push = back ? p.push : 0;
      const brake = back ? p.brake : 0;
      const straight = 1 - Math.max(push, brake);
      leg.thigh.rotation.set(-bend * straight, 0, -(push * 0.75 * (1 - brake) + brake * brakeAngle));
      leg.knee.rotation.x = 2 * bend * straight + push * 0.5 * (1 - brake);
      leg.foot.rotation.set(-bend * straight - push * 0.3 * (1 - brake), 0, brake * brakeAngle);
    }

    this.applyArms(p);
    this.updateSwearMouth();
  }

  /**
   * Where a child's back ankle goes to put the sole on the road beside the board, in rider units from the hip joint.
   * The ground and the deck edge are world distances, so they grow as the child shrinks.
   */
  private plantSpot(p: RigPose): PlantSpot {
    const scale = this.rider.scale.y;
    const x = (-0.3 * p.push - 0.2 * p.brake) / (p.push + p.brake);
    // Clear of the deck edge, allowing for the heel behind the ankle.
    const z = (DECK_HALF_W + 0.01) / scale + 0.095;
    // The lean terms keep the sole on the road while the rider is rolled into a turn.
    const y = ANKLE / Math.cos(p.lean) + z * Math.tan(p.lean) - GROUND_BELOW_DECK / scale;
    const len = THIGH + SHIN - 0.005;
    return { x, y, z, hipY: y + Math.sqrt(len * len - x * x - z * z), lean: p.lean };
  }

  /** Two-bone IK from the hip to a point part of the way from the deck to `spot`, keeping the sole level. */
  private stepDown(leg: Leg, hipY: number, spot: PlantSpot, amount: number): void {
    const x = spot.x * amount;
    // Up and out before down, so the shoe steps over the deck edge rather than cutting through it.
    const z = spot.z * Math.min(1, amount * 2.5);
    const down = hipY - lerp(ANKLE, spot.y, amount * amount) - 0.07 * Math.sin(Math.PI * amount);
    const len = Math.min(THIGH + SHIN, Math.hypot(x, down, z));
    const pitch = -Math.asin(z / len);
    const roll = Math.atan2(x, down);
    const bend = Math.acos(len / (THIGH + SHIN));
    leg.thigh.rotation.set(pitch - bend, 0, roll);
    leg.knee.rotation.x = 2 * bend;
    leg.foot.rotation.set(-(pitch + bend), 0, -roll);
    leg.foot.rotateX(-spot.lean * amount);
  }

  /** Drop GPU resources when swapping outfits. Materials stay in the colour cache; only non-shared geometry is disposed. */
  dispose(): void {
    this.root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const g = obj.geometry;
      if (g && !SHARED_GEOS.has(g)) g.dispose();
    });
  }
}
