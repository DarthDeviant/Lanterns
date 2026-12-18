// Side-on power battery. The ring and port share an axis and contact plane.
import * as T from '../assets/three.js?v=5';
import { studio } from '../ring.js?v=13';
export function makeLantern(canvas) {
  const scene = new T.Scene(),
    rig = new T.Group();
  scene.add(rig);
  scene.environment = studio();
  scene.environmentIntensity = 0.42;
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.85;
  const camera = new T.OrthographicCamera(-2, 2, 1, -1, 0.01, 20);
  camera.position.z = 9;
  const key = new T.DirectionalLight(0xffe8bd, 1.53);
  key.position.set(-4, 6, 4);
  scene.add(key);
  const rim = new T.DirectionalLight(0x9bffdb, 1.48);
  rim.position.set(3, 1, -3);
  scene.add(rim);
  const lamp = new T.PointLight(0x00ff98, 0, 4);
  lamp.position.set(0, -0.71, 1.82);
  rig.add(lamp);
  const grain = document.createElement('canvas');
  grain.width = grain.height = 512;
  const g = grain.getContext('2d');
  let n = 17;
  const rand = () => (n = (16807 * n) % 2147483647) / 2147483647;
  for (let s = 64; s >= 1; s /= 2) {
    g.globalAlpha = s === 64 ? 1 : 0.51;
    for (let x = 0; x < 512; x += s)
      for (let y = 0; y < 512; y += s) {
        const l = Math.floor(rand() * 243);
        g.fillStyle = 'rgb(' + [l, l, l].join(',') + ')';
        g.fillRect(x, y, s, s);
      }
  }
  const map = new T.CanvasTexture(grain);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(3, 1);
  const metal = (color, roughness = 0.33, metalness = 0.85, bumpScale = 0.035) =>
    new T.MeshStandardMaterial({ color, metalness, roughness, bumpMap: map, bumpScale });
  const brass = metal(0x916c37),
    gold = metal(0xb6985a, 0.39),
    nickel = metal(0x776958, 0.48, 0.86, 0.024),
    black = metal(0x241c12, 0.48),
    jade = metal(0x114a31, 0.28, 0.7);
  const glass = metal(0x003728, 0.19, 0.58, 0.03);
  // Overlapping fracture planes in the cast glass. Use their edges for
  // relief and a separate emissive channel for light transmitted through them.
  const pane = document.createElement('canvas');
  pane.width = 1024;
  pane.height = 512;
  const cg = pane.getContext('2d');
  cg.fillStyle = '#111';
  cg.fillRect(0, 0, 1024, 512);
  for (let pass = 0; pass < 4; pass++) {
    const spread = 110 / 2 ** pass;
    for (let i = 0; i < 260 * 4 ** pass; i++) {
      const x = rand() * 1024,
        y = rand() * 512,
        r = (0.3 + rand()) * spread;
      const grey = Math.round(15 + 235 * rand() ** 2);
      cg.beginPath();
      cg.moveTo(x, y);
      for (let j = 0; j < 2; j++) cg.lineTo(x + r * (rand() * 2 - 1), y + r * (rand() * 2 - 1));
      cg.closePath();
      cg.globalAlpha = 0.82 / (1 + pass);
      cg.fillStyle = 'rgb(' + [grey, grey, grey].join(',') + ')';
      cg.fill();
      cg.strokeStyle = rand() < 0.65 ? '#fff' : '#000';
      cg.lineWidth = 0.78;
      cg.stroke();
    }
  }
  const fracture = new T.CanvasTexture(pane);
  fracture.wrapS = fracture.wrapT = T.RepeatWrapping;
  fracture.repeat.set(2, 1);
  glass.emissiveMap = glass.bumpMap = fracture;
  glass.emissive.setHex(0x00ffb5);
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `
  #include <emissivemap_fragment>
  float caustic = pow(max(0.0,emissiveColor.r),1.9);
  float hotspot = exp(-length((vEmissiveMapUv - vec2(0.22,0.5))*vec2(4.,3.5)));
  totalEmissiveRadiance = emissive * (0.05 + 3.2*caustic) * (0.11+3.65*hotspot);
 `,
    );
  };

  const flare = metal(0x056939, 0.17, 0.4);
  function add(shape, mat, y = 0, z = 0, turn = 0) {
    const mesh = new T.Mesh(shape, mat);
    mesh.position.set(0, y, z);
    mesh.rotation.x = turn;
    rig.add(mesh);
    return mesh;
  }
  function spin(mat, ...points) {
    const geo = new T.LatheGeometry(
      points.map(([r, y]) => new T.Vector2(r, y)),
      128,
    );
    if (mat === glass) {
      const { uv, position } = geo.attributes;
      for (let i = 0; i < uv.count; i++) uv.setY(i, (position.getY(i) + 1.71) * 0.5);
    }
    return add(geo, mat);
  }
  function hoop(mat, r, t, y, z = 0, vertical = false) {
    return add(new T.TorusGeometry(r, t, 16, 120), mat, y, z, vertical ? 0 : Math.PI / 2);
  }
  // Flared base, lacquered body and bottle neck.
  spin(
    brass,
    [0, -2.43],
    [0.77, -2.43],
    [0.9, -2.39],
    [0.934, -2.33],
    [0.934, -2.29],
    [0.807, -2.01],
    [0.81, -1.96],
    [0.776, -1.94],
    [0, -1.94],
  );
  spin(nickel, [0.929, -2.29], [0.868, -2.12]);
  hoop(gold, 0.91, 0.033, -2.33);
  hoop(black, 0.858, 0.018, -2.11);
  hoop(gold, 0.81, 0.032, -1.98);
  spin(
    glass,
    [0.71, -1.95],
    [0.748, -1.9],
    [0.76, -1.8],
    [0.82, -1.67],
    [0.84, -1.54],
    [0.815, -1.33],
    [0.786, -1.23],
    [0.786, -0.22],
    [0.815, -0.14],
    [0.78, 0.05],
    [0.68, 0.25],
    [0.66, 0.5],
  );
  for (const [r, y, t] of [
    [0.738, -1.84, 0.038],
    [0.811, -1.65, 0.044],
    [0.83, -1.53, 0.04],
    [0.81, -1.39, 0.03],
    [0.79, -1.25, 0.044],
    [0.796, -0.23, 0.042],
    [0.785, -0.08, 0.046],
    [0.751, 0.054, 0.042],
    [0.715, 0.16, 0.04],
    [0.67, 0.29, 0.032],
    [0.67, 0.4, 0.034],
  ])
    hoop(glass, r, t, y);
  for (const y of [-0.415, -1.005]) {
    hoop(brass, 1.016, 0.043, y);
    for (const dir of [-1, 1])
      add(new T.CylinderGeometry(0.05, 0.05, 0.23, 16), brass, y, 0.9 * dir, Math.PI / 2);
  }
  // Machined lid and suspension ring.
  spin(
    brass,
    [0, 0.465],
    [0.698, 0.465],
    [0.737, 0.5],
    [0.737, 0.6],
    [0.687, 0.67],
    [0.696, 0.947],
    [0.746, 0.967],
    [0.746, 1.006],
    [0.71, 1.047],
    [0.24, 1.078],
    [0, 1.078],
  );
  spin(nickel, [0.697, 0.655], [0.699, 0.953]);
  for (const y of [0.51, 0.63, 0.962, 1.016]) hoop(gold, 0.731, 0.025, y);
  for (const y of [0.697, 0.91]) hoop(black, 0.699, 0.006, y);
  add(new T.SphereGeometry(0.243, 48, 32), brass, 1.071).scale.y = 1.73;
  hoop(gold, 0.574, 0.06, 1.89, 0, true);
  hoop(gold, 0.235, 0.026, 1.1);
  const cy = -0.71;
  function disc(mat, r, z, d) {
    return add(new T.CylinderGeometry(r, r, d, 96), mat, cy, z, Math.PI / 2);
  }
  // Wide, worn brass collar. The inner lens projects past the ends of the rails.
  const bezel = metal(0x735a38, 0.49, 0.79, 0.08);
  disc(bezel, 0.474, 0.79, 0.35);
  disc(bezel, 0.575, 0.965, 0.246);
  hoop(brass, 0.565, 0.013, cy, 1.083, true);
  for (const y of [-0.444, -0.976]) {
    const bolt = add(new T.SphereGeometry(0.019, 12, 10), black, y, 1.02);
    bolt.position.x = 0.508;
  }
  disc(black, 0.514, 1.103, 0.035);
  disc(jade, 0.477, 1.135, 0.052);
  disc(flare, 0.422, 1.171, 0.058);
  hoop(brass, 0.443, 0.022, cy, 1.152, true);
  hoop(gold, 0.393, 0.015, cy, 1.196, true);
  hoop(jade, 0.34, 0.022, cy, 1.202, true);
  hoop(brass, 0.3, 0.012, cy, 1.205, true);
  // A square socket the size of the signet set into the round glass.
  const contact = 1.223;
  add(new T.RoundedBoxGeometry(0.397, 0.405, 0.026, 3, 0.011), black, cy, 1.192);
  for (const sign of [-1, 1]) {
    add(new T.RoundedBoxGeometry(0.42, 0.027, 0.052, 3, 0.01), gold, cy + sign * 0.209, 1.213);
    add(new T.RoundedBoxGeometry(0.027, 0.394, 0.052, 3, 0.01), gold, cy, 1.213).position.x =
      sign * 0.209;
  }
  disc(metal(0x022a18, 0.32, 0.55), 0.186, 1.206, 0.002);
  hoop(gold, 0.097, 0.026, cy, 1.197, true);
  for (const sign of [-1, 1])
    add(new T.RoundedBoxGeometry(0.245, 0.045, 0.017, 2, 0.004), gold, cy + sign * 0.095, 1.212);
  flare.emissive.setHex(0x00ff99);
  bezel.map = map;
  bezel.color.setHex(0xc0a178);
  brass.map = map;
  brass.color.setHex(0xffd597);

  const ring = new T.Group();
  scene.add(ring);
  let current, depth;
  function mount(model) {
    if (current === model) return;
    ring.clear();
    current = model;
    const copy = model.clone();
    // The live hand view can hide the face and offset the band for occlusion.
    // Keep the charger independent of those camera-only transforms.
    copy.position.z = 0;
    // Compute the actual furthest point from the band origin for all three GLBs.
    copy.updateMatrixWorld(true);
    const point = new T.Vector3();
    depth = 0;
    copy.traverse((mesh) => {
      if (!mesh.isMesh) return;
      mesh.visible = true;
      const a = mesh.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) {
        point.fromBufferAttribute(a, i).applyMatrix4(mesh.matrixWorld);
        depth = Math.max(point.z, depth);
      }
    });
    ring.add(copy);
  }
  // Keep the original Hal battery in its own rig. The other ports are
  // measured from the local origin in millimeters, just like the signets.
  const mounts = [null, { y: -36, z: 58.36 }, { y: -7, z: 67.64 }];
  const alternates = new T.Group();
  scene.add(alternates);
  const bounce = new T.PointLight(0x31ff65, 0, 1.8);
  scene.add(bounce);
  let attached;
  async function load(id) {
    const filename = id === 1 ? 'DarkLantern' : 'PrismLantern';
    const { scene: body } = await new T.GLTFLoader().loadAsync(
      new URL('../models/' + filename + '.glb?v=13', import.meta.url).href,
    );
    body.scale.setScalar(16.7);
    const emitters = new Set();
    body.traverse((mesh) => {
      if (!mesh.isMesh) return;
      const m = mesh.material;
      if (m.name === 'Obsidian ribs') {
        // Travel out from the socket along both ridged halves of the black vessel.
        m.emissiveMap = m.map;
        m.onBeforeCompile = (shader) => {
          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <emissivemap_fragment>',
            `
            #include <emissivemap_fragment>
            float axial = abs(vEmissiveMapUv.y-.5)*2.;
            float flake = pow(emissiveColor.r,.67);
            float mid = vEmissiveMapUv.x-.76;
            float hot = exp(-axial*5.2 - mid*mid*64.);
            vec3 tint = mix(vec3(.001,1.,.23),vec3(.83,1.,.048),
                            smoothstep(.2,.84,emissive.r)*(.094+hot*.96));
            totalEmissiveRadiance = tint*emissive.g*(.035+flake*1.52)*(.025+hot*2.74);
          `,
          );
        };
        emitters.add(m);
      }
      if (['Plasma seed', 'Aperture glass', 'Luminous filament', 'Jade strata'].includes(m.name))
        emitters.add(m);
    });
    return { body, emitters };
  }
  function render(model, slide, zoom, energy, w, h, id = 0, accessory, lime = 0) {
    if (model) mount(model);
    ring.visible = !!model;
    rig.visible = !id;
    alternates.visible = !!id;
    if (id && attached !== accessory) {
      alternates.clear();
      alternates.add(accessory.body);
      attached = accessory;
    }
    const portY = id ? mounts[id].y * 0.0167 : cy;
    const portZ = id ? mounts[id].z * 0.0167 : contact;
    // Start wide enough to see the full silhouette. As the ring advances
    // it moves from the foreground and the camera tracks into the socket.
    const wide = id ? (1 - slide) ** 1.45 : 0;
    const span = 4.24 - 0.92 * zoom + wide * (id === 1 ? 7.68 : 6.65);
    const scale = 0.0167 + 0.013 * (1 - slide) + wide * (id === 1 ? 0.053 : 0.047);
    const yaw = -1.025 - 0.435 * zoom + 0.59 * wide;
    const tilt = 0.1 + 0.103 * zoom - 0.034 * wide;
    const center = (0.659 - (id ? 0.245 : 0.062) * zoom - 0.5 + 0.032 * wide) * span;
    const gap = depth * scale;
    const active = id ? alternates : rig;
    active.rotation.set(tilt, yaw, 0);
    active.position.set(
      center - Math.sin(yaw) * portZ,
      -portY * Math.cos(tilt) * (1 - wide) + Math.sin(tilt) * portZ * Math.cos(yaw),
      0,
    );
    ring.rotation.set(
      tilt - 0.46 * (1 - slide),
      yaw + Math.PI - 1.49 * (1 - slide) - 0.59 * wide,
      -0.19 * (1 - slide),
    );
    ring.scale.setScalar(scale);
    ring.position.set(
      -0.33 * span * (1 - slide) + slide * (center + Math.sin(yaw) * gap),
      -Math.sin(tilt) * Math.cos(yaw) * gap + portY * wide * slide,
      (portZ + gap) * Math.cos(yaw) * Math.cos(tilt) + portY * Math.sin(tilt),
    );
    if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false);
    camera.right = span / 2;
    camera.left = -span / 2;
    camera.top = ((h / w) * span) / 2;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    scene.environmentIntensity = id ? 0.87 - 0.24 * zoom : 0.42 - 0.19 * zoom;
    key.intensity = id ? 2.28 - 0.68 * zoom : 1.53 - 0.75 * zoom;
    rim.color.setHex(id === 1 ? 0xffefde : 0x9bffdb);
    glass.emissiveIntensity = 0.018 + energy * 0.49;
    flare.emissiveIntensity = 0.016 + energy * 0.94;
    lamp.intensity = id ? 0 : energy * 0.22;
    bounce.position.set(center - 0.19, 0.18, portZ * Math.cos(yaw) + 0.48);
    bounce.intensity = id ? energy * 0.115 : 0;
    bounce.color.setRGB(0.06 + 0.43 * lime, 1, 0.23 - 0.15 * lime);
    if (id) {
      for (const m of accessory.emitters) {
        if (id === 1) m.emissive.setRGB(lime, energy * 1.36, 0.05);
        else if (m.name === 'Jade strata')
          m.emissive.setRGB(0.08 * energy, 0.75 * energy, 0.12 * energy);
        else m.emissiveIntensity = 1 + energy * 3.5;
      }
    }
    renderer.render(scene, camera);
    const point = ring.localToWorld(new T.Vector3(0, 0, depth)).project(camera);
    return { x: (1 + point.x) * 50, y: (1 - point.y) * 50 };
  }
  render.load = load;
  return render;
}
