import type { Appearance, HairStyle } from '../entities/skaterModel';
import { ROSTER } from '../entities/roster';

/** Pieces to mix for chaotic cousin outfits (no special modes or gag characters). */
const WARDROBE_POOL = ROSTER.filter(
  (a) => !a.walks && !a.blind && !a.pirateShip && !a.swearMouth && !a.name.includes('Angela'),
);

const MALE_HAIR: HairStyle[] = ['short', 'short', 'buzz'];
const FEMALE_HAIR: HairStyle[] = ['long', 'bob', 'ponytail', 'short'];

const COUSIN_SPECS: {
  name: string;
  gender: 'male' | 'female';
  hairStyle?: HairStyle;
  childHeight: number;
  build?: number;
  seed: number;
}[] = [
  { name: 'Max', gender: 'male', childHeight: 0, seed: 0xc0a57101 },
  { name: 'Ari', gender: 'male', childHeight: 1, seed: 0xc0a57102 },
  { name: 'Delilah', gender: 'female', hairStyle: 'long', childHeight: 0.7, build: 0.3, seed: 0xc0a57103 },
  { name: 'Neve', gender: 'female', hairStyle: 'long', childHeight: 0.4, build: 0.3, seed: 0xc0a57104 },
  { name: 'Zack', gender: 'male', childHeight: 0.5, build: 0.3, seed: 0xc0a57105 },
  { name: 'Toby', gender: 'male', childHeight: 0.4, build: 0.7, seed: 0xc0a57106 },
  { name: 'Hamish', gender: 'male', childHeight: 0.2, build: 0.6, seed: 0xc0a57107 },
  { name: 'Kirby', gender: 'female', childHeight: 0, seed: 0xc0a57108 },
];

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
  childHeight: number,
  build: number | undefined,
  seed: number,
): Appearance {
  const rng = mulberry32(seed);
  const donors = WARDROBE_POOL;
  const fabric = pick(rng, donors);
  const bottoms = pick(rng, donors);

  const look: Appearance = {
    name,
    gender,
    childHeight,
    ...(build !== undefined ? { build } : {}),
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

  const withScarf = donors.filter((d) => d.scarf);
  if (withScarf.length && rng() < 0.18) {
    look.scarf = pick(rng, withScarf).scarf;
  }

  return look;
}

/** Cousins cast — fixed names, genders, and childHeight; wardrobe seeded from the Fun City pool. */
export const COUSINS_ROSTER: Appearance[] = COUSIN_SPECS.map((s) => {
  const look = randomCousinLook(s.name, s.gender, s.hairStyle, s.childHeight, s.build, s.seed);
  if (s.name === 'Delilah') {
    const g = WARDROBE_POOL.find((d) => d.glasses) ?? WARDROBE_POOL[0];
    look.glasses = true;
    look.glassesColor = g.glassesColor;
  }
  return look;
});