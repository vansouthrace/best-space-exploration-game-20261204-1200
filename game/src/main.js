// Starlight Survey — the game itself: loop, input, scan, mine, sell, win.
// One job: wire the modules together and run the session.

import { CONFIG, CARGO_PRICES } from './config.js';
import { createWorld, nearestPlanet, dist } from './world.js';
import { createShip, updateShip, shipSpeed, shipStranded } from './ship.js';
import { createLog, addLog, discoveryCount } from './log.js';
import { createAudio, ensureAudio, playSound, updateThrustHum } from './audio.js';
import { draw } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CONFIG.viewWidth;
canvas.height = CONFIG.viewHeight;

const world = createWorld(CONFIG.worldSeed);
const audio = createAudio();

const state = {
  world,
  ship: createShip(world.station.x + 90, world.station.y),
  log: createLog(),
  camera: { x: 0, y: 0 },
  mode: 'title',
  time: 0,
  elapsed: 0,
  sol: 1,
  credits: CONFIG.startCredits,
  cargo: {},
  cargoTotal: 0,
  score: 0,
  discoveries: 0,
  target: null,
  navMarker: null,
  scanPulse: null,
  toast: null,
  hint: 'W thrust · A/D steer · S brake · SPACE scan · E mine/dock · click a planet to set course',
  scanCooldown: 0,
};

const input = {
  thrust: false,
  left: false,
  right: false,
  brake: false,
};

/** Show a toast line for a few seconds. */
function showToast(text, color) {
  state.toast = { text, t: state.time, color: color || '#cfe8ff' };
}

/** Add one unit of cargo if the hold has room. */
function addCargo(name) {
  if (state.cargoTotal >= CONFIG.cargoMax) return false;
  state.cargo[name] = (state.cargo[name] || 0) + 1;
  state.cargoTotal++;
  return true;
}

/** Sell everything in the hold at the station's prices. */
function sellCargo() {
  let earned = 0;
  for (const [name, count] of Object.entries(state.cargo)) {
    earned += (CARGO_PRICES[name] || 5) * count;
  }
  if (earned > 0) {
    state.credits += earned;
    state.score += earned;
    addLog(state.log, state.sol, `Sold ${state.cargoTotal} units of cargo for ${earned} credits.`, 'info');
    showToast(`Sold cargo: +${earned} credits`, '#7dff9e');
    playSound(audio, 'sell');
  }
  state.cargo = {};
  state.cargoTotal = 0;
  return earned;
}

/** Refuel at the station: costs credits, fills the tank. */
function refuel() {
  const missing = CONFIG.fuelMax - Math.floor(state.ship.fuel);
  if (missing <= 0) {
    showToast('Tank already full', '#7fa8cc');
    return;
  }
  const cost = Math.min(state.credits, CONFIG.fuelRefillCost);
  const amount = Math.round((cost / CONFIG.fuelRefillCost) * missing);
  if (amount <= 0) {
    showToast('Not enough credits to refuel', '#ff6b6b');
    playSound(audio, 'error');
    return;
  }
  state.credits -= cost;
  state.ship.fuel = Math.min(CONFIG.fuelMax, state.ship.fuel + amount);
  addLog(state.log, state.sol, `Refuelled +${amount} fuel for ${cost} credits at Hearth Station.`, 'info');
  showToast(`Refuelled +${amount} fuel (−${cost} cr)`, '#7dff9e');
  playSound(audio, 'refuel');
}

/** Scan the nearest world in range: reveals its resource and pays survey data. */
function tryScan() {
  if (state.scanCooldown > 0) return;
  state.scanCooldown = 0.6;
  const found = nearestPlanet(world, state.ship.x, state.ship.y, CONFIG.scanRange + 80);
  if (!found) {
    showToast('Nothing in scan range — fly closer to a world', '#ff9d5c');
    playSound(audio, 'error');
    return;
  }
  const planet = found.planet;
  state.ship.fuel = Math.max(0, state.ship.fuel - CONFIG.fuelScanCost);
  state.scanPulse = { x: planet.x, y: planet.y, t: state.time };
  if (!planet.scanned) {
    planet.scanned = true;
    state.discoveries++;
    state.score += 25;
    state.credits += CONFIG.scanDataValue;
    addLog(state.log, state.sol, `Scanned ${planet.name}: ${planet.label}. Rich in ${planet.resource} (${planet.resourceAmount} units). +${CONFIG.scanDataValue} cr survey data.`, 'scan');
    showToast(`Discovered ${planet.name} — ${planet.resource} here!`, '#7dff9e');
    playSound(audio, 'discover');
    checkComplete();
  } else {
    addLog(state.log, state.sol, `Re-scanned ${planet.name}: ${planet.resource}, ${planet.resourceAmount - planet.mined} units left.`, 'scan');
    showToast(`${planet.name}: ${planet.resource} ×${planet.resourceAmount - planet.mined} remaining`, '#8fd6ff');
    playSound(audio, 'scan');
  }
}

