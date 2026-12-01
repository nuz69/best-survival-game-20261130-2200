// Every pixel the game shows: the island, the sky that turns with the clock, Mara, the
// wolves, the campfire light, the HUD and the title / pause / end screens. The renderer
// only reads state — it never changes a rule.
import { BUILD, CYCLE, DAY_LENGTH, FIELD, FONT, PALETTE, PLAYER, WOLF } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mix(c1, c2, t) {
  const a = hexRgb(c1);
  const b = hexRgb(c2);
  return `rgb(${Math.round(lerp(a[0], b[0], t))}, ${Math.round(lerp(a[1], b[1], t))}, ${Math.round(lerp(a[2], b[2], t))})`;
}

function clockText(day, time) {
  // The cycle reads as one 24 h day: 06:00 at dawn, 18:00 at dusk, 06:00 again at dawn.
  const minutes = time < DAY_LENGTH
    ? 6 * 60 + (time / DAY_LENGTH) * 12 * 60
    : 18 * 60 + ((time - DAY_LENGTH) / (CYCLE - DAY_LENGTH)) * 12 * 60;
  const h = Math.floor(minutes / 60) % 24;
  const m = Math.floor(minutes % 60);
  return `Day ${day} · ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const speckles = [];
  const stars = [];
  const rng = createRandom(1234567);
  for (let i = 0; i < 260; i += 1) {
    speckles.push({ x: rng() * FIELD.width, y: rng() * FIELD.height, r: 1 + rng() * 2.2, dark: rng() < 0.5 });
  }
  for (let i = 0; i < 90; i += 1) {
    stars.push({ x: rng() * FIELD.width, y: rng() * 300, r: 0.6 + rng() * 1.4, tw: rng() * Math.PI * 2 });
  }

  function fit() {
    const scale = Math.min(canvas.clientWidth / FIELD.width, canvas.clientHeight / FIELD.height);
    const w = Math.floor(FIELD.width * scale);
    const h = Math.floor(FIELD.height * scale);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.setTransform(scale, 0, 0, scale, (canvas.clientWidth - w) / 2 / scale, (canvas.clientHeight - h) / 2 / scale);
  }

  function darkness(time) {
    if (time < DAY_LENGTH - 10) return 0;
    if (time < DAY_LENGTH) return ((time - (DAY_LENGTH - 10)) / 10) * 0.85;
    if (time < CYCLE - 8) return 1;
    return lerp(1, 0.1, (time - (CYCLE - 8)) / 8);
  }

  function drawSky(state) {
    const d = darkness(state.time);
    const dusk = state.time >= DAY_LENGTH - 10 && state.time < DAY_LENGTH
      ? 1 - Math.abs(state.time - (DAY_LENGTH - 5)) / 5 : 0;
    let sky = mix(PALETTE.skyDay, PALETTE.skyNight, d);
    if (dusk > 0) sky = mix(sky, PALETTE.skyDusk, dusk * 0.55);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Sun by day, moon by night, arcing across the sky.
    if (state.time < DAY_LENGTH) {
      const p = state.time / DAY_LENGTH;
      const sx = 120 + p * (FIELD.width - 240);
      const sy = 120 - Math.sin(p * Math.PI) * 70;
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath();
      ctx.arc(sx, sy, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 217, 77, 0.25)';
      ctx.beginPath();
      ctx.arc(sx, sy, 44, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const p = (state.time - DAY_LENGTH) / (CYCLE - DAY_LENGTH);
      const mx = 120 + p * (FIELD.width - 240);
      const my = 110 - Math.sin(p * Math.PI) * 60;
      ctx.fillStyle = '#e8ecf5';
      ctx.beginPath();
      ctx.arc(mx, my, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c9d2e3';
      ctx.beginPath();
      ctx.arc(mx - 6, my - 4, 5, 0, Math.PI * 2);
      ctx.arc(mx + 7, my + 6, 3.5, 0, Math.PI * 2);
      ctx.fill();
      for (const s of stars) {
        ctx.fillStyle = `rgba(223, 232, 255, ${0.35 + 0.4 * Math.abs(Math.sin(state.elapsed * 0.7 + s.tw))})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawGround(pond) {
    // Grass, sand rim, speckles, pond.
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.strokeStyle = PALETTE.sand;
    ctx.lineWidth = 26;
    ctx.strokeRect(13, 13, FIELD.width - 26, FIELD.height - 26);
    for (const s of speckles) {
      ctx.fillStyle = s.dark ? 'rgba(0, 0, 0, 0.10)' : 'rgba(255, 255, 255, 0.08)';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.pondEdge;
    ctx.beginPath();
    ctx.ellipse(pond.x, pond.y, pond.r + 8, (pond.r + 8) * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.pond;
    ctx.beginPath();
    ctx.ellipse(pond.x, pond.y, pond.r, pond.r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.beginPath();
    ctx.ellipse(pond.x - 22, pond.y - 14, 26, 8, -0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawNode(node) {
    if (!node.active) return;
    const { x, y } = node;
    if (node.kind === 0) {
      ctx.fillStyle = PALETTE.treeTrunk;
      ctx.fillRect(x - 4, y - 6, 8, 22);
      ctx.fillStyle = PALETTE.treeLeaf;
      ctx.beginPath();
      ctx.arc(x, y - 18, 20, 0, Math.PI * 2);
      ctx.arc(x - 13, y - 6, 14, 0, Math.PI * 2);
      ctx.arc(x + 13, y - 6, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.treeLeaf2;
      ctx.beginPath();
      ctx.arc(x - 5, y - 24, 10, 0, Math.PI * 2);
      ctx.fill();
    } else if (node.kind === 1) {
      ctx.fillStyle = PALETTE.rockDark;
      ctx.beginPath();
      ctx.moveTo(x - 18, y + 8);
      ctx.lineTo(x - 10, y - 12);
      ctx.lineTo(x + 8, y - 14);
      ctx.lineTo(x + 18, y + 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.rock;
      ctx.beginPath();
      ctx.moveTo(x - 12, y + 6);
      ctx.lineTo(x - 7, y - 8);
      ctx.lineTo(x + 7, y - 9);
      ctx.lineTo(x + 12, y + 6);
      ctx.closePath();
      ctx.fill();
    } else if (node.kind === 2) {
      ctx.fillStyle = PALETTE.bushLeaf;
      ctx.beginPath();
      ctx.arc(x, y, 17, 0, Math.PI * 2);
      ctx.arc(x - 12, y + 5, 11, 0, Math.PI * 2);
      ctx.arc(x + 12, y + 5, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.berry;
      for (let i = 0; i < node.amount + 2; i += 1) {
        const a = node.phase + i * 1.7;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * 10, y + Math.sin(a) * 7 - 2, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.strokeStyle = PALETTE.fiber;
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 6; i += 1) {
        const a = -Math.PI / 2 + (i - 2.5) * 0.28;
        ctx.beginPath();
        ctx.moveTo(x + (i - 2.5) * 5, y + 8);
        ctx.quadraticCurveTo(x + (i - 2.5) * 7, y - 6, x + Math.cos(a) * 14, y + Math.sin(a) * 14);
        ctx.stroke();
      }
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.font = 'bold 11px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('×' + node.amount, x, y + 30);
  }

  function drawCampfire(b, elapsed) {
    const flick = Math.sin(elapsed * 9 + b.x) * 0.5 + Math.sin(elapsed * 13.7 + b.y) * 0.5;
    ctx.fillStyle = PALETTE.fireStone;
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(b.x + Math.cos(a) * 20, b.y + Math.sin(a) * 14, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#5a3d22';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(b.x - 13, b.y + 6);
    ctx.lineTo(b.x + 13, b.y - 4);
    ctx.moveTo(b.x + 13, b.y + 6);
    ctx.lineTo(b.x - 13, b.y - 4);
    ctx.stroke();
    const h = 26 + flick * 4;
    ctx.fillStyle = PALETTE.fireEdge;
    ctx.beginPath();
    ctx.moveTo(b.x - 11, b.y + 4);
    ctx.quadraticCurveTo(b.x - 13, b.y - h * 0.7, b.x, b.y - h);
    ctx.quadraticCurveTo(b.x + 13, b.y - h * 0.7, b.x + 11, b.y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.fireMid;
    ctx.beginPath();
    ctx.moveTo(b.x - 7, b.y + 4);
    ctx.quadraticCurveTo(b.x - 8, b.y - h * 0.5, b.x, b.y - h * 0.72);
    ctx.quadraticCurveTo(b.x + 8, b.y - h * 0.5, b.x + 7, b.y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.fireCore;
    ctx.beginPath();
    ctx.ellipse(b.x, b.y - 3, 4.5, 7 + flick, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawShelter(b) {
    ctx.strokeStyle = PALETTE.shelterWood;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(b.x - 34, b.y + 16);
    ctx.lineTo(b.x, b.y - 30);
    ctx.lineTo(b.x + 34, b.y + 16);
    ctx.moveTo(b.x - 22, b.y + 16);
    ctx.lineTo(b.x - 22, b.y - 6);
    ctx.moveTo(b.x + 22, b.y + 16);
    ctx.lineTo(b.x + 22, b.y - 6);
    ctx.stroke();
    ctx.fillStyle = PALETTE.shelterLeaf;
    ctx.beginPath();
    ctx.moveTo(b.x - 38, b.y + 14);
    ctx.lineTo(b.x, b.y - 34);
    ctx.lineTo(b.x + 38, b.y + 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.moveTo(b.x - 20, b.y + 16);
    ctx.lineTo(b.x, b.y - 18);
    ctx.lineTo(b.x + 20, b.y + 16);
    ctx.closePath();
    ctx.fill();
  }

  function drawWolf(w, player) {
    const ang = Math.atan2(player.y - w.y, player.x - w.x);
    const bob = Math.sin(w.phase + player.x * 0.01) * 2;
    ctx.save();
    ctx.translate(w.x, w.y);
    ctx.rotate(ang);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 6, 20, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = w.alpha ? '#3a3f4a' : PALETTE.wolf;
    ctx.beginPath();
    ctx.ellipse(0, bob * 0.4, w.alpha ? 25 : 22, w.alpha ? 13 : 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.wolfDark;
    ctx.beginPath();
    ctx.moveTo(14, -8);
    ctx.lineTo(20, -16);
    ctx.lineTo(24, -6);
    ctx.closePath();
    ctx.moveTo(14, 8);
    ctx.lineTo(20, 16);
    ctx.lineTo(24, 6);
    ctx.closePath();
    ctx.fill();
    // Tail.
    ctx.strokeStyle = PALETTE.wolfDark;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-20, 0);
    ctx.quadraticCurveTo(-30, -6 + bob, -34, 2 + bob);
    ctx.stroke();
    // Head.
    ctx.fillStyle = PALETTE.wolf;
    ctx.beginPath();
    ctx.arc(20, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.wolfDark;
    ctx.beginPath();
    ctx.moveTo(16, -7);
    ctx.lineTo(19, -14);
    ctx.lineTo(23, -7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = w.alpha ? PALETTE.danger : PALETTE.wolfEye;
    ctx.beginPath();
    ctx.arc(23, -3, 2.2, 0, Math.PI * 2);
    ctx.arc(23, 3, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    const maxHp = w.alpha ? WOLF.hp + 1 : WOLF.hp;
    if (w.hp < maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(w.x - 14, w.y - 28, 28, 5);
      ctx.fillStyle = PALETTE.danger;
      ctx.fillRect(w.x - 14, w.y - 28, 28 * (w.hp / maxHp), 5);
    }
  }

  function drawPlayer(p, state) {
    const blink = p.invulnerable > 0 && Math.floor(state.elapsed * 12) % 2 === 0;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 17, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    if (!blink) {
      ctx.fillStyle = PALETTE.player;
      ctx.beginPath();
      ctx.arc(0, 0, PLAYER.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.playerHood;
      ctx.beginPath();
      ctx.arc(Math.cos(p.facing) * 4, Math.sin(p.facing) * 4 - 3, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.playerSkin;
      ctx.beginPath();
      ctx.arc(Math.cos(p.facing) * 7, Math.sin(p.facing) * 7 - 3, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.compass;
      ctx.beginPath();
      ctx.arc(Math.cos(p.facing) * 10, Math.sin(p.facing) * 10 + 6, 3, 0, Math.PI * 2);
      ctx.fill();
      if (p.hasTorch) {
        const tx = Math.cos(p.facing) * 22;
        const ty = Math.sin(p.facing) * 22;
        ctx.strokeStyle = '#5a3d22';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(p.facing) * 12, Math.sin(p.facing) * 12);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.fillStyle = PALETTE.fireMid;
        ctx.beginPath();
        ctx.arc(tx, ty - 3, 6 + Math.sin(state.elapsed * 11) * 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = PALETTE.fireCore;
        ctx.beginPath();
        ctx.arc(tx, ty - 3, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      if (p.swingAnim > 0) {
        ctx.strokeStyle = 'rgba(255, 207, 77, 0.85)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 0, PLAYER.swingRange - 18, p.facing - PLAYER.swingArc / 2, p.facing + PLAYER.swingArc / 2);
        ctx.stroke();
      }
    }
    ctx.restore();
    // Gather progress ring.
    if (state.gatherTarget !== null && state.gatherProgress > 0) {
      const t = state.gatherTarget;
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(t.x, t.y - 26, 13, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.arc(t.x, t.y - 26, 13, -Math.PI / 2, -Math.PI / 2 + (state.gatherProgress / PLAYER.gatherTime) * Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawNight(state) {
    const d = darkness(state.time);
    if (d <= 0) return;
    ctx.fillStyle = `rgba(6, 10, 24, ${0.58 * d})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Warm pools of light, additive so the dark lifts around fires and the torch.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const lights = [];
    for (const b of state.buildings) {
      if (b.active && b.kind === 'campfire') lights.push({ x: b.x, y: b.y, r: BUILD.campfire.light });
    }
    const p = state.player;
    if (p.hasTorch) lights.push({ x: p.x + Math.cos(p.facing) * 22, y: p.y + Math.sin(p.facing) * 22, r: 110 });
    else lights.push({ x: p.x, y: p.y, r: 55 });
    for (const l of lights) {
      const g = ctx.createRadialGradient(l.x, l.y, 8, l.x, l.y, l.r);
      g.addColorStop(0, 'rgba(255, 190, 90, 0.34)');
      g.addColorStop(0.6, 'rgba(255, 150, 60, 0.14)');
      g.addColorStop(1, 'rgba(255, 150, 60, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function bar(x, y, w, h, frac, color, label) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x + 1, y + 1, (w - 2) * Math.max(0, Math.min(1, frac)), h - 2);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 12px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 6, y + h - 4);
  }

  function drawHud(state) {
    const p = state.player;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(10, 10, 330, 92);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 17px ' + FONT;
    ctx.textAlign = 'left';
    const night = state.time >= DAY_LENGTH;
    ctx.fillText((night ? '🌙 ' : '☀️ ') + clockText(state.day, state.time) + (night ? ' — NIGHT' : ''), 20, 34);
    bar(20, 44, 220, 16, p.health / p.maxHealth, p.health < 30 ? PALETTE.danger : '#e5534b', `❤ ${Math.ceil(p.health)} / ${p.maxHealth}`);
    bar(20, 66, 220, 16, p.hunger / PLAYER.maxHunger, '#e8912a', `🍖 ${Math.ceil(p.hunger)} / 100`);
    if (p.cloak) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = 'bold 12px ' + FONT;
      ctx.fillText('🧥 Warm cloak', 250, 58);
    }
    // Inventory, top right.
    const inv = state.inv;
    const chips = [`🪵 ${inv.wood}`, `🪨 ${inv.stone}`, `🫐 ${inv.berries}`, `🌾 ${inv.fiber}`, `🦺 ${inv.pelts}`];
    ctx.font = 'bold 15px ' + FONT;
    let cx = FIELD.width - 10;
    ctx.textAlign = 'right';
    for (const chip of chips) {
      const w = ctx.measureText(chip).width + 18;
      ctx.fillStyle = PALETTE.panel;
      ctx.fillRect(cx - w, 10, w, 30);
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(chip, cx - 9, 30);
      cx -= w + 8;
    }
    // Objective, bottom left.
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(10, FIELD.height - 66, 560, 56);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 14px ' + FONT;
    const shelter = state.buildings.some((b) => b.active && b.kind === 'shelter');
    const fire = state.buildings.some((b) => b.active && b.kind === 'campfire');
    ctx.fillText(shelter ? '✓ Shelter built — survive to the dawn of Day 4' : '☐ Build a shelter (2) — then survive 3 nights', 20, FIELD.height - 44);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '13px ' + FONT;
    ctx.fillText(fire ? '✓ Campfire lit — wolves will not enter its light' : '☐ Build a campfire (1) before dark — 5 wood + 3 stone', 20, FIELD.height - 24);
    // Build costs + controls, bottom right.
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(FIELD.width - 330, FIELD.height - 66, 320, 56);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '13px ' + FONT;
    ctx.fillText('1 Campfire 5🪵 3🪨 · 2 Shelter 10🪵 2🪨 5🌾 · 3 Torch 2🪵 1🌾', FIELD.width - 320, FIELD.height - 44);
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('WASD move · E gather · Space swing · Q eat berry · P pause', FIELD.width - 320, FIELD.height - 24);
    // Toast.
    if (state.toastTimer > 0 && state.toast) {
      ctx.font = 'bold 15px ' + FONT;
      const w = ctx.measureText(state.toast).width + 28;
      ctx.fillStyle = PALETTE.panel;
      ctx.fillRect((FIELD.width - w) / 2, 112, w, 34);
      ctx.fillStyle = PALETTE.gold;
      ctx.textAlign = 'center';
      ctx.fillText(state.toast, FIELD.width / 2, 134);
    }
    // Night warning.
    if (night) {
      ctx.fillStyle = PALETTE.danger;
      ctx.font = 'bold 13px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText('🐺 NIGHT — stay in the firelight', FIELD.width / 2, 164);
    }
    // Dusk warning: the last 15 seconds of daylight.
    if (!night && state.time > DAY_LENGTH - 15) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = 'bold 13px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText('🌆 DUSK — get back to the campfire!', FIELD.width / 2, 164);
    }
  }

  function panelBox(x, y, w, h) {
    ctx.fillStyle = 'rgba(8, 12, 22, 0.82)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(255, 217, 77, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(6, 10, 24, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panelBox(190, 78, 900, 564);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 26px ' + FONT;
    ctx.fillText('A SHIPWRECK · THREE NIGHTS · ONE LIGHT', 640, 128);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 84px Georgia, serif';
    ctx.fillText('MARA', 640, 216);
    ctx.fillStyle = PALETTE.fireMid;
    ctx.font = 'italic bold 30px Georgia, serif';
    ctx.fillText('Last Light on Ember Isle', 640, 258);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '16px ' + FONT;
    const story = [
      'Mara the cartographer washed up on Ember Isle with nothing but her compass.',
      'By day she gathers wood, stone, berries and fiber. By night the wolves come.',
      'Build a campfire to hold the dark back, raise a shelter, and live to see',
      'the dawn of Day 4. Bold hunters take pelts with a torch — three make a warm cloak.',
      'The cautious stay in the firelight and forage. Either way: survive.',
    ];
    story.forEach((line, i) => ctx.fillText(line, 640, 300 + i * 24));
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '15px ' + FONT;
    ctx.fillText('WASD / arrows — move · E — gather · 1 / 2 / 3 — build campfire / shelter / torch', 640, 448);
    ctx.fillText('Space — swing torch · Q — eat a berry · P — pause', 640, 472);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 22px ' + FONT;
    const blink = Math.floor(state.elapsed * 1.6) % 2 === 0;
    if (blink) ctx.fillText('— PRESS SPACE OR CLICK TO BEGIN —', 640, 528);
    if (best) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '14px ' + FONT;
      ctx.fillText(`Best: survived to Day ${best}`, 640, 566);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(6, 10, 24, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 54px Georgia, serif';
    ctx.fillText('Paused', 640, 330);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '18px ' + FONT;
    ctx.fillText('Press P or Space to keep surviving.', 640, 372);
  }

  function drawOver(state, best) {
    const won = state.over === 'won';
    ctx.fillStyle = won ? 'rgba(20, 40, 16, 0.72)' : 'rgba(40, 10, 10, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panelBox(240, 90, 800, 540);
    ctx.textAlign = 'center';
    ctx.fillStyle = won ? PALETTE.gold : PALETTE.danger;
    ctx.font = 'bold 58px Georgia, serif';
    ctx.fillText(won ? 'DAWN OF DAY 4' : 'THE ISLE KEEPS HER', 640, 168);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'italic 22px Georgia, serif';
    ctx.fillText(won ? 'Mara survived — shelter standing, journal full.' : 'Mara did not see the dawn.', 640, 208);
    // The win says it all above; a loss gets its reason spelled out.
    if (!won) {
      ctx.font = '16px ' + FONT;
      ctx.fillText(state.overReason, 640, 240);
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 17px ' + FONT;
    ctx.fillText(`Days survived: ${state.day} · Gathered: ${state.gathered} · Wolves driven off: ${state.wolvesKilled} · Built: ${state.built}`, 640, 292);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = 'italic 15px Georgia, serif';
    ctx.fillText('— From Mara’s journal —', 640, 336);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '15px ' + FONT;
    for (let i = 0; i < state.noteCount; i += 1) {
      ctx.fillText(state.notes[i], 640, 364 + i * 24);
    }
    if (state.noteCount === 0) ctx.fillText('No dawns survived — the first page stays blank.', 640, 364);
    const blink = Math.floor(state.elapsed * 1.6) % 2 === 0;
    if (blink) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = 'bold 20px ' + FONT;
      ctx.fillText('— PRESS SPACE TO PLAY AGAIN —', 640, 560);
    }
    if (best) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '14px ' + FONT;
      ctx.fillText(`Best: survived to Day ${best}`, 640, 596);
    }
  }

  function draw(state, screen, best) {
    fit();
    drawSky(state);
    drawGround({ x: 980, y: 170, r: 92 });
    // Depth order: nodes, buildings, wolves, player.
    for (const node of state.nodes) drawNode(node);
    for (const b of state.buildings) {
      if (!b.active) continue;
      if (b.kind === 'campfire') drawCampfire(b, state.elapsed);
      else drawShelter(b);
    }
    for (const w of state.wolves) if (w.active) drawWolf(w, state.player);
    drawPlayer(state.player, state);
    drawNight(state);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, best);
  }

  return { draw };
}
