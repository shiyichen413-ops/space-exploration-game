// Keyboard and mouse, turned into game actions and logical click points.
// Clicks arrive in canvas pixels and are scaled into the 1280x720 logical field.
import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;
export const ACTION_HARVEST = 8;
export const ACTION_RETURN = 16;
export const ACTION_REFUEL = 32;
export const ACTION_RESTART = 64;
export const ACTION_UP = 128;
export const ACTION_DOWN = 256;
export const ACTION_LEFT = 512;
export const ACTION_RIGHT = 1024;

export function createInput(canvas) {
  let queued = 0;
  let clicks = [];
  let selection = -1;

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    const ox = (rect.width - FIELD.width * scale) / 2;
    const oy = (rect.height - FIELD.height * scale) / 2;
    return {
      x: (event.clientX - rect.left - ox) / scale,
      y: (event.clientY - rect.top - oy) / scale,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    switch (event.code) {
      case 'Space':
      case 'Enter':
        queued |= ACTION_CONFIRM;
        event.preventDefault();
        break;
      case 'KeyP':
      case 'Escape':
        queued |= ACTION_PAUSE;
        break;
      case 'KeyS':
        queued |= ACTION_SCAN;
        break;
      case 'KeyH':
        queued |= ACTION_HARVEST;
        break;
      case 'KeyM':
        queued |= ACTION_RETURN;
        break;
      case 'KeyR':
        queued |= ACTION_REFUEL | ACTION_RESTART;
        break;
      case 'Digit1':
        selection = 0;
        queued |= ACTION_CONFIRM;
        break;
      case 'Digit2':
        selection = 1;
        queued |= ACTION_CONFIRM;
        break;
      case 'Digit3':
        selection = 2;
        queued |= ACTION_CONFIRM;
        break;
      case 'ArrowUp':
        queued |= ACTION_UP;
        event.preventDefault();
        break;
      case 'ArrowDown':
        queued |= ACTION_DOWN;
        event.preventDefault();
        break;
      case 'ArrowLeft':
        queued |= ACTION_LEFT;
        event.preventDefault();
        break;
      case 'ArrowRight':
        queued |= ACTION_RIGHT;
        event.preventDefault();
        break;
      default:
        break;
    }
  });

  canvas.addEventListener('pointerdown', (event) => {
    clicks.push(toLogical(event));
  });

  return {
    takeActions() {
      const actions = queued;
      queued = 0;
      return actions;
    },
    takeClicks() {
      const taken = clicks;
      clicks = [];
      return taken;
    },
    takeSelection() {
      const value = selection;
      selection = -1;
      return value;
    },
  };
}

/** The input module keeps no mouse state between frames: clicks are a queue. */
export function inputNote() {
  return 'clicks are logical-field points; keys are queued action bits';
}
