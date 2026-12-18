import * as T from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
const ring = new T.Group();
ring.name = 'Guy Gardner • power ring';
ring.scale.setScalar(0.001);
ring.userData = { boreDiameter: 20, units: 'millimeters before root scale', faceHeight: 18 };
let seed = 716;
const rand = () => (seed = (16807 * seed) % 2147483647) / 2147483647;
function texture(crystal) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d'),
    pixels = ctx.createImageData(512, 512);
  for (let y = 0; y < 512; y++) {
    let line = rand() * 12,
      streak = 0;
    for (let x = 0; x < 512; x++) {
      streak = streak * 0.93 + rand() - 0.5;
      const n = rand(),
        v = 153 + line + streak * 9 + 38 * n + (n > 0.994 ? 52 : 0);
      const q =
        0.8 +
        0.07 * Math.sin(x * 0.048 + Math.sin(y * 0.13)) +
        0.059 * Math.cos(y * 0.08 + x * 0.04) +
        0.058 * Math.sin(x * 0.12 + Math.cos(y * 0.07) * 3) +
        n * 0.09;
      pixels.data.set(
        crystal ? [18 * q, 225 * q, 102 * q, 255] : [v, v * 1.01, v * 1.04, 255],
        (y * 512 + x) * 4,
      );
    }
  }
  ctx.putImageData(pixels, 0, 0);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  return tex;
}
function finish(name, color, metalness, roughness, map, emissive = 0) {
  const mat = new T.MeshStandardMaterial({ color, metalness, roughness, map: map || null, emissive });
  mat.name = name;
  return mat;
}
const brushed = texture(false);
// Veins etched into the outer casting, with a smooth polished bore.
function etch() {
  const N = 512;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const ctx = c.getContext('2d'),
    im = ctx.createImageData(N, N);
  const l = Float32Array.from({ length: 256 * 256 }, rand);
  function noise(x, y) {
    const i = Math.floor(x),
      j = Math.floor(y),
      u = x - i,
      v = y - j;
    const a = i & 255,
      b = (i + 1) & 255,
      t = (j & 255) * 256,
      d = ((j + 1) & 255) * 256;
    return (l[a + t] * (1 - u) + l[b + t] * u) * (1 - v) + (l[a + d] * (1 - u) + l[b + d] * u) * v;
  }
  const h = new Float32Array(N * N);
  for (let i = 0; i < h.length; i++) {
    const x = (i % N) * 0.011,
      y = Math.floor(i / N) * 0.011;
    const t =
      noise(x, y) +
      0.38 * noise(3 * x, 3 * y) +
      0.15 * noise(8 * x, 8 * y) +
      0.068 * noise(17 * x, 17 * y) +
      0.025 * noise(47 * x, 47 * y);
    h[i] =
      0.34 * t +
      0.057 * rand() +
      0.78 * Math.exp(-Math.abs(t - 0.793) * 40) +
      0.26 * Math.exp(-Math.abs(t - 1.05) * 55);
  }
  for (let i = 0; i < h.length; i++) {
    const a = 1.66 * (h[i] - h[(i + 1) % h.length]),
      b = 1.66 * (h[i] - h[(i + N) % h.length]);
    const v = new T.Vector3(a, b, 1).normalize();
    im.data.set([128 + 127 * v.x, 128 + 127 * v.y, 128 + 127 * v.z, 255], i * 4);
  }
  ctx.putImageData(im, 0, 0);
  const tex = new T.CanvasTexture(c);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  return tex;
}
const silver = finish('Meteoric silver', 0xffffff, 0.92, 0.265, brushed);
silver.normalMap = etch();
const trim = finish('Rhodium', 0xf5f8fc, 0.98, 0.17);
const dark = finish('Polished sleeve', 0xaaaeb6, 0.94, 0.21);
function caustic() {
  const w = 512,
    c = document.createElement('canvas');
  c.width = c.height = w;
  const ctx = c.getContext('2d'),
    im = ctx.createImageData(w, w);
  const smooth = (x) => Math.max(0, Math.min(1, x));
  for (let i = 0; i < w * w; i++) {
    const x = (i % w) / w,
      y = Math.floor(i / w) / w;
    const radius = Math.hypot(x - 0.5, y - 0.5),
      a = Math.atan2(y - 0.5, x - 0.5);
    const facet =
      0.8 * Math.sin(a * 5 + radius * 7) +
      0.34 * Math.sin(49 * x - 8 * y) +
      0.22 * Math.sin(66 * y + 31 * x) +
      0.17 * Math.cos(68 * x + y * 48);
    const sw = Math.sin(12 * radius + facet + 0.62 * Math.sin(a * 3));
    const edges = Math.pow(Math.abs(Math.sin(18 * radius + facet * 0.65)), 25);
    const q = smooth(0.37 + 0.27 * sw + 0.21 * facet + 0.18 * edges + 0.048 * rand());
    im.data.set([13 + 72 * q, 50 + 205 * q, 42 + 166 * q, 255], i * 4);
  }
  ctx.putImageData(im, 0, 0);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}
