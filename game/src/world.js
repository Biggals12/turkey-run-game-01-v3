// The world: leg scenery (ground, sky props, side props), the obstacle /
// pickup / haystack spawner, and the collision data. Everything is placed by
// track distance (`at`, metres from the start); the renderer turns that into
// a z position each frame. Rows are generated per leg from the seeded RNG
// with a fairness rule: no row ever blocks all three lanes with tall things.

import { LANES, LEGS, LEG_LENGTH } from './config.js';
import { range, pick, shuffle, mulberry32 } from './random.js';

const T = () => window.THREE;

// Shared geometries / materials so hundreds of props stay cheap.
let GEO = null;
let MAT = null;
function geo() {
  if (GEO) return GEO;
  const t = T();
  GEO = {
    box: new t.BoxGeometry(1, 1, 1),
    cyl: new t.CylinderGeometry(1, 1, 1, 10),
    cone: new t.ConeGeometry(1, 1, 8),
    sphere: new t.SphereGeometry(1, 12, 8),
    flat: new t.SphereGeometry(1, 10, 6),
    plane: new t.PlaneGeometry(1, 1),
  };
  return GEO;
}
function mat() {
  if (MAT) return MAT;
  const t = T();
  const L = (c) => new t.MeshLambertMaterial({ color: c });
  MAT = {
    wood: L(0x8a5a30), woodDark: L(0x6b4423), woodLight: L(0xb08a52),
    straw: L(0xd9b95c), strawDark: L(0xb8933f),
    red: L(0xa83226), redDark: L(0x7e241a),
    green: L(0x5d8a3c), greenDark: L(0x46682e), leaf: L(0x6d9c42),
    corn: L(0xf2c94c), cornGold: L(0xffd700),
    pumpkin: L(0xe8722a), white: L(0xf2ead8), cream: L(0xe8dcc0),
    grey: L(0x8b8f96), dark: L(0x3a3230), iron: L(0x5a5f66),
    tile: L(0xd8cfc0), tileAlt: L(0x8a4a3a),
    carpet: L(0x8a2f22), candle: L(0xffe6a8), flame: L(0xff9e2a),
    pine: L(0x2c4a2e), trunk: L(0x5a3d22), rock: L(0x7a7d84),
    mushroom: L(0xd9382b), mushroomDot: L(0xffffff),
    oven: L(0x4a4a52), pot: L(0x2e2a26),
    feather: L(0xffffff), moon: L(0xe8eefc),
    gold: L(0xd8a83c), roast: L(0xc98a3d),
    flowerPink: L(0xf28bb8), flowerY: L(0xf2d06b),
    glow: new t.MeshBasicMaterial({ color: 0x9fe8ff }),
  };
  return MAT;
}

function mesh(g, m, sx, sy, sz, x, y, z) {
  const t = T();
  const o = new t.Mesh(g, m);
  o.scale.set(sx, sy, sz);
  o.position.set(x, y, z);
  o.castShadow = true;
  return o;
}

