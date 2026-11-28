// Particles: dust puffs while running, feather bursts on a hit, drifting
// leaves in the wildwood, fireflies at night, embers near the oven. One
// THREE.Points cloud per effect, positions updated in place, no allocation
// in the hot loop.

export function createParticles(scene) {
  const T = window.THREE;
  const MAX = 260;

  function makeCloud(color, size, opacity) {
    const geo = new T.BufferGeometry();
    const pos = new Float32Array(MAX * 3);
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    const mat = new T.PointsMaterial({ color, size, transparent: true, opacity, depthWrite: false });
    const points = new T.Points(geo, mat);
    points.frustumCulled = false;
    scene.add(points);
    return { geo, pos, vel: new Float32Array(MAX * 3), life: new Float32Array(MAX), count: 0 };
  }

  const dust = makeCloud(0xd8c49a, 0.22, 0.7);
  const feathers = makeCloud(0xffffff, 0.3, 0.95);
  const leaves = makeCloud(0x7a9c4e, 0.18, 0.9);
  const fireflies = makeCloud(0xd8ff9a, 0.14, 0.9);
  const embers = makeCloud(0xff9e2a, 0.16, 0.95);

  function spawn(cloud, x, y, z, vx, vy, vz, life) {
    const i = cloud.count % MAX;
    cloud.count += 1;
    cloud.pos[i * 3] = x;
    cloud.pos[i * 3 + 1] = y;
    cloud.pos[i * 3 + 2] = z;
    cloud.vel[i * 3] = vx;
    cloud.vel[i * 3 + 1] = vy;
    cloud.vel[i * 3 + 2] = vz;
    cloud.life[i] = life;
  }

  function updateCloud(cloud, dt, grav) {
    for (let i = 0; i < MAX; i++) {
      if (cloud.life[i] <= 0) { cloud.pos[i * 3 + 1] = -50; continue; }
      cloud.life[i] -= dt;
      cloud.pos[i * 3] += cloud.vel[i * 3] * dt;
      cloud.pos[i * 3 + 1] += (cloud.vel[i * 3 + 1] - grav * dt) * dt * 60 * 0.016;
      cloud.pos[i * 3 + 2] += cloud.vel[i * 3 + 2] * dt;
      if (cloud.pos[i * 3 + 1] < 0.02) cloud.pos[i * 3 + 1] = 0.02;
    }
    cloud.geo.attributes.position.needsUpdate = true;
  }

  let leafTimer = 0;
  let flyTimer = 0;

  return {
    puff(x, y, z) {
      for (let i = 0; i < 3; i++) {
        spawn(dust, x + (Math.random() - 0.5) * 0.5, y + Math.random() * 0.2, z + (Math.random() - 0.5) * 0.5,
          (Math.random() - 0.5) * 0.8, 0.4 + Math.random() * 0.5, 1.2 + Math.random(), 0.7);
      }
    },
    burst(x, y, z) {
      for (let i = 0; i < 16; i++) {
        const a = Math.random() * Math.PI * 2;
        spawn(feathers, x, y + 0.5, z, Math.cos(a) * 2.2, 1.5 + Math.random() * 2, Math.sin(a) * 2.2, 1.1);
      }
    },
    ember(x, y, z) {
      spawn(embers, x + (Math.random() - 0.5) * 1.2, y, z + (Math.random() - 0.5) * 0.5,
        (Math.random() - 0.5) * 0.4, 1.2 + Math.random(), (Math.random() - 0.5) * 0.4, 0.9);
    },
    // Ambient drift: leaves in the wildwood, fireflies at night.
    ambient(dt, night, wildwood, px, pz) {
      leafTimer -= dt;
      if (wildwood && leafTimer <= 0) {
        leafTimer = 0.25;
        spawn(leaves, px + (Math.random() - 0.5) * 14, 3 + Math.random() * 2, pz - 10 - Math.random() * 20,
          (Math.random() - 0.5) * 0.6, -0.5, 1.5, 3.5);
      }
      flyTimer -= dt;
      if (night && flyTimer <= 0) {
        flyTimer = 0.4;
        spawn(fireflies, px + (Math.random() - 0.5) * 12, 0.8 + Math.random() * 2.2, pz - 6 - Math.random() * 18,
          (Math.random() - 0.5) * 0.5, Math.sin(Date.now() * 0.001) * 0.2, 0.5, 2.5);
      }
    },
    update(dt) {
      updateCloud(dust, dt, 0.4);
      updateCloud(feathers, dt, 1.6);
      updateCloud(leaves, dt, 0.5);
      updateCloud(fireflies, dt, 0);
      updateCloud(embers, dt, -0.6);
    },
  };
}
