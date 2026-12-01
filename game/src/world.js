// Pure game simulation logic for MARA — Last Light on Ember Isle
// Manages world state, clock, gathering, building, wolves, hunger, and win/loss rules

import { CONFIG, EVENTS } from './config.js';

export function createWorld(randomFn) {
  const rng = typeof randomFn === 'function' ? randomFn : () => Math.random();

  // Object Pools
  const nodePool = Array.from({ length: CONFIG.MAX_NODES }, (_, i) => ({
    active: false,
    id: i,
    type: '',
    x: 0,
    y: 0,
    units: 0,
    maxYield: 0,
    regrowTimer: 0,
    regrowTime: 0,
    phase: 0,
    radius: 16,
  }));

  const buildingPool = Array.from({ length: CONFIG.MAX_BUILDINGS }, (_, i) => ({
    active: false,
    id: i,
    type: '',
    x: 0,
    y: 0,
    lightRadius: 0,
  }));

  const wolfPool = Array.from({ length: CONFIG.MAX_WOLVES }, (_, i) => ({
    active: false,
    id: i,
    isAlpha: false,
    x: 0,
    y: 0,
    hp: 0,
    maxHp: 0,
    speed: 0,
    radius: CONFIG.WOLF_RADIUS,
    sniffTimer: 0,
    fleeTimer: 0,
    state: 'sniff',
  }));

  // Game State
  const state = {
    mara: {
      x: CONFIG.MARA_START_X,
      y: CONFIG.MARA_START_Y,
      radius: CONFIG.MARA_RADIUS,
      facingX: 1,
      facingY: 0,
      health: CONFIG.MARA_MAX_HEALTH,
      maxHealth: CONFIG.MARA_MAX_HEALTH,
      hunger: CONFIG.MARA_MAX_HUNGER,
      maxHunger: CONFIG.MARA_MAX_HUNGER,
      hasTorch: false,
      hasCloak: false,
      invulnerableTimer: 0,
      swingCooldown: 0,
      isSwinging: false,
      swingTimer: 0,
      gatheringNode: null,
      gatherProgress: 0,
      inventory: {
        wood: 0,
        stone: 0,
        berries: 0,
        fiber: 0,
        pelts: 0,
      },
    },
    clockTime: 0, // 0..120
    dayNumber: 1,
    isNight: false,
    nodes: nodePool,
    buildings: buildingPool,
    wolves: wolfPool,
    daysSurvived: 0,
    unitsGathered: 0,
    wolvesDrivenOff: 0,
    thingsBuilt: 0,
    journal: [],
    toast: {
      message: '',
      timer: 0,
    },
    isGameOver: false,
    isWin: false,
    lossReason: '', // 'wolves' | 'hunger'
    pond: {
      x: CONFIG.POND_X,
      y: CONFIG.POND_Y,
      radius: CONFIG.POND_RADIUS,
    },
  };

  const pond = {
    x: CONFIG.POND_X,
    y: CONFIG.POND_Y,
    radius: CONFIG.POND_RADIUS,
  };

  function resolvePondCollision(entity, radius) {
    const dx = entity.x - pond.x;
    const dy = entity.y - pond.y;
    const dist = Math.hypot(dx, dy);
    const minDist = pond.radius + radius;
    if (dist < minDist) {
      if (dist === 0) {
        entity.x = pond.x + minDist;
        entity.y = pond.y;
      } else {
        entity.x = pond.x + (dx / dist) * minDist;
        entity.y = pond.y + (dy / dist) * minDist;
      }
    }
  }

  function clampToBounds(entity, radius) {
    entity.x = Math.max(radius, Math.min(CONFIG.CANVAS_WIDTH - radius, entity.x));
    entity.y = Math.max(radius, Math.min(CONFIG.CANVAS_HEIGHT - radius, entity.y));
  }

  function setToast(message, duration = 3.0) {
    state.toast.message = message;
    state.toast.timer = duration;
  }

  function spawnWolves(dayNum) {
    for (const w of wolfPool) w.active = false;

    const count = Math.min(1 + dayNum, CONFIG.MAX_WOLVES);
    const baseSpeed = Math.min(
      CONFIG.WOLF_BASE_SPEED + CONFIG.WOLF_SPEED_PER_NIGHT * (dayNum - 1),
      CONFIG.WOLF_MAX_SPEED
    );

    for (let i = 0; i < count; i++) {
      const wolf = wolfPool[i];
      wolf.active = true;
      const isAlpha = (dayNum >= 2 && i === 0);
      wolf.isAlpha = isAlpha;
      wolf.maxHp = isAlpha ? CONFIG.WOLF_HP_ALPHA : CONFIG.WOLF_HP_NORMAL;
      wolf.hp = wolf.maxHp;
      wolf.speed = baseSpeed + (isAlpha ? CONFIG.WOLF_ALPHA_SPEED_BONUS : 0);
      wolf.sniffTimer = CONFIG.WOLF_SNIFF_TIME;
      wolf.fleeTimer = 0;
      wolf.state = 'sniff';

      const side = Math.floor(rng() * 4);
      if (side === 0) {
        wolf.x = rng() * CONFIG.CANVAS_WIDTH;
        wolf.y = -40;
      } else if (side === 1) {
        wolf.x = rng() * CONFIG.CANVAS_WIDTH;
        wolf.y = CONFIG.CANVAS_HEIGHT + 40;
      } else if (side === 2) {
        wolf.x = -40;
        wolf.y = rng() * CONFIG.CANVAS_HEIGHT;
      } else {
        wolf.x = CONFIG.CANVAS_WIDTH + 40;
        wolf.y = rng() * CONFIG.CANVAS_HEIGHT;
      }
    }
  }

  function populateNodes() {
    for (const n of nodePool) n.active = false;

    let index = 0;
    const types = [
      { spec: CONFIG.RESOURCE_TYPES.PINE, count: CONFIG.RESOURCE_TYPES.PINE.count },
      { spec: CONFIG.RESOURCE_TYPES.ROCK, count: CONFIG.RESOURCE_TYPES.ROCK.count },
      { spec: CONFIG.RESOURCE_TYPES.BERRY, count: CONFIG.RESOURCE_TYPES.BERRY.count },
      { spec: CONFIG.RESOURCE_TYPES.GRASS, count: CONFIG.RESOURCE_TYPES.GRASS.count },
    ];

    for (const entry of types) {
      for (let c = 0; c < entry.count; c++) {
        if (index >= CONFIG.MAX_NODES) break;
        const node = nodePool[index++];
        node.active = true;
        node.type = entry.spec.type;
        node.maxYield = entry.spec.yield;
        node.units = entry.spec.yield;
        node.regrowTime = entry.spec.regrow;
        node.regrowTimer = 0;
        node.radius = entry.spec.radius || 16;
        node.phase = rng() * Math.PI * 2;

        let nx = 0, ny = 0, valid = false;
        let attempts = 0;
        while (!valid && attempts < 200) {
          attempts++;
          nx = 40 + rng() * (CONFIG.CANVAS_WIDTH - 80);
          ny = 40 + rng() * (CONFIG.CANVAS_HEIGHT - 80);

          const distPond = Math.hypot(nx - pond.x, ny - pond.y);
          if (distPond < pond.radius + 50) continue;

          const distStart = Math.hypot(nx - CONFIG.MARA_START_X, ny - CONFIG.MARA_START_Y);
          if (distStart < 120) continue;

          valid = true;
        }

        node.x = nx;
        node.y = ny;
      }
    }
  }

  function reset() {
    state.mara.x = CONFIG.MARA_START_X;
    state.mara.y = CONFIG.MARA_START_Y;
    state.mara.facingX = 1;
    state.mara.facingY = 0;
    state.mara.health = CONFIG.MARA_MAX_HEALTH;
    state.mara.maxHealth = CONFIG.MARA_MAX_HEALTH;
    state.mara.hunger = CONFIG.MARA_MAX_HUNGER;
    state.mara.maxHunger = CONFIG.MARA_MAX_HUNGER;
    state.mara.hasTorch = false;
    state.mara.hasCloak = false;
    state.mara.invulnerableTimer = 0;
    state.mara.swingCooldown = 0;
    state.mara.isSwinging = false;
    state.mara.swingTimer = 0;
    state.mara.gatheringNode = null;
    state.mara.gatherProgress = 0;
    state.mara.inventory.wood = 0;
    state.mara.inventory.stone = 0;
    state.mara.inventory.berries = 0;
    state.mara.inventory.fiber = 0;
    state.mara.inventory.pelts = 0;

    state.clockTime = 0;
    state.dayNumber = 1;
    state.isNight = false;
    state.daysSurvived = 0;
    state.unitsGathered = 0;
    state.wolvesDrivenOff = 0;
    state.thingsBuilt = 0;
    state.journal = [];
    state.toast.message = '';
    state.toast.timer = 0;
    state.isGameOver = false;
    state.isWin = false;
    state.lossReason = '';

    for (const b of buildingPool) b.active = false;
    for (const w of wolfPool) w.active = false;

    populateNodes();
  }

  // Initial setup
  reset();

  function angleDiff(a, b) {
    let diff = a - b;
    while (diff < -Math.PI) diff += Math.PI * 2;
    while (diff > Math.PI) diff -= Math.PI * 2;
    return Math.abs(diff);
  }

  function checkShelterStanding() {
    return buildingPool.some(b => b.active && b.type === 'shelter');
  }

  function step(dt = CONFIG.DT, input = {}, isHarmless = false) {
    let events = 0;
    if (state.isGameOver) return events;

    // Toast decay
    if (state.toast.timer > 0) {
      state.toast.timer = Math.max(0, state.toast.timer - dt);
      if (state.toast.timer === 0) state.toast.message = '';
    }

    // Node sway phase update & regrowth
    for (const n of nodePool) {
      if (!n.active) continue;
      n.phase += dt;
      if (n.units <= 0) {
        n.regrowTimer -= dt;
        if (n.regrowTimer <= 0) {
          n.units = n.maxYield;
        }
      }
    }

    // 1. Clock Advancement
    const prevClock = state.clockTime;
    state.clockTime += dt;

    // Dusk warning (12 seconds before dusk, t=63s)
    if (prevClock < 63 && state.clockTime >= 63) {
      setToast("Dusk approaches — get back to the campfire before dark!", CONFIG.DUSK_WARNING_DURATION);
    }

    const wasNight = state.isNight;
    state.isNight = state.clockTime >= CONFIG.DAY_DURATION;

    // Nightfall transition
    if (!wasNight && state.isNight) {
      events |= EVENTS.NIGHT_FALLING;
      setToast("The wolves are coming — stay in the firelight!", CONFIG.NIGHT_MSG_DURATION);
      if (!isHarmless) {
        spawnWolves(state.dayNumber);
      }
    }

    // Day transition (Dawn at t >= 120s)
    if (state.clockTime >= CONFIG.CYCLE_DURATION) {
      state.clockTime -= CONFIG.CYCLE_DURATION;
      state.isNight = false;
      events |= EVENTS.DAWN;

      if (!isHarmless) {
        state.daysSurvived++;
        state.mara.health = Math.min(state.mara.maxHealth, state.mara.health + CONFIG.DAWN_HEAL);

        // Journal recording
        const journalIdx = state.dayNumber - 1;
        if (journalIdx >= 0 && journalIdx < CONFIG.JOURNAL.length) {
          if (!state.journal.includes(CONFIG.JOURNAL[journalIdx])) {
            state.journal.push(CONFIG.JOURNAL[journalIdx]);
          }
        }

        // Win check on Day 4 dawn (after surviving 3 nights)
        if (state.dayNumber >= CONFIG.TOTAL_DAYS_TO_WIN) {
          if (checkShelterStanding()) {
            state.isWin = true;
            state.isGameOver = true;
            events |= EVENTS.GAME_WON;
          } else {
            setToast("No shelter yet! Build one and survive one more night.", CONFIG.DAWN_MSG_DURATION);
          }
        } else {
          setToast("The wolves are gone. Gather, build, and eat!", CONFIG.DAWN_MSG_DURATION);
        }

        state.dayNumber++;

        // Wolves flee off field at dawn
        for (const wolf of wolfPool) {
          if (wolf.active) {
            wolf.state = 'flee_dawn';
          }
        }
      }
    }

    // 2. Mara Timers & Regeneration
    state.mara.invulnerableTimer = Math.max(0, state.mara.invulnerableTimer - dt);
    state.mara.swingCooldown = Math.max(0, state.mara.swingCooldown - dt);
    if (state.mara.isSwinging) {
      state.mara.swingTimer -= dt;
      if (state.mara.swingTimer <= 0) {
        state.mara.isSwinging = false;
      }
    }

    // Hunger & Starvation
    if (!isHarmless) {
      state.mara.hunger = Math.max(0, state.mara.hunger - (100 / CONFIG.HUNGER_DRAIN_TIME) * dt);
      if (state.mara.hunger === 0) {
        state.mara.health -= CONFIG.STARVATION_DAMAGE * dt;
        if (state.mara.health <= 0) {
          state.mara.health = 0;
          state.isGameOver = true;
          state.isWin = false;
          state.lossReason = 'hunger';
          events |= EVENTS.GAME_LOST;
        }
      }

      // Campfire warming at night
      if (state.isNight) {
        let inCampfireLight = false;
        for (const b of buildingPool) {
          if (b.active && b.type === 'campfire') {
            const dist = Math.hypot(state.mara.x - b.x, state.mara.y - b.y);
            if (dist <= b.lightRadius) {
              inCampfireLight = true;
              break;
            }
          }
        }
        if (inCampfireLight) {
          state.mara.health = Math.min(state.mara.maxHealth, state.mara.health + CONFIG.CAMPFIRE_HEAL_RATE * dt);
        }
      }
    }

    // 3. Movement
    const dirX = input.dx || 0;
    const dirY = input.dy || 0;
    if (dirX !== 0 || dirY !== 0) {
      const len = Math.hypot(dirX, dirY);
      const normX = dirX / len;
      const normY = dirY / len;
      state.mara.facingX = normX;
      state.mara.facingY = normY;

      state.mara.x += normX * CONFIG.MARA_SPEED * dt;
      state.mara.y += normY * CONFIG.MARA_SPEED * dt;

      clampToBounds(state.mara, state.mara.radius);
      resolvePondCollision(state.mara, state.mara.radius);
    }

    // 4. Action handling
    const actions = input.actions || 0;

    // Eat Berry
    if ((actions & CONFIG.ACTIONS.EAT) && !isHarmless) {
      if (state.mara.inventory.berries > 0 && state.mara.hunger < state.mara.maxHunger) {
        state.mara.inventory.berries--;
        state.mara.hunger = Math.min(state.mara.maxHunger, state.mara.hunger + CONFIG.BERRY_HUNGER_RESTORE);
        events |= EVENTS.EATEN;
      }
    }

    // Building
    if (!isHarmless) {
      if (actions & CONFIG.ACTIONS.BUILD_TORCH) {
        if (state.mara.hasTorch) {
          setToast("Already carrying a torch.", 2.5);
        } else {
          const woodNeed = Math.max(0, CONFIG.BUILDINGS.TORCH.cost.wood - state.mara.inventory.wood);
          const fiberNeed = Math.max(0, CONFIG.BUILDINGS.TORCH.cost.fiber - state.mara.inventory.fiber);
          if (woodNeed === 0 && fiberNeed === 0) {
            state.mara.inventory.wood -= CONFIG.BUILDINGS.TORCH.cost.wood;
            state.mara.inventory.fiber -= CONFIG.BUILDINGS.TORCH.cost.fiber;
            state.mara.hasTorch = true;
            state.thingsBuilt++;
            events |= EVENTS.BUILT;
            setToast("Crafted a torch!", 2.5);
          } else {
            const reqs = [];
            if (woodNeed > 0) reqs.push(`${woodNeed} wood`);
            if (fiberNeed > 0) reqs.push(`${fiberNeed} fiber`);
            setToast(`Need ${reqs.join(', ')}`, 2.5);
          }
        }
      } else if (actions & CONFIG.ACTIONS.BUILD_CAMPFIRE) {
        const woodNeed = Math.max(0, CONFIG.BUILDINGS.CAMPFIRE.cost.wood - state.mara.inventory.wood);
        const stoneNeed = Math.max(0, CONFIG.BUILDINGS.CAMPFIRE.cost.stone - state.mara.inventory.stone);
        if (woodNeed === 0 && stoneNeed === 0) {
          let bx = state.mara.x + state.mara.facingX * CONFIG.BUILD_DISTANCE;
          let by = state.mara.y + state.mara.facingY * CONFIG.BUILD_DISTANCE;
          bx = Math.max(40, Math.min(CONFIG.CANVAS_WIDTH - 40, bx));
          by = Math.max(40, Math.min(CONFIG.CANVAS_HEIGHT - 40, by));

          const freeSlot = buildingPool.find(b => !b.active);
          if (freeSlot) {
            freeSlot.active = true;
            freeSlot.type = 'campfire';
            freeSlot.x = bx;
            freeSlot.y = by;
            freeSlot.lightRadius = CONFIG.BUILDINGS.CAMPFIRE.lightRadius;
            state.mara.inventory.wood -= CONFIG.BUILDINGS.CAMPFIRE.cost.wood;
            state.mara.inventory.stone -= CONFIG.BUILDINGS.CAMPFIRE.cost.stone;
            state.thingsBuilt++;
            events |= EVENTS.BUILT;
            setToast("Built a campfire!", 2.5);
          }
        } else {
          const reqs = [];
          if (woodNeed > 0) reqs.push(`${woodNeed} wood`);
          if (stoneNeed > 0) reqs.push(`${stoneNeed} stone`);
          setToast(`Need ${reqs.join(', ')}`, 2.5);
        }
      } else if (actions & CONFIG.ACTIONS.BUILD_SHELTER) {
        const woodNeed = Math.max(0, CONFIG.BUILDINGS.SHELTER.cost.wood - state.mara.inventory.wood);
        const stoneNeed = Math.max(0, CONFIG.BUILDINGS.SHELTER.cost.stone - state.mara.inventory.stone);
        const fiberNeed = Math.max(0, CONFIG.BUILDINGS.SHELTER.cost.fiber - state.mara.inventory.fiber);
        if (woodNeed === 0 && stoneNeed === 0 && fiberNeed === 0) {
          let bx = state.mara.x + state.mara.facingX * CONFIG.BUILD_DISTANCE;
          let by = state.mara.y + state.mara.facingY * CONFIG.BUILD_DISTANCE;
          bx = Math.max(40, Math.min(CONFIG.CANVAS_WIDTH - 40, bx));
          by = Math.max(40, Math.min(CONFIG.CANVAS_HEIGHT - 40, by));

          const freeSlot = buildingPool.find(b => !b.active);
          if (freeSlot) {
            freeSlot.active = true;
            freeSlot.type = 'shelter';
            freeSlot.x = bx;
            freeSlot.y = by;
            freeSlot.lightRadius = 0;
            state.mara.inventory.wood -= CONFIG.BUILDINGS.SHELTER.cost.wood;
            state.mara.inventory.stone -= CONFIG.BUILDINGS.SHELTER.cost.stone;
            state.mara.inventory.fiber -= CONFIG.BUILDINGS.SHELTER.cost.fiber;
            state.thingsBuilt++;
            events |= EVENTS.BUILT;
            setToast("Built a shelter!", 2.5);
          }
        } else {
          const reqs = [];
          if (woodNeed > 0) reqs.push(`${woodNeed} wood`);
          if (stoneNeed > 0) reqs.push(`${stoneNeed} stone`);
          if (fiberNeed > 0) reqs.push(`${fiberNeed} fiber`);
          setToast(`Need ${reqs.join(', ')}`, 2.5);
        }
      }
    }

    // Torch / Weapon Swing
    if ((actions & CONFIG.ACTIONS.SWING) && state.mara.swingCooldown <= 0) {
      state.mara.swingCooldown = CONFIG.TORCH_SWING_COOLDOWN;
      state.mara.isSwinging = true;
      state.mara.swingTimer = 0.15;

      const swingReach = CONFIG.TORCH_SWING_RADIUS + CONFIG.WOLF_RADIUS;
      const facingAngle = Math.atan2(state.mara.facingY, state.mara.facingX);

      for (const wolf of wolfPool) {
        if (!wolf.active || wolf.hp <= 0) continue;
        const dist = Math.hypot(wolf.x - state.mara.x, wolf.y - state.mara.y);
        if (dist <= swingReach) {
          const wolfAngle = Math.atan2(wolf.y - state.mara.y, wolf.x - state.mara.x);
          const diff = angleDiff(wolfAngle, facingAngle);
          if (diff <= CONFIG.TORCH_SWING_ARC * 0.5 || dist < 25) {
            if (state.mara.hasTorch) {
              wolf.hp -= 1;
              wolf.fleeTimer = CONFIG.WOLF_FLEE_TORCH_TIME;
              wolf.state = 'flee';
              events |= EVENTS.WOLF_DRIVEN_OFF;

              if (wolf.hp <= 0) {
                wolf.active = false;
                state.mara.inventory.pelts++;
                state.wolvesDrivenOff++;

                // Cloak crafting
                if (state.mara.inventory.pelts >= CONFIG.CLOAK_COST_PELTS && !state.mara.hasCloak) {
                  state.mara.hasCloak = true;
                  state.mara.maxHealth += CONFIG.CLOAK_HEALTH_BONUS;
                  state.mara.health = Math.min(state.mara.maxHealth, state.mara.health + CONFIG.CLOAK_HEALTH_BONUS);
                  setToast("Crafted a warm cloak from pelts! Max HP +25", 3.5);
                }
              }
            } else {
              // Shove without torch
              wolf.fleeTimer = CONFIG.WOLF_FLEE_SHOVE_TIME;
              wolf.state = 'flee';
              const pushDx = (wolf.x - state.mara.x) / (dist || 1);
              const pushDy = (wolf.y - state.mara.y) / (dist || 1);
              wolf.x += pushDx * 30;
              wolf.y += pushDy * 30;
              events |= EVENTS.WOLF_DRIVEN_OFF;
            }
          }
        }
      }
    }

    // 5. Gathering
    if (input.gather) {
      let closestNode = null;
      let minDist = Infinity;
      for (const n of nodePool) {
        if (n.active && n.units > 0) {
          const d = Math.hypot(state.mara.x - n.x, state.mara.y - n.y);
          if (d <= CONFIG.GATHER_RADIUS && d < minDist) {
            minDist = d;
            closestNode = n;
          }
        }
      }

      if (closestNode) {
        if (state.mara.gatheringNode === closestNode) {
          state.mara.gatherProgress += dt;
        } else {
          state.mara.gatheringNode = closestNode;
          state.mara.gatherProgress = dt;
        }

        if (state.mara.gatherProgress >= CONFIG.GATHER_TIME) {
          state.mara.gatherProgress -= CONFIG.GATHER_TIME;
          closestNode.units--;
          state.unitsGathered++;
          events |= EVENTS.GATHERED;

          const resType = closestNode.type;
          if (resType === 'pine') state.mara.inventory.wood++;
          else if (resType === 'rock') state.mara.inventory.stone++;
          else if (resType === 'berry') state.mara.inventory.berries++;
          else if (resType === 'grass') state.mara.inventory.fiber++;

          if (closestNode.units <= 0) {
            closestNode.regrowTimer = closestNode.regrowTime;
            state.mara.gatheringNode = null;
            state.mara.gatherProgress = 0;
          }
        }
      } else {
        state.mara.gatheringNode = null;
        state.mara.gatherProgress = 0;
      }
    } else {
      state.mara.gatheringNode = null;
      state.mara.gatherProgress = 0;
    }

    // 6. Wolf AI & Physics
    if (!isHarmless) {
      for (const wolf of wolfPool) {
        if (!wolf.active) continue;

        if (wolf.state === 'flee_dawn') {
          // Flee off field at dawn
          const dx = wolf.x - state.mara.x;
          const dy = wolf.y - state.mara.y;
          const len = Math.hypot(dx, dy) || 1;
          const fleeSpeed = wolf.speed * CONFIG.WOLF_FLEE_SPEED_MULT;
          wolf.x += (dx / len) * fleeSpeed * dt;
          wolf.y += (dy / len) * fleeSpeed * dt;

          if (wolf.x < -60 || wolf.x > CONFIG.CANVAS_WIDTH + 60 ||
              wolf.y < -60 || wolf.y > CONFIG.CANVAS_HEIGHT + 60) {
            wolf.active = false;
          }
          continue;
        }

        if (state.isNight) {
          if (wolf.sniffTimer > 0) {
            wolf.sniffTimer -= dt;
          } else if (wolf.fleeTimer > 0) {
            wolf.fleeTimer -= dt;
            const dx = wolf.x - state.mara.x;
            const dy = wolf.y - state.mara.y;
            const len = Math.hypot(dx, dy) || 1;
            const fleeSpeed = wolf.speed * CONFIG.WOLF_FLEE_SPEED_MULT;
            wolf.x += (dx / len) * fleeSpeed * dt;
            wolf.y += (dy / len) * fleeSpeed * dt;
            resolvePondCollision(wolf, wolf.radius);
          } else {
            if (wolf.isAlpha) {
              // Alpha charges Mara directly, ignoring light
              const dx = state.mara.x - wolf.x;
              const dy = state.mara.y - wolf.y;
              const len = Math.hypot(dx, dy) || 1;
              wolf.x += (dx / len) * wolf.speed * dt;
              wolf.y += (dy / len) * wolf.speed * dt;
              resolvePondCollision(wolf, wolf.radius);
            } else {
              // Ordinary wolf: chases Mara, but circles outside lit campfires
              const dx = state.mara.x - wolf.x;
              const dy = state.mara.y - wolf.y;
              const len = Math.hypot(dx, dy) || 1;
              let nx = wolf.x + (dx / len) * wolf.speed * dt;
              let ny = wolf.y + (dy / len) * wolf.speed * dt;

              // Prevent stepping inside any lit campfire radius
              for (const b of buildingPool) {
                if (b.active && b.type === 'campfire') {
                  const cdist = Math.hypot(nx - b.x, ny - b.y);
                  const minLightDist = b.lightRadius + wolf.radius;
                  if (cdist < minLightDist) {
                    if (cdist === 0) {
                      nx = b.x + minLightDist;
                      ny = b.y;
                    } else {
                      nx = b.x + ((nx - b.x) / cdist) * minLightDist;
                      ny = b.y + ((ny - b.y) / cdist) * minLightDist;
                    }
                  }
                }
              }

              wolf.x = nx;
              wolf.y = ny;
              resolvePondCollision(wolf, wolf.radius);
            }
          }
        }
      }

      // Wolf overlap resolution
      for (let i = 0; i < wolfPool.length; i++) {
        const w1 = wolfPool[i];
        if (!w1.active) continue;
        for (let j = i + 1; j < wolfPool.length; j++) {
          const w2 = wolfPool[j];
          if (!w2.active) continue;
          const dx = w2.x - w1.x;
          const dy = w2.y - w1.y;
          const dist = Math.hypot(dx, dy);
          const minDist = w1.radius + w2.radius;
          if (dist < minDist && dist > 0) {
            const overlap = (minDist - dist) * 0.5;
            const nx = dx / dist;
            const ny = dy / dist;
            w1.x -= nx * overlap;
            w1.y -= ny * overlap;
            w2.x += nx * overlap;
            w2.y += ny * overlap;
          }
        }
      }

      // Wolf Bites
      if (state.isNight && !state.isGameOver) {
        for (const wolf of wolfPool) {
          if (!wolf.active || wolf.hp <= 0) continue;
          if (wolf.sniffTimer > 0 || wolf.fleeTimer > 0 || wolf.state === 'flee_dawn') continue;

          const biteRange = state.mara.radius + wolf.radius + CONFIG.WOLF_BITE_RANGE_EXTRA;
          const dist = Math.hypot(wolf.x - state.mara.x, wolf.y - state.mara.y);
          if (dist <= biteRange && state.mara.invulnerableTimer <= 0) {
            state.mara.health -= CONFIG.WOLF_BITE_DAMAGE;
            state.mara.invulnerableTimer = CONFIG.INVULNERABLE_TIME;
            events |= EVENTS.BITTEN;

            const kx = (state.mara.x - wolf.x) / (dist || 1);
            const ky = (state.mara.y - wolf.y) / (dist || 1);
            state.mara.x += kx * CONFIG.WOLF_KNOCKBACK;
            state.mara.y += ky * CONFIG.WOLF_KNOCKBACK;
            clampToBounds(state.mara, state.mara.radius);
            resolvePondCollision(state.mara, state.mara.radius);

            if (state.mara.health <= 0) {
              state.mara.health = 0;
              state.isGameOver = true;
              state.isWin = false;
              state.lossReason = 'wolves';
              events |= EVENTS.GAME_LOST;
            }
            break;
          }
        }
      }
    }

    return events;
  }

  return {
    state,
    reset,
    step,
    isNight: () => state.isNight,
    pond,
  };
}
