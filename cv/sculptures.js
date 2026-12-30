import * as T from './vendor/three.js';
import { tau, vec, group, mesh, paint, oval, disc, box, ring, tube, turned, batch } from './shapes.js';

const red = paint(0xd61e0c, .23, .07);
const lacquer = paint(0xf82911, .26, .12);
const seam = paint(0x71110c, .35, .15);
const brass = paint(0xe4aa51, .25, .79);
const gold = paint(0xffcc79, .22, .76);
const bronze = paint(0x785027, .37, .88);
const ceramic = paint(0xfdf9e7, .27, .08);

function earpiece(handset, side) {
  const part = group(handset, side * 1.53, -.19, 0);
  part.rotation.z = -side * .24;
  turned(part, red, [[0, -.32], [.43, -.32], [.47, -.27], [.45, -.22], [.365, -.12],
    [.33, .02], [.32, .26], [.303, .35], [.25, .41], [.15, .452], [0, .46]]);
  turned(part, lacquer, [[0, -.485], [.25, -.475], [.435, -.445], [.492, -.402],
    [.5, -.328], [.472, -.283], [.445, -.28], [0, -.28]]);
  for (const [radius, y, thickness, mat] of [[.465, -.281, .012, seam],
    [.487, -.374, .016, red], [.337, -.461, .009, red]]) {
    ring(part, mat, 0, y, 0, radius, thickness).rotation.x = tau / 4;
  }
  for (const [radius, count] of [[0, 1], [.108, 6], [.215, 12]]) {
    for (let n = 0; n < count; n++) {
      const t = n * tau / count;
      disc(part, seam, Math.cos(t) * radius, -.487 + radius * .04,
        Math.sin(t) * radius, .033, .009, 10);
    }
  }
  batch(part);
}

