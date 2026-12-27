import { group, paint, oval, tube, box, disc, turned, shade, batch } from './shapes.js';

const coat = paint(0xf53c13, .69);
const trim = paint(0xad280e, .82);
const lining = paint(0x971c11, .6);
const cotton = paint(0xfffcf4, .76);
const rubber = paint(0xc3bdb3, .64);
const trouser = paint(0x202431, .84);
const shadow = paint(0x191c25, .6);
const leather = paint(0x593720, .74);
const canvas = paint(0x313336, .81);
const metal = paint(0x9ca5b0, .35, .63);
const hair = paint(0x352019, .82);
const fringe = paint(0x462a1e, .72);
const skin = paint(0xd99770, .62);
const dark = paint(0x201613, .66);

function head(parent) {
  const part = group(parent, 0, .48, -.04);
  disc(part, skin, 0, .023, .001, .085, .2);
  oval(part, skin, 0, .213, 0, .169, .203, .177);
  oval(part, skin, 0, .144, -.05, .136, .137, .133);
  oval(part, skin, 0, .16, -.181, .028, .03, .028);
  for (const s of [-1, 1]) {
    oval(part, skin, s * .162, .178, -.001, .029, .049, .03);
    oval(part, dark, s * .071, .192, -.162, .012, .018, .009);
    oval(part, hair, s * .074, .226, -.164, .035, .006, .006).rotation.z = -.1 * s;
    oval(part, hair, s * .142, .268, -.036, .038, .09, .09);
  }
  tube(part, leather, [[-.031, .105, -.17], [0, .101, -.173], [.03, .105, -.17]], .003, 8);
  oval(part, hair, 0, .288, .026, .188, .161, .181);
  oval(part, hair, 0, .213, .089, .152, .115, .107);
  for (let i = 0; i < 13; i++) {
    const a = i * Math.PI * 2 / 13;
    const lock = oval(part, i % 4 === 0 ? fringe : hair, Math.cos(a) * .128,
      .341 + Math.cos(a * 3) * .026, Math.sin(a) * .138, .071, .092, .074);
    lock.rotation.z = .72;
  }
  oval(part, fringe, -.036, .397, -.095, .14, .079, .102).rotation.z = -.32;
  oval(part, hair, .042, .42, -.047, .118, .068, .117).rotation.z = .2;
  batch(part);
  return part;
}

function pack(body) {
  for (const s of [-1, 1]) {
    tube(body, shadow, [[s * .163, .045, .12], [s * .193, .19, -.105],
      [s * .156, .44, -.116], [s * .156, .49, .003], [s * .132, .415, .189]], .023, 20);
  }
  tube(body, shadow, [[-.06,.44,.17], [-.053,.494,.17], [.053,.494,.17], [.06,.44,.17]], .015, 20);
  box(body, shadow, 0, .246, .176, .345, .428, .174, .061);
  box(body, canvas, 0, .249, .198, .335, .394, .154, .06);
  box(body, shadow, 0, .175, .267, .272, .179, .08, .036);
  box(body, canvas, 0, .171, .275, .272, .136, .074, .027);
  box(body, leather, 0, .344, .277, .076, .054, .009, .004);
  box(body, metal, .092, .222, .313, .011, .04, .009, .004);
}

function leg(parent, s) {
  const thigh = group(parent, .105 * s, 0, 0);
  turned(thigh, trouser, [[0,-.418],[.073,-.396],[.085,-.36],[.097,-.15],
    [.105,-.058],[.097,.05],[0,.066]], 24);
  const shin = group(thigh, 0, -.372, -.013);
  turned(shin, trouser, [[0,-.363],[.06,-.362],[.067,-.344],[.076,-.206],
    [.084,-.1],[.078,.03],[0,.048]], 24);
  oval(shin, trouser, 0, .001, 0, .084);
  disc(shin, shadow, 0, -.34, 0, .068, .045);
  disc(shin, cotton, 0, -.38, 0, .058, .047);
  const shoe = group(shin, 0, -.39, 0);
  box(shoe, rubber, 0, -.079, -.045, .158, .049, .299, .023);
  box(shoe, cotton, 0, -.056, -.045, .163, .043, .299, .022);
  box(shoe, cotton, 0, -.028, .009, .152, .11, .191, .042);
  oval(shoe, cotton, 0, -.041, -.097, .08, .056, .098);
  box(shoe, trim, 0, -.007, .105, .08, .029, .006, .003);
  batch(shin);
  batch(shoe);
  return { thigh, shin, shoe, s };
}

