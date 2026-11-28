// The farmer: a simple figure (overalls, shirt, hat) who stalks the turkey
// from behind. Four states — PATROL, WATCHING, CHASING, GRAB — driven by the
// gap in metres. He is always placed LOW and to the SIDE of the frame, never
// over the HUD text, and his vision cone is a translucent wedge on the ground.

export function createFarmer() {
  const T = window.THREE;
  const group = new T.Group();
  const mats = {
    shirt: new T.MeshLambertMaterial({ color: 0x8a2f22 }),
    overalls: new T.MeshLambertMaterial({ color: 0x3a5a8a }),
    skin: new T.MeshLambertMaterial({ color: 0xe8b88a }),
    hat: new T.MeshLambertMaterial({ color: 0xd9b95c }),
    boots: new T.MeshLambertMaterial({ color: 0x3a2a1a }),
    cone: new T.MeshBasicMaterial({ color: 0xffd24d, transparent: true, opacity: 0.16, side: T.DoubleSide, depthWrite: false }),
  };

  // Legs.
  for (const sx of [-1, 1]) {
    const leg = new T.Mesh(new T.CylinderGeometry(0.11, 0.13, 0.85, 8), mats.overalls);
    leg.position.set(sx * 0.2, 0.45, 0);
    leg.castShadow = true;
    group.add(leg);
    const boot = new T.Mesh(new T.BoxGeometry(0.2, 0.12, 0.34), mats.boots);
    boot.position.set(sx * 0.2, 0.06, 0.06);
    group.add(boot);
  }
  // Torso + overalls straps.
  const torso = new T.Mesh(new T.BoxGeometry(0.78, 0.85, 0.42), mats.shirt);
  torso.position.y = 1.3;
  torso.castShadow = true;
  group.add(torso);
  const bib = new T.Mesh(new T.BoxGeometry(0.5, 0.5, 0.06), mats.overalls);
  bib.position.set(0, 1.35, 0.23);
  group.add(bib);
  // Belt + red bandana at the neck, so the torso is not one flat shirt.
  const belt = new T.Mesh(new T.BoxGeometry(0.8, 0.09, 0.44), mats.boots);
  belt.position.y = 0.92;
  group.add(belt);
  const bandana = new T.Mesh(new T.CylinderGeometry(0.3, 0.32, 0.1, 10), mats.shirt);
  bandana.position.y = 1.72;
  group.add(bandana);
  // Arms: swing while walking, reach forward while chasing.
  const armGeo = new T.CylinderGeometry(0.09, 0.08, 0.75, 8);
  const armL = new T.Mesh(armGeo, mats.shirt);
  armL.position.set(-0.48, 1.35, 0);
  armL.castShadow = true;
  const armR = new T.Mesh(armGeo, mats.shirt);
  armR.position.set(0.48, 1.35, 0);
  armR.castShadow = true;
  group.add(armL, armR);
  // Pitchfork carried in the right hand: a child of the arm, so it swings
  // with the walk cycle and points forward while chasing.
  const fork = new T.Group();
  const handle = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 1.9, 6), mats.hat);
  const forkHead = new T.Group();
  for (let i = -1; i <= 1; i++) {
    const prong = new T.Mesh(new T.ConeGeometry(0.03, 0.3, 4), mats.boots);
    prong.position.set(i * 0.09, 1.05, 0);
    forkHead.add(prong);
  }
  const forkBar = new T.Mesh(new T.BoxGeometry(0.26, 0.05, 0.05), mats.boots);
  forkBar.position.y = 0.92;
  forkHead.add(forkBar);
  fork.add(handle, forkHead);
  fork.position.set(0, -0.35, 0.05);
  fork.rotation.x = -0.4;
  armR.add(fork);
  // Head + hat + beard.
  const head = new T.Mesh(new T.SphereGeometry(0.26, 14, 10), mats.skin);
  head.position.y = 1.95;
  head.castShadow = true;
  group.add(head);
  const beard = new T.Mesh(new T.SphereGeometry(0.18, 10, 8), new T.MeshLambertMaterial({ color: 0xd8d0c0 }));
  beard.scale.set(1, 0.7, 0.6);
  beard.position.set(0, 1.8, 0.16);
  group.add(beard);
  const hatTop = new T.Mesh(new T.CylinderGeometry(0.2, 0.22, 0.22, 10), mats.hat);
  hatTop.position.y = 2.2;
  const hatBrim = new T.Mesh(new T.CylinderGeometry(0.42, 0.42, 0.05, 12), mats.hat);
  hatBrim.position.y = 2.1;
  group.add(hatTop, hatBrim);
  // Dark band around the hat crown.
  const hatBand = new T.Mesh(new T.CylinderGeometry(0.23, 0.23, 0.07, 10), mats.boots);
  hatBand.position.y = 2.14;
  group.add(hatBand);
  // Eyes.
  for (const sx of [-1, 1]) {
    const eye = new T.Mesh(new T.SphereGeometry(0.035, 6, 6), new T.MeshLambertMaterial({ color: 0x14100c }));
    eye.position.set(sx * 0.09, 1.98, 0.22);
    group.add(eye);
  }
  // Vision cone: a flat wedge lying on the ground in front of him.
  const coneGeo = new T.CircleGeometry(7, 24, -0.42, 0.84);
  const cone = new T.Mesh(coneGeo, mats.cone);
  cone.rotation.x = -Math.PI / 2;
  cone.rotation.z = Math.PI / 2;
  cone.position.set(0, 0.03, -3.4);
  group.add(cone);

  let walkPhase = 0;
  return {
    group,
    cone,
    reset() { walkPhase = 0; group.visible = true; },
    // state: 'patrol' | 'watching' | 'chasing' | 'grab' | 'hidden'
    // x/z: where to stand (side of the track, behind the turkey).
    // dt: step, t: wall time for the walk cycle.
    animate(dt, state, x, z, t) {
      group.position.set(x, 0, z);
      group.visible = state !== 'hidden';
      cone.visible = state === 'watching' || state === 'chasing';
      cone.material.opacity = state === 'chasing' ? 0.3 : 0.16;
      const speed = state === 'chasing' ? 11 : state === 'watching' ? 7 : 5;
      walkPhase += dt * speed;
      const swing = Math.sin(walkPhase) * (state === 'chasing' ? 0.9 : 0.5);
      armL.rotation.x = swing;
      armR.rotation.x = -swing;
      // Chasing: arms reach forward.
      if (state === 'chasing') {
        armL.rotation.x = -1.2 + Math.sin(walkPhase * 1.4) * 0.2;
        armR.rotation.x = -1.2 - Math.sin(walkPhase * 1.4) * 0.2;
      }
      group.rotation.y = 0; // faces the turkey (camera side)
      group.position.y = Math.abs(Math.sin(walkPhase)) * 0.06;
    },
  };
}
