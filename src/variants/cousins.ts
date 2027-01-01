import { COUSINS_ROSTER } from './cousinsRoster';
import { funCityVariant } from './funCity';
import type { GameVariant } from './types';

/** Fun City with a cast of children and Perth across the water. */
export const cousinsVariant: GameVariant = {
  ...funCityVariant,
  id: 'cousins',
  documentTitle: 'Fun Cousins',
  titleHtml: 'Fun <em>Cousins</em>',
  backdrop: 'perth',
  roster: COUSINS_ROSTER,
  vee: {
    ...funCityVariant.vee,
    start: funCityVariant.vee.start.replace(funCityVariant.documentTitle, 'Fun Cousins'),
  },
};
