// ROAST OR RUN — boot and the one loop. Input is read every frame, the world
// advances in fixed 1/60 s steps, the renderer paints what is there. Screens:
// title, playing, paused, relic (choice), caught, escaped.
// ?seed=N fixes the run. ?selftest=1 runs the autopilot to ESCAPED.
// ?shot=title|chase|stealth|escaped stages that scene for a screenshot.

import { BEST_KEY, BOSS_DEFS, LANES, LEGS, LEG_LENGTH, MODES, PLAYER, SCORING, STEP, TOTAL_DISTANCE } from './config.js';
import { mulberry32, clamp, fmt } from './random.js';
import { createAudio } from './audio.js';
import { createInput, ACT } from './input.js';
import { createTurkey } from './turkey.js';
import { createWorld } from './world.js';
import { createFarmer } from './farmer.js';
import { createBosses } from './bosses.js';
import { createRelics } from './relics.js';
import { createParticles } from './particles.js';
import { createRenderer3D } from './render3d.js';
import { createOverlay } from './overlay.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const selftest = params.get('selftest') === '1';
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : (selftest ? 42 : Math.floor(Math.random() * 4294967296));

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const renderer = createRenderer3D(canvas);
const audio = createAudio();
const input = createInput();
const turkey = createTurkey();
const farmer = createFarmer();
const particles = createParticles(renderer.scene);
const world = createWorld(mulberry32(seed ^ 0x9e3779b9));
const bossRng = mulberry32(seed ^ 0x51ed);
const relics = createRelics(mulberry32(seed ^ 0xbe11c));

renderer.scene.add(world.group);
renderer.scene.add(turkey.group);
renderer.scene.add(farmer.group);

let best = 0;
try { best = Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; } catch { best = 0; }
function saveBest(v) {
  try { window.localStorage.setItem(BEST_KEY, String(v)); } catch { /* storage off */ }
}

// ---------------------------------------------------------------- state
const G = {
  screen: 'title',
  modeKey: 'classic',
  distance: 0, score: 0, combo: 1,
  lives: 3, maxLives: 3, stamina: 100,
  lane: 1, x: 0, y: 0, vy: 0, flaps: 0,
  ducking: false, duckTimer: 0, invuln: 0,
  legIndex: 0, legHits: 0, legCornTotal: 0, legCornGot: 0,
  stars: [0, 0, 0, 0, 0, 0], totalStars: 0,
  gap: 14, farmerState: 'patrol',
  hidden: false, hideTimer: 0,
  shield: 0, windUsed: false,
  bossActive: null, bossDef: null, bossZone: false, bossDone: false,
  sprinting: false, timeMs: 0, hits: 0, steps: 0, hitLog: [],
  status: 'title', relicsOwned: [],
  attractDist: 0, orbit: 0,
};

const bosses = createBosses(renderer.scene, bossRng, {
  onWarn(def) {
    overlay.banner(def.warn, def.sub, 2100);
    audio.sfx.alarm();
  },
  onWarnWave(def, wave) {
    overlay.banner(def.warn, `Gelombang ${wave + 1}`, 1400);
    audio.sfx.alarm();
  },
  onHit(source) { handleHit(source); },
  onDone(def) {
    overlay.banner('BOSS DILEWATI!', def.name, 1700);
    audio.sfx.leg();
    G.bossActive = null;
    G.bossDef = null;
    G.bossDone = true;
  },
});

const overlay = createOverlay({
  onStart() { startRun(); },
  onResume() { setScreen('playing'); },
  onRestart() { startRun(); },
  onRelic(i) { chooseRelic(i); },
  onMode(key) { G.modeKey = key; overlay.setModePill(key); audio.sfx.click(); },
  onMute() { audio.setMuted(!audio.isMuted()); },
});

function announce(msg) { statusEl.textContent = msg; }
function modeDef() { return MODES[G.modeKey]; }
function legEnd(idx) { return (idx + 1) * LEG_LENGTH; }
function bossDefForLeg(idx) { return BOSS_DEFS.find((d) => d.leg === idx) || null; }
function speedNow() {
  let s = G.sprinting ? modeDef().sprint : modeDef().speed;
  if (relics.has('boots')) s *= 1.08;
  if (G.bossActive) s *= 0.45;
  if (G.hidden) s = 0;
  return s;
}

function setScreen(name) {
  G.screen = name;
  overlay.showScreen(name === 'playing' ? null : name);
}

