import { getVariant } from '../variants';
import { cousinsCityBlock, cousinsWaterBlock } from './cousinsBlocks';
import type { LevelOptions } from './level';

/** What the active variant changes about a block; `index` 0 is the one furthest from the water. */
export function variantBlock(index: number): Partial<LevelOptions> {
  if (getVariant().layout !== 'cousins') return {};
  return index === 0 ? { theme: 'colour', layout: cousinsCityBlock } : { layout: cousinsWaterBlock };
}
