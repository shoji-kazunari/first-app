/* 仮の効果音。音声ファイルは使わず、その場で鳴らす。 */
(function () {
  'use strict';
  window.LiveGame.createSound = function (bus) {
    let ac = null; let on = false;
    const notes = {
      hindered: [[300, 90, 0.4, 'sawtooth']], helped: [[520, 780, 0.14], [780, 1040, 0.2, 'sine', 0.12]], blocked: [[900, 1400, 0.16, 'triangle']],
      fell: [[170, 50, 0.3, 'square']], checkpoint: [[523, 523, 0.1], [659, 659, 0.1, 'sine', 0.1], [784, 784, 0.25, 'sine', 0.2]],
      win: [[523, 523, 0.14], [659, 659, 0.14, 'sine', 0.14], [784, 784, 0.14, 'sine', 0.28], [1047, 1047, 0.5, 'sine', 0.42]], timeup: [[400, 180, 0.7, 'triangle']],
    };
    bus.on('game', (e) => {
      if (!on || !ac || !notes[e.type]) return;
      for (const [a, b, len, type = 'sine', delay = 0] of notes[e.type]) {
        const o = ac.createOscillator(); const g = ac.createGain(); const t = ac.currentTime + delay;
        o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + len);
        g.gain.setValueAtTime(type === 'sine' || type === 'triangle' ? 0.14 : 0.05, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
        o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len);
      }
    });
    return { set(v) { on = v; if (v) { try { ac = ac || new AudioContext(); ac.resume().catch(() => {}); } catch (e) { on = false; } } } };
  };
})();
