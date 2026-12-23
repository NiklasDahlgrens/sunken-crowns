// How a painted town stands in space, for the living towns (src/town). A town without an entry keeps the flat stage.
//
// All coordinates are percent of the painting, like in cityLayouts.js. Outlines may leave the painting by up to 8
// percent: the picture goes on mirrored there. An outline need not be exact, because whatever it takes along from
// behind moves with it, and the gap it leaves is filled from its surroundings.
//
// Each town has its own file in ./towns.
//
// TOWN_SCENES[cityId] = {
//   plate,    the painting without its things, made by tools/paint-town-plate.mjs (run it again after changing things)
//   ground,   the outline of everything that is land or water; the rest is sky, far away
//   rim,      the edge of the land from left to right: what is painted below it hangs down as a cliff
//   things,   [{ base, shape, sway, swing }] whatever stands upright, on the ground at `base`.
//             `sway` lets trees and bushes move in the wind, `swing: [x, y]` lets bells hang from a point
//   waters,   [{ shape, flow, speed, base }] painted water that streams along `flow`
//   mist,     [{ x, y, size, base }] drifting banks of cloud
//   chimneys, [{ x, y, base }]
//   windows,  [{ x, y, w, h, base, color, flicker }] lights that come on in the evening
//   evening,  colors of the low sun
//   life,     what goes on besides the townsfolk: see town/townLife.js
// }

import { BANAUE_AERIE } from './towns/banaueAerie.js';

export const TOWN_SCENES = {
  banaue_aerie: BANAUE_AERIE,
};
