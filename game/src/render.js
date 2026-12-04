// Starlight Survey — everything the pilot sees, drawn on one canvas.
// One job: paint the sector, the ship, and the HUD from the game state.

import { CONFIG, PALETTE } from './config.js';
import { dist } from './world.js';
import { shipSpeed } from './ship.js';
import { latestEntry } from './log.js';

const TAU = Math.PI * 2;

/** Draw the whole frame. `state` carries world, ship, log, HUD numbers and mode. */
export function draw(ctx, state) {
  const { viewWidth: W, viewHeight: H } = CONFIG;
  const cam = state.camera;
  const time = state.time;

  // Deep-space backdrop.
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, PALETTE.spaceTop);
  bg.addColorStop(1, PALETTE.spaceBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  drawStars(ctx, state.world, cam, time, W, H);
  drawNebula(ctx, cam, time, W, H);

  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  drawStation(ctx, state.world.station, time);
  drawAsteroids(ctx, state.world.asteroids, time);
  for (const planet of state.world.planets) drawPlanet(ctx, planet, time);
  drawRoute(ctx, state);
  drawShip(ctx, state.ship);
  drawScanPulse(ctx, state);
  ctx.restore();

  drawHud(ctx, state);
  drawLogPanel(ctx, state);
  drawMinimap(ctx, state);
  drawToast(ctx, state);
  drawControlsBar(ctx, state);
  if (state.mode === 'title') drawTitle(ctx, state);
  if (state.mode === 'complete') drawEndCard(ctx, state, 'SECTOR SURVEY COMPLETE', PALETTE.good);
  if (state.mode === 'stranded') drawEndCard(ctx, state, 'OUT OF FUEL — DRIFTING', PALETTE.bad);
}

/** Parallax starfield: three layers drift at different rates against the camera. */
function drawStars(ctx, world, cam, time, W, H) {
  for (const star of world.stars) {
    const depth = star.layer;
    const px = star.x / depth - cam.x * (1 - 1 / depth) * 0.4;
    const py = star.y / depth - cam.y * (1 - 1 / depth) * 0.4;
    const sx = ((px % (W + 40)) + W + 40) % (W + 40) - 20;
    const sy = ((py % (H + 40)) + H + 40) % (H + 40) - 20;
    const tw = 0.55 + 0.45 * Math.sin(time * 1.4 + star.twinkle);
    ctx.globalAlpha = tw * (0.5 + depth * 0.16);
    ctx.fillStyle = star.warm ? '#ffe6b8' : '#dfeaff';
    ctx.beginPath();
    ctx.arc(sx, sy, star.size, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Two slow, soft nebula glows fixed to the sector, for depth. */
function drawNebula(ctx, cam, time, W, H) {
  const blobs = [
    { wx: 900, wy: 700, r: 620, color: 'rgba(90, 60, 160, 0.10)' },
    { wx: 4200, wy: 2600, r: 700, color: 'rgba(30, 120, 140, 0.09)' },
    { wx: 2600, wy: 3200, r: 560, color: 'rgba(160, 60, 90, 0.07)' },
  ];
  for (const b of blobs) {
    const sx = b.wx - cam.x;
    const sy = b.wy - cam.y;
    if (sx < -b.r || sx > W + b.r || sy < -b.r || sy > H + b.r) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, b.r);
    g.addColorStop(0, b.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx - b.r, sy - b.r, b.r * 2, b.r * 2);
  }
}

/** A planet: shaded sphere, surface patches, optional ring and moons, name tag. */
function drawPlanet(ctx, planet, time) {
  const { x, y, radius: r } = planet;
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, planet.light);
  g.addColorStop(0.55, planet.color);
  g.addColorStop(1, planet.dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();

  // Surface patches: a few darker blotches, fixed per planet.
  ctx.fillStyle = planet.dark;
  ctx.globalAlpha = 0.35;
  const patches = 4;
  for (let i = 0; i < patches; i++) {
    const a = planet.spin + (i * TAU) / patches;
    const px = x + Math.cos(a) * r * 0.45;
    const py = y + Math.sin(a * 1.3) * r * 0.4;
    ctx.beginPath();
    ctx.arc(px, py, r * 0.22, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Thin atmosphere rim on scanned worlds.
  if (planet.scanned) {
    ctx.strokeStyle = 'rgba(125, 255, 158, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r + 4, 0, TAU);
    ctx.stroke();
  }

  if (planet.ring) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.4);
    ctx.strokeStyle = 'rgba(220, 220, 240, 0.45)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.7, r * 0.42, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  for (let m = 0; m < planet.moons; m++) {
    const a = time * 0.12 * (m + 1) + planet.spin + m * 2.1;
    const mx = x + Math.cos(a) * (r + 34 + m * 16);
    const my = y + Math.sin(a) * (r + 34 + m * 16) * 0.7;
    ctx.fillStyle = '#c9ced4';
    ctx.beginPath();
    ctx.arc(mx, my, 5, 0, TAU);
    ctx.fill();
  }

  // Name tag, always readable.
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = planet.scanned ? PALETTE.good : PALETTE.hudText;
  ctx.fillText(planet.name.toUpperCase(), x, y - r - 12);
  ctx.font = '11px monospace';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText(planet.scanned ? `${planet.label} — surveyed` : planet.label, x, y + r + 18);
}

/** Drifting grey rocks, some already mined out. */
function drawAsteroids(ctx, asteroids, time) {
  for (const rock of asteroids) {
    if (rock.mined) continue;
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.spin + time * 0.02);
    ctx.fillStyle = '#7d838c';
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = (i * TAU) / 7;
      const rr = rock.radius * (0.75 + ((i * 37) % 10) / 28);
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

/** The home station: a ring with docking arms and a beacon. */
function drawStation(ctx, station, time) {
  const { x, y, radius: r } = station;
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = '#1d2f4d';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.55, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.7)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + time * 0.1;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55);
    ctx.lineTo(x + Math.cos(a) * (r + 12), y + Math.sin(a) * (r + 12));
    ctx.stroke();
  }
  const blink = 0.5 + 0.5 * Math.sin(time * 3);
  ctx.fillStyle = `rgba(255, 209, 102, ${blink})`;
  ctx.beginPath();
  ctx.arc(x, y, 4, 0, TAU);
  ctx.fill();
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.accent;
  ctx.fillText('HEARTH STATION', x, y - r - 12);
}

