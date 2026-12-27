# Brick kit

Import from `src/bricks`. See every part at `/dev.html?module=bricks` (source: `src/dev/gallery.ts`, a working example of each call).

## Scale and axes
- 1 unit = 1 stud. `PLATE_H` 0.4, `BRICK_H` 1.2. A figure is about 4.5 tall, a storey about 8, a door about 2.5 × 6.4.
- y is up. Every part's origin is the **centre of its bottom face**. Fronts face **+z**.
- Colours are `0xRRGGBB` numbers. Start from `PALETTE`; `shade(color, ±0.05)` varies one.

## BrickBatch: build static things
```ts
const b = new BrickBatch();
b.at(12, 0, -4, Math.PI / 2, () => {          // moved and turned local frame, nests
  b.brick(0, 0, 0, 4, 2, { color: PALETTE.ochre });              // studded, w × d in studs, h: PLATE_H for a plate
  b.block(0, 1.2, 0, 3, 0.4, 2, { color, finish: 'matte' });     // smooth, bevelled: w, h, d
});
group.add(b.build());
```
| Call | Part |
|---|---|
| `block(x,y,z,w,h,d,o)` `brick(x,y,z,w,d,o)` `slope(x,y,z,w,h,d,o)` | Box, studded brick, wedge (high at −z) |
| `round(x,y,z,r,h,{rTop,segments,flat})` `sphere(x,y,z,r,{faceted})` | Cylinder or cone, ball |
| `studs(x,y,z,w,d,{density,rand})` `leaf(x,y,z,size,o)` | Stud grid, faceted leaf plate |
| `add(geometry,x,y,z,o,scale)` | Your own geometry. Wrap it in `cached(key, make)` and `normalize` |
| `transform(matrix, fn)` | Any transform, for tilt or scale |

Options: `color`, `finish`, `rot: [x, y, z]`, `bevel`.

**Cost.** `build()` instances any part used 8+ times and merges the rest per finish. Put a whole street in one or a few batches. Reuse sizes: each new size of a repeated part is a draw call. For something that moves as one (a car), use its own batch with `build({ mode: 'all' })`, which gives one mesh per finish. Free it with `disposeGroup(group)`. Never dispose kit geometry or materials.

## Finishes
`gloss` plastic, `matte` (the black cafe), `metal`, `glass` (clear), `leaf` (two-sided), `window` (dark by day; about 75% light up one by one at night), `lamp` (lit at night), `neon` (always lit, stronger at night).
main calls `setNight(view.night)`, so nobody else does. For a plain mesh use `solidMaterial(color, finish)` (shared) or `ownMaterial` (yours to animate and dispose).
Glowing parts do not light their surroundings. Add a few real `PointLight`s where it matters; keep them few and without shadows.

## Walls and what goes on them
```ts
const [door, win] = brickWall(b, { w: 14, h: 24, color, accents: [..], openings: [{ x: -4, y: 0, w: 2.5, h: 6.4 }, { x: 3, y: 1.6, w: 6, h: 4.8 }] });
brickDoor(b, { ...door, color, transom: true });
brickWindow(b, { ...win, frame: PALETTE.cream, style: 'shop' });
```
Wall frame: x centred on the wall, y up from its base, outer face at z = 0. An opening is centre x, bottom y, w, h. `brickWall` snaps openings to courses (0.8) and half studs and **returns the snapped list: use that**. A wall has one skin; for the side or back of a building use another `b.at(..., rotY, ...)`.

| Part | Notes |
|---|---|
| `brickWindow` | style `sash`, `grid`, `shop`, `tall`; `sill`, `lintel`, `shutters`, `curtains`, `light` |
| `brickDoor` | `glazed`, `transom` |
| `awning` | `{x, y, w, out, drop, colors: [a, b]}`, y is the top edge |
| `cornice` | `{y, w, color}`, about 1.6 high |
| `flowerBox` | `{x, y, z, w, flowers}` |
| `brickSign(b, text, x, y, z, {height, color, finish, board, legs})` | Raised letters A–Z 0–9 `& ' - . ! $ % + /`. `signWidth(text, height)` |

## Free-standing
`stoop`, `railing` (along x), `lampPost` (arm to +z), `leafTree({season, blossom, h, r, seed})`, `cypress`, `paving`, `studdedPlate`, `cafeTable({parasol})`, `chair` (seat height matches the sit pose), `roofVent`, `skylight`. Place them with `b.at`.

## Figures (chibi people)
```ts
const crowd = new MinifigCrowd(32);  group.add(crowd.group);
const fig = crowd.add(look);                       // MinifigLook from state, or randomLook(rand, season)
fig.position.set(x, 0, z); fig.heading = Math.PI;  // 0 faces +z
fig.pose = 'walk'; fig.speed = 5;                  // idle walk wave angry sit hold phone work; poses blend
fig.expression = 'happy'; fig.pick = `customer:${id}`;
crowd.update(dt);                                  // once per frame
fig.hand('R', cup.matrix); fig.headTop(v);         // after update; cup.matrixAutoUpdate = false, cup in the same parent as crowd.group
crowd.remove(fig);
```
One crowd costs about 25 draw calls for any number of figures, so use one crowd per module. `look` can be changed at any time. For `sit`, keep `position.y` at the floor.

## Picking
A plain object: `object.userData.pick = 'kettle'` (an ancestor works too). An InstancedMesh: `userData.picks[instanceId]`. Figures do it through `fig.pick`. Scenery is never tested, so it cannot block a click.
