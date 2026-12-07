import type { Appearance, HairStyle } from '../entities/skaterModel';
import { ROSTER } from '../entities/roster';

/** Pieces to mix for chaotic cousin outfits (no special modes or gag characters). */
const WARDROBE_POOL = ROSTER.filter(
  (a) => !a.walks && !a.blind && !a.pirateShip && !a.swearMouth && !a.name.includes('Angela'),
);

const MALE_HAIR: HairStyle[] = ['short', 'short', 'buzz'];
const FEMALE_HAIR: HairStyle[] = ['long', 'bob', 'ponytail', 'short'];

function mulberry32(seed: number): () => number {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}

function randomCousinLook(
  name: string,
  gender: 'male' | 'female',
  hairStyle: HairStyle | undefined,
  seed: number,
): Appearance {
  const rng = mulberry32(seed);
  const donors = WARDROBE_POOL;
  const fabric = pick(rng, donors);
  const bottoms = pick(rng, donors);

  const look: Appearance = {
    name,
    gender,
    skin: pick(rng, donors).skin,
    hair: pick(rng, donors).hair,
    hairStyle: hairStyle ?? pick(rng, gender === 'male' ? MALE_HAIR : FEMALE_HAIR),
    top: fabric.top,
    topPattern: fabric.topPattern,
    topStyle: pick(rng, donors).topStyle,
    bottom: bottoms.bottom,
    bottomStyle: bottoms.bottomStyle,
    shoes: pick(rng, donors).shoes,
    board: pick(rng, donors).board,
  };

  if (rng() < 0.42) {
    const h = pick(rng, donors);
    if (h.cap !== undefined) {
      look.cap = h.cap;
      look.capDir = h.capDir;
    } else if (h.beanie !== undefined) look.beanie = h.beanie;
  }

  if (gender === 'male' && rng() < 0.28) look.stubble = pick(rng, donors).stubble ?? 0x6e6256;

  const withGlasses = donors.filter((d) => d.glasses);
  if (withGlasses.length && rng() < 0.38) {
    const g = pick(rng, withGlasses);
    look.glasses = true;
    look.glassesColor = g.glassesColor;
  }

  const withScarf = donors.filter((d) => d.scarf);
  if (withScarf.length && rng() < 0.18) {
    look.scarf = pick(rng, withScarf).scarf;
  }

  return look;
}

/** Cousins cast — fixed names and genders; everything else seeded from the Fun City wardrobe pool. */
export const COUSINS_ROSTER: Appearance[] = [
  randomCousinLook('Max', 'male', undefined, 0xc0a57101),
  randomCousinLook('Ari', 'male', undefined, 0xc0a57102),
  randomCousinLook('Delilah', 'female', 'long', 0xc0a57103),
  randomCousinLook('Neve', 'female', 'long', 0xc0a57104),
  randomCousinLook('Zack', 'male', undefined, 0xc0a57105),
  randomCousinLook('Toby', 'male', undefined, 0xc0a57106),
  randomCousinLook('Hamish', 'male', undefined, 0xc0a57107),
  randomCousinLook('Kirby', 'female', undefined, 0xc0a57108),
];