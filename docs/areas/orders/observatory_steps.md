<!-- Written by docs/areas/make-guides.mjs from order.mjs and figures.mjs: change it there. -->

# Citadel Steps

Observatory Quarter · `observatory_steps` · number 14 of 17

- Save as `assets/areas/observatory_steps.jpg`, 1344 × 756 pixels, JPEG quality 88 to 92, sRGB.
- Image 1, style: `assets/city_observatory.jpg`
- Image 2, floor plan: `docs/areas/guides/observatory_steps.png`
- Another version of this place may be made from `assets/cg_citadel_throne.jpg`. If `assets/areas/observatory_steps.jpg` exists already, look at it first: this painting is only worth making if that one does not hold up.

![Floor plan](../guides/observatory_steps.png)

Green: ground to walk on, stays empty. White dots: places for people. Yellow square: the hidden corner. Arrows: ways out. Gray figures: a grown-up at the back and at the front. Gray-green: land one cannot walk on.

## The place

The great stairs before the citadel. Ten lamps, two landings, one guard who counts, and at the top a gate with a star clock.

Everybody important has walked up here, and everybody else sits on the steps and watches. The students come at four in the morning, in blankets, for the dawn.

| Mood |  |
| --- | --- |
| Hour | dawn |
| Light | warm rose light from the left on cream marble, cool blue shadows in the steps; the lamps still burn |
| Palette | cream, rose and pale gold; blue-gray shadows; brass |
| Different from the rest of the city | The terrace is indigo night, the gardens blue-green midnight, the library brown and amber. Only the steps have daylight. |

## Prompt

Paste it in one piece and attach the pictures in the order above. Without room for pictures, the prompt still works; leave out the two sentences about them.

```text
Paint one wide storybook scene, 16:9. Image 1 is the style reference: use its brush, paper, ink lines and materials (cream marble with fine carving, blue slate roofs with brass ribs, balustrades, brass armillary spheres, brass lamps), as if the same painter had gone on to the next place, but none of its buildings, and not its hour or colors of the sky. Image 2 is only a floor plan: take over what lies where, never its flat colors, lines, arrows, letters or gray figures. Technique: traditional watercolor on visibly grained paper, dark sepia ink outlines of uneven width, heavier around silhouettes and thin inside, soft washes, loving handmade detail. View: looking down at about 30 degrees, as from a third-floor window, straight ahead, level horizon, mild perspective.
Monumental but friendly marble stairs that lead up to the gate of a star citadel, at dawn. Two broad landings, two flights of low steps, five brass lamps on each side still burning, a round star clock above the open gate. Cream marble in rose light with cool blue shadows. Quiet, solemn, hopeful.
Light: warm rose light from the left on cream marble, cool blue shadows in the steps; the lamps still burn. Hour: dawn.
Layout from back to front, in percent of the picture, x from the left, y from the top (never paint the numbers): a rose and pale gold dawn sky with a last trace of violet and two stars (x 0–100, y 0–34); a sea of clouds with a few floating rocks, on both sides of the citadel (x 0–100, y 30–60); low marble retaining walls with ivy between the landings, balustrades only at the outer sides (x 0–100, y 48–100); the landmark: the front of the citadel with two slim towers, a blue slate roof and a large round star clock without numbers above the open gate (x 27–73, y 5–49); the guard’s small marble lodge with a brass-ribbed roof (x 6–22, y 33–62); a wall fountain with a brass half-sphere (x 78–92, y 40–63); the upper flight of broad low steps (x 40–60, y 52–62); the lower flight, twice as wide as the gate, with five tall brass lamps on each side (x 29–71, y 69–84).
Ground: cream marble, flat landings and broad low steps, wide and open.
Ways out, as wide as three people and free: at the lower edge, x 50: the front landing leads out of the picture; at the left edge, y 66: the middle landing leads out past the lodge; x 50, foot at y 49.5: the open gate of the citadel, warm light inside.
Doors: the door of the lodge (x 14, foot at y 63, 10.8 high).
Low details beside the ground, never in the way: a marble bench (82, 88).
A hidden corner: the corner behind the fountain (96, 65).
Scale: a grown-up would be 6.5 high at y 50 and 10.5 high at y 94; doors clearly higher than that, railings to the hip.
Paint these whole, each with a closed ink outline before a plain calm backdrop, touching nothing else: the flames in the ten lamps; the hands of the star clock; two long blue banners beside the gate, in front of plain marble.
The scene is empty: no people, no animals, no writing. The ground is one large open surface, seen completely; it runs out of the picture along the lower edge. Nothing stands in the foreground, and the lower edge cuts off no railing, wall, barrel or plant. Everything that stands shows its whole foot on the ground.
```

Negative list, for generators that have a field for it (otherwise add “Avoid:” and the list to the prompt):

```text
people, faces, silhouettes, animals, birds, letters, numbers, signature, watermark, arrows, grid, flat color areas, frame, white paper border, vignette, objects in the foreground, railing across the front, objects cut off by the lower edge, low angle, bird’s-eye map, fish-eye, tilted horizon, photograph, 3D render, airbrush, neon colors, heavy black shadows, depth blur, endless steep stairs without landings, a view from below, balustrades across the front, a throne
```

