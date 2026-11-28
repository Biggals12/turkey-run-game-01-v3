// The 3D renderer: WebGL canvas, camera, lights, fog and sky per leg, plus
// the sun/moon disc, drifting clouds and indoor ceiling lamps. One job only:
// make the world look like a finished game from the chase camera.

import { LEGS } from './config.js';

export function createRenderer3D(canvas) {
  const T = window.THREE;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  if ('outputColorSpace' in renderer && T.SRGBColorSpace) {
    renderer.outputColorSpace = T.SRGBColorSpace;
  }
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(58, 16 / 9, 0.1, 300);
  camera.position.set(0, 4.4, 8.2);
  camera.lookAt(0, 1.1, -10);

  const hemi = new T.HemisphereLight(0xffe6b8, 0x8a6b3f, 0.9);
  scene.add(hemi);
  const sun = new T.DirectionalLight(0xffc46b, 1.6);
  sun.position.set(18, 26, -30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -16;
  sun.shadow.camera.right = 16;
  sun.shadow.camera.top = 20;
  sun.shadow.camera.bottom = -30;
  sun.shadow.camera.far = 90;
  scene.add(sun);
  const fill = new T.DirectionalLight(0xffffff, 0.25);
  fill.position.set(-10, 12, 14);
  scene.add(fill);

  // Sun / moon disc + clouds, rebuilt per leg.
  let skyProps = [];
  function buildSky(leg) {
    for (const o of skyProps) scene.remove(o);
    skyProps = [];
    const disc = new T.Mesh(
      new T.CircleGeometry(leg.night ? 2.6 : 3.4, 24),
      new T.MeshBasicMaterial({ color: leg.night ? 0xe8eefc : 0xfff2c0, fog: false }),
    );
    disc.position.set(leg.night ? -30 : 26, leg.night ? 42 : 30, leg.night ? -105 : -110);
    disc.lookAt(camera.position);
    scene.add(disc);
    skyProps.push(disc);
    // Sky gradient dome: a big sphere fading from the leg's sky colour at
    // the zenith to its fog colour at the horizon, so the sky is a gradient
    // instead of one flat fill.
    const domeGeo = new T.SphereGeometry(150, 24, 16);
    const domePos = domeGeo.attributes.position;
    const domeCol = new Float32Array(domePos.count * 3);
    const topCol = new T.Color(leg.sky);
    const horCol = new T.Color(leg.fog);
    const botCol = new T.Color(leg.fog).multiplyScalar(0.55);
    const cc = new T.Color();
    for (let i = 0; i < domePos.count; i++) {
      const yy = domePos.getY(i) / 150;
      if (yy >= 0) cc.copy(horCol).lerp(topCol, Math.pow(yy, 0.7));
      else cc.copy(horCol).lerp(botCol, Math.min(1, -yy * 2));
      domeCol[i * 3] = cc.r; domeCol[i * 3 + 1] = cc.g; domeCol[i * 3 + 2] = cc.b;
    }
    domeGeo.setAttribute('color', new T.BufferAttribute(domeCol, 3));
    const dome = new T.Mesh(domeGeo, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false }));
    dome.renderOrder = -10;
    scene.add(dome);
    skyProps.push(dome);
    if (!leg.night) {
      // Sun glow: a soft halo behind the sun disc.
      const glow = new T.Mesh(
        new T.CircleGeometry(8, 24),
        new T.MeshBasicMaterial({ color: 0xffe9a8, fog: false, transparent: true, opacity: 0.25 }),
      );
      glow.position.set(26, 30, -112);
      glow.lookAt(camera.position);
      scene.add(glow);
      skyProps.push(glow);
    }
    if (leg.night) {
      // Starfield: a dome of white points over the night legs.
      const starGeo = new T.BufferGeometry();
      const starPos = new Float32Array(240 * 3);
      for (let i = 0; i < 240; i++) {
        const a = Math.random() * Math.PI * 2;
        const e = 0.15 + Math.random() * 1.2;
        const r = 120;
        starPos[i * 3] = Math.cos(a) * Math.cos(e) * r;
        starPos[i * 3 + 1] = Math.sin(e) * r * 0.6 + 8;
        starPos[i * 3 + 2] = -Math.abs(Math.sin(a)) * r * 0.8 - 20;
      }
      starGeo.setAttribute('position', new T.BufferAttribute(starPos, 3));
      const stars = new T.Points(starGeo, new T.PointsMaterial({ color: 0xffffff, size: 0.9, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.9 }));
      scene.add(stars);
      skyProps.push(stars);
      // Moon glow: a soft halo behind the moon disc.
      const halo = new T.Mesh(
        new T.CircleGeometry(6, 24),
        new T.MeshBasicMaterial({ color: 0x8fb4ff, fog: false, transparent: true, opacity: 0.18 }),
      );
      halo.position.set(-30, 42, -107);
      halo.lookAt(camera.position);
      scene.add(halo);
      skyProps.push(halo);
    }
    if (!leg.indoor) {
      for (let i = 0; i < 9; i++) {
        const cloud = new T.Group();
        const puffs = 3 + (i % 3);
        for (let p = 0; p < puffs; p++) {
          const s = new T.Mesh(
            new T.SphereGeometry(2.2 + p * 0.7, 10, 8),
            new T.MeshBasicMaterial({ color: leg.night ? 0x2a3a55 : 0xffffff, fog: false, transparent: true, opacity: leg.night ? 0.5 : 0.92 }),
          );
          s.scale.y = 0.45;
          s.position.set(p * 2.4 - puffs, p * 0.4, 0);
          cloud.add(s);
        }
        cloud.position.set(-50 + i * 16 + (i % 2) * 6, 24 + (i % 3) * 5, -95 - (i % 4) * 8);
        scene.add(cloud);
        skyProps.push(cloud);
      }
    } else {
      // Indoor: warm hanging lamps.
      for (let i = 0; i < 4; i++) {
        const lamp = new T.Group();
        const cord = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 3, 6), new T.MeshLambertMaterial({ color: 0x2e2a26 }));
        cord.position.y = 1.5;
        const shade = new T.Mesh(new T.ConeGeometry(0.55, 0.5, 10, 1, true), new T.MeshLambertMaterial({ color: 0x8a5a30, side: T.DoubleSide }));
        shade.position.y = 0;
        const bulb = new T.Mesh(new T.SphereGeometry(0.16, 8, 8), new T.MeshBasicMaterial({ color: 0xffe6a8 }));
        bulb.position.y = -0.15;
        lamp.add(cord, shade, bulb);
        lamp.position.set((i % 2 === 0 ? -3.4 : 3.4), 7.5, -12 - i * 18);
        scene.add(lamp);
        skyProps.push(lamp);
      }
    }
  }

  function applyLeg(legIdx) {
    const leg = LEGS[legIdx];
    scene.background = new T.Color(leg.sky);
    scene.fog = new T.Fog(leg.fog, leg.fogNear, leg.fogFar);
    hemi.color.setHex(leg.hemiSky);
    hemi.groundColor.setHex(leg.hemiGround);
    hemi.intensity = leg.hemi;
    sun.color.setHex(leg.sun);
    sun.intensity = leg.sunI;
    sun.position.set(leg.sunPos[0], leg.sunPos[1], leg.sunPos[2]);
    buildSky(leg);
  }

  function resize(w, h) {
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  // Chase camera: follows the turkey's lane with a lag, dips on jumps, pulls
  // back a touch while sprinting. `mode` picks the framing (title orbit etc).
  function updateCamera(dt, turkeyX, turkeyY, sprinting, mode, t, orbitA) {
    if (mode === 'title') {
      const a = orbitA || 0;
      camera.position.set(Math.sin(a) * 5.5, 3.2 + Math.sin(a * 0.7) * 0.5, 6.5 + Math.cos(a) * 2.5);
      camera.lookAt(0, 1.2, -2);
      return;
    }
    const targetX = turkeyX * 0.55;
    const targetY = 4.4 + turkeyY * 0.35 + (sprinting ? -0.3 : 0);
    camera.position.x += (targetX - camera.position.x) * Math.min(1, dt * 6);
    camera.position.y += (targetY - camera.position.y) * Math.min(1, dt * 6);
    camera.position.z = sprinting ? 8.9 : 8.2;
    camera.lookAt(camera.position.x * 0.4, 1.1 + turkeyY * 0.2, -10);
  }

  return {
    scene,
    camera,
    renderer,
    applyLeg,
    resize,
    updateCamera,
    render() { renderer.render(scene, camera); },
  };
}
