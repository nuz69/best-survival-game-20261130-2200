// Autopilot and Screenshot Staging for MARA — Last Light on Ember Isle
import { CONFIG } from './config.js';
import { SCREENS } from './render.js';

/**
 * Autopilot: Plays the game rules forward with a script.
 * @param {object} state - The current game state.
 * @returns {object} - An input snapshot { dx, dy, gather, actions }.
 */
export function autopilot(state) {
  const { mara, buildings, wolves, clockTime, dayNumber, isNight, pond } = state;
  const input = { dx: 0, dy: 0, gather: false, actions: 0 };

  // 1. Basic Needs & Survival
  if (mara.hunger < 45 && mara.inventory.berries > 0) {
    input.actions |= CONFIG.ACTIONS.EAT;
  }

  // 2. Night Strategy: Stay near campfire and defend
  if (isNight) {
    const fire = buildings.find(b => b.active && b.type === 'campfire');
    if (fire) {
      const distToFire = Math.hypot(mara.x - fire.x, mara.y - fire.y);
      if (distToFire > 55) {
        moveTo(input, mara, fire.x, fire.y, pond);
      } else {
        // Find nearest active wolf
        let nearestWolf = null;
        let minDist = Infinity;
        for (const w of wolves) {
          if (w.active && w.hp > 0) {
            const d = Math.hypot(mara.x - w.x, mara.y - w.y);
            if (d < minDist) {
              minDist = d;
              nearestWolf = w;
            }
          }
        }

        if (nearestWolf) {
          const dx = nearestWolf.x - mara.x;
          const dy = nearestWolf.y - mara.y;
          const len = Math.hypot(dx, dy) || 1;

          if (minDist < 45) {
            // Kite / flee away from the wolf while staying near fire
            input.dx = -dx / len;
            input.dy = -dy / len;
          } else {
            // Face the wolf
            input.dx = dx / len * 0.001; // Tiny movement to set facing
            input.dy = dy / len * 0.001;
          }

          if (minDist < CONFIG.TORCH_SWING_RADIUS + CONFIG.WOLF_RADIUS + 5) {
            input.actions |= CONFIG.ACTIONS.SWING;
          }
        }
      }
    } else {
      // No fire? Just flee to center or something, but the script ensures a fire.
      moveTo(input, mara, CONFIG.CANVAS_WIDTH / 2, CONFIG.CANVAS_HEIGHT / 2, pond);
    }
    return input;
  }

  // 3. Day Strategy: Gather and Build
  // Order: Campfire, then Torch, then Shelter. Berries if low.
  const hasCampfire = buildings.some(b => b.active && b.type === 'campfire');
  const hasShelter = buildings.some(b => b.active && b.type === 'shelter');

  // Returning to campfire before dusk
  if (clockTime > CONFIG.DAY_DURATION - 15) {
    const fire = buildings.find(b => b.active && b.type === 'campfire');
    if (fire) {
      moveTo(input, mara, fire.x, fire.y, pond);
    } else {
      moveTo(input, mara, CONFIG.MARA_START_X, CONFIG.MARA_START_Y, pond);
    }
    return input;
  }

  // Check building requirements
  if (!hasCampfire) {
    if (canAfford(mara.inventory, CONFIG.BUILDINGS.CAMPFIRE.cost)) {
      input.actions |= CONFIG.ACTIONS.BUILD_CAMPFIRE;
    } else {
      gatherNextNeeded(input, mara, state.nodes, CONFIG.BUILDINGS.CAMPFIRE.cost, pond);
    }
  } else if (!mara.hasTorch) {
    if (canAfford(mara.inventory, CONFIG.BUILDINGS.TORCH.cost)) {
      input.actions |= CONFIG.ACTIONS.BUILD_TORCH;
    } else {
      gatherNextNeeded(input, mara, state.nodes, CONFIG.BUILDINGS.TORCH.cost, pond);
    }
  } else if (!hasShelter) {
    if (canAfford(mara.inventory, CONFIG.BUILDINGS.SHELTER.cost)) {
      input.actions |= CONFIG.ACTIONS.BUILD_SHELTER;
    } else {
      gatherNextNeeded(input, mara, state.nodes, CONFIG.BUILDINGS.SHELTER.cost, pond);
    }
  } else if (mara.inventory.berries < 6) {
    gatherNextNeeded(input, mara, state.nodes, { berries: 6 }, pond);
  } else {
    // Nothing urgent, just stand near fire or start pos
    const fire = buildings.find(b => b.active && b.type === 'campfire');
    const tx = fire ? fire.x : CONFIG.MARA_START_X;
    const ty = fire ? fire.y : CONFIG.MARA_START_Y;
    moveTo(input, mara, tx, ty, pond);
  }

  return input;
}

