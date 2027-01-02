/* 曲。音声ファイルは使わず、ゲームの拍に合わせてその場で演奏する。
   コンボと高さで楽器が増え、音消し中は消え、落ちている間はこもる。 */
(function () {
  'use strict';
  const ROOTS = [45, 41, 48, 43]; // Am F C G
  const MINOR = [[0, 3, 7, 12], [0, 4, 7, 12], [0, 4, 7, 12], [0, 4, 7, 12]];
  const LEAD = [0, null, 2, null, 3, null, 2, 1, null, 3, null, 2, 1, null, 2, null];
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

  window.LiveGame.createMusic = function (game, bus, audio) {
    const s = game.state;
    let ac = null; let out; let filter; let duck; let fx; let noise; let next = 0; let volume = 0.6;

    function start() {
      audio.start(); if (ac || !audio.ctx) return;
      ac = audio.ctx;
      const comp = ac.createDynamicsCompressor(); comp.connect(ac.destination);
      out = ac.createGain(); out.gain.value = volume; out.connect(comp);
      fx = ac.createGain(); fx.gain.value = volume; fx.connect(comp);
      filter = ac.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 18000; filter.connect(out);
      duck = ac.createGain(); duck.connect(filter); // キックに合わせて沈む。ズンズン感の正体
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      next = Math.ceil(s.beat * 4);
    }
    function env(vol, t, len, dest) {
      const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len); g.connect(dest); return g;
    }
    function tone(type, f, t, len, vol, dest, f2) {
      const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + len * 0.6);
      o.connect(env(vol, t, len, dest)); o.start(t); o.stop(t + len + 0.02);
    }
    function hiss(t, len, vol, freq, dest) {
      const n = ac.createBufferSource(); n.buffer = noise; const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = freq;
      n.connect(f); f.connect(env(vol, t, len, dest)); n.start(t, Math.random() * 0.5); n.stop(t + len);
    }

    function step16(i, t) {
      const q = ((i % 64) + 64) % 64; const bar = q >> 4; const k = q % 16; const root = ROOTS[bar]; const chord = MINOR[bar];
      const zone = game.zoneOf(s.nodes[s.k].step); const hot = s.fever > 0;
      if (k % 4 === 0) {
        tone('sine', 165, t, 0.32, 0.95, filter, 42);
        duck.gain.cancelScheduledValues(t); duck.gain.setValueAtTime(0.25, t); duck.gain.linearRampToValueAtTime(1, t + 0.24);
      }
      if (k === 4 || k === 12) { hiss(t, 0.16, 0.4, 1400, filter); }
      if (k % 4 === 2) hiss(t, 0.07, 0.24, 7000, filter);
      if (zone >= 1 && k % 2 === 1) hiss(t, 0.03, 0.09, 9000, filter);
      if (k % 4 !== 0) tone('sawtooth', hz(root - 12 + (k % 4 === 2 ? 12 : 0)), t, 0.13, 0.2, duck);
      if (k === 0) chord.slice(0, 3).forEach((c) => tone('triangle', hz(root + 12 + c), t, 1.7, 0.07, duck));
      if (s.combo >= 15 || hot) tone('square', hz(root + 24 + chord[k % 4]), t, 0.09, 0.045, duck);
      if ((s.combo >= 40 || hot) && LEAD[k] != null) tone('sawtooth', hz(root + 36 + chord[LEAD[k]] - (bar === 2 ? 12 : 0)), t, 0.2, 0.06, duck);
    }

    function update() {
      if (!ac || ac.state !== 'running') { next = Math.ceil(s.beat * 4); return; }
      const now = ac.currentTime; const spb = 60 / s.bpm;
      if (next < s.beat * 4 - 1) next = Math.ceil(s.beat * 4);
      while (next / 4 < s.beat + 0.13 / spb) { step16(next, Math.max(now, now + (next / 4 - s.beat) * spb)); next++; }
      out.gain.setTargetAtTime(s.mute ? 0 : volume, now, 0.02);
      fx.gain.setTargetAtTime(volume, now, 0.02);
      filter.frequency.setTargetAtTime(s.mode === 'tumble' ? 260 : s.blind ? 900 : 18000, now, s.mode === 'tumble' ? 0.04 : 0.15);
    }

    bus.on('game', (e) => {
      if (!ac || ac.state !== 'running') return;
      const t = ac.currentTime;
      if (e.type === 'hindered') { if (e.tier === 1) tone('sawtooth', 400, t, 0.5, 0.25, fx, 40); else if (e.tier === 2) hiss(t, 0.9, 0.5, 500, fx); else if (e.tier === 4) tone('sawtooth', 180, t, 0.9, 0.25, fx, 900); else if (e.tier === 6) { hiss(t, 2, 0.5, 60, fx); tone('sine', 70, t, 2, 0.8, fx, 34); } else { tone('square', 660, t, 0.15, 0.12, fx); tone('square', 660, t + 0.22, 0.15, 0.12, fx); } }
      if (e.type === 'tumble') { hiss(t, 0.5, 0.6, 300, fx); tone('triangle', 900, t, 1, 0.3, fx, 110); }
      if (e.type === 'helped') { for (let i = 0; i < 2 + e.tier; i++) tone('triangle', hz(72 + [0, 4, 7][i % 3] + 12 * Math.floor(i / 3)), t + i * 0.06, 0.25, 0.16, fx); if (e.tier === 2) tone('sine', 260, t, 0.4, 0.4, fx, 1100); if (e.tier >= 5) hiss(t, 1.8, 0.5, 400, fx); }
      if (e.type === 'endured') tone('triangle', 800, t, 0.3, 0.3, fx, 1600);
      if (e.type === 'win') [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => tone('square', hz(60 + n), t + i * 0.1, 0.6, 0.1, fx));
    });
    return { start, update, setVolume(v) { volume = v; } };
  };
})();
