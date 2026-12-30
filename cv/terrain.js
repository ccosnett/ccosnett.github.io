// World coordinates are in metres. Stair indices start at 1 at the foot.
export const edges = { west: -44, east: 44, north: -38, south: 46 };
export const tread = .48, rise = .27, stairWidth = 4.5;
export const arches = [
  [-18.8, -13, 9.2, 4.66, 1.25, 3.2, .37],
  [19, -12.8, 9.2, 4.56, 1.25, 3.2, -.44],
  [1, 33, 13, 5, 1.4, 3.4, -.16],
  [29, 13, 8, 3.8, 1, 2.4, -1.05],
  [-29, 13, 8, 3.8, 1, 2.4, 1.05]
];
export const towers = [
  [12, -24, 4, 15, 5], [21, -28, 5, 10, 4], [-26, -24, 10, 20, 6],
  [-24, -4, 6, 8, 2], [27, 22, 3, 24, 6], [-32, 1, 10, 16, 5],
  [27, -16, 7, 19, 5], [-12, 35, 5, 14, 4]
];
export const towerAngle = .3;
export const flights = [
  [-6.25, -14, .82, 27], [25, 0, -.62, 30], [13, 29, -1.9, 21], [-19, 22, 1.85, 27]
].map(([x, z, angle, count]) => {
  const c = Math.cos(angle), s = Math.sin(angle);
  return {
    x, z, angle, count,
    at(step, side = 0) {
      return { x: x - s * step * tread + c * side, z: z - c * step * tread - s * side };
    },
    progress(p) {
      return -((p.x - x) * s + (p.z - z) * c) / tread;
    },
    approach(p) {
      if (this.stepAt(p)) return [];
      const u = (p.x - x) * c - (p.z - z) * s;
      const v = this.progress(p);
      const path = [];
      // Round the solid back and side of the staircase before turning uphill.
      if (v > 1) {
        const side = (u < 0 ? -1 : 1) * (stairWidth / 2 + .6);
        if (v > count && Math.abs(u) < Math.abs(side)) path.push(this.at(count + 2, side));
        path.push(this.at(-1, side));
      }
      path.push(this.at(-1));
      return path;
    },
    stepAt(p) {
      const dx = p.x - x, dz = p.z - z;
      if (Math.abs(dx * c - dz * s) > stairWidth / 2) return 0;
      const i = Math.round(this.progress(p));
      return i >= 1 && i <= count ? i : 0;
    }
  };
});

export function floorAt(p, platform) {
  if (platform) {
    const { position, radius, height } = platform;
    if (Math.hypot(p.x - position.x, p.z - position.z) <= radius) return height;
  }
  for (const flight of flights) {
    const step = flight.stepAt(p);
    if (step) return step * rise;
  }
  return 0;
}

// A disc against a rotated footprint slides around corners without snagging.
const radius = .32;
const clamp = (x, extent) => Math.min(extent, Math.max(-extent, x));
function rectangle(x, z, width, depth, angle, height = Infinity) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const w = width / 2, d = depth / 2;
  const reach = Math.hypot(w, d) + radius;
  return p => {
    if (height <= p.y + rise + .001 || Math.abs(p.x - x) > reach || Math.abs(p.z - z) > reach) return;
    const u = c * (p.x - x) - s * (p.z - z);
    const v = s * (p.x - x) + c * (p.z - z);
    let du = u - clamp(u, w), dv = v - clamp(v, d);
    const distance = Math.hypot(du, dv);
    if (distance >= radius) return;
    if (distance > 0) {
      du *= (radius - distance) / distance;
      dv *= (radius - distance) / distance;
    } else if (w - Math.abs(u) < d - Math.abs(v)) {
      du = (u < 0 ? -1 : 1) * (w + radius) - u;
    } else {
      dv = (v < 0 ? -1 : 1) * (d + radius) - v;
    }
    p.x += du * c + dv * s;
    p.z += dv * c - du * s;
  };
}

