# Fun City

A roadmap planning simulator

A small low-poly skateboarding demo in the browser: pick a skater, free-ride one small city block, ollie onto rails/ledges/benches, chain tricks into lines. Vite + TypeScript + three.js. Keyboard only, no textures, no assets, all art built in code. In-jokes for some of the skate dev-team - all meant in jest for wonderful people.

## Run

Requires Node 20.19+ (developed on Node 25).

```sh
npm install
npm run dev        # dev server at http://localhost:5173
npm run build      # typecheck + dist/ (Fun City), dist/CLT/, dist/cousins/
npm run preview    # serve dist/
npm run typecheck  # tsc only
```

`dist/` is a plain static site with relative asset paths. **Fun City** at the site root; **Fun CLTy** at `dist/CLT/`; **Cousins** at `dist/cousins/` (GitHub Pages: `…/fun-city/`, `…/fun-city/CLT/`, `…/fun-city/cousins/`). Locally, dev serves `/`, `/CLT/`, and `/cousins/`. Variant packs live in `src/variants/`; pathname selects the pack (`/CLT`, `/cousins`, else Fun City). Each pack sets `skyline` (`vancouver` for Fun City and CLT, `perth` for Cousins). Serve over http, not `file://`.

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
| `U` | debug: complete the current level/season |
| `Enter` | dismiss Vee's message box |
| `` ` `` | debug overlay (fps, draw calls, speed) |

Menus: `Enter`/`Space` confirm, `A`/`D` pick a skater, `W`/`S` move in the pause menu. Mouse works on the buttons too. Arrow keys mirror WASD.

Air tricks are scored when you land. Landing on a rail/ledge/wall/bench/curb/barrier sticks automatically: rails give grinds (50-50, Nosegrind, 5-0, Boardslide, Lipslide), everything else gives slides ("Bench Boardslide", "Curb Slide", ...) named from your approach angle and side. Landings never fail.

Scoring: each new trick bumps the multiplier (x1 -> x1.5 -> x2 ... max x5), repeats are worth half, grinds pay per second. A line ends after ~2.4s on the ground without scoring and its total banks into your score.

## Levels and progression

Two blocks share one layout (`level.ts`) and sit in a line toward the water. **Phase: MVP** is the grey block (every colour collapsed to grey, props reduced to plain boxes); **Phase: RSP** is the colourful block that meets the seawall. Until RSP unlocks, MVP's water-facing edge is closed by construction barriers and "ROADMAP UNDER CONSTRUCTION" signs, with unfinished roads fading out beyond them. Unlocking sinks the barriers for good and raises the RSP block; you can skate back and forth freely.

**Fun City:** each block holds 12 collectables (4 Jira, 4 clocks, 4 Miro). Collect all 12 to advance. **Fun CLTy:** 10 North Star icons spawn; collecting **9 of 10** advances the phase (the tenth is the joke — you never need it). Placement rules are the same otherwise (~two thirds at grind height).

Completing a phase starts the next (RSP, then **Season: 1**, 2, 3…). Seasons re-randomise collectables and re-dress the skater. Vee copy lives in `src/variants/funCity.ts`, `clt.ts`, and `cousins.ts` (cousins currently mirrors Fun City).

Debug: `U` completes the current block as if everything were collected. Nothing is saved; each run starts at MVP. The collectable icons are drawn in `src/game/collectIcons.ts` (swap a draw function for `drawImage` to use real art).

## Layout

```
index.html               page shell, mounts #app
vite.config.ts           relative base, chunk warning limit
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
  variants/
    funCity.ts           Fun City title, roster ref, collect rules, Vee copy
    clt.ts               Fun CLTy variant pack
    cousins.ts           Cousins variant pack (scaffold from Fun City)
    index.ts             detect path, export active variant
    select.ts            character-select stage (3D line-up of the roster)
    followCamera.ts      third-person chase camera
    tricks.ts            five air tricks + grind/slide classification and names
    scoring.ts           score, combo multiplier, line total/banking
  entities/
    skaterModel.ts       low-poly skater + board from boxes, procedural pose (2-bone leg IK)
    roster.ts            the 19 skaters (fixed, pre-shuffled order; per-skater options are listed at the top of the file)
    player.ts            arcade physics: ground / air / grind modes, collisions, animation state
  world/
    level.ts             the one block layout (ground, plaza, rails/ledges/walls/benches, trees, lamps, perimeter) + grey/colour options
    world.ts             assembles the two levels in a line, unlocking/reset, bounds/colliders
    gate.ts              construction barriers, canvas-texture signs, fading roads
    skyline.ts           Vancouver backdrop + buildBackdrop(skyline); skylinePerth.ts for Cousins
    skylinePerth.ts      Perth Swan River collage (Bell Tower, boatshed, Matagarup, Elizabeth Quay)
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

- World is flat (y = 0). Obstacles are line segments with a width and a flat top; grind/slide capture, ground collision and bounds are all simple 2D checks in `player.ts`. No physics library.
- Static art is merged per category (ground, props, buildings, backdrop) so a frame is ~75 draw calls, most of them the skater and its shadow.
- Placeholder content: skater names/outfits, the title "Fun City", and the world layout are all easy to swap (`roster.ts`, `ui.ts`, `world.ts` `buildProps`).
