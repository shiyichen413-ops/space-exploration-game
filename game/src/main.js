// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between title, sector map, planet
// approach and end screens, with a pause overlay on top of the map.
//
// ?seed=N fixes the sector. ?shot=map|planet|found|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP, STATION } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_OVER } from './world.js';
import {
  ACTION_CONFIRM, ACTION_DOWN, ACTION_HARVEST, ACTION_LEFT, ACTION_PAUSE,
  ACTION_REFUEL, ACTION_RESTART, ACTION_RETURN, ACTION_RIGHT, ACTION_SCAN,
  ACTION_UP, createInput,
} from './input.js';
import { createRenderer, planetButtons, SCREEN_END, SCREEN_MAP, SCREEN_PAUSED, SCREEN_PLANET, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { errorSound, foundSound, scanSound, travelSound, winSound } from './audio.js';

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

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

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
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, 1.2);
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

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    world.state.screen = SCREEN_MAP;
    screen = SCREEN_MAP;
    announce('Surveying the Kestrel Sector. Click a world to fly there.');
  }

  function endGame() {
    screen = SCREEN_END;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    if (world.state.endReason === 'surveyed') winSound();
    announce(`${world.state.endDetail} Score ${world.state.score}. Best ${best}.`);
  }

  /** A click on the map: a world to fly to, or the station to dock at. */
  function clickMap(point) {
    const s = world.state;
    if (s.ship.flying) return;
    const dx = point.x - STATION.x;
    const dy = point.y - STATION.y;
    if (dx * dx + dy * dy < (STATION.radius + 14) ** 2) {
      if (!s.atStation && world.plotCourse(-1)) travelSound();
      return;
    }
    for (const p of s.planets) {
      const px = point.x - p.x;
      const py = point.y - p.y;
      if (px * px + py * py < (p.radius + 10) ** 2) {
        s.selectedPlanet = p.index;
        if (world.plotCourse(p.index)) travelSound();
        else errorSound();
        return;
      }
    }
  }

  /** A click in planet view: an action button, or a site row to survey. */
  function clickPlanet(point) {
    const s = world.state;
    const { buttons, sites } = planetButtons(s);
    for (const b of buttons) {
      if (point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h) {
        if (!b.enabled) {
          errorSound();
          return;
        }
        if (b.id === 'scan' && world.scan()) scanSound();
        else if (b.id === 'harvest' && world.harvest()) foundSound();
        else if (b.id === 'refuel') world.returnToMap();
        return;
      }
    }
    for (const row of sites) {
      if (point.x >= row.x && point.x <= row.x + row.w && point.y >= row.y && point.y <= row.y + row.h) {
        s.selectedSite = row.index;
        if (!row.surveyed) {
          if (world.survey(row.index)) foundSound();
          else errorSound();
        }
        return;
      }
    }
  }

  function handleClicks() {
    for (const point of input.takeClicks()) {
      if (screen === SCREEN_TITLE) startGame();
      else if (screen === SCREEN_END) startGame();
      else if (screen === SCREEN_MAP) clickMap(point);
      else if (screen === SCREEN_PLANET) clickPlanet(point);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    const s = world.state;
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_MAP || screen === SCREEN_PLANET) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
        return;
      }
      if (screen === SCREEN_PAUSED) {
        screen = s.screen;
        announce('Flying again.');
        return;
      }
    }
    if (screen === SCREEN_TITLE || screen === SCREEN_END) {
      if (actions & (ACTION_CONFIRM | ACTION_RESTART)) startGame();
      return;
    }
    if (screen === SCREEN_MAP) {
      if (actions & ACTION_LEFT || actions & ACTION_UP) {
        s.selectedPlanet = (s.selectedPlanet + s.planets.length - 1) % s.planets.length;
      }
      if (actions & ACTION_RIGHT || actions & ACTION_DOWN) {
        s.selectedPlanet = (s.selectedPlanet + 1) % s.planets.length;
      }
      if (actions & ACTION_CONFIRM) {
        if (world.plotCourse(s.selectedPlanet)) travelSound();
        else errorSound();
      }
      if ((actions & ACTION_REFUEL) && s.atStation) {
        if (world.refuel()) foundSound();
        else errorSound();
      }
    } else if (screen === SCREEN_PLANET) {
      if (actions & ACTION_SCAN) {
        if (world.scan()) scanSound();
        else errorSound();
      }
      if (actions & ACTION_HARVEST) {
        if (world.harvest()) foundSound();
        else errorSound();
      }
      if (actions & ACTION_RETURN) world.returnToMap();
      if (actions & ACTION_UP) {
        s.selectedSite = (s.selectedSite + 2) % 3;
      }
      if (actions & ACTION_DOWN) {
        s.selectedSite = (s.selectedSite + 1) % 3;
      }
      if (actions & ACTION_CONFIRM) {
        const pressed = input.takeSelection();
        const siteIndex = pressed >= 0 ? pressed : s.selectedSite;
        const site = s.planets[s.currentPlanet]?.sites[siteIndex];
        if (site && !site.surveyed) {
          s.selectedSite = siteIndex;
          if (world.survey(siteIndex)) foundSound();
          else errorSound();
        }
      }
    }
  }

  function step() {
    const events = world.step(STEP);
    if (events & EVENT_OVER) endGame();
    else if (world.state.screen === SCREEN_END && screen !== SCREEN_END) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    handleClicks();
    const active = screen === SCREEN_MAP || screen === SCREEN_PLANET;
    if (active) {
      while (accumulator >= STEP && (screen === SCREEN_MAP || screen === SCREEN_PLANET)) {
        step();
        accumulator -= STEP;
        if (world.state.screen === SCREEN_MAP && screen === SCREEN_PLANET) screen = SCREEN_MAP;
        if (world.state.screen === SCREEN_PLANET && screen === SCREEN_MAP) screen = SCREEN_PLANET;
      }
    } else {
      accumulator = 0;
    }
    // Keep the loop's screen in step with the world's (arrival changes it).
    if (screen === SCREEN_MAP || screen === SCREEN_PLANET) screen = world.state.screen;
    renderer.draw(world.state, screen, best, now / 1000);
  }

  // Leaving the tab pauses a running game rather than letting fuel burn unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (screen === SCREEN_MAP || screen === SCREEN_PLANET)) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Starfall Survey. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
