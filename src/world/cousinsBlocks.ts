import { alfresco } from './alfresco';
import { gymnastics } from './gymnastics';
import { bench, ledge, rail, wall, type BlockLayout } from './level';

type Area = [x0: number, x1: number, z0: number, z1: number];

/** Local block coordinates. The dirt course site is left empty for its own builder. */
const DIRT: Area = [-58, -27, -40, 12];
const GYMNASTICS: Area = [-6, 20, -40, -12];
const ALFRESCO: Area = [-6, 20, -8, 20];

const inside = ([x0, x1, z0, z1]: Area, x: number, z: number) => x >= x0 && x <= x1 && z >= z0 && z <= z1;

export const cousinsCityBlock: BlockLayout = {
  plaza(ctx) {
    // The lane between the dirt course and the new areas.
    rail(ctx, -22, -32, -22, -14);
    ledge(ctx, -26, -36, -12, -36, 0.6);
    wall(ctx, -14, 0, -8, 0, 0.7);
    bench(ctx, -14, -8, 1, 0);

    // South of the dirt course.
    rail(ctx, -44, 14.5, -28, 14.5);
    rail(ctx, -44, 17.5, -32, 17.5, 0.5);

    gymnastics(ctx);
    alfresco(ctx);
  },
  blocks: (x, z) => inside(DIRT, x, z) || inside(GYMNASTICS, x, z) || inside(ALFRESCO, x, z),
  // Warm sandstone with a real contrast, so spawn doesn't read as the old grey plaza.
  tiles: [0xf0ce88, 0xc3924e],
};

/**
 * The water block keeps the standard plaza. Its west row is low to the north and the tall building behind it
 * starts further south, so the Bell Tower shows from the title camera and the spawn.
 */
export const cousinsWaterBlock: BlockLayout = {
  west: [
    [-76, -24.5, 28, 35, 5.5, 0xb69a82],
    [-78, 1.5, 32, 15, 30, 0x8d9aa5],
    [-76, 26, 28, 34, 26, 0xc4b8a4],
  ],
};
