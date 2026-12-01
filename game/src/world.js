// The game's rules and state, with no drawing and no browser in it: Mara, the island's
// gather nodes, the wolves, the buildings, the day/night clock, hunger and health.
// step() advances one fixed step and returns what happened as bit flags, so the caller can
// react without the world knowing about screens or sound. Nothing here allocates after
// createWorld returns.
import {
  BERRY_FOOD, BUILD, CLOAK_BONUS, CLOAK_PELTS, CYCLE, DAWN_NOTES, DAY_LENGTH,
  DAY_SHARE, FIELD, NODES, PLAYER, POOL_BUILDINGS, POOL_NODES, POOL_WOLVES,
  WIN_DAY, WOLF,
} from './config.js';

export const EVENT_HIT = 1;
export const EVENT_GATHER = 2;
export const EVENT_OVER = 4;
export const EVENT_BUILD = 8;
export const EVENT_EAT = 16;
export const EVENT_WIN = 32;
export const EVENT_DAWN = 64;
export const EVENT_WOLF_KILL = 128;
export const EVENT_HOWL = 256;

export const NODE_TREE = 0;
export const NODE_ROCK = 1;
export const NODE_BUSH = 2;
export const NODE_TUFT = 3;

const NODE_DEFS = [NODES.tree, NODES.rock, NODES.bush, NODES.tuft];
const POND = { x: 980, y: 170, r: 92 };
const MARGIN = 24;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWorld(random) {
  const player = {
    x: 0, y: 0, facing: 0, health: PLAYER.maxHealth, maxHealth: PLAYER.maxHealth,
    hunger: PLAYER.maxHunger, invulnerable: 0, swingTimer: 0, swingAnim: 0,
    hasTorch: false, cloak: false,
  };
  const inv = { wood: 0, stone: 0, berries: 0, fiber: 0, pelts: 0 };
  const nodes = [];
  for (let i = 0; i < POOL_NODES; i += 1) {
    nodes.push({ active: false, kind: NODE_TREE, x: 0, y: 0, amount: 0, regrow: 0, phase: 0 });
  }
  const wolves = [];
  for (let i = 0; i < POOL_WOLVES; i += 1) {
    wolves.push({ active: false, x: 0, y: 0, hp: WOLF.hp, flee: 0, biteTimer: 0, phase: 0, delay: 0, alpha: false });
  }
  const buildings = [];
  for (let i = 0; i < POOL_BUILDINGS; i += 1) {
    buildings.push({ active: false, kind: 'campfire', x: 0, y: 0, lit: false });
  }
  const notes = ['', '', ''];
  const state = {
    player, inv, nodes, wolves, buildings, notes, noteCount: 0,
    day: 1, time: 10, elapsed: 0, gathered: 0, wolvesKilled: 0, built: 0,
    over: null, overReason: '', toast: '', toastTimer: 0,
    gatherTarget: null, gatherProgress: 0, nightSpawned: false, duskWarned: false, won: false,
  };

  function scatterNodes() {
    let placed = 0;
    for (let kind = 0; kind < NODE_DEFS.length; kind += 1) {
      for (let n = 0; n < NODE_DEFS[kind].count; n += 1) {
        const node = nodes[placed];
        placed += 1;
        node.active = true;
        node.kind = kind;
        node.amount = NODE_DEFS[kind].yield;
        node.regrow = 0;
        node.phase = random() * Math.PI * 2;
        // Keep clear of the pond and of Mara's starting clearing.
        let x = 0;
        let y = 0;
        for (let tries = 0; tries < 20; tries += 1) {
          x = MARGIN + 40 + random() * (FIELD.width - 2 * (MARGIN + 40));
          y = MARGIN + 40 + random() * (FIELD.height - 2 * (MARGIN + 40));
          if (dist(x, y, POND.x, POND.y) > POND.r + 50 && dist(x, y, 300, 380) > 120) break;
        }
        node.x = x;
        node.y = y;
      }
    }
    for (let i = placed; i < nodes.length; i += 1) nodes[i].active = false;
  }

  function reset() {
    player.x = 300;
    player.y = 380;
    player.facing = 0;
    player.health = PLAYER.maxHealth;
    player.maxHealth = PLAYER.maxHealth;
    player.hunger = PLAYER.maxHunger;
    player.invulnerable = 0;
    player.swingTimer = 0;
    player.swingAnim = 0;
    player.hasTorch = false;
    player.cloak = false;
    inv.wood = 0;
    inv.stone = 0;
    inv.berries = 0;
    inv.fiber = 0;
    inv.pelts = 0;
    scatterNodes();
    for (const wolf of wolves) wolf.active = false;
    for (const b of buildings) b.active = false;
    for (let i = 0; i < notes.length; i += 1) notes[i] = '';
    state.noteCount = 0;
    state.day = 1;
    state.time = 10;
    state.elapsed = 0;
    state.gathered = 0;
    state.wolvesKilled = 0;
    state.built = 0;
    state.over = null;
    state.overReason = '';
    state.toast = '';
    state.toastTimer = 0;
    state.gatherTarget = null;
    state.gatherProgress = 0;
    state.nightSpawned = false;
    state.duskWarned = false;
    state.won = false;
  }

  function isNight() {
    return state.time >= DAY_LENGTH;
  }

  // The pond blocks movement: slide along its edge instead of stopping dead against it,
  // so Mara (and the wolves) can walk around the water instead of getting pinned on it.
  function slidePond(x, y, nx, ny, radius) {
    const d = dist(nx, ny, POND.x, POND.y);
    if (d >= POND.r + radius) return { x: nx, y: ny };
    const mx = nx - x;
    const my = ny - y;
    const nrmX = (nx - POND.x) / (d || 1);
    const nrmY = (ny - POND.y) / (d || 1);
    const inward = mx * nrmX + my * nrmY;
    if (inward <= 0) return { x: nx, y: ny };
    const tx = mx - nrmX * inward;
    const ty = my - nrmY * inward;
    let rx = x + tx;
    let ry = y + ty;
    const rd = dist(rx, ry, POND.x, POND.y);
    if (rd < POND.r + radius) {
      const push = Math.atan2(ry - POND.y, rx - POND.x);
      rx = POND.x + Math.cos(push) * (POND.r + radius + 1);
      ry = POND.y + Math.sin(push) * (POND.r + radius + 1);
    }
    return { x: rx, y: ry };
  }

  function nearestFire(x, y) {
    let best = Infinity;
    for (const b of buildings) {
      if (!b.active || b.kind !== 'campfire') continue;
      best = Math.min(best, dist(x, y, b.x, b.y));
    }
    return best;
  }

  function nearestFireBuilding(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const b of buildings) {
      if (!b.active || b.kind !== 'campfire') continue;
      const d = dist(x, y, b.x, b.y);
      if (d < bestD) {
        bestD = d;
        best = b;
      }
    }
    return best;
  }

  function hasShelter() {
    for (const b of buildings) if (b.active && b.kind === 'shelter') return true;
    return false;
  }

  function freeWolf() {
    for (const w of wolves) if (!w.active) return w;
    return null;
  }

  function spawnWolves() {
    const count = Math.min(1 + state.day, POOL_WOLVES);
    for (let i = 0; i < count; i += 1) {
      const w = freeWolf();
      if (w === null) return;
      w.active = true;
      // From night 2, the first wolf is the alpha: it ignores firelight and charges Mara.
      w.alpha = state.day >= 2 && i === 0;
      w.hp = w.alpha ? WOLF.hp + 1 : WOLF.hp;
      w.flee = 0;
      w.biteTimer = 0;
      w.delay = 2.5;
      w.phase = random() * Math.PI * 2;
      const side = i % 4;
      if (side === 0) { w.x = -WOLF.spawnMargin; w.y = 100 + random() * (FIELD.height - 200); }
      else if (side === 1) { w.x = FIELD.width + WOLF.spawnMargin; w.y = 100 + random() * (FIELD.height - 200); }
      else if (side === 2) { w.x = 100 + random() * (FIELD.width - 200); w.y = -WOLF.spawnMargin; }
      else { w.x = 100 + random() * (FIELD.width - 200); w.y = FIELD.height + WOLF.spawnMargin; }
    }
  }

  function freeBuilding() {
    for (const b of buildings) if (!b.active) return b;
    return null;
  }

  function tryBuild(kind, events) {
    const cost = BUILD[kind];
    if (inv.wood < cost.wood || inv.stone < cost.stone || inv.fiber < cost.fiber) {
      state.toast = `Need ${cost.wood} wood, ${cost.stone} stone, ${cost.fiber} fiber for ${cost.label}.`;
      state.toastTimer = 2.5;
      return events;
    }
    if (kind === 'torch') {
      if (player.hasTorch) {
        state.toast = 'You already carry a torch.';
        state.toastTimer = 2;
        return events;
      }
      inv.wood -= cost.wood;
      inv.fiber -= cost.fiber;
      player.hasTorch = true;
      state.built += 1;
      state.toast = 'Torch lit — Space swings it at wolves. 3 pelts make a warm cloak.';
      state.toastTimer = 3;
      return events | EVENT_BUILD;
    }
    const b = freeBuilding();
    if (b === null) return events;
    inv.wood -= cost.wood;
    inv.stone -= cost.stone;
    inv.fiber -= cost.fiber;
    b.active = true;
    b.kind = kind;
    b.lit = kind === 'campfire';
    const bx = player.x + Math.cos(player.facing) * 44;
    const by = player.y + Math.sin(player.facing) * 44;
    b.x = Math.min(FIELD.width - 40, Math.max(40, bx));
    b.y = Math.min(FIELD.height - 40, Math.max(40, by));
    state.built += 1;
    state.toast = kind === 'campfire'
      ? 'Campfire built — its light keeps the wolves out.'
      : 'Shelter built — survive the nights, and the dawn of Day 4 is yours.';
    state.toastTimer = 3;
    return events | EVENT_BUILD;
  }

  function nearestNode() {
    let best = null;
    let bestD = Infinity;
    for (const node of nodes) {
      if (!node.active || node.amount <= 0) continue;
      const d = dist(player.x, player.y, node.x, node.y);
      if (d < bestD) {
        bestD = d;
        best = node;
      }
    }
    return bestD <= PLAYER.gatherRange ? best : null;
  }

  /**
   * One fixed step. `input` is { dir: {x, y}, gatherHeld: bool, actions: bit flags }.
   * With `harmless` set (the title screen's backdrop) time drifts but nothing can hurt Mara
   * and nothing is gathered or spent.
   */
  function step(dt, input, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (state.toastTimer > 0) state.toastTimer = Math.max(0, state.toastTimer - dt);
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    if (player.swingTimer > 0) player.swingTimer = Math.max(0, player.swingTimer - dt);
    if (player.swingAnim > 0) player.swingAnim = Math.max(0, player.swingAnim - dt);

    // --- clock: day, then night, then dawn ---
    const wasNight = isNight();
    state.time += dt;
    if (state.time >= CYCLE) {
      state.time -= CYCLE;
      state.day += 1;
      state.nightSpawned = false;
      state.duskWarned = false;
      player.health = Math.min(player.maxHealth, player.health + 10);
      if (state.noteCount < DAWN_NOTES.length) {
        notes[state.noteCount] = DAWN_NOTES[state.noteCount];
        state.noteCount += 1;
      }
      events |= EVENT_DAWN;
      if (state.day >= WIN_DAY && hasShelter()) {
        state.won = true;
        state.over = 'won';
        state.overReason = 'Dawn of Day 4 — Mara survived, shelter standing, journal full.';
        return events | EVENT_WIN;
      }
      state.toast = state.day >= WIN_DAY
        ? 'Dawn of Day 4 — but no shelter yet. Build one, then survive one more night.'
        : `Dawn of Day ${state.day} — the wolves are gone. Gather, build, eat.`;
      state.toastTimer = 4;
    }
    const night = isNight();
    if (!night && !state.duskWarned && state.time >= DAY_LENGTH - 12 && !harmless) {
      state.duskWarned = true;
      state.toast = 'Dusk — get back to the campfire before dark!';
      state.toastTimer = 3.5;
    }
    if (night && !wasNight && !state.nightSpawned && !harmless) {
      state.nightSpawned = true;
      spawnWolves();
      state.toast = `Night ${state.day} falls — the wolves are coming. Stay in the firelight.`;
      state.toastTimer = 4;
      events |= EVENT_HOWL;
    }

    // --- movement ---
    const dir = input.dir;
    if (dir.x !== 0 || dir.y !== 0) {
      player.facing = Math.atan2(dir.y, dir.x);
      let nextX = player.x + dir.x * PLAYER.speed * dt;
      let nextY = player.y + dir.y * PLAYER.speed * dt;
      const slid = slidePond(player.x, player.y, nextX, nextY, PLAYER.radius);
      nextX = slid.x;
      nextY = slid.y;
      player.x = Math.min(FIELD.width - MARGIN, Math.max(MARGIN, nextX));
      player.y = Math.min(FIELD.height - MARGIN, Math.max(MARGIN, nextY));
    }

    if (harmless) return events;

    // --- hunger & warmth ---
    player.hunger = Math.max(0, player.hunger - PLAYER.hungerDrain * dt);
    if (player.hunger <= 0) {
      player.health -= PLAYER.starveDrain * dt;
    } else if (night && nearestFire(player.x, player.y) < BUILD.campfire.light) {
      player.health = Math.min(player.maxHealth, player.health + PLAYER.fireWarmth * dt);
    }
    if (player.health <= 0) {
      player.health = 0;
      state.over = 'lost';
      state.overReason = player.hunger <= 0
        ? 'Mara starved on Ember Isle. The berries were right there — gather with E, eat with Q.'
        : 'The Night Wolves got Mara. Firelight is the only safe place after dark.';
      return events | EVENT_OVER;
    }

    // --- gathering ---
    const target = input.gatherHeld ? nearestNode() : null;
    if (target !== null && state.gatherTarget === target) {
      state.gatherProgress += dt;
      if (state.gatherProgress >= PLAYER.gatherTime) {
        state.gatherProgress = 0;
        state.gatherTarget = null;
        target.amount -= 1;
        inv[NODE_DEFS[target.kind].resource] += 1;
        state.gathered += 1;
        events |= EVENT_GATHER;
        if (target.amount <= 0) {
          target.active = false;
          target.regrow = NODE_DEFS[target.kind].regrow;
        }
      }
    } else {
      state.gatherTarget = target;
      state.gatherProgress = 0;
    }

    // --- node regrowth ---
    for (const node of nodes) {
      if (!node.active && node.regrow > 0) {
        node.regrow -= dt;
        if (node.regrow <= 0) {
          node.active = true;
          node.amount = NODE_DEFS[node.kind].yield;
        }
      }
    }

    // --- one-shot actions ---
    const actions = input.actions;
    if (actions & 8) { // swing
      if (player.swingTimer <= 0) {
        player.swingTimer = PLAYER.swingCooldown;
        player.swingAnim = 0.25;
        for (const w of wolves) {
          if (!w.active) continue;
          const d = dist(player.x, player.y, w.x, w.y);
          if (d > PLAYER.swingRange + WOLF.radius) continue;
          const ang = Math.atan2(w.y - player.y, w.x - player.x);
          let diff = Math.abs(ang - player.facing);
          if (diff > Math.PI) diff = Math.PI * 2 - diff;
          if (diff > PLAYER.swingArc / 2) continue;
          if (player.hasTorch) {
            w.hp -= 1;
            if (w.hp <= 0) {
              w.active = false;
              inv.pelts += 1;
              state.wolvesKilled += 1;
              events |= EVENT_WOLF_KILL;
              if (inv.pelts >= CLOAK_PELTS && !player.cloak) {
                player.cloak = true;
                player.maxHealth += CLOAK_BONUS;
                player.health = Math.min(player.maxHealth, player.health + CLOAK_BONUS);
                state.toast = 'Warm cloak crafted from 3 pelts — max health +25.';
                state.toastTimer = 3;
              } else {
                state.toast = `Wolf down — pelt ${inv.pelts}/${CLOAK_PELTS} for a warm cloak.`;
                state.toastTimer = 2;
              }
            } else {
              w.flee = 2;
            }
          } else {
            w.flee = 1.2;
          }
        }
      }
    }
    if (actions & 16) { // eat
      if (inv.berries > 0 && player.hunger < PLAYER.maxHunger) {
        inv.berries -= 1;
        player.hunger = Math.min(PLAYER.maxHunger, player.hunger + BERRY_FOOD);
        events |= EVENT_EAT;
      }
    }
    if (actions & 32) events = tryBuild('campfire', events);
    if (actions & 64) events = tryBuild('shelter', events);
    if (actions & 128) events = tryBuild('torch', events);

    // --- wolves ---
    const baseSpeed = Math.min(WOLF.maxSpeed, WOLF.speed + WOLF.speedPerNight * (state.day - 1));
    for (const w of wolves) {
      if (!w.active) continue;
      const ox = w.x;
      const oy = w.y;
      const speed = w.alpha ? baseSpeed + 14 : baseSpeed;
      if (w.delay > 0) {
        // Fresh from the treeline: the pack sniffs the air before it charges.
        w.delay -= dt;
      } else if (w.flee > 0) {
        w.flee -= dt;
        const away = Math.atan2(w.y - player.y, w.x - player.x);
        w.x += Math.cos(away) * speed * 1.25 * dt;
        w.y += Math.sin(away) * speed * 1.25 * dt;
      } else if (!night) {
        // Dawn: flee off the field and despawn.
        const away = Math.atan2(w.y - FIELD.height / 2, w.x - FIELD.width / 2);
        w.x += Math.cos(away) * speed * 1.4 * dt;
        w.y += Math.sin(away) * speed * 1.4 * dt;
        if (w.x < -60 || w.x > FIELD.width + 60 || w.y < -60 || w.y > FIELD.height + 60) w.active = false;
        continue;
      } else {
        // Night: ordinary wolves circle the campfire light; the alpha charges straight in.
        const fire = nearestFireBuilding(w.x, w.y);
        const fireD = fire === null ? Infinity : dist(w.x, w.y, fire.x, fire.y);
        const toPlayer = Math.atan2(player.y - w.y, player.x - w.x);
        if (!w.alpha && fire !== null && fireD < WOLF.fireKeepOut) {
          // Circle the fire itself, keeping its distance.
          const toFire = Math.atan2(w.y - fire.y, w.x - fire.x);
          const tangent = toFire + Math.PI / 2;
          w.x += Math.cos(tangent) * speed * 0.7 * dt;
          w.y += Math.sin(tangent) * speed * 0.7 * dt;
          // Drift back out if the circle tightens onto the fire.
          if (fireD < WOLF.fireKeepOut - 24) {
            w.x += Math.cos(toFire) * speed * 0.5 * dt;
            w.y += Math.sin(toFire) * speed * 0.5 * dt;
          }
        } else {
          w.x += Math.cos(toPlayer) * speed * dt;
          w.y += Math.sin(toPlayer) * speed * dt;
        }
      }
      w.x = Math.min(FIELD.width + 70, Math.max(-70, w.x));
      w.y = Math.min(FIELD.height + 70, Math.max(-70, w.y));
      // Wolves walk around the pond too, like Mara.
      const wSlid = slidePond(ox, oy, w.x, w.y, WOLF.radius);
      w.x = wSlid.x;
      w.y = wSlid.y;
      // Separation so wolves do not stack.
      for (const other of wolves) {
        if (other === w || !other.active) continue;
        const d = dist(w.x, w.y, other.x, other.y);
        if (d > 0 && d < WOLF.radius * 2) {
          const push = (WOLF.radius * 2 - d) / 2;
          const nx = (w.x - other.x) / d;
          const ny = (w.y - other.y) / d;
          w.x += nx * push;
          w.y += ny * push;
        }
      }
      // Bite.
      if (night && w.flee <= 0 && player.invulnerable <= 0) {
        if (dist(player.x, player.y, w.x, w.y) < PLAYER.radius + WOLF.radius + 2) {
          player.health -= WOLF.bite;
          player.invulnerable = PLAYER.invulnerable;
          const away = Math.atan2(player.y - w.y, player.x - w.x);
          player.x = Math.min(FIELD.width - MARGIN, Math.max(MARGIN, player.x + Math.cos(away) * 26));
          player.y = Math.min(FIELD.height - MARGIN, Math.max(MARGIN, player.y + Math.sin(away) * 26));
          events |= EVENT_HIT;
          if (player.health <= 0) {
            player.health = 0;
            state.over = 'lost';
            state.overReason = 'The Night Wolves got Mara. Firelight is the only safe place after dark.';
            return events | EVENT_OVER;
          }
        }
      }
      if (w.biteTimer > 0) w.biteTimer -= dt;
    }

    return events;
  }

  reset();
  return { state, reset, step, isNight, pond: POND };
}