/** The survey ship: a dart silhouette with a visible thrust flame and drift. */
function drawShip(ctx, ship) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting || ship.flame > 0.05) {
    const len = 16 + ship.flame * 22 + Math.random() * 6;
    const fg = ctx.createLinearGradient(-10, 0, -10 - len, 0);
    fg.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    fg.addColorStop(0.5, 'rgba(255, 140, 60, 0.8)');
    fg.addColorStop(1, 'rgba(255, 80, 40, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-10, -5);
    ctx.lineTo(-10 - len, 0);
    ctx.lineTo(-10, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#e8f2ff';
  ctx.strokeStyle = '#7fa8cc';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-12, -10);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#57c8ff';
  ctx.beginPath();
  ctx.arc(4, 0, 3.5, 0, TAU);
  ctx.fill();
  ctx.restore();

  // Velocity vector: a short drift line so motion reads at a glance.
  const speed = shipSpeed(ship);
  if (speed > 20) {
    ctx.strokeStyle = 'rgba(207, 232, 255, 0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(ship.x + (ship.vx / speed) * 34, ship.y + (ship.vy / speed) * 34);
    ctx.stroke();
  }
}

/** Dashed route line from the ship to its target planet or nav marker. */
function drawRoute(ctx, state) {
  const target = state.target;
  const ship = state.ship;
  let tx = null;
  let ty = null;
  if (target) {
    tx = target.x;
    ty = target.y;
  } else if (state.navMarker) {
    tx = state.navMarker.x;
    ty = state.navMarker.y;
  }
  if (tx === null) return;
  ctx.save();
  ctx.strokeStyle = PALETTE.routeLine;
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = PALETTE.accent;
  ctx.beginPath();
  ctx.arc(tx, ty, 6, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** The expanding scan ring that answers a scan. */
function drawScanPulse(ctx, state) {
  const pulse = state.scanPulse;
  if (!pulse) return;
  const age = state.time - pulse.t;
  if (age > 1.2) return;
  const r = 20 + age * 320;
  ctx.save();
  ctx.globalAlpha = Math.max(0, 0.7 - age * 0.55);
  ctx.strokeStyle = PALETTE.scanRing;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(pulse.x, pulse.y, r, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

/** Top-left HUD: fuel, credits, cargo, sol, score — the resource figure. */
function drawHud(ctx, state) {
  const { viewWidth: W } = CONFIG;
  ctx.save();
  panel(ctx, 12, 12, 300, 132);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 15px monospace';
  ctx.fillText('KESTREL SURVEY SHIP', 24, 34);
  ctx.font = '13px monospace';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText(`SOL ${state.sol}  ·  SCORE ${state.score}`, 24, 54);

  // Fuel bar.
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText('FUEL', 24, 78);
  const fuelW = 180;
  const fuelFrac = Math.max(0, state.ship.fuel / CONFIG.fuelMax);
  ctx.fillStyle = '#12233d';
  ctx.fillRect(70, 66, fuelW, 14);
  ctx.fillStyle = fuelFrac > 0.3 ? PALETTE.good : fuelFrac > 0.12 ? PALETTE.warn : PALETTE.bad;
  ctx.fillRect(70, 66, fuelW * fuelFrac, 14);
  ctx.fillStyle = PALETTE.hudText;
  ctx.fillText(`${Math.round(state.ship.fuel)}`, 258, 78);

  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 15px monospace';
  ctx.fillText(`CREDITS ${state.credits}`, 24, 106);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '13px monospace';
  const cargoText = cargoSummary(state);
  ctx.fillText(`CARGO ${state.cargoTotal}/${CONFIG.cargoMax}  ${cargoText}`, 24, 128);

  // Target readout, top centre.
  if (state.target) {
    const d = Math.round(dist(state.ship.x, state.ship.y, state.target.x, state.target.y));
    const label = `${state.target.name.toUpperCase()} — ${state.target.scanned ? 'SURVEYED' : state.target.label.toUpperCase()} · ${d} km`;
    ctx.font = 'bold 13px monospace';
    const tw = ctx.measureText(label).width;
    panel(ctx, (W - tw) / 2 - 14, 12, tw + 28, 30);
    ctx.fillStyle = state.target.scanned ? PALETTE.good : PALETTE.accent;
    ctx.textAlign = 'center';
    ctx.fillText(label, W / 2, 32);
  }
  ctx.restore();
}

/** One-line summary of the hold: "2 He-3 · 1 Ore" style. */
function cargoSummary(state) {
  const parts = [];
  for (const [name, count] of Object.entries(state.cargo)) {
    if (count > 0) parts.push(`${count} ${shortCargo(name)}`);
  }
  return parts.length > 0 ? parts.join(' · ') : 'empty';
}

function shortCargo(name) {
  return name.replace('Helium-3', 'He-3').replace('Rare Ore', 'Ore').replace('Magma Ore', 'Magma').replace('Water Ice', 'Ice').replace('Iron Ore', 'Iron').replace('Xenocrystal', 'Xeno').replace('Plankton Bloom', 'Bloom');
}

/** Right-side survey log: what the pilot found, newest at the bottom. */
function drawLogPanel(ctx, state) {
  const { viewWidth: W } = CONFIG;
  const x = W - 332;
  const y = 150;
  const w = 320;
  const h = 210;
  ctx.save();
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 13px monospace';
  ctx.fillText('SURVEY LOG', x + 12, y + 22);
  ctx.font = '12px monospace';
  const entries = state.log.entries;
  let lineY = y + 44;
  const lastLineY = y + h - 32;
  for (const entry of entries) {
    const color = entry.kind === 'find' ? PALETTE.good : entry.kind === 'scan' ? '#8fd6ff' : entry.kind === 'warn' ? PALETTE.warn : PALETTE.hudDim;
    ctx.fillStyle = color;
    const text = `S${entry.sol} ${entry.text}`;
    const wrapped = wrapText(ctx, text, w - 24);
    for (const line of wrapped) {
      if (lineY > lastLineY) break;
      ctx.fillText(line, x + 12, lineY);
      lineY += 15;
    }
    if (lineY > lastLineY) break;
  }
  // Latest discovery ticker, pinned to the panel's bottom edge, truncated.
  const latest = latestEntry(state.log);
  if (latest) {
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = 'italic 11px monospace';
    let ticker = `Latest: ${latest.text}`;
    while (ticker.length > 4 && ctx.measureText(ticker).width > w - 24) {
      ticker = `${ticker.slice(0, -4)}...`;
    }
    ctx.fillText(ticker, x + 12, y + h - 10);
  }
  ctx.restore();
}

/** Word-wrap a line to a pixel width. */
function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let current = '';
  for (const word of words) {
    const trial = current === '' ? word : `${current} ${word}`;
    if (ctx.measureText(trial).width > maxWidth && current !== '') {
      lines.push(current);
      current = word;
    } else {
      current = trial;
    }
  }
  if (current !== '') lines.push(current);
  return lines;
}

/** Corner minimap: the whole sector, planets, station and ship dot. */
function drawMinimap(ctx, state) {
  const { viewWidth: W, viewHeight: H } = CONFIG;
  const mw = 190;
  const mh = 132;
  const x = W - mw - 12;
  const y = H - mh - 12;
  ctx.save();
  panel(ctx, x, y, mw, mh);
  const sx = mw / state.world.width;
  const sy = mh / state.world.height;
  ctx.fillStyle = PALETTE.accent;
  ctx.beginPath();
  ctx.arc(x + state.world.station.x * sx, y + state.world.station.y * sy, 3, 0, TAU);
  ctx.fill();
  for (const planet of state.world.planets) {
    ctx.fillStyle = planet.scanned ? PALETTE.good : planet.color;
    ctx.beginPath();
    ctx.arc(x + planet.x * sx, y + planet.y * sy, planet.scanned ? 4 : 3, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + state.ship.x * sx, y + state.ship.y * sy, 3.5, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.strokeRect(x + state.camera.x * sx, y + state.camera.y * sy, 1280 * sx, 720 * sy);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '11px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('SECTOR MAP', x + 6, y + 14);
  ctx.restore();
}

/** A fading toast line above the bottom bar. */
function drawToast(ctx, state) {
  if (!state.toast) return;
  const age = state.time - state.toast.t;
  if (age > 3.2) return;
  const { viewWidth: W, viewHeight: H } = CONFIG;
  ctx.save();
  ctx.globalAlpha = Math.max(0, 1 - Math.max(0, age - 2.2));
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'center';
  const tw = ctx.measureText(state.toast.text).width;
  panel(ctx, (W - tw) / 2 - 14, H - 78, tw + 28, 30);
  ctx.fillStyle = state.toast.color || PALETTE.hudText;
  ctx.fillText(state.toast.text, W / 2, H - 58);
  ctx.restore();
}

/** Bottom control bar, always visible while flying. */
function drawControlsBar(ctx, state) {
  const { viewWidth: W, viewHeight: H } = CONFIG;
  ctx.save();
  ctx.font = '12px monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText(state.hint, W / 2, H - 16);
  ctx.restore();
}

/** Title screen over the sector: name, premise, controls. */
function drawTitle(ctx, state) {
  const { viewWidth: W, viewHeight: H } = CONFIG;
  ctx.save();
  ctx.fillStyle = 'rgba(3, 6, 16, 0.62)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 54px monospace';
  ctx.fillText('STARLIGHT SURVEY', W / 2, H / 2 - 110);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '18px monospace';
  ctx.fillText('Pilot the survey ship Kestrel across sector Kestrel-9.', W / 2, H / 2 - 66);
  ctx.fillText('Scan nine worlds, mine what they hide, and bring it home.', W / 2, H / 2 - 38);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '14px monospace';
  ctx.fillText('W / ↑ thrust    A D / ← → steer    S brake    SPACE scan    E mine / dock', W / 2, H / 2 + 8);
  ctx.fillText('Click a planet to set a course · Click empty space for a nav marker · M mute', W / 2, H / 2 + 32);
  ctx.fillStyle = PALETTE.good;
  ctx.font = 'bold 16px monospace';
  const blink = 0.6 + 0.4 * Math.sin(state.time * 3);
  ctx.globalAlpha = blink;
  ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', W / 2, H / 2 + 84);
  ctx.restore();
}

/** End card for a finished or stranded run. */
function drawEndCard(ctx, state, title, color) {
  const { viewWidth: W, viewHeight: H } = CONFIG;
  ctx.save();
  ctx.fillStyle = 'rgba(3, 6, 16, 0.68)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.font = 'bold 40px monospace';
  ctx.fillText(title, W / 2, H / 2 - 70);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '18px monospace';
  const surveyed = state.world.planets.filter((p) => p.scanned).length;
  ctx.fillText(`Worlds surveyed: ${surveyed} / 9   ·   Discoveries: ${state.discoveries}`, W / 2, H / 2 - 26);
  ctx.fillText(`Credits: ${state.credits}   ·   Sol ${state.sol}   ·   Score ${state.score}`, W / 2, H / 2 + 4);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '14px monospace';
  ctx.fillText('Press R to fly again', W / 2, H / 2 + 48);
  ctx.restore();
}

/** A rounded translucent panel. */
function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}