function arm(parent, s) {
  const shoulder = group(parent, s * .226, .384, .01);
  shoulder.rotation.z = s * .137;
  oval(shoulder, coat, 0, -.086, 0, .089, .19, .104);
  const elbow = group(shoulder, 0, -.242, 0);
  oval(elbow, coat, 0, -.086, 0, .081, .172, .095);
  disc(elbow, trim, 0, -.228, 0, .068, .067);
  oval(elbow, skin, 0, -.311, -.012, .051, .083, .063);
  oval(elbow, skin, -s * .032, -.295, -.058, .025, .04, .028);
  batch(elbow);
  return { shoulder, elbow, s };
}

export function walker(scene) {
  const player = group(scene);
  const shadowPool = shade(player, 0, .013, 0, 1.17, .85, .27);
  const footprints = [-1, 1].map(s => shade(player, s * .105, .016, -.046, .35, .57, .61));
  const hips = group(player, 0, .866, 0);
  oval(hips, trouser, 0, 0, 0, .202, .123, .135);
  const legs = [-1, 1].map(s => leg(hips, s));
  const body = group(hips);
  const jacket = turned(body, coat, [[0,-.033],[.208,-.03],[.227,.012],[.237,.084],
    [.217,.21],[.253,.356],[.248,.416],[.197,.463],[.115,.495],[0,.497]]);
  jacket.scale.z = .674;
  disc(body, trim, 0, -.016, 0, .217, .063).scale.z = .68;
  disc(body, lining, 0, .455, -.026, .154, .099).scale.z = .9;
  box(body, trim, 0, .217, -.151, .015, .467, .017);
  oval(body, trim, 0, .405, .088, .237, .105, .127);
  oval(body, coat, 0, .433, .087, .218, .103, .125);
  pack(body);
  batch(body);
  const face = head(body);
  const arms = [-1, 1].map(s => arm(body, s));
  let stride = 0, effort = 0;
  const flight = .72, recovery = .15, duration = flight + recovery;
  let jumpTime = duration;

  function jump() {
    if (jumpTime >= flight) jumpTime = 0;
  }

  function land(t) {
    jumpTime = duration;
    effort = 0;
    animate(t, 0, 0);
  }

  function animate(t, dt, speed) {
    // Keep the camera, collision circle and contact shadows on the floor.
    // Only the skeleton follows the ballistic arc and bends on landing.
    jumpTime = Math.min(jumpTime + dt, duration);
    const progress = Math.min(jumpTime / flight, 1);
    const lift = 4 * progress * (1 - progress);
    const bend = jumpTime > flight && jumpTime < duration
      ? Math.sin(Math.PI * (jumpTime - flight) / recovery) : 0;
    shadowPool.material.opacity = .27 - .16 * lift;
    for (const spot of footprints) spot.material.opacity = .61 * (1 - lift) ** 4;

    effort += (Math.min(speed / 3.2, 1) - effort) * (1 - Math.exp(-13 * dt));
    const run = Math.max(0, Math.min(1, (speed - 3.2) / 3.8));
    stride += dt * speed * (2.54 - run * .62);
    const gait = effort * (1 - lift);
    const sway = Math.sin(stride) * gait;
    hips.position.y = .866 + Math.abs(sway) * (.034 + run * .058) + .86 * lift - .066 * bend;
    body.rotation.y = sway * .143;
    body.rotation.x = -.03 - effort * (.07 + run * .16) - .16 * bend;
    body.position.y = .005 * Math.sin(t * 2);
    face.rotation.y = .135 * Math.sin(t * .81) - sway * .1;
    face.rotation.x = .068 + .027 * Math.sin(t * 1.14) - body.rotation.x;
    for (const { thigh, shin, shoe, s } of legs) {
      const swing = Math.cos(stride) * s;
      thigh.rotation.x = .034 + s * sway * (.49 + run * .31) + gait * .14
        + (.56 + .38 * s) * lift + .4 * bend;
      shin.rotation.x = -.071 - gait * (.21 + Math.max(0, swing) * (.48 + run * .75))
        - 1.1 * lift - .8 * bend;
      shoe.rotation.x = -.55 * (thigh.rotation.x + shin.rotation.x) - .18 * lift;
    }
    for (const { shoulder, elbow, s } of arms) {
      shoulder.rotation.z = s * (.137 + .77 * lift);
      shoulder.rotation.x = -.092 - s * sway * (.46 + run * .39) - gait * .18 - s * .83 * lift;
      elbow.rotation.x = .23 + gait * (.26 + run * .85) + .58 * lift;
    }
  }
  return { player, animate, jump, land, get jumping() { return jumpTime < duration; } };
}
