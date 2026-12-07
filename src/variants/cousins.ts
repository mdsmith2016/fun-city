import { funCityVariant } from './funCity';
import type { GameVariant } from './types';

/** Cousins variant pack — scaffolded from Fun City settings; diverges in follow-up work. */
export const cousinsVariant: GameVariant = {
  ...funCityVariant,
  id: 'cousins',
};