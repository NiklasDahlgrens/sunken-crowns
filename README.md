# Sunken Crowns — HD-2D Tactical RPG & Aerie Triad

**▶ Play Live in Your Browser:** https://niklasdahlgrenz.github.io/sunken-crowns/

An original **Final Fantasy Tactics × Unicorn Overlord × Final Fantasy VIII** open-world HD-2D tactical RPG built with Three.js, Canvas 2D, and Web Audio.

## Highlights
- **Open-World Story Mode across 5 Floating Sky-Islands:** Start in **Banaue Aerie** with Tala alone, 65 Gold, humble gear, and 5 starter cards — explore hand-painted cities (**Banaue Aerie**, **Port Solis**, **Weeping Watchtower**, **Observatory Quarter**, and hidden **Mist-Hollow Shrine**), discover secrets, complete **25 Quests** & **29 Achievements**, rank up Reputation, and save across **3 Save Slots**.
- **60 FPS Living HD-2D Towns:** All six towns are paintings taken apart into layers of a small 3D stage (`src/town/`): the camera follows you between houses, trees and stalls, people walk on moving legs and go about their work. Every town has a morning, a day, an evening and a night (`src/data/townHours.js`), which pass when you travel, win a battle or rest. Without WebGL 2 the towns fall back to a flat stage. Run around with `WASD` / Arrow Keys (`Shift` to sprint) or Click-to-Walk, with recruited companions trailing behind you, strolling townsfolk, warm lantern glows, soaring Haribon, and `[E]` proximity interactions.
- **Aerie Triad (FF8 Triple Triad Minigame):** **43 collectible cards** (character cards are one of a kind), `Basic`, `Same`, `Plus`, `Elemental`, and `Combo` chain rules, house rules such as `Same Wall`, `Fallen Ace`, and `The Tide`, Booster Packs, 16 world challengers, **4 knockout tournaments** (from the Port Solis Open Cup to the Sunken Crown Championship), company-wide Deck Mastery stat blessings, and an unlockable FF8-style **Card-Mod Forge**.
- **Deep 3D HD-2D Tactical Battles:** **17 battles on 12 handcrafted 3D dioramas** (4 story chapters, 2 optional Bounties, the Mythic Trial of the First Falconer, and 10 repeatable Contracts with veteran terms), **7 playable heroes** (one of them hidden in Port Solis) with a passive trait each, painted ability cut-ins, pure Speed-based CT Turn Order, Enemy Danger Zone (`T`), `1× / 1.5× / 2×` Battle Speed (`F`), 4-way facing (`Flank +15%`, `Backstab +30%`), elevation bonuses, Sanctuary Shrines, Undo Move, and live Art Style Lab (`Hybrid HD-2D`, `Overlord`, `Classic HD-2D`).
- **Clear Weapon & Armor Weight Classes & Procedural Soundtrack:** 6 weapon types, 4 armor classes (`Cloth`, `Leather`, `Mail`, `Plate`), Blacksmith `+1/+2/+3` Upgrade Anvil, hover stat previews, `Auto-Equip Best`, and a procedural Web Audio JRPG soundtrack: 4 original themes in 13 arrangements, one for every place.

## Running Locally
There is nothing to install and nothing to build. Serve this folder with any static file server, for example the bundled one (Node 22+) or Python's:

```bash
npm start                                          # or: npm start -- 9000
python3 -m http.server 8123 --bind 127.0.0.1
```

Then open **http://127.0.0.1:8123/** in your browser.

- Three.js 0.188 comes from the jsDelivr CDN, so the first start needs an internet connection.
- Opening `index.html` with a double-click does not work: browsers load modules from a server only.
- `npm install` is optional. It puts a copy of Three.js next to the game for your editor and lets the tests check that every Three.js file the game loads exists.

## Tests
```bash
npm test                                 # rules, enemy planner, saves, economy, content, music
node tools/playtest/run.mjs battles      # plays every fight many times and reports how fair it is; also: triad, economy
npm run test:browser                     # plays every screen and battle in a real browser
npm run test:browser -- title party      # only these scenarios; --list names them all
```

The browser walkthrough uses the Chrome, Edge, or Chromium on your computer, or the one in `BROWSER_BIN`.

How hard the game is, how that was measured and what was changed because of it: [docs/balance.md](docs/balance.md).

## Preview Routes
`?preview=<route>` jumps straight into a scene with a throwaway campaign. It never touches your saves. Example: http://127.0.0.1:8123/?preview=ch3

| Route | Opens |
|---|---|
| `ch2`, `ch3`, `ch4` | Story chapters II, III, and IV |
| `bounty1`, `trial` | The Corsair's Cove bounty and the Trial of the First Falconer |
| `cutscene&scene=<scene>` | A painted story scene from `src/data/cutscenes.js` |
| `contract&id=<contract>` | A contract from `src/data/contracts.js`; add `&veteran=1` for veteran terms |
| `story&id=<story>` | A side story from `src/data/stories/`; add `&step=<step>`, `&chosen=<option,option>` and `&hour=<hour>`, or `&step=end` for the town afterward |
| `world_banaue`, `world_solis`, `world_watchtower`, `world_observatory`, `world_mist`, `world_stormwall` | A city, with the party and purse of that point in the story |

## What Is Inside
The title screen counts islands, battles, and cards from the same files.

