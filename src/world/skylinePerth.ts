import * as THREE from 'three';
import { StaticBatch } from '../utils/batch';
import { mulberry32 } from '../utils/lowpoly';
import type { Backdrop } from './skyline';
import { makePirateShip } from './skylinePirate';

const PERTH_SKY_TOP = 0x4eb3f5;
const PERTH_SKY_HORIZON = 0xb8e4ff;
const RIVER = 0x3d95b8;

function makeSky(): THREE.Mesh {
  const radius = 4000;
  const geo = new THREE.SphereGeometry(radius, 16, 10);
  const top = new THREE.Color(PERTH_SKY_TOP);
  const horizon = new THREE.Color(PERTH_SKY_HORIZON);
  const pos = geo.getAttribute('position');
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const t = Math.pow(Math.min(1, Math.max(0, pos.getY(i) / radius)), 0.48);
    c.copy(horizon).lerp(top, t).toArray(colors, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }),
  );
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  return mesh;
}

function makeWater(): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(8000, 3600);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: RIVER }));
  mesh.position.set(0, -1.28, -44 - 1720);
  return mesh;
}

function makeClouds(): THREE.Mesh {
  const rand = mulberry32(77);
  const batch = new StaticBatch();
  const puff = new THREE.IcosahedronGeometry(1, 0);
  for (let i = 0; i < 14; i++) {
    const a = rand() * Math.PI * 2;
    const r = 1000 + rand() * 2000;
    const cx = Math.cos(a) * r;
    const cz = Math.sin(a) * r;
    const cy = 440 + rand() * 220;
    const s = 70 + rand() * 80;
    for (let k = 0; k < 3; k++) {
      batch.add(
        puff,
        0xffffff,
        cx + (k - 1) * s * 0.85,
        cy + (k === 1 ? s * 0.1 : 0),
        cz + (rand() - 0.5) * s * 0.35,
        0,
        rand() * 3,
        0,
        s * (0.85 + rand() * 0.35),
        s * 0.28,
        s * 0.52,
      );
    }
  }
  const mesh = batch.build();
  mesh.frustumCulled = false;
  return mesh;
}

function addHorizon(batch: StaticBatch) {
  const sand = 0xe9dcc8;
  const scrub = 0x8a9b5c;
  const earth = 0x7c6e55;
  batch.box(5200, 0.12, 140, sand, 0, -0.05, -1080);
  batch.box(5200, 28, 90, sand, 0, 14, -1180);
  const rand = mulberry32(31);
  for (let i = -8; i <= 8; i++) {
    const h = 90 + rand() * 70;
    const cone = new THREE.ConeGeometry(280 + rand() * 120, h, 6, 3, true);
    cone.translate(0, h / 2, 0);
    batch.add(cone, (_x, y) => (y > h * 0.55 ? scrub : earth), i * 420 + (rand() - 0.5) * 160, -6, -1280 - rand() * 180);
  }
}

/** Swan Bell Tower — copper sail shells + teal glass spire. */
function addBellTower(batch: StaticBatch) {
  const x = 10;
  const z = -360;
  const copper = 0xa8683a;
  const copperDark = 0x7a4a28;
  const glass = 0x5aa8b0;
  const glassLight = 0x8fd0d8;

  batch.box(22, 8, 22, 0xc8cdd2, x, 4, z);
  batch.add(new THREE.CylinderGeometry(5.5, 7, 42, 8), glass, x, 29, z);
  for (let band = 0; band < 6; band++) {
    batch.add(new THREE.CylinderGeometry(5.3 - band * 0.15, 5.5 - band * 0.15, 4, 8), glassLight, x, 12 + band * 6.5, z);
  }

  for (const side of [-1, 1] as const) {
    const sail = new THREE.ConeGeometry(28, 118, 4, 1, false);
    sail.rotateY(Math.PI / 4);
    sail.translate(0, 59, 0);
    batch.add(sail, copper, x + side * 20, 8, z, 0, side * 0.22, 0, 1, 1, 0.62);
    batch.add(sail, copperDark, x + side * 18, 8, z + side * 2, 0, -side * 0.18, 0, 0.92, 1, 0.55);
  }

  const spire = new THREE.ConeGeometry(3.2, 210, 6);
  spire.translate(0, 105, 0);
  batch.add(spire, glass, x, 72, z);
  batch.add(new THREE.CylinderGeometry(0.35, 0.9, 36, 6), 0xd8dde2, x, 226, z);
}

