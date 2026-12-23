// Walkable painted shop, inn, and house interiors.
//
// Each entry maps a shopId (or interior id) to a living room scene in CITY_LAYOUTS & TOWN_SCENES.
// Walking through the exterior door enters the room; talking to the keeper behind the counter opens the shop menu;
// leaving through the interior door places Tala right back outside that same building.

export const SHOP_INTERIORS = {
  mina_curios: {
    id: 'interior_mina_curios',
    shopId: 'mina_curios',
    cityId: 'banaue_aerie',
    returnSpotId: 'spot_mina',
    isInterior: true,
    name: 'Mina’s Curio & Card Stall',
    subtitle: 'Banaue Aerie · Hand-Painted Triad Cards & Highland Curios',
    skyGradient: 'linear-gradient(180deg, #3c2b1e 0%, #241911 100%)',
    spots: [
      {
        id: 'int_mina_keeper',
        kind: 'npc',
        name: 'Mina',
        role: 'Card & Curio Shopkeeper',
        spriteKey: 'mina',
        x: 66.5,
        y: 53.2,
        scale: 1.06,
        facing: 'left',
        isInFront: false,
        talkSpot: { x: 63.0, y: 66.8 },
        opensShopId: 'mina_curios',
        getDialogue: (camp) =>
          camp.completedChapters.includes(1)
            ? '“Welcome in, Tala! Word of the South Arch reached the terraces—come look over my newest Triad cards and highland curios.”'
            : '“Come on in, Tala! Fresh hand-painted Triad cards from travelers crossing the arch—pick a few before challenging Kaelen.”',
      },
      {
        id: 'int_mina_card_case',
        kind: 'examine',
        name: 'Velvet Card Display',
        role: 'Hand-Painted Cards',
        icon: '🃏',
        x: 58.2,
        y: 63.2,
        examineLines: [
          'Rows of hand-painted Triad cards rest on indigo velvet—each corner edged in highland gold leaf so the rank numerals catch the lantern light.',
          'A tiny ink note tucked beneath the glass reads: “Never trade a Haribon card to a Port Solis sailor after sundown.”',
        ],
      },
      {
        id: 'int_mina_duel_table',
        kind: 'examine',
        name: 'Cedar Duel Table',
        role: 'Triad Table',
        icon: '✦',
        x: 38.0,
        y: 62.5,
        examineLines: [
          'Two worn Triad cards lie mid-match on the woven crimson runner. Mina keeps this table ready for travelers waiting out mountain squalls.',
          'Faint chalk tallies on the table edge show Kaelen still owes Mina three cups of mountain tea.',
        ],
      },
      {
        id: 'int_mina_exit',
        kind: 'exit',
        name: 'Banaue Aerie',
        role: 'Step Outside',
        x: 19.8,
        y: 77.5,
      },
    ],
  },
};

export function getShopInterior(shopId) {
  return SHOP_INTERIORS[shopId] || null;
}
