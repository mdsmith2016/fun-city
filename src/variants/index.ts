import { cltVariant } from './clt';
import { cousinsVariant } from './cousins';
import { funCityVariant } from './funCity';
import { VARIANT_DIRS } from './paths';
import type { GameVariant } from './types';

export type { GameVariant, VeeEvent, CollectRules, ProgressionLabels } from './types';

const VARIANTS: Record<GameVariant['id'], GameVariant> = {
  funCity: funCityVariant,
  clt: cltVariant,
  cousins: cousinsVariant,
};

/** A variant is picked when its folder is a path segment (any case), at the site root or under a Pages subpath. */
export function detectVariantId(): GameVariant['id'] {
  const segments = window.location.pathname.toLowerCase().split('/');
  const ids = Object.keys(VARIANT_DIRS) as (keyof typeof VARIANT_DIRS)[];
  return ids.find((id) => segments.includes(VARIANT_DIRS[id].toLowerCase())) ?? 'funCity';
}

let active: GameVariant | null = null;

export function getVariant(): GameVariant {
  if (!active) active = VARIANTS[detectVariantId()];
  return active;
}
