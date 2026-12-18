const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
const mix = (a, b, k) => a + (b - a) * k;
const length = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
const depthLength = (a, b) => Math.hypot(b.x - a.x, b.y - a.y, b.depth - a.depth);
const wrap = (t) => Math.atan2(Math.sin(t), Math.cos(t));
const lerpPoint = (a, b, k) => ({
  x: mix(a.x, b.x, k),
  y: mix(a.y, b.y, k),
  depth: mix(a.depth, b.depth, k),
});
// Curl uses joint flexion as well as tip distance. A finger pointed at the
// camera may be short in projection while still straight in three dimensions.
function bent(h, i, palm) {
  const [a, b, c] = [h[i], h[i + 1], h[i + 3]];
  const cosine = clamp(
    ((b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y) + (b.depth - a.depth) * (c.depth - b.depth)) /
      Math.max(0.01, depthLength(a, b) * depthLength(b, c)),
    -1,
    1,
  );
  return (
    0.72 * clamp((0.87 - cosine) / 1.12) +
    0.28 * clamp(0.47 + ((depthLength(b, h[0]) - depthLength(c, h[0])) * 1.8) / palm)
  );
}
function measure(h, fit, label) {
  const k = fit.finger,
    base = h[k],
    joint = h[k + 1];
  const across = depthLength(h[5], h[17]);
  const palm = Math.max(1, across, depthLength(h[0], h[9]) * 0.69);
  const bends = [5, 9, 13, 17].map((i) => bent(h, i, palm));
  const curl = bends.reduce((s, v) => s + v, 0) / 4;
  const knuckle = (i) => lerpPoint(h[i], h[i + 1], 0.16);
  const adjacent = [k - 4, k + 4].filter((i) => i >= 5 && i <= 17);
  const gaps = adjacent.map((i) => depthLength(knuckle(k), knuckle(i)));
  const spacing = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  const diameter =
    clamp(0.69 * spacing + 0.31 * palm * 0.32, 0.258 * palm, 0.392 * palm) *
    { 5: 0.96, 9: 1, 13: 0.91, 17: 0.77 }[k];
  const axis = Math.atan2(joint.x - base.x, base.y - joint.y);
  const wrist = Math.atan2(h[9].x - h[0].x, h[0].y - h[9].y);
  // Estimate the finger's local frame. When a fist points at the camera,
  // neighbouring knuckles give a more stable axis than the wrist alone.
  const left = knuckle(Math.max(5, k - 4)),
    right = knuckle(Math.min(17, k + 4));
  const acrossX = mix(h[17].x - h[5].x, ((right.x - left.x) * 3) / adjacent.length, 0.42);
  const acrossY = mix(h[17].y - h[5].y, ((right.y - left.y) * 3) / adjacent.length, 0.42);
  const acrossZ = mix(
    h[17].depth - h[5].depth,
    ((right.depth - left.depth) * 3) / adjacent.length,
    0.32,
  );
  const proj = acrossX * Math.cos(wrist) + acrossY * Math.sin(wrist);
  const knuckleAngle = Math.atan2(acrossY, acrossX);
  const perp =
    wrist + Math.atan2(Math.sin(2 * (knuckleAngle - wrist)), Math.cos(2 * (knuckleAngle - wrist))) / 2;
  const reference = mix(wrist, perp, clamp(Math.abs(proj) / palm) * curl);
  const trust = clamp((length(base, joint) / palm - 0.08) / 0.24);
  const angle = reference + clamp(wrap(axis - reference), -1.31, 1.31) * trust;
  const center = lerpPoint(base, joint, fit.position * 0.01);
  const tilt = clamp(
    Math.atan2(base.depth - joint.depth, Math.max(length(base, joint), diameter)),
    -0.6,
    0.6,
  );
  // MediaPipe labels refer to the unflipped input. The displayed x coordinates
  // have already been mirrored. A palm-facing right label has positive proj.
  const sign = label === 'Right' ? -1 : 1;
  const face = (sign * proj) / Math.max(1, Math.hypot(acrossX, acrossY, acrossZ));
  const turn = Math.atan2(sign * acrossZ, sign * proj);
  return {
    x: center.x,
    y: center.y,
    size: palm,
    diameter: diameter * fit.size * 0.01,
    angle,
    tilt,
    turn,
    face,
    curl,
    closed: curl > 0.77 && Math.min(...bends) > 0.38,
    open: curl < 0.56 || Math.min(...bends) < 0.16,
  };
}
export class HandFit {
  reset() {
    this.lock = null;
    this.pose = null;
    this.last = -Infinity;
    this.vx = this.vy = 0;
    this.closing = null;
    this.paired = false;
  }
  constructor() {
    this.reset();
  }
  update(data, time, width, height, vw, vh, fit) {
    const scale = Math.max(width / vw, height / vh);
    const hands = data.landmarks
      .map((ls, i) => {
        const points = ls.map(({ x, y, z }) => ({
          x: width * 0.5 + (0.5 - x) * scale * vw,
          y: height * 0.5 + (y - 0.5) * scale * vh,
          depth: z * vw * scale,
          u: 1 - x,
          v: y,
        }));
        const label = data.handedness[i]?.[0];
        return {
          points,
          center: lerpPoint(points[0], points[9], 0.75),
          label: label?.categoryName,
          confidence: label?.score ?? 0,
        };
      })
      .filter((h) => h.points.length === 21);
    const dt = time - this.last;
    if (!hands.length) {
      if (dt > 115) {
        this.pose = null;
        this.closing = null;
      }
      if (dt > 650) this.reset();
      return { pose: this.pose };
    }
    if (this.lock) {
      const { center, label, confidence } = this.lock;
      const expected = {
        x: center.x + this.vx * Math.min(65, dt),
        y: center.y + this.vy * Math.min(65, dt),
      };
      const span = Math.max(22, this.lock.span);
      const different = (h) => h.label !== label && Math.min(h.confidence, confidence) > 0.72;
      const score = (h) => length(h.center, expected) / span + (different(h) ? 3.8 : 0);
      hands.sort((a, b) => score(a) - score(b));
      if (
        different(hands[0]) &&
        (this.paired || (length(hands[0].center, expected) > span * 0.96 && dt < 800))
      ) {
        if (dt > 115) {
          this.pose = null;
          this.closing = null;
        }
        return { pose: this.pose, other: hands[0].points, otherLabel: hands[0].label };
      }
      if (dt < 160) {
        this.vx = 0.5 * this.vx + (0.5 * (hands[0].center.x - center.x)) / Math.max(dt, 12);
        this.vy = 0.5 * this.vy + (0.5 * (hands[0].center.y - center.y)) / Math.max(dt, 12);
      } else this.vx = this.vy = 0;
    }
    if (hands.length === 2 && hands[0].label !== hands[1].label) this.paired = true;
    const hand = hands[0];
    // Hold handedness through brief label flips during a turn or a snap.
    if (
      this.lock &&
      dt < 300 &&
      hand.label !== this.lock.label &&
      length(hand.center, this.lock.center) < this.lock.span * 0.85
    ) {
      hand.label = this.lock.label;
      hand.confidence = this.lock.confidence;
    }
    const m = measure(hand.points, fit, hand.label);
    this.lock = { ...hand, span: m.size };
    const old = this.pose;
    this.last = time;
    if (old && dt < 320 && length(old, m) < m.size * 1.7 && this.finger === fit.finger) {
      // Reject motion smaller than tracking noise. Large deliberate movements
      // get a much shorter time constant so the ring stays on the finger.
      const gain = (amount, quiet, fast, slow) => {
        if (amount < quiet) return 0;
        const t = (amount - quiet) / (quiet * 4);
        return 1 - Math.exp(-Math.min(dt, 80) / (fast + slow * Math.exp(-t * t)));
      };
      const shift = length(old, m) / Math.max(m.diameter, 1);
      const pos = gain(shift, 0.039, 6, 102);
      for (const key of ['x', 'y']) m[key] = mix(old[key], m[key], pos);
      for (const key of ['diameter', 'size']) {
        const change = Math.abs(m[key] - old[key]) / Math.max(old[key], 1);
        m[key] = mix(old[key], m[key], gain(change, 0.027, 33, 133));
      }
      for (const key of ['angle', 'turn', 'tilt']) {
        const delta = wrap(m[key] - old[key]);
        const quiet = key === 'angle' ? 0.042 : 0.069;
        m[key] = old[key] + delta * gain(Math.abs(delta), quiet, 29, 128);
      }
      m.face = mix(old.face, m.face, 1 - Math.exp(-dt / 108));
      m.closed = m.closed || (old.closed && !m.open);
    }
    this.finger = fit.finger;
    // Schmitt thresholds prevent a stationary finger from repeatedly jumping
    // between two neighbouring baked viewing angles.
    const quantize = (v, previous) =>
      previous != null && Math.abs(v - previous) < 0.76 ? previous : Math.round(v);
    m.column = quantize((m.turn * 16) / Math.PI, old?.column);
    const limit = 0.6 - 0.34 * clamp(-m.face);
    m.row = quantize(clamp(m.tilt, -limit, limit) / 0.15, old?.row);
    // Require two observations and a brief dwell before playing a charge.
    if (!m.closed) this.closing = null;
    else if (!old?.closed) {
      this.closing ??= time;
      m.closed = time - this.closing >= 48;
    }
    this.pose = m;
    return { pose: m, ring: hand.points, other: hands[1]?.points, otherLabel: hands[1]?.label };
  }
}

