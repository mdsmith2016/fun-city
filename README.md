# Fun City

A roadmap planning simulator

A small low-poly skateboarding demo in the browser: pick a skater, free-ride one small city block, ollie onto rails/ledges/benches, chain tricks into lines. Vite + TypeScript + three.js. Keyboard only, no textures, no assets, all art built in code. In-jokes for some of the skate dev-team - all meant in jest for wonderful people.

## Run

Requires Node 20.19+ (developed on Node 25).

```sh
npm install
npm run dev        # dev server at http://localhost:5173
npm run build      # typecheck + dist/ (Fun City), dist/CLT/ (Fun CLTy) and dist/cousins/ (Skate Cousins)
npm run preview    # serve dist/
npm run typecheck  # tsc only
```

`dist/` is a plain static site with relative asset paths. **Fun City** lives at the site root; **Fun CLTy** at `dist/CLT/`; **Skate Cousins** at `dist/cousins/` (GitHub Pages: `…/fun-city/`, `…/fun-city/CLT/` and `…/fun-city/cousins/`). Locally, dev and preview serve all three at `/`, `/CLT/` and `/cousins/`. Variant packs live in `src/variants/`; a `CLT` or `cousins` segment in the pathname (any case) selects that variant, and the folder names are listed once in `src/variants/paths.ts`. Each variant also names its `backdrop`, the view across the water: Vancouver (Fun City, Fun CLTy) or Perth (Skate Cousins). Skate Cousins also sets `layout`, so its first block is in full colour with a dirt-bike course, a gymnastics area and a backyard alfresco (the others keep the grey MVP block). A variant can also set `freePlay` (only Skate Cousins does; see [Levels and progression](#levels-and-progression)). Serve over http, not `file://`.

## Controls

| Key | Action |
| --- | --- |
| `W` | push (hold to speed up) |
| `S` | brake |
| `A` / `D` | steer |
| `Space` | ollie (also hops off a grind) |
| `C` | kickflip |
| `V` | heelflip |
| `B` | pop shove-it |
| `N` | impossible |
| `M` | 360 spin |
| `Esc` | pause menu (resume / back to character select) |
| `U` | debug: complete the current level/season (nothing in free play) |
| `Enter` | dismiss Vee's message box (free play has none) |
| `` ` `` | debug overlay (fps, draw calls, speed) |

Menus: `Enter`/`Space` confirm, `A`/`D` pick a skater, `W`/`S` move in the pause menu. Mouse works on the buttons too. Arrow keys mirror WASD.

Air tricks are scored when you land. Landing on a rail/ledge/wall/bench/curb/barrier sticks automatically: rails give grinds (50-50, Nosegrind, 5-0, Boardslide, Lipslide), everything else gives slides ("Bench Boardslide", "Curb Slide", ...) named from your approach angle and side. Landings never fail.

Scoring: each new trick bumps the multiplier (x1 -> x1.5 -> x2 ... max x5), repeats are worth half, grinds pay per second. A line ends after ~2.4s on the ground without scoring and its total banks into your score.

## Levels and progression

The roadmap below is Fun City and Fun CLTy. **Skate Cousins is in free play** (`freePlay` on its variant): both blocks are open from the start with no barriers or signs, choosing a skater goes straight to riding, and there are no Vee messages, collectables, phase label or counters, so nothing advances and `U` does nothing. Its first block has its own layout (`cousinsBlocks.ts`, with `gymnastics.ts` and `alfresco.ts`) and a dirt-bike course (`dirtCourse.ts`), where slides read Beam, Vault, Mat, Table and BBQ. To bring the roadmap back with new content, drop `freePlay` in `cousins.ts` and give the variant its own `vee` and `collect`.

Two blocks share one layout (`level.ts`) and sit in a line toward the water. **Phase: MVP** is the grey block (every colour collapsed to grey, props reduced to plain boxes); **Phase: RSP** is the colourful block that meets the seawall. Until RSP unlocks, MVP's water-facing edge is closed by construction barriers and "ROADMAP UNDER CONSTRUCTION" signs, with unfinished roads fading out beyond them. Unlocking sinks the barriers for good and raises the RSP block; you can skate back and forth freely.

**Fun City:** each block holds 12 collectables (4 Jira, 4 clocks, 4 Miro). Collect all 12 to advance. **Fun CLTy:** 10 North Star icons spawn; collecting **9 of 10** advances the phase (the tenth is the joke — you never need it). Placement rules are the same otherwise (~two thirds at grind height).

Completing a phase starts the next (RSP, then **Season: 1**, 2, 3…). Seasons re-randomise collectables and re-dress the skater. Vee copy lives in `src/variants/funCity.ts` and `src/variants/clt.ts`.

## Children

Skate Cousins' skaters set `height` (0..1) and optionally `build` (0..1, 0.5 average). A child is the adult rig scaled uniformly about the deck top, with a caricature head on its own neck joint, so knees and feet behave the same at every size. A short leg can't reach the road past the tail, so children push and brake with the back foot beside the board. Leave `height` unset for an adult.

Debug: `U` completes the current block as if everything were collected (not in free play). Nothing is saved; each run starts at MVP, or with the whole map open in free play. The collectable icons are drawn in `src/game/collectIcons.ts` (swap a draw function for `drawImage` to use real art).

## Layout

```
index.html               page shell, mounts #app
vite.config.ts           relative base, variant path rewrites, chunk warning limit
src/
  main.ts                bootstrap (exposes window.__game in dev only)
  core/
    renderer.ts          WebGLRenderer + resize
    scene.ts             scene/fog/camera, hemisphere + shadow-casting sun that follows the player
    loop.ts              fixed-timestep loop (60 Hz update, interpolated render)
    quality.ts           adaptive pixel ratio to hold ~30fps on weak GPUs
  input/keyboard.ts      polled keyboard: isDown / justPressed / justReleased / axis; releases on blur
  game/
    game.ts              state machine: title -> select -> playing <-> paused/Vee message; wires everything
    collectables.ts      the 12 instanced icons: placement, bobbing, pickup
    collectIcons.ts      canvas art for Jira / clock / Miro icons
    progression.ts       Phase MVP -> Phase RSP -> Season N label/state
    vee.ts               VeeEvent type only (copy in variants/)
    select.ts            character-select stage (3D line-up of the roster)
    followCamera.ts      third-person chase camera
    tricks.ts            five air tricks + grind/slide classification and names
    scoring.ts           score, combo multiplier, line total/banking
  variants/
    funCity.ts           Fun City title, roster ref, collect rules, Vee copy
    clt.ts               Fun CLTy variant pack
    cltRoster.ts         the Fun CLTy cast
    cousins.ts           Skate Cousins variant pack (own cast, Perth backdrop, free play)
    cousinsRoster.ts     the eight children
    paths.ts             folder each variant is served from (shared with vite.config.ts)
    types.ts             GameVariant
    index.ts             pick the active variant from the pathname
  entities/
    skaterModel.ts       low-poly skater + board from boxes, procedural pose (2-bone leg IK)
    roster.ts            Fun City's 19 skaters (fixed, pre-shuffled order; per-skater options are listed at the top of the file)
    player.ts            arcade physics: ground / air / grind modes, collisions, animation state
  world/
    level.ts             the one block layout (ground, plaza, rails/ledges/walls/benches, trees, lamps, perimeter) + grey/colour options
    world.ts             assembles the two levels in a line, unlocking/reset, bounds/colliders
    gate.ts              construction barriers, canvas-texture signs, fading roads
    backdrop.ts          builds the active variant's backdrop (Vancouver or Perth)
    skyline.ts           Vancouver: sky, water, mountains, Canada Place, Lions Gate Bridge, Harbour Centre, Science World
    layouts.ts           gives each block the active variant's own layout, if it has one
    cousinsBlocks.ts     Skate Cousins: first-block props, and the west buildings that frame the Bell Tower
    gymnastics.ts        gym floor, vaulting horse, parallel bars, balance beam, crash mats
    alfresco.ts          backyard patio: roof, table and benches, barbecue, shell sandpit
    perth.ts             Perth: Swan River, beach, Bell Tower, Crawley boatshed, Elizabeth Quay rings, Matagarup Bridge
    dirtCourse.ts        Skate Cousins' dirt-bike course: heightfield, dirt, tyre stacks, hay bales, start gate, parked bike
    types.ts             Obstacle / World types
  ui/
    ui.ts, style.css     HTML/CSS overlays: title, select, pause, HUD
  debug/overlay.ts       fps / draw calls / triangles overlay
  utils/
    batch.ts             StaticBatch: merge many coloured primitives into one mesh
    lowpoly.ts           flat-shaded material cache, jitter(), seeded PRNG
    math.ts              clamp, lerp, damp, angle helpers
```

## Notes

- The ground is flat (y = 0) except for Skate Cousins' dirt-bike course on the first block (`dirtCourse.ts`): a heightfield that `World.groundHeight` samples and the dirt is drawn from. The skater follows and tilts with it, and a fast enough run off a jump's lip gets air.
- Obstacles are line segments with a width and a flat top; grind/slide capture, ground collision and bounds are all simple 2D checks in `player.ts`. No physics library.
- Static art is merged per category (ground, props, buildings, backdrop) so a frame is ~75 draw calls, most of them the skater and its shadow.
- Placeholder content: skater names/outfits, the title "Fun City", and the world layout are all easy to swap (`roster.ts`, `ui.ts`, `world.ts` `buildProps`).
