import { createTracker } from './detection.js?v=13';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 });
// Only invoked for the Muzzle. Don't stall the camera while the task loads.
let task, pending;
export function sampleFace(image, time) {
  if (!task) {
    pending ??= createTracker(true)
      .then((t) => {
        task = t;
      })
      .catch(() => {
        pending = null;
      });
    return null;
  }
  return task
    .detect(image, time)
    .then((data) => data.faceLandmarks?.[0])
    .catch(() => {
      task.dispose();
      task = pending = null;
      return null;
    });
}
// Use the same mirrored cover crop as the hand landmarks. Estimate roll and
// yaw in the temple frame, independently of head depth and distance.
export function fitFace(points, old, time, width, height, vw, vh) {
  if (!points?.[454]) return old && time - old.time < 220 ? old : null;
  const scale = Math.max(width / vw, height / vh);
  const pt = (i) => ({
    x: width / 2 + (0.5 - points[i].x) * vw * scale,
    y: height / 2 + (points[i].y - 0.5) * vh * scale,
    z: points[i].z * vw * scale,
  });
  let left = pt(454),
    right = pt(234);
  if (left.x > right.x) [left, right] = [right, left];
  const temples = mid(left, right),
    eyes = mid(pt(33), pt(263)),
    chin = pt(152),
    forehead = pt(10);
  const w = distance(left, right),
    h = distance(chin, forehead);
  if (!Number.isFinite(w + h) || w < 18 || h < 24) return null;
  const angle = Math.atan2(right.y - left.y, right.x - left.x);
  const yaw = clamp(Math.asin(clamp((right.z - left.z) / w, -1, 1)), -1.04, 1.04);
  const tilt = clamp((forehead.z - chin.z) / h + 0.04, -0.46, 0.46);
  const face = {
    type: 'helmet',
    time,
    angle,
    yaw,
    tilt,
    mirror: 1,
    sx: w * 0.8,
    sy: h * 0.72,
    x: temples.x - 0.028 * h * Math.sin(angle),
    y: eyes.y + 0.137 * h * Math.cos(angle) - tilt * h * 0.3,
  };
  if (old && time - old.time < 260 && Math.hypot(face.x - old.x, face.y - old.y) < w * 0.7) {
    const dt = Math.max(8, time - old.time);
    for (const k of ['x', 'y', 'sx', 'sy', 'angle', 'yaw', 'tilt']) {
      const delay = k === 'x' || k === 'y' ? 34 : 70;
      face[k] = old[k] + (face[k] - old[k]) * (1 - Math.exp(-dt / delay));
    }
  }
  return face;
}
