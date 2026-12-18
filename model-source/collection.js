// Dimensions are in millimeters. glTF root transforms convert to meters.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
const pi = Math.PI,
  tau = pi * 2,
  V = (...p) => new T.Vector3(...p);
const metal = (name, color, metalness = 0.92, roughness = 0.23, extra = {}) =>
  new T.MeshPhysicalMaterial({ name, color, metalness, roughness, ...extra });
const gold = metal('Antique brass', 0xc79a5e, 0.88, 0.295);
const gilt = metal('Polished gold edge', 0xffdb8c, 0.89, 0.17);
const enamel = metal('Deep bottle green', 0x003428, 0.52, 0.14, { clearcoat: 0.92 });
const smoked = metal('Smoke glass', 0x0f2422, 0.28, 0.15, {
  opacity: 0.58,
  transparent: true,
  side: T.DoubleSide,
  clearcoat: 1,
});
const jade = metal('Emerald crystal', 0x026643, 0.25, 0.13, {
  opacity: 0.72,
  transparent: true,
  clearcoat: 1,
  side: T.DoubleSide,
});
const leaf = metal('Fluorescent ridges', 0x1ace59, 0.55, 0.17, { emissive: 0x024c0c });
const optic = metal('Polished crystal', 0x028a4e, 0.18, 0.07, {
  transparent: true,
  opacity: 0.19,
  clearcoat: 1,
});
const stone = metal('Cabochon', 0x05ab6b, 0.35, 0.13, { emissive: 0x009944, clearcoat: 1 });
let seed = 7823;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function texturedMetal() {
  const N = 512,
    field = new Float32Array(N * N);
  // Cellular hammered finish with slightly irregular bright raised seams.
  const dots = Array.from({ length: 24 * 24 }, (_, i) => [
    (i % 24) + rand(),
    Math.floor(i / 24) + rand(),
  ]);
  const idx = (x, y) => ((x + N) % N) + N * ((y + N) % N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const u = (24 * x) / N + 0.041 * Math.sin((tau * 17 * y) / N),
        v = (24 * y) / N + 0.065 * Math.cos((tau * 13 * x) / N);
      let a = 9,
        b = 9;
      for (let i = Math.floor(u) - 1; i <= Math.floor(u) + 1; i++)
        for (let j = Math.floor(v) - 1; j <= Math.floor(v) + 1; j++) {
          const ii = (i + 24) % 24,
            jj = (j + 24) % 24,
            d = dots[ii + jj * 24];
          const dist = (u - d[0] - i + ii) ** 2 + (v - d[1] - j + jj) ** 2;
          if (dist < a) {
            b = a;
            a = dist;
          } else if (dist < b) b = dist;
        }
      field[idx(x, y)] = 0.77 * Math.min(1, a * 1.33) + 0.17 * Math.exp(-6 * (b - a)) + 0.033 * rand();
    }
  function map(normal) {
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const ctx = c.getContext('2d'),
      data = ctx.createImageData(N, N);
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const i = idx(x, y),
          l = field[i],
          p = V(
            field[idx(x - 1, y)] - field[idx(x + 1, y)],
            field[idx(x, y + 1)] - field[idx(x, y - 1)],
            0.69,
          ).normalize();
        data.data.set(
          normal
            ? [128 + 127 * p.x, 128 + 127 * p.y, 128 + 127 * p.z, 255]
            : [171 + 85 * l, 165 + 88 * l, 159 + 93 * l, 255],
          4 * i,
        );
      }
    ctx.putImageData(data, 0, 0);
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    if (!normal) t.colorSpace = T.SRGBColorSpace;
    return t;
  }
  return metal('Hammered copper', 0xb27e5e, 0.83, 0.362, { map: map(false), normalMap: map(true) });
}
function group(parent, name, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.name = name;
  g.position.set(x, y, z);
  parent?.add(g);
  return g;
}
function part(parent, name, geometry, material, x = 0, y = 0, z = 0) {
  geometry.clearGroups();
  const m = new T.Mesh(geometry, material);
  m.name = name;
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
const box = (g, m, w, h, d, r, x, y, z) =>
  part(g, 'Beveled bar', new RoundedBoxGeometry(w, h, d, 3, r), m, x, y, z);
const disc = (g, m, r, d, z) => {
  const o = part(g, 'Turned collar', new T.CylinderGeometry(r, r, d, 80), m, 0, 0, z);
  o.rotation.x = pi / 2;
  return o;
};
const torus = (g, m, r, t, z) =>
  part(g, 'Concentric rim', new T.TorusGeometry(r, t, 10, 96), m, 0, 0, z);
const ball = (g, m, r, z, s = 1) => {
  const o = part(g, 'Polished lens', new T.SphereGeometry(r, 64, 36), m, 0, 0, z);
  o.scale.z = s;
  return o;
};
function tube(g, m, points, r, closed = false, segments = 96) {
  const curve = new T.CatmullRomCurve3(
    points.map((p) => V(...p)),
    closed,
  );
  return part(g, 'Bent rail', new T.TubeGeometry(curve, segments, r, 10, closed), m);
}
function contour(g, m, points, depth, z, bevel = 0.4) {
  const s = new T.Shape(points.map((p) => new T.Vector2(...p)));
  return part(
    g,
    'Cut crystal',
    new T.ExtrudeGeometry(s, { depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3 }),
    m,
    0,
    0,
    z,
  );
}
function spin(g, m, pts) {
  return part(
    g,
    'Machined profile',
    new T.LatheGeometry(
      pts.map((p) => new T.Vector2(...p)),
      96,
    ),
    m,
  );
}
// A softly triangular outline, with a radiused corner at each vertex.
function tri(r, y) {
  const path = [];
  const axis = (i) => V(Math.sin((i * tau) / 3) * r, y, Math.cos((i * tau) / 3) * r);
  for (let i = 0; i < 3; i++) {
    const p = axis(i),
      start = p.clone().lerp(axis(i - 1), 0.205),
      end = p.clone().lerp(axis(i + 1), 0.205);
    for (let j = 0; j < 10; j++) {
      const u = j / 10,
        a = start.clone().lerp(p, u).lerp(p.clone().lerp(end, u), u);
      path.push(a);
    }
    for (let j = 0; j < 14; j++) path.push(end.clone().lerp(axis(i + 1).lerp(p, 0.205), j / 14));
  }
  // Flat side faces the viewer.
  return path.map((v) => [-v.x, y, -v.z]);
}
function skin(g, m, rows) {
  const pos = [],
    uv = [],
    idx = [],
    n = rows[0].length;
  rows.forEach((row, j) => {
    for (let i = 0; i <= n; i++) {
      pos.push(...row[i % n]);
      uv.push(i / n, j / (rows.length - 1));
      if (j && i) {
        const k = j * (n + 1) + i;
        idx.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1);
      }
    }
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return part(g, 'Contoured wall', geo, m);
}
function crystalTexture(material) {
  const N = 256;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const ctx = c.getContext('2d');
  const pixels = ctx.createImageData(N, N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const a = (x * tau) / N,
        b = (y * tau) / N;
      const n =
        Math.sin(5 * a + Math.cos(9 * b) * 2) +
        Math.sin(14 * b + Math.sin(11 * a + 3 * b) * 2) +
        0.5 * Math.sin(33 * a - 24 * b);
      const v = 155 + rand() * 25 + 33 * n;
      pixels.data.set([v, v, v, 255], 4 * (y * N + x));
    }
  ctx.putImageData(pixels, 0, 0);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  material.map = t;
}
crystalTexture(enamel);
crystalTexture(jade);
crystalTexture(smoked);
crystalTexture(stone);
stone.emissiveMap = stone.map;
// A single continuous ribbed shell. The gold seams follow the shell in UV space.
function obsidianMap() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#444444';
  ctx.fillRect(0, 0, 1024, 512);
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < 390 * 4 ** pass; i++) {
      const x = rand() * 1024,
        y = rand() * 512,
        w = (110 * rand()) / 2 ** pass;
      const shade = Math.floor(25 + rand() ** 2 * 230);
      ctx.globalAlpha = 0.79 - 0.24 * pass;
      ctx.fillStyle = 'rgb(' + [shade, shade, shade] + ')';
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let j = 0; j < 3; j++) ctx.lineTo(x + (rand() - 0.5) * w * 2, y + (rand() - 0.5) * w * 2);
      ctx.fill();
    }
  }
  const texture = new T.CanvasTexture(c);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}
