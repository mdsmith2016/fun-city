import { funCityVariant } from './funCity';
import { COUSINS_ROSTER } from './cousinsRoster';
import type { GameVariant } from './types';

/** Cousins variant — Fun City rules with its own cast. */
export const cousinsVariant: GameVariant = {
  ...funCityVariant,
  id: 'cousins',
  skyline: 'perth',
  roster: COUSINS_ROSTER,
};