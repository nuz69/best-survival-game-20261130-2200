// Main Entry Point for MARA — Last Light on Ember Isle
import { CONFIG, EVENTS } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { createRenderer, SCREENS } from './render.js';
import { createInput } from './input.js';
import { createSound } from './sound.js';
import { stageShot, autopilot } from './shots.js';

const STORAGE_KEY = 'mara-ember-isle.best';
const STATUS_EL_ID = 'game-status';

function init() {
  const canvas = document.getElementById('game');
  const statusEl = document.getElementById(STATUS_EL_ID);
  
  const params = new URLSearchParams(window.location.search);
  const shotName = params.get('shot');
  const seedParam = params.get('seed');
  const seedNum = seedParam !== null && seedParam !== '' ? parseInt(seedParam, 10) : NaN;
  const seed = !isNaN(seedNum) ? seedNum : Math.floor(Math.random() * 1000000);
  
  const random = createRandom(seed);
  const world = createWorld(random);
  const renderer = createRenderer(canvas);
  const input = createInput(canvas);
  const sound = createSound();

  let screen = SCREENS.TITLE;
  let prevScreen = SCREENS.TITLE;
  let best = parseInt(localStorage.getItem(STORAGE_KEY) || '0', 10);
  let audioStarted = false;

  function announce(msg) {
    if (statusEl) {
      statusEl.textContent = msg;
    }
  }

  function changeScreen(newScreen) {
    if (screen === newScreen) return;
    prevScreen = screen;
    screen = newScreen;
    if (screen === SCREENS.TITLE) announce("Title screen. Press space to start.");
    else if (screen === SCREENS.PLAY) announce(prevScreen === SCREENS.PAUSED ? "Game resumed." : "Game started.");
    else if (screen === SCREENS.PAUSED) announce("Game paused.");
    else if (screen === SCREENS.OVER) {
      const win = world.state.isWin;
      announce(win ? "You won! Dawn of Day 4." : `Game over. ${world.state.lossReason === 'hunger' ? 'Starvation' : 'The wolves got you'}.`);
      
      const currentBest = world.state.daysSurvived;
      if (currentBest > best) {
        best = currentBest;
        try {
          localStorage.setItem(STORAGE_KEY, best.toString());
        } catch (e) {}
      }
    }
  }

  // Handle screenshot scenes
  if (shotName) {
    const shot = stageShot(shotName, world);
    screen = shot.screen;
    best = shot.best;
    
    // Draw twice as per spec
    renderer.draw(world.state, screen, best);
    renderer.draw(world.state, screen, best);
    
    window.gameReady = true;
    return;
  }

  let lastTime = performance.now();
  let accumulator = 0;

  function loop(now) {
    const dt = Math.min(0.25, (now - lastTime) / 1000);
    lastTime = now;
    accumulator += dt;

    const actions = input.actions();

    // Screen-specific controls
    if (screen === SCREENS.TITLE || screen === SCREENS.OVER) {
      if (actions & CONFIG.ACTIONS.CONFIRM) {
        if (!audioStarted) {
          sound.unlock();
          audioStarted = true;
        }
        world.reset();
        changeScreen(SCREENS.PLAY);
      }
    } else if (screen === SCREENS.PLAY) {
      if (actions & CONFIG.ACTIONS.PAUSE) {
        changeScreen(SCREENS.PAUSED);
      }
    } else if (screen === SCREENS.PAUSED) {
      if ((actions & CONFIG.ACTIONS.PAUSE) || (actions & CONFIG.ACTIONS.CONFIRM)) {
        changeScreen(SCREENS.PLAY);
      }
    }

    // Fixed-step simulation
    while (accumulator >= CONFIG.DT) {
      const isHarmless = screen === SCREENS.TITLE;
      const stepInput = screen === SCREENS.PLAY ? {
        dx: input.dir.x,
        dy: input.dir.y,
        gather: input.gather,
        actions: actions // Actions only on first step of frame
      } : {};
      
      const events = world.step(CONFIG.DT, stepInput, isHarmless);
      
      // Play sounds
      if (audioStarted) {
        if (events & EVENTS.GATHERED) sound.gathered();
        if (events & EVENTS.EATEN) sound.eaten();
        if (events & EVENTS.BUILT) sound.built();
        if (events & EVENTS.BITTEN) {
          sound.bitten();
          announce("Bitten by a wolf!");
        }
        if (events & EVENTS.WOLF_DRIVEN_OFF) sound.wolfDrivenOff();
        if (events & EVENTS.NIGHT_FALLING) sound.nightFalling();
        if (events & EVENTS.DAWN) sound.dawn();
        if (events & EVENTS.GAME_WON) sound.gameWon();
      }

      if (!isHarmless && world.state.isGameOver && screen === SCREENS.PLAY) {
        changeScreen(SCREENS.OVER);
      }

      // We only pass actions to the first step of the frame
      stepInput.actions = 0;
      accumulator -= CONFIG.DT;
    }

    renderer.draw(world.state, screen, best);
    requestAnimationFrame(loop);
  }

  // Handle window focus for auto-pause
  window.addEventListener('blur', () => {
    if (screen === SCREENS.PLAY) changeScreen(SCREENS.PAUSED);
  });

  requestAnimationFrame(loop);
}

window.addEventListener('load', init);