| Content | Count | File in `src/data/` |
|---|---|---|
| Story chapters / landmark bounties / contracts | 4 / 3 / 10 | `chapters.js`, `contracts.js` |
| Battle maps | 12 | `chapters.js`, `battleMaps.js` |
| Heroes / kinds of enemies (11 of them bosses) | 6 / 22 | `roster.js` |
| Weapons / armors / accessories | 21 / 17 / 13 | `items.js` |
| Cities / shops / quests / achievements | 5 / 9 / 25 / 29 | `worldData.js`, `cityLayouts.js`, `townsfolk.js` |
| Triad cards / challengers / tournaments | 43 / 16 / 4 | `triad.js` |
| Side stories | 12 | `stories.js`, `stories/` |
| Songs / arrangements | 4 / 13 | `score.js` |

## Project Map
```
index.html              page shell, start-up screen, import map for Three.js
styles.css              colors, buttons and everything several screens share
styles/                 one file per area: shell, city, triad, battle
assets/                 paintings, portraits and sprite sheets
src/
  game.js               start-up, screens, battle flow, input, main loop
  state.js              the campaign: saves, party, shops, quests, contracts, card records
  settings.js           sound, speed and motion, kept apart from the saves
  ui.js                 title, battle HUD, story, result windows, Party & Gear, settings
  worldExplorerUI.js    cities, sky map, shops, quests, bounty boards
  cityWalkEngine.js     walking through the painted cities; draws them flat (Canvas 2D) where there is no WebGL 2
  town/                 the living towns: the painting in depth, camera, light, air, walking figures
  storyProgress.js      the side stories: what is open, who stands where because of it, rewards, saves; no graphics
  storyUI.js            plays their scenes and asks their questions
  triadUI.js            Aerie Triad: table, deck, album, forge
  battle/rules.js       the rules, without any graphics; the tests and the enemies use them too
  battle/encounter.js   how a battle starts and what it pays, shared with the playtest lab
  battle/ai.js          the enemy planner
  battle/               battle clock, effects, unit figures, tile highlights
  stage.js, cameraRig.js, lighting.js, inkPass.js     renderer, camera, light, ink lines
  world.js, world/      builds a diorama from a map
  sprites.js            cuts the illustrated figures out of their sheets
  music.js, sfx.js, audio/     soundtrack and sound effects, synthesized live
  data/                 all content, from battles and cards to the score
tests/                  npm test; tests/browser/ holds the walkthrough
tools/serve.mjs         the static server behind npm start
tools/cut-town.mjs      optional: cuts a town painting into the layers in assets/towns
tools/playtest/         optional: plays battles, card matches and whole campaigns without a browser, to find unfair or dull spots
tools/look-at-town.mjs  optional: takes pictures of a living town, to check changes
tools/measure-voyages.mjs   optional: tells thousands of tales of The Endless Sky without pictures, to see how hard they are
```

## Adding Content
- **Battle map:** draw it in `src/data/battleMaps.js`; the legend is at the top of that file. Choose a look from `src/world/themes.js` and scenery from `src/world/props.js`. `npm test` checks the size, the stairs, and that every tile can be reached.
- **Contract:** add an entry to `CONTRACTS` in `src/data/contracts.js`; the fields are explained at the top. The Bounty Board of its city, veteran terms, records, and result windows pick it up by themselves. Try it with `?preview=contract&id=<contract>`.
- **Living town:** describe how its painting stands in space in `src/data/towns/`; the fields are explained in `src/data/townScenes.js`. `node tools/cut-town.mjs <city id> --look=<folder> --crop=0,50,25,75` shows part of the painting with a grid to read coordinates from, and without `--crop` cuts it. `npm test` tells when a town has to be cut again. Its hours are set in `src/data/townHours.js`: at which hour it was painted, how its sky is read, and where the moon hangs.
- **Side story:** write it in the file of its city in `src/data/stories/`; the fields are explained in `src/data/stories.js`. `npm test` plays every story with every choice; look at each step with `?preview=story&id=<story>&step=<step>`.
- **The Endless Sky, how hard it is:** the dials are in `src/data/voyage/`: `dials.js`, the levels of all foes in `rosters.js`, the health of the bosses in `bosses.js` (their `level` repeats the `boss` of their region in `FOE_LEVELS`; a test compares them), and what each wind changes in `winds.js`. After turning one, `node tools/measure-voyages.mjs voyages --who=plain,newcomer --winds=0,2,8` says how often a tale is told to its end and where it stops; `keepsakes`, `cards` and `wild` in place of `voyages` try single things and random heaps of them.
- **Triad card:** add it to `TRIAD_CARDS` in `src/data/triad.js` with an element, four ranks (top, right, bottom, left; 10 reads as A), and either the `spriteKey` of a portrait or an `emblem` from `src/triadUI.js`. Then let players win it: from a booster pack, a challenger, a tournament, or as the `card` of a battle. Album, Deck Mastery, and title screen count along.
- **Music track:** write it in `src/data/score.js`; the notation is explained at the top. A song is a set of bars, a track arranges them for one place. Then call `music.play('<track>')` where its screen opens. A city plays the track `city:<city id>` by itself.
- **Sound effect:** describe its layers in `src/data/sounds.js` and play it with `sfx.<name>()`.

Saves store ids. Names, texts, and numbers may change at any time, but the id of a hero, item, card, battle, quest, or place must stay what it is.
