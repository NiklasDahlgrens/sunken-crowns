<!-- Written by docs/areas/make-guides.mjs from order.mjs and figures.mjs: change it there. -->

# Moonlit Sanctum

Mist-Hollow Shrine · `mist_sanctum` · number 16 of 17

- Save as `assets/areas/mist_sanctum.jpg`, 1344 × 756 pixels, JPEG quality 88 to 92, sRGB.
- Image 1, style: `assets/city_mist_hollow.jpg`
- Image 2, floor plan: `docs/areas/guides/mist_sanctum.png`
- Another version of this place may be made from `assets/cg_mist_sanctum.jpg`. If `assets/areas/mist_sanctum.jpg` exists already, look at it first: this painting is only worth making if that one does not hold up.

![Floor plan](../guides/mist_sanctum.png)

Green: ground to walk on, stays empty. White dots: places for people. Yellow square: the hidden corner. Arrows: ways out. Gray figures: a grown-up at the back and at the front. Gray-green: land one cannot walk on.

## The place

A round court on the summit. A stone haribon as high as a tower spreads its wings around a floating crystal. Here the First Falconer let go of the first eagle.

It is the oldest place of Tala’s craft, and the way into the Mythic Trial.

| Mood |  |
| --- | --- |
| Hour | a night with a full moon |
| Light | bright silver moonlight from the left, a turquoise glow from the crystal, pale stone |
| Palette | silver, teal and pearl; the crystal turquoise; a trace of gold on the eagle’s beak and claws |
| Different from the rest of the city | The shrine is an aqua dawn, the fen violet with amber, the chapel green and gold. Only the sanctum is moonlight. |

## Prompt

Paste it in one piece and attach the pictures in the order above. Without room for pictures, the prompt still works; leave out the two sentences about them.

```text
Paint one wide storybook scene, 16:9. Image 1 is the style reference: use its brush, paper, ink lines and materials (gray-green mossy flagstones, carved round gates, celadon stone lanterns, gnarled trees, tall rock pillars in white mist), as if the same painter had gone on to the next place, but none of its buildings, and not its hour or colors of the sky. Image 2 is only a floor plan: take over what lies where, never its flat colors, lines, arrows, letters or gray figures. Technique: traditional watercolor on visibly grained paper, dark sepia ink outlines of uneven width, heavier around silhouettes and thin inside, soft washes, loving handmade detail. View: looking down at about 30 degrees, as from a third-floor window, straight ahead, level horizon, mild perspective.
A round stone court on a mountain top above the mist, under a bright full moon. A gigantic pale stone eagle with a feather crest spreads its wings; before its breast floats a turquoise crystal with golden rings. Broken white columns, a small still pool. Silver and teal. Awe without fear, as bright as a night can be.
Light: bright silver moonlight from the left, a turquoise glow from the crystal, pale stone. Hour: a night with a full moon.
Layout from back to front, in percent of the picture, x from the left, y from the top (never paint the numbers): a teal night sky with a large full moon at the upper left and a few stars (x 0–100, y 0–36); tall rock pillars in white mist, silver-blue (x 0–100, y 30–60); the landmark: a huge eagle of pale stone with a feather crest, wings spread wide, standing on a low round plinth (x 12–88, y 4–62); a glowing turquoise crystal with two thin golden rings, floating in front of the eagle’s breast (x 45–55, y 22–42); a tiny stone cell with a mossy roof (x 71–83, y 41–62); a broken white column (x 5–10, y 32–70); a second one, shorter (x 18–22, y 38–63); a third one with a celadon lantern on it (x 90–95, y 32–70); a small still pool with a flat stone rim that mirrors the moon (x 12–41, y 75–87).
Ground: pale stone slabs in circles, bright in the moonlight, wide and open.
Ways out, as wide as three people and free: at the lower edge, x 70: broad steps lead down and out; at the left edge, y 92: a path of flat stones leads out.
Doors: a low round door (x 77, foot at y 63.5, 11.1 high).
Low details beside the ground, never in the way: a stone bench (88, 80); a low stone lantern (52, 86).
A hidden corner: the corner behind the shorter left column (15, 67).
Scale: a grown-up would be 8 high at y 64 and 11.5 high at y 94; doors clearly higher than that, railings to the hip.
Paint these whole, each with a closed ink outline before a plain calm backdrop, touching nothing else: the crystal, completely in front of plain stone; its two golden rings; two celadon lanterns floating in front of the sky.
The scene is empty: no people, no animals, no writing. The ground is one large open surface, seen completely; it runs out of the picture along the lower edge. Nothing stands in the foreground, and the lower edge cuts off no railing, wall, barrel or plant. Everything that stands shows its whole foot on the ground.
```

Negative list, for generators that have a field for it (otherwise add “Avoid:” and the list to the prompt):

