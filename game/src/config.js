// ROAST OR RUN — tuning, legs, modes and relics in one place.
// Every number the game uses lives here; nothing below depends on screen size.

export const LANES = [-2.2, 0, 2.2];
export const LANE_COUNT = 3;
export const TOTAL_DISTANCE = 1500;
export const LEG_LENGTH = 250;
export const LEG_COUNT = 6;
export const STEP = 1 / 60;

export const MODES = {
  stroll: { name: 'FARM STROLL', lives: 4, speed: 11.5, sprint: 16, gapStart: 16, gapDecay: 0.42, label: 'Santai' },
  classic: { name: 'THANKSGIVING DAY', lives: 3, speed: 13.5, sprint: 19.5, gapStart: 14, gapDecay: 0.55, label: 'Klasik' },
  hard: { name: 'WELL DONE', lives: 2, speed: 15.5, sprint: 22, gapStart: 12, gapDecay: 0.7, label: 'Sulit' },
};

export const PLAYER = {
  laneSwitchTime: 0.16,
  jumpVelocity: 8.2,
  flapVelocity: 6.4,
  gravity: 22,
  duckTime: 0.55,
  invulnerable: 1.6,
  staminaMax: 100,
  staminaDrain: 34,
  staminaRegen: 22,
  sprintMin: 12,
};

export const SCORING = {
  perMetre: 2,
  corn: 25,
  goldenCorn: 100,
  legBonus: 500,
  starBonus: 250,
  comboStep: 0.05,
  comboMax: 2.0,
};

// One leg = one world. Sky, fog, ground and light are all different per leg so
// every screenshot reads as a different place.
export const LEGS = [
  {
    name: 'FARMYARD', sub: 'Leg 1 · Fajar di halaman',
    sky: 0xffd9a0, fog: 0xf2c184, fogNear: 55, fogFar: 130,
    ground: 0xc9a86a, groundAlt: 0xb8935a, dirt: 0x8a6b3f,
    hemiSky: 0xffe6b8, hemiGround: 0x8a6b3f, hemi: 0.9,
    sun: 0xffc46b, sunI: 1.6, sunPos: [18, 26, -30],
    props: ['fence', 'bale', 'pumpkin', 'cart', 'tree', 'sunflower', 'well', 'flower'],
  },
  {
    name: 'CORNFIELD', sub: 'Leg 2 · Ladang jagung',
    sky: 0xbfe3ff, fog: 0xcfe8d8, fogNear: 50, fogFar: 120,
    ground: 0x7fae4e, groundAlt: 0x6d9c42, dirt: 0x9a7b4f,
    hemiSky: 0xd8f0ff, hemiGround: 0x5d7a35, hemi: 1.0,
    sun: 0xfff2c0, sunI: 1.8, sunPos: [14, 30, -20],
    props: ['cornwall', 'bale', 'scarecrow', 'fence', 'pumpkin', 'sunflower', 'flower'],
  },
  {
    name: 'BIG RED BARN', sub: 'Leg 3 · Lumbung merah',
    sky: 0xff9e5e, fog: 0xe88a4f, fogNear: 50, fogFar: 120,
    ground: 0xa9804f, groundAlt: 0x96693f, dirt: 0x6e4a2c,
    hemiSky: 0xffd9a8, hemiGround: 0x6e4a2c, hemi: 0.85,
    sun: 0xff7a2a, sunI: 1.7, sunPos: [-16, 18, -34],
    props: ['barn', 'fence', 'crate', 'pumpkin', 'barrel', 'cart'],
  },
  {
    name: 'FARMHOUSE KITCHEN', sub: 'Leg 4 · Dapur rumah tani',
    sky: 0x8a5a34, fog: 0x7a4e2e, fogNear: 42, fogFar: 95,
    ground: 0x9c6b3f, groundAlt: 0x8a5a30, dirt: 0x6b4423,
    hemiSky: 0xffd9a0, hemiGround: 0x4a2f1a, hemi: 0.75,
    sun: 0xffc27a, sunI: 1.3, sunPos: [6, 14, -10],
    props: ['table', 'oven', 'pot', 'chair', 'crate', 'pie', 'kettle'],
    indoor: true,
  },
  {
    name: 'FEAST HALL', sub: 'Leg 5 · Ruang perjamuan',
    sky: 0x5e2f1e, fog: 0x4e2718, fogNear: 40, fogFar: 90,
    ground: 0x7a2e22, groundAlt: 0x6b2718, dirt: 0x3d1a12,
    hemiSky: 0xffb36b, hemiGround: 0x2e140c, hemi: 0.7,
    sun: 0xff9e3d, sunI: 1.4, sunPos: [0, 16, -12],
    props: ['feasttable', 'chair', 'candle', 'plate', 'crate', 'roastplatter', 'candlestick', 'pie'],
    indoor: true,
  },
  {
    name: 'WILDWOOD', sub: 'Leg 6 · Hutan liar malam',
    sky: 0x0e1a33, fog: 0x12233d, fogNear: 45, fogFar: 110,
    ground: 0x2c4630, groundAlt: 0x243a28, dirt: 0x1c2f22,
    hemiSky: 0x8fb4ff, hemiGround: 0x0d1a12, hemi: 0.55,
    sun: 0xcfe0ff, sunI: 0.9, sunPos: [-12, 24, -26],
    props: ['pine', 'log', 'stump', 'rock', 'mushroom', 'deadtree', 'glowshroom'],
    night: true,
  },
];

