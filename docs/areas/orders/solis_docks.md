<!-- Written by docs/areas/make-guides.mjs from order.mjs and figures.mjs: change it there. -->

# Airship Docks

Port Solis · `solis_docks` · number 13 of 17

- Save as `assets/areas/solis_docks.jpg`, 1344 × 756 pixels, JPEG quality 88 to 92, sRGB.
- Image 1, style: `assets/city_solis.jpg`
- Image 2, floor plan: `docs/areas/guides/solis_docks.png`
- Another version of this place may be made from `assets/cg_corsair_docks.jpg`. If `assets/areas/solis_docks.jpg` exists already, look at it first: this painting is only worth making if that one does not hold up.

![Floor plan](../guides/solis_docks.png)

Green: ground to walk on, stays empty. White dots: places for people. Yellow square: the hidden corner. Arrows: ways out. Gray figures: a grown-up at the back and at the front. Gray-green: land one cannot walk on.

## The place

Sky-Dock Nine, a broad quay around the berth of a merchant airship. A treadwheel crane, a harbor bell, and the office of the harbor master, who knows every ship and forgives nobody a late fee.

Departures, arrivals, cargo with stories: this is where the world comes to Tala.

| Mood |  |
| --- | --- |
| Hour | early morning, the first ship is in |
| Light | clear pale gold from the right, fresh air, long soft shadows to the left |
| Palette | cream stone, pale blue and pearl clouds, dark ship wood; accents of teal sails and coral red paint |
| Different from the rest of the city | The market is a golden evening, the quarter blue with lanterns, the hill noon in white. Only the docks are a pale, cool morning with one huge ship. |

## Prompt

Paste it in one piece and attach the pictures in the order above. Without room for pictures, the prompt still works; leave out the two sentences about them.

```text
Paint one wide storybook scene, 16:9. Image 1 is the style reference: use its brush, paper, ink lines and materials (cream cobblestones, timbered houses with red tiles, blue and gold ornaments, striped awnings, honey-colored harbor stone, rope and dark wood), as if the same painter had gone on to the next place, but none of its buildings, and not its hour or colors of the sky. Image 2 is only a floor plan: take over what lies where, never its flat colors, lines, arrows, letters or gray figures. Technique: traditional watercolor on visibly grained paper, dark sepia ink outlines of uneven width, heavier around silhouettes and thin inside, soft washes, loving handmade detail. View: looking down at about 30 degrees, as from a third-floor window, straight ahead, level horizon, mild perspective.
A broad stone quay above a harbor of clouds in the clear first light of morning. A large wooden airship with teal sails lies along the quay; beside it a tall timber crane with a big wheel and a brass harbor bell. A narrow harbor office with a lookout. Fresh, busy, promising: the day’s first departure.
Light: clear pale gold from the right, fresh air, long soft shadows to the left. Hour: early morning, the first ship is in.
Layout from back to front, in percent of the picture, x from the left, y from the top (never paint the numbers): a pale gold and light blue morning sky with thin clouds (x 0–100, y 0–40); the harbor basin of soft white clouds, calm as water, with two distant ships (x 24–100, y 36–66); a large wooden merchant airship lying along the quay, side view, sails half furled in teal, coral stripe, all of it behind the quay edge and completely in the picture (x 51–98, y 3–64); the harbor office, a narrow house with a red tiled roof and a small lookout balcony (x 2–23, y 22–67); the landmark: a tall timber harbor crane with a big wheel, and below its arm a large brass harbor bell, in front of the plain sky (x 33–47, y 7–68); a neat stack of crates and barrels under a net (x 84–94, y 60–75).
Ground: large cream harbor slabs, dry, wide and open.
Ways out, as wide as three people and free: at the left edge, y 88: the quay goes on past the harbor office; at the right edge, y 87: the quay becomes the long mole; x 28.5, foot at y 67.5: a low arch with steps down, in a piece of old wall between office and crane.
Doors: the office door with a brass porthole (x 14, foot at y 69, 11 high); a broad gangway with ropes from the quay up to the ship (x 66, foot at y 67, 10.7 high).
Low details beside the ground, never in the way: a brass bollard (56, 70); a second bollard with coiled rope (77, 71); a bench made of a ship’s plank (26, 90).
A hidden corner: the gap between the cargo and the quay edge (97, 71).
Scale: a grown-up would be 8 high at y 70 and 11 high at y 94; doors clearly higher than that, railings to the hip.
Paint these whole, each with a closed ink outline before a plain calm backdrop, touching nothing else: the airship with masts and sails as one closed shape; the brass harbor bell; the wheel of the crane, straight from the front; two pennants on the masts, in front of the sky.
The scene is empty: no people, no animals, no writing. The ground is one large open surface, seen completely; it runs out of the picture along the lower edge. Nothing stands in the foreground, and the lower edge cuts off no railing, wall, barrel or plant. Everything that stands shows its whole foot on the ground.
```

Negative list, for generators that have a field for it (otherwise add “Avoid:” and the list to the prompt):

```text
people, faces, silhouettes, animals, birds, letters, numbers, signature, watermark, arrows, grid, flat color areas, frame, white paper border, vignette, objects in the foreground, railing across the front, objects cut off by the lower edge, low angle, bird’s-eye map, fish-eye, tilted horizon, photograph, 3D render, airbrush, neon colors, heavy black shadows, depth blur, a balloon that covers half the sky, the ship cut off by the edge, real sea with waves, cargo all over the quay, gulls
```

