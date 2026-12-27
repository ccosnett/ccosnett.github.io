import * as T from './vendor/three.js';
import { vec, group, mesh, paint, box, disc, shade, oval, batch, ring } from './shapes.js';
import { arches, towers, towerAngle, flights, tread, rise, stairWidth, edges } from './terrain.js';

const plaster = paint(0xf7f6f1, .87);
const trim = paint(0xf9f8f6, .54);
const steel = paint(0x969da4, .45, .35);

function floorTexture() {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 512;
  const c = tile.getContext('2d');
  c.fillStyle = '#e3e3e3';
  c.fillRect(0, 0, 512, 512);
  // Fine stone aggregate and a pale, recessed joint shared by adjacent tiles.
  for (let i = 0; i < 25000; i++) {
    c.fillStyle = Math.random() > .5 ? '#ffffff60' : '#8083850c';
    c.fillRect(Math.random() * 512, Math.random() * 512, 1, 1);
  }
  c.fillStyle = '#c4c6c7';
  c.fillRect(0, 0, 512, 1.6);
  c.fillRect(0, 0, 1.6, 512);
  c.fillStyle = '#f8f8f8';
  c.fillRect(0, 1.6, 512, 1.25);
  c.fillRect(1.6, 0, 1.25, 512);
  const texture = new T.CanvasTexture(tile);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.colorSpace = T.SRGBColorSpace;
  texture.repeat.set(100, 100);
  texture.anisotropy = 8;
  return texture;
}

// Soft studio windows reflected in the brass, ceramic and lacquer.
function studio() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const c = canvas.getContext('2d');
  const g = c.createLinearGradient(0, 0, 0, 256);
  for (const [pos, color] of [[0,'#ffffff'],[.34,'#dfe4ec'],[.49,'#787984'],[.51,'#4e4d50'],[.56,'#b1aa9c'],[1,'#eee8df']]) {
    g.addColorStop(pos, color);
  }
  c.fillStyle = g;
  c.fillRect(0, 0, 512, 256);
  for (const x of [3, 92, 250, 310, 442]) {
    c.fillStyle = '#333336';
    c.fillRect(x, 36, 24, 126);
    c.fillStyle = '#ffffff';
    c.fillRect(x + 25, 28, 27, 105);
    c.fillRect(x + 56, 35, 7, 95);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.mapping = T.EquirectangularReflectionMapping;
  return map;
}

function arch(parent, x, z, width, spring, thickness, depth, rotation = 0) {
  const wall = group(parent, x, 0, z);
  wall.rotation.y = rotation;
  const r = width / 2;
  const outline = new T.Shape();
  outline.moveTo(-r - thickness, -.1);
  outline.lineTo(-r, -.1);
  outline.lineTo(-r, spring);
  outline.absarc(0, spring, r, Math.PI, 0, true);
  outline.lineTo(r, -.1);
  outline.lineTo(r + thickness, -.1);
  outline.lineTo(r + thickness, spring);
  outline.absarc(0, spring, r + thickness, 0, Math.PI, false);
  outline.closePath();
  const shape = new T.ExtrudeGeometry(outline, {
    depth, curveSegments: 48, bevelThickness: .034, bevelSize: .034, bevelSegments: 3
  });
  const archway = mesh(wall, shape, plaster, 0, 0, -depth / 2);
  for (const side of [-1, 1]) {
    shade(wall, side * (r + thickness / 2), .016, 0, thickness * 3, depth * 2.8, .25);
  }
  return archway;
}

// A narrow shaded joint keeps the steps legible when looking down from the top.
function stairFinish() {
  const tile = document.createElement('canvas');
  tile.width = 1;
  tile.height = 64;
  const ctx = tile.getContext('2d');
  const joint = ctx.createLinearGradient(0, 0, 0, 64);
  joint.addColorStop(0, '#a7a5a1');
  joint.addColorStop(.045, '#dad9d7');
  joint.addColorStop(.28, '#ffffff');
  joint.addColorStop(.935, '#ffffff');
  joint.addColorStop(.955, '#bcbab6');
  joint.addColorStop(1, '#deddd9');
  ctx.fillStyle = joint;
  ctx.fillRect(0, 0, 1, 64);
  const material = plaster.clone();
  material.map = new T.CanvasTexture(tile);
  material.map.colorSpace = T.SRGBColorSpace;
  material.map.anisotropy = 4;
  return material;
}

function stairs(parent, { x, z, angle, count }, finish) {
  const stair = group(parent, x, 0, z);
  stair.rotation.y = angle;
  for (let i = 1; i <= count; i++) {
    box(stair, finish, 0, i * rise / 2, -tread * i, stairWidth, i * rise, tread);
  }
  batch(stair);
  const steps = stair.children[0];
  const { normal, uv } = steps.geometry.attributes;
  for (let i = 0; i < uv.count; i++) {
    if (normal.getY(i) < .5) uv.setY(i, .5);
  }
  return steps;
}

