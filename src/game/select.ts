import * as THREE from 'three';
import { addDefaultLights, createCamera, type Lights } from '../core/scene';
import { PlinthHop } from '../entities/plinthHop';
import { SkaterRig, neutralPose } from '../entities/skaterModel';
import { getVariant } from '../variants';

const ROSTER = getVariant().roster;
import { makeSelectPirateShip } from '../world/skyline';
import { damp, lerp } from '../utils/math';

/** Base facing is a side profile; turn it 20 degrees toward the camera so faces show more often. */
const FACE_CAMERA = (20 * Math.PI) / 180;
const PLINTH = 0x55657c;
const PLINTH_SELECTED = 0x6e7d94;

/** Little stage with the whole roster in a row; the camera slides along to the selected skater. Rendered with the shared renderer while on the select screen. */
export class CharacterSelect {
  readonly scene = new THREE.Scene();
  readonly camera = createCamera(36);
  index = 0;

  private readonly rigs: SkaterRig[] = [];
  private readonly platforms: THREE.Mesh[] = [];
  private readonly scales: number[] = [];
  private readonly plinthHops: Array<PlinthHop | undefined> = [];
  private time = 0;
  private camX = 0;
  private prevIndex = 0;
  private readonly lights: Lights;
  private readonly pirateShip = makeSelectPirateShip();

  constructor() {
    const stageSky = 0x7d92ad;
    this.scene.background = new THREE.Color(stageSky);
    this.scene.fog = new THREE.Fog(stageSky, 14, 30);
    this.lights = addDefaultLights(this.scene, 8);
    this.lights.follow(0, 0, 0);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(40, 24).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial({ color: 0x5c7088 }),
    );
    floor.receiveShadow = true;
    this.scene.add(floor);
    this.scene.add(this.pirateShip);

    ROSTER.forEach((appearance, i) => {
      const rig = new SkaterRig(appearance);
      const x = this.slotX(i);
      rig.root.position.set(x, 0.12, 0);
      this.scene.add(rig.root);
      this.rigs.push(rig);
      this.scales.push(1);
      this.plinthHops.push(appearance.dogSuit?.selectHop ? new PlinthHop() : undefined);

      const platform = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 1.05, 0.12, 10),
        new THREE.MeshLambertMaterial({ color: PLINTH, flatShading: true }),
      );
      platform.position.set(x, 0.06, 0);
      platform.receiveShadow = true;
      this.scene.add(platform);
      this.platforms.push(platform);
    });

    this.camX = this.slotX(0);
    this.placeCamera();
  }

  private slotX(i: number): number {
    return (i - (ROSTER.length - 1) / 2) * 2.3;
  }

  private placeCamera(): void {
    this.camera.position.set(this.camX, 1.4, 8.8);
    this.camera.lookAt(this.camX, 0.15, 0);
  }

  move(dir: -1 | 1): void {
    this.index = (this.index + dir + ROSTER.length) % ROSTER.length;
  }

  update(dt: number): void {
    this.time += dt;
    if (this.index !== this.prevIndex) {
      this.plinthHops[this.index]?.nudge();
      this.prevIndex = this.index;
    }
    this.camX = lerp(this.camX, this.slotX(this.index), damp(6, dt));
    this.placeCamera();
    this.lights.follow(this.camX, 0, 0);
    this.rigs.forEach((rig, i) => {
      const selected = i === this.index;
      // Only the few skaters near the camera can be seen; skip drawing the rest.
      const near = Math.abs(this.slotX(i) - this.camX) < 8;
      rig.root.visible = near;
      this.platforms[i].visible = near;
      (this.platforms[i].material as THREE.MeshLambertMaterial).color.setHex(selected ? PLINTH_SELECTED : PLINTH);
      if (!near) return;
      const k = damp(10, dt);
      this.scales[i] = lerp(this.scales[i], selected ? 1.12 : 0.92, k);
      rig.root.scale.setScalar(this.scales[i]);

      const sway = Math.sin(this.time * 0.9) * 0.55;
      const lookIn = -Math.sign(rig.root.position.x - this.camX) * 0.3;
      const hop = this.plinthHops[i];
      const base = rig.appearance.walks ? 0 : Math.PI / 2 - FACE_CAMERA;
      const pose = neutralPose();
      pose.crouch = selected ? 0.3 + 0.08 * Math.sin(this.time * 3) : 0.2;
      pose.armSpread = selected ? 0.35 + 0.1 * Math.sin(this.time * 2.2) : 0.2;
      if (rig.appearance.blind) {
        pose.armReach = 0.88;
        pose.armSpread = 0.22;
      }
      if (rig.appearance.walks) pose.crouch *= 0.3;

      rig.root.position.y = 0.12;
      rig.root.rotation.y = base + (selected ? sway : lookIn);
      if (hop) {
        const climb = hop.step(dt);
        hop.applyPose(pose);
        rig.root.rotation.y += hop.spinYaw;
        rig.root.position.y += hop.height;
        rig.flaps?.step(climb, dt);
      } else {
        rig.flaps?.rest();
      }
      rig.apply(pose);
    });
    this.pirateShip.visible = !!ROSTER[this.index].pirateShip;
  }
}
