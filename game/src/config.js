// Configuration for MARA — Last Light on Ember Isle
// All tuning parameters, costs, limits, colors, and bitmasks

export const CONFIG = {
  CANVAS_WIDTH: 1280,
  CANVAS_HEIGHT: 720,
  TICK_RATE: 60,
  DT: 1 / 60,

  // Clock & Day/Night Cycle
  DAY_DURATION: 75,
  NIGHT_DURATION: 45,
  CYCLE_DURATION: 120, // 75s day + 45s night
  TOTAL_DAYS_TO_WIN: 3, // Dawn of Day 4 = 3 nights survived

  // Mara
  MARA_START_X: 300,
  MARA_START_Y: 380,
  MARA_RADIUS: 16,
  MARA_SPEED: 205,
  MARA_MAX_HEALTH: 100,
  MARA_MAX_HUNGER: 100,
  HUNGER_DRAIN_TIME: 300, // 100 points lost over 300s
  STARVATION_DAMAGE: 2, // 2 health/sec at 0 hunger
  CAMPFIRE_HEAL_RATE: 1.5, // 1.5 health/sec in campfire light at night
  DAWN_HEAL: 10, // 10 health restored each dawn
  WOLF_BITE_DAMAGE: 12,
  WOLF_KNOCKBACK: 26,
  INVULNERABLE_TIME: 1.0,
  BERRY_HUNGER_RESTORE: 30,
  GATHER_RADIUS: 56,
  GATHER_TIME: 0.7,
  TORCH_SWING_RADIUS: 78,
  TORCH_SWING_ARC: 1.9, // radians
  TORCH_SWING_COOLDOWN: 0.45,
  BUILD_DISTANCE: 44,

  // Pond
  POND_X: 980,
  POND_Y: 170,
  POND_RADIUS: 92,

  // Resource Nodes
  RESOURCE_TYPES: {
    PINE: { type: 'pine', count: 11, yield: 3, regrow: 60, name: 'Wood', radius: 18 },
    ROCK: { type: 'rock', count: 7, yield: 2, regrow: 75, name: 'Stone', radius: 14 },
    BERRY: { type: 'berry', count: 7, yield: 3, regrow: 50, name: 'Berry', radius: 16 },
    GRASS: { type: 'grass', count: 9, yield: 2, regrow: 45, name: 'Fiber', radius: 12 },
  },

  // Building Costs & Specs
  BUILDINGS: {
    CAMPFIRE: { type: 'campfire', cost: { wood: 5, stone: 3 }, lightRadius: 170, radius: 20 },
    SHELTER: { type: 'shelter', cost: { wood: 10, stone: 2, fiber: 5 }, radius: 28 },
    TORCH: { type: 'torch', cost: { wood: 2, fiber: 1 } },
  },

  // Cloak Crafting
  CLOAK_COST_PELTS: 3,
  CLOAK_HEALTH_BONUS: 25,

  // Wolves
  WOLF_SNIFF_TIME: 2.5,
  WOLF_BASE_SPEED: 138,
  WOLF_SPEED_PER_NIGHT: 7,
  WOLF_MAX_SPEED: 170,
  WOLF_ALPHA_SPEED_BONUS: 14,
  WOLF_RADIUS: 15,
  WOLF_HP_NORMAL: 2,
  WOLF_HP_ALPHA: 3,
  WOLF_FLEE_TORCH_TIME: 2.0,
  WOLF_FLEE_SHOVE_TIME: 1.2,
  WOLF_FLEE_SPEED_MULT: 1.25,
  WOLF_BITE_RANGE_EXTRA: 2,

  // Pool Sizes
  MAX_NODES: 40,
  MAX_WOLVES: 6,
  MAX_BUILDINGS: 12,

  // Message Timings
  DUSK_WARNING_LEAD_TIME: 12, // 12 seconds before dusk (t = 63s)
  DUSK_WARNING_DURATION: 3.5,
  NIGHT_MSG_DURATION: 4.0,
  DAWN_MSG_DURATION: 4.0,

  // Action Bitmasks
  ACTIONS: {
    CONFIRM: 1,
    PAUSE: 2,
    SWING: 8,
    EAT: 16,
    BUILD_CAMPFIRE: 32,
    BUILD_SHELTER: 64,
    BUILD_TORCH: 128,
  },

  // Event Flags Bitmasks
  EVENTS: {
    GATHERED: 1 << 0,
    EATEN: 1 << 1,
    BUILT: 1 << 2,
    BITTEN: 1 << 3,
    WOLF_DRIVEN_OFF: 1 << 4,
    NIGHT_FALLING: 1 << 5,
    DAWN: 1 << 6,
    GAME_LOST: 1 << 7,
    GAME_WON: 1 << 8,
  },

  // Palette & Colors
  COLORS: {
    SKY_DAY: '#4a90e2',
    SKY_DUSK: '#e67e22',
    SKY_NIGHT: '#0c102b',
    GROUND: '#2e7d32',
    SAND: '#d4a373',
    POND: '#29b6f6',
    POND_RIM: '#0288d1',
    PINE_TRUNK: '#5d4037',
    PINE_LEAF: '#2e7d32',
    ROCK: '#78909c',
    BERRY_BUSH: '#1b5e20',
    BERRY_FRUIT: '#e53935',
    GRASS_TUFT: '#81c784',
    CAMPFIRE_STONE: '#424242',
    CAMPFIRE_FLAME: '#ff9800',
    SHELTER_TENT: '#388e3c',
    SHELTER_DOOR: '#1b5e20',
    WOLF_BODY: '#616161',
    WOLF_ALPHA_BODY: '#37474f',
    WOLF_EYES: '#ffeb3b',
    WOLF_ALPHA_EYES: '#f44336',
    MARA_CLOTHES: '#009688',
    MARA_FACE: '#ffcc80',
    MARA_COMPASS: '#ffd54f',
  },

  // Journal Entries (one line per dawn survived)
  JOURNAL: [
    "Day 1 — Washed up with nothing but my compass. The isle is green, the sea is loud, and something howled after dark.",
    "Day 2 — The fire held. The wolves circled the light all night and never once stepped inside it.",
    "Day 3 — My hands are raw from the axe, but the shelter stands. One more night and the dawn is mine.",
  ],
};

export const ACTIONS = CONFIG.ACTIONS;
export const EVENTS = CONFIG.EVENTS;