function loadLeg(idx) {
  const bossLeg = !!bossDefForLeg(idx);
  world.loadLeg(idx, bossLeg);
  renderer.applyLeg(idx);
  const leg = LEGS[idx];
  audio.startAmbience(!!leg.night, !!leg.indoor);
  G.legHits = 0;
  G.legCornGot = 0;
  G.legCornTotal = world.entities.filter((e) => e.type === 'pickup' && e.kind !== 'shield').length;
  G.bossZone = false;
  G.bossDone = false;
}

function startRun() {
  audio.unlock();
  relics.reset();
  bosses.reset();
  turkey.reset();
  farmer.reset();
  G.distance = 0; G.score = 0; G.combo = 1;
  G.lives = modeDef().lives; G.maxLives = G.lives;
  G.stamina = 100;
  G.lane = 1; G.x = 0; G.y = 0; G.vy = 0; G.flaps = 0;
  G.ducking = false; G.duckTimer = 0; G.invuln = 0;
  G.legIndex = 0;
  G.stars = [0, 0, 0, 0, 0, 0]; G.totalStars = 0;
  G.gap = modeDef().gapStart;
  G.farmerState = 'patrol';
  G.hidden = false; G.hideTimer = 0;
  G.shield = 0; G.windUsed = false;
  G.bossActive = null; G.bossDef = null; G.bossDone = false;
  G.timeMs = 0; G.hits = 0; G.steps = 0; G.hitLog = [];
  G.status = 'playing';
  G.relicsOwned = [];
  loadLeg(0);
  setScreen('playing');
  overlay.legCard(0);
  announce(`Bermain. ${G.lives} nyawa. Mode ${modeDef().name}.`);
}

function chooseRelic(i) {
  const r = relics.choose(i);
  if (!r) return;
  G.relicsOwned = relics.owned;
  audio.sfx.relic();
  if (r.id === 'feather') { G.maxLives += 1; G.lives = Math.min(G.maxLives, G.lives + 1); }
  overlay.banner(`${r.name.toUpperCase()}!`, r.desc, 1600);
  G.legIndex += 1;
  loadLeg(G.legIndex);
  setScreen('playing');
  overlay.legCard(G.legIndex);
}

function completeLeg() {
  const stars = 1 + (G.legHits === 0 ? 1 : 0) + (G.legCornTotal > 0 && G.legCornGot >= 0.8 * G.legCornTotal ? 1 : 0);
  G.stars[G.legIndex] = stars;
  G.totalStars += stars;
  G.score += SCORING.legBonus + SCORING.starBonus * stars;
  G.gap = Math.min(modeDef().gapStart, G.gap + 2 + (relics.has('artist') ? 3 : 0));
  audio.sfx.leg();
  if (G.legIndex >= 5) {
    escaped();
    return;
  }
  const offered = relics.offer();
  overlay.showRelicChoice(offered);
  setScreen('relic');
  announce('Pilih satu relik untuk leg berikutnya.');
}

function escaped() {
  G.status = 'escaped';
  const t = Math.floor(G.timeMs / 1000);
  const timeText = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  if (G.score > best) { best = Math.floor(G.score); saveBest(best); }
  audio.sfx.win();
  audio.stopAmbience();
  overlay.showEscaped({
    score: Math.floor(G.score), stars: G.totalStars, lives: G.lives,
    relics: relics.owned, timeText, best,
  });
  setScreen('escaped');
  announce(`ESCAPED! Skor ${fmt(G.score)}. Bintang ${G.totalStars}/18.`);
}

function caught(reason) {
  if (G.status === 'caught' || G.status === 'escaped') return;
  G.status = 'caught';
  audio.sfx.lose();
  audio.stopAmbience();
  overlay.showCaught({
    score: Math.floor(G.score), distance: G.distance, legIndex: G.legIndex,
  });
  setScreen('caught');
  announce(`Tertangkap (${reason}). Skor ${fmt(G.score)}.`);
}