// One prop mesh per kind. `kind` is a scenery or obstacle kind; all of them
// are built from the shared boxes/cylinders/cones above.
export function buildProp(kind) {
  const t = T();
  const g = geo();
  const m = mat();
  const grp = new t.Group();
  switch (kind) {
    case 'fence': {
      const rail1 = mesh(g.box, m.wood, 2.4, 0.09, 0.09, 0, 0.75, 0);
      const rail2 = mesh(g.box, m.wood, 2.4, 0.09, 0.09, 0, 0.4, 0);
      const p1 = mesh(g.box, m.woodDark, 0.12, 1.0, 0.12, -1.05, 0.5, 0);
      const p2 = mesh(g.box, m.woodDark, 0.12, 1.0, 0.12, 1.05, 0.5, 0);
      grp.add(rail1, rail2, p1, p2);
      break;
    }
    case 'bale': {
      const b = mesh(g.cyl, m.straw, 0.75, 0.75, 1.1, 0, 0.75, 0);
      b.rotation.z = Math.PI / 2;
      const band = mesh(g.cyl, m.strawDark, 0.77, 0.77, 0.16, 0, 0.75, 0);
      band.rotation.z = Math.PI / 2;
      grp.add(b, band);
      // A second twine band along the bale + straw spikes poking out the top.
      const band2 = mesh(g.cyl, m.strawDark, 0.77, 0.77, 0.12, 0.3, 0.75, 0);
      band2.rotation.z = Math.PI / 2;
      grp.add(band2);
      for (let i = -1; i <= 1; i++) {
        const spike = mesh(g.cone, m.straw, 0.05, 0.35, 0.05, i * 0.3, 1.55, 0);
        spike.rotation.z = i * 0.3;
        grp.add(spike);
      }
      break;
    }
    case 'pumpkin': {
      const p = mesh(g.sphere, m.pumpkin, 0.55, 0.48, 0.55, 0, 0.48, 0);
      p.scale.set(0.55, 0.45, 0.55);
      const stem = mesh(g.cyl, m.greenDark, 0.07, 0.09, 0.25, 0, 0.95, 0);
      grp.add(p, stem);
      break;
    }
    case 'crate': {
      const c = mesh(g.box, m.woodLight, 0.95, 0.95, 0.95, 0, 0.48, 0);
      const top = mesh(g.box, m.wood, 1.0, 0.08, 1.0, 0, 0.98, 0);
      grp.add(c, top);
      const cob = mesh(g.cyl, m.corn, 0.14, 0.14, 0.5, 0, 1.2, 0);
      cob.rotation.z = 0.6;
      grp.add(cob);
      break;
    }
    case 'cornwall': {
      for (let i = 0; i < 3; i++) {
        const stalk = mesh(g.cyl, m.greenDark, 0.09, 0.11, 2.4, -0.7 + i * 0.7, 1.2, 0);
        const cob = mesh(g.cyl, m.corn, 0.16, 0.16, 0.7, -0.7 + i * 0.7, 1.5, 0.12);
        grp.add(stalk, cob);
        const leaf = mesh(g.cone, m.leaf, 0.16, 0.6, 0.16, -0.7 + i * 0.7 + 0.15, 1.0, 0.1);
        leaf.rotation.z = -0.7;
        grp.add(leaf);
      }
      break;
    }
    case 'scarecrow': {
      const pole = mesh(g.cyl, m.woodDark, 0.09, 0.09, 2.2, 0, 1.1, 0);
      const arm = mesh(g.cyl, m.woodDark, 0.07, 0.07, 1.6, 0, 1.6, 0);
      arm.rotation.z = Math.PI / 2;
      const head = mesh(g.sphere, m.straw, 0.28, 0.28, 0.28, 0, 2.1, 0);
      const hat = mesh(g.cone, m.strawDark, 0.42, 0.35, 0.42, 0, 2.35, 0);
      grp.add(pole, arm, head, hat);
      // A red shirt on the crossbar + a straw brim under the hat.
      const shirt = mesh(g.box, m.red, 0.9, 0.7, 0.15, 0, 1.55, 0);
      const brim = mesh(g.cyl, m.straw, 0.5, 0.5, 0.04, 0, 2.28, 0);
      grp.add(shirt, brim);
      break;
    }
    case 'barn': {
      const wall = mesh(g.box, m.red, 3.4, 2.6, 0.3, 0, 1.3, 0);
      const roof = mesh(g.box, m.redDark, 3.8, 0.25, 1.6, 0, 2.7, 0);
      roof.rotation.x = 0.25;
      const door = mesh(g.box, m.woodDark, 1.1, 1.7, 0.1, 0, 0.85, 0.18);
      grp.add(wall, roof, door);
      // White X brace on the door, a loft window and a weathervane.
      const brace1 = mesh(g.box, m.white, 0.08, 1.5, 0.04, 0, 0.85, 0.24);
      brace1.rotation.z = 0.6;
      const brace2 = mesh(g.box, m.white, 0.08, 1.5, 0.04, 0, 0.85, 0.24);
      brace2.rotation.z = -0.6;
      const win = mesh(g.box, m.dark, 0.5, 0.5, 0.06, 0, 2.1, 0.18);
      const winFrame = mesh(g.box, m.white, 0.6, 0.08, 0.05, 0, 2.38, 0.18);
      const vane = mesh(g.cyl, m.iron, 0.03, 0.03, 0.7, 0, 3.2, 0);
      const arrow = mesh(g.cone, m.iron, 0.08, 0.3, 0.08, 0, 3.55, 0);
      arrow.rotation.z = -Math.PI / 2;
      grp.add(brace1, brace2, win, winFrame, vane, arrow);
      break;
    }
    case 'barrel': {
      const b = mesh(g.cyl, m.wood, 0.5, 0.55, 0.9, 0, 0.45, 0);
      const band = mesh(g.cyl, m.iron, 0.52, 0.52, 0.08, 0, 0.6, 0);
      grp.add(b, band);
      const band2 = mesh(g.cyl, m.iron, 0.52, 0.52, 0.08, 0, 0.25, 0);
      grp.add(band2);
      break;
    }
    case 'table': {
      const top = mesh(g.box, m.wood, 2.2, 0.12, 1.1, 0, 0.95, 0);
      for (const sx of [-0.95, 0.95]) for (const sz of [-0.45, 0.45]) {
        grp.add(mesh(g.box, m.woodDark, 0.1, 0.95, 0.1, sx, 0.48, sz));
      }
      const cloth = mesh(g.box, m.white, 2.3, 0.06, 1.2, 0, 1.03, 0);
      grp.add(top, cloth);
      // Cutting board + knife + a small pot on the table.
      const board = mesh(g.box, m.woodLight, 0.5, 0.04, 0.35, -0.5, 1.08, 0);
      const knife = mesh(g.box, m.iron, 0.3, 0.03, 0.07, -0.5, 1.11, 0.25);
      const smallPot = mesh(g.cyl, m.pot, 0.22, 0.18, 0.25, 0.6, 1.18, 0);
      grp.add(board, knife, smallPot);
      break;
    }
    case 'oven': {
      const body = mesh(g.box, m.oven, 1.5, 1.9, 0.9, 0, 0.95, 0);
      const door = mesh(g.box, m.dark, 1.1, 0.8, 0.08, 0, 0.7, 0.48);
      const knob = mesh(g.cyl, m.iron, 0.09, 0.09, 0.1, 0, 1.45, 0.48);
      knob.rotation.x = Math.PI / 2;
      grp.add(body, door, knob);
      // Glowing window on the door + a chimney pipe on top.
      const win = mesh(g.box, m.flame, 0.7, 0.4, 0.04, 0, 0.7, 0.53);
      const chimney = mesh(g.cyl, m.oven, 0.18, 0.18, 0.8, 0.5, 2.3, 0);
      grp.add(win, chimney);
      break;
    }
    case 'pot': {
      // Hangs from above: an overhead obstacle you must duck under.
      const p = mesh(g.cyl, m.pot, 0.5, 0.42, 0.55, 0, 1.35, 0);
      const hook = mesh(g.cyl, m.iron, 0.05, 0.05, 0.9, 0, 2.1, 0);
      const lid = mesh(g.cyl, m.iron, 0.52, 0.52, 0.06, 0, 1.65, 0);
      grp.add(p, hook, lid);
      // A ladle leaning on the pot rim.
      const ladle = mesh(g.cyl, m.wood, 0.04, 0.04, 0.7, 0.35, 1.5, 0.2);
      ladle.rotation.z = 0.5;
      grp.add(ladle);
      break;
    }
    case 'chair': {
      const seat = mesh(g.box, m.wood, 0.8, 0.1, 0.8, 0, 0.55, 0);
      const back = mesh(g.box, m.wood, 0.8, 0.9, 0.1, 0, 1.05, -0.36);
      for (const sx of [-0.34, 0.34]) for (const sz of [-0.34, 0.34]) {
        grp.add(mesh(g.box, m.woodDark, 0.08, 0.55, 0.08, sx, 0.28, sz));
      }
      grp.add(seat, back);
      break;
    }
    case 'feasttable': {
      const top = mesh(g.box, m.woodDark, 2.6, 0.14, 1.3, 0, 0.95, 0);
      const cloth = mesh(g.box, m.carpet, 2.7, 0.08, 1.4, 0, 1.0, 0);
      for (let i = 0; i < 3; i++) {
        const dish = mesh(g.cyl, m.cream, 0.22, 0.22, 0.08, -0.8 + i * 0.8, 1.1, 0);
        grp.add(dish);
      }
      // A golden roast turkey on a platter in the middle + two goblets.
      const roast = buildProp('roastplatter');
      roast.position.set(0, 1.05, 0);
      roast.scale.set(0.85, 0.85, 0.85);
      grp.add(roast);
      for (const sx of [-0.5, 0.5]) {
        grp.add(mesh(g.cyl, m.gold, 0.09, 0.06, 0.28, sx, 1.2, 0.35));
      }
      for (const sx of [-1.1, 1.1]) for (const sz of [-0.5, 0.5]) {
        grp.add(mesh(g.box, m.wood, 0.12, 0.95, 0.12, sx, 0.48, sz));
      }
      grp.add(top, cloth);
      break;
    }
    case 'candle': {
      const stick = mesh(g.cyl, m.candle, 0.09, 0.09, 0.5, 0, 0.25, 0);
      const flame = mesh(g.cone, m.flame, 0.09, 0.28, 0.09, 0, 0.62, 0);
      grp.add(stick, flame);
      break;
    }
    case 'plate': {
      const p = mesh(g.cyl, m.cream, 0.45, 0.35, 0.1, 0, 0.06, 0);
      const food = mesh(g.sphere, m.pumpkin, 0.22, 0.14, 0.22, 0, 0.16, 0);
      grp.add(p, food);
      break;
    }
    case 'pine': {
      const trunk = mesh(g.cyl, m.trunk, 0.14, 0.18, 1.0, 0, 0.5, 0);
      const c1 = mesh(g.cone, m.pine, 1.0, 1.6, 1.0, 0, 1.6, 0);
      const c2 = mesh(g.cone, m.pine, 0.75, 1.3, 0.75, 0, 2.5, 0);
      const c3 = mesh(g.cone, m.pine, 0.5, 1.0, 0.5, 0, 3.2, 0);
      grp.add(trunk, c1, c2, c3);
      break;
    }
    case 'log': {
      const l = mesh(g.cyl, m.trunk, 0.42, 0.42, 1.6, 0, 0.42, 0);
      l.rotation.z = Math.PI / 2;
      const ring = mesh(g.cyl, m.woodLight, 0.43, 0.43, 0.06, 0.82, 0.42, 0);
      ring.rotation.z = Math.PI / 2;
      grp.add(l, ring);
      break;
    }
    case 'stump': {
      const s = mesh(g.cyl, m.trunk, 0.5, 0.55, 0.8, 0, 0.4, 0);
      const top = mesh(g.cyl, m.woodLight, 0.48, 0.48, 0.06, 0, 0.82, 0);
      grp.add(s, top);
      const mini = mesh(g.sphere, m.mushroom, 0.14, 0.09, 0.14, 0.45, 0.35, 0.2);
      grp.add(mini);
      break;
    }
    case 'rock': {
      const r = mesh(g.sphere, m.rock, 0.6, 0.45, 0.55, 0, 0.3, 0);
      grp.add(r);
      break;
    }
    case 'mushroom': {
      const stem = mesh(g.cyl, m.cream, 0.14, 0.18, 0.4, 0, 0.2, 0);
      const cap = mesh(g.sphere, m.mushroom, 0.4, 0.25, 0.4, 0, 0.45, 0);
      const dot = mesh(g.sphere, m.mushroomDot, 0.08, 0.05, 0.08, 0.15, 0.62, 0.1);
      grp.add(stem, cap, dot);
      const dot2 = mesh(g.sphere, m.mushroomDot, 0.06, 0.04, 0.06, -0.18, 0.6, 0.05);
      const dot3 = mesh(g.sphere, m.mushroomDot, 0.05, 0.04, 0.05, 0.02, 0.66, -0.12);
      grp.add(dot2, dot3);
      break;
    }
    case 'cart': {
      const bed = mesh(g.box, m.wood, 1.6, 0.5, 1.0, 0, 0.7, 0);
      const w1 = mesh(g.cyl, m.woodDark, 0.42, 0.42, 0.1, -0.6, 0.42, 0.55);
      w1.rotation.x = Math.PI / 2;
      const w2 = mesh(g.cyl, m.woodDark, 0.42, 0.42, 0.1, -0.6, 0.42, -0.55);
      w2.rotation.x = Math.PI / 2;
      const hay = mesh(g.sphere, m.straw, 0.7, 0.35, 0.45, 0, 1.1, 0);
      grp.add(bed, w1, w2, hay);
      // Wheels on the far side too, plus a pumpkin in the hay.
      for (const sz of [-0.55, 0.55]) {
        const w3 = mesh(g.cyl, m.woodDark, 0.42, 0.42, 0.1, 0.6, 0.42, sz);
        w3.rotation.x = Math.PI / 2;
        grp.add(w3);
      }
      const cp = mesh(g.sphere, m.pumpkin, 0.3, 0.26, 0.3, 0.3, 1.35, 0);
      grp.add(cp);
      break;
    }
    case 'tree': {
      const trunk = mesh(g.cyl, m.trunk, 0.16, 0.22, 1.4, 0, 0.7, 0);
      const crown = mesh(g.sphere, m.leaf, 1.1, 0.9, 1.1, 0, 2.0, 0);
      grp.add(trunk, crown);
      // Red apples in the crown.
      for (const [ax, ay, az] of [[0.6, 1.9, 0.5], [-0.5, 2.2, 0.4], [0.2, 1.7, -0.6], [-0.7, 1.8, -0.3]]) {
        grp.add(mesh(g.sphere, m.mushroom, 0.09, 0.09, 0.09, ax, ay, az));
      }
      break;
    }
    case 'sunflower': {
      const stem = mesh(g.cyl, m.greenDark, 0.07, 0.09, 1.6, 0, 0.8, 0);
      const leaf1 = mesh(g.flat, m.leaf, 0.4, 0.08, 0.25, 0.2, 0.9, 0);
      leaf1.rotation.z = 0.5;
      const leaf2 = mesh(g.flat, m.leaf, 0.4, 0.08, 0.25, -0.2, 1.1, 0);
      leaf2.rotation.z = -0.5;
      grp.add(stem, leaf1, leaf2);
      const head = new t.Group();
      const face = mesh(g.cyl, m.dark, 0.42, 0.42, 0.1, 0, 0, 0);
      face.rotation.x = Math.PI / 2;
      head.add(face);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const petal = mesh(g.box, m.flowerY, 0.16, 0.3, 0.04, Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0);
        petal.rotation.z = a + Math.PI / 2;
        head.add(petal);
      }
      head.position.set(0, 1.75, 0);
      head.rotation.x = 0.35;
      grp.add(head);
      break;
    }
    case 'well': {
      const base = mesh(g.cyl, m.grey, 0.7, 0.75, 0.8, 0, 0.4, 0);
      const rim = mesh(g.cyl, m.rock, 0.74, 0.74, 0.1, 0, 0.82, 0);
      grp.add(base, rim);
      for (const sx of [-0.65, 0.65]) {
        grp.add(mesh(g.box, m.woodDark, 0.1, 1.2, 0.1, sx, 1.3, 0));
      }
      const roofL = mesh(g.box, m.redDark, 0.9, 0.08, 1.0, -0.35, 2.05, 0);
      roofL.rotation.z = 0.45;
      const roofR = mesh(g.box, m.redDark, 0.9, 0.08, 1.0, 0.35, 2.05, 0);
      roofR.rotation.z = -0.45;
      const crank = mesh(g.cyl, m.wood, 0.05, 0.05, 1.2, 0, 1.7, 0);
      crank.rotation.z = Math.PI / 2;
      grp.add(roofL, roofR, crank);
      break;
    }
    case 'pie': {
      const plate = mesh(g.cyl, m.cream, 0.5, 0.4, 0.08, 0, 0.06, 0);
      const filling = mesh(g.sphere, m.pumpkin, 0.4, 0.16, 0.4, 0, 0.14, 0);
      grp.add(plate, filling);
      for (let i = -1; i <= 1; i++) {
        grp.add(mesh(g.box, m.woodLight, 0.08, 0.03, 0.78, i * 0.22, 0.22, 0));
        grp.add(mesh(g.box, m.woodLight, 0.78, 0.03, 0.08, 0, 0.22, i * 0.22));
      }
      break;
    }
    case 'kettle': {
      const body = mesh(g.sphere, m.iron, 0.4, 0.32, 0.4, 0, 0.32, 0);
      const spout = mesh(g.cyl, m.iron, 0.05, 0.08, 0.5, 0.42, 0.45, 0);
      spout.rotation.z = -0.8;
      const knob = mesh(g.sphere, m.woodDark, 0.07, 0.07, 0.07, 0, 0.68, 0);
      grp.add(body, spout, knob);
      break;
    }
    case 'roastplatter': {
      const platter = mesh(g.cyl, m.cream, 0.85, 0.7, 0.1, 0, 0.06, 0);
      platter.scale.set(1, 1, 0.7);
      const bird = mesh(g.sphere, m.roast, 0.5, 0.34, 0.42, 0, 0.3, 0);
      const leg1 = mesh(g.cyl, m.roast, 0.07, 0.07, 0.4, -0.45, 0.28, 0.15);
      leg1.rotation.z = 0.9;
      const leg2 = mesh(g.cyl, m.roast, 0.07, 0.07, 0.4, -0.45, 0.28, -0.15);
      leg2.rotation.z = 0.9;
      const sprig = mesh(g.cone, m.leaf, 0.12, 0.3, 0.12, 0.3, 0.35, 0.2);
      sprig.rotation.z = -0.6;
      grp.add(platter, bird, leg1, leg2, sprig);
      break;
    }
    case 'candlestick': {
      const base = mesh(g.cyl, m.gold, 0.22, 0.26, 0.06, 0, 0.03, 0);
      const stick = mesh(g.cyl, m.candle, 0.07, 0.07, 0.9, 0, 0.5, 0);
      const flame = mesh(g.cone, m.flame, 0.08, 0.26, 0.08, 0, 1.05, 0);
      grp.add(base, stick, flame);
      break;
    }
    case 'deadtree': {
      const trunk = mesh(g.cyl, m.trunk, 0.14, 0.22, 2.2, 0, 1.1, 0);
      grp.add(trunk);
      const branches = [[-0.5, 1.9, 0.5], [0.45, 2.2, -0.6], [-0.35, 2.5, -0.4], [0.3, 1.6, 0.7]];
      for (const [bx, by, rz] of branches) {
        const br = mesh(g.cyl, m.trunk, 0.04, 0.06, 0.9, bx, by, 0);
        br.rotation.z = rz;
        grp.add(br);
      }
      break;
    }
    case 'glowshroom': {
      const stem = mesh(g.cyl, m.cream, 0.16, 0.2, 0.5, 0, 0.25, 0);
      const cap = mesh(g.sphere, m.mushroom, 0.5, 0.3, 0.5, 0, 0.55, 0);
      grp.add(stem, cap);
      for (const [dx, dy, dz] of [[0.2, 0.72, 0.12], [-0.15, 0.78, -0.1], [0.05, 0.82, -0.18]]) {
        grp.add(mesh(g.sphere, m.glow, 0.07, 0.05, 0.07, dx, dy, dz));
      }
      const cap2 = mesh(g.sphere, m.mushroom, 0.28, 0.18, 0.28, 0.45, 0.3, 0.15);
      const stem2 = mesh(g.cyl, m.cream, 0.09, 0.11, 0.28, 0.45, 0.14, 0.15);
      grp.add(cap2, stem2);
      break;
    }
    case 'flower': {
      for (let i = -1; i <= 1; i++) {
        const stem = mesh(g.cyl, m.greenDark, 0.03, 0.03, 0.7, i * 0.22, 0.35, 0);
        const head = mesh(g.sphere, i === 0 ? m.flowerPink : i < 0 ? m.flowerY : m.feather, 0.11, 0.11, 0.11, i * 0.22, 0.75, 0);
        grp.add(stem, head);
      }
      break;
    }
    default:
      grp.add(mesh(g.box, m.wood, 1, 1, 1, 0, 0.5, 0));
  }
  return grp;
}

