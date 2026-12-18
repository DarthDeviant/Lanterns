import { sampleFace, fitFace } from './face.js?v=13';
import { Station } from './charging.js?v=13';
import { activateAudio, initialAccess, video as videoConstraints } from './access.js?v=13';
import { Fracture } from './damage.js?v=13';
import { Battery } from './battery.js?v=13';
import { createTracker } from './detection.js?v=13';
import { HandFit, Snaps } from './fitting.js?v=13';
import * as sound from './sound.js?v=13';
import { Coverage } from './coverage.js';
import { Interaction, wearable } from './interaction.js?v=13';
import { Megaphone } from './megaphone.js?v=13';
const action = new Interaction(),
  mic = new Megaphone();
const snaps = new Snaps(),
  coverage = new Coverage();
const barrier = () => (guy ? choice === 2 : choice === 0);
let noteUntil = 0;
const $ = (selector) => document.querySelector(selector);
const stage = $('.stage'),
  video = $('video'),
  canvas = $('canvas'),
  ctx = canvas.getContext('2d');
const hint = $('.hint'),
  pitch = $('#pitch'),
  defaultPitch = pitch.textContent;
const sets = [
  ['Shield', 'Blade', 'Hammer', 'Lance', 'Band', 'Drill'],
  ['The Finger', 'Megaphone', 'Cube', 'Oven mitts', 'Claw', 'Muzzle'],
];
let ringId = 0,
  guy = false,
  names = sets[0],
  projection;
const art = sets.flat().map((_, i) => {
  const img = new Image();
  img.src = './assets/power' + i + '.webp';
  return img;
});
const remembered = [0, 0, 0];

let choice = 0,
  enabled = true,
  powering = false,
  transitionAt = 0,
  transitionFrom = 0,
  direction = 1,
  mode = 'idle',
  full = false;

const damage = new Fracture(stage);
let usingTool = false;
let recoveredUntil = 0,
  waitForRelease = false;
const battery = new Battery(
  () => {
    holding = false;
    previewEnd = 0;
    panel(false);
    resetPower();
    snaps.reset();
  },
  () => {
    recoveredUntil = performance.now() + 1800;
    waitForRelease = true;
    previewEnd = 0;
    holding = false;
    pitch.textContent = defaultPitch;
  },
);
const station = (battery.station = new Station(battery, () => {
  previewEnd = 0;
  holding = false;
  waitForRelease = true;
  resetPower();
  snaps.reset();
}));
for (const b of document.querySelectorAll('.go-charge'))
  b.onclick = async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    if (full) fullscreen(false);
    station.focus();
  };
$('#back-to-ring').onclick = () => {
  station.release();
  stage.scrollIntoView({ block: 'center', behavior: reduced.matches ? 'instant' : 'smooth' });
  (mode === 'idle' ? $('#start') : mode === 'model' ? $('#return') : $('#exit')).focus({
    preventScroll: true,
  });
};
function blink() {
  return reduced.matches ? 0.7 : (0.5 + 0.5 * Math.cos(performance.now() * 0.007)) ** 2;
}
function setIcon(button, icon, title) {
  button.querySelector('use').setAttribute('href', '#' + icon);
  button.title = title;
  button.setAttribute('aria-label', title);
}
function reflectSound() {
  const on = !sound.isMuted();
  $('#audio').setAttribute('aria-pressed', on);
  setIcon($('#audio'), on ? 'sound' : 'mute', on ? 'Mute sound' : 'Enable sound');
}
reflectSound();
$('#audio').onclick = () => {
  sound.toggleSound();
  if (sound.isMuted()) mic.reset();
  else activateAudio();
  if (powering && !sound.isMuted()) sound.energize(choice);
  reflectSound();
};
const cards = names.map((name, i) => {
  const el = document.createElement('button');
  el.className = 'choice';
  el.setAttribute('aria-pressed', i === choice);
  el.innerHTML =
    '<span class="number" aria-hidden="true">' +
    (i + 1) +
    '</span><svg><use href="#tick"/></svg><span class="item"></span>' +
    name;
  el.querySelector('.item').style.background = 'url(' + art[i + 6].src + ') center / contain no-repeat';
  el.onclick = () => select(i);
  $('.choices').append(el);
  return el;
});
function switchRing(next) {
  if (next === ringId) return;
  remembered[ringId] = choice;
  damage.reset();
  station.release();
  ringId = next;
  guy = next === 1;
  station.select(ringId, null);
  $('h1').textContent = guy ? 'In the blackest night' : 'In The brightest day';
  names = sets[Number(guy)];
  $('#gardner').setAttribute('aria-pressed', guy);
  $('#emerald').setAttribute('aria-pressed', ringId === 0);
  $('#legacy').setAttribute('aria-pressed', ringId === 2);
  document.body.classList.toggle('legacy', ringId === 2);
  document.body.classList.toggle('gardner', guy);
  const link = $('.modelbar a');
  link.download = ringId === 2 ? 'Hal-Jordan-2011.glb' : guy ? 'Gardner.glb' : 'Hal-Jordan.glb';
  link.href =
    ringId === 2
      ? './models/GildedEmerald.glb?v=13'
      : guy
        ? './assets/Gardner.glb'
        : './assets/Emerald.glb';
  cards.forEach((card, i) => {
    card.lastChild.textContent = names[i];
    card.querySelector('.item').style.background =
      'url(' + art[i + (guy ? 0 : 6)].src + ') center / contain no-repeat';
  });
  loadModel();
  select(remembered[ringId]);
}
function prepare() {
  if (!projection) {
    import('./hardlight.js?v=13')
      .then((m) => {
        if (projection) return;
        projection = m.initConstructs();
        projection.canvas.hidden = true;
        canvas.after(projection.canvas);
        projection.canvas.onwebglcontextlost = () => {
          projection.canvas.remove();
          projection = null;
        };
      })
      .catch(() => {});
  }
}
$('#emerald').onclick = () => switchRing(0);
$('#gardner').onclick = () => switchRing(1);
$('#legacy').onclick = () => switchRing(2);
function select(i) {
  choice = (i + names.length) % names.length;
  cards.forEach((card, index) => card.setAttribute('aria-pressed', index === choice));
  resetPower();
  if (mode === 'demo') showDemo();
}
$('#next').onclick = () => select(choice + 1);
$('#previous').onclick = () => select(choice - 1);
$('#toggle').onclick = () => {
  enabled = !enabled;
  $('#toggle').setAttribute('aria-checked', enabled);
  resetPower();
  if (mode === 'demo') showDemo();
};
const voice = $('#voice'),
  micButton = $('#microphone'),
  dismiss = $('#dismiss');