// Inlaid chevrons mark the four crossings at the edge of the white floor.
function crossings(parent) {
  const paintwork = new T.MeshBasicMaterial({ color: 0xcf6643 });
  const { west, east, north, south } = edges;
  const width = east - west, depth = south - north;
  const marks = group(parent);
  for (const [x, z, length, angle] of [
    [0, north, width, 0], [0, south, width, Math.PI],
    [west, (north + south) / 2, depth, Math.PI / 2], [east, (north + south) / 2, depth, -Math.PI / 2]
  ]) {
    const side = group(marks, x, .012, z);
    side.rotation.y = angle;
    for (let u = -length / 2 + 2; u < length / 2; u += 4) {
      for (const sign of [-1, 1]) {
        box(side, paintwork, u + sign * .18, 0, .35, .46, .01, .068).rotation.y = -sign * .62;
      }
    }
    batch(side);
    side.children[0].castShadow = false;
  }
}

function architecture(scene) {
  const gallery = group(scene);
  const finish = stairFinish();
  const stairways = flights.map(flight => stairs(gallery, flight, finish));
  const structures = [...stairways, ...arches.map(args => arch(gallery, ...args))];
  for (const [x, z, w, h, d] of towers) {
    const tower = box(gallery, plaster, x, h / 2, z, w, h, d);
    tower.rotation.y = towerAngle;
    structures.push(tower);
  }
  for (const [x, y, z, r] of [[9.1, 8.2, -24, 1.76], [-20, 4, 28, 2], [31, 7, 4, 1.8]]) {
    structures.push(oval(gallery, trim, x, y, z, r));
    shade(gallery, x, .01, z, r * 4, r * 3, .15);
  }
  crossings(gallery);
  gallery.updateMatrixWorld(true);
  return { structures, stairways };
}

export function buildGallery(scene) {
  scene.background = new T.Color(0xf6f7f8);
  scene.fog = new T.Fog(0xf6f7f8, 16, 51);
  scene.environment = studio();
  scene.environmentIntensity = .65;
  const sky = new T.HemisphereLight(0xebf2ff, 0xf1edeb, 1.08);
  scene.add(sky);
  const sun = new T.DirectionalLight(0xfff8ec, 1.88);
  sun.position.set(-20, 27, -4);
  sun.target.position.set(0, 0, 7);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -23, right: 23, top: 23, bottom: -23, near: .5, far: 85 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -.00025;
  sun.shadow.normalBias = .018;
  sun.shadow.radius = 5.1;
  scene.add(sun, sun.target);
  const floor = new T.Mesh(new T.PlaneGeometry(200, 200),
    new T.MeshStandardMaterial({ map: floorTexture(), roughness: .64, metalness: .02 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const { structures, stairways } = architecture(scene);
  const sight = new T.Raycaster();
  const direction = vec();
  const original = structures.map(part => part.material);
  const ghost = plaster.clone();
  Object.assign(ghost, { transparent: true, opacity: .105, depthWrite: false });

  function updateView(camera, subject) {
    // Keep a building from hiding the walker as the camera passes behind it.
    direction.subVectors(camera.position, subject);
    sight.far = direction.length();
    sight.set(subject, direction.normalize());
    for (let i = 0; i < structures.length; i++) structures[i].material = original[i];
    for (const hit of sight.intersectObjects(structures, false)) hit.object.material = ghost;
    // Move the shadow frustum in increments so the central lighting stays stable.
    const x = Math.round(subject.x / 16) * 16;
    const z = Math.round((subject.z - 7) / 16) * 16;
    sun.position.set(x - 20, 27, z - 4);
    sun.target.position.set(x, 0, z + 7);
  }
  function pick(ray) {
    const hit = ray.intersectObjects(structures, false).find(h => h.object.material !== ghost);
    if (!hit) return null;
    return { point: hit.point, distance: hit.distance, flight: flights[stairways.indexOf(hit.object)] };
  }
  return { updateView, pick };
}

export function plinth(parent, radius, color) {
  const base = group(parent);
  const recess = paint(0xa6a7a6);
  disc(base, recess, 0, .057, 0, radius - .105, .11, 100);
  disc(base, trim, 0, .324, 0, radius, .465, 120);
  disc(base, plaster, 0, .557, 0, radius - .012, .016, 120);
  ring(base, trim, 0, .55, 0, radius - .014, .014, 120).rotation.x = Math.PI / 2;
  ring(base, steel, 0, .103, 0, radius - .003, .005, 120).rotation.x = Math.PI / 2;
  shade(parent, 0, .008, 0, radius * 3.1, radius * 3.1, .32);
  shade(parent, 0, .015, 0, radius * 2.4, radius * 2.4, .45);
  shade(parent, 0, .568, 0, radius * 1.65, radius * 1.35, .27, color);
  shade(parent, 0, .57, 0, radius * 1.38, radius * .9, .18);
  batch(base);
}
