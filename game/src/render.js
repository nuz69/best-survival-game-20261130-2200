// Canvas Renderer for MARA — Last Light on Ember Isle
import { CONFIG } from './config.js';

export const SCREENS = {
  TITLE: 'title',
  PLAY: 'play',
  PAUSED: 'paused',
  OVER: 'over',
};

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawRoundedRect(ctx, x, y, w, h, r = 6) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  // Pre-generate star field for night sky
  const stars = [];
  let starRng = 98765;
  for (let i = 0; i < 60; i++) {
    starRng = (starRng * 9301 + 49297) % 233280;
    const sx = (starRng / 233280) * CONFIG.CANVAS_WIDTH;
    starRng = (starRng * 9301 + 49297) % 233280;
    const sy = (starRng / 233280) * (CONFIG.CANVAS_HEIGHT * 0.6);
    starRng = (starRng * 9301 + 49297) % 233280;
    const size = 1 + (starRng / 233280) * 1.5;
    stars.push({ x: sx, y: sy, size });
  }

  // Pre-generate grass speckles
  const speckles = [];
  let spkRng = 54321;
  for (let i = 0; i < 150; i++) {
    spkRng = (spkRng * 9301 + 49297) % 233280;
    const rx = (spkRng / 233280) * CONFIG.CANVAS_WIDTH;
    spkRng = (spkRng * 9301 + 49297) % 233280;
    const ry = (spkRng / 233280) * CONFIG.CANVAS_HEIGHT;
    spkRng = (spkRng * 9301 + 49297) % 233280;
    const shade = (spkRng / 233280) > 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.05)';
    speckles.push({ x: rx, y: ry, shade });
  }

  function drawSky(clockTime) {
    // Clock: 0..75 day, 75..120 night
    let color = CONFIG.COLORS.SKY_DAY;
    let starAlpha = 0;

    if (clockTime >= 60 && clockTime < 75) {
      // Dusk transition
      const t = (clockTime - 60) / 15;
      color = lerpColor(CONFIG.COLORS.SKY_DAY, CONFIG.COLORS.SKY_DUSK, t);
    } else if (clockTime >= 75 && clockTime < 85) {
      // Nightfall transition
      const t = (clockTime - 75) / 10;
      color = lerpColor(CONFIG.COLORS.SKY_DUSK, CONFIG.COLORS.SKY_NIGHT, t);
      starAlpha = t;
    } else if (clockTime >= 85 && clockTime < 115) {
      color = CONFIG.COLORS.SKY_NIGHT;
      starAlpha = 1;
    } else if (clockTime >= 115) {
      // Dawn transition
      const t = (clockTime - 115) / 5;
      color = lerpColor(CONFIG.COLORS.SKY_NIGHT, CONFIG.COLORS.SKY_DAY, t);
      starAlpha = 1 - t;
    }

    ctx.fillStyle = color;
    ctx.fillRect(0, 0, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT);

    // Stars
    if (starAlpha > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(255, 255, 255, ${starAlpha * 0.85})`;
      for (const s of stars) {
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawGround(pond) {
    // Sandy border / coastline
    ctx.fillStyle = CONFIG.COLORS.SAND;
    ctx.fillRect(0, 0, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT);

    // Main grass island
    ctx.fillStyle = CONFIG.COLORS.GROUND;
    ctx.fillRect(16, 16, CONFIG.CANVAS_WIDTH - 32, CONFIG.CANVAS_HEIGHT - 32);

    // Grass texture speckles
    for (const sp of speckles) {
      ctx.fillStyle = sp.shade;
      ctx.fillRect(sp.x, sp.y, 3, 3);
    }

    // Pond
    ctx.save();
    // Pond rim
    ctx.beginPath();
    ctx.arc(pond.x, pond.y, pond.radius + 6, 0, Math.PI * 2);
    ctx.fillStyle = CONFIG.COLORS.POND_RIM;
    ctx.fill();

    // Pond water
    ctx.beginPath();
    ctx.arc(pond.x, pond.y, pond.radius, 0, Math.PI * 2);
    ctx.fillStyle = CONFIG.COLORS.POND;
    ctx.fill();
    ctx.restore();
  }

  function drawNode(node) {
    if (!node.active || node.units <= 0) return;

    ctx.save();
    const sway = Math.sin(node.phase) * 2;

    if (node.type === 'pine') {
      // Trunk
      ctx.fillStyle = CONFIG.COLORS.PINE_TRUNK;
      ctx.fillRect(node.x - 4, node.y - 10, 8, 20);
      // Leaves (two stacked circles)
      ctx.fillStyle = CONFIG.COLORS.PINE_LEAF;
      ctx.beginPath();
      ctx.arc(node.x + sway, node.y - 14, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(node.x + sway * 0.5, node.y - 28, 13, 0, Math.PI * 2);
      ctx.fill();
    } else if (node.type === 'rock') {
      ctx.fillStyle = CONFIG.COLORS.ROCK;
      ctx.beginPath();
      ctx.ellipse(node.x, node.y, 14, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#90a4ae';
      ctx.beginPath();
      ctx.arc(node.x - 3, node.y - 3, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (node.type === 'berry') {
      ctx.fillStyle = CONFIG.COLORS.BERRY_BUSH;
      ctx.beginPath();
      ctx.arc(node.x + sway, node.y, 16, 0, Math.PI * 2);
      ctx.fill();
      // Berries
      ctx.fillStyle = CONFIG.COLORS.BERRY_FRUIT;
      ctx.beginPath();
      ctx.arc(node.x - 5 + sway, node.y - 4, 3, 0, Math.PI * 2);
      ctx.arc(node.x + 4 + sway, node.y - 2, 3.5, 0, Math.PI * 2);
      ctx.arc(node.x + sway, node.y + 5, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (node.type === 'grass') {
      ctx.strokeStyle = CONFIG.COLORS.GRASS_TUFT;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(node.x - 6, node.y + 6);
      ctx.lineTo(node.x - 10 + sway, node.y - 8);
      ctx.moveTo(node.x, node.y + 6);
      ctx.lineTo(node.x + sway, node.y - 12);
      ctx.moveTo(node.x + 6, node.y + 6);
      ctx.lineTo(node.x + 10 + sway, node.y - 8);
      ctx.stroke();
    }

    // Yield label
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`×${node.units}`, node.x, node.y + 24);

    ctx.restore();
  }

  function drawBuilding(b, clockTime) {
    if (!b.active) return;
    ctx.save();

    if (b.type === 'campfire') {
      // Ring of stones
      ctx.fillStyle = CONFIG.COLORS.CAMPFIRE_STONE;
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(b.x + Math.cos(ang) * 12, b.y + Math.sin(ang) * 12, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Flame flickering
      const flicker = Math.sin(clockTime * 15) * 2 + Math.cos(clockTime * 23) * 1.5;
      const flameR = Math.max(4, 9 + flicker);
      ctx.fillStyle = CONFIG.COLORS.CAMPFIRE_FLAME;
      ctx.beginPath();
      ctx.arc(b.x, b.y - 2, flameR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fff176';
      ctx.beginPath();
      ctx.arc(b.x, b.y - 3, flameR * 0.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.type === 'shelter') {
      // Tent body
      ctx.fillStyle = CONFIG.COLORS.SHELTER_TENT;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y - 22);
      ctx.lineTo(b.x - 22, b.y + 16);
      ctx.lineTo(b.x + 22, b.y + 16);
      ctx.closePath();
      ctx.fill();

      // Dark doorway
      ctx.fillStyle = CONFIG.COLORS.SHELTER_DOOR;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y - 6);
      ctx.lineTo(b.x - 8, b.y + 16);
      ctx.lineTo(b.x + 8, b.y + 16);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  function drawWolf(wolf, isNight = false) {
    if (!wolf.active) return;
    ctx.save();

    const isAlpha = wolf.isAlpha;
    const bodyColor = isAlpha ? CONFIG.COLORS.WOLF_ALPHA_BODY : CONFIG.COLORS.WOLF_BODY;
    const eyeColor = isAlpha ? CONFIG.COLORS.WOLF_ALPHA_EYES : CONFIG.COLORS.WOLF_EYES;
    const radius = isAlpha ? wolf.radius + 2 : wolf.radius;

    // Body
    ctx.fillStyle = isNight ? '#90a4ae' : bodyColor;
    ctx.beginPath();
    ctx.arc(wolf.x, wolf.y, radius, 0, Math.PI * 2);
    ctx.fill();

    if (isNight) {
      ctx.strokeStyle = isAlpha ? '#ff5252' : '#ffb74d';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Ears
    ctx.fillStyle = '#212121';
    ctx.beginPath();
    ctx.arc(wolf.x - 6, wolf.y - radius + 2, 4, 0, Math.PI * 2);
    ctx.arc(wolf.x + 6, wolf.y - radius + 2, 4, 0, Math.PI * 2);
    ctx.fill();

    // Eyes
    ctx.fillStyle = isNight ? '#ffea00' : eyeColor;
    if (isNight) {
      ctx.shadowColor = '#ff3d00';
      ctx.shadowBlur = 14;
    }
    ctx.beginPath();
    ctx.arc(wolf.x - 4, wolf.y - 3, isNight ? 4 : 2.5, 0, Math.PI * 2);
    ctx.arc(wolf.x + 4, wolf.y - 3, isNight ? 4 : 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Health bar if damaged
    if (wolf.hp < wolf.maxHp && wolf.hp > 0) {
      const barW = 24;
      const barH = 4;
      const bx = wolf.x - barW / 2;
      const by = wolf.y - radius - 10;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
      ctx.fillRect(bx, by, barW, barH);
      ctx.fillStyle = '#f44336';
      ctx.fillRect(bx, by, barW * (wolf.hp / wolf.maxHp), barH);
    }

    ctx.restore();
  }

  function drawMara(mara, isNight = false) {
    ctx.save();

    // Hood / Body
    ctx.fillStyle = CONFIG.COLORS.MARA_CLOTHES;
    ctx.beginPath();
    ctx.arc(mara.x, mara.y, mara.radius, 0, Math.PI * 2);
    ctx.fill();

    // Cloak outline if crafted
    if (mara.hasCloak || isNight) {
      ctx.strokeStyle = isNight ? '#ffcc80' : '#d4a373';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Face
    const fx = mara.x + mara.facingX * 4;
    const fy = mara.y + mara.facingY * 4;
    ctx.fillStyle = CONFIG.COLORS.MARA_FACE;
    ctx.beginPath();
    ctx.arc(fx, fy, mara.radius * 0.45, 0, Math.PI * 2);
    ctx.fill();

    // Compass on chest
    ctx.fillStyle = CONFIG.COLORS.MARA_COMPASS;
    ctx.beginPath();
    ctx.arc(mara.x, mara.y, 4, 0, Math.PI * 2);
    ctx.fill();

    // Torch in hand
    if (mara.hasTorch) {
      const tx = mara.x + mara.facingX * (mara.radius + 6);
      const ty = mara.y + mara.facingY * (mara.radius + 6);
      ctx.fillStyle = CONFIG.COLORS.CAMPFIRE_FLAME;
      ctx.beginPath();
      ctx.arc(tx, ty, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Gathering Ring Indicator
    if (mara.gatheringNode) {
      const progress = mara.gatherProgress / CONFIG.GATHER_TIME;
      ctx.strokeStyle = '#ffd54f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(mara.gatheringNode.x, mara.gatheringNode.y, mara.gatheringNode.radius + 8, 0, Math.PI * 2 * progress);
      ctx.stroke();
    }

    // Swing Arc Flash
    if (mara.isSwinging) {
      const angle = Math.atan2(mara.facingY, mara.facingX);
      const startAngle = angle - CONFIG.TORCH_SWING_ARC * 0.5;
      const endAngle = angle + CONFIG.TORCH_SWING_ARC * 0.5;

      ctx.strokeStyle = mara.hasTorch ? 'rgba(255, 152, 0, 0.8)' : 'rgba(255, 255, 255, 0.6)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(mara.x, mara.y, CONFIG.TORCH_SWING_RADIUS, startAngle, endAngle);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawNightLight(state) {
    if (!state.isNight) return;

    ctx.save();
    // Night darkness mask over background/ground/nodes/buildings
    ctx.fillStyle = 'rgba(6, 8, 22, 0.84)';
    ctx.fillRect(0, 0, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT);

    // Warm campfire glows
    ctx.globalCompositeOperation = 'lighter';
    for (const b of state.buildings) {
      if (b.active && b.type === 'campfire') {
        const grad = ctx.createRadialGradient(b.x, b.y, 10, b.x, b.y, b.lightRadius);
        grad.addColorStop(0, 'rgba(255, 140, 20, 0.45)');
        grad.addColorStop(0.5, 'rgba(255, 110, 0, 0.2)');
        grad.addColorStop(1, 'rgba(255, 90, 0, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.lightRadius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Torch light for Mara if she has torch
    if (state.mara.hasTorch) {
      const grad = ctx.createRadialGradient(state.mara.x, state.mara.y, 5, state.mara.x, state.mara.y, 75);
      grad.addColorStop(0, 'rgba(255, 160, 30, 0.5)');
      grad.addColorStop(1, 'rgba(255, 100, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(state.mara.x, state.mara.y, 75, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawHUD(state) {
    ctx.save();

    // Top-Left Status Box
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    drawRoundedRect(ctx, 16, 16, 260, 95, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Day & Time
    const hours = Math.floor(6 + (state.clockTime / 120) * 24) % 24;
    const mins = Math.floor(((state.clockTime / 120) * 24 * 60) % 60);
    const timeStr = `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`DAY ${state.dayNumber}   ${timeStr}`, 28, 38);

    // Health Bar
    ctx.font = '12px sans-serif';
    ctx.fillStyle = '#ef5350';
    ctx.fillText('HP', 28, 62);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.fillRect(88, 52, 110, 12);
    ctx.fillStyle = '#ef5350';
    const hpRatio = Math.max(0, state.mara.health / state.mara.maxHealth);
    ctx.fillRect(88, 52, 110 * hpRatio, 12);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${Math.ceil(state.mara.health)}/${state.mara.maxHealth}`, 204, 62);

    // Hunger Bar
    ctx.fillStyle = '#ffa726';
    ctx.fillText('FOOD', 28, 88);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.fillRect(88, 78, 110, 12);
    ctx.fillStyle = '#ffa726';
    const hungerRatio = Math.max(0, state.mara.hunger / state.mara.maxHunger);
    ctx.fillRect(88, 78, 110 * hungerRatio, 12);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${Math.ceil(state.mara.hunger)}/100`, 204, 88);

    // Warning text under HUD
    if (state.clockTime >= 63 && state.clockTime < 75) {
      ctx.fillStyle = '#ffb74d';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('⚠️ DUSK: Get back to the campfire!', 16, 130);
    } else if (state.isNight) {
      ctx.fillStyle = '#ef5350';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('🌙 NIGHT: Stay in the firelight!', 16, 130);
    }

    // Top-Right Inventory Chips
    const inv = state.mara.inventory;
    const items = [
      { name: 'Wood', val: inv.wood, color: '#8d6e63' },
      { name: 'Stone', val: inv.stone, color: '#78909c' },
      { name: 'Berry', val: inv.berries, color: '#e53935' },
      { name: 'Fiber', val: inv.fiber, color: '#81c784' },
      { name: 'Pelt', val: inv.pelts, color: '#d4a373' },
    ];

    let ix = CONFIG.CANVAS_WIDTH - 16;
    ctx.font = 'bold 13px sans-serif';
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      const text = `${it.name}: ${it.val}`;
      const tw = ctx.measureText(text).width + 16;
      ix -= tw;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
      drawRoundedRect(ctx, ix, 16, tw, 28, 6);
      ctx.fill();
      ctx.strokeStyle = it.color;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText(text, ix + tw / 2, 35);
      ix -= 8;
    }

    // Bottom Objective Line
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    drawRoundedRect(ctx, CONFIG.CANVAS_WIDTH / 2 - 320, CONFIG.CANVAS_HEIGHT - 46, 640, 32, 8);
    ctx.fill();
    ctx.fillStyle = '#e0e0e0';
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'center';
    let objText = '';
    if (state.dayNumber === 1 && !state.isNight) {
      objText = 'Objective: Gather Wood (5) & Stone (3) [Hold E] to build a Campfire [1] before dark.';
    } else if (state.isNight) {
      objText = 'Objective: Stay inside the Campfire light. Swing Torch/Stick [Space] if wolves attack.';
    } else if (!state.mara.hasTorch) {
      objText = 'Objective: Gather Wood (2) & Fiber (1) to build a Torch [3].';
    } else if (!checkShelterStanding(state)) {
      objText = 'Objective: Gather Wood (10), Stone (2) & Fiber (5) to build a Shelter [2].';
    } else {
      objText = 'Objective: Shelter built! Survive until the dawn of Day 4 to win.';
    }
    ctx.fillText(objText, CONFIG.CANVAS_WIDTH / 2, CONFIG.CANVAS_HEIGHT - 25);

    // Toast message
    if (state.toast.message) {
      ctx.fillStyle = 'rgba(20, 20, 30, 0.9)';
      drawRoundedRect(ctx, CONFIG.CANVAS_WIDTH / 2 - 250, CONFIG.CANVAS_HEIGHT - 95, 500, 36, 8);
      ctx.fill();
      ctx.strokeStyle = '#ffd54f';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#ffd54f';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(state.toast.message, CONFIG.CANVAS_WIDTH / 2, CONFIG.CANVAS_HEIGHT - 72);
    }

    ctx.restore();
  }

  function checkShelterStanding(state) {
    return state.buildings.some(b => b.active && b.type === 'shelter');
  }

  function drawTitleScreen(bestResult) {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 14, 26, 0.85)';
    ctx.fillRect(0, 0, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT);

    const cx = CONFIG.CANVAS_WIDTH / 2;

    ctx.fillStyle = '#80cbc4';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('A SHIPWRECK · THREE NIGHTS · ONE LIGHT', cx, 140);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px serif';
    ctx.fillText('MARA', cx, 210);

    ctx.fillStyle = '#ffd54f';
    ctx.font = 'italic 22px serif';
    ctx.fillText('Last Light on Ember Isle', cx, 245);

    ctx.fillStyle = '#b0bec5';
    ctx.font = '15px sans-serif';
    const story = 'Mara washed up on Ember Isle with nothing but her compass. By day, gather wood, stone, berries and fiber. By night, wolves hunt. Build a campfire for warmth and safety, raise a shelter, and live to see the dawn of Day 4.';
    wrapText(ctx, story, cx, 300, 680, 22);

    // Controls Panel
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.fillRect(cx - 300, 370, 600, 170);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.strokeRect(cx - 300, 370, 600, 170);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('CONTROLS', cx, 395);

    ctx.font = '14px sans-serif';
    ctx.fillStyle = '#cfd8dc';
    ctx.fillText('Move: WASD / Arrow Keys', cx - 140, 430);
    ctx.fillText('Gather: Hold E / Mouse / Touch', cx + 140, 430);
    ctx.fillText('Build Campfire: [1]   Shelter: [2]   Torch: [3]', cx, 465);
    ctx.fillText('Swing Torch/Stick: [Space]   Eat Berry: [Q]   Pause: [P]', cx, 500);

    ctx.fillStyle = '#80ebff';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('PRESS SPACE OR CLICK TO BEGIN SURVIVAL', cx, 590);

    if (bestResult) {
      ctx.fillStyle = '#ffd54f';
      ctx.font = '14px sans-serif';
      ctx.fillText(`Best Record: Survived ${bestResult} Days`, cx, 630);
    }

    ctx.restore();
  }

  function drawPauseScreen() {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(0, 0, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT);

    const cx = CONFIG.CANVAS_WIDTH / 2;
    const cy = CONFIG.CANVAS_HEIGHT / 2;

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 48px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', cx, cy - 20);

    ctx.fillStyle = '#b0bec5';
    ctx.font = '18px sans-serif';
    ctx.fillText('Press P or Space to resume', cx, cy + 30);
    ctx.restore();
  }

  function drawGameOverScreen(state, bestResult) {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 12, 20, 0.92)';
    ctx.fillRect(0, 0, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT);

    const cx = CONFIG.CANVAS_WIDTH / 2;

    if (state.isWin) {
      ctx.fillStyle = '#ffd54f';
      ctx.font = 'bold 48px serif';
      ctx.textAlign = 'center';
      ctx.fillText('DAWN OF DAY 4', cx, 130);

      ctx.fillStyle = '#81c784';
      ctx.font = '18px sans-serif';
      ctx.fillText('Mara survived. Shelter standing. Journal full.', cx, 170);
    } else {
      ctx.fillStyle = '#e53935';
      ctx.font = 'bold 48px serif';
      ctx.textAlign = 'center';
      ctx.fillText('THE ISLE KEEPS HER', cx, 130);

      const reasonStr = state.lossReason === 'wolves' ? 'Mara was overcome by the wolf pack.' : 'Mara succumbed to severe starvation.';
      ctx.fillStyle = '#ef9a9a';
      ctx.font = '18px sans-serif';
      ctx.fillText(`Mara did not see the dawn — ${reasonStr}`, cx, 170);
    }

    // Totals Box
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.fillRect(cx - 280, 210, 560, 90);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.strokeRect(cx - 280, 210, 560, 90);

    ctx.fillStyle = '#ffffff';
    ctx.font = '15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Days Survived: ${state.daysSurvived}   |   Units Gathered: ${state.unitsGathered}`, cx, 245);
    ctx.fillText(`Wolves Driven Off: ${state.wolvesDrivenOff}   |   Things Built: ${state.thingsBuilt}`, cx, 275);

    // Journal Section
    ctx.fillStyle = '#ffd54f';
    ctx.font = 'bold 16px serif';
    ctx.fillText('MARA’S JOURNAL', cx, 335);

    ctx.fillStyle = '#b0bec5';
    ctx.font = 'italic 14px serif';
    let jy = 365;
    for (const line of state.journal) {
      ctx.fillText(`"${line}"`, cx, jy);
      jy += 28;
    }
    if (state.journal.length === 0) {
      ctx.fillText('"The first day ended before any words were written..."', cx, jy);
    }

    // Play again prompt
    ctx.fillStyle = '#80ebff';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('PRESS SPACE TO PLAY AGAIN', cx, 590);

    if (bestResult) {
      ctx.fillStyle = '#ffd54f';
      ctx.font = '14px sans-serif';
      ctx.fillText(`Best Record: Survived ${bestResult} Days`, cx, 630);
    }

    ctx.restore();
  }

  function lerpColor(c1, c2, t) {
    const parse = (hex) => [
      parseInt(hex.slice(1, 3), 16),
      parseInt(hex.slice(3, 5), 16),
      parseInt(hex.slice(5, 7), 16),
    ];
    const [r1, g1, b1] = parse(c1);
    const [r2, g2, b2] = parse(c2);
    const r = Math.round(r1 + (r2 - r1) * t);
    const g = Math.round(g1 + (g2 - g1) * t);
    const b = Math.round(b1 + (b2 - b1) * t);
    return `rgb(${r}, ${g}, ${b})`;
  }

  function wrapText(context, text, x, y, maxWidth, lineHeight) {
    const words = text.split(' ');
    let line = '';
    let currentY = y;
    for (let n = 0; n < words.length; n++) {
      const testLine = line + words[n] + ' ';
      const metrics = context.measureText(testLine);
      if (metrics.width > maxWidth && n > 0) {
        context.fillText(line, x, currentY);
        line = words[n] + ' ';
        currentY += lineHeight;
      } else {
        line = testLine;
      }
    }
    context.fillText(line, x, currentY);
  }

  function draw(state, screen = SCREENS.PLAY, bestResult = 0) {
    ctx.clearRect(0, 0, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT);

    // 1. Sky & Stars
    drawSky(state.clockTime);

    // 2. Ground & Pond
    drawGround(state.pond);

    // Night ambient shadow & campfire ground glow if night
    if (state.isNight) {
      ctx.save();
      ctx.fillStyle = 'rgba(10, 14, 32, 0.75)';
      ctx.fillRect(0, 0, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT);

      ctx.globalCompositeOperation = 'screen';
      for (const b of state.buildings) {
        if (b.active && b.type === 'campfire') {
          const grad = ctx.createRadialGradient(b.x, b.y, 8, b.x, b.y, b.lightRadius);
          grad.addColorStop(0, 'rgba(255, 190, 60, 0.9)');
          grad.addColorStop(0.4, 'rgba(255, 120, 15, 0.5)');
          grad.addColorStop(0.8, 'rgba(255, 60, 0, 0.2)');
          grad.addColorStop(1, 'rgba(255, 30, 0, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.lightRadius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // 3. Render Entities (Nodes, Buildings, Wolves, Mara) in depth order (sorted by Y)
    const entities = [];
    for (const n of state.nodes) if (n.active && n.units > 0) entities.push({ type: 'node', y: n.y, obj: n });
    for (const b of state.buildings) if (b.active) entities.push({ type: 'building', y: b.y, obj: b });
    for (const w of state.wolves) if (w.active) entities.push({ type: 'wolf', y: w.y, obj: w });
    entities.push({ type: 'mara', y: state.mara.y, obj: state.mara });

    entities.sort((a, b) => a.y - b.y);

    for (const ent of entities) {
      if (ent.type === 'node') drawNode(ent.obj);
      else if (ent.type === 'building') drawBuilding(ent.obj, state.clockTime);
      else if (ent.type === 'wolf') drawWolf(ent.obj, state.isNight);
      else if (ent.type === 'mara') drawMara(ent.obj, state.isNight);
    }

    // 4. Torch light overlay for Mara if she has torch at night
    if (state.isNight && state.mara.hasTorch) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const grad = ctx.createRadialGradient(state.mara.x, state.mara.y, 5, state.mara.x, state.mara.y, 85);
      grad.addColorStop(0, 'rgba(255, 200, 80, 0.5)');
      grad.addColorStop(1, 'rgba(255, 120, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(state.mara.x, state.mara.y, 85, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 5. HUD & Objectives
    drawHUD(state);

    // 6. Modal Screens
    if (screen === SCREENS.TITLE) {
      drawTitleScreen(bestResult);
    } else if (screen === SCREENS.PAUSED) {
      drawPauseScreen();
    } else if (screen === SCREENS.OVER) {
      drawGameOverScreen(state, bestResult);
    }
  }

  return { draw };
}