// Size class drives the collision rule: low = jump over, tall = switch lane,
// over = duck under.
export const SIZE_OF = {
  fence: 'low', crate: 'low', pumpkin: 'low', log: 'low', plate: 'low', mushroom: 'low',
  bale: 'tall', cornwall: 'tall', scarecrow: 'tall', barn: 'tall', barrel: 'tall',
  table: 'tall', oven: 'tall', chair: 'tall', feasttable: 'tall', pine: 'tall',
  stump: 'tall', rock: 'tall', cart: 'tall', tree: 'tall',
  pot: 'over', candle: 'low',
};

// A scrolling ground texture, painted on a canvas per leg: checkerboard
// tiles for the kitchen, planks for the feast hall, dirt + straw for the
// farm legs, leaf-speckled grass for the wildwood. The texture offset
// scrolls with the player distance, so the floor itself moves underfoot.
function groundTexture(leg, rng) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const x = c.getContext('2d');
  // A second, fixed-seed RNG for the extra detail speckles: the main rng
  // stream must stay untouched so the seeded obstacle layout never changes.
  const qr = mulberry32(0x5eed);
  const tile = (cx, cy, s, col) => { x.fillStyle = col; x.fillRect(cx, cy, s, s); };
  if (leg.indoor && leg.name === 'FARMHOUSE KITCHEN') {
    // Checkerboard: cream + terracotta tiles.
    const s = 64;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      tile(i * s, j * s, s, (i + j) % 2 === 0 ? '#d8cfc0' : '#8a4a3a');
    }
    x.fillStyle = 'rgba(0,0,0,0.08)';
    for (let i = 0; i < 200; i++) x.fillRect(rng() * 256, rng() * 256, 2, 2);
    // Dark grout lines between the tiles.
    x.strokeStyle = 'rgba(60,40,25,0.5)';
    x.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, 256); x.stroke();
      x.beginPath(); x.moveTo(0, i * 64); x.lineTo(256, i * 64); x.stroke();
    }
  } else if (leg.indoor) {
    // Feast hall: dark wood planks.
    x.fillStyle = '#6b3a22';
    x.fillRect(0, 0, 256, 256);
    for (let j = 0; j < 8; j++) {
      x.fillStyle = j % 2 === 0 ? '#7a452a' : '#5e3018';
      x.fillRect(0, j * 32, 256, 30);
      x.fillStyle = 'rgba(0,0,0,0.35)';
      x.fillRect(0, j * 32 + 30, 256, 2);
    }
    x.fillStyle = 'rgba(255,220,150,0.12)';
    for (let i = 0; i < 40; i++) x.fillRect(rng() * 256, rng() * 256, 3, 1);
  } else if (leg.night) {
    // Wildwood: dark grass with fallen leaves.
    x.fillStyle = '#2c4630';
    x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 260; i++) {
      x.fillStyle = ['#243a28', '#3a5a34', '#8a6b3f', '#b8933f'][Math.floor(rng() * 4)];
      const r = 5 + rng() * 7;
      x.beginPath(); x.arc(rng() * 256, rng() * 256, r, 0, Math.PI * 2); x.fill();
    }
    // Pale glow specks on the forest floor, like fallen firefly light.
    for (let i = 0; i < 30; i++) {
      x.fillStyle = 'rgba(159,232,255,0.75)';
      x.beginPath(); x.arc(qr() * 256, qr() * 256, 1.5 + qr() * 2, 0, Math.PI * 2); x.fill();
    }
  } else {
    // Farm legs: packed dirt with straw flecks and grass tufts.
    x.fillStyle = '#a9804f';
    x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 300; i++) {
      x.fillStyle = ['#8a6b3f', '#c9a86a', '#7fae4e', '#6d9c42'][Math.floor(rng() * 4)];
      x.fillRect(rng() * 256, rng() * 256, 2 + rng() * 3, 2 + rng() * 3);
    }
    // Bigger dirt patches + tiny wildflowers so the dirt reads at distance.
    for (let i = 0; i < 10; i++) {
      x.fillStyle = ['#6e4a2c', '#8a6b3f'][i % 2];
      x.beginPath(); x.ellipse(qr() * 256, qr() * 256, 20 + qr() * 30, 12 + qr() * 18, 0, 0, Math.PI * 2); x.fill();
    }
    for (let i = 0; i < 40; i++) {
      x.fillStyle = ['#f2d06b', '#ffffff', '#f28bb8'][Math.floor(qr() * 3)];
      x.fillRect(qr() * 256, qr() * 256, 3, 3);
    }
  }
  const TH = T();
  const tex = new TH.CanvasTexture(c);
  tex.wrapS = tex.wrapT = TH.RepeatWrapping;
  return tex;
}