const volume = $('#volume');
volume.oninput = () => mic.setLevel(+volume.value / 100);
let micOff = false;
micButton.onclick = () => {
  activateAudio();
  if (sound.isMuted()) $('#audio').click();
  mic.arm();
  micOff = !mic.armed;
  if (mic.armed && mode === 'demo') previewEnd = performance.now() + 5200;
};
dismiss.onclick = () => {
  if (guy && choice === 5 && !action.helmet && action.face && charge >= 0.94) {
    action.helmet = true;
    return;
  }
  action.dismiss();
};
function updateMic(active) {
  const available =
    !battery.locked &&
    !battery.docked &&
    (mode === 'camera' || mode === 'demo') &&
    guy &&
    choice === 1 &&
    enabled;
  voice.hidden = !available;
  if (!available) return;
  if (!mic.armed && !micOff && !mic.error && !document.hidden && !sound.isMuted()) mic.arm();
  mic.update(active && !sound.isMuted() && !document.hidden);
  const label = mic.stream
    ? 'Mic live'
    : mic.pending
      ? 'Connecting…'
      : mic.armed
        ? 'Mic ready'
        : 'Enable mic';
  if (micButton.lastElementChild.textContent !== label) {
    micButton.lastElementChild.textContent = label;
    micButton.setAttribute('aria-pressed', String(mic.armed));
    micButton.title = mic.armed
      ? 'Turn off microphone'
      : 'Enable microphone for local voice amplification';
    micButton.classList.toggle('broadcast', !!mic.stream);
  }
}
const dialog = $('dialog');
function info(gestures) {
  $('#title').textContent = gestures ? 'Gesture guide' : 'How it works';
  $('#details').innerHTML = gestures
    ? '<p><strong>1. Wear the ring.</strong> Show the back of one open hand. Turn it over to see the underside of the ring. The ring will appear on your middle finger. Use Ring fit in the camera view to change fingers, size or position.</p><p><strong>2. Form a construct.</strong> Close that hand into a fist and hold it. Open it to release most constructs.</p><p><strong>3. Snap with either hand.</strong> Touch your thumb to your middle finger, then flick your middle finger into your palm. Keep both fingertips in view. Each snap selects the next construct.</p><p><strong>4. Expand your protection.</strong> Hold your fist closed for three seconds to grow Hal’s shield or Guy’s cube around you.</p><p><strong>5. Grab a construct.</strong> Keep the ring fist closed. Grip the floating blade or hammer with your other hand, then move that hand to wield it. Open it to release. Grab the band to wear it on that wrist.</p><p><strong>6. Wear both mitts.</strong> Hold a ring fist until the mitts form, then open both hands. Clench either fist to curl that mitt. Use Dismiss to remove the mitts or band.</p><p><strong>7. Speak through the megaphone.</strong> Hold your ring fist closed to broadcast. The mic is ready automatically when sound is on. Start at low volume or use headphones. Open your fist to stop broadcasting.</p><p><strong>8. Wear the muzzle.</strong> Select Guy’s muzzle and form it with a fist. Bring it up to your face or select Wear helmet. Open your hand once fitted. Dismiss removes it.</p><p>Lower both hands for a moment to change your ring hand.</p>'
    : '<p><strong>Switch rings.</strong> Choose Hal Jordan, Guy Gardner or 2011. Each has its own lantern. The two Hal rings share six constructs. Press R to switch even in fullscreen.</p><p><strong>Choose a construct</strong> and select Activate ring to start the camera. Allow camera access when prompted. Use the gesture guide for hand controls.</p><p><strong>Try demo</strong> to explore without a camera. Move the ring and hold down to project it. Use the arrows or number keys 1–6 to switch constructs.</p><p><strong>Ring charge.</strong> Heavy constructs drain the ring fastest. Select Charge rings below the constructs. Slide your ring right into the lantern, then speak the oath when you see Listening. Your progress is shared across all three rings.</p><p><strong>3D model.</strong> Select the ring to turn it around, zoom in or save the GLB.</p><p><strong>Camera privacy.</strong> Tracking happens in this browser. Video stays on your device and is never recorded. On your first visit, allow the camera and microphone together. Both stop after this check. The mic starts automatically for the active megaphone and when you connect the ring. You can pause it on screen. Audio plays locally without recording. Stop the camera to end the session.</p>';
  dialog.showModal();
}
$('#guide').onclick = () => info(true);
$('#about').onclick = () => info(false);
$('#close').onclick = $('#ok').onclick = () => dialog.close();
dialog.onclick = (e) => {
  const r = dialog.getBoundingClientRect();
  if (
    e.target === dialog &&
    (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
  )
    dialog.close();
};
function fullscreen(value) {
  full = value;
  if (value) $('.hud').append($('#audio'), $('#expand'));
  else {
    $('#about').before($('#audio'));
    $('.tools').append($('#expand'));
  }
  stage.classList.toggle('expanded', value);
  setIcon($('#expand'), value ? 'reduce' : 'zoom', value ? 'Exit fullscreen' : 'Enter fullscreen');
}
document.onfullscreenchange = () => fullscreen(!!document.fullscreenElement);
$('#expand').onclick = async () => {
  if (document.fullscreenElement) return document.exitFullscreen();
  if (!full && document.fullscreenEnabled) {
    try {
      await stage.requestFullscreen();
      return;
    } catch {}
  }
  fullscreen(!full);
};

// Move between the introduction, practice view and live camera.
let session = 0,
  tracking,
  pose,
  busy = false,
  fresh = false,
  stream;
const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
const mix = (a, b, t) => a + (b - a) * t;
let width,
  height,
  charge = 0,
  holding = false,
  previewEnd = 0,
  lastFrame = -1,
  lastInference = 0;
let demoX = 0.5,
  demoY = 0.4,
  targetX = 0.5,
  targetY = 0.4;
const fitter = new HandFit();
const feedCanvas = $('#feed'),
  buffer = document.createElement('canvas');
const defaults = { finger: 9, size: 100, position: 47 };
let fit = { ...defaults };
try {
  const data = JSON.parse(localStorage.getItem('lantern-fit'));
  if (
    data &&
    [5, 9, 13, 17].includes(data.finger) &&
    data.size >= 65 &&
    data.size <= 145 &&
    data.position >= 18 &&
    data.position <= 80
  )
    fit = data;
} catch {}
function adjust() {
  for (const key of Object.keys(defaults)) $('#' + key).value = fit[key];
  $('#sval').textContent = fit.size + '%';
  $('#pval').textContent = fit.position + '%';
  try {
    localStorage.setItem('lantern-fit', JSON.stringify(fit));
  } catch {}
}
adjust();
$('#settings').oninput = (e) => {
  fit[e.target.id] = Number(e.target.value);
  adjust();
};
$('#restore').onclick = () => {
  fit = { ...defaults };
  adjust();
};
function panel(open) {
  $('#settings').hidden = !open;
  $('#fit').setAttribute('aria-expanded', open);
  if (open) snaps.reset();
}
$('#fit').onclick = () => panel($('#settings').hidden);
$('#done').onclick = () => panel(false);

new ResizeObserver(() => {
  if (mode === 'camera') {
    pose = null;
    action.reset();
    fitter.reset();
  }
  width = stage.clientWidth;
  height = stage.clientHeight;
  const ratio = Math.min(devicePixelRatio, 2);
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}).observe(stage);
function setMode(value) {
  mode = stage.dataset.mode = value;
  station.release();
  if (['demo', 'loading'].includes(mode)) prepare();
  snaps.reset();
  noteUntil = 0;
  $('#camera-label').textContent =
    value === 'model'
      ? 'Camera off'
      : { idle: 'Camera off', camera: 'Camera on', loading: 'Connecting', demo: 'Demo mode' }[value];
  $('.telemetry').classList.toggle('active', value === 'camera' || value === 'demo');
  $('.intro').hidden = value !== 'idle';
  $('.live').hidden = value === 'idle' || value === 'model';
  $('.modelbar').hidden = value !== 'model';
  video.hidden = feedCanvas.hidden = $('#fit').hidden = value !== 'camera';
  if (value !== 'camera') panel(false);
  $('#state').textContent = {
    idle: 'Camera off',
    model: 'Ring model',
    demo: 'Demo mode',
    camera: 'Camera on',
    loading: 'Connecting',
  }[value];
  $('#exit span').textContent =
    { demo: 'Exit demo', camera: 'Stop camera', loading: 'Cancel' }[value] || 'Exit';
  $('#previous').hidden = $('#next').hidden = value === 'loading';
  if (value === 'idle') $('#start').focus({ preventScroll: true });
  else if (value === 'model') $('#return').focus({ preventScroll: true });
  else $('#exit').focus({ preventScroll: true });
}
function stop(message = defaultPitch) {
  damage.reset();
  session++;
  if (stream) stream.getTracks().forEach((t) => t.stop());
  video.srcObject = null;
  stream = pose = null;
  coverage.reset();
  fitter.reset();
  fresh = false;
  feedCanvas.width = 0;
  if (!busy) buffer.width = 0;
  resetPower();
  previewEnd = 0;
  lastFrame = -1;
  charge = 0;
  holding = false;
  snaps.reset();
  pitch.textContent = message;
  setMode('idle');
}
function resetPower() {
  damage.clearTool();
  action.reset();
  mic.reset();
  voice.hidden = dismiss.hidden = true;
  coverage.target = null;
  powering = false;
  transitionFrom = 0;
  sound.release(false);
  charge = 0;
}
function showDemo() {
  resetPower();
  if (battery.locked || battery.docked) return;
  previewEnd = performance.now() + 5200;
  targetX = demoX = guy
    ? [0.5, 0.385, 0.5, 0.5, 0.363, 0.5][choice]
    : [0.5, 0.38, 0.38, 0.38, 0.455, 0.36][choice];
  targetY = demoY = guy
    ? [0.676, 0.565, 0.4, 0.64, 0.615, 0.605][choice]
    : [0.4, 0.614, 0.609, 0.618, 0.65, 0.59][choice];
  if (guy && choice === 1 && width < 500) {
    targetX = demoX = 0.32;
    targetY = demoY = 0.51;
  } else if (!barrier()) {
    targetY += 0.037;
    demoY = targetY;
  }
}
$('#exit').onclick = () => stop();
$('#demo').onclick = () => {
  setMode('demo');
  showDemo();
  activateAudio();
  sound.unlock();
};
function moveDemo(e) {
  if (mode !== 'demo' || battery.locked || battery.docked) return;
  const rect = canvas.getBoundingClientRect();
  targetX = clamp((e.clientX - rect.left) / width, 0.08, 0.92);
  targetY = clamp((e.clientY - rect.top) / height, 0.12, 0.73);
}
canvas.onpointermove = moveDemo;
canvas.onpointerdown = (e) => {
  if (mode !== 'demo' || !e.isPrimary || battery.locked || battery.docked) return;
  canvas.setPointerCapture(e.pointerId);
  moveDemo(e);
  previewEnd = 0;
  holding = true;
};
canvas.onlostpointercapture = () => (holding = false);
document.addEventListener('keydown', (e) => {
  if (e.target.closest('#station') && e.key !== 'r') return;
  if (dialog.open || e.altKey || e.metaKey || e.ctrlKey) return;
  if (e.key === 'Escape' && !$('#settings').hidden) return panel(false);
  if (e.target.matches('select,input')) return;
  if (e.key.toLowerCase() === 'r' && !e.repeat) return switchRing((ringId + 1) % 3);
  if (e.key === 'Escape') {
    if (full) {
      if (!document.fullscreenElement) fullscreen(false);
    } else if (mode !== 'idle') stop();
  }
  if (/^[1-6]$/.test(e.key)) select(Number(e.key) - 1);
  if (mode === 'demo' && e.key.startsWith('Arrow')) {
    e.preventDefault();
    select(choice + (['ArrowLeft', 'ArrowUp'].includes(e.key) ? -1 : 1));
  }
});
window.addEventListener('blur', () => {
  holding = false;
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (battery.oath.active) battery.oath.stop();
    resetPower();
    holding = false;
    previewEnd = 0;
    snaps.reset();
    coverage.reset();
    pose = null;
    action.reset();
    fitter.reset();
  }
});
window.addEventListener('pagehide', () => {
  station.release();
  if (mode !== 'idle') stop();
});