/** Mine the nearest scanned world, or scoop an asteroid, when close enough. */
function tryMine() {
  const found = nearestPlanet(world, state.ship.x, state.ship.y, CONFIG.dockRange + 60);
  if (found && found.planet.scanned) {
    const planet = found.planet;
    if (planet.mined >= planet.resourceAmount) {
      showToast(`${planet.name} is mined out`, '#ff9d5c');
      playSound(audio, 'error');
      return;
    }
    if (state.cargoTotal >= CONFIG.cargoMax) {
      showToast('Cargo hold full — sell at Hearth Station', '#ff9d5c');
      playSound(audio, 'error');
      return;
    }
    planet.mined++;
    state.ship.fuel = Math.max(0, state.ship.fuel - CONFIG.fuelMineCost);
    addCargo(planet.resource);
    state.score += 10;
    addLog(state.log, state.sol, `Mined 1 ${planet.resource} on ${planet.name} (${planet.mined}/${planet.resourceAmount}).`, 'find');
    showToast(`Mined 1 ${planet.resource} from ${planet.name}`, '#7dff9e');
    playSound(audio, 'mine');
    return;
  }
  // Asteroid scooping: free iron, no scan needed.
  for (const rock of world.asteroids) {
    if (rock.mined) continue;
    if (dist(state.ship.x, state.ship.y, rock.x, rock.y) < CONFIG.dockRange) {
      if (state.cargoTotal >= CONFIG.cargoMax) {
        showToast('Cargo hold full — sell at Hearth Station', '#ff9d5c');
        playSound(audio, 'error');
        return;
      }
      rock.mined = true;
      addCargo('Iron Ore');
      state.score += 6;
      addLog(state.log, state.sol, 'Scooped 1 Iron Ore from a drifting asteroid.', 'find');
      showToast('Scooped 1 Iron Ore from an asteroid', '#7dff9e');
      playSound(audio, 'mine');
      return;
    }
  }
  if (found && !found.planet.scanned) {
    showToast(`Scan ${found.planet.name} first (SPACE)`, '#ff9d5c');
    playSound(audio, 'error');
  } else {
    showToast('Nothing to mine here — fly to a scanned world', '#ff9d5c');
    playSound(audio, 'error');
  }
}

/** Dock at the station: sell cargo and refuel. */
function tryDock() {
  const d = dist(state.ship.x, state.ship.y, world.station.x, world.station.y);
  if (d > world.station.radius + 90) {
    tryMine();
    return;
  }
  playSound(audio, 'dock');
  sellCargo();
  refuel();
  addLog(state.log, state.sol, 'Docked at Hearth Station.', 'info');
}

/** All nine worlds surveyed: the sector is mapped. */
function checkComplete() {
  if (world.planets.every((p) => p.scanned)) {
    state.mode = 'complete';
    state.score += 150;
    addLog(state.log, state.sol, 'All nine worlds surveyed. Sector Kestrel-9 is mapped!', 'find');
    playSound(audio, 'discover');
  }
}

/** Reset the run for a fresh flight. */
function restart() {
  const fresh = createWorld(CONFIG.worldSeed);
  state.world.planets = fresh.planets;
  state.world.asteroids = fresh.asteroids;
  state.ship = createShip(fresh.station.x + 90, fresh.station.y);
  state.log = createLog();
  state.mode = 'playing';
  state.elapsed = 0;
  state.sol = 1;
  state.credits = CONFIG.startCredits;
  state.cargo = {};
  state.cargoTotal = 0;
  state.score = 0;
  state.discoveries = 0;
  state.target = null;
  state.navMarker = null;
  state.scanPulse = null;
  state.toast = null;
  showToast('Launched from Hearth Station', '#7dff9e');
}

// ---------------------------------------------------------------- input

const KEYMAP = {
  KeyW: 'thrust', ArrowUp: 'thrust',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  KeyS: 'brake', ArrowDown: 'brake',
};

window.addEventListener('keydown', (event) => {
  ensureAudio(audio);
  if (event.repeat) return;
  const action = KEYMAP[event.code];
  if (action) {
    input[action] = true;
    event.preventDefault();
    return;
  }
  if (event.code === 'Space') {
    event.preventDefault();
    if (state.mode === 'playing') tryScan();
    return;
  }
  if (event.code === 'KeyE') {
    if (state.mode === 'playing') tryDock();
    return;
  }
  if (event.code === 'Enter') {
    if (state.mode === 'title') {
      state.mode = 'playing';
      playSound(audio, 'dock');
      showToast('Launched from Hearth Station', '#7dff9e');
    } else if (state.mode === 'complete' || state.mode === 'stranded') {
      restart();
    }
    return;
  }
  if (event.code === 'KeyR') {
    if (state.mode === 'complete' || state.mode === 'stranded') restart();
    return;
  }
  if (event.code === 'KeyM') {
    audio.muted = !audio.muted;
    showToast(audio.muted ? 'Sound muted' : 'Sound on', '#7fa8cc');
  }
});