export const BOSS_DEFS = [
  { leg: 1, id: 'tractor', name: 'TRACTOR OTIS', warn: 'OTIS IS COMING!', sub: 'Traktor melintas — pindah lajur!' },
  { leg: 3, id: 'knives', name: 'KNIFE STORM MABEL', warn: 'KNIVES INCOMING!', sub: 'Pisau beterbangan — LOMPAT untuk menghindar!' },
  { leg: 5, id: 'oven', name: 'OVEN GAUNTLET BRISKET', warn: 'THE OVEN ROARS!', sub: 'Api menyembur — jauhi lajur yang menyala!' },
];

// Twelve relics. At the end of each leg the player picks 1 of 3 (random draw).
export const RELICS = [
  { id: 'feather', name: 'Lucky Feather', desc: '+1 nyawa maks', color: '#f2d06b', icon: 'F' },
  { id: 'magnet', name: 'Corn Magnet', desc: 'Jagung tertarik dari 2 lajur', color: '#f2c94c', icon: 'M' },
  { id: 'wax', name: 'Wing Wax', desc: 'Lompat lebih tinggi', color: '#7ec8f2', icon: 'W' },
  { id: 'spurs', name: 'Sturdy Spurs', desc: 'Sprint 30% lebih hemat', color: '#e5534b', icon: 'S' },
  { id: 'beak', name: 'Golden Beak', desc: 'Jagung bernilai +50%', color: '#ffd700', icon: 'G' },
  { id: 'cloak', name: 'Hay Cloak', desc: 'Sembunyi 2 detik lebih lama', color: '#c9a86a', icon: 'H' },
  { id: 'boots', name: 'Swift Boots', desc: 'Kecepatan +8%', color: '#8be28b', icon: 'B' },
  { id: 'wind', name: 'Second Wind', desc: 'Sekali selamat dari fatal', color: '#f28be2', icon: '2' },
  { id: 'eyes', name: 'Sharp Eyes', desc: 'Peringatan boss 0,4 dtk lebih awal', color: '#9be2f2', icon: 'E' },
  { id: 'plume', name: 'Plump Plume', desc: 'Perisai tahan 2 pukulan', color: '#ffffff', icon: 'P' },
  { id: 'charm', name: 'Harvest Charm', desc: 'Golden corn 2× lebih sering', color: '#ffb347', icon: 'C' },
  { id: 'artist', name: 'Escape Artist', desc: 'Jarak farmer +3 m tiap leg', color: '#c9a0f2', icon: 'A' },
];

export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
export const BEST_KEY = 'roast-or-run.best';
