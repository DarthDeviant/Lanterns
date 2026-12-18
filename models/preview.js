import * as T from '../assets/three.js?v=5';
import { studio } from '../ring.js?v=13';
const canvas = document.querySelector('canvas'),
  status = document.querySelector('#status');
const scene = new T.Scene(),
  cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 10),
  rig = new T.Group();
cam.position.z = 4;
scene.add(rig);
scene.environment = studio();
scene.environmentIntensity = 0.84;
for (const [c, strength, x, y, z] of [
  [0xfff4db, 2.38, -2, 5, 4],
  [0xaaffde, 1.6, 5, 3, -4],
  [0x8adfff, 0.72, 0, -3, 2],
]) {
  const light = new T.DirectionalLight(c, strength);
  light.position.set(x, y, z);
  scene.add(light);
}
let renderer, model, index, zoom, drag, queued;
function render() {
  queued = false;
  if (!renderer || !model) return;
  const { clientWidth: w, clientHeight: h } = canvas,
    r = w / h,
    d = Math.min(2, devicePixelRatio);
  if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d))
    renderer.setSize(Math.round(w * d), Math.round(h * d), false);
  cam.top = Math.max(1, 1 / r) / zoom;
  cam.bottom = -cam.top;
  cam.right = r * cam.top;
  cam.left = -cam.right;
  cam.updateProjectionMatrix();
  renderer.render(scene, cam);
}
function redraw() {
  if (!queued) queued = requestAnimationFrame(render);
}
function reset() {
  zoom = 1;
  rig.rotation.set(index === 2 ? 0.425 : 0.08, index === 2 ? -0.52 : -0.37, 0, 'XYZ');
  redraw();
}
const models = ['DarkLantern', 'PrismLantern', 'GildedEmerald'];
const cache = [];
async function choose(i) {
  index = i;
  const path = './' + models[i] + '.glb';
  document.querySelector('a').href = path + '?v=13';
  document.querySelectorAll('nav button').forEach((b, j) => b.setAttribute('aria-pressed', j === i));
  rig.clear();
  model = null;
  canvas.hidden = true;
  status.textContent = 'Loading…';
  try {
    if (!renderer) {
      renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
      renderer.toneMapping = T.ACESFilmicToneMapping;
    }
    const loaded = await (cache[i] ??= new T.GLTFLoader().loadAsync(path + '?v=13'));
    if (i !== index) return;
    model = loaded.scene;
    model.scale.setScalar([5.25, 5.88, 55][i]);
    rig.add(model);
    reset();
    canvas.hidden = false;
    status.textContent = '';
  } catch {
    status.textContent = 'Preview unavailable. Download the GLB to open in a 3D viewer.';
  }
}
document.querySelectorAll('nav button').forEach((b, i) => (b.onclick = () => choose(i)));
document.querySelector('#reset').onclick = reset;
function scale(d) {
  zoom = Math.min(3.5, Math.max(0.6, zoom * d));
  redraw();
}
document.querySelector('#in').onclick = () => scale(1.15);
document.querySelector('#out').onclick = () => scale(0.87);
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  drag = [e.clientX, e.clientY];
};
canvas.onpointermove = (e) => {
  if (drag) {
    rig.rotation.y += (e.clientX - drag[0]) * 0.012;
    rig.rotation.x += (e.clientY - drag[1]) * 0.012;
    drag = [e.clientX, e.clientY];
    redraw();
  }
};
canvas.onlostpointercapture = () => (drag = null);
canvas.onwheel = (e) => {
  e.preventDefault();
  scale(Math.exp(-e.deltaY * 0.001));
};
canvas.onkeydown = (e) => {
  if (e.key.startsWith('Arrow')) {
    e.preventDefault();
    rig.rotation.y += 0.17 * ((e.key === 'ArrowRight') - (e.key === 'ArrowLeft'));
    rig.rotation.x += 0.17 * ((e.key === 'ArrowDown') - (e.key === 'ArrowUp'));
    redraw();
  }
};
new ResizeObserver(redraw).observe(canvas.parentNode);
choose(Math.max(0, models.indexOf(location.hash.slice(1))));
