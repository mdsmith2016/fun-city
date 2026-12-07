import * as THREE from 'three';
import { flatMaterial } from '../utils/lowpoly';

function shipPart(w: number, h: number, d: number, color: number, x: number, y: number, z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), flatMaterial(color));
  mesh.position.set(x, y, z);
  return mesh;
}

/** Low-poly ship on the inlet — visible only for Pirate James. */
export function makePirateShip(): THREE.Group {
  const g = new THREE.Group();
  g.visible = false;
  g.position.set(42, -1.15, -188);
  const wood = 0x5c3a21;
  const deck = 0x7a5230;
  const sail = 0xf3efe4;
  g.add(shipPart(34, 5, 9, wood, 0, 1.2, 0));
  g.add(shipPart(28, 3, 8, deck, 0, 3.2, 0));
  g.add(shipPart(1.2, 22, 1.2, 0x4a3828, 0, 14, 0));
  const sailMesh = shipPart(16, 14, 0.35, sail, 0, 16, 0.5);
  sailMesh.rotation.y = Math.PI / 2;
  g.add(sailMesh);
  g.add(shipPart(4, 3, 10, wood, 0, 5, -5.5));
  return g;
}

/** Same ship mesh for the character-select stage (scaled down). */
export function makeSelectPirateShip(): THREE.Group {
  const ship = makePirateShip();
  ship.scale.setScalar(0.08);
  ship.position.set(-2.2, 2.4, -9.5);
  ship.rotation.y = 0.35;
  return ship;
}