// The thumb and middle finger meet, then the middle fingertip flicks
// toward the palm as the thumb separates. Measure in palm-relative units.
class FingerSnap {
  update(h, t) {
    if (!h) {
      if (t - this.last > 155) this.contact = null;
      return false;
    }
    if (t - this.last > 260) this.contact = null;
    this.last = t;
    const width = Math.max(1, depthLength(h[5], h[17]), depthLength(h[0], h[9]) * 0.72);
    const d = (a, b) => (0.68 * length(h[a], h[b]) + 0.32 * depthLength(h[a], h[b])) / width;
    const gap = d(4, 12),
      index = d(4, 8),
      flex = bent(h, 9, width);
    const palm = lerpPoint(h[0], h[9], 0.63);
    const reach = depthLength(h[12], palm) / width;
    const thumb = depthLength(h[4], palm) / width;
    const curled = [5, 9, 13, 17].filter((k) => bent(h, k, width) > 0.66).length;
    const set = gap < 0.29 && index > gap + 0.058 && reach > 0.42 && curled < 4;
    if (set) {
      this.contact = { t, gap, flex, reach, thumb };
      return false;
    }
    const start = this.contact;
    if (!start || t - start.t > 310) {
      this.contact = null;
      return false;
    }
    const opened = gap - start.gap;
    const drop = start.reach - reach;
    const strike = drop > 0.135 || (flex - start.flex > 0.18 && drop > 0.055);
    const lift = thumb - start.thumb > 0.2 && flex > 0.46 && drop > -0.04;
    if (gap > 0.385 && opened > 0.2 && opened / (t - start.t) > 0.0011 && (strike || lift)) {
      this.contact = null;
      return true;
    }
    if (reach > start.reach + 0.16 || gap > 0.69) this.contact = null;
    return false;
  }
}
export class Snaps {
  constructor() {
    this.reset();
  }
  reset() {
    this.ring = new FingerSnap();
    this.other = new FingerSnap();
    this.cool = 0;
  }
  update(result, t) {
    if (t < this.cool) return false;
    const a = this.ring.update(result.ring, t);
    const b = this.other.update(result.other, t);
    if (!a && !b) return false;
    this.reset();
    this.cool = t + 490;
    return true;
  }
}

