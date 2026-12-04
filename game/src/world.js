// Starfall Survey — the sector, the ship and the survey loop.
// One world, one fixed step: the ship flies between worlds, scans them for
// sites, surveys what it finds, and spends fuel on every move. Catalog 12
// discoveries before the tanks run dry and the sector is surveyed.
import {
  FIELD, FUEL, KIND_COLORS, LAYOUT, PLANETS, QUOTA, SCREEN, SHIP_SPEED,
  SITE_KINDS, SITE_VALUE, STATION, STEP,
} from './config.js';
import { clockStamp, randomInt, randomPick, randomRange, shuffled } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_ARRIVED = 1;
export const EVENT_FOUND = 2;
export const EVENT_OVER = 4;
export const EVENT_REFUEL = 8;

/** Fuel a jump of `distance` pixels costs. */
export function jumpCost(distance) {
  return FUEL.jumpBase + Math.ceil(distance / FUEL.jumpPerPx);
}

function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

function buildPlanet(random, def, index) {
  const sites = shuffled(random, SITE_KINDS).slice(0, 3).map((site) => ({
    kind: site.kind,
    blurb: site.blurb,
    value: randomInt(random, SITE_VALUE.min, SITE_VALUE.max),
    surveyed: false,
  }));
  return {
    index,
    name: def.name,
    kind: def.kind,
    x: def.x + randomRange(random, -22, 22),
    y: def.y + randomRange(random, -18, 18),
    radius: def.radius,
    temp: randomInt(random, -180, 320),
    gravity: (randomRange(random, 0.3, 2.4)).toFixed(1),
    colors: KIND_COLORS[def.kind],
    // Each world wears its own face: band count, crater count, ring or none.
    bands: randomInt(random, 2, 5),
    craters: randomInt(random, 4, 12),
    ring: def.kind === 'gas' || random() < 0.18,
    ringTilt: randomRange(random, -0.5, 0.5),
    spin: randomRange(random, 0.2, 1.2),
    sites,
    scanned: false,
    harvested: false,
  };
}