const barriers = towers.map(([x, z, w, , d]) => rectangle(x, z, w, d, towerAngle));
for (const [x, z, width, , thickness, depth, angle] of arches) {
  for (const offset of [-1, 1]) {
    const u = offset * (width + thickness) / 2;
    barriers.push(rectangle(x + Math.cos(angle) * u, z - Math.sin(angle) * u,
      thickness, depth, angle));
  }
}
for (const flight of flights) {
  for (let i = 1; i <= flight.count; i++) {
    const { x, z } = flight.at(i);
    barriers.push(rectangle(x, z, stairWidth, tread, flight.angle, i * rise));
  }
}

export function avoidPlinths(pos, exhibits) {
  for (const { base, radius } of exhibits) {
    const dx = pos.x - base.position.x, dz = pos.z - base.position.z;
    const d = Math.hypot(dx, dz), min = radius + .36;
    if (d >= min) continue;
    pos.x = base.position.x + (d ? dx * min / d : 0);
    pos.z = base.position.z + (d ? dz * min / d : min);
  }
}

const gravity = 13.3, launch = 4.78, recovery = .15;
const shift = (value, low, high) => value < low ? high - low : value >= high ? low - high : 0;

export function movement(pos, exhibits, platform) {
  let vertical = 0, airborne = false, takeoff = 0, elapsed = 0, landing = 0;
  const state = {
    get moving() { return airborne || landing > 0; },
    get cameraY() { return airborne ? Math.min(takeoff, pos.y) : pos.y + state.strideY; },
    offsetX: 0, offsetZ: 0, gap: 0, lift: 0, bend: 0, strideY: 0, climb: 0,
    jump() {
      if (airborne) return;
      takeoff = pos.y + state.strideY;
      pos.y = takeoff;
      airborne = true;
      elapsed = landing = 0;
      vertical = launch;
    },
    reset() {
      airborne = false;
      pos.y = floorAt(pos, platform);
      vertical = landing = state.gap = state.lift = state.bend = 0;
      state.strideY = state.climb = 0;
    },
    advance(dt, velocity) {
      const startX = pos.x, startZ = pos.z;
      // Substeps keep a sprint shorter than a tread, even on a slow frame.
      const iterations = Math.max(1, Math.ceil(dt * 60));
      const delta = dt / iterations;
      for (let i = 0; i < iterations; i++) {
        pos.x += velocity.x * delta;
        pos.z += velocity.z * delta;
        avoidPlinths(pos, exhibits);
        for (const pushOut of barriers) pushOut(pos);
        stepVertical(delta);
      }
      const travel = Math.hypot(pos.x - startX, pos.z - startZ);
      // Feet collide with individual treads. The hips and camera follow the slope
      // during a stride, settling onto the actual step as the walker slows.
      state.strideY = state.climb = 0;
      const stair = !airborne && pos.y > 0 && flights.find(f => f.stepAt(pos));
      if (stair && dt > 0) {
        const step = stair.progress(pos);
        const pace = (step - stair.progress({ x: startX, z: startZ })) * tread / dt;
        state.climb = clamp(pace / 2.5, 1);
        const height = Math.min(step + .25, stair.count) * rise;
        state.strideY = Math.abs(state.climb) * (height - pos.y);
      }
      // Translate rather than clamp, preserving overshoot, heading and momentum.
      state.offsetX = shift(pos.x, edges.west, edges.east);
      state.offsetZ = shift(pos.z, edges.north, edges.south);
      pos.x += state.offsetX;
      pos.z += state.offsetZ;
      return dt > 0 ? travel / dt : 0;
    }
  };

  function stepVertical(dt) {
    const support = floorAt(pos, platform);
    landing = Math.max(0, landing - dt);
    if (!airborne && pos.y - support > rise + .001) {
      takeoff = pos.y;
      elapsed = 0;
      airborne = true;
    }
    if (airborne) {
      elapsed += dt;
      pos.y += (vertical - gravity * dt / 2) * dt;
      vertical -= gravity * dt;
      if (pos.y <= support && vertical <= 0) {
        airborne = false;
        landing = recovery;
        vertical = 0;
      }
    }
    pos.y = airborne ? Math.max(pos.y, support) : support;
    state.gap = pos.y - support;
    state.lift = Math.min(1, state.gap / .86, elapsed * 6);
    state.bend = Math.sin(Math.PI * landing / recovery);
  }
  return state;
}
