import { audioContext, initialAccess } from './access.js?v=13';
// The recognizer is downloaded on demand. Only the local worker sees samples.
const lines = [
  'In the brightest day, in the blackest night,',
  'No evil shall escape my sight,',
  'Let those who worship evil’s might,',
  'Beware my power, Green Lantern’s light!',
];
const normalize = (text) =>
  text
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z ]/g, '')
    .trim()
    .split(/ +/)
    .map((w) => ({ evils: 'evil', lanterns: 'lantern', site: 'sight', lite: 'light' })[w] || w);
const words = normalize(lines.join(' '));
const grammar = JSON.stringify([words.join(' '), "green lantern's light", '[unk]']);
// Vosk partial results replace the current utterance. Only final results
// advance its starting cursor, so repeating "in the" cannot count twice.
export function follow(cursor, text) {
  const heard = normalize(text);
  for (let i = 0; i < heard.length && cursor < words.length; i++) {
    const token = heard[i];
    if (token === words[cursor]) cursor++;
    else if (
      words[cursor + 1] === token &&
      (['the', 'in', 'my', 'who', 'shall'].includes(words[cursor]) ||
        (heard[i + 1] === words[cursor + 2] && cursor + 2 < words.length))
    ) {
      cursor += 2;
    }
  }
  return cursor;
}
let pending;
function loadModel() {
  if (!pending)
    pending = (async () => {
      await import('./speech/vosk.js');
      if (!window.Vosk) throw new Error('No recognizer');
      const url = new URL('./speech/en.tar.gz', import.meta.url).href;
      return window.Vosk.createModel(url, -1);
    })().catch((err) => {
      pending = null;
      throw err;
    });
  return pending;
}
export class Oath {
  constructor(change) {
    this.change = change;
    this.epoch = 0;
    this.count = 0;
    this.box = document.querySelector('#oath');
    this.button = document.querySelector('#recite');
    this.label = document.querySelector('#oath-note');
    this.button.onclick = () => (this.active ? this.stop() : this.start());
    this.tokens = [];
    for (const line of lines) {
      const p = document.createElement('p');
      for (const word of line.split(' ')) {
        const span = document.createElement('span');
        span.textContent = word;
        this.tokens.push(span);
        p.append(span, ' ');
      }
      this.box.querySelector('blockquote').append(p);
    }
  }
  prepare() {
    if (!this.warming)
      this.warming = loadModel().catch(() => {
        this.warming = null;
      });
  }
  highlight(count, next = true) {
    this.count = count;
    this.tokens.forEach((el, i) => {
      el.className = i < count ? 'said' : next && i === count ? 'next-word' : '';
    });
  }
  show(count) {
    this.highlight(count);
    this.button.hidden = false;
    this.stop();
    if (!document.hidden) this.start();
  }
  stop(message) {
    ++this.epoch;
    this.active = false;
    clearTimeout(this.timeout);
    clearTimeout(this.silence);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.input?.disconnect();
    this.pump?.disconnect();
    if (this.pump?.port) this.pump.port.close();
    this.rec?.remove();

    this.stream = this.pump = this.input = this.rec = this.ctx = null;
    this.button.textContent = this.count ? 'Continue oath' : 'Start oath';
    this.button.setAttribute('aria-pressed', 'false');
    this.label.textContent = message || 'Mic paused · Speak the oath to recharge';
  }
  async start() {
    const id = ++this.epoch;
    this.active = true;
    this.button.textContent = 'Cancel';
    this.button.setAttribute('aria-pressed', 'true');
    this.label.textContent = 'Preparing voice recognition…';
    this.timeout = setTimeout(
      () => this.stop('Loading timed out. Check your connection and retry.'),
      75000,
    );
    try {
      const ctx = (this.ctx = audioContext());
      const [model] = await Promise.all([loadModel(), initialAccess, ctx.resume()]);
      if (this.epoch !== id) return;
      this.label.textContent = 'Allow microphone access to begin.';
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
        video: false,
      });
      if (this.epoch !== id) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.stream = stream;
      stream.getAudioTracks()[0].onended = () => {
        if (id === this.epoch) this.stop('Mic disconnected. Reconnect and continue.');
      };
      const input = (this.input = ctx.createMediaStreamSource(stream));
      const rec = (this.rec = new model.KaldiRecognizer(ctx.sampleRate, grammar));
      let base = this.count;
      const timeout = () => {
        clearTimeout(this.silence);
        this.silence = setTimeout(
          () => this.stop('Mic paused. Continue from the highlighted word.'),
          35000,
        );
      };
      const progress = (text, final) => {
        if (id !== this.epoch) return;
        const n = follow(base, text);
        if (n > this.count) {
          this.count = n;
          timeout();
          this.tokens.forEach((el, i) => (el.className = i < n ? 'said' : i === n ? 'next-word' : ''));
          this.change(n, n / words.length);
          if (n === words.length) {
            this.stop('Oath complete · Ring fully charged');
            this.button.hidden = true;
            return;
          }
        }
        if (final) {
          base = this.count;
          if (text)
            this.label.textContent = 'Listening · Continue from “' + this.tokens[base].textContent + '”';
        }
      };
      rec.on('partialresult', (e) => progress(e.result.partial || '', false));
      rec.on('result', (e) => progress(e.result.text || '', true));
      rec.on('error', () => {
        if (id === this.epoch) this.stop('Recognition stopped. Try again.');
      });
      const send = (data) => {
        if (id === this.epoch) rec.acceptWaveformFloat(data, ctx.sampleRate);
      };
      if (ctx.audioWorklet) {
        await ctx.audioWorklet.addModule(new URL('./speech/capture.js', import.meta.url));
        if (this.epoch !== id) return;
        this.pump = new AudioWorkletNode(ctx, 'oath-input', { outputChannelCount: [1] });
        this.pump.port.onmessage = (e) => send(e.data);
      } else {
        this.pump = ctx.createScriptProcessor(2048, 1, 1);
        this.pump.onaudioprocess = (e) => send(e.inputBuffer.getChannelData(0));
      }
      input.connect(this.pump).connect(ctx.destination);
      clearTimeout(this.timeout);
      timeout();
      this.label.textContent = 'Listening · Speak the oath';
      this.button.textContent = 'Pause mic';
    } catch (err) {
      if (id !== this.epoch) return;
      this.stop(
        err?.name === 'NotAllowedError'
          ? 'Allow microphone access in your browser, then retry.'
          : err?.name === 'NotFoundError'
            ? 'No microphone found. Connect one and retry.'
            : 'Voice recognition unavailable. Retry in an up-to-date browser.',
      );
    }
  }
}