/** Crawley Edge boatshed — blue shed on a wooden jetty. */
function addBoatshed(batch: StaticBatch) {
  const cx = -430;
  const cz = -500;
  const blue = 0x2f97d5;
  const wood = 0x8b7355;
  const white = 0xf4f6f8;

  for (let i = 0; i < 14; i++) {
    const t = (i - 6.5) / 6.5;
    batch.box(5, 0.5, 18, wood, cx + t * 8, -0.4, cz + 40 + i * 11);
  }
  batch.box(5, 2.2, 168, wood, cx, 0.5, cz + 120);
  for (const side of [-1, 1] as const) {
    batch.box(0.6, 2.4, 168, 0x5c4a38, cx + side * 2.6, 1.3, cz + 120);
  }

  batch.box(22, 14, 18, blue, cx, 9, cz);
  batch.box(24, 1.2, 20, white, cx, 16.2, cz);
  batch.box(26, 3, 22, blue, cx, 18.5, cz, 0, 0, 0);
  batch.box(8, 10, 0.8, white, cx, 9, cz + 9.2);
  batch.box(4, 4, 0.6, white, cx - 6, 10, cz + 9.1);
  batch.box(4, 4, 0.6, white, cx + 6, 10, cz + 9.1);
  for (const px of [-6, 6] as const) {
    batch.box(0.35, 3.6, 0.35, 0x2b3038, px + cx, 7.8, cz + 9.1);
    batch.box(0.35, 3.6, 0.35, 0x2b3038, px + cx, 7.8, cz + 9.1 + 3);
  }
  batch.box(5, 11, 5, 0x4a4036, cx - 8, -2, cz + 4);
  batch.box(5, 11, 5, 0x4a4036, cx + 8, -2, cz + 4);
}

/** Matagarup Bridge — interlocking white + black swan-neck arches. */
function addMatagarupBridge(batch: StaticBatch) {
  const cx = 300;
  const cz = -470;
  const deckY = 38;
  const white = 0xf2f4f6;
  const black = 0x25282c;

  batch.box(360, 3, 22, 0xc5cdd4, cx, deckY, cz);
  for (let x = cx - 150; x <= cx + 150; x += 14) {
    batch.box(0.6, deckY - 4, 0.6, 0x9aa3aa, x, (deckY - 4) / 2, cz);
  }

  const arch = (x: number, z: number, h: number, color: number, lean: number) => {
    const segs = 9;
    for (let i = 0; i < segs; i++) {
      const u = i / (segs - 1);
      const ang = Math.PI * u;
      const y = deckY + 8 + Math.sin(ang) * h;
      const dx = (u - 0.5) * 120;
      batch.box(14, 3.5, 10, color, x + dx, y, z, 0, lean * (u - 0.5), 0);
    }
  };

  arch(cx, cz - 10, 95, white, -0.08);
  arch(cx + 8, cz + 8, 88, black, 0.1);
  arch(cx - 120, cz, 52, white, -0.05);
  arch(cx + 125, cz, 48, black, 0.06);

  batch.box(38, 5, 12, white, cx, deckY + 98, cz - 12);
  for (let i = 0; i < 8; i++) {
    const t = i / 7;
    const x = cx - 60 + t * 120;
    const h = deckY + 55 + Math.sin(t * Math.PI) * 40;
    batch.box(0.5, h - deckY, 0.5, 0x8b939c, x, deckY + (h - deckY) / 2, cz + 9);
  }
}

/** Elizabeth Quay — nested white light rings (Spanda). */
function addElizabethQuay(batch: StaticBatch) {
  const cx = -190;
  const cz = -330;
  const ringColor = 0xf6f8fa;
  const plinth = 0xdce3ea;
  batch.box(140, 2, 80, plinth, cx, 1, cz);
  for (let i = 0; i < 6; i++) {
    const scale = 1 - i * 0.13;
    const torus = new THREE.TorusGeometry(1, 0.11, 6, 20);
    torus.rotateY(Math.PI / 2);
    batch.add(torus, ringColor, cx + i * 7, 52 * scale, cz, Math.PI / 2, 0, 0, 34 * scale, 68 * scale, 34 * scale);
  }
}

function addPerthCollage(batch: StaticBatch) {
  addHorizon(batch);
  addElizabethQuay(batch);
  addBellTower(batch);
  addBoatshed(batch);
  addMatagarupBridge(batch);
}

export function buildPerthBackdrop(): Backdrop {
  const group = new THREE.Group();
  const sky = makeSky();
  group.add(sky);
  group.add(makeWater());
  group.add(makeClouds());

  const far = new StaticBatch();
  addPerthCollage(far);
  const farMesh = far.build();
  farMesh.frustumCulled = false;
  group.add(farMesh);

  const pirateShip = makePirateShip();
  group.add(pirateShip);

  return {
    group,
    followCamera(pos) {
      sky.position.copy(pos);
    },
    setPirateShip(show: boolean) {
      pirateShip.visible = show;
    },
  };
}