$('#start').onclick = async () => {
  if (!navigator.mediaDevices?.getUserMedia)
    return stop('Camera access needs a secure browser window. You can still try the demo.');
  activateAudio();
  sound.unlock();
  const id = ++session;
  setMode('loading');
  hint.textContent = 'Allow camera access to begin.';
  let starting = true;
  try {
    await initialAccess;
    if (id !== session) return;
    const feed = await navigator.mediaDevices.getUserMedia({ video: videoConstraints, audio: false });
    if (id !== session) {
      feed.getTracks().forEach((t) => t.stop());
      return;
    }
    stream = video.srcObject = feed;
    feed.getVideoTracks()[0].onended = () => {
      if (id === session) stop('Camera disconnected. Reconnect to try again.');
    };
    await video.play();
    if (id !== session) return;
    starting = false;
    hint.textContent = 'Loading hand tracking…';
    tracking ??= createTracker().catch((e) => {
      tracking = null;
      throw e;
    });
    const detector = await tracking;
    if (id !== session) return;
    tracker = detector;
    setMode('camera');
    hint.textContent = 'Show your ring hand.';
    sound.wake();
  } catch (err) {
    if (id !== session) return;
    const errors = {
      NotAllowedError: 'Camera access is blocked. Allow it in your browser or try the demo.',
      NotFoundError: 'No camera found. Connect a camera or try the demo.',
      NotReadableError: 'Camera unavailable. Close other camera apps or try the demo.',
    };
    stop(
      starting
        ? errors[err.name] || 'Couldn’t open the camera. Try again or use the demo.'
        : 'Hand tracking couldn’t load. Try again or use the demo.',
    );
  }
};

