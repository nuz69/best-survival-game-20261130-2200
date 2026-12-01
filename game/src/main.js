// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the island. ?shot=start|day|night|win (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld, EVENT_BUILD, EVENT_DAWN, EVENT_EAT, EVENT_GATHER, EVENT_HIT,
  EVENT_HOWL, EVENT_OVER, EVENT_WIN, EVENT_WOLF_KILL,
} from './world.js';
import {
  ACTION_BUILD_FIRE, ACTION_BUILD_SHELTER, ACTION_BUILD_TORCH, ACTION_CONFIRM,
  ACTION_EAT, ACTION_GATHER, ACTION_PAUSE, ACTION_SWING, createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    sound.unlock();
    announce('Playing. Gather wood, stone, berries and fiber — build before dark.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const day = world.state.day;
    if (world.state.over === 'won') {
      best = Math.max(best, day);
      saveBest(best);
      sound.win();
      announce(`You survived! Dawn of Day ${day}. Best ${best}.`);
    } else {
      if (day > best) {
        best = day;
        saveBest(best);
      }
      announce(`Game over on Day ${day}. Best ${best}.`);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    return actions;
  }

  function step(frameActions, firstStep) {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { dir: { x: 0, y: 0 }, gatherHeld: false, actions: 0 }, true);
      return;
    }
    // One-shot actions fire on the first step of the frame only.
    const snapshot = {
      dir: input.direction(),
      gatherHeld: input.gatherHeld(),
      actions: firstStep ? frameActions : 0,
    };
    const events = world.step(STEP, snapshot, false);
    if (events & EVENT_GATHER) sound.gather();
    if (events & EVENT_EAT) sound.eat();
    if (events & EVENT_BUILD) sound.build();
    if (events & EVENT_HIT) {
      sound.hit();
      announce(`A wolf bit Mara! Health ${Math.ceil(world.state.player.health)}.`);
    }
    if (events & EVENT_WOLF_KILL) sound.wolfKill();
    if (events & EVENT_HOWL) {
      sound.howl();
      announce('Night falls — the wolves are coming.');
    }
    if (events & EVENT_DAWN) {
      sound.dawn();
      announce(`Dawn of Day ${world.state.day}.`);
    }
    if (events & (EVENT_OVER | EVENT_WIN)) endGame();
    void ACTION_GATHER;
    void ACTION_SWING;
    void ACTION_EAT;
    void ACTION_BUILD_FIRE;
    void ACTION_BUILD_SHELTER;
    void ACTION_BUILD_TORCH;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const frameActions = handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      let first = true;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(frameActions, first);
        first = false;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting wolves bite unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('MARA — Last Light on Ember Isle. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
