import { handFrame } from './fitting.js?v=13';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));

export class Interaction {
  constructor() {
    this.reset();
  }
  reset() {
    this.main = this.free = this.floating = this.held = this.mitts = null;
    this.grabbing = this.opening = this.lastFree = this.lastNear = null;
    this.face = this.maskCenter = null;
    this.helmet = false;
    this.faceLost = null;
    this.dismissed = false;
  }
  observe(result, time) {
    this.main = handFrame(result.ring, this.main, time);
    if (this.main && result.pose) this.main.palm = -result.pose.face;
    this.free = handFrame(result.other, this.free, time, result.otherLabel);
    if (this.free) this.lastFree = this.free.time;
    if (!result.pose?.closed) this.dismissed = false;
  }
  dismiss() {
    this.reset();
    this.dismissed = true;
  }
  // The initial handle stays put even when the ring hand moves.
  spawn(i, p, w, h) {
    const sign = p.x < w / 2 ? 1 : -1;
    const side = clamp(p.size * 3.25, Math.min(w, h) * 0.43, Math.min(w * 0.87, h * 0.65));
    const x = clamp(p.x + sign * Math.max(w * 0.32, side * 0.49), w * 0.2, w * 0.8);
    const facing = -sign;
    const y =
      i === 10 ? h * 0.44 : clamp(p.y, Math.max(h * 0.48, (i === 8 ? 0.85 : 0.76) * side), h * 0.68);
    return { x, y, side, rotation: 0, sign: facing };
  }
  update(index, pose, charge, time, w, h) {
    const tool = [7, 8, 10].includes(index);
    if (this.dismissed) return false;
    if (index === 5) {
      if (!this.face) {
        this.faceLost ??= time;
        if (time - this.faceLost > 1100) this.helmet = false;
      } else {
        this.faceLost = null;
        const f = this.face;
        const close = (p) =>
          p && Math.hypot(p.x - f.x, p.y - f.y - f.sy * 0.18) < Math.max(36, 0.77 * f.sx);
        if (pose?.closed && charge >= 0.96 && (close(pose) || close(this.maskCenter)))
          this.helmet = true;
      }
      return this.helmet || !!pose?.closed;
    }
    if (index === 3) {
      if (pose?.closed && charge >= 0.62) this.mitts = true;
      if (!this.main && !this.free) this.mitts = false;
      return this.mitts || pose?.closed;
    }
    if (!tool) return pose?.closed;
    if (!charge && !this.held) this.floating = null;
    if (!this.floating && pose?.closed) this.floating = this.spawn(index, pose, w, h);
    if (this.held) {
      if (!this.free) {
        if (time - this.lastFree > 350) {
          this.held = null;
          this.grabbing = this.lastNear = null;
        }
      } else if (index !== 10 && !this.free.closed) {
        this.opening ??= time;
        if (time - this.opening > 95) {
          this.floating = this.placement(index, time, w, h);
          this.held = null;
          this.grabbing = this.lastNear = null;
          if (pose?.closed) this.floating = this.spawn(index, pose, w, h);
        }
      } else this.opening = null;
    } else if (this.floating && charge > 0.72 && this.free && pose?.closed) {
      const { x, y, side } = this.floating,
        hand = this.free;
      const near =
        Math.hypot(hand.px - x, hand.py - y) <
        Math.max(36, hand.width * 0.79, side * (index === 10 ? 0.27 : 0.2));
      if (near) this.lastNear = time;
      if (hand.closed && this.lastNear != null && time - this.lastNear < 165) {
        this.grabbing ??= time;
        if (time - this.grabbing >= 50) {
          this.held = {
            time,
            angle: hand.angle,
            reach: clamp(hand.py / (index === 8 ? 0.84 : 0.76), h * 0.46, h * 0.77),
          };
          this.opening = null;
        }
      } else this.grabbing = null;
    } else this.grabbing = this.lastNear = null;
    return !!(this.held || pose?.closed);
  }
  placement(index, time, w, h) {
    const base = this.floating,
      hand = this.free;
    if (!this.held || !hand) return base;
    const t = clamp((time - this.held.time) / 155, 0, 1);
    const k = t * t * (3 - 2 * t);
    const side = clamp(hand.width * 3.45, Math.min(w, h) * 0.4, Math.min(w * 0.97, this.held.reach));
    return {
      x: mix(base.x, hand.px, k),
      y: mix(base.y, hand.py, k),
      rotation: k * wrap(hand.angle - this.held.angle),
      sign: base.sign,
      side: mix(base.side, side, k),
      yaw: hand.yaw,
    };
  }
  hint(index, charge) {
    if (index === 5) {
      if (this.helmet)
        return this.face
          ? this.main?.closed
            ? 'Helmet fitted · Open your hand'
            : 'Helmet fitted · Move your head'
          : 'Bring your face back into view';
      if (charge >= 0.93)
        return this.face
          ? 'Move the muzzle to your face or tap Wear helmet'
          : 'Face the camera to fit the helmet';
    }
    if (index === 3) {
      if (this.mitts)
        return this.main && this.free ? 'Move both hands freely' : 'Show both hands to wear both mitts';
      return charge ? 'Hold to form both mitts' : 'Close your ring hand to form mitts';
    }
    if (![7, 8, 10].includes(index)) return '';
    if (this.held)
      return index === 10 ? 'Band fitted to your free wrist' : 'Open your free hand to let go';
    if (charge > 0.72)
      return index === 10 ? 'Grab the band with your free hand' : 'Close your free hand around the grip';
    return '';
  }
}

// Scales are pixels per model unit. Cuffs sit just below the wrist landmark.
export function wearable(hand, band = false) {
  const { width: w, x, y, mirror, angle, yaw, tilt } = hand;
  const sx = band ? w * 0.66 : 1.12 * clamp(hand.spread * 2.55, w * 1.67, w * 2.13);
  const sy = band
    ? w * 0.67
    : 1.1 * clamp((hand.span + w * 0.42) / 1.49, w * (1.22 + 0.53 * hand.curl), w * 2.16);
  return {
    type: band ? 'band' : 'mitt',
    curl: band ? 0 : hand.curl,
    palm: hand.palm,
    x: x - (band ? w * 0.1 : 0) * Math.sin(angle),
    y: y + (band ? w * 0.1 : 0) * Math.cos(angle),
    mirror: band ? 1 : mirror,
    angle: angle + (band ? 0 : hand.fingerOffset),
    sx,
    sy,
    yaw: band ? yaw * 0.14 : yaw * 0.62,
    tilt: band ? tilt * 0.35 : tilt * 0.4,
  };
}
