import { activateAudio } from './access.js?v=13';
import * as sound from './sound.js?v=13';

const $ = (s) => document.querySelector(s);
const clamp = (v) => Math.max(0, Math.min(1, v));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

export class Station {
  constructor(battery, onConnect) {
    this.battery = battery;
    this.onConnect = onConnect;
    this.slider = $('#charger');
    this.canvas = $('#battery-view');
    this.light = $('#lens-light');
    this.tip = $('#dock-tip');
    this.disconnect = $('#undock');
    this.slide = 0;
    this.zoom = 0;
    this.energy = 0;
    this.disconnect.onclick = () => {
      this.release();
      this.slider.focus({ preventScroll: true });
    };
    this.slider.addEventListener('pointerdown', (e) => {
      if (this.returnAt || !e.isPrimary || e.button !== 0 || this.pointer != null) return;
      activateAudio();
      const x = this.at(e);
      if (this.battery.docked && x < 0.4) return;
      this.pointer = e.pointerId;
      this.slider.setPointerCapture(e.pointerId);
      this.origin = x;
      this.start = this.slide;
      this.slider.classList.add('dragging');
    });
    this.slider.onpointermove = (e) => {
      if (this.pointer !== e.pointerId) return;
      const delta = this.at(e) - this.origin;
      if (this.battery.docked && delta < -0.07) this.release();
      if (!this.battery.docked) this.place(this.start + delta / 0.43);
    };
    this.slider.onpointerup = (e) => {
      if (this.pointer !== e.pointerId) return;
      this.pointer = null;
      this.slider.classList.remove('dragging');
      if (this.battery.docked) return;
      const end = this.at(e);
      if ((end > 0.55 && this.origin < 0.78) || this.start + (end - this.origin) / 0.43 > 0.86)
        this.connect();
      else this.place(this.start === 1 ? 0 : this.start);
    };
    this.slider.onlostpointercapture = () => {
      if (this.pointer != null) {
        this.pointer = null;
        this.slider.classList.remove('dragging');
        this.place(this.battery.docked ? 1 : 0);
      }
    };
    this.slider.onkeydown = (e) => {
      if (
        !['ArrowRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'Home', 'End', 'Enter', ' '].includes(e.key)
      )
        return;
      e.preventDefault();
      e.stopPropagation();
      if (this.returnAt) return;
      if (e.repeat && this.battery.docked) return;
      const forward = ['ArrowRight', 'ArrowUp'].includes(e.key);
      if (e.key === 'Home' || (this.battery.docked && !forward && e.key !== 'End')) this.release();
      else if (['Enter', ' ', 'End'].includes(e.key) || (forward && this.slide >= 0.89)) this.connect();
      else if (!this.battery.docked) this.place(this.slide + (forward ? 0.1 : -0.1));
    };
    new ResizeObserver(() => this.refresh()).observe(this.slider);
    new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      if (this.visible) {
        this.load();
        this.refresh();
      } else if (this.returnAt) this.release();
      else if (this.battery.docked && this.battery.oath.active) this.battery.oath.stop();
    }).observe(this.slider);
    this.place(0);
  }
  focus() {
    $('#station').scrollIntoView({ block: 'center', behavior: reduced.matches ? 'instant' : 'smooth' });
    this.slider.focus({ preventScroll: true });
  }
  at(e) {
    const r = this.slider.getBoundingClientRect();
    return (e.clientX - r.left) / r.width;
  }
  select(id, model) {
    this.id = id;
    const guy = id === 1;
    if (this.assetId !== id) {
      this.slider.classList.remove('charged');
      this.canvas.hidden = true;
      this.assetId = id;
      this.lamp = this.batteryModel = null;
    }
    this.model = model;
    $('#wearer').textContent = id === 2 ? 'Hal Jordan · 2011' : guy ? 'Guy Gardner' : 'Hal Jordan';
    this.poster =
      id === 2 ? './assets/legacy-hero.webp' : guy ? './assets/guy-hero.webp' : './assets/hero.png';
    if (!model || !this.render) this.fallback();
    this.refresh();
  }
  loadBattery() {
    if (!this.id || this.lamp || !this.render || !this.visible) return;
    const id = this.id;
    this.assets ??= [];
    this.lamp = this.assets[id] ??= this.render.load(id).catch(() => null);
    this.lamp.then((group) => {
      if (id !== this.id) return;
      this.batteryModel = group;
      this.refresh();
    });
  }
  async load() {
    if (this.loaded) return;
    this.loaded = true;
    try {
      const { makeLantern } = await import('./model-source/lantern.js?v=13');
      this.render = makeLantern(this.canvas);
      this.canvas.onwebglcontextlost = () => {
        this.render = null;
        this.refresh();
      };
      this.refresh();
    } catch {
      this.fallback();
    }
  }
  place(position) {
    this.slide = clamp(position);
    this.slider.setAttribute('aria-valuenow', Math.round(this.slide * 100));
    this.slider.setAttribute(
      'aria-valuetext',
      this.battery.docked ? 'Connected' : this.slide ? 'Moving toward lantern' : 'Disconnected',
    );
    this.slider.style.setProperty('--slide', this.slide);
    this.refresh();
  }
  connect() {
    if (this.battery.docked) return;
    activateAudio();
    sound.unlock();
    this.onConnect();
    sound.wake();
    this.slider.classList.remove('charged');
    this.connectedAt = this.lastLitDraw = performance.now();
    this.slowLighting = false;
    this.battery.connect();
    this.slider.classList.add('connected');
    this.disconnect.hidden = false;
    this.tip.textContent = 'Connected · Speak the oath';
    this.place(1);
  }
  finish() {
    this.tip.textContent = 'Ring fully charged';
    this.returnAt = performance.now() + 360;
    this.progress = 0;
    this.lastDraw = this.returnAt;
    this.slider.classList.add('charged');
    this.disconnect.hidden = true;
    this.slider.setAttribute('aria-valuetext', 'Fully charged');
    if (!this.visible) return this.release();
    this.refresh();
  }
  release() {
    const complete = !!this.returnAt;
    this.returnAt = null;
    if (this.connectedAt) {
      this.battery.disconnect();
      if (complete) this.battery.oath.label.textContent = 'Oath complete · Ring fully charged';
      this.connectedAt = null;
      this.disconnect.hidden = true;
      this.slider.classList.remove('connected');
    }
    this.tip.textContent = 'Slide the ring right to connect';
    this.place(0);
  }
  fallback() {
    this.canvas.hidden = true;
    const signet = this.slider.querySelector('img');
    const src =
      this.slide > 0.62
        ? this.id === 2
          ? './assets/legacy-side.webp'
          : this.poster?.includes('guy')
            ? './assets/guy-side.webp'
            : './assets/side.png'
        : this.poster;
    if (src && signet.getAttribute('src') !== src) signet.src = src;
  }
  refresh() {
    if (!this.visible || this.queued) return;
    this.queued = requestAnimationFrame((t) => this.draw(t));
  }
  draw(t) {
    this.queued = null;
    if (!this.visible) return;
    this.loadBattery();
    const lit = !!this.connectedAt;
    const age = lit ? t - this.connectedAt : 0;
    this.zoom = lit ? (reduced.matches ? 1 : 1 - (1 - clamp(age / 520)) ** 3) : 0;
    let back = 0;
    if (this.returnAt) {
      // Guarantee intermediate poses even if a slow GPU stalls the first frame.
      const dt = Math.max(0, t - this.lastDraw);
      this.lastDraw = Math.max(this.lastDraw, t);
      const u = (this.progress = reduced.matches ? 1 : clamp(this.progress + Math.min(dt, 235) / 940));
      if (u === 1) return this.release();
      back = u * u * (3 - 2 * u);
      this.zoom *= 1 - back;
      this.slide = 1 - back;
      this.slider.style.setProperty('--slide', this.slide);
      this.slider.setAttribute('aria-valuenow', Math.round(this.slide * 100));
      if (back > 0) this.slider.classList.remove('connected');
    }
    const strike = reduced.matches ? 1 : clamp((age - 140) / 290);
    const pulse = reduced.matches ? 0 : 0.06 * Math.sin(age * 0.009) + 0.035 * Math.cos(age * 0.014);
    const charge = this.battery.oath.count / this.battery.oath.tokens.length;
    this.energy = lit ? strike * (0.47 + 0.43 * charge + pulse) * (1 - back) : 0;
    const wave = reduced.matches ? 0.63 : (0.5 - 0.5 * Math.cos(age * 0.0047)) ** 1.65;
    const lime = this.id === 1 ? wave : 0;
    if (this.id === 1)
      this.energy = lit ? strike * (0.39 + 0.52 * wave + 0.09 * charge) * (1 - back) : 0;
    this.slider.style.setProperty('--lime', lime);
    this.slider.style.setProperty('--energy', this.energy);
    // When a frame stalls, reuse the exact two lighting states baked from
    // the fixed dock camera. Continue drawing the moving ring in 3D.
    if (lit && this.id && t - this.lastLitDraw > 238 && !reduced.matches) this.slowLighting = true;
    this.lastLitDraw = t;
    const baked = lit && this.id && age >= 520 && this.slowLighting && !back;
    let lens;
    if (!baked && this.render && this.model && (!this.id || this.batteryModel)) {
      const w = Math.min(1440, Math.round(this.slider.clientWidth * Math.min(devicePixelRatio, 1.7)));
      if (w > 0) {
        try {
          lens = this.render(
            this.model,
            this.slide,
            this.zoom,
            this.energy,
            w,
            Math.round(w / 2),
            this.id,
            this.batteryModel,
            lime,
          );
          this.canvas.hidden = false;
        } catch {
          this.render = null;
          this.fallback();
        }
      }
    } else this.fallback();
    const fallbackX = this.id === 2 ? 12 : this.poster?.includes('guy') ? 22 : 13.5;
    const x = lens?.x ?? fallbackX + ((this.id ? 41 : 58) - fallbackX) * this.slide;
    const y = lens?.y ?? (lit ? 50 : this.id === 2 ? 40 : this.poster?.includes('guy') ? 42 : 46);
    this.light.style.left = x + '%';
    this.light.style.top = y + '%';
    this.light.style.width = 22 - this.slide * 11 + '%';
    // No WebGL work at rest. Limit shimmer while the recognizer is running.
    clearTimeout(this.redraw);
    if (this.returnAt) this.refresh();
    else if (lit)
      this.redraw = setTimeout(
        () => this.refresh(),
        age < 650 ? 16 : reduced.matches ? 300 : baked ? 32 : 70,
      );
  }
}
