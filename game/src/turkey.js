// The turkey "Wattle": a detailed low-poly bird built from primitives —
// plump body, fanned tail, flapping wings, head with beak + wattle + snood,
// skinny legs. All animation (run bob, wing flap, jump, duck, hide) lives here.

export function createTurkey() {
  const T = window.THREE;
  const group = new T.Group();
  const mats = {
    body: new T.MeshLambertMaterial({ color: 0x6b4423 }),
    bodyLight: new T.MeshLambertMaterial({ color: 0x8a5a30 }),
    dark: new T.MeshLambertMaterial({ color: 0x4a2f1a }),
    tailA: new T.MeshLambertMaterial({ color: 0x8a5a2e }),
    tailB: new T.MeshLambertMaterial({ color: 0xb0713a }),
    tailTip: new T.MeshLambertMaterial({ color: 0xe8c47a }),
    head: new T.MeshLambertMaterial({ color: 0x7a9cc6 }),
    beak: new T.MeshLambertMaterial({ color: 0xe8a33c }),
    wattle: new T.MeshLambertMaterial({ color: 0xd9382b }),
    leg: new T.MeshLambertMaterial({ color: 0xd98a3d }),
    eye: new T.MeshLambertMaterial({ color: 0x14100c }),
  };

  // Body: plump ellipsoid, tilted forward.
  const body = new T.Mesh(new T.SphereGeometry(0.55, 18, 14), mats.body);
  body.scale.set(1, 0.92, 1.25);
  body.position.set(0, 0.95, 0);
  body.castShadow = true;
  group.add(body);

  // Breast: lighter patch on the front.
  const breast = new T.Mesh(new T.SphereGeometry(0.42, 14, 10), mats.bodyLight);
  breast.scale.set(0.85, 0.9, 0.7);
  breast.position.set(0, 0.88, 0.32);
  group.add(breast);

  // Layered back feathers: overlapping scales on the back so the bird reads
  // as plumage from the chase camera behind it, not one flat brown ball.
  const featherGeo = new T.SphereGeometry(0.16, 8, 6);
  for (let row = 0; row < 3; row++) {
    for (let i = -2; i <= 2; i++) {
      const f = new T.Mesh(featherGeo, row % 2 === 0 ? mats.dark : mats.body);
      f.scale.set(1, 0.55, 1.4);
      f.position.set(i * 0.17, 1.05 + row * 0.12, -0.6 + row * 0.04);
      f.rotation.x = -0.35 - row * 0.15;
      group.add(f);
    }
  }
  // Saddle patch: a lighter band across the lower back for contrast against
  // the brown ground.
  const saddle = new T.Mesh(new T.SphereGeometry(0.3, 12, 8), mats.bodyLight);
  saddle.scale.set(1.1, 0.45, 1);
  saddle.position.set(0, 0.78, -0.45);
  group.add(saddle);

  // Tail fan: 7 flattened cones fanning up behind.
  const tail = new T.Group();
  tail.position.set(0, 1.05, -0.55);
  for (let i = -3; i <= 3; i++) {
    const feather = new T.Mesh(new T.ConeGeometry(0.16, 0.95, 4), i % 2 === 0 ? mats.tailA : mats.tailB);
    feather.scale.set(1, 1, 0.28);
    const ang = i * 0.32;
    feather.position.set(Math.sin(ang) * 0.42, Math.cos(ang) * 0.32, -0.05);
    feather.rotation.z = -ang;
    feather.rotation.x = -0.5;
    tail.add(feather);
    const tip = new T.Mesh(new T.SphereGeometry(0.09, 8, 6), mats.tailTip);
    tip.scale.set(1, 1, 0.4);
    tip.position.set(Math.sin(ang) * 0.62, Math.cos(ang) * 0.48 + 0.28, -0.22);
    tail.add(tip);
    // Eye spot on each tail feather: a dark dot that reads as plumage.
    const spot = new T.Mesh(new T.SphereGeometry(0.045, 6, 6), mats.dark);
    spot.scale.set(1, 1, 0.4);
    spot.position.set(Math.sin(ang) * 0.62, Math.cos(ang) * 0.48 + 0.28, -0.27);
    tail.add(spot);
  }
  // Inner tail row: 5 shorter feathers between the outer 7, so the fan has
  // depth instead of one flat row.
  for (let i = -2; i <= 2; i++) {
    const ang2 = i * 0.32 + 0.16;
    const inner = new T.Mesh(new T.ConeGeometry(0.12, 0.7, 4), i % 2 === 0 ? mats.tailB : mats.tailA);
    inner.scale.set(1, 1, 0.28);
    inner.position.set(Math.sin(ang2) * 0.32, Math.cos(ang2) * 0.24, -0.02);
    inner.rotation.z = -ang2;
    inner.rotation.x = -0.45;
    tail.add(inner);
  }
  group.add(tail);

  // Wings: flattened spheres on the sides, flap around the shoulder.
  const wingGeo = new T.SphereGeometry(0.34, 12, 8);
  wingGeo.scale(0.35, 1, 1.5);
  const wingL = new T.Mesh(wingGeo, mats.dark);
  wingL.position.set(-0.52, 1.0, 0.05);
  wingL.castShadow = true;
  const wingR = new T.Mesh(wingGeo, mats.dark);
  wingR.position.set(0.52, 1.0, 0.05);
  wingR.castShadow = true;
  group.add(wingL);
  group.add(wingR);

  // Primary feather tips on each wing's rear edge: they flap with the wing
  // because they are children of it.
  const tipGeo = new T.ConeGeometry(0.07, 0.3, 4);
  for (const wing of [wingL, wingR]) {
    for (let i = 0; i < 3; i++) {
      const tip = new T.Mesh(tipGeo, mats.bodyLight);
      tip.scale.set(1, 1, 0.4);
      tip.position.set((i - 1) * 0.07, -0.28 - i * 0.03, -0.38 - i * 0.05);
      tip.rotation.x = -0.9;
      wing.add(tip);
    }
  }

  // Head group: neck, head, beak, snood, wattle, eyes.
  const headG = new T.Group();
  headG.position.set(0, 1.55, 0.42);
  const neck = new T.Mesh(new T.CylinderGeometry(0.09, 0.13, 0.34, 8), mats.head);
  neck.position.y = -0.12;
  headG.add(neck);
  const head = new T.Mesh(new T.SphereGeometry(0.19, 14, 10), mats.head);
  head.position.y = 0.12;
  head.castShadow = true;
  headG.add(head);
  const beak = new T.Mesh(new T.ConeGeometry(0.08, 0.24, 8), mats.beak);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.1, 0.28);
  headG.add(beak);
  const snood = new T.Mesh(new T.ConeGeometry(0.035, 0.22, 6), mats.wattle);
  snood.rotation.x = Math.PI;
  snood.position.set(0, 0.02, 0.22);
  headG.add(snood);
  const wattle = new T.Mesh(new T.SphereGeometry(0.07, 8, 6), mats.wattle);
  wattle.scale.set(0.8, 1.4, 0.6);
  wattle.position.set(0, -0.06, 0.18);
  headG.add(wattle);
  // Second wattle lobe + a little head crest, so the head reads at a glance.
  const wattle2 = new T.Mesh(new T.SphereGeometry(0.045, 8, 6), mats.wattle);
  wattle2.scale.set(0.8, 1.2, 0.6);
  wattle2.position.set(0.06, -0.13, 0.14);
  headG.add(wattle2);
  const crestGeo = new T.ConeGeometry(0.035, 0.12, 4);
  for (let i = -1; i <= 1; i++) {
    const crest = new T.Mesh(crestGeo, mats.dark);
    crest.position.set(i * 0.06, 0.31 + (i === 0 ? 0.02 : 0), -0.01 * Math.abs(i));
    crest.rotation.z = -i * 0.25;
    headG.add(crest);
  }
  for (const sx of [-1, 1]) {
    const eye = new T.Mesh(new T.SphereGeometry(0.035, 8, 6), mats.eye);
    eye.position.set(sx * 0.11, 0.18, 0.13);
    headG.add(eye);
  }
  group.add(headG);

  // Legs + feet.
  const legGeo = new T.CylinderGeometry(0.045, 0.04, 0.5, 6);
  const legL = new T.Mesh(legGeo, mats.leg);
  legL.position.set(-0.2, 0.28, 0);
  const legR = new T.Mesh(legGeo, mats.leg);
  legR.position.set(0.2, 0.28, 0);
  group.add(legL);
  group.add(legR);
  // Thigh fluff: pale puffs where the legs meet the body.
  for (const sx of [-1, 1]) {
    const thigh = new T.Mesh(new T.SphereGeometry(0.14, 8, 6), mats.bodyLight);
    thigh.position.set(sx * 0.2, 0.55, 0);
    group.add(thigh);
  }
  for (const sx of [-1, 1]) {
    for (let f = -1; f <= 1; f++) {
      const toe = new T.Mesh(new T.BoxGeometry(0.05, 0.03, 0.2), mats.leg);
      toe.position.set(sx * 0.2 + f * 0.06, 0.03, 0.08);
      toe.rotation.y = f * 0.5;
      group.add(toe);
    }
  }

  let runPhase = 0;
  let flap = 0;

  return {
    group,
    reset() {
      runPhase = 0;
      flap = 0;
      group.position.set(0, 0, 0);
      group.rotation.set(0, 0, 0);
      group.scale.set(1, 1, 1);
    },
    // dt: step; speed01: 0..1 run intensity; airborne: y>0; ducking: bool.
    animate(dt, speed01, airborne, ducking, t) {
      runPhase += dt * (6 + speed01 * 10);
      const bob = Math.abs(Math.sin(runPhase)) * 0.09 * speed01;
      group.position.y = bob + (airborne ? 0 : 0);
      // Wings: flap hard when airborne, gentle flutter while running.
      const target = airborne ? 0.9 : 0.25 + speed01 * 0.2;
      flap += dt * (airborne ? 14 : 8);
      const w = Math.sin(flap) * target;
      wingL.rotation.z = 0.5 + w;
      wingR.rotation.z = -0.5 - w;
      // Legs scissor while running.
      legL.rotation.x = Math.sin(runPhase) * 0.7 * speed01;
      legR.rotation.x = -Math.sin(runPhase) * 0.7 * speed01;
      // Tail bobs; head looks ahead with a slight peck.
      tail.rotation.x = -0.12 + Math.sin(runPhase * 0.5) * 0.05;
      headG.rotation.x = Math.sin(t * 2.2) * 0.06;
      // Duck: squash the whole bird.
      const sy = ducking ? 0.62 : 1;
      group.scale.y += (sy - group.scale.y) * Math.min(1, dt * 14);
      group.scale.x = group.scale.z = 1 + (1 - group.scale.y) * 0.25;
    },
  };
}
