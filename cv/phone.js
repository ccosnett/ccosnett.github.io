import * as T from './vendor/three.js';
import { vec, group, mesh, paint, box, disc, shade, ring, tube, turned, batch, tau } from './shapes.js';
import { receiver } from './sculptures.js';

const red = paint(0xe31b0b, .23, .12);
const enamel = paint(0xff341a, .27, .13);
const dark = paint(0x261e1d, .42, .16);
const rim = paint(0x872114, .34, .18);
const brass = paint(0xf4bc52, .31, .75);
const ivory = paint(0xfff7df, .46);
const plaster = paint(0xf8f8f6, .66);
const chrome = paint(0x8c9395, .28, .55);

function rotaryDial(base) {
  const dial = group(base, 0, .266, .065);
  dial.rotation.x = .55;
  disc(dial, rim, 0, 0, 0, .18, .032);
  disc(dial, brass, 0, .019, 0, .172, .017);
  disc(dial, dark, 0, .03, 0, .157, .014);
  disc(dial, ivory, 0, .037, 0, .149, .008);
  for (let i = 0; i < 10; i++) {
    const a = i * .518 - .68;
    disc(dial, dark, .115 * Math.cos(a), .042, -.115 * Math.sin(a), .021, .004, 20);
  }
  disc(dial, rim, 0, .044, 0, .079, .008);
  disc(dial, brass, 0, .05, 0, .067, .009);
  disc(dial, ivory, 0, .056, 0, .054, .007);
  ring(dial, brass, 0, .061, 0, .046, .0014, 36).rotation.x = tau / 4;
  box(dial, brass, .046, .054, .133, .023, .017, .081, .006).rotation.y = .32;
  batch(dial);
}

function deskPhone(parent) {
  const body = group(parent, 0, .97, 0);
  body.rotation.y = -.36;
  box(body, dark, 0, .023, 0, .644, .045, .512, .02);
  box(body, red, 0, .091, 0, .69, .14, .55, .058);
  box(body, red, 0, .214, -.166, .583, .276, .194, .048);
  box(body, red, 0, .167, .055, .581, .175, .428, .047).rotation.x = .55;
  for (const sign of [-1, 1]) {
    box(body, enamel, sign * .214, .389, -.144, .072, .126, .165, .023);
    box(body, rim, sign * .21, .453, -.144, .058, .017, .124, .008);
  }
  rotaryDial(body);
  // Pivot at the cable socket so the curly cord stays connected on pickup.
  const hinge = group(body, -.375, .508, -.14);
  const handset = receiver(hinge);
  handset.position.set(.375, .026, 0);
  handset.scale.setScalar(.212);
  const path = new T.CatmullRomCurve3([
    vec(-.375, .508, -.14), vec(-.471, .429, -.092), vec(-.494, .188, .049),
    vec(-.462, .044, .178), vec(-.406, .039, .232), vec(-.364, .057, .157), vec(-.339, .101, .088)
  ]);
  const steps = 156;
  const frame = path.computeFrenetFrames(steps, false);
  const coil = [];
  for (let i = 0; i <= steps; i++) {
    const p = path.getPointAt(i / steps);
    const a = tau * 19 * i / steps;
    const r = .024 * Math.min(1, i / 10, (steps - i) / 10);
    coil.push(p.addScaledVector(frame.normals[i], Math.cos(a) * r)
      .addScaledVector(frame.binormals[i], Math.sin(a) * r).toArray());
  }
  tube(body, rim, coil, .011, steps, 7);
  batch(body);
  return hinge;
}

function waypoint(parent) {
  const shape = new T.Shape();
  shape.moveTo(0, 0);
  for (const [x, y] of [[.33, .35], [.128, .35], [.128, .72],
    [-.128, .72], [-.128, .35], [-.33, .35], [0, 0]]) shape.lineTo(x, y);
  const geometry = new T.ExtrudeGeometry(shape, {
    depth: .11, bevelSize: .022, bevelThickness: .022, bevelSegments: 3
  });
  const face = paint(0xffcf11, .34);
  face.emissive.setHex(0x885900);
  const arrow = mesh(parent, geometry, [face, paint(0xf58a06, .4)], 0, 1.77, 0);
  arrow.castShadow = arrow.receiveShadow = false;
  return arrow;
}

export function phoneStation(scene, label) {
  const base = group(scene);
  const stand = group(base);
  const platform = { position: base.position, radius: 1.28, height: .09 };
  const { radius, height } = platform;
  // The walker can step onto the white dais, right up to the narrow column.
  turned(stand, plaster, [[0, .01], [radius - .02, .01], [radius, .028],
    [radius, height - .018], [radius - .018, height], [0, height]], 96);
  ring(stand, brass, 0, height, 0, radius - .05, .016).rotation.x = tau / 4;
  shade(base, 0, .008, 0, 3.8, 3.8, .36);
  turned(stand, plaster, [[0, .123], [.515, .123], [.534, .138], [.534, .945],
    [.531, .959], [.519, .97], [0, .97]], 88);
  disc(stand, chrome, 0, height + .02, 0, .499, .04);
  ring(stand, chrome, 0, .889, 0, .534, .004).rotation.x = tau / 4;
  shade(base, 0, height + .01, 0, 2.45, 2.45, .35);
  shade(base, 0, height + .014, 0, 1.6, 1.6, .43);
  shade(base, 0, .975, 0, 1.05, .96, .52);
  batch(stand);
  const hinge = deskPhone(base);
  const arrow = waypoint(base);
  const bounds = new T.Sphere(vec(), .68);
  const beacon = new T.Sphere(vec(), .39);
  let pickedUp = 0;
  return {
    id: 'call', base, label, radius: .534, bounds, beacon, platform,
    place(portrait, aspect) {
      const x = portrait ? Math.max(1.39, Math.min(2.86, 3.46 * aspect)) : 2.55;
      base.position.set(x, 0, portrait ? 8.99 : 9.16);
      bounds.center.copy(base.position).y = .938;
      beacon.center.copy(base.position).y = 2.12;
    },
    animate(t, dt, aim, selected, reduced) {
      arrow.visible = !selected;
      arrow.rotation.y = aim + .19 * Math.sin(t * 1.9);
      arrow.position.y = 1.84 + .056 * Math.sin(t * 3.4);
      const target = selected ? 1 : 0;
      pickedUp += (target - pickedUp) * (reduced ? 1 : 1 - Math.exp(-dt * 11));
      hinge.rotation.z = .37 * pickedUp;
      hinge.rotation.x = -.52 * pickedUp;
    }
  };
}
