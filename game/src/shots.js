// The screenshot scenes behind ?shot=start|day|night|win. Each one plays the real rules
// forward from a fresh world, steered by a scripted autopilot (gather by day, build a
// campfire before dark, stand in the firelight at night, raise the shelter), so the frame
// is what a real game looks like and the same seed always gives the same frame.
import { BUILD, CYCLE, DAY_LENGTH, FIELD, PLAYER, STEP } from './config.js';
import {
  EVENT_DAWN, EVENT_OVER, EVENT_WIN,
} from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const DAY_SECONDS = 45;
const NIGHT_EXTRA_SECONDS = 14;
const WIN_LIMIT_SECONDS = 620;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Nearest active node of the given kind, or null. */
function nearestNodeOf(state, kind) {
  let best = null;
  let bestD = Infinity;
  for (const node of state.nodes) {
    if (!node.active || node.kind !== kind || node.amount <= 0) continue;
    const d = dist(state.player.x, state.player.y, node.x, node.y);
    if (d < bestD) {
      bestD = d;
      best = node;
    }
  }
  return best;
}

/** Nearest active node of any kind. */
function nearestNode(state) {
  let best = null;
  let bestD = Infinity;
  for (const node of state.nodes) {
    if (!node.active || node.amount <= 0) continue;
    const d = dist(state.player.x, state.player.y, node.x, node.y);
    if (d < bestD) {
      bestD = d;
      best = node;
    }
  }
  return best;
}

