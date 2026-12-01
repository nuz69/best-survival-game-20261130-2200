// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.
// MARA — Last Light on Ember Isle: a shipwrecked cartographer survives 3 nights on Ember Isle.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day: 75 s of daylight, 45 s of night. Three nights, then the dawn of Day 4. */
export const DAY_LENGTH = 75;
export const NIGHT_LENGTH = 45;
export const CYCLE = DAY_LENGTH + NIGHT_LENGTH;
/** Daytime is the first share of the cycle; the rest is night. */
export const DAY_SHARE = DAY_LENGTH / CYCLE;
/** Win at the dawn of this day, if the shelter stands. */
export const WIN_DAY = 4;

export const PLAYER = {
  radius: 16,
  speed: 205,
  invulnerable: 1.0,
  maxHealth: 100,
  maxHunger: 100,
  /** Hunger points lost per second. 100 hunger lasts 300 s without food. */
  hungerDrain: 100 / 300,
  /** Health lost per second while starving (hunger at 0). */
  starveDrain: 2,
  /** Health regained per second while standing in campfire light at night. */
  fireWarmth: 1.5,
  gatherRange: 56,
  /** Seconds of channelling to take one unit from a node. */
  gatherTime: 0.7,
  swingRange: 78,
  swingArc: 1.9,
  swingCooldown: 0.45,
};

export const WOLF = {
  radius: 15,
  speed: 138,
  speedPerNight: 7,
  maxSpeed: 170,
  hp: 2,
  bite: 12,
  /** Wolves will not step inside this radius of a lit campfire. */
  fireKeepOut: 148,
  /** Wolves arrive this far off the field edge at nightfall. */
  spawnMargin: 40,
};

export const NODES = {
  tree: { count: 11, yield: 3, regrow: 60, resource: 'wood', label: 'Pine' },
  rock: { count: 7, yield: 2, regrow: 75, resource: 'stone', label: 'Rock' },
  bush: { count: 7, yield: 3, regrow: 50, resource: 'berries', label: 'Berry bush' },
  tuft: { count: 9, yield: 2, regrow: 45, resource: 'fiber', label: 'Grass tuft' },
};

export const BUILD = {
  campfire: { wood: 5, stone: 3, fiber: 0, light: 170, label: 'Campfire', key: '1' },
  shelter: { wood: 10, stone: 2, fiber: 5, label: 'Shelter', key: '2' },
  torch: { wood: 2, stone: 0, fiber: 1, label: 'Torch', key: '3' },
};

/** Berries eaten (Q) restore this much hunger. */
export const BERRY_FOOD = 30;
/** Pelts for the warm cloak: +25 max health, healed at once. */
export const CLOAK_PELTS = 3;
export const CLOAK_BONUS = 25;
/** How many things can exist at once; pools are allocated once, at boot. */
export const POOL_NODES = 40;
export const POOL_WOLVES = 6;
export const POOL_BUILDINGS = 12;

/** Journal lines, one per dawn survived. */
export const DAWN_NOTES = [
  'Day 1 — Washed up with nothing but my compass. The isle is green, the sea is loud, and something howled after dark.',
  'Day 2 — The fire held. The wolves circled the light all night and never once stepped inside it.',
  'Day 3 — My hands are raw from the axe, but the shelter stands. One more night and the dawn is mine.',
];

export const PALETTE = {
  skyDay: '#7ec8e3',
  skyDusk: '#e8875a',
  skyNight: '#0d1526',
  stars: '#dfe8ff',
  grass: '#5d9b4a',
  grassDark: '#4c8340',
  sand: '#d9c48a',
  pond: '#4f9fd8',
  pondEdge: '#3a7fb5',
  treeTrunk: '#6b4a2b',
  treeLeaf: '#2f7a33',
  treeLeaf2: '#3f9b3f',
  rock: '#8d9299',
  rockDark: '#6e737a',
  berry: '#d63a4f',
  bushLeaf: '#2e6b2f',
  fiber: '#c9d16a',
  player: '#1f7a6d',
  playerHood: '#155e54',
  playerSkin: '#e8b98a',
  compass: '#ffd94d',
  wolf: '#5c6470',
  wolfDark: '#454b56',
  wolfEye: '#ffd94d',
  fireCore: '#ffcf4d',
  fireMid: '#ff8a2a',
  fireEdge: '#e5534b',
  fireStone: '#7d838c',
  shelterWood: '#8a6a42',
  shelterLeaf: '#3c7a3f',
  panel: 'rgba(12, 18, 28, 0.78)',
  text: '#f2f5f0',
  muted: '#aab4a6',
  danger: '#ff5a4d',
  gold: '#ffd94d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'mara-ember-isle.best';
