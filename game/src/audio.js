// Procedural WebAudio: no audio files, everything is synthesized. A tiny
// synth helper builds short blips/whooshes/noise bursts; ambience is a quiet
// filtered-noise bed that changes per leg.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let ambNodes = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
    } catch {
      return false;
    }
    return true;
  }

  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol || 0.2, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  function noise(dur, vol, filterFreq, type, delay) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime + (delay || 0);
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = type || 'bandpass';
    f.frequency.value = filterFreq || 1200;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol || 0.2, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0);
  }

  const sfx = {
    pickup() { tone(880, 0.09, 'sine', 0.22, 1320); },
    golden() { tone(660, 0.1, 'triangle', 0.22, 990); tone(990, 0.14, 'sine', 0.2, 1480, 0.07); },
    jump() { noise(0.18, 0.12, 900, 'bandpass'); tone(300, 0.16, 'sine', 0.1, 620); },
    flap() { noise(0.12, 0.1, 600, 'lowpass'); },
    hit() { noise(0.25, 0.3, 300, 'lowpass'); tone(160, 0.25, 'sawtooth', 0.18, 60); },
    shield() { tone(520, 0.12, 'square', 0.12, 780); },
    spotted() { tone(220, 0.35, 'sawtooth', 0.22, 440); tone(233, 0.35, 'sawtooth', 0.2, 466, 0.02); },
    alarm() { tone(440, 0.16, 'square', 0.16, 440); tone(440, 0.16, 'square', 0.16, 440, 0.2); },
    relic() { tone(523, 0.12, 'sine', 0.2); tone(659, 0.12, 'sine', 0.2, 0, 0.09); tone(784, 0.2, 'sine', 0.22, 0, 0.18); },
    leg() { tone(392, 0.14, 'triangle', 0.2); tone(523, 0.14, 'triangle', 0.2, 0, 0.12); tone(659, 0.22, 'triangle', 0.22, 0, 0.24); },
    win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, 'triangle', 0.22, 0, i * 0.14)); },
    lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'sawtooth', 0.14, 0, i * 0.16)); },
    click() { tone(700, 0.05, 'square', 0.1); },
    step() { noise(0.05, 0.05, 500, 'lowpass'); },
    hide() { noise(0.3, 0.1, 800, 'bandpass'); },
  };

  function startAmbience(night, indoor) {
    if (!ensure() || muted) return;
    stopAmbience();
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 2.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = indoor ? 300 : night ? 240 : 480;
    const g = ctx.createGain();
    g.gain.value = indoor ? 0.05 : 0.08;
    src.connect(f); f.connect(g); g.connect(master);
    src.start();
    ambNodes = { src, g };
  }

  function stopAmbience() {
    if (ambNodes) {
      try { ambNodes.src.stop(); } catch { /* already stopped */ }
      ambNodes = null;
    }
  }

  return {
    sfx,
    unlock() { ensure(); },
    startAmbience,
    stopAmbience,
    setMuted(m) {
      muted = m;
      if (master) master.gain.value = m ? 0 : 0.5;
      if (m) stopAmbience();
    },
    isMuted() { return muted; },
  };
}