## Composition

In percent of the painting, x from the left, y from the top. From back to front:

| What | Where | How it looks |
| --- | --- | --- |
| sky | x 0–100, y 0–40 | a pale gold and light blue morning sky with thin clouds |
| cloud harbor | x 24–100, y 36–66 | the harbor basin of soft white clouds, calm as water, with two distant ships |
| airship | x 51–98, y 3–64 | a large wooden merchant airship lying along the quay, side view, sails half furled in teal, coral stripe, all of it behind the quay edge and completely in the picture |
| harbor office | x 2–23, y 22–67 | the harbor office, a narrow house with a red tiled roof and a small lookout balcony |
| crane and bell | x 33–47, y 7–68 | the landmark: a tall timber harbor crane with a big wheel, and below its arm a large brass harbor bell, in front of the plain sky |
| cargo | x 84–94, y 60–75 | a neat stack of crates and barrels under a net |

| Ways, doors, corners | Where | How it looks | In the game |
| --- | --- | --- | --- |
| at the left edge | 1.5, 88 | the quay goes on past the harbor office | to `port_solis` |
| at the right edge | 98.5, 87 | the quay becomes the long mole | to `solis_lighthouse` |
| inside the picture | 28.5, 67.5 | a low arch with steps down, in a piece of old wall between office and crane | to `solis_undercity` |
| door | 14, 69; 11 high | the office door with a brass porthole | the harbor master’s office |
| door | 66, 67; 10.7 high | a broad gangway with ropes from the quay up to the ship | the cabin of the merchant ship |
| place for somebody | 22, 72 | at the wall of the office |  |
| place for somebody | 40, 73 | under the crane |  |
| place for somebody | 56, 70 | a brass bollard |  |
| place for somebody | 77, 71 | a second bollard with coiled rope |  |
| place for somebody | 26, 90 | a bench made of a ship’s plank |  |
| hidden corner | 97, 71 | the gap between the cargo and the quay edge | a secret |

- **Ground:** large cream harbor slabs, dry; about 32 % of the picture.
- **Far away:** A calm sea of clouds with two small ships.
- **Water:** None. The harbor basin is cloud.
- **Size of a grown-up:** 8 % of the picture’s height with the feet at y 70, 11 % of the picture’s height with the feet at y 94.

## What moves

The game cuts these out and moves them. They need a clear outline all around and a plain backdrop, and must not touch each other.

| What | Field in the scene file |
| --- | --- |
| the airship with masts and sails as one closed shape | `rock` |
| the brass harbor bell | `swing` |
| the wheel of the crane, straight from the front | `spin` |
| two pennants on the masts, in front of the sky | `flutter` |

## Not in this picture

- a balloon that covers half the sky
- the ship cut off by the edge
- real sea with waves
- cargo all over the quay
- gulls

## Accept or reject

- [ ] It is 1344 × 756, or was larger in 16:9 and has been scaled down, without a border.
- [ ] Beside the reference picture it looks as if the same hand had painted it: paper grain, uneven ink lines, soft washes.
- [ ] The hour is right at first sight: early morning, the first ship is in.
- [ ] A gray figure 8 % high at y 70 and one 11 % high at y 94 fit to doors, steps and railings (lay the floor plan over the picture at half strength).
- [ ] The door at 14, 69 (the office door with a brass porthole) is 9.5 to 13.4 % high.
- [ ] The door at 66, 67 (a broad gangway with ropes from the quay up to the ship) is 9.2 to 13 % high.
- [ ] About 32 % of the picture is ground to walk on (a quarter is the least), in one piece, and lighter or darker than people’s clothes in most places.
- [ ] Free way out at the left edge, y 88, wide enough for three people.
- [ ] Free way out at the right edge, y 87, wide enough for three people.
- [ ] Free way out x 28.5, foot at y 67.5, wide enough for three people.
- [ ] No person, animal, letter or number anywhere, also not small in the distance.
- [ ] Nothing is cut off by the lower edge, and nothing in front hides the ground.
- [ ] Everything under “What moves” is there, whole, with a plain backdrop behind it.
- [ ] The ship’s hull ends behind the quay, not on it.
- [ ] The quay is free over its whole width in front.

## Start of the area file

For `src/data/areas/`, see step 4 in the [README](../README.md). Move the numbers to where things really are in the finished painting.

```js
  id: 'solis_docks',
  cityId: 'port_solis',
  name: 'Airship Docks',
  subtitle: 'Sky-Dock Nine',
  summary: 'The long quay where ships from every island tie up.',
  plan: { x: 74, y: 80 },
  paths: [ // each way only once: leave out those that the other area’s file has already
    { to: 'port_solis', here: { x: 1.5, y: 88 }, there: { x: 65, y: 97 } },
    { to: 'solis_lighthouse', here: { x: 98.5, y: 87 }, there: { x: 1.5, y: 91 } },
    { to: 'solis_undercity', here: { x: 28.5, y: 67.5 }, there: { x: 1.5, y: 90 } },
  ],
  // in scene: people: [[70, 0.78], [94, 0.9]],
```