const caustics = caustic();
const emerald = finish('Malachite enamel', 0x0fc782, 0.48, 0.13, caustics);
emerald.transparent = true;
emerald.opacity = 0.79;
emerald.side = T.DoubleSide;
const bright = finish('Emerald lens', 0x40df92, 0.66, 0.11, caustics, 0x001700);
const jadeEdge = finish('Prismatic ridge', 0x12be7f, 0.85, 0.106);
const core = finish('Dark emerald core', 0x02341c, 0.69, 0.17);
const glass = new T.MeshPhysicalMaterial({
  color: 0x08a960,
  metalness: 0.43,
  roughness: 0.07,
  clearcoat: 1,
  clearcoatRoughness: 0.055,
  transparent: true,
  opacity: 0.37,
  depthWrite: false,
  side: T.DoubleSide,
});
glass.name = 'Clear green crystal';
function mesh(name, geo, mat, x = 0, y = 0, z = 0) {
  if (mat === emerald || mat === bright) {
    const p = geo.attributes.position,
      uv = geo.attributes.uv;
    const size = mat === bright ? 6.5 : 17;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(
        i,
        0.5 + p.getX(i) / size,
        0.5 + (geo.type === 'LatheGeometry' ? p.getZ(i) : p.getY(i) - 10 + p.getZ(i) * 0.53) / size,
      );
  }
  geo.clearGroups();
  const obj = new T.Mesh(geo, mat);
  obj.name = name;
  obj.position.set(x, y, z);
  ring.add(obj);
  return obj;
}
function slab(name, w, h, d, x, y, z, m, r = 0.12) {
  return mesh(name, new RoundedBoxGeometry(w, h, d, 3, r), m, x, y, z);
}
// Planar face and shoulders tangent to the back of the band. The bore is circular.
function shank() {
  const shape = new T.Shape();
  shape.moveTo(-9.7, 10.82);
  shape.lineTo(9.7, 10.82);
  shape.lineTo(11.7, 6);
  shape.lineTo(12.78, 5.74);
  shape.quadraticCurveTo(13.05, 1.8, 12.9, 0);
  shape.absarc(0, 0, 12.9, 0, -Math.PI, true);
  shape.quadraticCurveTo(-13.05, 1.8, -12.78, 5.74);
  shape.lineTo(-11.7, 6);
  shape.closePath();
  const bore = new T.Path();
  bore.absarc(0, 0, 10.2, 0, Math.PI * 2, false);
  shape.holes.push(bore);
  const geo = new T.ExtrudeGeometry(shape, {
    depth: 16.3,
    bevelThickness: 0.19,
    bevelSize: 0.19,
    bevelSegments: 4,
    curveSegments: 80,
  });
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.055, uv.getY(i) * 0.055);
  const b = mesh('Broad signet shank', geo, silver, 0, 8.15, 0);
  if (!geo.index) geo.setIndex(Array.from({ length: geo.attributes.position.count }, (_, i) => i));
  geo.computeTangents();
  // Extrusion seams occasionally produce zero-area UV triangles.
  const tang = geo.getAttribute('tangent'),
    n = geo.getAttribute('normal');
  for (let i = 0; i < tang.count; i++) {
    const t = new T.Vector3().fromBufferAttribute(tang, i);
    if (!(t.length() > 0.98)) {
      const nn = new T.Vector3().fromBufferAttribute(n, i);
      t.set(1, 0, 0);
      if (Math.abs(nn.x) > 0.85) t.set(0, 1, 0);
      t.addScaledVector(nn, -t.dot(nn)).normalize();
      tang.setXYZW(i, t.x, t.y, t.z, 1);
    }
  }
  b.rotation.x = Math.PI * 0.5;
  const inner = new T.CylinderGeometry(9.984, 9.984, 16.33, 144, 1, true);
  const inside = dark.clone();
  inside.side = T.DoubleSide;
  mesh('Satin inner sleeve', inner, inside);
}
shank();
// Stepped faceted crystal rails fold down onto a silver shelf on each shoulder.
function rail(y, m, depth, offset) {
  const s = new T.Shape();
  const x = 9.43 - offset,
    z = 14.21 - offset,
    b = 11.79 - offset;
  s.moveTo(-x, z);
  s.lineTo(x, z);
  s.lineTo(b, 6.25 + offset);
  s.lineTo(b - 1.81, 6.25 + offset);
  s.lineTo(8.48 - offset, 10.93);
  s.lineTo(-8.48 + offset, 10.93);
  s.lineTo(-b + 1.81, 6.25 + offset);
  s.lineTo(-b, 6.25 + offset);
  s.closePath();
  const geo = new T.ExtrudeGeometry(s, {
    depth,
    bevelSegments: 3,
    bevelThickness: 0.14,
    bevelSize: 0.155,
  });
  mesh('Cut emerald rail', geo, m, 0, y + depth / 2, 0).rotation.x = Math.PI / 2;
}
slab('Stepped silver base', 18.91, 13.52, 1.48, 0, 0, 11.65, dark, 0.23);
for (const d of [-1, 1]) {
  rail(d * 7.46, emerald, 2.14, 0.15);
  rail(d * 7.46, glass, 2.5, 0);
  rail(d * 8.5, core, 0.06, 0.32);
  slab('Internal reflection', 18.16, 0.12, 0.07, 0, d * 6.41, 14.313, jadeEdge, 0.028);
  slab('Shadow undercut', 18.34, 0.13, 0.31, 0, d * 6.01, 12.29, core, 0.025);
}
function lathe(name, profile, m) {
  const geo = new T.LatheGeometry(
    profile.map(([x, y]) => new T.Vector2(x, y)),
    144,
  );
  return Object.assign(mesh(name, geo, m).rotation, { x: Math.PI / 2 });
}
lathe(
  'Circular crystal housing',
  [
    [3.74, 12.29],
    [7.08, 12.29],
    [7.23, 12.5],
    [7.23, 13.93],
    [7.14, 14.1],
    [6.85, 14.27],
    [5.49, 14.32],
    [4.35, 14.29],
    [4.07, 14.21],
    [3.78, 13.91],
    [3.74, 12.29],
  ],
  emerald,
);
lathe(
  'Clear beveled surround',
  [
    [3.89, 13.87],
    [4.15, 14.28],
    [4.42, 14.42],
    [5.9, 14.5],
    [6.85, 14.42],
    [7.19, 14.22],
    [7.39, 13.91],
    [7.39, 12.48],
    [7.19, 12.37],
  ],
  glass,
);
lathe(
  'Smoked inner well',
  [
    [0, 12.4],
    [3.82, 12.4],
    [3.82, 13.91],
    [3.55, 13.32],
    [0, 13.31],
  ],
  core,
);
lathe(
  'Concave chrome reflector',
  [
    [3.63, 13.45],
    [3.94, 13.91],
    [3.91, 14.03],
    [3.55, 13.95],
    [3.18, 13.65],
    [3.28, 13.44],
  ],
  trim,
);
lathe(
  'Recessed convex lens',
  [
    [0, 13.17],
    [3.17, 13.17],
    [3.15, 13.46],
    [2.91, 13.62],
    [2.43, 13.81],
    [1.68, 14.27],
    [0.64, 14.44],
    [0, 14.49],
  ],
  bright,
);
for (const [r, z, m] of [
  [3.08, 13.57, jadeEdge],
  [4.15, 14.2, core],
  [7.11, 14.12, jadeEdge],
  [7.21, 12.73, core],
])
  mesh('Reflective rim', new T.TorusGeometry(r, 0.068, 9, 128), m, 0, 0, z);
window.ready = new GLTFExporter().parseAsync(ring, { binary: true }).then((data) => {
  const a = new Uint8Array(data),
    parts = [];
  for (let i = 0; i < a.length; i += 24576)
    parts.push(btoa(String.fromCharCode(...a.subarray(i, i + 24576))));
  return parts.join('');
});