export function receiver(parent) {
  const handset = group(parent);
  // Loft a gently bowed receiver with a flatter grip than its two ends.
  const positions = [], indices = [];
  const rings = 64, segments = 32;
  for (let i = 0; i <= rings; i++) {
    const u = i * 2 / rings - 1;
    const k = Math.pow(u, 4);
    for (let j = 0; j < segments; j++) {
      const theta = j * tau / segments;
      const soft = a => Math.sign(a) * Math.pow(Math.abs(a), .7);
      positions.push(u * 1.53, .45 - .46 * u * u + (.153 + .116 * k) * soft(Math.cos(theta)),
        (.217 + .088 * k) * soft(Math.sin(theta)));
      if (i === rings) continue;
      const a = i * segments + j, b = i * segments + (j + 1) % segments;
      indices.push(a, b, a + segments, b, b + segments, a + segments);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  mesh(handset, geo, red);
  earpiece(handset, -1);
  earpiece(handset, 1);
  return handset;
}

export function telephone(parent) {
  const handset = receiver(parent);
  handset.position.y = 2.92;
  handset.rotation.order = 'YZX';
  handset.rotation.set(-.59, -.29, .68);
  handset.updateMatrix();
  const plug = vec(-1.78, -.13, 0).applyMatrix4(handset.matrix);
  const path = new T.CatmullRomCurve3([
    plug, vec(-1.61, 1.51, .27), vec(-1.59, .93, .3), vec(-1.1, .77, .35),
    vec(-.23, 1.03, .15), vec(.48, 1.46, 0), vec(.96, 1.26, -.11),
    vec(.78, .81, .02), vec(.24, .68, .47), vec(.18, .72, .97), vec(.86, .71, 1.06)
  ]);
  const turns = 37, steps = turns * 12;
  const frame = path.computeFrenetFrames(steps, false);
  const coil = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, angle = tau * turns * t;
    const p = path.getPointAt(t);
    const r = .085 * Math.min(1, t * 21, (1 - t) * 17);
    p.addScaledVector(frame.normals[i], Math.cos(angle) * r);
    p.addScaledVector(frame.binormals[i], Math.sin(angle) * r);
    coil.push(p.toArray());
  }
  tube(parent, red, coil, .034, steps, 8);
  const jack = group(parent, .86, .71, 1.06);
  jack.rotation.z = -tau / 4;
  disc(jack, seam, 0, .04, 0, .062, .16);
  disc(jack, brass, 0, .19, 0, .035, .16);
  return t => { parent.rotation.y = Math.sin(t * .41) * .19; };
}

export function knot(parent) {
  const sculpture = group(parent, 0, 2.44, 0);
  // A (2,3) trefoil with a continuous enamel surface and fine inlaid meridians.
  const cobalt = paint(0x113cd6, .24, .29);
  const glaze = paint(0x477aff, .19, .3);
  const points = [];
  for (let i = 0; i < 180; i++) {
    const a = tau * i / 180;
    points.push(vec(Math.sin(a) + 2 * Math.sin(2*a),
      Math.cos(a) - 2 * Math.cos(2*a), -1.35 * Math.sin(3*a)).multiplyScalar(.543));
  }
  const path = new T.CatmullRomCurve3(points, true);
  mesh(sculpture, new T.TubeGeometry(path, 280, .341, 32, true), cobalt);
  const rings = group(sculpture);
  for (let i = 0; i < 45; i++) {
    const t = i / 45;
    const point = path.getPointAt(t);
    const line = ring(rings, i % 15 === 0 ? ceramic : glaze, ...point.toArray(), .341,
      i % 15 === 0 ? .013 : .0035, 40);
    line.quaternion.setFromUnitVectors(vec(0, 0, 1), path.getTangentAt(t));
  }
  batch(rings);
  return t => {
    sculpture.rotation.set(.16 + Math.sin(.33 * t) * .17, .42 + Math.sin(.33 * t) * .49, .96);
    sculpture.position.y = 2.56 + Math.sin(t * .9) * .065;
  };
}

function needle(parent, mat, length) {
  const shard = new T.OctahedronGeometry(1);
  // Stretch just the tip, retaining the bevel at the pivot.
  const verts = shard.getAttribute('position');
  for (let i = 0; i < verts.count; i++) {
    verts.setXYZ(i, verts.getX(i) * .27, verts.getY(i) > 0 ? length : 0, verts.getZ(i) * .155);
  }
  shard.computeVertexNormals();
  mesh(parent, shard, mat);
}

export function compass(parent) {
  const globe = group(parent, 0, 2.53, 0);
  globe.rotation.set(.17, -.28, -.41);
  const ticks = group(globe);
  for (let i = 0; i < 120; i++) {
    const a = tau * i / 120, major = i % 10 === 0;
    const length = major ? .18 : i % 5 === 0 ? .11 : .065;
    const radius = 1.67 - length / 2;
    box(ticks, major ? bronze : brass, radius * Math.sin(a), radius * Math.cos(a), .018,
      major ? .043 : .017, length, .055).rotation.z = -a;
  }
  batch(ticks);
  ring(globe, brass, 0, 0, 0, 1.73, .098, 136);
  ring(globe, gold, 0, 0, .02, 1.49, .021, 112);
  const meridian = group(globe);
  for (const [r, w, offset] of [[1.576, .061, 0], [1.435, .038, 1.32], [1.539, .017, .11]]) {
    ring(meridian, brass, 0, 0, 0, r, w, 128).rotation.y = offset;
  }
  const equator = group(globe);
  equator.rotation.x = 1.17;
  for (const y of [-.067, .067]) ring(equator, gold, 0, 0, y, 1.65, .025, 120);
  const band = mesh(equator, new T.CylinderGeometry(1.65, 1.65, .13, 104, 1, true), brass.clone());
  band.rotation.x = tau / 4;
  band.material.side = T.DoubleSide;
  disc(globe, bronze, 0, 0, 0, .033, 3.91);
  for (const sign of [-1, 1]) oval(globe, gold, 0, sign * 1.865, 0, .118, .145, .118);
  const bearing = group(globe);
  needle(bearing, lacquer, 1.43);
  const south = group(bearing);
  south.rotation.z = Math.PI;
  needle(south, gold, 1.43);
  oval(bearing, bronze, 0, 0, 0, .248);
  oval(bearing, gold, 0, 0, .093, .189);
  ring(bearing, brass, 0, 0, 0, .42, .022);
  return t => {
    meridian.rotation.y = 1.04 + Math.sin(t * .53) * .65;
    bearing.rotation.z = -.26 + Math.sin(t * .61) * .18;
    globe.position.y = 2.6 + Math.sin(t * .86) * .05;
  };
}

export function plane(parent) {
  const craft = group(parent, 0, 2.35, 0);
  const paper = paint(0xffa725, .56, .12);
  const fold = paint(0xcb4415, .47, .11);
  paper.side = fold.side = T.DoubleSide;
  for (const side of [-1, 1]) {
    const tip = [2.26, .32, 0], base = [-1.4, -.19, 0];
    const corners = [[-1.6, .13, 1.45 * side], [-.91, .04, .142 * side], [-1.5, -.42, .01 * side], base];
    for (let i = 0; i < 3; i++) {
      const face = new T.BufferGeometry();
      face.setAttribute('position', new T.Float32BufferAttribute([...tip, ...corners[i], ...corners[i+1]], 3));
      face.computeVertexNormals();
      mesh(craft, face, i === 0 ? paper : fold);
    }
  }
  const trail = new T.CatmullRomCurve3([
    vec(.94, .72, .54), vec(.5, .87, .92), vec(-.76, 1.45, .56), vec(-.87, .89, -.03),
    vec(.09, 1.05, -.17), vec(.66, 1.65, .37), vec(-.29, 1.86, .66), vec(-1.18, 1.99, .42)
  ]);
  for (let i = 0; i < 36; i++) {
    const p = trail.getPointAt(i / 36);
    oval(parent, brass, ...p.toArray(), .04);
  }
  batch(parent);
  return t => {
    craft.rotation.set(.51, .46, .38 + .06 * Math.sin(t * .8));
    craft.position.y = 2.63 + Math.sin(.9 * t) * .17;
  };
}

export function house(parent) {
  const teal = paint(0x07877c, .38, .25);
  const mint = paint(0x8dd6ba, .4, .11);
  const dark = paint(0x0b443d, .39, .1);
  const base = group(parent, 0, .627, 0);
  box(base, ceramic, 0, 0, 0, 2.53, .11, 2.17);
  for (const x of [-1.13, .32, 1.13]) box(base, teal, x, .065, 0, .042, .025, 1.86);
  for (const z of [-.927, .927]) box(base, teal, 0, .065, z, 2.3, .025, .04);
  box(base, teal, -.396, .065, -.064, 1.44, .025, .035);
  batch(base);
  const facade = group(parent, 0, 2.23, 0);
  box(facade, teal, 0, -.75, 0, 2.22, .13, 1.9, .04);
  box(facade, mint, 0, 0, 0, 2.05, 1.24, 1.72, .04);
  for (const s of [-1, 1]) {
    box(facade, dark, s * .64, .053, .865, .41, .5, .025);
    box(facade, ceramic, s * .64, .053, .883, .035, .51, .025);
    box(facade, ceramic, s * .64, .053, .884, .41, .035, .025);
    box(facade, dark, s * 1.03, .053, 0, .03, .47, 1.14);
    box(facade, ceramic, s * 1.05, .053, 0, .04, .48, .04);
  }
  box(facade, teal, 0, -.18, .87, .43, .9, .055, .016);
  oval(facade, brass, .13, -.19, .912, .034);
  batch(facade);
  const roof = group(parent, 0, 3.4, 0);
  for (const s of [-1, 1]) {
    box(roof, teal, s * .6, 0, 0, 1.56, .16, 2.03, .021).rotation.z = -s * .66;
  }
  box(roof, dark, -.63, .3, -.49, .32, .74, .3);
  batch(roof);
  return t => {
    facade.position.y = 2.09 + Math.sin(.8 * t) * .083;
    roof.position.y = 3.44 + Math.sin(.8 * t) * .17;
    parent.rotation.y = -.64 + Math.sin(.47 * t) * .29;
  };
}


// Project a rotating four-dimensional cube around a small exoplanet.
export function tesseract(parent) {
  const centre = group(parent, 0, 2.56, 0);
  const orbit = group(centre);
  const night = paint(0x30214f, .29, .45);
  const frame = paint(0x524373, .31, .54);
  oval(centre, night, 0, 0, 0, .574);
  ring(orbit, gold, 0, 0, 0, .81, .015);
  ring(orbit, brass, 0, 0, 0, .916, .015);
  oval(orbit, ceramic, .81, 0, 0, .116);
  const vertices = [];
  const edges = [];
  const axis = vec(0, 1, 0);
  const delta = vec();
  for (let i = 0; i < 16; i++) {
    vertices.push(oval(centre, gold, 0, 0, 0, .096));
    for (let bit = 1; bit < 16; bit *= 2) {
      if (i & bit) edges.push({ i, j: i ^ bit,
        line: disc(centre, bit === 8 ? gold : frame, 0, 0, 0, .03, 1, 10) });
    }
  }
  return t => {
    const a = .44 * t + .13;
    for (let i = 0; i < vertices.length; i++) {
      const [x, y, z, w] = [1, 2, 4, 8].map(bit => i & bit ? 1 : -1);
      const scale = 2.48 / (3.32 - x * Math.sin(a) - w * Math.cos(a));
      vertices[i].position.set(x * Math.cos(a) - w * Math.sin(a), y, z).multiplyScalar(scale);
    }
    for (const { i, j, line } of edges) {
      const p = vertices[i].position, q = vertices[j].position;
      delta.subVectors(q, p);
      line.position.lerpVectors(p, q, .5);
      line.scale.y = delta.length();
      line.quaternion.setFromUnitVectors(axis, delta.normalize());
    }
    orbit.rotation.set(1.15, -.4, t * .9);
    centre.rotation.set(.28, t * .14 + .42, -.14);
  };
}