function handleHit(source) {
  if (G.invuln > 0 || G.screen !== 'playing' || G.status !== 'playing') return;
  G.hitLog.push({ d: Math.floor(G.distance), leg: G.legIndex, src: source });
  if (G.shield > 0) {
    G.shield -= 1;
    G.invuln = 1.2;
    particles.burst(G.x, 1.2, 0);
    audio.sfx.shield();
    overlay.banner('PERISAI!', 'Bulu pelindung menyerap pukulan', 1100);
    return;
  }
  if (relics.has('wind') && !G.windUsed && G.lives <= 1) {
    G.windUsed = true;
    G.lives = 1;
    G.invuln = 2;
    particles.burst(G.x, 1.2, 0);
    overlay.banner('SECOND WIND!', 'Sekali selamat dari fatal', 1600);
    audio.sfx.relic();
    return;
  }
  G.lives -= 1;
  G.hits += 1;
  G.legHits += 1;
  G.combo = 1;
  G.gap = Math.max(0, G.gap - 3.5);
  G.invuln = PLAYER.invulnerable;
  particles.burst(G.x, 1.2, 0);
  audio.sfx.hit();
  if (G.lives <= 0) caught(source);
}

function collect(e) {
  e.taken = true;
  e.mesh.visible = false;
  if (e.kind === 'corn' || e.kind === 'gold') {
    const base = e.kind === 'gold' ? SCORING.goldenCorn : SCORING.corn;
    const val = Math.round(base * (relics.has('beak') ? 1.5 : 1) * G.combo);
    G.score += val;
    G.combo = Math.min(SCORING.comboMax, G.combo + (e.kind === 'gold' ? SCORING.comboStep * 2 : SCORING.comboStep));
    G.gap = Math.min(18, G.gap + (e.kind === 'gold' ? 0.25 : 0.12));
    G.legCornGot += 1;
    if (e.kind === 'gold') audio.sfx.golden(); else audio.sfx.pickup();
  } else if (e.kind === 'shield') {
    G.shield = relics.has('plume') ? 2 : 1;
    audio.sfx.shield();
    overlay.banner('PERISAI DIDAPAT!', 'Bulu putih melindungimu', 1300);
  }
}

function nearestHaystack() {
  let bestE = null;
  let bestD = 9;
  for (const e of world.entities) {
    if (e.type !== 'haystack') continue;
    const d = Math.abs(e.at - G.distance);
    if (d < bestD && Math.abs(e.lane - G.lane) <= 1) { bestD = d; bestE = e; }
  }
  return bestE;
}

// ---------------------------------------------------------------- autopilot
function autopilot() {
  const auto = { lane: G.lane, jump: false, duck: false, sprint: false, hide: false };
  const boss = bosses.active;
  if (boss) {
    const danger = boss.lanes || [];
    if (danger.includes(G.lane)) {
      const safe = [0, 1, 2].find((l) => !danger.includes(l));
      if (safe !== undefined) auto.lane = safe;
      else if (boss.def.id === 'knives') auto.jump = true;
    }
    if (boss.def.id === 'knives') {
      for (const k of boss.knives || []) {
        if (k.userData.lane === G.lane && k.position.z > -8 && k.position.z < 0) auto.jump = true;
      }
    }
    return auto;
  }
  // Nearest obstacle per lane + first 'tall' per lane, within 45 m.
  const near = [null, null, null];
  const firstTall = [Infinity, Infinity, Infinity];
  for (const e of world.entities) {
    if (e.type !== 'obstacle' || e.passed) continue;
    const d = e.at - G.distance;
    if (d < -1 || d > 45) continue;
    if (!near[e.lane] || d < near[e.lane].at - G.distance) near[e.lane] = e;
    if (e.size === 'tall' && d < firstTall[e.lane]) firstTall[e.lane] = d;
  }
  const airborne = G.y > 0.05;
  const canJumpSoon = !airborne || G.flaps > 0;
  let bestLane = G.lane;
  let bestScore = -Infinity;
  for (let l = 0; l < 3; l++) {
    let score = Math.min(firstTall[l], 45);
    const o = near[l];
    if (o) {
      const d = o.at - G.distance;
      if (o.size === 'low' && !canJumpSoon && d < 12) score -= 30;
      if (o.size === 'low' && d < 1.5) score -= 15;
    }
    if (l === G.lane) score += 0.5; // prefer staying put on ties
    if (score > bestScore) { bestScore = score; bestLane = l; }
  }
  if (bestLane !== G.lane) auto.lane = bestLane;
  const cur = near[auto.lane];
  if (cur) {
    const d = cur.at - G.distance;
    if (cur.size === 'low' && d < 7.5 && d > 0.5) auto.jump = true;
    else if (cur.size === 'over' && d < 7.5) auto.duck = true;
  }
  if (G.gap < 11 && G.stamina > 55) auto.sprint = true;
  if (G.gap < 9 && !G.hidden) {
    const hay = nearestHaystack();
    if (hay && Math.abs(hay.at - G.distance) < 7) auto.hide = true;
  }
  return auto;
}

