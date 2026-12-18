// The two short transients come from the supplied tool-forming sequence.
// A continuous low, beating resonance bridges any length of hold.
let ac,
  master,
  active,
  clips = {},
  muted = false;
try {
  muted = localStorage.getItem('lantern-muted') === 'yes';
} catch {}
export function isMuted() {
  return muted;
}
export function unlock() {
  if (muted) return;
  try {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain();
      master.gain.value = 0.68;
      master.connect(ac.destination);
      for (const name of ['charge', 'snap', 'depleted']) {
        fetch('./assets/' + name + '.wav')
          .then((r) => r.arrayBuffer())
          .then((bytes) => ac.decodeAudioData(bytes))
          .then((b) => {
            clips[name] = b;
            if (active) {
              if (name === 'charge') sample(name, active.bus, active.rate, 0.79, active.start);
              else if (name === 'snap') sample(name, active.bus, active.snapRate, 0.38, active.seal);
            }
          })
          .catch(() => {}); // Resonance still works if samples are unavailable.
      }
    }
    if (ac.state !== 'running') ac.resume().catch(() => {});
  } catch {
    ac = null;
  }
}
export function toggleSound() {
  muted = !muted;
  try {
    localStorage.setItem('lantern-muted', muted ? 'yes' : 'no');
  } catch {}
  if (muted) release(false);
  else unlock();
  if (master) master.gain.setTargetAtTime(muted ? 0 : 0.68, ac.currentTime, 0.018);
  if (!muted) wake();
}
function sample(name, bus, rate, level, start) {
  const b = clips[name];
  if (!b) return;
  const offset = Math.max(0, ac.currentTime - start) * rate;
  if (offset >= b.duration) return;
  const clip = ac.createBufferSource(),
    mix = ac.createGain();
  clip.buffer = b;
  clip.playbackRate.value = rate;
  mix.gain.value = level;
  clip.connect(mix).connect(bus);
  clip.start(Math.max(ac.currentTime, start), offset);
}
function resonance(bus, start, from, to, volume, decay) {
  const osc = ac.createOscillator(),
    amp = ac.createGain();
  osc.frequency.setValueAtTime(from, start);
  osc.frequency.exponentialRampToValueAtTime(to, start + decay * 0.78);
  amp.gain.setValueAtTime(0, start);
  amp.gain.linearRampToValueAtTime(volume, start + Math.min(0.038, decay / 3));
  amp.gain.exponentialRampToValueAtTime(0.0001, start + decay);
  osc.connect(amp).connect(bus);
  osc.start(start);
  osc.stop(start + decay);
}
export function wake() {
  if (!ac || muted) return;
  resonance(master, ac.currentTime, 75, 40, 0.15, 0.46);
  resonance(master, ac.currentTime, 157, 144, 0.064, 0.35);
  sample('snap', master, 0.67, 0.22, ac.currentTime);
}
const speeds = [0.93, 1.06, 0.97, 1.1, 0.89, 0.95];
export const formationTime = (choice) => 1610 / speeds[choice];
export function energize(choice) {
  release(false);
  if (!ac || muted) return;
  const start = ac.currentTime,
    bus = ac.createGain(),
    rate = speeds[choice];
  bus.connect(master);
  const sources = [];
  active = {
    start,
    bus,
    rate,
    sources,
    snapRate: [0.49, 1.08, 0.72, 1.22, 0.96, 0.57][choice],
    seal: start + 1.61 / rate,
  };
  sample('charge', bus, rate, 0.79, start);
  const { seal, snapRate } = active;
  sample('snap', bus, snapRate, 0.38, seal);
  resonance(bus, seal, choice === 2 ? 99 : 74, 33, 0.17, 0.63);
  for (const [base, level] of [
    [36, 0.063],
    [71, 0.044],
    [73, 0.027],
    [146, 0.023],
    [149, 0.018],
    [292, 0.006],
  ]) {
    const osc = ac.createOscillator(),
      amp = ac.createGain();
    osc.frequency.value = base * rate;
    amp.gain.setValueAtTime(0, start);
    amp.gain.linearRampToValueAtTime(level, seal);
    osc.connect(amp).connect(bus);
    osc.start(start);
    sources.push(osc);
  }
}
export function release(tail = true) {
  if (!active) return;
  const { bus, sources, rate, start } = active;
  active = null;
  const t = ac.currentTime;
  bus.gain.setTargetAtTime(0, t, 0.047);
  for (const osc of sources) osc.stop(t + 0.29);
  if (tail && !muted && t - start > 0.18) {
    resonance(master, t, 143 * rate, 37, 0.095, 0.4);
    sample('snap', master, 0.38, 0.18, t);
  }
}

export function depleted() {
  if (!ac || muted) return;
  const t = ac.currentTime;
  resonance(master, t, 180, 72, 0.22, 0.32);
  if (clips.depleted) sample('depleted', master, 1, 1, t + 0.14);
  else if (window.speechSynthesis) {
    const alert = new SpeechSynthesisUtterance('Ring charge depleted');
    alert.pitch = 0.6;
    alert.rate = 0.9;
    alert.lang = 'en-US';
    speechSynthesis.speak(alert);
  }
}
export function recharged() {
  if (!ac || muted) return;
  const t = ac.currentTime;
  for (const [i, f] of [220, 330, 440, 660].entries())
    resonance(master, t + 0.1 * i, f * 0.97, f, 0.105, 0.55);
}
export function impact(repair) {
  if (!ac || muted) return;
  const t = ac.currentTime;
  if (repair) {
    resonance(master, t, 180, 680, 0.13, 0.5);
    sample('snap', master, 1.7, 0.28, t + 0.25);
  } else {
    resonance(master, t, 145, 28, 0.35, 0.5);
    sample('snap', master, 0.57, 0.84, t);
  }
}