let tracker;
async function readHands(time) {
  busy = true;
  const id = session;
  try {
    const scale = Math.min(1, 960 / Math.max(video.videoWidth, video.videoHeight));
    const w = Math.round(video.videoWidth * scale),
      h = Math.round(video.videoHeight * scale);
    if (!w || !h) return;
    if (buffer.width !== w || buffer.height !== h) {
      buffer.width = w;
      buffer.height = h;
    }
    buffer.getContext('2d', { alpha: false }).drawImage(video, 0, 0, w, h);
    const muzzle = guy && choice === 5 && enabled && !battery.locked && !battery.docked;
    const [data, face] = await Promise.all([
      tracker.detect(buffer, time),
      muzzle ? sampleFace(buffer, time) : null,
    ]);
    if (id !== session || document.hidden) return;
    const result = fitter.update(data, time, width, height, w, h, fit);
    pose = result.pose;
    action.observe(result, time);
    if (muzzle && guy && choice === 5)
      action.face = fitFace(face, action.face, time, width, height, w, h);
    fresh = true;
    if (battery.locked || battery.docked) return;
    if (enabled && barrier() && result.ring && (pose?.closed || charge > 0))
      coverage.sample(buffer, result.ring[9], time);
    if (!$('#settings').hidden || dialog.open) snaps.reset();
    else if (snaps.update(result, time)) {
      select(choice + 1);
      noteUntil = performance.now() + 1040;
    }
  } catch (e) {
    if (id === session) {
      tracker?.dispose();
      tracker = tracking = null;
      stop('Hand tracking stopped. Start the camera again or try the demo.');
    }
  } finally {
    busy = false;
    if (id !== session) buffer.width = 0;
  }
}

