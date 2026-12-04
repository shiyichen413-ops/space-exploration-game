// Starfall Survey — everything the player sees, painted on one canvas.
// The sector map, the planet approach view, the survey log and the HUD are
// all drawn here from the world state; nothing is an image file.
import { FIELD, FONT, FUEL, LAYOUT, PALETTE, QUOTA, SCREEN, STATION } from './config.js';
import { jumpCost } from './world.js';

export const SCREEN_TITLE = SCREEN.TITLE;
export const SCREEN_MAP = SCREEN.MAP;
export const SCREEN_PLANET = SCREEN.PLANET;
export const SCREEN_END = SCREEN.END;
export const SCREEN_PAUSED = 'paused';

/** Rectangles the click handler needs: action buttons on the planet view. */
export function planetButtons(state) {
  const y = 610;
  const buttons = [];
  const p = state.planets[state.currentPlanet];
  if (!p) return { buttons, sites: [] };
  const bw = 130;
  const gap = 12;
  const x0 = LAYOUT.statsX;
  const defs = [
    { id: 'scan', label: p.scanned ? 'Scanned ✓' : 'Scan [S] · 2 fuel', enabled: !p.scanned && state.fuel >= FUEL.scan },
    { id: 'harvest', label: p.kind === 'gas' ? (p.harvested ? 'Harvested ✓' : 'Harvest [H] +35') : 'Harvest: gas only', enabled: p.kind === 'gas' && !p.harvested },
    { id: 'refuel', label: 'Map [M]', enabled: true },
  ];
  defs.forEach((def, i) => {
    buttons.push({ ...def, x: x0 + i * (bw + gap), y, w: bw, h: LAYOUT.btnH });
  });
  const sites = p.scanned ? p.sites.map((site, i) => ({
    index: i,
    x: LAYOUT.statsX,
    y: 300 + i * 62,
    w: LAYOUT.statsW,
    h: 52,
    surveyed: site.surveyed,
  })) : [];
  return { buttons, sites };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    const ox = (canvas.width - FIELD.width * scale) / 2;
    const oy = (canvas.height - FIELD.height * scale) / 2;
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function text(str, x, y, size, color, align = 'left', weight = '') {
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(str, x, y);
  }

  function drawStars(state, time) {
    for (const s of state.stars) {
      const a = 0.35 + 0.65 * Math.abs(Math.sin(time * s.tw + s.ph));
      ctx.globalAlpha = a;
      ctx.fillStyle = PALETTE.star;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Two soft nebulae give the sector its depth.
    const neb = (x, y, r, color) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(7,10,24,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };
    ctx.globalAlpha = 0.5;
    neb(1050, 130, 260, PALETTE.nebulaA);
    neb(180, 620, 220, PALETTE.nebulaB);
    ctx.globalAlpha = 1;
  }

  /** A planet's face: bands, craters and an optional ring, all procedural. */
  function drawPlanetBody(p, cx, cy, r, time) {
    const [base, light, dark, accent] = p.colors;
    const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
    g.addColorStop(0, light);
    g.addColorStop(0.55, base);
    g.addColorStop(1, dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    // Bands drift slowly with the planet's spin.
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = light;
    for (let i = 0; i < p.bands; i += 1) {
      const y = cy - r + ((i + 0.5) / p.bands) * r * 2 + Math.sin(time * p.spin + i * 2.1) * 3;
      ctx.fillRect(cx - r, y, r * 2, r * 0.16);
    }
    // Craters.
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = dark;
    for (let i = 0; i < p.craters; i += 1) {
      const a = (i / p.craters) * Math.PI * 2 + p.spin;
      const d = r * (0.25 + ((i * 37) % 60) / 100);
      const px = cx + Math.cos(a) * d;
      const py = cy + Math.sin(a) * d * 0.8;
      ctx.beginPath();
      ctx.arc(px, py, r * 0.07 + ((i * 13) % 5), 0, Math.PI * 2);
      ctx.fill();
    }
    // Night side.
    const shade = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    shade.addColorStop(0, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = shade;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.restore();
    if (p.ring) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(p.ringTilt);
      ctx.strokeStyle = accent;
      ctx.globalAlpha = 0.75;
      ctx.lineWidth = Math.max(2, r * 0.07);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.55, r * 0.32, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    // Atmosphere rim.
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function drawShip(x, y, angle, time) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    // Engine glow, flickering with time.
    const flick = 0.6 + 0.4 * Math.sin(time * 18);
    const glow = ctx.createRadialGradient(-14, 0, 0, -14, 0, 16 * flick);
    glow.addColorStop(0, 'rgba(255,180,80,0.9)');
    glow.addColorStop(1, 'rgba(255,180,80,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(-14, 0, 16 * flick, 0, Math.PI * 2);
    ctx.fill();
    // Hull: a small survey ship, nose first.
    ctx.fillStyle = PALETTE.ship;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-10, -8);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-10, 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.accent;
    ctx.beginPath();
    ctx.arc(2, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawStation(x, y, time) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(time * 0.5) * 0.15);
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(-13, -13, 26, 26);
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    text(STATION.name, x, y + 32, 12, PALETTE.muted, 'center');
  }

  function drawHud(state) {
    ctx.fillStyle = PALETTE.hud;
    ctx.fillRect(0, 0, FIELD.width, LAYOUT.hudH);
    ctx.fillStyle = PALETTE.hudEdge;
    ctx.fillRect(0, LAYOUT.hudH - 1, FIELD.width, 1);
    text('STARFALL SURVEY', 20, 35, 20, PALETTE.text, 'left', '700');
    // Fuel, the resource every decision spends.
    const fuelColor = state.fuel <= 20 ? PALETTE.fuelLow : PALETTE.fuel;
    text(`FUEL ${state.fuel}`, 250, 35, 18, fuelColor, 'left', '700');
    ctx.fillStyle = '#1a2140';
    ctx.fillRect(360, 22, 130, 12);
    ctx.fillStyle = fuelColor;
    ctx.fillRect(360, 22, 130 * Math.max(0, state.fuel) / 100, 12);
    text(`CREDITS ${state.credits} cr`, 520, 35, 18, PALETTE.credits, 'left', '700');
    text(`DISCOVERIES ${state.discoveries}/${QUOTA}`, 700, 35, 18, PALETTE.gold, 'left', '700');
    const cheapest = state.ship.flying ? '—' : (() => {
      let best = null;
      for (const p of state.planets) {
        const cost = jumpCost(Math.hypot(state.ship.x - p.x, state.ship.y - p.y));
        if (best === null || cost < best) best = cost;
      }
      return best;
    })();
    text(`cheapest jump ${cheapest} fuel`, 920, 35, 13, PALETTE.muted, 'left');
  }

  /** The Survey Log: every discovery, timestamped, newest at the bottom. */
  function drawLog(state) {
    const x = LAYOUT.logX;
    const w = LAYOUT.logW;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x, LAYOUT.hudH, w, FIELD.height - LAYOUT.hudH);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(x, LAYOUT.hudH, 1, FIELD.height - LAYOUT.hudH);
    text('SURVEY LOG', x + 16, LAYOUT.hudH + 28, 15, PALETTE.text, 'left', '700');
    text(`${state.discoveries} discoveries catalogued`, x + 16, LAYOUT.hudH + 48, 12, PALETTE.muted, 'left');
    let y = LAYOUT.hudH + 78;
    const entries = state.log.slice(-9);
    for (const entry of entries) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `11px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(entry.time, x + 16, y);
      y += 16;
      ctx.fillStyle = PALETTE.text;
      ctx.font = `12.5px ${FONT}`;
      const words = entry.text.split(' ');
      let line = '';
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > w - 32 && line) {
          ctx.fillText(line, x + 16, y);
          y += 16;
          line = word;
        } else line = test;
      }
      if (line) {
        ctx.fillText(line, x + 16, y);
        y += 16;
      }
      y += 8;
      if (y > FIELD.height - 30) break;
    }
    if (state.log.length === 0) text('No entries yet.', x + 16, y, 13, PALETTE.dim, 'left');
  }

  function drawMap(state, time) {
    drawStars(state, time);
    // Route line, dashed, from the ship toward its destination.
    if (state.ship.flying) {
      ctx.save();
      ctx.strokeStyle = PALETTE.route;
      ctx.globalAlpha = 0.8;
      ctx.setLineDash([8, 7]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(state.ship.fromX, state.ship.fromY);
      ctx.lineTo(state.ship.toX, state.ship.toY);
      ctx.stroke();
      ctx.restore();
    }
    drawStation(STATION.x, STATION.y, time);
    for (const p of state.planets) {
      const selected = state.selectedPlanet === p.index;
      const here = state.currentPlanet === p.index;
      if (selected) {
        ctx.strokeStyle = PALETTE.gold;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius + 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      drawPlanetBody(p, p.x, p.y, p.radius, time);
      text(p.name, p.x, p.y + p.radius + 18, 13, here ? PALETTE.gold : PALETTE.text, 'center', here ? '700' : '');
      const cost = jumpCost(Math.hypot(state.ship.x - p.x, state.ship.y - p.y));
      const done = p.sites.filter((s) => s.surveyed).length;
      text(`${p.kind} · ${done}/3 found · ${cost} fuel`, p.x, p.y + p.radius + 34, 11, PALETTE.muted, 'center');
      if (p.scanned && done < 3) {
        ctx.fillStyle = PALETTE.gold;
        ctx.beginPath();
        ctx.arc(p.x + p.radius * 0.7, p.y - p.radius * 0.7, 5, 0, Math.PI * 2);
        ctx.fill();
        text('!', p.x + p.radius * 0.7, p.y - p.radius * 0.7 + 4, 11, '#11141b', 'center', '700');
      }
    }
    // The ship, angled along its course.
    let angle = -Math.PI / 2;
    if (state.ship.flying) {
      angle = Math.atan2(state.ship.toY - state.ship.fromY, state.ship.toX - state.ship.fromX);
    }
    drawShip(state.ship.x, state.ship.y, angle, time);
    text('STARFALL', state.ship.x, state.ship.y - 22, 11, PALETTE.muted, 'center');
    // Controls hint along the bottom of the map.
    text('Click a world to plot a course  ·  Arrow keys select, Enter flies  ·  H harvests gas giants at orbit  ·  P pauses', 20, FIELD.height - 16, 13, PALETTE.muted, 'left');
    if (state.atStation && state.credits >= FUEL.refuelCost) {
      text(`Docked at Meridian — press R to refuel (+${FUEL.refuelAmount} fuel, -${FUEL.refuelCost} cr)`, 20, FIELD.height - 36, 13, PALETTE.credits, 'left', '700');
    }
  }

  function drawPlanet(state, time) {
    drawStars(state, time);
    const p = state.planets[state.currentPlanet];
    if (!p) return;
    drawPlanetBody(p, LAYOUT.planetCX, LAYOUT.planetCY, LAYOUT.planetR, time);
    text(p.name, LAYOUT.planetCX, LAYOUT.planetCY + LAYOUT.planetR + 34, 26, PALETTE.text, 'center', '700');
    text(`${p.kind} world`, LAYOUT.planetCX, LAYOUT.planetCY + LAYOUT.planetR + 58, 15, PALETTE.muted, 'center');
    drawShip(LAYOUT.planetCX - LAYOUT.planetR - 70, LAYOUT.planetCY - LAYOUT.planetR - 30, Math.PI / 4, time);
    // Stats panel.
    const sx = LAYOUT.statsX;
    const sw = LAYOUT.statsW;
    ctx.fillStyle = PALETTE.panel;
    roundRect(sx, 96, sw, 180, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    roundRect(sx, 96, sw, 180, 10);
    ctx.stroke();
    text('WORLD DATA', sx + 18, 126, 14, PALETTE.text, 'left', '700');
    text(`Class      ${p.kind}`, sx + 18, 156, 15, PALETTE.text, 'left');
    text(`Surface    ${p.temp}°C`, sx + 18, 182, 15, PALETTE.text, 'left');
    text(`Gravity    ${p.gravity} g`, sx + 18, 208, 15, PALETTE.text, 'left');
    text(`Sites      ${p.sites.filter((s) => s.surveyed).length}/3 surveyed`, sx + 18, 234, 15, PALETTE.text, 'left');
    text(p.scanned ? 'Scan complete — pick a site to survey.' : 'Unscanned. Run a scan to reveal its sites.', sx + 18, 262, 13, p.scanned ? PALETTE.ok : PALETTE.muted, 'left');
    // Site rows.
    if (p.scanned) {
      p.sites.forEach((site, i) => {
        const y = 300 + i * 62;
        const selected = state.selectedSite === i;
        ctx.fillStyle = selected ? '#1c2a5e' : PALETTE.panel;
        roundRect(sx, y, sw, 52, 8);
        ctx.fill();
        ctx.strokeStyle = selected ? PALETTE.gold : PALETTE.panelEdge;
        ctx.lineWidth = selected ? 2 : 1;
        roundRect(sx, y, sw, 52, 8);
        ctx.stroke();
        text(site.surveyed ? `✓ ${site.kind}` : `${i + 1} · ${site.kind}`, sx + 14, y + 22, 15, site.surveyed ? PALETTE.ok : PALETTE.text, 'left', site.surveyed ? '' : '700');
        text(site.surveyed ? 'catalogued' : `${site.blurb} — ${site.value} cr`, sx + 14, y + 42, 12, PALETTE.muted, 'left');
      });
    } else {
      text('???', sx + 18, 330, 20, PALETTE.dim, 'left');
      text('Three sites hide on this world.', sx + 18, 356, 13, PALETTE.muted, 'left');
    }
    // Action buttons.
    const { buttons } = planetButtons(state);
    for (const b of buttons) {
      ctx.fillStyle = b.enabled ? '#1c2a5e' : '#141a30';
      roundRect(b.x, b.y, b.w, b.h, 8);
      ctx.fill();
      ctx.strokeStyle = b.enabled ? PALETTE.accent : PALETTE.panelEdge;
      ctx.lineWidth = 1;
      roundRect(b.x, b.y, b.w, b.h, 8);
      ctx.stroke();
      text(b.label, b.x + b.w / 2, b.y + 25, 11.5, b.enabled ? PALETTE.text : PALETTE.dim, 'center', '700');
    }
    text('Keys: S scan · 1/2/3 survey a site · H harvest · M back to map', sx, 668, 13, PALETTE.muted, 'left');
  }

  function drawTitle(state, best) {
    drawStars(state, 1.2);
    // A hero planet and the ship, so the title already shows the game.
    const p = state.planets[2];
    if (p) drawPlanetBody(p, 1020, 560, 120, 1.2);
    drawShip(300, 500, -Math.PI / 6, 1.2);
    text('STARFALL', 90, 210, 76, PALETTE.text, 'left', '800');
    text('SURVEY', 90, 290, 76, PALETTE.accent, 'left', '800');
    text('Eight worlds. One small ship. Twelve discoveries to catalog', 92, 340, 20, PALETTE.text, 'left');
    text('before the fuel runs out.', 92, 368, 20, PALETTE.text, 'left');
    text('Fly between worlds, scan them, survey what you find.', 92, 420, 16, PALETTE.muted, 'left');
    text('Gas giants can be harvested for fuel; Meridian Station sells more.', 92, 446, 16, PALETTE.muted, 'left');
    text('Click a world to fly there, or use arrow keys + Enter.', 92, 472, 16, PALETTE.muted, 'left');
    text('Press SPACE or click to launch', 92, 540, 20, PALETTE.gold, 'left', '700');
    if (best > 0) text(`Best score: ${best}`, 92, 580, 15, PALETTE.muted, 'left');
    text('A hand-made game: no libraries, no network, all art procedural.', 92, 690, 12, PALETTE.dim, 'left');
  }

  function drawEnd(state, best) {
    drawStars(state, 2.4);
    const won = state.endReason === 'surveyed';
    text(won ? 'SECTOR SURVEYED' : 'ADRIFT', 640, 190, 56, won ? PALETTE.gold : PALETTE.danger, 'center', '800');
    text(state.endDetail, 640, 240, 19, PALETTE.text, 'center');
    ctx.fillStyle = PALETTE.panel;
    roundRect(390, 290, 500, 190, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    roundRect(390, 290, 500, 190, 12);
    ctx.stroke();
    text(`Discoveries   ${state.discoveries}/${QUOTA}`, 420, 340, 18, PALETTE.text, 'left');
    text(`Credits       ${state.credits} cr`, 420, 374, 18, PALETTE.text, 'left');
    text(`Fuel left     ${state.fuel}`, 420, 408, 18, PALETTE.text, 'left');
    text(`SCORE         ${state.score}`, 420, 452, 22, PALETTE.gold, 'left', '700');
    if (state.score > best) text('New best score!', 640, 510, 17, PALETTE.ok, 'center', '700');
    else text(`Best score: ${best}`, 640, 510, 15, PALETTE.muted, 'center');
    text('Press R or click to survey another sector', 640, 570, 16, PALETTE.text, 'center');
    const found = state.log.filter((e) => e.text.startsWith('Discovered')).length;
    text(`${found} discoveries are written in the Survey Log.`, 640, 600, 14, PALETTE.muted, 'center');
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(7,10,24,0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text('PAUSED', 640, 350, 44, PALETTE.text, 'center', '800');
    text('Press P or Space to keep flying', 640, 400, 17, PALETTE.muted, 'center');
  }

  function draw(state, screen, best, time) {
    fit();
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    if (screen === SCREEN.TITLE) {
      drawTitle(state, best);
      return;
    }
    if (screen === SCREEN.END) {
      drawEnd(state, best);
      drawLog(state);
      return;
    }
    drawHud(state);
    if (screen === SCREEN.MAP) drawMap(state, time);
    else if (screen === SCREEN.PLANET) drawPlanet(state, time);
    if (screen === SCREEN_PAUSED) {
      drawMap(state, time);
      drawPaused();
    }
    drawLog(state);
  }

  return { draw };
}
