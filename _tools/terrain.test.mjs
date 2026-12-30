import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { arches, edges, flights, floorAt, movement, rise, towers, towerAngle, tread } from '../cv/terrain.js';

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} should be near ${b}`);
const still = { x: 0, z: 0 };
const forward = (angle, speed) => ({ x: -Math.sin(angle) * speed, z: -Math.cos(angle) * speed });

test('step onto the phone platform, stop at the column, jump and walk back down', () => {
  const position = { x: 2.55, z: 9.16 };
  const platform = { position, radius: 1.28, height: .09 };
  const pos = { x: 0, y: 0, z: position.z };
  const motion = movement(pos, [{ base: { position }, radius: .534 }], platform);
  motion.advance(.5, { x: 7, z: 0 });
  close(pos.x, position.x - .534 - .36);
  close(pos.y, platform.height);
  motion.jump();
  motion.advance(.35, still);
  assert.ok(pos.y > platform.height + .8);
  motion.advance(.5, still);
  close(pos.y, platform.height);
  motion.advance(.3, { x: -3.45, z: 0 });
  close(pos.y, 0);
});

test('sprint up and down every step, then jump and land on the same tread', () => {
  for (const flight of flights) {
    const pos = { ...flight.at(0), y: 0 };
    const motion = movement(pos, []);
    for (let i = 1; i <= flight.count; i++) {
      motion.advance(tread / 7, forward(flight.angle, 7));
      close(pos.y, i * rise);
    }
    const top = flight.count * rise;
    motion.jump();
    motion.advance(.35, still);
    assert.ok(pos.y > top + .8);
    close(motion.cameraY, top);
    motion.advance(.45, still);
    close(pos.y, top);
    for (let i = flight.count - 1; i >= 0; i--) {
      motion.advance(tread / 7, forward(flight.angle, -7));
      close(pos.y, i * rise);
    }
  }
});

test('the camera follows the slope while the feet stay on the steps', () => {
  const flight = flights[0];
  const pos = flight.at(5);
  pos.y = floorAt(pos);
  const motion = movement(pos, []);
  const velocity = forward(flight.angle, 7);
  motion.advance(1 / 60, velocity);
  for (let frame = 0; frame < 60; frame++) {
    const height = motion.cameraY;
    motion.advance(1 / 60, velocity);
    close(motion.cameraY - height, 7 * rise / tread / 60);
    close(pos.y, floorAt(pos));
  }
  motion.advance(1 / 60, still);
  close(motion.cameraY, pos.y);
});

test('step off a summit, fall to the floor and approach again around the solid back', () => {
  for (const flight of flights) {
    const pos = flight.at(flight.count);
    pos.y = floorAt(pos);
    const motion = movement(pos, []);
    motion.advance(.2, forward(flight.angle, 7));
    assert.ok(motion.gap > 0 && pos.y < flight.count * rise);
    motion.advance(1.3, still);
    close(pos.y, 0);
    motion.advance(.6, forward(flight.angle, -7));
    close(pos.y, 0);
    const rear = flight.at(flight.count);
    assert.ok(Math.hypot(pos.x - rear.x, pos.z - rear.z) > tread / 2);
    for (const goal of [...flight.approach(pos), rear]) {
      const dx = goal.x - pos.x, dz = goal.z - pos.z;
      const duration = Math.hypot(dx, dz) / 7;
      motion.advance(duration, { x: dx / duration, z: dz / duration });
      close(pos.x, goal.x);
      close(pos.z, goal.z);
    }
    close(pos.y, flight.count * rise);
  }
});

test('walk through the middle of every arch while both pillars and the towers stay solid', () => {
  function cross(x, z, depth, angle, side, open) {
    const c = Math.cos(angle), s = Math.sin(angle), from = depth / 2 + .6;
    const pos = { x: x + side * c + from * s, y: 0, z: z - side * s + from * c };
    const motion = movement(pos, []);
    motion.advance(2 * from / 7, forward(angle, 7));
    const remaining = (pos.x - x) * s + (pos.z - z) * c;
    if (open) close(remaining, -from);
    else assert.ok(remaining > depth / 2 && remaining < from);
  }
  for (const [x, z, width, , thickness, depth, angle] of arches) {
    const post = (width + thickness) / 2;
    for (const u of [-post, 0, post]) cross(x, z, depth, angle, u, u === 0);
  }
  for (const [x, z, , , depth] of towers) cross(x, z, depth, towerAngle, 0, false);
});

test('all four edges and corners preserve overshoot, speed and the jump arc', () => {
  const { north, south, east, west } = edges;
  for (const x of [-1, 0, 1]) for (const z of [-1, 0, 1]) {
    if (!x && !z) continue;
    const pos = {
      x: (x < 0 ? west : x > 0 ? east : 0) - .1 * x, y: 0,
      z: (z < 0 ? north : z > 0 ? south : 4) - .1 * z
    };
    const motion = movement(pos, []);
    motion.jump();
    close(motion.advance(.05, { x: x * 4, z: z * 4 }), Math.hypot(x, z) * 4);
    close(motion.offsetX, x * (west - east));
    close(motion.offsetZ, z * (north - south));
    close(pos.x, (x < 0 ? east : x > 0 ? west : 0) + .1 * x);
    close(pos.z, (z < 0 ? south : z > 0 ? north : 4) + .1 * z);
    assert.ok(pos.y > 0);
    motion.advance(.8, still);
    close(pos.y, 0);
    close(motion.offsetX, 0);
    close(motion.offsetZ, 0);
  }
});
