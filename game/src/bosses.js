// The three boss sequences. Each one runs at the end of a leg (2, 4, 6):
// normal spawning pauses, a telegraph warns which lane(s) are dangerous,
// then the attack comes down the track. Every boss is survived by moving,
// jumping or standing in the safe lane — the telegraph is always fair.
//
// Boss state machine: 'warn' | 'attack', then 'done'. The main loop feeds it
// dt and the player state; hits go through callbacks.onHit (the main loop
// applies invulnerability), the end through callbacks.onDone.

import { LANES } from './config.js';
import { shuffle } from './random.js';

export function createBosses(scene, rng, callbacks) {
  const T = window.THREE;
  const group = new T.Group();
  scene.add(group);

  // One shared hazard-stripe texture for the telegraphs: a white canvas
  // with dark diagonal stripes; the material colour tints it per boss, so
  // the warning zone reads as a hazard marking, not a flat red carpet.
  let stripeTex = null;
  function getStripeTex() {
    if (stripeTex) return stripeTex;
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const x = c.getContext('2d');
    x.fillStyle = '#ffffff';
    x.fillRect(0, 0, 64, 64);
    x.fillStyle = '#5a5a5a';
    for (let i = -2; i < 4; i++) {
      x.beginPath();
      x.moveTo(i * 16, 0);
      x.lineTo(i * 16 + 8, 0);
      x.lineTo(i * 16 + 8 + 64, 64);
      x.lineTo(i * 16 + 64, 64);
      x.closePath();
      x.fill();
    }
    const tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(1, 4);
    stripeTex = tex;
    return tex;
  }

  let active = null; // {def, phase, t, wave, lanes, knives: []}
  let telegraphs = [];
  let actor = null; // the boss's own mesh (tractor / mabel / oven)

  function clearTelegraphs() {
    for (const m of telegraphs) group.remove(m);
    telegraphs = [];
  }

  function makeTelegraph(lane, color, w) {
    const m = new T.Mesh(
      new T.PlaneGeometry(w || 1.9, 7),
      new T.MeshBasicMaterial({ color, map: getStripeTex(), transparent: true, opacity: 0.45, side: T.DoubleSide, depthWrite: false }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(LANES[lane], 0.05, -4);
    group.add(m);
    telegraphs.push(m);
    return m;
  }

  function makeTractor() {
    const g = new T.Group();
    const L = (c) => new T.MeshLambertMaterial({ color: c });
    const body = new T.Mesh(new T.BoxGeometry(1.8, 1.0, 2.6), L(0x3a7a2e));
    body.position.y = 1.0;
    body.castShadow = true;
    const cab = new T.Mesh(new T.BoxGeometry(1.3, 1.1, 1.2), L(0x2a5a20));
    cab.position.set(0, 1.9, -0.4);
    const pipe = new T.Mesh(new T.CylinderGeometry(0.09, 0.09, 1.1, 8), L(0x2e2a26));
    pipe.position.set(0.6, 2.0, 0.6);
    g.add(body, cab, pipe);
    for (const [x, z, r] of [[-0.85, 0.9, 0.55], [0.85, 0.9, 0.55], [-0.85, -0.9, 0.38], [0.85, -0.9, 0.38]]) {
      const wheel = new T.Mesh(new T.CylinderGeometry(r, r, 0.3, 12), L(0x1e1a16));
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, r, z);
      g.add(wheel);
    }
    // Front grille + bumper, glowing headlights, rear hub caps, roof beacon.
    const grille = new T.Mesh(new T.BoxGeometry(1.2, 0.6, 0.08), L(0x2e2a26));
    grille.position.set(0, 0.9, 1.32);
    const bumper = new T.Mesh(new T.BoxGeometry(1.7, 0.18, 0.15), L(0x8b8f96));
    bumper.position.set(0, 0.55, 1.35);
    g.add(grille, bumper);
    for (const sx of [-1, 1]) {
      const lamp = new T.Mesh(new T.SphereGeometry(0.13, 8, 8), new T.MeshBasicMaterial({ color: 0xffe6a8 }));
      lamp.position.set(sx * 0.55, 1.15, 1.32);
      g.add(lamp);
      const hub = new T.Mesh(new T.CylinderGeometry(0.2, 0.2, 0.06, 10), L(0x8b8f96));
      hub.rotation.z = Math.PI / 2;
      hub.position.set(sx * 1.02, 0.55, 0.9);
      g.add(hub);
    }
    const beacon = new T.Mesh(new T.SphereGeometry(0.11, 8, 8), new T.MeshBasicMaterial({ color: 0xff7a1a }));
    beacon.position.set(0, 2.55, -0.4);
    g.add(beacon);
    return g;
  }

  function makeMabel() {
    const g = new T.Group();
    const L = (c) => new T.MeshLambertMaterial({ color: c });
    const dress = new T.Mesh(new T.ConeGeometry(0.7, 1.6, 10), L(0x7a3a6e));
    dress.position.y = 0.8;
    dress.castShadow = true;
    const torso = new T.Mesh(new T.CylinderGeometry(0.3, 0.45, 0.7, 10), L(0xe8dcc0));
    torso.position.y = 1.9;
    const head = new T.Mesh(new T.SphereGeometry(0.28, 12, 10), L(0xe8b88a));
    head.position.y = 2.5;
    const bun = new T.Mesh(new T.SphereGeometry(0.16, 8, 8), L(0xd8d0c0));
    bun.position.set(0, 2.72, -0.1);
    const armR = new T.Mesh(new T.CylinderGeometry(0.08, 0.07, 0.8, 8), L(0xe8dcc0));
    armR.position.set(0.55, 2.0, 0.3);
    armR.rotation.z = -1.1;
    // Left arm raised too, plus a white apron over the dress.
    const armL = new T.Mesh(new T.CylinderGeometry(0.08, 0.07, 0.8, 8), L(0xe8dcc0));
    armL.position.set(-0.55, 2.0, 0.3);
    armL.rotation.z = 1.1;
    const apron = new T.Mesh(new T.BoxGeometry(0.6, 0.9, 0.06), L(0xf2ead8));
    apron.position.set(0, 1.0, 0.42);
    g.add(dress, torso, head, bun, armR, armL, apron);
    return g;
  }

  function makeOven() {
    const g = new T.Group();
    const L = (c) => new T.MeshLambertMaterial({ color: c });
    const body = new T.Mesh(new T.BoxGeometry(2.6, 2.6, 1.2), L(0x4a4a52));
    body.position.y = 1.3;
    body.castShadow = true;
    const door = new T.Mesh(new T.BoxGeometry(1.8, 1.2, 0.1), new T.MeshBasicMaterial({ color: 0xff7a1a }));
    door.position.set(0, 0.9, 0.65);
    g.add(body, door);
    // Chimney pipe, control knobs and side handles.
    const chimney = new T.Mesh(new T.CylinderGeometry(0.16, 0.16, 1.0, 8), L(0x2e2a26));
    chimney.position.set(0.8, 3.0, -0.2);
    g.add(chimney);
    for (let i = -1; i <= 1; i++) {
      const knob = new T.Mesh(new T.SphereGeometry(0.09, 8, 8), L(0xd8dde2));
      knob.position.set(i * 0.5, 1.75, 0.62);
      g.add(knob);
    }
    for (const sx of [-1, 1]) {
      const handle = new T.Mesh(new T.BoxGeometry(0.08, 0.5, 0.08), L(0x2e2a26));
      handle.position.set(sx * 1.32, 1.3, 0.3);
      g.add(handle);
    }
    return g;
  }

  function makeKnife() {
    const g = new T.Group();
    const blade = new T.Mesh(new T.BoxGeometry(0.1, 0.9, 0.02), new T.MeshLambertMaterial({ color: 0xd8dde2 }));
    const handle = new T.Mesh(new T.BoxGeometry(0.12, 0.35, 0.03), new T.MeshLambertMaterial({ color: 0x7a4a26 }));
    handle.position.y = -0.6;
    g.add(blade, handle);
    return g;
  }

  function start(def, warnExtra) {
    clearTelegraphs();
    if (actor) { group.remove(actor); actor = null; }
    const warnTime = 1.0 + (warnExtra || 0);
    if (def.id === 'tractor') actor = makeTractor();
    else if (def.id === 'knives') actor = makeMabel();
    else actor = makeOven();
    actor.visible = false;
    group.add(actor);
    active = { def, phase: 'warn', t: 0, wave: 0, warnTime, lanes: [], knives: [] };
    // First wave telegraph.
    if (def.id === 'tractor') {
      active.lanes = pickLanes(1);
      makeTelegraph(active.lanes[0], 0xff3b30, 2.2);
    } else if (def.id === 'knives') {
      active.lanes = pickLanes(1);
      makeTelegraph(active.lanes[0], 0xff3b30, 1.9);
    } else {
      active.lanes = pickLanes(2);
      for (const lane of active.lanes) makeTelegraph(lane, 0xff7a1a, 1.9);
    }
    callbacks.onWarn(def);
  }

  function pickLanes(n, exclude) {
    const pool = shuffle(rng, [0, 1, 2].filter((l) => l !== exclude));
    return pool.slice(0, n);
  }

  function step(dt, player) {
    if (!active) return;
    const a = active;
    a.t += dt;
    if (a.phase === 'warn') {
      const blink = Math.sin(a.t * 18) > 0;
      for (const m of telegraphs) m.material.opacity = blink ? 0.55 : 0.18;
      if (a.t >= a.warnTime) {
        clearTelegraphs();
        a.phase = 'attack';
        a.t = 0;
        if (a.def.id === 'tractor') {
          actor.visible = true;
          actor.position.set(LANES[a.lanes[0]], 0, -26);
        } else if (a.def.id === 'knives') {
          actor.visible = true;
          actor.position.set(5.2, 0, -14);
          for (const lane of a.lanes) {
            const k = makeKnife();
            k.position.set(LANES[lane], 1.3, -14);
            k.userData.lane = lane;
            group.add(k);
            a.knives.push(k);
          }
        } else {
          actor.visible = true;
          actor.position.set(0, 0, -22);
          for (const lane of a.lanes) {
            const fire = new T.Mesh(
              new T.ConeGeometry(0.85, 1.6, 8),
              new T.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0.9 }),
            );
            fire.position.set(LANES[lane], 0.8, -6);
            group.add(fire);
            telegraphs.push(fire);
          }
        }
      }
      return;
    }
    if (a.phase === 'attack') {
      if (a.def.id === 'tractor') {
        actor.position.z += dt * 26;
        actor.position.x = LANES[a.lanes[0]];
        if (Math.abs(actor.position.z) < 1.4 && player.lane === a.lanes[0] && player.y < 0.9) {
          callbacks.onHit('tractor');
        }
        if (actor.position.z > 10) nextWave();
      } else if (a.def.id === 'knives') {
        for (const k of a.knives) {
          k.position.z += dt * 13;
          k.rotation.x += dt * 9;
          if (!k.userData.hit && Math.abs(k.position.z) < 1.0) {
            if (player.lane === k.userData.lane && player.y < 0.9) {
              k.userData.hit = true;
              callbacks.onHit('knife');
            }
          }
        }
        if (a.t > 1.6) nextWave();
      } else {
        // Oven: fire lives 1.2 s; standing on a lit lane burns.
        if (a.t < 1.2) {
          for (const lane of a.lanes) {
            if (player.lane === lane && player.y < 0.5) callbacks.onHit('fire');
          }
        }
        if (a.t > 1.5) nextWave();
      }
    }
  }

  function nextWave() {
    const a = active;
    if (!a) return;
    for (const k of a.knives || []) group.remove(k);
    a.knives = [];
    clearTelegraphs();
    a.wave += 1;
    const totalWaves = a.def.id === 'oven' ? 4 : 3;
    if (a.wave >= totalWaves) {
      finish();
      return;
    }
    a.phase = 'warn';
    a.t = 0;
    if (a.def.id === 'tractor') {
      a.lanes = pickLanes(1);
      makeTelegraph(a.lanes[0], 0xff3b30, 2.2);
    } else if (a.def.id === 'knives') {
      a.lanes = pickLanes(a.wave === 2 ? 2 : 1);
      for (const lane of a.lanes) makeTelegraph(lane, 0xff3b30, 1.9);
    } else {
      // Oven: always exactly 2 lit lanes, so one lane is always safe.
      a.lanes = pickLanes(2);
      for (const lane of a.lanes) makeTelegraph(lane, 0xff7a1a, 1.9);
    }
    callbacks.onWarnWave(a.def, a.wave);
  }

  function finish() {
    clearTelegraphs();
    if (actor) { group.remove(actor); actor = null; }
    const def = active.def;
    active = null;
    callbacks.onDone(def);
  }

  function reset() {
    clearTelegraphs();
    if (actor) { group.remove(actor); actor = null; }
    active = null;
  }

  return {
    group,
    get active() { return active; },
    get debug() {
      return active ? {
        id: active.def.id, phase: active.phase, t: +active.t.toFixed(3),
        wave: active.wave, warnTime: active.warnTime, lanes: active.lanes,
        actorZ: actor ? +actor.position.z.toFixed(2) : null,
        actorVisible: actor ? actor.visible : null,
      } : null;
    },
    start,
    step,
    reset,
  };
}
