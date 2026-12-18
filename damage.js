import { impact } from './sound.js?v=13';
const TAU = Math.PI * 2;
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const areas =
  '.brand,.sector,.selector h2,.telemetry,.privacy,#guide,.choice:not(:nth-child(3)):not(:last-child)';
function center(element) {
  const r = element.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}
// The browser keeps the original controls in their grid slots. Animated
// fragments are inert copies and never replace their listeners or focus.
function shards(el, repair, seed) {
  if (!el || reduced.matches || !el.offsetWidth) return;
  const bounds = el.getBoundingClientRect();
  const clone = el.cloneNode(true);
  clone.removeAttribute('id');
  clone.classList.remove('fractured');
  clone.setAttribute('aria-hidden', 'true');
  clone.inert = true;
  Object.assign(clone.style, {
    position: 'fixed',
    left: bounds.left + 'px',
    top: bounds.top + 'px',
    width: bounds.width + 'px',
    height: bounds.height + 'px',
    margin: '0',
    pointerEvents: 'none',
    zIndex: '60',
  });
  for (let i = 0; i < 10; i++) {
    const piece = clone.cloneNode(true);
    const col = i % 5,
      top = i < 5 ? 0 : 50;
    piece.style.clipPath =
      'polygon(' +
      [
        [col * 20, top],
        [(col + 1) * 20, top],
        [(col + 1) * 20 + 5, top + 50],
        [col * 20 + 5, top + 50],
      ]
        .map(([x, y]) => x + '% ' + y + '%')
        .join(',') +
      ')';
    document.body.appendChild(piece);
    const dx = (col - 2) * 41 + Math.sin(seed + i) * 36,
      dy = 100 + Math.cos(seed + i) * 88;
    const frames = [
      { opacity: 1, transform: 'none' },
      {
        opacity: 0.94,
        transform: 'translate(' + dx * 0.6 + 'px,' + -dy * 0.19 + 'px) rotate(' + dx * 0.43 + 'deg)',
      },
      {
        opacity: 0,
        transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(' + dx * 1.45 + 'deg) scale(.24)',
      },
    ];
    const animation = piece.animate(frames, {
      duration: 720,
      easing: 'ease-in',
      direction: repair ? 'reverse' : 'normal',
      fill: 'both',
    });
    animation.onfinish = () => piece.remove();
  }
}
function makeCrack() {
  const edge = new Path2D(),
    lines = new Path2D();
  for (let k = 0; k < 20; k++) {
    const a = (k * TAU) / 20,
      dx = Math.cos(a),
      dy = Math.sin(a),
      r = 0.55 + Math.random() * 0.4;
    edge.lineTo(dx * r, dy * r);
    if (k % 2) continue;
    lines.moveTo(dx * r, dy * r);
    for (let j = 0; j < 4; j++) {
      const d = r + 0.31 + j * 0.29,
        shift = 0.37 * (Math.random() - 0.5);
      const x = d * dx - shift * dy,
        y = d * dy + shift * dx;
      lines.lineTo(x, y);
      if (j === 1) {
        lines.lineTo(x + 0.39 * dx + 0.3 * dy, y + 0.39 * dy - 0.3 * dx);
        lines.moveTo(x, y);
      }
    }
  }
  edge.closePath();
  return { edge, lines };
}
function drawHole(c, p, r, damaged) {
  c.save();
  c.translate(p.x, p.y);
  c.scale(r, r);
  c.lineWidth = 1.2 / r;
  c.strokeStyle = '#051510';
  c.stroke(damaged.lines);
  c.translate(0, -1.2 / r);
  c.strokeStyle = '#89ffced4';
  c.stroke(damaged.lines);
  c.shadowColor = '#00ec87';
  c.shadowBlur = 12;
  c.strokeStyle = '#75ffb0';
  c.lineWidth = 2 / r;
  c.stroke(damaged.edge);
  c.shadowBlur = 0;
  const ink = c.createRadialGradient(0, 0, 0.12, 0, 0, 0.95);
  ink.addColorStop(0, '#000303');
  ink.addColorStop(0.62, '#02100d');
  ink.addColorStop(1, '#086342');
  c.fillStyle = ink;
  c.fill(damaged.edge);
  c.clip(damaged.edge);
  c.fillStyle = '#a3ffdb';
  for (const s of damaged.specks) c.fillRect(s.x, s.y, s.w / r, s.w / r);
  c.restore();
}
function particles(c, p, group, t) {
  if (reduced.matches) return;
  c.save();
  c.translate(p.x, p.y);
  c.globalCompositeOperation = 'lighter';
  for (const q of group) {
    const f = clamp(t / q.life, 0, 1);
    const x = q.x * f,
      y = q.y * f + 175 * f * f;
    c.globalAlpha = (1 - f) ** 0.8;
    c.fillStyle = q.color;
    c.save();
    c.translate(x, y);
    c.rotate(q.spin * f);
    const size = q.r * (1 - f * 0.76);
    c.beginPath();
    c.moveTo(-size, -size * 0.45);
    c.lineTo(size, 0);
    c.lineTo(0, size * 0.67);
    c.fill();
    c.restore();
  }
  c.restore();
}
export class Fracture {
  constructor(stage) {
    this.stage = stage;
    this.hits = [];
    this.lastStrike = -Infinity;
    this.canvas = document.createElement('canvas');
    this.canvas.id = 'fractures';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.ctx = this.canvas.getContext('2d');
    this.clearTool();
    window.addEventListener(
      'pointerdown',
      (e) => {
        if (
          !this.tool ||
          !e.isPrimary ||
          e.button !== 0 ||
          e.target.closest('button,input,select,dialog,a,#oath,.live,#settings,.hud')
        )
          return;
        const { clientX: x, clientY: y } = e;
        if (this.tool === 8) this.smash({ x, y }, performance.now());
        if (this.tool === 11) this.repair({ x, y }, performance.now(), true);
      },
      true,
    );
  }
  clearTool() {
    this.tool = 0;
    this.sample = this.focus = null;
    this.speed = 0;
  }
  reset() {
    this.clearTool();
    for (const hit of this.hits) hit.el?.classList.remove('fractured');
    this.hits = [];
    this.canvas.remove();
  }
  locate(hit, box) {
    return { x: box.left + box.width * hit.u, y: box.top + box.height * hit.v };
  }
  smash(point, now) {
    if (now - this.lastStrike < 580 || this.hits.length >= 10) return;
    const rect = this.stage.getBoundingClientRect();
    const radius = clamp(Math.min(rect.width, rect.height) * 0.115, 35, 84);
    const x = clamp(point.x, rect.left + radius * 0.55, rect.right - radius * 0.55);
    const y = clamp(point.y, rect.top + radius * 0.6, rect.bottom - radius * 0.65);
    if (this.hits.some((h) => distance(this.locate(h, rect), { x, y }) < radius * 0.96)) return;
    const el =
      (!this.stage.classList.contains('expanded') &&
        [...document.querySelectorAll(areas)]
          .filter((e) => !e.inert && !e.classList.contains('fractured') && e.offsetWidth)
          .sort((a, b) => distance(center(a), point) - distance(center(b), point))[0]) ||
      null;
    const hit = {
      ...makeCrack(),
      el,
      seed: Math.random() * 40,
      u: (x - rect.left) / rect.width,
      v: (y - rect.top) / rect.height,
      radius,
      start: now,
      repairing: false,
      specks: Array.from({ length: 38 }, () => ({
        x: Math.random() * 2 - 1,
        y: Math.random() * 2 - 1,
        w: Math.random() * 1.7,
      })),
      debris: Array.from({ length: 130 }, (_, i) => {
        const a = Math.random() * TAU,
          s = 35 + Math.random() * 176;
        return {
          x: s * Math.cos(a),
          y: s * Math.sin(a) - 125,
          life: 0.46 + Math.random() * 0.54,
          spin: Math.random() * 14 - 7,
          r: 1 + Math.random() ** 3 * 11,
          color: ['#13f286', '#50efda', '#b3ffdb', '#0cb854'][i % 4],
        };
      }),
    };
    this.hits.push(hit);
    this.lastStrike = now;
    if (el) {
      shards(el, false, hit.seed);
      el.classList.add('fractured');
    }
    impact(false);
  }
  repair(p, now, tap = false) {
    const rect = this.stage.getBoundingClientRect();
    const dist = (h) =>
      Math.min(
        distance(this.locate(h, rect), p),
        h.el && h.el.offsetWidth ? distance(center(h.el), p) : Infinity,
      );
    const hit = this.hits
      .filter((h) => !h.repairing && dist(h) < h.radius * 1.7 + 18)
      .sort((a, b) => dist(a) - dist(b))[0];
    if (!hit) {
      this.focus = null;
      return;
    }
    if (this.focus !== hit) {
      this.focus = hit;
      this.since = now;
    }
    if (!tap && now - this.since < 260) return;
    this.focus = null;
    hit.repairing = true;
    hit.start = now;
    shards(hit.el, true, hit.seed);
    impact(true);
  }
  track(index, point, now) {
    if (this.tool !== index) {
      this.clearTool();
      this.tool = index;
    }
    const rect = this.stage.getBoundingClientRect();
    const p = { x: point.x + rect.left, y: point.y + rect.top };
    if (index === 11) {
      this.repair(p, now);
      return;
    }
    if (!this.sample || now - this.sample.time > 300) this.sample = { ...p, time: now };
    const dt = now - this.sample.time;
    if (dt < 65) return;
    const travel = distance(this.sample, p);
    const speed = travel / dt;
    const edge = Math.min(point.x, point.y, rect.width - point.x, rect.height - point.y);
    const threshold = clamp(rect.width / 1000, 0.42, 0.92);
    if ((this.speed > threshold && speed < this.speed * 0.5) || (speed > threshold && edge < 55))
      this.smash(p, now);
    this.speed = speed;
    this.sample = { ...p, time: now };
  }
  draw(now, background) {
    if (!this.hits.length) {
      this.canvas.remove();
      return;
    }
    const host = document.fullscreenElement || document.body;
    if (this.canvas.parentNode !== host) host.append(this.canvas);
    const ratio = Math.min(devicePixelRatio, 1.6);
    const cw = Math.round(innerWidth * ratio),
      ch = Math.round(innerHeight * ratio);
    const c = this.ctx,
      rect = this.stage.getBoundingClientRect();
    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      this.canvas.width = cw;
      this.canvas.height = ch;
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    c.clearRect(0, 0, innerWidth, innerHeight);
    this.hits = this.hits.filter((hit) => {
      const f = clamp((now - hit.start) / 760, 0, 1);
      if (hit.repairing && f === 1) {
        hit.el?.classList.remove('fractured');
        return false;
      }
      const q = hit.repairing ? 1 - f : f;
      const p = this.locate(hit, rect);
      const r = hit.radius * Math.min(1, 0.08 + q * 4);
      drawHole(background, { x: p.x - rect.left, y: p.y - rect.top }, r, hit);
      if (f < 1) {
        particles(c, p, hit.debris, q);
        if (hit.el && hit.el.offsetWidth) particles(c, center(hit.el), hit.debris, q);
      }
      return true;
    });
  }
}
