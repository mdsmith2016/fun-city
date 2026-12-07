import { cltVariant } from './clt';
import { cousinsVariant } from './cousins';
import { funCityVariant } from './funCity';
import type { GameVariant } from './types';

export type { GameVariant, VeeEvent, CollectRules, ProgressionLabels } from './types';

/** Fun City at site root; Fun CLTy at `/CLT/`; Cousins at `/cousins/` (case-insensitive in dev). */
export function detectVariantId(): 'funCity' | 'clt' | 'cousins' {
  const p = window.location.pathname;
  if (/\/CLT\//i.test(p) || /\/CLT$/i.test(p)) return 'clt';
  if (/\/cousins\//i.test(p) || /\/cousins$/i.test(p)) return 'cousins';
  return 'funCity';
}

const VARIANTS: Record<ReturnType<typeof detectVariantId>, GameVariant> = {
  funCity: funCityVariant,
  clt: cltVariant,
  cousins: cousinsVariant,
};

let active: GameVariant | null = null;

export function getVariant(): GameVariant {
  if (!active) active = VARIANTS[detectVariantId()];
  return active;
}