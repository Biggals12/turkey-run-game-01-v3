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
    // Populate the attract-mode background: without this the scenery stays
    // invisible and the title is an empty field. Then stage a lively farm
    // scene around the panel edges — the panel covers the centre, so the
    // hero props sit at the frame edges: turkey right, farmer left, barn
    // far left, sunflowers + cart right, corn and pumpkins flanking.
    world.update(0);
    const stage = (kind, x, z, s, ry) => {
      const p = buildProp(kind);
      p.position.set(x, 0, z);
      p.scale.set(s, s, s);
      if (ry !== undefined) p.rotation.y = ry;
      ctx.scene.add(p);
      return p;
    };
    stage('barn', -12.5, -8, 1.5, 0.5);
    stage('sunflower', 7.5, -5, 1.2);
    stage('sunflower', 8.5, -8, 1.4, 0.4);
    stage('cart', 8.5, -12, 1.1, -0.5);
    stage('cornwall', 6.8, -2, 1.1, 0.3);
    stage('cornwall', -10.5, -6, 1.2, -0.4);
    stage('pumpkin', 5.8, -2.5, 1.1);
    stage('pumpkin', -8.5, -3, 1.2);
    stage('well', -9, -12, 1.1, 0.8);
    // Turkey at the right edge, farmer at the left edge — both visible
    // beside the panel instead of hidden behind it.
    turkey.group.visible = true;
    turkey.group.position.set(5.2, 0, 1.5);
    turkey.group.rotation.y = -0.4;
    farmer.animate(0, 'patrol', -9, -1, 0);
    farmer.group.position.set(-9, 0, -1);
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
    // Dust puffs at the turkey's feet for a sense of speed.
    for (let i = 0; i < 4; i++) ctx.particles.puff(0, 0.1, 0.5);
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
    // A big cone haystack (the same kind the hide mechanic uses) on the
    // centre lane, and the turkey PEEKING from behind its right edge: the
    // cone hides the body, but the head and the tail fan show — the stealth
    // reads and the hero is in the frame. The HUD still says TERSEMBUNYI.
    const hay = new T.Group();
    const cone1 = new T.Mesh(new T.ConeGeometry(1.1, 1.2, 10), new T.MeshLambertMaterial({ color: 0xd9b95c }));
    cone1.position.y = 0.6;
    const cone2 = new T.Mesh(new T.ConeGeometry(0.8, 0.9, 10), new T.MeshLambertMaterial({ color: 0xb8933f }));
    cone2.position.set(0.2, 0.45, 0.1);
    hay.add(cone1, cone2);
    hay.scale.set(1.5, 1.5, 1.5);
    hay.position.set(0, 0, 0);
    ctx.scene.add(hay);
    turkey.group.visible = true;
    turkey.group.position.set(0.7, 0, -0.2);
    turkey.group.rotation.y = -0.7;
    // Corn rows flanking the frame, a scarecrow mid-right, pumpkins near
    // the haystack — the cornfield reads as a field, not an empty lawn.
    const flank = (kind, x, z, s, ry) => {
      const p = buildProp(kind);
      p.position.set(x, 0, z);
      p.scale.set(s, s, s);
      if (ry !== undefined) p.rotation.y = ry;
      ctx.scene.add(p);
      return p;
    };
    flank('cornwall', -2.8, -1.5, 1, 0.3);
    flank('cornwall', 3.2, -1.8, 1, -0.3);
    flank('scarecrow', 4.5, -6, 1.1, -0.4);
    flank('pumpkin', -1.5, -1, 1);
    flank('pumpkin', 2.2, -2, 0.9);
    flank('bale', -3, -8, 1, 0.5);
    // Farmer sweeping past at medium distance. His ground wedge points
    // away from the camera by default, so it is nearly invisible — turn it
    // to sweep right, toward the hidden turkey, with its apex at his feet,
    // so the yellow wedge reads across the mid-ground.
    placeFarmer(8, 'watching');
    farmer.cone.rotation.z = 0;
    farmer.cone.position.set(0, 0.03, 0);
    farmer.cone.material.opacity = 0.3;
    farmer.cone.scale.set(1.25, 1.25, 1);
    ctx.setScreen('playing');
    ctx.updateHUD();
    // Closer, lower camera: the turkey + haystack fill the frame instead of
    // sitting small in a wide field.
    renderer.camera.position.set(0.6, 2.4, 4.8);
    renderer.camera.lookAt(0.3, 0.85, -3);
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
    // Fireflies + drifting leaves so the night forest is alive at the
    // edges, plus glowing mushrooms and pine silhouettes around the panel.
    for (let i = 0; i < 16; i++) ctx.particles.ambient(0.4, true, true, 0, 0);
    const edge = (kind, x, z, s, ry) => {
      const p = buildProp(kind);
      p.position.set(x, 0, z);
      p.scale.set(s, s, s);
      if (ry !== undefined) p.rotation.y = ry;
      ctx.scene.add(p);
      return p;
    };
    edge('glowshroom', -6.5, -4, 1.3);
    edge('glowshroom', 8, -7, 1.5, 0.6);
    edge('pine', -9.5, -8, 1.4, 0.3);
    edge('deadtree', 10, -10, 1.3, -0.4);
    edge('mushroom', -8, -5, 1.2);
    edge('mushroom', 8.5, -4, 1.1);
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