// Wrist and grip coordinates for the two hands, in mirrored stage pixels.
// Fingertip flexion controls the grip independently of the ring charge.
export function handFrame(h, previous, time, label) {
  if (!h) return previous && time - previous.time < 140 ? previous : null;
  const wrist = h[0],
    mid = h[9];
  const width = Math.max(depthLength(h[5], h[17]), depthLength(wrist, mid) * 0.74, 4);
  let angle = Math.atan2(mid.x - wrist.x, wrist.y - mid.y);
  const useLast = previous && time - previous.time < 230 && length(wrist, previous) < width * 1.55;
  if (useLast && length(wrist, mid) < 0.31 * width) angle = previous.angle;
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const lateral = (p) => (p.x - wrist.x) * c + (p.y - wrist.y) * s;
  const reach = (p) => (p.x - wrist.x) * s - (p.y - wrist.y) * c;
  const across = lateral(h[17]) - lateral(h[5]);
  const palm = lerpPoint(wrist, mid, 0.78);
  const tips = [8, 12, 16, 20];
  const flex = tips.map((i) => bent(h, i - 3, width));
  const folded = flex.filter((v) => v > 0.55).length;
  const thumbSide =
    Math.abs(across) > 0.22 * width
      ? Math.sign(across)
      : previous?.mirror || Math.sign(-lateral(h[4])) || 1;
  const frame = {
    time,
    x: wrist.x,
    y: wrist.y,
    px: palm.x,
    py: palm.y,
    angle,
    width,
    mirror: thumbSide,
    // Curl is continuous, independent of the binary grab gesture.
    curl: clamp((flex.reduce((a, b) => a + b, 0) / 4 - 0.12) / 0.77),
    palm: (label === 'Right' ? 1 : -1) * thumbSide,
    tilt: clamp((mid.depth - wrist.depth) / width, -0.8, 0.8),
    yaw: clamp((h[17].depth - h[5].depth) / width, -0.95, 0.95),
    // Aim wide mitts along the center of all four extended fingers.
    fingerOffset:
      folded >= 2
        ? 0
        : clamp(
            (tips.reduce((v, i) => v + lateral(h[i]), 0) / 4 - 0.075 * width * thumbSide) /
              Math.max(width, ...tips.map((i) => reach(h[i]))),
            -0.24,
            0.24,
          ),
    span: Math.max(...[5, 8, 9, 12, 13, 16, 17, 20].map((i) => reach(h[i]))),
    spread: Math.max(...tips.map((i) => Math.abs(lateral(h[i])))),
    closed: folded >= 3 || (folded >= 2 && !!previous?.closed),
  };
  if (useLast) {
    const dt = Math.max(1, time - previous.time);
    for (const key of [
      'x',
      'y',
      'px',
      'py',
      'angle',
      'width',
      'curl',
      'palm',
      'fingerOffset',
      'span',
      'spread',
      'yaw',
      'tilt',
    ]) {
      const delta = key === 'angle' ? wrap(frame[key] - previous[key]) : frame[key] - previous[key];
      const tau = ['x', 'y', 'px', 'py'].includes(key)
        ? Math.abs(delta) > 0.09 * width
          ? 9
          : 42
        : key === 'angle'
          ? 32
          : 78;
      frame[key] = previous[key] + delta * (1 - Math.exp(-dt / tau));
    }
  }
  return frame;
}