const tau = Math.PI * 2;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const sparks = Array.from({ length: 100 }, () => ({
  x: Math.random(),
  y: Math.random(),
  speed: Math.random(),
  phase: Math.random() * tau,
}));
function glow(x, y, r, strength) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
  gradient.addColorStop(0, 'rgba(98,255,164,' + strength + ')');
  gradient.addColorStop(0.34, 'rgba(16,255,105,' + strength * 0.4 + ')');
  gradient.addColorStop(1, 'rgba(0,255,87,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}
// Use the same asset in the opening view, the model inspector and the hand overlay.
// The atlas bakes the depth-masked GLB at 288 viewing angles, avoiding a
// WebGL readback for each camera frame. Use the live model while it loads.
const visuals = [0, 1, 2].map((id) => {
  const load = (name) => {
    const image = new Image();
    image.src = './assets/' + (id === 2 ? 'legacy-' : id === 1 ? 'guy-' : '') + name + '?v=13';
    return image;
  };
  const worn = load(id ? '360.webp' : 'emerald-360.webp');
  const posters = ['hero', 'front', 'side', 'rear'].map((name) => load(name + (id ? '.webp' : '.png')));
  return { worn, posters };
});
let worn, posters;
let frame,
  loadingModel = true,
  pitch3d,
  yaw,
  zoom,
  drag;
const modelHint = $('#model-hint');
function viewHint() {
  modelHint.textContent = loadingModel
    ? 'Loading 3D model…'
    : frame
      ? 'Drag to rotate'
      : 'Still views · Drag to change angle';
}
async function loadModel() {
  const item = visuals[ringId];
  worn = item.worn;
  posters = item.posters;
  frame = null;
  loadingModel = true;
  viewHint();
  const which = ringId;
  item.loading ??= import('./ring.js?v=13').then((m) => m.initRing(which)).catch(() => null);
  const loaded = await item.loading;
  if (ringId !== which) return;
  frame = loaded;
  station.select(ringId, frame?.model);
  loadingModel = false;
  lastView = '';
  viewHint();
}

function zoomBy(factor) {
  zoom = clamp(zoom * factor, 0.63, 2.3);
}
$('#reset').onclick = () => {
  pitch3d = 0;
  yaw = 0;
  zoom = 1;
};
$('#more').onclick = () => zoomBy(1.18);
$('#less').onclick = () => zoomBy(1 / 1.18);
$('#return').onclick = () => {
  setMode('idle');
  $('#inspect').focus({ preventScroll: true });
};
$('#inspect').onclick = $('#ring-hit').onclick = () => {
  pitch3d = ringId === 2 ? -0.58 : guy ? -0.83 : -0.48;
  yaw = ringId === 2 ? -0.55 : guy ? 0.52 : -0.56;
  zoom = 1;
  drag = null;
  viewHint();
  setMode('model');
};
canvas.addEventListener('pointerdown', (e) => {
  if (mode !== 'model') return;
  canvas.setPointerCapture(e.pointerId);
  drag = { x: e.clientX, y: e.clientY, pitch: pitch3d, yaw };
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag || mode !== 'model') return;
  pitch3d = drag.pitch + (e.clientY - drag.y) * 0.011;
  yaw = drag.yaw + (e.clientX - drag.x) * 0.011;
});
canvas.addEventListener('lostpointercapture', () => (drag = null));
canvas.addEventListener(
  'wheel',
  (e) => {
    if (mode !== 'model') return;
    e.preventDefault();
    zoomBy(Math.exp(-e.deltaY * 0.0016));
  },
  { passive: false },
);
document.addEventListener('keydown', (e) => {
  if (e.target.closest('#station') || mode !== 'model' || dialog.open || e.ctrlKey || e.metaKey) return;
  if (e.key.startsWith('Arrow')) e.preventDefault();
  if (e.key === 'ArrowUp') pitch3d -= 0.12;
  if (e.key === 'ArrowDown') pitch3d += 0.12;
  if (e.key === 'ArrowLeft') yaw -= 0.12;
  if (e.key === 'ArrowRight') yaw += 0.12;
  if (['+', '='].includes(e.key)) zoomBy(1.15);
  if (e.key === '-') zoomBy(1 / 1.15);
});
let lastView = '';
loadModel();
const cached = document.createElement('canvas');
function modelImage(fallback, ...settings) {
  if (!frame) return posters[fallback];
  const key = ringId + ':' + settings.join(',');
  if (lastView === key) return cached;
  try {
    const src = frame(...settings);
    cached.width = cached.height = src.width;
    cached.getContext('2d').drawImage(src, 0, 0);
    lastView = key;
    return cached;
  } catch (e) {
    frame = null;
    viewHint();
    return posters[fallback];
  }
}
function drawModel(image, x, y, size) {
  if (image.width) ctx.drawImage(image, x - size * 0.5, y - size * 0.5, size, size);
}
function showcase() {
  const compact = innerWidth <= 620 || height < 540;
  const d = Math.min(height * (compact ? 0.5 : 0.545), width * 0.78);
  const x = width * 0.5,
    y = height * (compact ? 0.275 : 0.303);
  const size = d * 1.056;
  ctx.save();
  ctx.translate(x, y);
  glow(0, 0, d * 0.54, 0.49);
  ctx.strokeStyle = '#65ff8259';
  ctx.lineWidth = 1;
  for (const r of [0.46, 0.5]) {
    ctx.beginPath();
    ctx.arc(0, 0, d * r, 0, tau);
    ctx.stroke();
  }
  for (let i = 0; i < 144; i++) {
    ctx.rotate(tau / 144);
    ctx.fillStyle = i % 12 ? '#7eff9559' : '#93ffafba';
    ctx.fillRect(-0.5, d * 0.47, 1, d * (i % 12 ? 0.011 : 0.029));
  }
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.arc(0, 0, d * 0.5, -0.15, 0.15);
    ctx.strokeStyle = '#64ff83cc';
    ctx.stroke();
    ctx.fillStyle = '#99ff99';
    ctx.fillRect(d * 0.5 - 2, -2, 4, 4);
  }
  if (ringId === 2)
    drawModel(modelImage(0, -0.58, -0.55, 0, 0.09, 768), size * 0.046, size * 0.084, size);
  else if (guy)
    drawModel(modelImage(0, -0.83, 0.52, -0.07, 0.13, 768), size * 0.005, size * 0.049, size);
  else drawModel(modelImage(0, -0.48, -0.56, -0.03, 0.29, 768), size * 0.04, size * 0.08, size);
  ctx.globalCompositeOperation = 'screen';
  const lx = (ringId === 2 ? -0.131 : guy ? 0.177 : -0.118) * size,
    ly = (ringId === 2 ? -0.074 : guy ? -0.145 : -0.041) * size;
  if (guy || ringId === 2) ctx.globalAlpha = 0.39;
  const shimmer = battery.locked
    ? blink()
    : reduced.matches
      ? 1
      : 0.94 + 0.06 * Math.cos(performance.now() * 0.0018);
  glow(lx, ly, size * 0.2, 0.41 * shimmer);
  glow(lx, ly, size * 0.061, 0.83 * shimmer);
  glow(lx, ly, size * 0.026, 0.95 * shimmer);
  glow(lx, ly, size * 0.012, 0.96 * shimmer);
  ctx.translate(lx, ly);
  ctx.scale(1, 0.014);
  glow(0, 0, d * 0.37, 0.55 * shimmer);
  ctx.restore();
}
function inspect() {
  const size = Math.min(height * 0.93, width * 1.09) * zoom;
  const angle = Math.abs(Math.atan2(Math.sin(yaw), Math.cos(yaw)));
  const fallback = angle < 0.28 ? 1 : angle < 0.86 ? 0 : angle < 2 ? 2 : 3;
  const src = modelImage(fallback, pitch3d, yaw, 0, 0, drag ? 640 : 1024);
  drawModel(src, width / 2, height * 0.455, size);
  if (battery.locked && Math.cos(yaw) * Math.cos(pitch3d) > 0.05) {
    const focal = ((ringId === 2 ? 14.22 : guy ? 13.43 : 12.55) / 42) * size;
    glow(
      width * 0.5 + focal * Math.sin(yaw),
      height * 0.455 + focal * Math.sin(pitch3d) * Math.cos(yaw),
      size * 0.14,
      blink(),
    );
  }
}
// Separate transparent WebGL layer lets the hand tracker and camera composite
// without reading a full 3D render back to the CPU on every frame.
let lastRender = -Infinity,
  visible = false,
  lastChoice = -1;
