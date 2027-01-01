import type * as THREE from 'three';
import { getVariant } from '../variants';
import { applyPerthSky, buildPerthBackdrop } from './perth';
import { buildBackdrop, type Backdrop } from './skyline';

/** The active variant's view across the water. A scene from createScene() gets its haze matched to that sky. */
export function buildVariantBackdrop(scene: THREE.Scene): Backdrop {
  if (getVariant().backdrop === 'perth') {
    applyPerthSky(scene);
    return buildPerthBackdrop();
  }
  return buildBackdrop();
}
