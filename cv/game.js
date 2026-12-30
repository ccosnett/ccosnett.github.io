import * as T from './vendor/three.js';
import { vec, group } from './shapes.js';
import { buildGallery, plinth } from './gallery.js';
import * as artwork from './sculptures.js';
import { walker } from './walker.js';
import { phoneStation } from './phone.js';
import { controls } from './input.js';
import { movement, avoidPlinths, floorAt, edges, rise } from './terrain.js';

const clamp = (x, min, max) => Math.min(Math.max(x, min), max);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const home = vec(0, 0, 10.25);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const ground = new T.Plane(vec(0, 1, 0), 0);
const center = vec(0, 2.45, 0);

function exhibit(scene, role) {
  const base = group(scene, role.x, 0, role.z);
  const radius = role.art === 'telephone' ? 2.35 : 2.14;
  plinth(base, radius, role.color);
  const art = group(base);
  if (role.z > home.z) art.rotation.y = Math.PI;
  const animate = artwork[role.art](group(art));
  const bounds = new T.Sphere(base.position.clone().add(center), 1.94);
  return { ...role, base, radius, animate, bounds };
}

export function gallery({ canvas, gl, roles, show, inspect, stick, indicator, reset }) {
  const renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: true, alpha: false });
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(48, 1, .1, 96);
  const gallery = buildGallery(scene);
  const items = roles.map(role => exhibit(scene, role));
  const phone = phoneStation(scene, document.querySelector('#call-marker'));
  const obstacles = [...items, phone];
  const character = walker(scene);
  const player = character.player;
  const motion = movement(player.position, obstacles, phone.platform);
  const route = [];
  const mark = new T.Mesh(new T.RingGeometry(.19, .23, 40), new T.MeshBasicMaterial({ color: 0xeb4420 }));
  mark.rotation.x = -Math.PI / 2;
  scene.add(mark);
  mark.visible = false;
  const abort = new AbortController();
  const raycaster = new T.Raycaster();
  const pointer = new T.Vector2();
  const offset = new T.Vector2();
  const desired = vec();
  const focus = vec();
  const point = vec();
  const velocity = vec();
  let width, height, portrait, compact, aspect, yaw = 0, tilt = 0, pitch = 0;
  let panel, selected, active, target, aim = 0, phase = 0, last = 0;
  let fov = 48, distance = 7.6, eye = 4, angle = .18;
  let zoom = 0, invalidate = true, lastMotion = 0, steering = false;
  let approaching = false;

  const input = controls({
    canvas, stick, turn, select, hover, inspect, jump: motion.jump, reset, signal: abort.signal,
    isPaused: () => !!panel
  });
  phone.label.addEventListener('click', approachPhone, { signal: abort.signal });

  function resize() {
    width = Math.max(canvas.clientWidth, 1);
    height = Math.max(canvas.clientHeight, 1);
    aspect = width / height;
    portrait = aspect < 1;
    compact = portrait || width <= 760;
    const narrow = Math.max(0, 1.55 - aspect);
    // Keep three landmarks in the opening view even on a narrow phone.
    distance = portrait ? 6.85 : 8.12 + narrow * 3.9;
    eye = portrait ? 7.56 : 4.35 + narrow * 1.2;
    angle = portrait ? .448 : .184;
    fov = portrait ? 62 : 48 + narrow * 8;
    phone.place(portrait, aspect);
    if (approaching) approachPhone();
    for (const { base, bounds, pin, x, z } of items) {
      const flanking = x !== 0;
      const front = z < home.z;
      const position = base.position;
      position.set(x, 0, z);
      if (portrait) {
        if (flanking) {
          position.x = Math.sign(x) * clamp(10.95 * aspect - 1.01, 2.95, 7.25);
          position.z = front ? -7.5 : 28;
        } else position.z = front ? 2.5 : 18;
      }
      bounds.center.copy(position).add(center);
      pin.style.left = 50 + 3.48 * position.x + '%';
      pin.style.top = 50 + (portrait ? 2.2 : 3.48) * (position.z - home.z) + '%';
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3200000 / (width * height))));
    renderer.setSize(width, height, false);
    camera.aspect = aspect;
    pose(1);
    invalidate = true;
  }

  function turn(dx, dy) {
    invalidate = true;
    yaw = wrap(yaw + dx);
    tilt = clamp(tilt + dy, -.16, .43);
  }

  function pose(a) {
    let desiredPitch, scale, dx = 0, dy = 0;
    if (selected) {
      const calling = selected === phone;
      const stacked = compact && !(calling && width >= 500 && height <= 550 && !portrait);
      const side = calling || selected.z < home.z ? 1 : -1;
      const panelWidth = document.querySelector('dialog').offsetWidth;
      const panelSpace = (panelWidth + 32) / width;
      const left = Math.max(.22, 1 - panelSpace);
      scale = 45;
      const baseDistance = stacked ? Math.max(14.9, 6.2 / aspect) : Math.max(7.5, 6.2 / (aspect * left));
      const r = baseDistance * (calling ? .26 : 1) * (1 + zoom);
      const cameraRise = r * (calling ? .52 : .186);
      desiredPitch = Math.atan2(cameraRise, r);
      desired.copy(selected.base.position).add(vec(0, cameraRise + (calling ? 1.24 : 2.42), side * r));
      aim += wrap((side > 0 ? 0 : Math.PI) - aim) * a;
      dx = stacked ? 0 : Math.min(.38, panelSpace / 2);
      dy = stacked ? .294 : 0;
    } else {
      aim += wrap(yaw - aim) * a;
      scale = fov;
      const length = Math.hypot(distance, eye - 1.08);
      const overlook = Math.min(1, motion.cameraY / 4) * (portrait ? .12 : .32);
      const elevation = Math.atan2(eye - 1.08, distance) + tilt + overlook;
      desiredPitch = angle + tilt + overlook;
      desired.set(Math.sin(aim) * length * Math.cos(elevation),
        1.08 + length * Math.sin(elevation), Math.cos(aim) * length * Math.cos(elevation));
      desired.add(player.position);
      desired.y += motion.cameraY - player.position.y;
    }
    camera.position.lerp(desired, a);
    // Keep a long fall in frame while leaving the camera still for an ordinary jump.
    if (!selected && motion.gap > 0) camera.position.y = Math.min(camera.position.y, desired.y + .16);
    pitch += (desiredPitch - pitch) * a;
    camera.rotation.set(-pitch, aim, 0, 'YXZ');
    camera.fov += (scale - camera.fov) * a;
    offset.x += (dx - offset.x) * a;
    offset.y += (dy - offset.y) * a;
    camera.setViewOffset(width, height, offset.x * width, offset.y * height, width, height);
    camera.updateMatrixWorld();
    camera.getWorldDirection(focus);
    if (selected) point.copy(selected.bounds.center);
    else {
      point.copy(player.position);
      point.y += 1.1;
    }
    gallery.updateView(camera, point);
    for (const item of obstacles) {
      const depth = point.copy(item.bounds.center).sub(camera.position).dot(focus);
      const lateral = Math.abs(point.x * Math.cos(aim) - point.z * Math.sin(aim));
      // Cut away any sculpture that would stand between the camera and the walker.
      const blocks = depth < camera.position.distanceTo(player.position) - .55 &&
        (item === phone ? lateral < .75 && player.position.distanceTo(item.base.position) > 1.65 : lateral < 2.35);
      item.base.visible = selected ? item === selected : !blocks && depth > 1;
    }
  }

  function pointAt(x, y) {
    pointer.set(x / width * 2 - 1, 1 - y / height * 2);
    raycaster.setFromCamera(pointer, camera);
    const surface = gallery.pick(raycaster);
    let best, closest = surface ? surface.distance ** 2 : Infinity;
    for (const item of obstacles) {
      if (!item.base.visible) continue;
      const ray = raycaster.ray;
      const hit = ray.intersectSphere(item.bounds, point) ||
        (item === phone && ray.intersectSphere(phone.beacon, point));
      if (!hit && (!ray.intersectPlane(ground, point) || point.distanceTo(item.base.position) > item.radius)) continue;
      const depth = ray.origin.distanceToSquared(point);
      if (depth < closest) {
        best = item;
        closest = depth;
      }
    }
    return { item: best, surface };
  }

  function hover(x, y) {
    const { item, surface } = x == null ? {} : pointAt(x, y);
    canvas.classList.toggle('over', !!(item || surface?.flight));
    for (const other of obstacles) other.label.classList.toggle('active', other === item);
  }

  function approachPhone() {
    if (panel) return;
    const delta = player.position.clone().sub(phone.base.position);
    delta.y = 0;
    if (delta.length() < 1.65) return show(phone.id);
    route.length = 0;
    approaching = true;
    target = delta.setLength(1.07).add(phone.base.position);
    mark.visible = false;
  }

  function select(x, y) {
    const { item, surface } = pointAt(x, y);
    if (item === phone) return approachPhone();
    if (item) return show(item.id);
    const dest = surface?.point || raycaster.ray.intersectPlane(ground, vec());
    if (!dest) return;
    route.length = 0;
    approaching = false;
    const stair = surface?.flight;
    if (stair) {
      const end = stair.at(stair.count);
      for (const p of stair.approach(player.position)) route.push(vec(p.x, 0, p.z));
      dest.set(end.x, stair.count * rise, end.z);
    } else {
      dest.x = clamp(dest.x, edges.west - 1, edges.east + 1);
      dest.z = clamp(dest.z, edges.north - 1, edges.south + 1);
      avoidPlinths(dest, obstacles);
      dest.y = floorAt(dest, phone.platform);
    }
    route.push(dest);
    target = route.shift();
    mark.visible = true;
    mark.position.copy(dest);
    mark.position.y += .022;
  }

  function radar() {
    const pos = player.position;
    // Keep the six map links fixed and pin distant walkers to the rim.
    const dx = 3.48 * pos.x, dz = (portrait ? 2.2 : 3.48) * (pos.z - home.z);
    const scale = 42 / Math.max(42, Math.hypot(dx, dz));
    indicator.style.left = 50 + scale * dx + '%';
    indicator.style.top = 50 + scale * dz + '%';
    indicator.style.transform = 'translate(-50%,-50%) rotate(' + (-yaw) + 'rad)';
  }

  function walk(dt, { x, z, run, orbit } = input.read()) {
    if (orbit) turn(orbit * dt * 2.45, 0);
    const moving = x !== 0 || z !== 0;
    steering = moving || !!orbit;
    if (moving) {
      target = null;
      approaching = false;
      route.length = 0;
      mark.visible = false;
    }
    const direction = point.set(x * Math.cos(yaw) + z * Math.sin(yaw), 0,
      z * Math.cos(yaw) - x * Math.sin(yaw));
    let speed = run ? 7 : 3.45;
    if (target) {
      direction.subVectors(target, player.position);
      direction.y = 0;
      const d = direction.length();
      speed = Math.min(d * 6, 5.9);
      if (d < .075) target = route.shift();
      direction.normalize();
    }
    if (!moving && !target) {
      direction.set(0, 0, 0);
      mark.visible = false;
    }
    direction.clampLength(0, 1).multiplyScalar(speed);
    velocity.lerp(direction, 1 - Math.exp(-dt * 17));
    const travel = motion.advance(dt, velocity);
    if (motion.offsetX || motion.offsetZ) {
      const shift = point.set(motion.offsetX, 0, motion.offsetZ);
      camera.position.add(shift);
      target?.add(shift);
      mark.position.add(shift);
    }
    if (target && travel < .05 && speed > 1 && velocity.length() > 1) target = null;
    if (velocity.length() > .1) {
      const facing = Math.atan2(-velocity.x, -velocity.z);
      player.rotation.y += wrap(facing - player.rotation.y) * (1 - Math.exp(-dt * 16));
    }
    character.animate(phase, dt, travel, motion);
    radar();
    if (approaching && !target) {
      approaching = false;
      if (player.position.distanceTo(phone.base.position) < 1.65) show(phone.id);
    }
  }

  function labels() {
    const occupied = [];
    const range = phone.base.position.distanceTo(player.position);
    let near = range < 1.65 ? phone : undefined;
    point.copy(phone.base.position);
    point.y = 2.75;
    point.project(camera);
    const px = (1 + point.x) * width / 2, py = (1 - point.y) * height / 2;
    phone.label.hidden = !phone.base.visible || range > 12 || point.z > 1 ||
      px < 32 || px > width - 32 || py < 100 || py > height - 90 || approaching;
    if (!phone.label.hidden) {
      const left = clamp(px, 60, width - 60);
      phone.label.style.left = left + 'px';
      phone.label.style.top = py + 'px';
      occupied.push({ left, half: 60, top: py });
    }
    for (const item of items) {
      const { base, label } = item;
      const d = Math.hypot(base.position.x - player.position.x, base.position.z - player.position.z);
      if (d < item.radius + 1.8 && (!near || d < near.base.position.distanceTo(player.position))) near = item;
      if (!base.visible || d > 30) { label.hidden = true; continue; }
      point.copy(base.position);
      point.y = item.art === 'plane' ? 3.94 : 4.91;
      point.project(camera);
      const x = (1 + point.x) * width / 2, y = (1 - point.y) * height / 2;
      const half = Math.min(115, item.title.length * (compact ? 2.93 : 5.4) + 8);
      const left = clamp(x, half, width - half);
      const middle = Math.abs(x / width - .5) < .15;
      const stagger = portrait && width <= 410 && middle ? 21 : 0;
      const top = Math.max(y + stagger, height < 550 ? 102 : height < 630 ? 115 : 137);
      const overlap = occupied.some(rect => Math.abs(rect.left - left) < rect.half + half && Math.abs(rect.top - top) < 70);
      label.hidden = overlap || x < -5 || x > width + 5 || y < -70 || y > height - 90 || point.z > 1;
      if (label.hidden) continue;
      label.style.left = left + 'px';
      label.style.top = top + 'px';
      label.classList.toggle('middle', middle);
      occupied.push({ left, half, top });
    }
    if (active !== near) {
      active = near;
      inspect.hidden = !near;
      if (near) {
        inspect.href = '#' + near.id;
        const key = document.createElement('kbd');
        key.textContent = 'E';
        inspect.replaceChildren(key, near === phone ? 'Pick up phone' : 'View ' + near.title);
      }
    }
  }

  function frame(now) {
    const elapsed = now - last;
    const dt = Math.min(.055, elapsed / 1000);
    const inputState = input.read();
    const activeFrame = invalidate || steering || inputState.x || inputState.z || inputState.orbit
      || motion.moving || target || velocity.lengthSq() > .0001 || zoom > .0001;
    if (activeFrame) lastMotion = now;
    // Allow the camera and character to settle, then ease GPU usage at rest.
    if (!activeFrame && now - lastMotion > 480 && (reduced.matches || elapsed < 31)) return;
    invalidate = false;
    last = now;
    if (!reduced.matches) phase += dt;
    zoom *= Math.exp(-dt * 11);
    if (!panel) walk(dt, inputState);
    pose(reduced.matches ? 1 : 1 - Math.exp(-dt * (panel ? 10 : 14)));
    phone.animate(phase, dt, aim, selected === phone, reduced.matches);
    for (const item of items) if (item.base.visible) item.animate(phase);
    if (!panel) labels();
    renderer.render(scene, camera);
  }

  function display(id, immediate = false) {
    const previous = selected;
    if (previous) previous.base.rotation.y = 0;
    panel = id;
    selected = obstacles.find(item => item.id === panel);
    zoom = selected && !immediate && !reduced.matches ? .115 : 0;
    invalidate = true;
    steering = false;
    player.visible = !selected;
    approaching = false;
    target = null;
    route.length = 0;
    mark.visible = false;
    input.release();
    velocity.setScalar(0);
    motion.reset();
    character.animate(phase, 0, 0, motion);
    // Cuts between distant works avoid a fast flight across the whole room.
    if (width && (immediate || previous !== selected)) pose(1);
  }

  function recenter() {
    player.position.copy(home);
    player.rotation.y = aim = yaw = tilt = 0;
    display(undefined, true);
    walk(0);
  }

  window.addEventListener('resize', resize, { signal: abort.signal });
  reduced.addEventListener('change', () => { invalidate = true; }, { signal: abort.signal });
  recenter();
  resize();
  frame(performance.now());
  renderer.setAnimationLoop(frame);
  return {
    display, reset: recenter,
    rotate(angle) {
      if (!selected) return;
      selected.base.rotation.y += angle;
      invalidate = true;
    },
    stop() {
      renderer.setAnimationLoop(null);
      abort.abort();
      renderer.dispose();
    }
  };
}