// ---------------------------------------------------------------- one step
let lastSwitch = 0;
function stepGame(dt) {
  G.steps += 1;
  G.timeMs += dt * 1000;
  const actions = selftest ? 0 : input.takeActions();
  let auto = null;
  if (selftest) auto = autopilot();

  // Lane switching.
  const now = G.timeMs;
  let dir = 0;
  if (selftest && auto) {
    if (auto.lane !== G.lane && now - lastSwitch > 120) {
      G.lane = auto.lane;
      lastSwitch = now;
    }
  } else {
    dir = input.direction();
    if (dir !== 0 && now - lastSwitch > 200) {
      const next = clamp(G.lane + dir, 0, 2);
      if (next !== G.lane) { G.lane = next; lastSwitch = now; }
    }
  }

  // Jump / flap.
  const jumpPressed = selftest ? auto.jump : !!(actions & ACT.JUMP);
  if (jumpPressed && G.y <= 0.01 && !G.hidden) {
    G.vy = PLAYER.jumpVelocity + (relics.has('wax') ? 1.2 : 0);
    G.flaps = 1;
    audio.sfx.jump();
  } else if (jumpPressed && G.flaps > 0 && G.y > 0.3 && !G.hidden) {
    G.vy = Math.max(G.vy, PLAYER.flapVelocity + (relics.has('wax') ? 1.5 : 0));
    G.flaps = 0;
    audio.sfx.flap();
  }
  G.vy -= PLAYER.gravity * dt;
  G.y += G.vy * dt;
  if (G.y <= 0) { G.y = 0; G.vy = 0; }

  // Duck.
  const duckHeld = selftest ? auto.duck : input.duckHeld();
  if (duckHeld) G.duckTimer = PLAYER.duckTime;
  G.duckTimer = Math.max(0, G.duckTimer - dt);
  G.ducking = G.duckTimer > 0;

  // Hide in a haystack.
  const hidePressed = selftest ? auto.hide : !!(actions & ACT.HIDE);
  if (hidePressed && !G.hidden && G.hideTimer <= 0) {
    const hay = nearestHaystack();
    if (hay) {
      G.hidden = true;
      G.hideTimer = 2.5 + (relics.has('cloak') ? 2 : 0);
      turkey.group.visible = false;
      audio.sfx.hide();
    }
  }
  if (G.hidden) {
    G.hideTimer -= dt;
    G.gap = Math.min(18, G.gap + 1.6 * dt);
    if (G.hideTimer <= 0) {
      G.hidden = false;
      turkey.group.visible = true;
    }
  }

  // Sprint + stamina.
  const wantSprint = selftest ? auto.sprint : input.sprintHeld();
  G.sprinting = wantSprint && G.stamina > PLAYER.sprintMin && !G.hidden;
  if (G.sprinting) {
    G.stamina -= PLAYER.staminaDrain * (relics.has('spurs') ? 0.7 : 1) * dt;
  } else {
    G.stamina += PLAYER.staminaRegen * dt;
  }
  G.stamina = clamp(G.stamina, 0, PLAYER.staminaMax);

  // Boss trigger at the last 60 m of a boss leg. bossDone stops the trigger
  // from re-firing on the very next step after the boss is beaten: the
  // distance is still past the trigger line while it coasts to the leg end,
  // and without this guard the boss restarts forever and the leg never ends.
  const def = bossDefForLeg(G.legIndex);
  if (def && !G.bossActive && !G.bossDone && G.distance >= legEnd(G.legIndex) - 60) {
    G.bossActive = def;
    G.bossDef = def;
    bosses.start(def, relics.has('eyes') ? 0.4 : 0);
  }

  // Advance.
  let speed = speedNow();
  if (G.bossActive && G.distance >= legEnd(G.legIndex) - 0.5) speed = 0; // wait for the boss
  G.distance += speed * dt;
  G.score += SCORING.perMetre * speed * dt;

  // Farmer pressure.
  if (!G.bossActive && !G.hidden) {
    if (G.sprinting) G.gap += 1.5 * dt;
    else G.gap -= modeDef().gapDecay * dt;
  }
  G.gap = clamp(G.gap, 0, 18);
  const prevFarmer = G.farmerState;
  G.farmerState = G.hidden ? 'hidden' : G.gap > 12 ? 'patrol' : G.gap > 7 ? 'watching' : 'chasing';
  if (G.farmerState === 'chasing' && prevFarmer !== 'chasing') {
    overlay.banner('SPOTTED!', 'Farmer melihatmu — LARI!', 1500);
    audio.sfx.spotted();
  }
  if (G.gap <= 0) { caught('farmer'); return; }

  // Boss step.
  if (G.bossActive) bosses.step(dt, { lane: G.lane, y: G.y });

  // Entities: collisions + pickups.
  const ents = world.update(G.distance);
  for (const e of ents) {
    if (e.taken || e.passed) continue;
    const dz = e.at - G.distance;
    if (dz < -1.2) { e.passed = true; continue; }
    if (dz > 1.2) continue;
    if (e.type === 'obstacle') {
      if (e.lane !== G.lane) continue;
      let hit = false;
      if (e.size === 'low') hit = G.y < 0.85;
      else if (e.size === 'tall') hit = true;
      else if (e.size === 'over') hit = !G.ducking;
      if (hit) {
        e.passed = true;
        handleHit(e.kind);
        if (G.status !== 'playing') return;
      }
    } else if (e.type === 'pickup') {
      const laneDist = Math.abs(e.lane - G.lane);
      const magnet = relics.has('magnet') && laneDist === 1;
      if (laneDist === 0 || magnet) collect(e);
    }
  }

  // Leg completion.
  if (!G.bossActive && G.distance >= legEnd(G.legIndex) - 0.01) {
    completeLeg();
    return;
  }

  G.invuln = Math.max(0, G.invuln - dt);

  // Pause / mute keys.
  if (actions & ACT.PAUSE) setScreen('paused');
  if (actions & ACT.MUTE) audio.setMuted(!audio.isMuted());
}

