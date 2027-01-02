import { COUSINS_ROSTER } from './cousinsRoster';
import { funCityVariant } from './funCity';
import type { GameVariant } from './types';

/**
 * Fun City with a cast of children, its own block layouts and Perth across the water, in free play for now.
 * To bring the roadmap back, drop `freePlay` and give this variant its own `vee` and `collect`.
 */
export const cousinsVariant: GameVariant = {
  ...funCityVariant,
  id: 'cousins',
  documentTitle: 'Skate Cousins',
  titleHtml: 'Skate <em>Cousins</em>',
  tagline: 'And their furry friends',
  backdrop: 'perth',
  freePlay: true,
  layout: 'cousins',
  roster: COUSINS_ROSTER,
};