## Composition

In percent of the painting, x from the left, y from the top. From back to front:

| What | Where | How it looks |
| --- | --- | --- |
| sky | x 0–100, y 0–34 | a rose and pale gold dawn sky with a last trace of violet and two stars |
| clouds | x 0–100, y 30–60 | a sea of clouds with a few floating rocks, on both sides of the citadel |
| marble walls | x 0–100, y 48–100 | low marble retaining walls with ivy between the landings, balustrades only at the outer sides |
| citadel gate | x 27–73, y 5–49 | the landmark: the front of the citadel with two slim towers, a blue slate roof and a large round star clock without numbers above the open gate |
| guard’s lodge | x 6–22, y 33–62 | the guard’s small marble lodge with a brass-ribbed roof |
| wall fountain | x 78–92, y 40–63 | a wall fountain with a brass half-sphere |
| upper stairs | x 40–60, y 52–62 | the upper flight of broad low steps |
| lower stairs | x 29–71, y 69–84 | the lower flight, twice as wide as the gate, with five tall brass lamps on each side |

| Ways, doors, corners | Where | How it looks | In the game |
| --- | --- | --- | --- |
| at the lower edge | 50, 98.5 | the front landing leads out of the picture | to `observatory_quarter` |
| at the left edge | 1.5, 66 | the middle landing leads out past the lodge | to `observatory_gardens` |
| inside the picture | 50, 49.5 | the open gate of the citadel, warm light inside | to `observatory_library` |
| door | 14, 63; 10.8 high | the door of the lodge | the guard’s lodge |
| place for somebody | 25, 66 | at the wall beside the stairs |  |
| place for somebody | 75, 66 | beside the fountain |  |
| place for somebody | 63, 51 | at the gate post |  |
| place for somebody | 20, 88 | at the foot of the lamps |  |
| place for somebody | 82, 88 | a marble bench |  |
| hidden corner | 96, 65 | the corner behind the fountain | a secret |

- **Ground:** cream marble, flat landings and broad low steps; about 34 % of the picture.
- **Far away:** A sea of clouds and a few floating rocks, pink in the first light.
- **Water:** Only the basin of the wall fountain.
- **Size of a grown-up:** 6.5 % of the picture’s height with the feet at y 50, 10.5 % of the picture’s height with the feet at y 94.

## What moves

The game cuts these out and moves them. They need a clear outline all around and a plain backdrop, and must not touch each other.

| What | Field in the scene file |
| --- | --- |
| the flames in the ten lamps | `glow` |
| the hands of the star clock | `spin` |
| two long blue banners beside the gate, in front of plain marble | `flutter` |

## Not in this picture

- endless steep stairs without landings
- a view from below
- balustrades across the front
- a throne

## Accept or reject

- [ ] It is 1344 × 756, or was larger in 16:9 and has been scaled down, without a border.
- [ ] Beside the reference picture it looks as if the same hand had painted it: paper grain, uneven ink lines, soft washes.
- [ ] The hour is right at first sight: dawn.
- [ ] A gray figure 6.5 % high at y 50 and one 10.5 % high at y 94 fit to doors, steps and railings (lay the floor plan over the picture at half strength).
- [ ] The door at 14, 63 (the door of the lodge) is 9.2 to 13.1 % high.
- [ ] About 34 % of the picture is ground to walk on (a quarter is the least), in one piece, and lighter or darker than people’s clothes in most places.
- [ ] Free way out at the lower edge, x 50, wide enough for three people.
- [ ] Free way out at the left edge, y 66, wide enough for three people.
- [ ] Free way out x 50, foot at y 49.5, wide enough for three people.
- [ ] No person, animal, letter or number anywhere, also not small in the distance.
- [ ] Nothing is cut off by the lower edge, and nothing in front hides the ground.
- [ ] Everything under “What moves” is there, whole, with a plain backdrop behind it.
- [ ] The steps are low: ten of them are about as high as a grown-up.
- [ ] The way from the lower edge to the gate is seen completely.

## Start of the area file

For `src/data/areas/`, see step 4 in the [README](../README.md). Move the numbers to where things really are in the finished painting.

```js
  id: 'observatory_steps',
  cityId: 'observatory_quarter',
  name: 'Citadel Steps',
  subtitle: 'One Hundred and Twelve, Every Evening',
  summary: 'The great stairs to the citadel, with ten lamps and one lamplighter.',
  plan: { x: 72, y: 42 },
  paths: [ // each way only once: leave out those that the other area’s file has already
    { to: 'observatory_quarter', here: { x: 50, y: 98.5 }, there: { x: 80, y: 97 } },
    { to: 'observatory_gardens', here: { x: 1.5, y: 66 }, there: { x: 98.5, y: 88 } },
    { to: 'observatory_library', here: { x: 50, y: 49.5 }, there: { x: 50, y: 98.5 } },
  ],
  // in scene: people: [[50, 0.75], [94, 0.86]],
```