const fragments = Array.from({ length: 160 }, () => [Math.random() * tau, Math.random(), Math.random()]);
const wearArt = {};
for (const type of ['band', 'mitt', 'fist', 'helmet']) {
  const img = new Image();
  img.src = './assets/' + type + '.webp';
  wearArt[type] = img;
}
function wear(parts, seconds, build, fade) {
  if (!parts.length) return;
  const gpu = projection?.canvas;
  if (gpu) {
    projection.wear(parts, width, height, seconds, build, fade);
    gpu.style.transform = 'scale(' + width / gpu.width + ',' + height / gpu.height + ')';
    gpu.style.maskImage = 'none';
    gpu.hidden = false;
    visible = true;
    lastChoice = -1;
    return;
  }
  for (const part of parts) {
    const { type, x, y, angle, mirror, sx, sy } = part;
    const img = wearArt[type === 'mitt' && part.curl > 0.53 ? 'fist' : type];
    if (!img.naturalWidth) continue;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(mirror * sx, sy);
    ctx.globalAlpha = build * (1 - fade);
    ctx.drawImage(img, -1, type === 'mitt' ? -1.64 : -1, 2, 2);
    ctx.restore();
  }
}
function drawPower(p, seconds, span, turn, dx, dy) {
  const index = choice + (guy ? 0 : 6);
  const formed = powering ? charge : transitionFrom;
  if (formed < 0.022) return;
  const fade = powering ? 0 : clamp(1 - charge / Math.max(0.001, transitionFrom));
  const protect = barrier();
  const build = clamp((formed - 0.02) * (protect ? 4 : 1.08));
  const camera = mode === 'camera';
  const tool = camera && [7, 8, 10].includes(index);
  const placement = tool ? action.placement(index, performance.now(), width, height) : null;
  if (camera && index === 5 && action.helmet) {
    if (action.face) wear([action.face], seconds, build, fade);
    return;
  }
  if (camera && index === 3) {
    wear(
      [action.main, action.free].filter(Boolean).map((h) => wearable(h)),
      seconds,
      build,
      fade,
    );
    return;
  }
  if (camera && index === 10 && action.held) {
    if (action.free) wear([wearable(action.free, true)], seconds, build, fade);
    return;
  }
  if (tool && (!placement || (action.held && !action.free))) return;
  let side = span * 0.84 * (0.72 + 0.28 * Math.sin(build * Math.PI * 0.5));
  if (!camera && index === 1 && width < 500) side *= 0.91;
  const bright = Math.sin(Math.PI * (powering ? build : fade));
  const now = performance.now();
  const diameter = mode === 'demo' ? clamp(p.size * 1.08, 88, 164) / 2.1 : p.diameter;
  let originX = p.x + dx * Math.cos(p.angle) - dy * Math.sin(p.angle);
  let originY = p.y + dx * Math.sin(p.angle) + dy * Math.cos(p.angle);
  let rotation = mode === 'demo' ? 0 : Math.sin(p.angle) * 0.18;
  if (protect) {
    // Expand from above the lens to the on-camera silhouette.
    const target = coverage.fit(
      now,
      width,
      height,
      feedCanvas.width,
      feedCanvas.height,
      p,
      index === 2,
      mode === 'demo',
    );
    const grow = formed * formed * (3 - 2 * formed);
    const small = Math.max(span * 0.14, 32);
    side = mix(small, target.size, grow);
    originX = mix(originX, target.x, grow);
    originY = mix(originY - diameter * 0.85 - small * 0.5, target.y, grow);
    rotation = 0;
  }
  const gpu = projection?.canvas;
  if (gpu && (lastChoice !== index || gpu.hidden || now - lastRender >= (bright > 0.01 ? 30 : 48))) {
    projection.render(
      index,
      seconds,
      build,
      fade,
      tool ? (placement.yaw ?? 0) : protect ? 0 : Math.sin(turn),
      Math.min(512, Math.max(256, Math.ceil(span / 128) * 128)),
    );
    lastRender = now;
    lastChoice = index;
  }
  const tips = [
    [0, 0.44],
    [-0.18, 0.226],
    [0, 0],
    [0, 0.34],
    [-0.31, 0.296],
    [0, 0.28],
    [0, 0],
    [-0.21, 0.29],
    [-0.18, 0.29],
    [-0.215, 0.29],
    [-0.1, 0.39],
    [-0.261, 0.323],
  ];
  const { x: ax, y: ay } =
    tool && index === 10 ? { x: 0, y: 0 } : (gpu?.pivot ?? { x: tips[index][0], y: tips[index][1] });
  // The anchor is inside each grip. Include the part of the mesh
  // behind it so the visible gap stays similar across different shapes.
  const overhang = [0.02, 0.06, 0, 0.04, 0.07, 0.03, 0, 0.11, 0.1, 0.1, 0.11, 0.07][index];
  const clearance = protect ? 0 : diameter * 0.97 + 6;
  if (camera && !protect && !tool) {
    // Reserve space for a visible gap as well as the projection.
    if (ay > 0.12) rotation += direction * clamp((0.53 * height - originY) / height) * 2.42;
    const tx = -ax * direction * Math.cos(rotation) + ay * Math.sin(rotation);
    const ty = -ax * direction * Math.sin(rotation) - ay * Math.cos(rotation);
    const reach = Math.min(
      originX / Math.max(0.01, 0.475 - tx),
      (width - originX) / Math.max(0.01, 0.475 + tx),
      originY / Math.max(0.01, 0.475 - ty),
      (height - originY) / Math.max(0.01, 0.475 + ty),
    );
    side *= clamp((reach - clearance) / (side * (1 + overhang)), 0.4, 1);
  }
  let sign = direction;
  if (placement) {
    side = placement.side;
    originX = placement.x;
    originY = placement.y;
    rotation = placement.rotation;
    sign = placement.sign;
  }
  const gap = placement ? 0 : clearance + side * overhang;
  const offset = side + gap / Math.max(0.05, Math.hypot(ax, ay));
  const x = -ax * offset * sign,
    y = -ay * offset;
  const px = originX + x * Math.cos(rotation) - y * Math.sin(rotation);
  const py = originY + x * Math.sin(rotation) + y * Math.cos(rotation);
  ctx.save();
  if (camera && index === 5) action.maskCenter = { x: px, y: py };
  if (powering && build > 0.76 && (index === 11 || (index === 8 && (!camera || action.held)))) {
    const tip = gpu?.contact ?? (index === 8 ? { x: 0.13, y: -0.22 } : { x: 0.29, y: -0.36 });
    const u = tip.x * sign * side,
      v = tip.y * side;
    usingTool = true;
    damage.track(
      index,
      {
        x: px + u * Math.cos(rotation) - v * Math.sin(rotation),
        y: py + u * Math.sin(rotation) + v * Math.cos(rotation),
      },
      now,
    );
  }
  ctx.translate(px, py);
  ctx.rotate(rotation);
  ctx.scale(sign, 1);
  glow(0, 0, side * 0.57, (0.12 + 0.29 * bright) * clamp(charge * 5));
  if (gpu) {
    // Occlude the middle of a held grip under the curled fingers.
    const hole = tool && action.held && action.free ? ((action.free.width * 0.2) / side) * gpu.width : 0;
    gpu.style.maskImage = hole
      ? 'radial-gradient(circle at ' +
        (ax + 0.5) * 100 +
        '% ' +
        (ay + 0.5) * 100 +
        '%,transparent ' +
        hole * 0.74 +
        'px, black ' +
        hole +
        'px)'
      : 'none';
    gpu.style.transform =
      'translate(' +
      px +
      'px,' +
      py +
      'px) rotate(' +
      rotation +
      'rad) scale(' +
      (sign * side) / gpu.width +
      ',' +
      side / gpu.height +
      ') translate(-50%,-50%)';
    gpu.hidden = false;
    visible = true;
  } else if (art[index].naturalWidth) {
    ctx.globalAlpha = clamp(build * 2) * (1 - fade);
    ctx.beginPath();
    ctx.arc(0, 0, side * 0.78 * build, 0, tau);
    ctx.arc(0, 0, side * 0.78 * fade, 0, tau, true);
    ctx.clip('evenodd');
    drawModel(art[index], 0, 0, side);
  }
  if (!reduced.matches && bright > 0.01) {
    for (const [theta, f, r] of fragments) {
      const q = powering ? build : fade;
      const rad = side * (0.15 * f + 0.48 * q);
      ctx.globalAlpha = bright * (0.25 + 0.75 * f);
      ctx.fillStyle = r > 0.6 ? '#b6ffe0' : '#0bed99';
      ctx.beginPath();
      ctx.arc(
        rad * Math.cos(theta + q * 0.47),
        rad * Math.sin(theta + q * 0.47) - side * 0.063 * q,
        1.8 * r + 0.45,
        0,
        tau,
      );
      ctx.fill();
    }
  }
  ctx.restore();
}
function renderRing(p, seconds) {
  const demo = mode === 'demo';
  const col = demo ? 0 : ((p.column % 32) + 32) % 32;
  const row = demo ? 4 : p.row + 4;
  const tilt = demo ? -0.12 : (row - 4) * 0.15;
  const turn = demo ? Math.round((demoX - 0.5) * 9) / 12 : (col * Math.PI) / 16;
  const size = demo ? clamp(p.size * 1.08, 88, 164) : (p.diameter * 42) / 20;
  const light = battery.locked
    ? blink()
    : Math.max(clamp((recoveredUntil - performance.now()) / 1100), clamp(charge * 5));
  const baked = !demo && worn.naturalWidth === 5120;
  const front = demo ? 1 : clamp((Math.cos(turn) - 0.08) / 0.52);
  const d = baked || frame ? (size * (ringId === 2 ? 15.22 : guy ? 14.43 : 13.55)) / 42 : 0;
  const dx = Math.sin(turn) * d * front,
    dy = Math.sin(tilt) * Math.cos(turn) * d * front;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);

  if (!demo) {
    // Contact shadow along the sides where the metal meets the finger.
    ctx.save();
    ctx.scale(1, 0.77);
    const shade = ctx.createRadialGradient(0, 0, size * 0.16, 0, 0, size * 0.365);
    shade.addColorStop(0, '#180c024a');
    shade.addColorStop(1, '#1b100000');
    ctx.fillStyle = shade;
    ctx.fillRect(-size * 0.39, -size * 0.39, size * 0.78, size * 0.78);
    ctx.restore();
  }
  if (front > 0) glow(0, 0, size * 0.62, front * (0.07 + light * 0.26));
  if (baked) {
    ctx.drawImage(worn, col * 160, row * 160, 160, 160, -size / 2, -size / 2, size, size);
  } else if (frame || demo) {
    drawModel(
      modelImage(1, tilt, turn, 0, !battery.locked && light > 0.5 ? 0.53 : 0.08, 192, true),
      0,
      0,
      size,
    );
  }
  ctx.restore();
  if (charge > 0 && enabled) {
    const span = Math.min(p.size * 3.12, height * 0.665, width * 0.91);
    drawPower(p, seconds, span, turn, dx, dy);
  }
  if (front === 0 || !light) return;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  ctx.translate(dx, dy);
  ctx.globalAlpha = front;
  if (light > 0) {
    const flicker = 0.92 + Math.sin(seconds * 15) * 0.08;
    ctx.globalCompositeOperation = 'screen';
    glow(0, 0, size * 0.68, light * 0.7 * flicker);
    glow(0, 0, size * 0.22, light);
    glow(0, 0, size * 0.085, light);
    glow(0, 0, size * 0.045, light);
    ctx.scale(1, 0.025);
    glow(0, 0, size * 0.95, light * 0.58);
  }
  ctx.restore();
}
function ambient(seconds) {
  for (const s of sparks) {
    const a = s.phase + seconds * s.speed;
    const x = s.x * width + Math.cos(a) * 8;
    const y = ((s.y + 1 - ((seconds * 0.03 * s.speed) % 1)) % 1) * height;
    const fade = Math.sin((Math.PI * y) / height);
    ctx.globalAlpha = (0.35 + 0.25 * Math.cos(a * 2)) * fade;
    ctx.fillStyle = '#73ff97';
    ctx.fillRect(x, y, 1 + s.speed, 1 + s.speed);
  }
  ctx.globalAlpha = 1;
}
let lastTime = 0;
function tick(now) {
  if (!width || !height) {
    requestAnimationFrame(tick);
    return;
  }
  const elapsed = Math.max(0, now - lastTime);
  if (powering && enabled && !document.hidden && (mode === 'camera' || mode === 'demo'))
    battery.use(choice + (guy ? 0 : 6), elapsed);
  lastTime = now;
  visible = false;
  usingTool = false;
  ctx.clearRect(0, 0, width, height);
  const seconds = reduced.matches ? 0 : now * 0.001;
  // Commit video and landmarks together, before reusing the capture buffer.
  if (mode === 'camera' && fresh) {
    const { width: w, height: h } = buffer;
    if (feedCanvas.width !== w || feedCanvas.height !== h) {
      feedCanvas.width = w;
      feedCanvas.height = h;
    }
    feedCanvas.getContext('2d', { alpha: false }).drawImage(buffer, 0, 0);
    fresh = false;
  }
  if (
    mode === 'camera' &&
    !busy &&
    !document.hidden &&
    video.readyState >= 2 &&
    video.currentTime !== lastFrame &&
    now - lastInference > 33
  ) {
    lastFrame = video.currentTime;
    lastInference = now;
    readHands(now);
  }
  if (mode === 'camera' && now - lastInference > 600) {
    pose = null;
    action.reset();
    fitter.reset();
    snaps.reset();
  }
  if (mode !== 'camera' && mode !== 'demo') voice.hidden = dismiss.hidden = true;
  if (mode !== 'camera') ambient(seconds);
  if (!battery.locked) damage.draw(now, ctx);
  if (mode === 'idle') showcase();
  if (mode === 'model') inspect();
  const demo = mode === 'demo';
  if (demo || mode === 'camera') {
    const auto = demo && previewEnd > now;
    const index = choice + (guy ? 0 : 6);
    if (waitForRelease && (demo ? !holding : !pose?.closed)) waitForRelease = false;
    const closed =
      !document.hidden &&
      !battery.locked &&
      !battery.docked &&
      !waitForRelease &&
      !!(demo
        ? auto || holding
        : enabled
          ? action.update(index, pose, charge, now, width, height)
          : pose?.closed);
    const canWear = index === 5 && !action.helmet && action.face && closed && charge >= 0.94;
    dismiss.hidden =
      demo || !(canWear || action.helmet || action.mitts || (index === 10 && action.held));
    const dismissLabel = canWear ? 'Wear helmet' : 'Dismiss';
    if (dismiss.textContent !== dismissLabel) dismiss.textContent = dismissLabel;
    updateMic(closed);

    if (closed !== powering) {
      powering = closed;
      transitionFrom = charge;
      transitionAt = now;
      if (closed) {
        if (charge === 0) action.maskCenter = null;
        if (charge === 0) coverage.target = null;
        if (charge < 0.1) direction = (demo ? demoX : pose.x / width) > 0.55 ? -1 : 1;
        sound.energize(choice);
      } else sound.release(enabled && charge > 0.06);
    }
    const duration = enabled ? (barrier() ? 3200 : sound.formationTime(choice)) : 600;
    charge = clamp(
      transitionFrom + (now - transitionAt) * (closed ? 1 / duration : -1 / (enabled ? 800 : 350)),
    );
    let text;
    if (demo) {
      const weight = 1 - Math.exp(-elapsed / 58);
      demoX = mix(demoX, targetX, weight);
      demoY = mix(demoY, targetY, weight);
      renderRing(
        {
          x: width * demoX,
          y: height * demoY,
          size: Math.min(width * 0.3, height * 0.227),
          angle: 0,
        },
        seconds,
      );
      text = auto ? names[choice] + '  ·  Move to aim' : 'Move to aim  ·  Hold to project';
      if (holding) text = 'Release to dismiss';
    } else if (pose) {
      renderRing(pose, seconds);
      text = closed
        ? charge < 1
          ? barrier() && charge > 0.27
            ? 'Expanding…'
            : 'Forming…'
          : 'Open your hand to release'
        : 'Close your fist and hold';
    } else {
      text = 'Show your ring hand.';
      if (enabled && action.helmet && action.face && charge > 0) wear([action.face], seconds, 1, 0);
      if (enabled && charge > 0 && (action.mitts || action.held) && action.free) {
        const h = action.free;
        drawPower(
          { x: h.x, y: h.y, size: h.width, diameter: h.width * 0.3, angle: h.angle },
          seconds,
          Math.min(h.width * 3.12, height * 0.665, width * 0.91),
          0,
          0,
          0,
        );
      }
    }
    if (!demo && enabled && (pose || action.helmet || action.held || action.mitts))
      text = action.hint(index, charge) || text;
    if (!voice.hidden) {
      if (mic.error) text = mic.error;
      else if (mic.stream)
        text = demo
          ? auto
            ? 'Mic live · Tap mic to stop'
            : 'Speaking live · Release to stop'
          : 'Speaking live · Open your hand to stop';
      else if (mic.pending) text = 'Allow microphone access to speak';
      else if (mic.armed) text = demo ? 'Hold to speak' : 'Hold your ring fist closed to speak';
      else text = 'Enable mic · Start at low volume';
    }
    if (mode === 'camera' && pose && (pose.x < 0 || pose.x > width || pose.y < 0 || pose.y > height))
      text = 'Move your hand toward the center';
    if (!enabled && (demo || pose)) text = 'Constructs off  ·  Ring only';
    if (mode === 'camera' && now < noteUntil) text = names[choice] + ' selected';
    if (now < recoveredUntil)
      text = waitForRelease ? 'Fully charged · Open your ring hand' : 'Ring fully charged';
    if (usingTool && index === 8)
      text = demo ? 'Swing or tap to smash' : 'Swing to smash · Open grip to release';
    if (usingTool && index === 11 && damage.hits.length)
      text = demo ? 'Aim or tap to repair' : 'Hold the drill tip over a crack';
    if (battery.docked) text = 'Ring connected · Recite the oath below';
    if (hint.textContent !== text) hint.textContent = text;
  }
  if (!usingTool) damage.clearTool();
  if (projection && !visible) projection.canvas.hidden = true;
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
