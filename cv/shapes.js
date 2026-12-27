import * as T from './vendor/three.js';

export const tau = Math.PI * 2;
export const up = new T.Vector3(0, 1, 0);
export const vec = (x, y, z) => new T.Vector3(x, y, z);

export function group(parent, x = 0, y = 0, z = 0) {
  const part = new T.Group();
  parent.add(part);
  part.position.set(x, y, z);
  return part;
}

export function paint(color, roughness = 0.53, metalness = 0) {
  return new T.MeshStandardMaterial({ color, roughness, metalness });
}

export function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const model = new T.Mesh(geometry, material);
  model.position.set(x, y, z);
  model.castShadow = true;
  model.receiveShadow = true;
  parent.add(model);
  return model;
}

export function box(parent, mat, x, y, z, width, height, depth, rounding = 0) {
  const shape = rounding ? new T.RoundedBoxGeometry(width, height, depth, 3, rounding)
    : new T.BoxGeometry(width, height, depth);
  return mesh(parent, shape, mat, x, y, z);
}

const ball = new T.SphereGeometry(1, 28, 18);
export function oval(parent, mat, x, y, z, width, height = width, depth = width) {
  const m = mesh(parent, ball, mat, x, y, z);
  m.scale.set(width, height, depth);
  return m;
}

export function disc(parent, mat, x, y, z, radius, height, sides = 48) {
  return mesh(parent, new T.CylinderGeometry(radius, radius, height, sides), mat, x, y, z);
}

export function ring(parent, mat, x, y, z, radius, tube, sides = 80) {
  return mesh(parent, new T.TorusGeometry(radius, tube, 10, sides), mat, x, y, z);
}

export function tube(parent, mat, points, radius, steps = 48, sides = 10) {
  const path = new T.CatmullRomCurve3(points.map(([x, y, z]) => vec(x, y, z)));
  return mesh(parent, new T.TubeGeometry(path, steps, radius, sides), mat);
}

// A small set of smooth cross sections describes the silhouette of a turned object.
export function turned(parent, mat, profile, segments = 48) {
  const points = profile.map(([r, y]) => new T.Vector2(r, y));
  return mesh(parent, new T.LatheGeometry(points, segments), mat);
}

// Batch rigid details that move as a unit, preserving the groups that animate.
export function batch(parent) {
  const groups = new Map();
  for (const child of parent.children) {
    if (!child.isMesh || Array.isArray(child.material)) continue;
    const set = groups.get(child.material) || [];
    set.push(child);
    groups.set(child.material, set);
  }
  for (const [material, meshes] of groups) {
    if (meshes.length < 2) continue;
    const pieces = meshes.map(part => {
      part.updateMatrix();
      const geometry = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
      geometry.applyMatrix4(part.matrix);
      return geometry;
    });
    const combined = T.mergeGeometries(pieces);
    if (!combined) continue;
    parent.remove(...meshes);
    mesh(parent, combined, material);
  }
}

function softSpot() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [pos, alpha] of [[0, 1], [.2, .91], [.48, .55], [.76, .13], [1, 0]]) {
    g.addColorStop(pos, 'rgba(255,255,255,' + alpha + ')');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(c);
}

const shadeMap = softSpot();
export function shade(parent, x, y, z, width, depth, opacity, color = 0x3e4659) {
  const material = new T.MeshBasicMaterial({
    map: shadeMap, transparent: true, depthWrite: false, color, opacity
  });
  const s = new T.Mesh(new T.PlaneGeometry(width, depth), material);
  parent.add(s);
  s.rotation.x = -Math.PI / 2;
  s.position.set(x, y, z);
  return s;
}
