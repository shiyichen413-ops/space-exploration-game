// The screenshot scenes behind ?shot=map|planet|found|end. Each one plays the
// real rules forward from a fresh sector for a fixed number of steps, steered
// by a simple autopilot (fly to the nearest unsurveyed world, scan it, survey
// its sites, harvest or refuel when the tanks run low), so every frame is what
// a short game really looks like and the same seed always gives the same frame.
import { SCREEN, STEP } from './config.js';
import { EVENT_OVER } from './world.js';

const MAP_SECONDS = 4;
const MAX_STEPS = 600 / STEP;

/** Step the world until the ship stops flying, or the step cap runs out. */
function flyUntilLanded(world, stepsLeft) {
  let steps = 0;
  while (world.state.ship.flying && steps < stepsLeft) {
    world.step(STEP);
    steps += 1;
  }
  return steps;
}

/** The nearest world that still has unsurveyed sites and an affordable jump. */
function nearestTarget(world) {
  const s = world.state;
  let best = -1;
  let bestDist = Infinity;
  for (let i = 0; i < s.planets.length; i += 1) {
    const p = s.planets[i];
    if (p.sites.every((site) => site.surveyed)) continue;
    const d = Math.hypot(s.ship.x - p.x, s.ship.y - p.y);
    if (d < 1) continue; // Already orbiting this world; fly somewhere new.
    const cost = world.jumpCost(d);
    // Keep enough fuel to scan and survey once on arrival, or do not jump.
    if (cost + 5 > s.fuel) continue;
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  return best;
}

/** Fly to a planet and scan it on arrival. Returns false when it cannot. */
function visitAndScan(world, target) {
  if (!world.plotCourse(target)) return false;
  flyUntilLanded(world, MAX_STEPS);
  if (world.state.screen !== SCREEN.PLANET) return false;
  world.scan();
  return true;
}

/** Survey every site the autopilot can reach, refuelling as it must, until the
 *  quota is met or the sector runs it dry. */
function playToEnd(world) {
  const s = world.state;
  let steps = 0;
  while (s.screen !== SCREEN.END && steps < MAX_STEPS) {
    if (s.screen === SCREEN.PLANET) {
      const p = s.planets[s.currentPlanet];
      const next = p.sites.findIndex((site) => !site.surveyed);
      if (!p.scanned) {
        if (!world.scan()) {
          world.returnToMap();
        }
      } else if (next >= 0) {
        if (!world.survey(next)) {
          // Too little fuel to survey: leave and refuel.
          world.returnToMap();
        }
      } else if (p.kind === 'gas' && !p.harvested) {
        world.harvest();
      } else {
        world.returnToMap();
      }
    } else if (s.screen === SCREEN.MAP && !s.ship.flying) {
      if (s.atStation && s.credits >= 10 && s.fuel < 70) {
        world.refuel();
        continue;
      }
      const target = nearestTarget(world);
      if (target >= 0) {
        world.plotCourse(target);
        flyUntilLanded(world, MAX_STEPS);
      } else if (!s.atStation && s.credits >= 10) {
        // Nothing affordable: fly home and buy fuel.
        world.plotCourse(-1);
        flyUntilLanded(world, MAX_STEPS);
      } else if (s.atStation && s.fuel < 70 && s.credits < 10) {
        // Stranded at home with no credits: survey the gas giant is the only
        // way out, but we cannot reach it — the run ends adrift.
        break;
      } else {
        break;
      }
    }
    world.step(STEP);
    steps += 1;
  }
}

/**
 * Set `world` to the named scene (map, planet, found or end; any other name is
 * map) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  const s = world.state;
  world.reset();
  s.screen = SCREEN.MAP;
  if (name === 'map') {
    for (let i = 0; i < MAP_SECONDS / STEP; i += 1) world.step(STEP);
    return { screen: SCREEN.MAP, best: 0 };
  }
  if (name === 'planet') {
    const target = nearestTarget(world);
    if (target >= 0) visitAndScan(world, target);
    return { screen: s.screen, best: 0 };
  }
  if (name === 'found') {
    // Two sites on the nearest world, one more on the next: a log that has
    // actually found things, and a HUD that shows discoveries 3/12.
    const first = nearestTarget(world);
    if (first >= 0 && visitAndScan(world, first)) {
      world.survey(0);
      world.survey(1);
      world.returnToMap();
      const second = nearestTarget(world);
      if (second >= 0 && visitAndScan(world, second)) {
        world.survey(0);
      }
    }
    return { screen: s.screen, best: 0 };
  }
  if (name === 'end') {
    playToEnd(world);
    return { screen: s.screen, best: 0 };
  }
  for (let i = 0; i < MAP_SECONDS / STEP; i += 1) world.step(STEP);
  return { screen: SCREEN.MAP, best: 0 };
}