function hudState() {
  return {
    score: Math.floor(G.score), combo: G.combo,
    legIndex: G.legIndex, distance: G.distance,
    lives: G.lives, maxLives: G.maxLives,
    relics: relics.owned, stamina: G.stamina,
    hint: G.hidden ? 'TERSEMBUNYI — farmer tidak melihatmu' :
      G.farmerState === 'chasing' ? 'SPOTTED! Lari secepatnya — SHIFT untuk sprint' :
      G.farmerState === 'watching' ? 'Farmer mengawasimu — jaga jarak!' :
      '← → pindah lajur · SPACE lompat · ↓ duck · SHIFT sprint · H sembunyi',
    modeName: modeDef().name, muted: audio.isMuted(),
    hidden: G.hidden,
  };
}

// ---------------------------------------------------------------- loop
function renderFrame(dt, t) {
  // Turkey position + animation.
  const targetX = LANES[G.lane];
  G.x += (targetX - G.x) * Math.min(1, dt * 10);
  turkey.group.position.x = G.x;
  turkey.group.position.y = G.y;
  const speed01 = G.screen === 'playing' ? clamp(speedNow() / 20, 0.2, 1) : 0.25;
  turkey.animate(dt, speed01, G.y > 0.05, G.ducking, t);
  // Farmer placement: side of the track, closer as the gap shrinks.
  const ft = clamp(1 - G.gap / 14, 0, 1);
  const fx = -6.5 + ft * 3.5;
  const fz = -8 + ft * 9.2;
  farmer.animate(dt, G.farmerState, fx, fz, t);
  // Particles.
  particles.ambient(dt, !!LEGS[G.legIndex].night, G.legIndex === 5, G.x, 0);
  if (G.screen === 'playing' && G.steps % 12 === 0) particles.puff(G.x, 0.1, 0.5);
  if (G.bossDef && G.bossDef.id === 'oven' && G.bossActive) {
    particles.ember((Math.random() - 0.5) * 4, 1, -6);
  }
  particles.update(dt);
  renderer.updateCamera(dt, G.x, G.y, G.sprinting, G.screen === 'title' ? 'title' : 'playing', t, G.orbit);
  renderer.render();
}

