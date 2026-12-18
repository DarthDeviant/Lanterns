// The small silhouette worker takes occasional copies only while a shield or
// cube is active. A slow result never blocks or queues up hand frames.
export class Coverage {
  reset() {
    this.worker?.terminate();
    this.worker = null;
    this.busy = false;
    this.last = -Infinity;
    this.bounds = null;
    this.failed = false;
    this.target = null;
  }
  constructor() {
    this.reset();
  }
  async sample(image, ring, time) {
    if (this.busy || this.failed || time - this.last < 360 || !ring) return;
    this.last = time;
    this.busy = true;
    try {
      const worker = (this.worker ??= new Worker(new URL('./body-worker.js', import.meta.url)));
      worker.onerror = () => {
        this.failed = true;
        this.busy = false;
      };
      worker.onmessage = ({ data }) => {
        if (this.worker !== worker) return;
        this.busy = false;
        if (data.error) this.failed = true;
        if (data.bounds) {
          this.bounds = data.bounds;
          this.seen = performance.now();
        }
      };
      const frame = await createImageBitmap(image, {
        resizeWidth: 256,
        resizeHeight: 256,
        resizeQuality: 'low',
      });
      if (this.worker !== worker) {
        frame.close();
        return;
      }
      worker.postMessage({ frame, hand: { x: 1 - ring.u, y: ring.v } }, [frame]);
    } catch {
      this.failed = true;
      this.busy = false;
    }
  }
  fit(now, w, h, vw, vh, pose, cube, demo) {
    const scale = Math.max(w / vw, h / vh);
    const X = (x) => w / 2 + (0.5 - x) * vw * scale;
    const Y = (y) => h / 2 + (y - 0.5) * vh * scale;
    const b = !demo && now - this.seen < 1900 && this.bounds;
    let x = demo ? pose.x : w * 0.5,
      y = demo ? pose.y : h * 0.5;
    let size = demo ? Math.min(h * 0.83, w * 0.98) : Math.max(h * 1.17, Math.min(w * 1.08, h * 1.55));
    if (b) {
      x = (Math.max(0, X(b.r)) + Math.min(w, X(b.l))) / 2;
      y = (Math.max(0, Y(b.t)) + Math.min(h, Y(b.b))) / 2;
      const radius = (dx, dy) =>
        cube ? Math.max(Math.abs(dx), Math.abs(dy)) * 1.22 : Math.hypot(dx, dy);
      let extent = Math.max(h * 0.285, radius(pose.x - x, pose.y - y) + pose.diameter * 0.6);
      for (const [u, v] of b.edges) {
        const px = X(u),
          py = Y(v);
        if (px >= 0 && py >= 0 && px <= w && py <= h) extent = Math.max(extent, radius(px - x, py - y));
      }
      size = Math.min(Math.hypot(w, h) * 1.65, extent * (cube ? 2.63 : 2.32));
    } else if (!demo) {
      size = Math.max(size, 2.32 * Math.hypot(pose.x - x, pose.y - y));
    }
    if (!this.target) this.target = { x, y, size, t: now };
    const out = this.target,
      dt = now - out.t;
    for (const [key, value] of Object.entries({ x, y, size })) {
      const tau = key === 'size' && value < out[key] ? 430 : 175;
      out[key] += (value - out[key]) * (1 - Math.exp(-dt / tau));
    }
    out.t = now;
    return out;
  }
}