function canAfford(inv, cost) {
  for (const k in cost) {
    if ((inv[k] || 0) < cost[k]) return false;
  }
  return true;
}

function gatherNextNeeded(input, mara, nodes, cost, pond) {
  let targetType = null;
  if ((cost.wood || 0) > mara.inventory.wood) targetType = 'pine';
  else if ((cost.stone || 0) > mara.inventory.stone) targetType = 'rock';
  else if ((cost.fiber || 0) > mara.inventory.fiber) targetType = 'grass';
  else if ((cost.berries || 0) > mara.inventory.berries) targetType = 'berry';

  if (!targetType) return;

  // Find nearest node of that type
  let nearestNode = null;
  let minDist = Infinity;
  for (const n of nodes) {
    if (n.active && n.type === targetType && n.units > 0) {
      const d = Math.hypot(mara.x - n.x, mara.y - n.y);
      if (d < minDist) {
        minDist = d;
        nearestNode = n;
      }
    }
  }

  if (nearestNode) {
    if (minDist < CONFIG.GATHER_RADIUS - 5) {
      input.gather = true;
      // Face the node
      input.dx = (nearestNode.x - mara.x) / (minDist || 1) * 0.001;
      input.dy = (nearestNode.y - mara.y) / (minDist || 1) * 0.001;
    } else {
      moveTo(input, mara, nearestNode.x, nearestNode.y, pond);
    }
  }
}

function moveTo(input, mara, tx, ty, pond) {
  let dx = tx - mara.x;
  let dy = ty - mara.y;
  let dist = Math.hypot(dx, dy);

  if (dist < 2) return;

  // Pond avoidance
  if (pond) {
    const pdx = pond.x - mara.x;
    const pdy = pond.y - mara.y;
    const pdist = Math.hypot(pdx, pdy);
    
    // Projection of Mara->Pond onto Mara->Target
    const ux = dx / dist;
    const uy = dy / dist;
    const proj = pdx * ux + pdy * uy;

    if (proj > 0 && proj < dist) {
      const perpX = pdx - proj * ux;
      const perpY = pdy - proj * uy;
      const perpDist = Math.hypot(perpX, perpY);

      if (perpDist < pond.radius + mara.radius + 10) {
        // Intersection! Aim for a tangent point.
        const angleToPond = Math.atan2(pdy, pdx);
        const angleToTarget = Math.atan2(dy, dx);
        
        // Determine which side of the pond to go around
        let side = (angleToTarget - angleToPond);
        while (side < -Math.PI) side += Math.PI * 2;
        while (side > Math.PI) side -= Math.PI * 2;
        
        const offset = (side > 0 ? 1 : -1) * 1.1; // 1.1 radians roughly
        const tx_alt = pond.x + Math.cos(angleToPond + offset) * (pond.radius + mara.radius + 20);
        const ty_alt = pond.y + Math.sin(angleToPond + offset) * (pond.radius + mara.radius + 20);
        
        dx = tx_alt - mara.x;
        dy = ty_alt - mara.y;
        dist = Math.hypot(dx, dy);
      }
    }
  }

  input.dx = dx / dist;
  input.dy = dy / dist;
}

/**
 * Staging: Runs the game forward to specific points for screenshots.
 * @param {string} name - Scene name ('start', 'day', 'night', 'win').
 * @param {object} world - The game world object.
 * @returns {object} - { screen, best }.
 */
export function stageShot(name, world) {
  world.reset();
  const dt = CONFIG.DT;
  let screen = SCREENS.PLAY;
  let best = 0;

  if (name === 'start') {
    // 5 seconds of title world
    for (let i = 0; i < 5 * 60; i++) world.step(dt, {}, true);
    screen = SCREENS.TITLE;
  } else if (name === 'day') {
    // 45 seconds of play
    for (let i = 0; i < 45 * 60; i++) {
      const input = autopilot(world.state);
      world.step(dt, input);
    }
    screen = SCREENS.PLAY;
  } else if (name === 'night') {
    // 14 seconds into the first night (Day is 75s)
    const targetTime = 75 + 14;
    for (let i = 0; i < targetTime * 60; i++) {
      const input = autopilot(world.state);
      world.step(dt, input);
    }
    screen = SCREENS.PLAY;
  } else if (name === 'win') {
    // Play until dawn of Day 4
    let steps = 0;
    while (!world.state.isGameOver && steps < 60 * 60 * 10) { // 10 min cap
      const input = autopilot(world.state);
      world.step(dt, input);
      steps++;
    }
    screen = SCREENS.OVER;
    best = world.state.daysSurvived;
  }

  return { screen, best };
}
