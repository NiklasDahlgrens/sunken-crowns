<!-- Written by docs/areas/make-guides.mjs from order.mjs and figures.mjs: change it there. -->

# Anchor Terrace

Weeping Watchtower · `watchtower_anchor` · number 17 of 17

- Save as `assets/areas/watchtower_anchor.jpg`, 1344 × 756 pixels, JPEG quality 88 to 92, sRGB.
- Image 1, style: `assets/city_watchtower.jpg`
- Image 2, floor plan: `docs/areas/guides/watchtower_anchor.png`
- Image 3, only for the landmark: `assets/cards/card_watchtower_anchor.jpg`
- Another version of this place may be made from `assets/cg_watchtower_anchor.jpg`. If `assets/areas/watchtower_anchor.jpg` exists already, look at it first: this painting is only worth making if that one does not hold up.

![Floor plan](../guides/watchtower_anchor.png)

Green: ground to walk on, stays empty. White dots: places for people. Yellow square: the hidden corner. Arrows: ways out. Gray figures: a grown-up at the back and at the front. Gray-green: land one cannot walk on.

## The place

The terrace around the Sky-Anchor that one sees from everywhere. From close by the crystal is as high as a house, and it hums. Wardens listen to it day and night.

To put a hand on the thing that keeps the islands up, and to look down on the outpost from above.

| Mood |  |
| --- | --- |
| Hour | a quarter of an hour after sunset |
| Light | the crystal is the lamp: bright cyan light on pale stone; the last glow of the day at the horizon |
| Palette | plum, violet and dusty rose, cyan light; warm bronze |
| Different from the rest of the city | The outpost is an orange dusk with fires, the market a hot noon, the yard a pale morning. Only the terrace is violet and lit by the crystal. |

## Prompt

Paste it in one piece and attach the pictures in the order above. Without room for pictures, the prompt still works; leave out the two sentences about them.

```text
Paint one wide storybook scene, 16:9. Image 1 is the style reference: use its brush, paper, ink lines and materials (warm sandstone blocks with battlements, red canyon rock, slate roofs on dark timber, iron braziers, old carved bronze), as if the same painter had gone on to the next place, but none of its buildings, and not its hour or colors of the sky. Image 2 is only a floor plan: take over what lies where, never its flat colors, lines, arrows, letters or gray figures. Technique: traditional watercolor on visibly grained paper, dark sepia ink outlines of uneven width, heavier around silhouettes and thin inside, soft washes, loving handmade detail. View: looking down at about 30 degrees, as from a third-floor window, straight ahead, level horizon, mild perspective.
A round terrace of pale sandstone high above a canyon, a quarter of an hour after sunset. In the middle floats a crystal as high as a house, blue, faceted, bound with two bronze bands, a bright crack in its side; its cyan light falls on the stones. Carved pillars, a tiny wardens’ post. Violet and plum sky. Majestic, humming, safe.
Light: the crystal is the lamp: bright cyan light on pale stone; the last glow of the day at the horizon. Hour: a quarter of an hour after sunset.
Layout from back to front, in percent of the picture, x from the left, y from the top (never paint the numbers): a violet sky, dusty rose at the horizon, the first stars, plain and calm behind the crystal (x 0–100, y 0–36); plum-colored mesas and a thread of river far below, tiny lights of the garrison at the left (x 0–100, y 30–62); the landmark: a huge faceted blue crystal, pointed at both ends, held by two bronze bands with rune marks, one bright crack; it floats, nothing touches it (x 42–58, y 5–52); a low round stepped plinth under it with a glowing ring (x 37–63, y 56–70); a carved sandstone pillar with a bronze cap (x 12–17, y 36–67); a second one farther back (x 25–29, y 40–62); a third one, opposite (x 71–75, y 40–62); the wardens’ small post built against the rock, with a slate roof and one warm window (x 81–100, y 36–68).
Ground: pale sandstone in rings around the crystal, with fine flat bronze lines, wide and open.
Ways out, as wide as three people and free: at the lower edge, x 50: broad steps lead down and out.
Doors: a timber door with bronze hinges (x 90, foot at y 69, 11.7 high).
Low details beside the ground, never in the way: a bronze listening horn on a stand (10, 74); a bench at the wall of the post (80, 74); a cold brazier (26, 88).
A hidden corner: the shaded side of the second pillar (20.5, 65.5).
Scale: a grown-up would be 7.5 high at y 62 and 11.5 high at y 94; doors clearly higher than that, railings to the hip.
Paint these whole, each with a closed ink outline before a plain calm backdrop, touching nothing else: the crystal with its bands, completely in front of plain sky; five small splinters of crystal floating around it, not touching it; two narrow violet banners on the pillars.
The scene is empty: no people, no animals, no writing. The ground is one large open surface, seen completely; it runs out of the picture along the lower edge. Nothing stands in the foreground, and the lower edge cuts off no railing, wall, barrel or plant. Everything that stands shows its whole foot on the ground.
```

