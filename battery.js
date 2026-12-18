import { Oath } from './oath.js?v=13';
import * as sound from './sound.js?v=13';

// Seconds of sustained use from full charge, ordered by construct model.
const runtime = [100, 125, 18, 120, 75, 145, 22, 128, 72, 105, 180, 86];
export class Battery {
  constructor(onEmpty, onFull) {
    this.left = 100;
    this.locked = false;
    this.docked = false;
    this.base = 0;
    this.count = 0;
    this.onEmpty = onEmpty;
    this.oath = new Oath((count, fraction) => {
      this.count = count;
      this.left = this.base + (100 - this.base) * fraction;
      if (fraction === 1) {
        this.count = 0;
        this.locked = false;
        this.docked = false;
        this.station.finish();
        onFull();
        sound.recharged();
      }
      this.paint();
    });
    this.paint();
  }
  paint() {
    const n = this.left === 100 ? 100 : Math.min(99, Math.ceil(this.left));
    if (this.shown === n) return;
    this.shown = n;
    document.querySelector('#dock-meter').textContent = n + '%';
    document.querySelector('#depleted').hidden = !this.locked;
    document.querySelector('#depleted strong').textContent = n
      ? 'Finish the oath'
      : 'Ring charge depleted';
    document.querySelector('output').textContent = n + '%';
    document.querySelector('#bar div').style.width = n + '%';
    document.querySelector('#stage-charge').textContent = n + '%';

    document.body.classList.toggle('depleted', this.locked);
    document.body.classList.toggle('low', n <= 15 && !this.locked);
  }
  use(i, ms) {
    if (this.locked || this.docked || ms <= 0) return;
    if (this.left === 100) this.oath.label.textContent = 'Connect the ring, then speak the oath.';
    if (this.count) {
      this.count = 0;
      this.oath.highlight(0, false);
    }
    this.left = Math.max(0, this.left - ms / (runtime[i] * 10));
    if (this.left < 40) this.oath.prepare();
    if (!this.left) {
      this.locked = true;
      this.onEmpty();
      this.count = 0;
      sound.depleted();
    }
    this.paint();
  }
  connect() {
    this.docked = true;
    if (!this.count) this.base = this.left;
    this.oath.show(this.count);
  }
  disconnect() {
    this.docked = false;
    this.oath.stop();
    this.oath.button.hidden = true;
    this.oath.label.textContent = this.count
      ? 'Reconnect to continue the oath.'
      : 'Connect the ring, then speak the oath.';
    this.oath.highlight(this.count, false);
  }
}
