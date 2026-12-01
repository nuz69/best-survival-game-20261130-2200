// User Input Manager for MARA — Last Light on Ember Isle
import { ACTIONS } from './config.js';

export function createInput(canvas) {
  const keysDown = new Set();
  let pendingActions = 0;
  let isPointerGathering = false;

  function onKeyDown(e) {
    const key = e.key;

    // Prevent scrolling / default browser actions for game keys
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Tab', 'e', 'E', 'q', 'Q', 'p', 'P', 'Escape', '1', '2', '3'].includes(key)) {
      e.preventDefault();
    }

    if (!keysDown.has(key)) {
      keysDown.add(key);

      // Trigger one-shot actions on initial keypress
      if (key === '1') {
        pendingActions |= ACTIONS.BUILD_CAMPFIRE;
      } else if (key === '2') {
        pendingActions |= ACTIONS.BUILD_SHELTER;
      } else if (key === '3') {
        pendingActions |= ACTIONS.BUILD_TORCH;
      } else if (key === ' ') {
        pendingActions |= ACTIONS.SWING | ACTIONS.CONFIRM;
      } else if (key === 'q' || key === 'Q') {
        pendingActions |= ACTIONS.EAT;
      } else if (key === 'p' || key === 'P' || key === 'Escape') {
        pendingActions |= ACTIONS.PAUSE;
      }
    }
  }

  function onKeyUp(e) {
    keysDown.delete(e.key);
  }

  function onPointerDown(e) {
    isPointerGathering = true;
    // Mouse click / touch tap triggers swing & confirm for starting/resuming
    pendingActions |= ACTIONS.CONFIRM | ACTIONS.SWING;
  }

  function onPointerUp() {
    isPointerGathering = false;
  }

  function onPointerCancel() {
    isPointerGathering = false;
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
  }

  if (canvas) {
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);
  }

  function getDirection() {
    let dx = 0;
    let dy = 0;

    if (keysDown.has('w') || keysDown.has('W') || keysDown.has('ArrowUp')) dy -= 1;
    if (keysDown.has('s') || keysDown.has('S') || keysDown.has('ArrowDown')) dy += 1;
    if (keysDown.has('a') || keysDown.has('A') || keysDown.has('ArrowLeft')) dx -= 1;
    if (keysDown.has('d') || keysDown.has('D') || keysDown.has('ArrowRight')) dx += 1;

    if (dx !== 0 && dy !== 0) {
      const invLen = 1 / Math.hypot(dx, dy);
      dx *= invLen;
      dy *= invLen;
    }

    return { dx, dy };
  }

  function isGatherHeld() {
    return keysDown.has('e') || keysDown.has('E') || isPointerGathering;
  }

  function pollActions() {
    const actions = pendingActions;
    pendingActions = 0;
    return actions;
  }

  function destroy() {
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    }
    if (canvas) {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerCancel);
    }
  }

  return {
    getDirection,
    isGatherHeld,
    pollActions,
    destroy,
    get dir() { return getDirection(); },
    get gather() { return isGatherHeld(); },
    actions: pollActions,
  };
}