function nearestFire(state) {
  let best = null;
  let bestD = Infinity;
  for (const b of state.buildings) {
    if (!b.active || b.kind !== 'campfire') continue;
    const d = dist(state.player.x, state.player.y, b.x, b.y);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

function hasShelter(state) {
  return state.buildings.some((b) => b.active && b.kind === 'shelter');
}

function hasFire(state) {
  return state.buildings.some((b) => b.active && b.kind === 'campfire');
}

function canAfford(inv, cost) {
  return inv.wood >= cost.wood && inv.stone >= cost.stone && inv.fiber >= cost.fiber;
}

/**
 * Steer toward (tx, ty). If the straight line would cross the pond, aim at the tangent
 * point on the pond's far side instead — the one closer to the target — so the walk around
 * the water is one smooth arc instead of an oscillation against the bank.
 */
function steer(state, tx, ty) {
  const p = state.player;
  let dx = tx - p.x;
  let dy = ty - p.y;
  const len = Math.hypot(dx, dy);
  if (len < 6) return { x: 0, y: 0 };
  dx /= len;
  dy /= len;
  const pond = { x: 980, y: 170, r: 92 };
  const R = pond.r + PLAYER.radius + 10;
  // Distance from the pond centre to the straight line player -> target.
  const toC = { x: pond.x - p.x, y: pond.y - p.y };
  const along = toC.x * dx + toC.y * dy;
  const closest = along < 0 ? { x: p.x, y: p.y }
    : along > len ? { x: tx, y: ty }
    : { x: p.x + dx * along, y: p.y + dy * along };
  if (dist(closest.x, closest.y, pond.x, pond.y) >= R) return { x: dx, y: dy };
  // The line is blocked: the two tangent points from Mara to the pond circle.
  const d = dist(p.x, p.y, pond.x, pond.y);
  if (d <= R) {
    // Pressed against the bank: walk away from the water, on the target's side.
    const away = Math.atan2(p.y - pond.y, p.x - pond.x);
    const side = Math.cos(away) * dy - Math.sin(away) * dx > 0 ? 1 : -1;
    return { x: Math.cos(away + side * Math.PI / 2), y: Math.sin(away + side * Math.PI / 2) };
  }
  const thetaC = Math.atan2(p.y - pond.y, p.x - pond.x);
  const beta = Math.acos(R / d);
  let bestQ = null;
  let bestD = Infinity;
  for (const sign of [1, -1]) {
    const q = {
      x: pond.x + R * Math.cos(thetaC + sign * beta),
      y: pond.y + R * Math.sin(thetaC + sign * beta),
    };
    const qd = dist(q.x, q.y, tx, ty);
    if (qd < bestD) {
      bestD = qd;
      bestQ = q;
    }
  }
  const qx = bestQ.x - p.x;
  const qy = bestQ.y - p.y;
  const qlen = Math.hypot(qx, qy);
  if (qlen < 8) return { x: dx, y: dy };
  return { x: qx / qlen, y: qy / qlen };
}

/**
 * The autopilot's input for one step. Day: gather what the next build needs, then build
 * it. Night: stand inside the campfire light and swing the torch at any wolf in reach.
 */
function autopilot(state) {
  const p = state.player;
  const inv = state.inv;
  const night = state.time >= DAY_LENGTH;
  const input = { dir: { x: 0, y: 0 }, gatherHeld: false, actions: 0 };

  if (night) {
    const fire = nearestFire(state);
    if (fire !== null) {
      const d = dist(p.x, p.y, fire.x, fire.y);
      if (d > 60) {
        input.dir = steer(state, fire.x, fire.y);
        return input;
      }
      // In the light: face the nearest wolf and swing.
      let wolf = null;
      let bestD = Infinity;
      for (const w of state.wolves) {
        if (!w.active) continue;
        const wd = dist(p.x, p.y, w.x, w.y);
        if (wd < bestD) {
          bestD = wd;
          wolf = w;
        }
      }
      if (wolf !== null && bestD < PLAYER.swingRange + 30) {
        p.facing = Math.atan2(wolf.y - p.y, wolf.x - p.x);
        input.actions |= 8; // swing
      }
      if (p.hunger < 45 && inv.berries > 0) input.actions |= 16; // eat
      return input;
    }
    // No fire at night: run for the middle and hope.
    input.dir = steer(state, FIELD.width / 2, FIELD.height / 2);
    return input;
  }

  // Day: eat when hungry, build what is affordable, gather the rest.
  if (p.hunger < 45 && inv.berries > 0) input.actions |= 16;
  // Dusk: stop gathering and get back inside the firelight.
  if (hasFire(state) && state.time > DAY_LENGTH - 15) {
    const fire = nearestFire(state);
    if (fire !== null) {
      const d = dist(p.x, p.y, fire.x, fire.y);
      if (d > 55) {
        input.dir = steer(state, fire.x, fire.y);
        return input;
      }
      return input;
    }
  }
  if (!hasFire(state) && canAfford(inv, BUILD.campfire)) {
    input.actions |= 32;
    return input;
  }
  if (hasFire(state) && !p.hasTorch && canAfford(inv, BUILD.torch)) {
    input.actions |= 128;
    return input;
  }
  if (hasFire(state) && !hasShelter(state) && canAfford(inv, BUILD.shelter)) {
    input.actions |= 64;
    return input;
  }
  // Gather: prefer what the next build still needs.
  let want = null;
  if (!hasFire(state)) {
    want = inv.wood < BUILD.campfire.wood ? 0 : inv.stone < BUILD.campfire.stone ? 1 : null;
  } else if (!hasShelter(state)) {
    if (inv.wood < BUILD.shelter.wood) want = 0;
    else if (inv.fiber < BUILD.shelter.fiber) want = 3;
    else if (inv.stone < BUILD.shelter.stone) want = 1;
  }
  if (want === null && inv.berries < 6) want = 2;
  const target = want !== null ? nearestNodeOf(state, want) : nearestNode(state);
  if (target === null) {
    input.dir = steer(state, FIELD.width / 2, FIELD.height / 2);
    return input;
  }
  const d = dist(p.x, p.y, target.x, target.y);
  if (d <= PLAYER.gatherRange - 6) {
    input.gatherHeld = true;
    return input;
  }
  input.dir = steer(state, target.x, target.y);
  return input;
}

/**
 * Set `world` to the named scene (start, day, night or win; any other name is start) and
 * return the screen to draw over it and the best result to show.
 */
export { autopilot };

export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name !== 'day' && name !== 'night' && name !== 'win') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      world.step(STEP, { dir: { x: 0, y: 0 }, gatherHeld: false, actions: 0 }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'day') {
    for (let i = 0; i < DAY_SECONDS / STEP; i += 1) {
      const events = world.step(STEP, autopilot(state), false);
      if (events & (EVENT_OVER | EVENT_WIN)) break;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'night') {
    const target = DAY_LENGTH + NIGHT_EXTRA_SECONDS;
    for (let i = 0; i < (target + 5) / STEP; i += 1) {
      const events = world.step(STEP, autopilot(state), false);
      if (events & (EVENT_OVER | EVENT_WIN)) break;
      if (state.time >= target) break;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // win: play the whole game until the dawn of Day 4 with the shelter standing.
  for (let i = 0; i < WIN_LIMIT_SECONDS / STEP; i += 1) {
    const events = world.step(STEP, autopilot(state), false);
    if (events & EVENT_WIN) break;
    if (events & EVENT_OVER) break;
    void EVENT_DAWN;
    void CYCLE;
  }
  const over = state.over !== null;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: state.day };
}
