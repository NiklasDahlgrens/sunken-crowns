// Wayfarers' Ledge: the camp above the terraces of Banaue, where travelers wait for the wind. See ../areas.js.

export const BANAUE_CAMP = {
  id: 'banaue_camp',
  cityId: 'banaue_aerie',
  name: 'Wayfarers’ Ledge',
  subtitle: 'The Last Fire before the Open Sky',
  summary: 'An evening camp on the outermost rocks, where travelers wait for the wind.',
  skyGradient: 'linear-gradient(180deg, #4c4a78 0%, #d99a86 58%, #5d6a4a 100%)',
  plan: { x: 20, y: 30 },
  paths: [{ to: 'banaue_aerie', here: { x: 97, y: 88 }, there: { x: 3.5, y: 90 } }],
  spots: [],
  layout: {
    image: './assets/areas/banaue_camp.jpg',
    spawn: { x: 88, y: 90, facing: 'left' },
    ground: [[
      [13, 99], [14, 86], [20, 80], [30, 76.5], [38, 73.5], [52, 72.5], [56, 76], [72, 79], [80, 76.5], [90, 75.5],
      [100, 80], [100, 99],
    ]],
    holes: [
      [[35.5, 80], [40, 77.5], [50, 77.5], [54, 80], [54, 85.5], [49, 88.5], [40, 88.5], [35.5, 85.5]],
      [[56, 88], [71, 88], [71, 95.5], [56, 95.5]],
      [[70, 77], [75, 77], [75, 84], [70, 84]],
      [[15, 90.5], [28, 90], [31, 99], [15, 99]],
      [[73, 92], [84, 91], [86, 99], [73, 99]],
      [[89.5, 74], [100, 74], [100, 88.5], [89.5, 88.5]],
    ],
    covers: [],
    shade: '28, 22, 40',
    sky: { birds: 0, eagle: false, y: [10, 40] },
    glows: [{ x: 45, y: 80, r: 14, color: 'rgba(255, 170, 80, 0.3)' }],
    lamps: [[12.3, 24], [18.6, 14.5], [86, 20], [93.2, 26], [72.5, 79.5], [55.5, 68.5]],
    fires: [[45, 79]],
    emitters: [{ kind: 'mote', area: [15, 40, 85, 90], colors: ['#ffd98c', '#ffe9b8'] }],
  },
  scene: {
    ground: [[
      [-8, 80], [0, 78], [8, 80], [16, 79], [21, 74.5], [27, 71], [31, 69.2], [38, 67.6], [50, 67], [57, 69], [76, 70],
      [82, 70], [88, 67], [100, 64], [108, 63], [108, 108], [-8, 108],
    ]],
    rim: [[-8, 108], [108, 108]],
    things: [
      {
        name: 'fire', base: 86, shape: [
          [35.5, 84.6], [44.3, 51], [44.6, 47.3], [45.6, 47.3], [46, 51], [54.1, 84.6], [53, 85.5], [51, 87], [46, 88], [40, 87.6], [37, 85],
        ],
      },
    ],
    evening: { sun: [1.05, 0.82, 0.66], shade: [0.62, 0.55, 0.72], shadow: [0.16, 0.12, 0.24, 0.42], cast: [0.5, 0.6] },
    people: [[70, 1.7], [98, 2]],
  },
};
