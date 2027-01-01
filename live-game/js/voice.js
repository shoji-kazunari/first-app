/* キャラの声。録音済みの音声を、曲と同じ音の通り道（AudioContext）で鳴らす。
   端末の読み上げ機能は使わない。使うとスマホのOSが曲の音量を勝手に下げてしまうため。
   曲用のコンプレッサーも通さないので、声が出ても曲の大きさは変わらない。 */
(function () {
  'use strict';
  window.LiveGame.createVoice = function (audio) {
    const v = { volume: 1, speaking: false, status: '声を読み込んでいます' };
    const cache = new Map(); let index = null; let data = null; let playing = null; let token = 0; let meter = null; let buf = null; let gain = null;
    Promise.all([fetch('assets/voice/voice.json').then((r) => r.json()), fetch('assets/voice/voice.mp3').then((r) => r.arrayBuffer())])
      .then(([i, d]) => { index = i; data = d; v.status = '声の準備ができました'; })
      .catch(() => { v.status = '声を読み込めませんでした（ファイルを直接開いた場合は、README の方法で開いてください）'; });

    v.has = (text) => !index || Object.prototype.hasOwnProperty.call(index, text);
    v.stop = function () { token++; v.speaking = false; if (playing) { try { playing.stop(); } catch (e) { /* もう止まっている */ } playing = null; } };
    v.speak = function (text) {
      const ac = audio.ctx; if (!ac || ac.state !== 'running' || !index || !v.has(text) || v.volume <= 0) return;
      v.stop(); const my = token; v.speaking = true;
      const [at, len] = index[text];
      const ready = cache.get(text) || new Promise((ok, ng) => ac.decodeAudioData(data.slice(at, at + len), ok, ng));
      cache.delete(text); cache.set(text, ready); if (cache.size > 40) cache.delete(cache.keys().next().value);
      ready.then((b) => {
        if (my !== token) return;
        if (!gain) { gain = ac.createGain(); meter = ac.createAnalyser(); meter.fftSize = 512; buf = new Uint8Array(512); gain.connect(meter); meter.connect(ac.destination); }
        gain.gain.value = v.volume; const n = ac.createBufferSource(); n.buffer = b; n.connect(gain);
        n.onended = () => { if (my === token) { v.speaking = false; playing = null; } }; n.start(); playing = n;
      }).catch(() => { cache.delete(text); if (my === token) v.speaking = false; });
    };
    // いまの声の大きさ 0〜1。口の動きに使う
    v.level = function () { if (!v.speaking || !meter) return 0; meter.getByteTimeDomainData(buf); let s = 0; for (const x of buf) s += (x - 128) * (x - 128); return Math.sqrt(s / buf.length) / 128; };
    return v;
  };
  // 曲と声が共有する音の土台。iPhone はタップの中で start() しないと鳴らない
  window.LiveGame.createAudio = function () {
    const a = { ctx: null, start() { if (!a.ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; a.ctx = new AC({ latencyHint: 'interactive' }); } a.ctx.resume(); } };
    return a;
  };
})();
