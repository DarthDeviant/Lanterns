import { audioContext, initialAccess } from './access.js?v=13';
// Live, local voice path. Capture exists only while the wearer is projecting.
// Each stop also invalidates any permission request still in flight.
export class Megaphone {
  constructor() {
    this.epoch = 0;
    this.armed = false;
    this.level = 0.35;
    this.error = '';
  }
  arm() {
    if (this.armed) {
      this.reset();
      return;
    }
    this.error = '';
    try {
      this.context ??= audioContext();
      this.armed = true;
      const context = this.context;
      context.resume().catch(() => {
        if (this.context === context) this.fail('Enable audio and try again');
      });
    } catch {
      this.fail('Live audio unavailable');
    }
  }
  fail(message) {
    this.reset();
    this.error = message;
  }
  reset() {
    this.stop();
    this.armed = false;
    this.error = '';

    this.context = null;
  }
  stop() {
    this.epoch++;
    this.pending = false;
    this.stream?.getTracks().forEach((track) => track.stop());
    this.nodes?.forEach((node) => node.disconnect());
    this.stream = this.nodes = this.volume = null;
  }
  setLevel(value) {
    this.level = Math.min(1, Math.max(value, 0));
    if (this.volume)
      this.volume.gain.setTargetAtTime(this.level * 1.65, this.context.currentTime, 0.025);
  }
  update(active) {
    if (!active || !this.armed) {
      if (this.stream || this.pending) this.stop();
    } else if (!this.stream && !this.pending) this.start();
  }
  async start() {
    const id = ++this.epoch,
      ctx = this.context;
    this.pending = true;
    try {
      if (!navigator.mediaDevices?.getUserMedia) return this.fail('Mic unavailable on this page');
      await initialAccess;
      if (id !== this.epoch) return;
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: false,
          channelCount: 1,
        },
        video: false,
      });
      if (id !== this.epoch) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.stream = stream;
      const track = stream.getAudioTracks()[0];
      if (!track || track.readyState === 'ended') return this.fail('No microphone found');
      track.onended = () => {
        if (id === this.epoch) this.fail('Mic disconnected');
      };
      const source = ctx.createMediaStreamSource(stream);
      // Narrow voice band, horn resonance, compression and a short reflection.
      function filter(type, hz, gain = 0) {
        const f = ctx.createBiquadFilter();
        f.type = type;
        f.frequency.value = hz;
        f.gain.value = gain;
        f.Q.value = 0.8;
        return f;
      }
      const high = filter('highpass', 340),
        low = filter('lowpass', 3850),
        voice = filter('peaking', 1610, 6);
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -29;
      compressor.ratio.value = 6;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.14;
      const volume = (this.volume = ctx.createGain());
      volume.gain.value = 0;
      const echo = ctx.createDelay(0.25),
        wet = ctx.createGain();
      echo.delayTime.value = 0.095;
      wet.gain.value = 0.14;
      const limit = ctx.createDynamicsCompressor();
      limit.threshold.value = -6;
      limit.knee.value = 0;
      limit.ratio.value = 20;
      limit.attack.value = 0.001;
      this.nodes = [source, high, low, voice, compressor, volume, echo, wet, limit];
      source.connect(high).connect(low).connect(voice).connect(compressor).connect(volume);
      compressor.connect(echo).connect(wet).connect(volume);
      volume.connect(limit).connect(ctx.destination);
      this.setLevel(this.level);
      this.pending = false;
    } catch (e) {
      if (id === this.epoch)
        this.fail(
          e.name === 'NotAllowedError'
            ? 'Allow microphone access to use the megaphone'
            : 'Mic unavailable. Check your input device.',
        );
    }
  }
}
