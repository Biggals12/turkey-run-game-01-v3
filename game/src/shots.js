// The four staged screenshot scenes (?shot=chase|title|stealth|escaped).
// Each one sets up the real game state (real 3D scene, real HUD) at a fixed
// seed, renders a few frames and sets window.__shotReady. No animation loop
// runs afterwards — the frame is exactly what the screenshot captures.

import { BOSS_DEFS, LANES } from './config.js';
import { buildProp } from './world.js';

export function stageShot(name, ctx) {
  const { G, world, turkey, farmer, bosses, renderer, overlay } = ctx;
  const T = window.THREE;

  function placeFarmer(gap, state) {
    // Same placement rule as the live game: close gap = close to the turkey,
    // always low and to the LEFT side, never over the centre text.
    const t = Math.max(0, Math.min(1, 1 - gap / 14));
    const x = -6.5 + t * 3.5;
    const z = -8 + t * 9.2;
    farmer.animate(0, state, x, z, 0);
    farmer.group.position.set(x, 0, z);
  }

  if (name === 'title') {
    ctx.loadLeg(0, false);
    G.distance = 0;
    G.score = 0;
    G.combo = 1;
    G.lives = 3;
    G.maxLives = 3;
    G.stamina = 100;
    G.gap = 14;
    G.legIndex = 0;
    turkey.group.visible = true;
    turkey.group.position.set(0, 0, 0);
    ctx.setScreen('title');
    overlay.setBest(ctx.best);
    renderer.updateCamera(0.016, 0, 0, false, 'title', 0, 0.6);
    renderer.render();
    return;
  }

  if (name === 'chase') {
    ctx.loadLeg(2, true);
    G.distance = 640;
    G.score = 1250;
    G.combo = 1.3;
    G.lives = 3;
    G.maxLives = 3;
    G.stamina = 72;
    G.gap = 5.2;
    G.legIndex = 2;
    ctx.relics.setOwned(['feather', 'magnet']);
    G.shield = 1;
    world.update(G.distance);
    // Clear the foreground: a tall barn in the turkey's lane would sit right
    // behind it and swallow the hero in dark red. The jump, farmer and
    // telegraph stay — only tall obstacles within 18 m ahead are hidden.
    for (const e of world.entities) {
      if (e.type === 'obstacle' && e.size === 'tall') {
        const d = e.at - G.distance;
        if (d > -2 && d < 18) e.mesh.visible = false;
      }
    }
    // Turkey mid-jump over a fence, centre lane.
    G.lane = 1;
    G.y = 1.15;
    turkey.group.visible = true;
    turkey.group.position.set(0, 1.15, 0);
    turkey.group.rotation.x = -0.15;
    // Farmer chasing at the left edge, vision cone on.
    placeFarmer(5.2, 'chasing');
    // Tractor telegraph on the left lane (warn phase, frozen mid-blink).
    bosses.start(BOSS_DEFS[0], 0.4);
    bosses.step(0.1, { lane: 1, y: 1.15 });
    ctx.setScreen('playing');
    ctx.updateHUD();
    overlay.banner('OTIS IS COMING!', 'Traktor melintas — pindah lajur!', 60000);
    renderer.updateCamera(0.016, 0, 1.15, true, 'playing', 0, 0);
    // Closer cover framing: the hero turkey fills the frame instead of
    // sitting small in a wide shot. Same scene, same HUD — just a tighter
    // angle, like a photographer stepping in for the cover.
    renderer.camera.position.set(0, 3.1, 5.8);
    renderer.camera.lookAt(0, 1.25, -8);
    renderer.render();
    return;
  }

  if (name === 'stealth') {
    ctx.loadLeg(1, false);
    G.distance = 310;
    G.score = 890;
    G.combo = 1.15;
    G.lives = 3;
    G.maxLives = 3;
    G.stamina = 88;
    G.gap = 9.5;
    G.legIndex = 1;
    ctx.relics.setOwned(['cloak']);
    G.hidden = true;
    world.update(G.distance);
    // Turkey hidden inside a haystack on the centre lane. The bale is only
    // a little larger than the turkey — big enough to hide it, small enough
    // that the field, the farmer and the corn rows still read.
    turkey.group.visible = false;
    const hay = buildProp('bale');
    hay.scale.set(1.15, 1.15, 1.15);
    hay.position.set(0, 0, 0);
    ctx.scene.add(hay);
    // Farmer sweeping past at medium distance, vision cone visible.
    placeFarmer(9.5, 'watching');
    ctx.setScreen('playing');
    ctx.updateHUD();
    renderer.updateCamera(0.016, 0, 0, false, 'playing', 0, 0);
    renderer.render();
    return;
  }

  if (name === 'escaped') {
    ctx.loadLeg(5, false);
    G.distance = 1500;
    G.score = 3120;
    G.combo = 1;
    G.lives = 2;
    G.maxLives = 3;
    G.stamina = 100;
    G.gap = 14;
    G.legIndex = 5;
    world.update(G.distance);
    turkey.group.visible = true;
    turkey.group.position.set(0, 0, -1.5);
    ctx.setScreen('escaped');
    ctx.updateHUD();
    overlay.showEscaped({
      score: 3120, stars: 16, lives: 2,
      relics: ['feather', 'magnet', 'beak', 'boots'],
      timeText: '1:58', best: 3120,
    });
    renderer.updateCamera(0.016, 0, 0, false, 'playing', 0, 0);
    renderer.render();
    return;
  }

  throw new Error('unknown shot: ' + name);
}