function darkLantern() {
  const root = group(null, 'Black and gold battery');
  const body = group(root, 'Pressed obsidian', 0, -36, 0);
  const black = metal('Carbon black', 0x191819, 0.77, 0.237);
  const shell = metal('Obsidian ribs', 0x303134, 0.49, 0.184, {
    clearcoat: 0.73,
    clearcoatRoughness: 0.165,
    map: obsidianMap(),
  });
  const seam = metal('Fine gold repairs', 0xb99150, 0.83, 0.29);
  const aged = metal('Burnished bronze', 0x8e6938, 0.91, 0.335);
  const tubeGold = metal('Satin gold', 0xc69b5e, 0.84, 0.32);
  const radii = [
    [0, 84],
    [14, 82],
    [26, 75],
    [35, 69],
    [44, 68.25],
    [62, 71],
    [89, 79],
    [103, 82],
  ];
  function radius(y) {
    const v = Math.abs(y);
    let i = 1;
    while (i < radii.length - 1 && v > radii[i][0]) i++;
    const [a, u] = radii[i - 1],
      [b, w] = radii[i];
    const ridge = v < 32 || v > 104 ? 0 : 3.6 * (0.5 - 0.5 * Math.cos((tau * (v - 32)) / 6)) ** 0.55;
    return u + ((w - u) * (v - a)) / (b - a) + ridge;
  }
  const rows = [];
  for (let i = -208; i <= 208; i++) rows.push(tri(radius(i / 2), i / 2));
  const vessel = skin(body, shell, rows);
  const tex = vessel.geometry.attributes.uv;
  for (let i = 0; i < tex.count; i++) tex.setX(i, tex.getX(i));
  // Narrow mended fractures in the glass. Each lies flush with the changing radius.
  const surface = tri(1, 0);
  function point(t, y) {
    const u = (t + surface.length) % surface.length,
      i = Math.floor(u),
      k = u - i;
    const [ax, , az] = surface[i],
      [bx, , bz] = surface[(i + 1) % surface.length],
      r = radius(y) + 0.23;
    return [(ax + k * (bx - ax)) * r, y, (az + k * (bz - az)) * r];
  }
  for (let i = 0; i < 9; i++) {
    const t = i * 8 + rand() * 3;
    let x = t,
      v = rand() - 0.5;
    const path = [];
    for (let y = -103; y < 104; y += 0.5) {
      if (!(y % 5)) v = (rand() - 0.5) * 0.21;
      x += v * 0.43 + (rand() - 0.5) * 0.045;
      path.push(point(x, y));
    }
    tube(body, seam, path, 0.22 + rand() * 0.25, false, 295);
    for (let j = 0; j < 3; j++) {
      const branch = [],
        k = 25 + Math.floor(rand() * 320),
        sgn = rand() < 0.5 ? -1 : 1;
      const base = path[k];
      let a = 0,
        d = 100;
      for (let q = 0; q < 72; q += 0.1) {
        const p = point(q, base[1]),
          dist = Math.hypot(p[0] - base[0], p[2] - base[2]);
        if (dist < d) {
          d = dist;
          a = q;
        }
      }
      for (let l = 0; l < 42; l++) {
        branch.push(point(a, base[1] + l * 0.49));
        a += sgn * (rand() * 0.2);
      }
      tube(body, seam, branch, 0.17, false, 36);
    }
  }
  for (const s of [-1, 1]) {
    const profile = [
      [102, 80],
      [104, 84],
      [106, 84],
      [108, 81],
      [110, 81],
      [111, 77],
      [111, 72],
      [114, 69],
      [115, 65],
      [116, 48],
      [118, 43],
      [119, 37],
      [119, 1],
    ];
    skin(
      body,
      aged,
      (s === 1 ? profile : profile.reverse()).map(([h, r]) => tri(r, s * h)),
    );
    for (const [h, r, mat, d] of [
      [103, 83, black, 1.1],
      [106, 83, gold, 1.6],
      [110, 79, gilt, 0.66],
      [112, 71, black, 1.42],
      [115, 63, gold, 1.12],
      [117, 49, aged, 1.4],
      [119, 37, gold, 1.34],
      [119, 26, black, 1.23],
      [119, 14, gold, 1.38],
    ]) {
      tube(body, mat, tri(r, s * h), d, true, 144);
    }
    tube(body, tubeGold, tri(93, s * 9.7), 2.76, true, 180);
  }
  const socket = group(body, 'Recessed square coupling', 0, 0, 42);
  const shellProfile = [
    [0, -6],
    [21, -6],
    [24, -1],
    [26.8, 4],
    [27, 7],
    [26, 10],
    [24, 11],
    [24, 13],
    [22, 15],
    [21, 15],
    [20, 16],
    [18, 17],
    [17, 16],
    [16, 15],
    [0, 15],
  ];
  spin(socket, black, shellProfile).rotation.x = pi / 2;
  for (const [z, r, w, m] of [
    [3, 26, 1, aged],
    [6, 26.7, 0.68, gold],
    [8.8, 26, 0.74, aged],
    [11.2, 24.2, 0.87, gold],
    [13.1, 23.5, 0.57, aged],
    [14.4, 22.4, 0.48, gold],
    [15.1, 21, 0.49, black],
    [16, 19.8, 0.74, gold],
    [17, 18.4, 0.57, gilt],
  ])
    torus(socket, m, r, w, z);
  // The pierced top plate sits above the contact, so the ring actually enters the socket.
  const plate = new T.Shape();
  plate.absarc(0, 0, 17.6, 0, tau, false);
  const opening = new T.Path();
  opening.moveTo(-9.6, -10.5);
  opening.lineTo(-11, -9.2);
  opening.lineTo(-11, 9.2);
  opening.lineTo(-9.6, 10.5);
  opening.lineTo(9.6, 10.5);
  opening.lineTo(11, 9.2);
  opening.lineTo(11, -9.2);
  opening.lineTo(9.6, -10.5);
  opening.closePath();
  plate.holes.push(opening);
  part(
    socket,
    'Pierced brass plate',
    new T.ExtrudeGeometry(plate, {
      depth: 2.3,
      curveSegments: 48,
      bevelSize: 0.32,
      bevelThickness: 0.32,
      bevelSegments: 3,
    }),
    gold,
    0,
    0,
    15,
  );
  disc(socket, black, 13.8, 0.25, 15.16);
  disc(socket, aged, 6, 0.6, 15.5);
  torus(socket, gilt, 5.25, 0.56, 15.88);
  disc(socket, black, 2.4, 0.26, 15.86);
  torus(socket, gold, 1.89, 0.23, 16);
  for (const s of [-1, 1]) {
    const screw = group(socket, 'Recessed screw', s * 14.1, 0, 17.6);
    disc(screw, black, 2.05, 0.43, 0);
    torus(screw, gilt, 2.11, 0.24, 0.22);
    disc(screw, aged, 1.46, 0.31, 0.23);
    box(screw, black, 2.24, 0.54, 0.23, 0.1, 0, 0, 0.35).rotation.z = s * 0.76;
    for (const t of [-1, 1]) {
      box(socket, aged, 7, 7.25, 7, 1.84, 26 * s, 9.7 * t, 4.8);
      box(socket, gold, 1, 6.92, 6.85, 0.4, 30 * s, 9.7 * t, 4.64);
    }
  }
  const hanger = group(body, 'Pivot and bail', 0, 119, 0);
  spin(hanger, aged, [
    [0, -0.2],
    [30, -0.2],
    [30, 2],
    [23, 4],
    [21, 6],
    [13, 8],
    [12, 22],
    [10, 24],
    [0, 24],
  ]);
  for (const [y, r] of [
    [1, 29],
    [4, 22],
    [7, 15],
    [22, 11],
  ]) {
    const rim = torus(hanger, gold, r, 0.97, 0);
    rim.rotation.x = pi / 2;
    rim.position.y = y;
  }
  const path = [
    [-10, 15, 0],
    [-25, 18, 0],
    [-35, 26, 0],
    [-54, 58, 0],
    [-56, 67, 0],
    [-51, 75, 0],
    [-43, 77, 0],
    [43, 77, 0],
    [51, 75, 0],
    [56, 67, 0],
    [54, 58, 0],
    [35, 26, 0],
    [25, 18, 0],
    [10, 15, 0],
  ];
  tube(hanger, tubeGold, path, 3.3, false, 160);
  for (const s of [-1, 1]) {
    const hinge = group(hanger, 'Pivot', s * 12, 15, 0);
    hinge.rotation.y = (pi / 2) * s;
    disc(hinge, gold, 7, 8, 0);
    torus(hinge, gilt, 6, 0.76, 3.9);
  }
  return root;
}
function prism() {
  const root = group(null, '2011 alien battery');
  const g = group(root, 'Carved body', 0, -7, 0);
  const rock = metal('Volcanic glass', 0x03412a, 0.49, 0.215, {
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
    map: obsidianMap(),
  });
  const facets = metal('Jade strata', 0x00984e, 0.34, 0.13, { clearcoat: 1, map: obsidianMap() });
  const skinGlass = metal('Jade sheath', 0x00954c, 0.32, 0.136, {
    transparent: true,
    opacity: 0.39,
    clearcoat: 0.95,
    side: T.DoubleSide,
  });
  const incision = metal('Obsidian recess', 0x041711, 0.71, 0.19);
  const rib = metal('Luminous filament', 0x19ee45, 0.16, 0.14, { emissive: 0x00ad26 });
  const strap = metal('Handle inlay', 0xbda575, 0.67, 0.316);
  // Varying rounded sections, twisted towards the aperture, form the handle, body and split foot.
  function loft(parent, mat, levels, softness = 0.73) {
    const curves = Array.from({ length: 44 }, (_, i) => {
      const t = (tau * i) / 44;
      const soften = (v) => Math.sign(v) * Math.abs(v) ** softness;
      return new T.CatmullRomCurve3(
        levels.map(([y, x, z, w, d, twist = 0]) => {
          const a = w * soften(Math.sin(t)),
            b = d * soften(Math.cos(t));
          return V(
            x + a * Math.cos(twist) + b * Math.sin(twist),
            y,
            z + b * Math.cos(twist) - a * Math.sin(twist),
          );
        }),
      );
    });
    const rows = Array.from({ length: 75 }, (_, i) => curves.map((c) => c.getPoint(i / 74).toArray()));
    const cap = (row, level) =>
      row.map((p) => p.map((v, i) => 0.001 * v + 0.999 * [level[1], level[0], level[2]][i]));
    return skin(parent, mat, [cap(rows[0], levels[0]), ...rows, cap(rows.at(-1), levels.at(-1))]);
  }
  loft(
    g,
    rock,
    [
      [-137, 0, 0, 23, 27],
      [-129, 0, 0, 24, 28],
      [-86, 0, 0, 21, 27],
      [-62, 0, 0, 33, 36],
      [-44, 0, 0, 48, 47],
      [-12, 0, 0, 64, 53],
      [12, 0, 0, 64, 53],
      [44, 0, 0, 48, 47],
      [63, 0, 0, 25, 33],
      [75, 0, 0, 4, 16],
    ],
    0.97,
  );
  for (const s of [-1, 1]) {
    const outer = [
      [-137, 26, 0, 16, 32],
      [-119, 23, 0, 14, 30],
      [-92, 20, 0, 14, 31],
      [-74, 26, 0, 16, 35],
      [-48, 41, 0, 16, 38],
      [-20, 52, 0, 18, 38],
      [0, 55, 0, 18, 37],
      [24, 52, 0, 16, 37],
      [49, 41, 0, 15, 31],
      [75, 26, 0, 17, 25],
      [95, 26, 0, 11, 21],
      [121, 30, 0, 6.9, 16],
      [147, 31, 0, 6.5, 15],
    ];
    const mirror = (lev) => lev.map(([y, x, z, w, d, r = 0]) => [y, s * x, z, w, d, s * r]);
    loft(g, rock, mirror(outer), 0.47);
    loft(g, skinGlass, mirror(outer.map(([y, x, z, w, d]) => [y, x, z, w + 1.48, d + 1.2])), 0.56);
    for (const f of [-1, 1]) {
      const fluke = mirror([
        [-136, 19, 25, 13, 10, -0.24],
        [-113, 16, 24, 10, 11, -0.27],
        [-85, 13, 26, 8, 12, -0.4],
        [-69, 19, 32, 10, 13, -0.56],
        [-51, 34, 36, 9, 14, -0.7],
        [-25, 49, 35, 10, 17, -0.72],
        [0, 53, 28, 10, 16, -0.83],
        [27, 48, 33, 9, 16, -0.72],
        [49, 34, 38, 8, 13, -0.62],
        [65, 19, 30, 9, 13, -0.58],
        [78, 16, 22, 9, 9, -0.46],
        [111, 28, 12, 5, 5, -0.16],
        [145, 32, 12, 3, 3],
      ]).map(([y, x, z, w, d, r]) => [y, x, z * f, w, d, r * f]);
      loft(g, facets, fluke, 0.61);
      loft(
        g,
        skinGlass,
        fluke.map(([y, x, z, w, d, r]) => [y, x, z, w + 1.5, d + 1.4, r]),
        0.62,
      );
      // Raised veins branch from the join beneath the socket and meet the grip.
      tube(
        g,
        enamel,
        [
          [s * 8, -134, f * 33],
          [s * 5, -91, f * 32],
          [s * 10, -63, f * 45],
          [s * 35, -41, f * 51],
          [s * 48, -11, f * 43],
          [s * 44, 28, f * 46],
          [s * 21, 54, f * 48],
          [s * 7, 76, f * 26],
          [s * 27, 125, f * 14],
        ],
        2.16,
      );
      tube(
        g,
        jade,
        [
          [s * 30, -132, f * 29],
          [s * 22, -95, f * 32],
          [s * 39, -55, f * 45],
          [s * 59, -13, f * 36],
          [s * 58, 15, f * 36],
          [s * 45, 47, f * 38],
          [s * 32, 74, f * 22],
          [s * 34, 124, f * 13],
        ],
        1.54,
      );
      tube(
        g,
        rock,
        [
          [s * 7, -133, f * 31],
          [s * 2, -85, f * 32],
          [0, -62, f * 48],
          [0, -45, f * 53],
        ],
        3.5,
      );
    }
    box(g, rock, 13, 16, 31, 2, s * 31, 141, 0);
    box(g, rock, 36, 3, 65, 1.33, s * 23, -136, 0);
  }
  box(g, incision, 53, 19, 29, 2.4, 0, 139, 0);
  box(g, strap, 46, 17.4, 30.2, 1.43, 0, 139, 0);
  for (const s of [-1, 1]) box(g, gold, 44, 1.1, 30.7, 0.4, 0, 139 + 7 * s, 0);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(139, 111, 4, 128, 128, 126);
  grad.addColorStop(0, '#fcff88');
  grad.addColorStop(0.36, '#aaff00');
  grad.addColorStop(0.72, '#01e841');
  grad.addColorStop(1, '#002b0f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  const core = metal('Plasma seed', 0x183619, 0.23, 0.13, {
    emissive: 0xeaffbb,
    emissiveMap: tex,
    clearcoat: 1,
  });
  const crystal = metal('Aperture glass', 0x00e544, 0.23, 0.14, {
    emissive: 0x00a620,
    emissiveMap: obsidianMap(),
  });
  for (const a of [0, pi / 2, pi, pi * 1.5]) {
    const wheel = group(g, 'Living aperture');
    wheel.rotation.y = a;
    const side = Math.abs(Math.sin(a)) > 0.8;
    const port = group(wheel, 'Iris', 0, 0, side ? 68 : 46);
    port.scale.set(side ? 0.53 : 1, side ? 0.62 : 1, side ? 0.49 : 1);
    if (side) port.position.y = -2;
    spin(port, rock, [
      [0, -17],
      [48, -14],
      [54, -6],
      [55, 0],
      [52, 7],
      [49, 9],
      [44, 11],
      [40, 10],
      [38, 6],
      [0, 5],
    ]).rotation.x = pi / 2;
    torus(port, facets, 49.3, 2.33, 8);
    torus(port, incision, 46.8, 2.4, 9);
    disc(port, crystal, 45, 6, 8);
    for (let i = 0; i < 10; i++) {
      const d = 10.9 + Math.sin(i * 0.32) * 1.08;
      torus(port, i % 3 ? rib : leaf, 28.5 + i * 1.7, 0.69, d);
    }
    torus(port, incision, 26.7, 2.71, 11);
    torus(port, facets, 24.5, 1.37, 11.5);
    const orb = ball(port, core, 23.5, 9, 0.51);
    const { position: p, uv } = orb.geometry.attributes;
    for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / 47, 0.5 + p.getY(i) / 47);
    ball(port, optic, 23.9, 9, 0.53);
    for (const s of [-1, 1]) {
      box(port, rock, 4.7, 19, 5, 1.24, 0, s * 42, 12);
      box(port, facets, 2.1, 12, 3, 1, 0, s * 40, 13);
      const br = group(port, 'Divided crest', 0, 0, 4);
      br.rotation.z = s === 1 ? 0 : pi;
      loft(br, rock, [
        [41, 0, 6, 3, 2],
        [48, 0, 4, 6, 5],
        [57, 0, -4, 8, 6],
        [70, 0, -17, 5, 6],
        [75, 0, -28, 0.7, 1],
      ]);
    }
  }
  return root;
}
function signet() {
  const g = group(null, 'Gilded Emerald');
  g.userData.boreDiameter = 20;
  const copper = texturedMetal();
  const section = new T.Shape();
  section.moveTo(-9, 11.27);
  section.lineTo(9, 11.27);
  section.lineTo(11.83, 5);
  section.quadraticCurveTo(12.52, 2, 12.4, 0);
  section.absarc(0, 0, 12.4, 0, -pi, true);
  section.quadraticCurveTo(-12.52, 2, -11.83, 5);
  section.closePath();
  const hole = new T.Path();
  hole.absarc(0, 0, 10.16, 0, tau, false);
  section.holes.push(hole);
  const shank = new T.ExtrudeGeometry(section, {
    depth: 16,
    bevelSize: 0.16,
    bevelThickness: 0.17,
    bevelSegments: 4,
    curveSegments: 80,
  });
  const p = shank.attributes.position,
    u = shank.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i) - 8;
    p.setZ(i, z * (0.705 + 0.023 * y));
    const rim = Math.abs(shank.attributes.normal.getZ(i)) > 0.55;
    u.setXY(i, (rim ? x : Math.atan2(x, y) * 11.8) / 36, (rim ? y : z) / 36);
  }
  shank.computeVertexNormals();
  shank.setIndex(Array.from({ length: p.count }, (_, i) => i));
  shank.computeTangents();
  const tangent = shank.attributes.tangent;
  for (let i = 0; i < tangent.count; i++) {
    const normal = V().fromBufferAttribute(shank.attributes.normal, i);
    const t = V().fromBufferAttribute(tangent, i);
    if (t.length() < 0.99 || !isFinite(t.x) || Math.abs(t.dot(normal)) > 0.0001) {
      const fallback = Math.abs(normal.x) < 0.85 ? V(1, 0, 0) : V(0, 1, 0);
      fallback.addScaledVector(normal, -fallback.dot(normal)).normalize();
      tangent.setXYZW(i, fallback.x, fallback.y, fallback.z, 1);
    }
  }
  part(g, 'Tapered hammered shank', shank, copper).rotation.x = pi / 2;
  const sleeve = spin(g, metal('Polished sleeve', 0x8e7960, 0.94, 0.245), [
    [10, 7.88],
    [9.98, 7.7],
    [9.98, -7.7],
    [10, -7.88],
  ]);
  const a = sleeve.geometry.attributes.position;
  for (let i = 0; i < a.count; i++) a.setY(i, a.getY(i) * (0.705 + 0.023 * a.getZ(i)));
  sleeve.geometry.computeVertexNormals();
  // The crossbars sweep down over the shoulders, narrowing into the sides.
  const dark = metal('Malachite enamel', 0x004a34, 0.49, 0.158, {
    clearcoat: 1,
    clearcoatRoughness: 0.065,
  });
  const cut = metal('Faceted emerald edges', 0x00bf69, 0.34, 0.103, { clearcoat: 1 });
  const layer = metal('Cast emerald', 0x006545, 0.34, 0.118, {
    opacity: 0.65,
    transparent: true,
    clearcoat: 1,
  });
  crystalTexture(dark);
  crystalTexture(cut);
  const ringProfile = [
    [0, 0],
    [8.68, 0],
    [8.96, 0.22],
    [9.02, 1.25],
    [9.02, 3],
    [8.85, 3.48],
    [8.65, 3.56],
    [5.94, 3.56],
    [5.81, 3.48],
    [5.68, 3.25],
    [5.68, 3.09],
    [5.53, 3.07],
    [5.53, 2.9],
    [5.37, 2.89],
    [5.37, 2.71],
    [5.18, 2.68],
    [5.02, 2.42],
    [4.76, 2.29],
    [0, 2.29],
  ];
  const bezel = group(g, 'Stepped emerald bezel', 0, 0, 11.11);
  spin(bezel, dark, ringProfile).rotation.x = pi / 2;
  torus(bezel, cut, 8.94, 0.11, 1.44);
  torus(bezel, layer, 8.91, 0.12, 2.94);
  for (const s of [-1, 1]) {
    const outline = [
      [-12.76, 2],
      [-12.59, 4.72],
      [-9.49, 14.36],
      [-9.23, 14.57],
      [9.23, 14.57],
      [9.49, 14.36],
      [12.59, 4.72],
      [12.76, 2],
      [11.85, 2],
      [8.42, 10.71],
      [-8.42, 10.71],
      [-11.85, 2],
    ];
    function bar(mat, w, b, dx, dy) {
      const o = contour(
        g,
        mat,
        outline.map(([x, y]) => [x * dx, y + dy]),
        w,
        0,
        b,
      );
      o.rotation.x = pi / 2;
      o.position.y = s * 7.48 + w / 2;
      const pos = o.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const k = Math.max(0, Math.min(1, (13.8 - pos.getY(i)) / 11.8));
        pos.setZ(i, pos.getZ(i) * (1 - 0.22 * k) + s * 2.14 * k + w * 0.11 * k);
      }
      o.geometry.computeVertexNormals();
    }
    bar(layer, 3.01, 0.135, 1, -0.14);
    bar(dark, 2.64, 0.083, 0.994, -0.16);
    for (const sign of [-1, 1]) {
      const wing = contour(
        g,
        layer,
        [
          [8.4, 13.54],
          [9.48, 13.7],
          [12.39, 4.68],
          [12.54, 2.66],
          [11.44, 4.08],
          [8.3, 10.88],
        ],
        1.6,
        0,
        0.09,
      );
      wing.rotation.x = pi / 2;
      wing.scale.x = sign;
      wing.position.y = s * 5.32 + 0.8;
      const pos = wing.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const k = Math.max(0, (14 - pos.getY(i)) / 11.8);
        pos.setZ(i, pos.getZ(i) + s * 2.13 * k);
      }
      wing.geometry.computeVertexNormals();
    }
  }
  const seat = metal('Pale gold collet', 0xffe5b7, 0.93, 0.17);
  torus(bezel, seat, 4.42, 0.244, 2.58);
  torus(bezel, seat, 4.64, 0.055, 2.52);
  // Small internal facets underneath a single polished curved optical surface.
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(215, 312, 14, 256, 256, 258);
  grad.addColorStop(0, '#338865');
  grad.addColorStop(0.63, '#004526');
  grad.addColorStop(1, '#000904');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 720; i++) {
    const t = tau * rand(),
      r = 242 * Math.sqrt(rand()),
      x = 256 + r * Math.cos(t),
      y = 256 + r * Math.sin(t),
      size = (5 + rand() * 55) * (0.42 + r / 320);
    ctx.fillStyle = ['#00ff7a', '#00be52', '#050b0b', '#00301b', '#071e16', '#00673c', '#000b07'][
      Math.floor(rand() * 7)
    ];
    ctx.globalAlpha = 0.04 + rand() ** 2 * 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let j = 0; j < 3; j++) ctx.lineTo(x + (rand() - 0.5) * size, y + (rand() - 0.5) * size * 1.6);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  const gem = metal('Emerald lens', 0xffffff, 0.28, 0.095, {
    map: tex,
    emissiveMap: tex,
    emissive: 0x3eaa6c,
    clearcoat: 1,
  });
  const lens = ball(bezel, gem, 4.22, 2.17, 0.453);
  const { uv, position: xyz } = lens.geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + xyz.getX(i) / 8.44, 0.5 + xyz.getY(i) / 8.44);
  ball(bezel, optic, 4.23, 2.17, 0.46);
  return g;
}
window.buildModel = async (key) => {
  const object = { DarkLantern: darkLantern, PrismLantern: prism, GildedEmerald: signet }[key]();
  object.scale.setScalar(0.001);
  const data = await new GLTFExporter().parseAsync(object, { binary: true });
  const a = new Uint8Array(data),
    chunks = [];
  for (let i = 0; i < a.length; i += 24576)
    chunks.push(btoa(String.fromCharCode(...a.subarray(i, i + 24576))));
  return chunks.join('');
};