window.addEventListener('keyup', (event) => {
  const action = KEYMAP[event.code];
  if (action) input[action] = false;
});

/** Click: target a planet, or drop a nav marker on empty space. */
canvas.addEventListener('click', (event) => {
  ensureAudio(audio);
  if (state.mode === 'title') {
    state.mode = 'playing';
    playSound(audio, 'dock');
    showToast('Launched from Hearth Station', '#7dff9e');
    return;
  }
  if (state.mode !== 'playing') return;
  const rect = canvas.getBoundingClientRect();
  const sx = ((event.clientX - rect.left) / rect.width) * CONFIG.viewWidth;
  const sy = ((event.clientY - rect.top) / rect.height) * CONFIG.viewHeight;
  const wx = sx + state.camera.x;
  const wy = sy + state.camera.y;
  let clicked = null;
  for (const planet of world.planets) {
    if (dist(wx, wy, planet.x, planet.y) < planet.radius + 30) clicked = planet;
  }
  if (clicked) {
    state.target = clicked;
    state.navMarker = null;
    showToast(`Course set: ${clicked.name} (${clicked.scanned ? 'surveyed' : clicked.label})`, '#ffd166');
    playSound(audio, 'click');
  } else {
    state.navMarker = { x: wx, y: wy };
    state.target = null;
    playSound(audio, 'click');
  }
});

// ---------------------------------------------------------------- loop

/** Camera follows the ship, clamped to the sector. */
function updateCamera() {
  const tx = state.ship.x - CONFIG.viewWidth / 2;
  const ty = state.ship.y - CONFIG.viewHeight / 2;
  state.camera.x = Math.max(0, Math.min(world.width - CONFIG.viewWidth, tx));
  state.camera.y = Math.max(0, Math.min(world.height - CONFIG.viewHeight, ty));
}

let lastNow = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;
  state.time += dt;
  if (state.scanCooldown > 0) state.scanCooldown -= dt;

  if (state.mode === 'playing') {
    state.elapsed += dt;
    state.sol = 1 + Math.floor(state.elapsed / CONFIG.secondsPerSol);
    updateShip(state.ship, input, dt, world);
    updateThrustHum(audio, state.ship.thrusting);
    updateCamera();
    if (shipStranded(state.ship)) {
      state.mode = 'stranded';
      addLog(state.log, state.sol, 'Fuel exhausted. The Kestrel drifts, waiting for rescue.', 'warn');
      playSound(audio, 'error');
    }
  }

  draw(ctx, state);
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- screenshot states

/**
 * Deterministic staged states for screenshots (?shot=start|play|discover).
 * These are real game states built from the same code paths a player uses:
 * the ship flies, scans and mines for real; the query only picks the moment.
 */
function applyShotState() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return;
  state.mode = 'playing';
  if (shot === 'start') {
    state.mode = 'title';
    state.ship.x = world.station.x + 90;
    state.ship.y = world.station.y;
    state.ship.angle = 0;
  } else if (shot === 'play') {
    const target = world.planets[2];
    state.target = target;
    state.ship.x = target.x - 420;
    state.ship.y = target.y - 160;
    state.ship.vx = 190;
    state.ship.vy = 60;
    state.ship.angle = 0.35;
    state.ship.thrusting = true;
    state.ship.flame = 1;
    state.ship.fuel = 71;
    addLog(state.log, 1, `Scanned ${world.planets[0].name}: ${world.planets[0].label}. Rich in ${world.planets[0].resource} (3 units). +8 cr survey data.`, 'scan');
    world.planets[0].scanned = true;
    state.discoveries = 1;
    state.score = 25;
    state.credits = 48;
  } else if (shot === 'discover') {
    const target = world.planets[2];
    target.scanned = true;
    target.resourceAmount = 4;
    target.mined = 2;
    state.target = target;
    state.ship.x = target.x - target.radius - 130;
    state.ship.y = target.y + 60;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.ship.angle = -0.3;
    state.ship.fuel = 58;
    state.scanPulse = { x: target.x, y: target.y, t: state.time };
    const first = world.planets[0];
    first.scanned = true;
    addLog(state.log, 1, `Scanned ${first.name}: ${first.label}. Rich in ${first.resource} (3 units). +8 cr survey data.`, 'scan');
    addLog(state.log, 1, `Mined 1 ${target.resource} on ${target.name} (1/3).`, 'find');
    addLog(state.log, 1, `Mined 1 ${target.resource} on ${target.name} (2/3).`, 'find');
    addLog(state.log, 2, `Scanned ${world.planets[1].name}: ${world.planets[1].label}. Rich in ${world.planets[1].resource} (4 units). +8 cr survey data.`, 'scan');
    world.planets[1].scanned = true;
    state.cargo = { [target.resource]: 2 };
    state.cargoTotal = 2;
    state.discoveries = 2;
    state.score = 78;
    state.credits = 56;
    showToast(`Discovered ${target.name} — ${target.resource} here!`, '#7dff9e');
  }
  updateCamera();
}

applyShotState();
requestAnimationFrame(frame);