let last = performance.now();
let accumulator = 0;
let frameCount = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dtMs = Math.min(now - last, 250);
  last = now;
  const t = now / 1000;
  accumulator += dtMs / 1000;

  if (!shotName) {
    // Actions on non-playing screens. During play, stepGame consumes them.
    if (G.screen !== 'playing') {
      const actions = input.takeActions();
      if (G.screen === 'title' && (actions & ACT.CONFIRM)) startRun();
      else if (G.screen === 'caught' && (actions & ACT.CONFIRM)) startRun();
      else if (G.screen === 'escaped' && (actions & ACT.CONFIRM)) startRun();
      else if (G.screen === 'paused' && (actions & (ACT.PAUSE | ACT.CONFIRM))) setScreen('playing');
      else if (G.screen === 'relic') {
        if (actions & ACT.RELIC1) chooseRelic(0);
        else if (actions & ACT.RELIC2) chooseRelic(1);
        else if (actions & ACT.RELIC3) chooseRelic(2);
      }
      if (actions & ACT.MUTE) audio.setMuted(!audio.isMuted());
    }

    if (G.screen === 'title') {
      G.orbit += dtMs / 1000 * 0.25;
      G.attractDist += dtMs / 1000 * 2;
      world.update(G.attractDist % 240);
    } else if (G.screen === 'playing' && !selftest) {
      // Normal play: fixed steps from the wall-clock accumulator.
      const maxSteps = 5;
      let n = 0;
      while (accumulator >= STEP && n < maxSteps) {
        stepGame(STEP);
        accumulator -= STEP;
        n++;
        if (G.screen !== 'playing') break;
      }
      if (n === maxSteps) accumulator = 0;
    } else if (G.screen !== 'playing') {
      accumulator = 0;
    }

    frameCount += 1;
    // In selftest the pump drives the simulation and renders once at the end;
    // rAF rendering here would only slow SwiftShader down.
    if (!selftest) {
      renderFrame(Math.min(dtMs / 1000, 0.05), t);
      if (G.screen !== 'title') overlay.updateHUD(hudState());
    }
  }
}

// Selftest driver: runs the simulation on a timer, not on rAF, so the run
// finishes in seconds even when SwiftShader renders slowly. Steps run in
// chunks of 600 (10 s of game time); relic choices are picked immediately.
function pumpSelftest() {
  if (G.status === 'escaped' || G.status === 'caught') {
    const result = {
      result: G.status === 'escaped' ? 'ESCAPED' : 'CAUGHT',
      score: Math.floor(G.score), distance: Math.floor(G.distance),
      lives: G.lives, hits: G.hits, steps: G.steps,
      timeMs: Math.floor(G.timeMs), leg: G.legIndex, hitLog: G.hitLog,
    };
    window.__selftest = result;
    document.title = `SELFTEST ${result.result} ${result.score}`;
    announce(`Selftest ${result.result}: skor ${result.score}, ${result.distance}m, ${result.hits} hit.`);
    overlay.updateHUD(hudState());
    renderFrame(0.016, performance.now() / 1000);
    return;
  }
  if (G.screen === 'relic') chooseRelic(0);
  if (G.screen === 'playing') {
    for (let n = 0; n < 600 && G.screen === 'playing'; n++) stepGame(STEP);
    if (G.steps % 1200 < 600) {
      announce(`Selftest: ${Math.floor(G.distance)}m leg ${G.legIndex + 1} nyawa ${G.lives} gap ${G.gap.toFixed(1)}`);
    }
  }
  setTimeout(pumpSelftest, 0);
}

// ---------------------------------------------------------------- boot
function loadLegFor(ctxIdx) { loadLeg(ctxIdx); }

const ctx = {
  G, world, turkey, farmer, bosses, renderer, overlay, particles, relics, audio,
  scene: renderer.scene,
  best,
  loadLeg: loadLegFor,
  setScreen,
  updateHUD() { overlay.updateHUD(hudState()); },
};

if (shotName) {
  // Staged screenshot: build the scene, paint twice, signal ready.
  loadLeg(0);
  stageShot(shotName, ctx);
  let painted = 0;
  (function paint() {
    renderer.render();
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  })();
} else {
  loadLeg(0);
  overlay.setModePill('classic');
  overlay.setBest(best);
  setScreen('title');
  announce('ROAST OR RUN. Tekan Enter atau klik MULAI.');
  if (selftest) {
    // Autopilot starts the run by itself; the pump drives the simulation.
    setTimeout(() => { if (G.screen === 'title') startRun(); pumpSelftest(); }, 300);
  }
  requestAnimationFrame(frame);
}

// Debug handle for the play-test harness (same shape it already reads).
window.__fef = {
  get screen() { return G.screen; },
  get boss() { return bosses.debug; },
  get bossActive() { return !!G.bossActive; },
  get steps() { return G.steps; },
  get timeMs() { return Math.floor(G.timeMs); },
  world: {
    get score() { return Math.floor(G.score); },
    get distance() { return Math.floor(G.distance); },
    get lives() { return G.lives; },
    get gap() { return G.gap; },
    get legIndex() { return G.legIndex; },
    get status() { return G.status; },
  },
};