export function createWorld(random) {
  const state = {
    screen: SCREEN.TITLE,
    fuel: FUEL.start,
    credits: 0,
    discoveries: 0,
    score: 0,
    elapsed: 0,
    endReason: null,
    endDetail: '',
    selectedPlanet: 0,
    selectedSite: 0,
    currentPlanet: -1,
    atStation: true,
    ship: { x: STATION.x, y: STATION.y, fromX: STATION.x, fromY: STATION.y, toX: STATION.x, toY: STATION.y, progress: 1, flying: false, target: -1 },
    planets: [],
    stars: [],
    log: [],
  };

  function log(text) {
    state.log.push({ time: clockStamp(state.elapsed), text });
    if (state.log.length > 40) state.log.shift();
  }

  function reset() {
    state.screen = SCREEN.TITLE;
    state.fuel = FUEL.start;
    state.credits = 0;
    state.discoveries = 0;
    state.score = 0;
    state.elapsed = 0;
    state.endReason = null;
    state.endDetail = '';
    state.selectedPlanet = 0;
    state.selectedSite = 0;
    state.currentPlanet = -1;
    state.atStation = true;
    state.ship = { x: STATION.x, y: STATION.y, fromX: STATION.x, fromY: STATION.y, toX: STATION.x, toY: STATION.y, progress: 1, flying: false, target: -1 };
    state.planets = PLANETS.map((def, index) => buildPlanet(random, def, index));
    state.stars = [];
    for (let i = 0; i < 190; i += 1) {
      state.stars.push({
        x: random() * FIELD.width,
        y: random() * FIELD.height,
        r: randomRange(random, 0.5, 1.8),
        tw: randomRange(random, 0.4, 2.2),
        ph: randomRange(random, 0, Math.PI * 2),
      });
    }
    state.log = [];
    log('Survey ship Starfall launched from Meridian Station.');
    log('Mission: catalog 12 discoveries before the fuel runs out.');
  }

  /** Where the ship is heading, as a point: a planet index, or -1 for home. */
  function targetPoint(target) {
    if (target < 0) return { x: STATION.x, y: STATION.y };
    const p = state.planets[target];
    return { x: p.x, y: p.y };
  }

  /** Plot a course to planet `index` (or -1 for Meridian Station). Returns false when it cannot fly. */
  function plotCourse(index) {
    if (state.ship.flying) return false;
    if (index >= 0 && state.currentPlanet === index && state.screen === SCREEN.PLANET) return false;
    const point = targetPoint(index);
    const d = distance(state.ship.x, state.ship.y, point.x, point.y);
    if (d < 1) return false;
    const cost = jumpCost(d);
    if (state.fuel < cost) return false;
    state.fuel -= cost;
    state.ship.fromX = state.ship.x;
    state.ship.fromY = state.ship.y;
    state.ship.toX = point.x;
    state.ship.toY = point.y;
    state.ship.progress = 0;
    state.ship.flying = true;
    state.ship.target = index;
    state.screen = SCREEN.MAP;
    state.currentPlanet = -1;
    state.atStation = false;
    const dest = index < 0 ? STATION.name : state.planets[index].name;
    log(`Course plotted to ${dest} — ${cost} fuel burned.`);
    return true;
  }

  /** Scan the world the ship is orbiting: reveals its three sites. */
  function scan() {
    const p = state.planets[state.currentPlanet];
    if (!p || p.scanned || state.fuel < FUEL.scan) return false;
    state.fuel -= FUEL.scan;
    p.scanned = true;
    state.selectedSite = 0;
    log(`Scanned ${p.name}: ${p.sites.map((s) => s.kind).join(', ')}.`);
    return true;
  }

  /** Survey the selected site on the current world. */
  function survey(siteIndex) {
    const p = state.planets[state.currentPlanet];
    if (!p || !p.scanned) return false;
    const site = p.sites[siteIndex];
    if (!site || site.surveyed || state.fuel < FUEL.survey) return false;
    state.fuel -= FUEL.survey;
    site.surveyed = true;
    state.discoveries += 1;
    state.credits += site.value;
    log(`Discovered ${site.kind} on ${p.name} — ${site.blurb} (+${site.value} cr).`);
    if (state.discoveries >= QUOTA) endGame('surveyed');
    return true;
  }

  /** Harvest fuel from a gas giant, once per world. */
  function harvest() {
    const p = state.planets[state.currentPlanet];
    if (!p || p.kind !== 'gas' || p.harvested) return false;
    p.harvested = true;
    state.fuel += FUEL.gasHarvest;
    log(`Harvested hydrogen from ${p.name} (+${FUEL.gasHarvest} fuel).`);
    return true;
  }

  /** Buy fuel at Meridian Station with credits. */
  function refuel() {
    if (!state.atStation || state.credits < FUEL.refuelCost) return false;
    state.credits -= FUEL.refuelCost;
    state.fuel += FUEL.refuelAmount;
    log(`Refuelled at Meridian Station (+${FUEL.refuelAmount} fuel, -${FUEL.refuelCost} cr).`);
    return true;
  }

  /** Leave orbit and return to the sector map. */
  function returnToMap() {
    if (state.screen !== SCREEN.PLANET) return false;
    state.screen = SCREEN.MAP;
    return true;
  }

  function endGame(reason) {
    state.screen = SCREEN.END;
    state.endReason = reason;
    state.score = state.discoveries * 100 + state.credits + Math.max(0, Math.floor(state.fuel));
    state.endDetail = reason === 'surveyed'
      ? `Sector surveyed — all ${QUOTA} discoveries catalogued.`
      : 'Tanks dry. The Starfall drifts silent between the stars.';
    log(state.endDetail);
  }

  /** Advance the world one fixed step. `action` is the autopilot/loop's steering, unused here. */
  function step(dt) {
    if (state.screen === SCREEN.END) return EVENT_NONE;
    state.elapsed += dt;
    let events = EVENT_NONE;
    const ship = state.ship;
    if (ship.flying) {
      const total = distance(ship.fromX, ship.fromY, ship.toX, ship.toY);
      ship.progress += (SHIP_SPEED * dt) / Math.max(1, total);
      if (ship.progress >= 1) {
        ship.progress = 1;
        ship.x = ship.toX;
        ship.y = ship.toY;
        ship.flying = false;
        const target = ship.target;
        ship.target = -1;
        if (target < 0) {
          state.atStation = true;
          state.screen = SCREEN.MAP;
          log('Docked at Meridian Station.');
        } else {
          state.currentPlanet = target;
          state.selectedPlanet = target;
          state.screen = SCREEN.PLANET;
          log(`Arrived in orbit around ${state.planets[target].name}.`);
        }
        events |= EVENT_ARRIVED;
      } else {
        ship.x = ship.fromX + (ship.toX - ship.fromX) * ship.progress;
        ship.y = ship.fromY + (ship.toY - ship.fromY) * ship.progress;
      }
    }
    if (state.fuel <= 0 && state.screen !== SCREEN.END) {
      state.fuel = 0;
      endGame('adrift');
      events |= EVENT_OVER;
    }
    return events;
  }

  /** The cheapest jump the ship can still afford, for the HUD hint. */
  function cheapestJump() {
    let best = null;
    for (let i = 0; i < state.planets.length; i += 1) {
      const p = state.planets[i];
      const cost = jumpCost(distance(state.ship.x, state.ship.y, p.x, p.y));
      if (best === null || cost < best) best = cost;
    }
    return best;
  }

  reset();

  return {
    state,
    reset,
    plotCourse,
    scan,
    survey,
    harvest,
    refuel,
    returnToMap,
    step,
    jumpCost,
    cheapestJump,
    log,
  };
}