```text
people, faces, silhouettes, animals, birds, letters, numbers, signature, watermark, arrows, grid, flat color areas, frame, white paper border, vignette, objects in the foreground, railing across the front, objects cut off by the lower edge, low angle, bird’s-eye map, fish-eye, tilted horizon, photograph, 3D render, airbrush, neon colors, heavy black shadows, depth blur, a living eagle, a statue of a person, black shadows, the crystal in front of the sky or half behind a wing
```

## Composition

In percent of the painting, x from the left, y from the top. From back to front:

| What | Where | How it looks |
| --- | --- | --- |
| sky | x 0–100, y 0–36 | a teal night sky with a large full moon at the upper left and a few stars |
| rock pillars | x 0–100, y 30–60 | tall rock pillars in white mist, silver-blue |
| stone haribon | x 12–88, y 4–62 | the landmark: a huge eagle of pale stone with a feather crest, wings spread wide, standing on a low round plinth |
| crystal | x 45–55, y 22–42 | a glowing turquoise crystal with two thin golden rings, floating in front of the eagle’s breast |
| keeper’s cell | x 71–83, y 41–62 | a tiny stone cell with a mossy roof |
| column | x 5–10, y 32–70 | a broken white column |
| column | x 18–22, y 38–63 | a second one, shorter |
| column | x 90–95, y 32–70 | a third one with a celadon lantern on it |
| pool | x 12–41, y 75–87 | a small still pool with a flat stone rim that mirrors the moon |

| Ways, doors, corners | Where | How it looks | In the game |
| --- | --- | --- | --- |
| at the lower edge | 70, 98.5 | broad steps lead down and out | to `mist_hollow` |
| at the left edge | 1.5, 92 | a path of flat stones leads out | to `mist_fen` |
| door | 77, 63.5; 11.1 high | a low round door | the cell, with feathers of every haribon that came back |
| place for somebody | 30, 65 | at the plinth, below the left wing |  |
| place for somebody | 66, 68 | at the plinth, below the right wing |  |
| place for somebody | 50, 70 | before the crystal |  |
| place for somebody | 88, 80 | a stone bench |  |
| place for somebody | 52, 86 | a low stone lantern |  |
| hidden corner | 15, 67 | the corner behind the shorter left column | a secret |

- **Ground:** pale stone slabs in circles, bright in the moonlight; about 32 % of the picture.
- **Far away:** Rock pillars in the mist under a full moon.
- **Water:** One small pool, still.
- **Size of a grown-up:** 8 % of the picture’s height with the feet at y 64, 11.5 % of the picture’s height with the feet at y 94.

## What moves

The game cuts these out and moves them. They need a clear outline all around and a plain backdrop, and must not touch each other.

| What | Field in the scene file |
| --- | --- |
| the crystal, completely in front of plain stone | `float, glow` |
| its two golden rings | `spin` |
| two celadon lanterns floating in front of the sky | `float, glow` |

## Not in this picture

- a living eagle
- a statue of a person
- black shadows
- the crystal in front of the sky or half behind a wing

## Accept or reject

- [ ] It is 1344 × 756, or was larger in 16:9 and has been scaled down, without a border.
- [ ] Beside the reference picture it looks as if the same hand had painted it: paper grain, uneven ink lines, soft washes.
- [ ] The hour is right at first sight: a night with a full moon.
- [ ] A gray figure 8 % high at y 64 and one 11.5 % high at y 94 fit to doors, steps and railings (lay the floor plan over the picture at half strength).
- [ ] The door at 77, 63.5 (a low round door) is 9.5 to 13.5 % high.
- [ ] About 32 % of the picture is ground to walk on (a quarter is the least), in one piece, and lighter or darker than people’s clothes in most places.
- [ ] Free way out at the lower edge, x 70, wide enough for three people.
- [ ] Free way out at the left edge, y 92, wide enough for three people.
- [ ] No person, animal, letter or number anywhere, also not small in the distance.
- [ ] Nothing is cut off by the lower edge, and nothing in front hides the ground.
- [ ] Everything under “What moves” is there, whole, with a plain backdrop behind it.
- [ ] The slabs are so light that figures and their shadows show clearly.
- [ ] Both wing tips lie inside the picture.

## Start of the area file

For `src/data/areas/`, see step 4 in the [README](../README.md). Move the numbers to where things really are in the finished painting.

```js
  id: 'mist_sanctum',
  cityId: 'mist_hollow',
  name: 'Moonlit Sanctum',
  subtitle: 'The First Wings',
  summary: 'The court of the First Falconer, where the moon never quite sets.',
  plan: { x: 32, y: 84 },
  paths: [ // each way only once: leave out those that the other area’s file has already
    { to: 'mist_hollow', here: { x: 70, y: 98.5 }, there: { x: 22, y: 97 } },
    { to: 'mist_fen', here: { x: 1.5, y: 92 }, there: { x: 44, y: 98.5 } },
  ],
  // in scene: people: [[64, 0.82], [94, 0.95]],
```
