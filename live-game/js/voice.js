/* キャラの声。今はブラウザ（端末）に入っている日本語音声を使う。
   VOICEVOX などに替えるときは、speak / stop / speaking を同じ形で作り直す。 */
(function () {
  'use strict';
  window.LiveGame.createVoice = function (config) {
    const synth = window.speechSynthesis;
    const v = { on: false, volume: config.volume, speaking: false, status: '' };
    const MOOD = { shock: [1.25, 1.15], cry: [1.1, 0.88], happy: [1.1, 1.08], angry: [0.95, 1.1] }; // 高さ, 速さ
    let ja = null;
    let token = 0;
    function find() {
      if (!synth) { v.status = 'このブラウザは読み上げに対応していません'; return; }
      const list = synth.getVoices().filter((x) => /^ja/i.test(x.lang));
      ja = list.find((x) => /nanami|kyoko|haruka|o-ren|google/i.test(x.name)) || list[0] || null;
      v.status = ja ? `端末の音声「${ja.name}」で話します` : '日本語の音声が見つかりません（端末の設定で追加できます）';
    }
    find();
    if (synth && synth.addEventListener) synth.addEventListener('voiceschanged', find);

    v.speak = function (text, mood) {
      if (!v.on || !synth) return false;
      const my = ++token;
      if (synth.speaking || synth.pending) synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      const m = MOOD[mood] || [1, 1];
      u.lang = 'ja-JP'; if (ja) u.voice = ja;
      u.pitch = Math.min(2, config.pitch * m[0]); u.rate = config.rate * m[1]; u.volume = v.volume;
      u.onstart = () => { if (my === token) v.speaking = true; };
      u.onend = u.onerror = () => { if (my === token) v.speaking = false; };
      synth.speak(u);
      return true;
    };
    v.stop = function () { token++; v.speaking = false; if (synth) synth.cancel(); };
    return v;
  };
})();
