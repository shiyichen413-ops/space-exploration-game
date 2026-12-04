// Starfall Survey — every tuning number, name and colour in one place.
// The sector is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** How many discoveries finish the survey and win the game. */
export const QUOTA = 12;

/** Fuel the ship launches with, and the cost of each action. */
export const FUEL = {
  start: 100,
  jumpBase: 4,
  jumpPerPx: 60,
  scan: 2,
  survey: 3,
  harvest: 0,
  refuelCost: 10,
  refuelAmount: 40,
  gasHarvest: 35,
};

/** Credits a surveyed site pays, by how rare its kind is. */
export const SITE_VALUE = { min: 15, max: 40 };

/** The ship's cruise speed across the sector map, pixels per second. */
export const SHIP_SPEED = 260;

/** The eight worlds of the Kestrel Sector, in fixed anchor spots (a seeded jitter
 *  moves each one a little, so every seed's map is the same shape, never identical). */
export const PLANETS = [
  { name: 'Aurelia', kind: 'ocean', x: 300, y: 150, radius: 34 },
  { name: 'Brine', kind: 'ice', x: 520, y: 110, radius: 26 },
  { name: 'Cinder', kind: 'volcanic', x: 760, y: 180, radius: 30 },
  { name: 'Dusk', kind: 'desert', x: 880, y: 380, radius: 28 },
  { name: 'Ember', kind: 'rocky', x: 700, y: 520, radius: 32 },
  { name: 'Frostmere', kind: 'barren', x: 480, y: 600, radius: 24 },
  { name: 'Galewind', kind: 'gas', x: 250, y: 540, radius: 40 },
  { name: 'Haven', kind: 'jungle', x: 150, y: 180, radius: 30 },
];

/** The home station the ship launches from and refuels at. */
export const STATION = { name: 'Meridian Station', x: 110, y: 360, radius: 16 };

/** What a scan can find on a world, with the flavour each kind carries. */
export const SITE_KINDS = [
  { kind: 'Ancient Ruins', blurb: 'crumbled arches, older than any chart' },
  { kind: 'Mineral Field', blurb: 'rich veins glittering under the dust' },
  { kind: 'Signal Source', blurb: 'a repeating beacon, patient and strange' },
  { kind: 'Life Signs', blurb: 'movement in the shallows, or the canopy' },
  { kind: 'Crystal Caves', blurb: 'hollow spires humming with stored light' },
  { kind: 'Derelict Station', blurb: 'a dead hulk, its logs still warm' },
  { kind: 'Fossil Beds', blurb: 'bones of something very large, very old' },
  { kind: 'Energy Anomaly', blurb: 'the instruments refuse to agree' },
];

/** Palette for each world kind: surface, light band, dark band, accent. */
export const KIND_COLORS = {
  ocean: ['#2e6fb0', '#7fc4e8', '#1d4a78', '#9fe8ff'],
  ice: ['#cfe8f2', '#ffffff', '#8fb8cc', '#e8f7ff'],
  volcanic: ['#8a2f1d', '#e8642a', '#3d1408', '#ffb347'],
  desert: ['#c99a4b', '#ecd096', '#8a6428', '#ffe9a8'],
  rocky: ['#8d8578', '#b8b0a2', '#5c564c', '#d8cfc0'],
  gas: ['#c98a3d', '#f2c069', '#7a4d1c', '#ffe1a1'],
  jungle: ['#2f7a3d', '#6fc46a', '#17451f', '#b8f2a0'],
  barren: ['#7a7468', '#a39c8c', '#4c483f', '#cfc8b8'],
};

export const PALETTE = {
  backdrop: '#070a18',
  nebulaA: '#1c2a5e',
  nebulaB: '#3d1c4e',
  star: '#ffffff',
  hud: '#0d1226',
  hudEdge: '#2a3a6e',
  panel: '#101736',
  panelEdge: '#2a3a6e',
  text: '#eef1f5',
  muted: '#9aa5c4',
  dim: '#6b7594',
  fuel: '#ffb347',
  fuelLow: '#ff5a4e',
  credits: '#7fe08a',
  accent: '#7fc4e8',
  gold: '#f2c94c',
  ship: '#e8f4ff',
  route: '#7fc4e8',
  danger: '#ff5a4e',
  ok: '#7fe08a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'starfall-survey.best';

/** Fixed screen geometry both the renderer and the click handling agree on. */
export const LAYOUT = {
  hudH: 56,
  logX: 980,
  logW: 300,
  mapTop: 56,
  planetCX: 330,
  planetCY: 400,
  planetR: 165,
  statsX: 560,
  statsW: 400,
  btnH: 40,
};

/** Screen names the world and renderer share. */
export const SCREEN = {
  TITLE: 'title',
  MAP: 'map',
  PLANET: 'planet',
  END: 'end',
};

/** How many mission minutes pass per real second of flight or survey work. */
export const CLOCK_RATE = 10;

/** Mission clock starts on Sol 1 at 06:00, the morning the survey launches. */
export const CLOCK_START = { sol: 1, hour: 6, minute: 0 };
