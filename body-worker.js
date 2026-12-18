// Estimate the wearer's outline at low frequency, independently of the hand tracker.
let segmenter;
async function start() {
  const { FilesetResolver, ImageSegmenter } = await import('./vision/vision_bundle.mjs');
  const path = new URL('./vision', self.location.href).href;
  return ImageSegmenter.createFromOptions(await FilesetResolver.forVisionTasks(path), {
    baseOptions: { modelAssetPath: path + '/selfie_segmenter.tflite', delegate: 'CPU' },
    outputConfidenceMasks: true,
    outputCategoryMask: false,
    runningMode: 'IMAGE',
  });
}
function outline(mask, hand) {
  const { width: w, height: h } = mask;
  const pixels = mask.getAsFloat32Array();
  const seen = new Uint8Array(w * h),
    queue = new Int32Array(w * h);
  let best,
    score = -1;
  function push(i) {
    if (!seen[i] && pixels[i] > 0.6) {
      seen[i] = 1;
      queue[tail++] = i;
    }
  }
  let tail;
  for (let i = 0; i < pixels.length; i++) {
    if (seen[i] || pixels[i] <= 0.6) continue;
    tail = 0;
    push(i);
    const minX = new Int32Array(h).fill(w),
      maxX = new Int32Array(h).fill(-1);
    let l = w,
      t = h,
      r = 0,
      b = 0,
      d = 2;
    for (let j = 0; j < tail; j++) {
      const k = queue[j],
        x = k % w,
        y = Math.floor(k / w);
      minX[y] = Math.min(minX[y], x);
      maxX[y] = Math.max(maxX[y], x);
      l = Math.min(l, x);
      t = Math.min(t, y);
      r = Math.max(r, x);
      b = Math.max(b, y);
      d = Math.min(d, (x / w - hand.x) ** 2 + (y / h - hand.y) ** 2);
      if (x) push(k - 1);
      if (x + 1 < w) push(k + 1);
      if (y) push(k - w);
      if (y + 1 < h) push(k + w);
    }
    if (tail < w * h * 0.027 || b - t < h * 0.28) continue;
    const weight = Math.sqrt(tail / (w * h)) / (0.025 + d);
    if (weight > score) {
      score = weight;
      const edges = [];
      for (let y = t; y <= b; y += Math.max(1, Math.floor(h / 70))) {
        const a = minX[y],
          z = maxX[y];
        if (z >= a) edges.push([a / w, y / h], [z / w, y / h]);
      }
      best = { l: l / w, t: t / h, r: (r + 1) / w, b: (b + 1) / h, edges };
    }
  }
  return best;
}
onmessage = async ({ data }) => {
  try {
    if (!segmenter) segmenter = await start();
    let bounds;
    segmenter.segment(data.frame, (res) => {
      bounds = outline(res.confidenceMasks[0], data.hand);
    });
    postMessage({ bounds });
  } catch (error) {
    postMessage({ error: String(error) });
  } finally {
    data.frame.close();
  }
};