export function createWorld(rng) {
  const t = T();
  const group = new t.Group();
  let ground = null;
  let groundTex = null;
  let stripTex = null;
  let entities = [];
  let scenery = [];
  let carpet = null;
  let carpetTrims = [];

  function clearGroup(list) {
    for (const o of list) group.remove(o);
    list.length = 0;
  }

  function buildGround(leg) {
    if (ground) {
      group.remove(ground);
      if (groundTex) groundTex.dispose();
      if (stripTex) stripTex.dispose();
    }
    if (carpet) { group.remove(carpet); carpet = null; }
    for (const tr of carpetTrims) group.remove(tr);
    carpetTrims = [];
    groundTex = groundTexture(leg, rng);
    groundTex.repeat.set(11, 60);
    const g = new t.Mesh(
      new t.PlaneGeometry(46, 240),
      new t.MeshLambertMaterial({ color: leg.ground, map: groundTex }),
    );
    g.rotation.x = -Math.PI / 2;
    g.position.set(0, 0, -95);
    g.receiveShadow = true;
    ground = g;
    group.add(g);
    // Centre track strip: darker packed dirt, its own scrolling texture.
    stripTex = groundTexture(leg, rng);
    stripTex.repeat.set(2, 60);
    const strip = new t.Mesh(
      new t.PlaneGeometry(7.4, 240),
      new t.MeshLambertMaterial({ color: leg.dirt, map: stripTex }),
    );
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(0, 0.01, -95);
    strip.receiveShadow = true;
    ground.add(strip);
    // Feast hall: a red carpet runner down the middle of the track.
    if (leg.name === 'FEAST HALL') {
      carpet = new t.Mesh(
        new t.PlaneGeometry(3.4, 240),
        new t.MeshLambertMaterial({ color: 0x8a2f22 }),
      );
      carpet.rotation.x = -Math.PI / 2;
      carpet.position.set(0, 0.02, -95);
      carpet.receiveShadow = true;
      group.add(carpet);
      // Gold trim lines on the carpet edges.
      for (const sx of [-1.7, 1.7]) {
        const trim = new t.Mesh(
          new t.PlaneGeometry(0.18, 240),
          new t.MeshLambertMaterial({ color: 0xd8a83c }),
        );
        trim.rotation.x = -Math.PI / 2;
        trim.position.set(sx, 0.03, -95);
        group.add(trim);
        carpetTrims.push(trim);
      }
    }
  }

  // Scrolling scenery: side props, fence lines and ground tufts, each with
  // an `at` distance. They recycle ahead when the player passes them, so the
  // world visibly streams past instead of sitting frozen.
  function buildScenery(legIdx) {
    clearGroup(scenery);
    const leg = LEGS[legIdx];
    const start = legIdx * LEG_LENGTH;
    const kinds = leg.props;
    const outdoor = !leg.indoor;
    for (let d = start - 10; d < start + LEG_LENGTH + 135; d += 11) {
      for (const side of [-1, 1]) {
        if (rng() < 0.25) continue;
        const kind = pick(rng, kinds);
        const p = buildProp(kind);
        const x = side * range(rng, 6.5, 13);
        p.position.set(x, 0, 0);
        const s = range(rng, 0.8, 1.5);
        p.scale.set(s, s, s);
        p.rotation.y = range(rng, 0, Math.PI * 2);
        p.visible = false;
        group.add(p);
        scenery.push({ mesh: p, at: d, side, kind, baseX: x, baseS: s });
      }
    }
    // Fence line along both track edges on the outdoor legs.
    if (outdoor) {
      for (let d = start - 8; d < start + LEG_LENGTH + 135; d += 7.4) {
        for (const side of [-1, 1]) {
          const f = buildProp('fence');
          f.rotation.y = Math.PI / 2;
          f.position.set(side * 4.6, 0, 0);
          f.visible = false;
          group.add(f);
          scenery.push({ mesh: f, at: d, side, kind: 'fence', baseX: side * 4.6, baseS: 1 });
        }
      }
    }
    // Ground tufts near the track (grass, leaves, mushrooms by leg).
    const tuftKind = leg.night ? 'mushroom' : leg.indoor ? 'plate' : 'pumpkin';
    for (let d = start; d < start + LEG_LENGTH + 135; d += 17) {
      const side = rng() < 0.5 ? -1 : 1;
      const p = buildProp(tuftKind);
      const x = side * range(rng, 3.6, 5.2);
      p.scale.set(0.45, 0.45, 0.45);
      p.position.set(x, 0, 0);
      p.visible = false;
      group.add(p);
      scenery.push({ mesh: p, at: d, side, kind: 'tuft', baseX: x, baseS: 0.45 });
    }
  }

  // Generate one leg's rows. Boss legs keep their last 40 m clear for the boss.
  function generateLeg(legIdx, bossLeg) {
    const leg = LEGS[legIdx];
    const start = legIdx * LEG_LENGTH;
    const end = start + LEG_LENGTH;
    const stopAt = bossLeg ? end - 60 : end - 8;
    const rows = [];
    let d = start + 14;
    let hayAt = start + range(rng, 90, 130);
    let shieldAt = start + range(rng, 150, 210);
    const kinds = leg.props.filter((k) => SIZE_OF[k]);
    while (d < stopAt) {
      const roll = rng();
      if (roll < 0.62) {
        // Obstacle row: 1-2 lanes, never all tall.
        const lanes = shuffle(rng, [0, 1, 2]);
        const nObs = rng() < 0.55 ? 1 : 2;
        const tallLanes = [];
        for (let i = 0; i < nObs; i++) {
          const kind = pick(rng, kinds);
          const size = SIZE_OF[kind];
          if (size === 'tall' && tallLanes.length >= 1) continue;
          if (size === 'tall') tallLanes.push(lanes[i]);
          rows.push({ type: 'obstacle', lane: lanes[i], at: d, kind, size });
        }
        // Risk/reward: a golden corn line behind the row, on the hardest lane.
        if (rng() < 0.3) {
          const gl = tallLanes.length ? tallLanes[0] : lanes[0];
          for (let k = 0; k < 4; k++) rows.push({ type: 'pickup', lane: gl, at: d + 3 + k * 1.6, kind: 'gold' });
        }
      } else if (roll < 0.88) {
        // Corn line in one lane.
        const lane = Math.floor(rng() * 3);
        const golden = rng() < 0.18;
        for (let k = 0; k < 5; k++) {
          rows.push({ type: 'pickup', lane, at: d + k * 1.8, kind: golden ? 'gold' : 'corn' });
        }
      }
      d += range(rng, 15, 21) - legIdx * 0.7;
    }
    // Haystacks + a shield, at fixed spots per leg.
    rows.push({ type: 'haystack', lane: Math.floor(rng() * 3), at: hayAt });
    if (legIdx < 5) rows.push({ type: 'haystack', lane: Math.floor(rng() * 3), at: Math.min(hayAt + range(rng, 90, 120), end - 10) });
    rows.push({ type: 'pickup', lane: Math.floor(rng() * 3), at: shieldAt, kind: 'shield' });
    rows.sort((a, b) => a.at - b.at);
    return rows;
  }

  function makeEntityMesh(row) {
    const g = geo();
    const m = mat();
    if (row.type === 'obstacle') return buildProp(row.kind);
    if (row.type === 'haystack') {
      const grp = new t.Group();
      const h = mesh(g.cone, m.straw, 1.1, 1.1, 1.1, 0, 0.55, 0);
      const h2 = mesh(g.cone, m.strawDark, 0.8, 0.8, 0.8, 0.2, 0.4, 0.1);
      grp.add(h, h2);
      return grp;
    }
    if (row.kind === 'corn' || row.kind === 'gold') {
      const grp = new t.Group();
      const cob = mesh(g.cyl, row.kind === 'gold' ? m.cornGold : m.corn, 0.16, 0.16, 0.62, 0, 0.85, 0);
      cob.rotation.z = 0.5;
      const leaf = mesh(g.cone, m.leaf, 0.2, 0.4, 0.2, 0.12, 0.6, 0);
      leaf.rotation.z = -0.8;
      grp.add(cob, leaf);
      return grp;
    }
    // shield: a floating white feather
    const grp = new t.Group();
    const f = mesh(g.cone, m.feather, 0.22, 0.7, 0.08, 0, 1.0, 0);
    f.rotation.z = 0.4;
    grp.add(f);
    return grp;
  }

  function loadLeg(legIdx, bossLeg) {
    const leg = LEGS[legIdx];
    clearGroup(entities);
    buildGround(leg);
    buildScenery(legIdx);
    const rows = generateLeg(legIdx, bossLeg);
    for (const row of rows) {
      const meshObj = makeEntityMesh(row);
      meshObj.position.set(LANES[row.lane], 0, 0);
      meshObj.visible = false;
      group.add(meshObj);
      entities.push({ ...row, mesh: meshObj, taken: false, passed: false });
    }
  }

  // Place entities for the current player distance. Returns the entity list.
  function update(playerDist) {
    // Scroll the ground textures so the floor streams underfoot.
    if (groundTex) groundTex.offset.y = ((playerDist / 240) * 60) % 1;
    if (stripTex) stripTex.offset.y = ((playerDist / 240) * 60) % 1;
    // Scroll the scenery; recycle anything that falls behind the camera.
    for (const s of scenery) {
      let z = playerDist - s.at;
      if (z > 10) {
        s.at += 260;
        z = playerDist - s.at;
        if (s.kind !== 'fence' && s.kind !== 'tuft') {
          s.baseX = s.side * range(rng, 6.5, 13);
          const ns = range(rng, 0.8, 1.5);
          s.mesh.scale.set(ns, ns, ns);
          s.mesh.rotation.y = range(rng, 0, Math.PI * 2);
        }
        s.mesh.position.x = s.baseX;
      }
      if (z < -135 || z > 10) {
        s.mesh.visible = false;
        continue;
      }
      s.mesh.visible = true;
      s.mesh.position.z = z;
    }
    for (const e of entities) {
      if (e.taken) { e.mesh.visible = false; continue; }
      const z = playerDist - e.at;
      if (z > 10 || z < -135) {
        e.mesh.visible = false;
        continue;
      }
      e.mesh.visible = true;
      e.mesh.position.z = z;
      // Gentle bob for pickups so they read as collectibles.
      if (e.type === 'pickup') {
        e.mesh.position.y = 0.15 + Math.sin((playerDist + e.at) * 2.4) * 0.12;
        e.mesh.rotation.y += 0.03;
      }
    }
    return entities;
  }

  function removeEntity(e) {
    group.remove(e.mesh);
    const i = entities.indexOf(e);
    if (i >= 0) entities.splice(i, 1);
  }

  return { group, loadLeg, update, removeEntity, get entities() { return entities; } };
}
