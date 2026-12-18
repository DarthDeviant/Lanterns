// On the served app page, run import('./model-source/bake.js') after updating the GLB.
import { initRing } from '../ring.js';
const isGuy = document.body.classList.contains('gardner');
const legacy = document.body.classList.contains('legacy');
const render = await initRing(legacy ? 2 : Number(isGuy));
const atlas = document.createElement('canvas');
const size = 160;
atlas.width = size * 32;
atlas.height = size * 9;
const ctx = atlas.getContext('2d');
for (let row = 0; row < 9; row++) {
  for (let col = 0; col < 32; col++) {
    const view = render((row - 4) * 0.15, (col * Math.PI) / 16, 0, 0.08, size, true);
    ctx.drawImage(view, col * size, row * size);
  }
  await new Promise(requestAnimationFrame);
}
const link = document.createElement('a');
link.download = legacy ? 'legacy-360.webp' : isGuy ? 'guy-360.webp' : 'emerald-360.webp';
link.href = atlas.toDataURL('image/webp', 0.96);
link.click();