Negative list, for generators that have a field for it (otherwise add “Avoid:” and the list to the prompt):

```text
people, faces, silhouettes, animals, birds, letters, numbers, signature, watermark, arrows, grid, flat color areas, frame, white paper border, vignette, objects in the foreground, railing across the front, objects cut off by the lower edge, low angle, bird’s-eye map, fish-eye, tilted horizon, photograph, 3D render, airbrush, neon colors, heavy black shadows, depth blur, an orange evening like in the style reference, lightning or an explosion, the crystal standing on the ground, black shadows
```

## Composition

In percent of the painting, x from the left, y from the top. From back to front:

| What | Where | How it looks |
| --- | --- | --- |
| sky | x 0–100, y 0–36 | a violet sky, dusty rose at the horizon, the first stars, plain and calm behind the crystal |
| mesas | x 0–100, y 30–62 | plum-colored mesas and a thread of river far below, tiny lights of the garrison at the left |
| sky-anchor | x 42–58, y 5–52 | the landmark: a huge faceted blue crystal, pointed at both ends, held by two bronze bands with rune marks, one bright crack; it floats, nothing touches it |
| plinth | x 37–63, y 56–70 | a low round stepped plinth under it with a glowing ring |
| pillar | x 12–17, y 36–67 | a carved sandstone pillar with a bronze cap |
| pillar | x 25–29, y 40–62 | a second one farther back |
| pillar | x 71–75, y 40–62 | a third one, opposite |
| wardens’ post | x 81–100, y 36–68 | the wardens’ small post built against the rock, with a slate roof and one warm window |

| Ways, doors, corners | Where | How it looks | In the game |
| --- | --- | --- | --- |
| at the lower edge | 50, 98.5 | broad steps lead down and out | to `watchtower_outpost` |
| door | 90, 69; 11.7 high | a timber door with bronze hinges | the listening room of the wardens |
| place for somebody | 33, 66 | at the plinth, left |  |
| place for somebody | 68, 67 | at the plinth, right |  |
| place for somebody | 10, 74 | a bronze listening horn on a stand |  |
| place for somebody | 80, 74 | a bench at the wall of the post |  |
| place for somebody | 26, 88 | a cold brazier |  |
| hidden corner | 20.5, 65.5 | the shaded side of the second pillar | a secret |

- **Ground:** pale sandstone in rings around the crystal, with fine flat bronze lines; about 33 % of the picture.
- **Far away:** Mesas in plum and violet, tiny lights.
- **Water:** Only a thread of river, very far below.
- **Size of a grown-up:** 7.5 % of the picture’s height with the feet at y 62, 11.5 % of the picture’s height with the feet at y 94.

## What moves

The game cuts these out and moves them. They need a clear outline all around and a plain backdrop, and must not touch each other.

| What | Field in the scene file |
| --- | --- |
| the crystal with its bands, completely in front of plain sky | `float, glow` |
| five small splinters of crystal floating around it, not touching it | `float` |
| two narrow violet banners on the pillars | `flutter` |

## Not in this picture

- an orange evening like in the style reference
- lightning or an explosion
- the crystal standing on the ground
- black shadows

## Accept or reject

- [ ] It is 1344 × 756, or was larger in 16:9 and has been scaled down, without a border.
- [ ] Beside the reference picture it looks as if the same hand had painted it: paper grain, uneven ink lines, soft washes.
- [ ] The hour is right at first sight: a quarter of an hour after sunset.
- [ ] A gray figure 7.5 % high at y 62 and one 11.5 % high at y 94 fit to doors, steps and railings (lay the floor plan over the picture at half strength).
- [ ] The door at 90, 69 (a timber door with bronze hinges) is 10 to 14.2 % high.
- [ ] About 33 % of the picture is ground to walk on (a quarter is the least), in one piece, and lighter or darker than people’s clothes in most places.
- [ ] Free way out at the lower edge, x 50, wide enough for three people.
- [ ] No person, animal, letter or number anywhere, also not small in the distance.
- [ ] Nothing is cut off by the lower edge, and nothing in front hides the ground.
- [ ] Everything under “What moves” is there, whole, with a plain backdrop behind it.
- [ ] The crystal looks like the one on assets/cards/card_watchtower_anchor.jpg.
- [ ] Around the whole plinth one can walk.

## Start of the area file

For `src/data/areas/`, see step 4 in the [README](../README.md). Move the numbers to where things really are in the finished painting.

```js
  id: 'watchtower_anchor',
  cityId: 'watchtower_outpost',
  name: 'Anchor Terrace',
  subtitle: 'What Holds the Sky',
  summary: 'The Sky-Anchor from close by, with a crack that hums.',
  plan: { x: 62, y: 20 },
  paths: [ // each way only once: leave out those that the other area’s file has already
    { to: 'watchtower_outpost', here: { x: 50, y: 98.5 }, there: { x: 62, y: 32 } },
  ],
  // in scene: people: [[62, 0.78], [94, 0.95]],
```
