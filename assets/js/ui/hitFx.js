// 大当たりの「盛り上げ」演出（機種共通・抽選結果には一切関与しない見た目と音だけの部品）。
//
// - celebrate(): 演出エリアの上に、フラッシュ・大きな見出し・玉が飛び散る粒子・揺れを重ねる。
//   tier（強さ）は "hit"（通常の当たり）／"big"（出玉の多い当たり）／"rush"（RUSH突入）の3段階。
// - setStreak(): RUSH・連チャン中だけ、演出エリア右上に「○連 / ○玉」のバッジを出す。
// - 効果音とバイブは、ページ上の切り替えボタンでONにした人にだけ鳴らす（既定はOFF）。
//   音はファイルを持たず、Web Audioで短いファンファーレをその場で合成する。
//   バイブは navigator.vibrate がある端末（主にAndroid）だけで効く。
// - 動きを減らす設定（prefers-reduced-motion）の人には、フラッシュ・揺れ・粒子を出さず、
//   見出しだけを静かに出す（CSS側で制御）。
window.PachiSim = window.PachiSim || {};

PachiSim.hitFx = (function () {
  const PREF_KEY = "pachisim.fxSound";
  const TITLES = { hit: "大当たり", big: "超大当たり", rush: "RUSH突入" };
  const PARTICLES = { hit: 14, big: 26, rush: 32 };
  // RUSH中の出玉表示をレインボーにする出玉（画面に出る玉数）
  const RAINBOW_BALLS = 4500;

  function readPref() {
    try {
      return window.localStorage.getItem(PREF_KEY) === "on";
    } catch (_) {
      return false;
    }
  }

  function writePref(on) {
    try {
      window.localStorage.setItem(PREF_KEY, on ? "on" : "off");
    } catch (_) {
      // 保存できない環境（プライベートブラウズ等）では、このページを開いている間だけ有効
    }
  }

  // ---- 効果音（Web Audio） ------------------------------------------------
  // 音はファイルを持たず、その場で合成する。方向性は「サイバーで脳汁が出る」パチンコ筐体音。
  // 部品は次のとおりで、各演出はこれらの組み合わせでできている。
  //   kick    … 音程が急に下がる打撃音（ドン）
  //   subDrop … 歪ませた長い低音が落ちていく（ドゥーン）。大当たりの「落ち」に使う
  //   supersaw… 少しずつずらした鋸波を左右に広げて重ねた和音（EDMのシンセ）
  //   kyuin   … 一気に駆け上がって細かく揺れる音（キュイーン）
  //   riser   … ノイズと鋸波がせり上がる溜め（シュワァァ）
  //   zap     … 高い音から急降下するレーザー（ピュン）
  //   arp     … 和音を16分音符で駆け上がる粒（キラキラ）
  //   glitch  … 同じ短い音を細かく連打するスタッター（ダダダダ）
  // 全体はリバーブ（響き）→コンプレッサー→リミッター（音割れ防止）を通して出す。
  let audioCtx = null;
  let busIn = null; // そのまま出す入り口
  let driveIn = null; // 歪ませてから出す入り口
  let crushIn = null; // 8bit風に荒くしてから出す入り口
  let noiseBuf = null;

  function ctx() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
      buildBus(audioCtx);
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  }

  function shaper(ac, fn) {
    const ws = ac.createWaveShaper();
    const n = 1024;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) curve[i] = fn((i / (n - 1)) * 2 - 1);
    ws.curve = curve;
    return ws;
  }

  function buildBus(ac) {
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 6;
    comp.attack.value = 0.003;
    comp.release.value = 0.2;
    const limiter = ac.createDynamicsCompressor();
    limiter.threshold.value = -3;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.001;
    limiter.release.value = 0.1;
    comp.connect(limiter).connect(ac.destination);

    busIn = ac.createGain();
    busIn.gain.value = 0.6;
    busIn.connect(comp);

    // 歪み（低音を太く、スマホでも聞こえる倍音を足す）
    driveIn = ac.createGain();
    driveIn.connect(shaper(ac, (x) => Math.tanh(x * 4) * 0.8)).connect(busIn);
    // 8bit風（振幅を粗い段に丸める）
    crushIn = ac.createGain();
    crushIn.connect(shaper(ac, (x) => Math.round(x * 6) / 6)).connect(busIn);

    // ホールの響き。少し長めにして電子音を空間に広げる
    try {
      const len = Math.floor(ac.sampleRate * 1.4);
      const ir = ac.createBuffer(2, len, ac.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
      }
      const verb = ac.createConvolver();
      verb.buffer = ir;
      const wet = ac.createGain();
      wet.gain.value = 0.25;
      busIn.connect(verb).connect(wet).connect(comp);
    } catch (_) {}

    const nlen = Math.floor(ac.sampleRate * 1.0);
    noiseBuf = ac.createBuffer(1, nlen, ac.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nlen; i++) nd[i] = Math.random() * 2 - 1;
  }

  // 出口を選ぶ（pan: -1左〜1右、to: busIn/driveIn/crushIn）
  function outlet(ac, pan, to) {
    const dest = to || busIn;
    if (!pan || !ac.createStereoPanner) return dest;
    const p = ac.createStereoPanner();
    p.pan.value = pan;
    p.connect(dest);
    return p;
  }

  function env(ac, g, start, attack, peak, dur) {
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(peak, start + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  }

  // 単音。freqEnd を渡すと、その音程まで滑らせる
  function tone(ac, freq, start, dur, type, gain, freqEnd, pan, to) {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, start + dur);
    env(ac, g, start, 0.004, gain, dur);
    osc.connect(g).connect(outlet(ac, pan, to));
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  // ノイズ。freqEnd を渡すとフィルターを動かす（せり上がり・閉じていく音）
  function noise(ac, start, dur, gain, filterType, freq, freqEnd, attack) {
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const f = ac.createBiquadFilter();
    f.type = filterType;
    f.Q.value = filterType === "bandpass" ? 3 : 1;
    f.frequency.setValueAtTime(freq, start);
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, start + dur);
    const g = ac.createGain();
    env(ac, g, start, attack || 0.002, gain, dur);
    src.connect(f).connect(g).connect(busIn);
    src.start(start);
    src.stop(start + dur + 0.02);
  }

  // 打撃音「ドン」。スマホのスピーカーは低音がほぼ出ないので、頭に高めの成分を短く重ねる
  function kick(ac, start, from, to, dur, gain) {
    tone(ac, from, start, dur, "sine", gain, to, 0, driveIn);
    tone(ac, from * 2.2, start, Math.min(0.04, dur), "triangle", gain * 0.35, from);
  }

  // 歪ませた低音が落ちていく「ドゥーン」
  function subDrop(ac, start, dur, gain) {
    tone(ac, 160, start, dur, "sine", gain, 32, 0, driveIn);
    tone(ac, 80, start, dur * 0.7, "sawtooth", gain * 0.25, 30, 0, driveIn);
  }

  // シンバル「シャーン」
  function crash(ac, start, dur, gain) {
    noise(ac, start, dur, gain, "highpass", 6000);
    noise(ac, start, dur * 0.5, gain * 0.6, "bandpass", 3000);
  }

  // EDMのシンセ和音。各音を鋸波5本で鳴らし、左右に広げ、フィルターを開いて閉じる
  function supersaw(ac, freqs, start, dur, gain, closeTo) {
    const f = ac.createBiquadFilter();
    f.type = "lowpass";
    f.Q.value = 4;
    f.frequency.setValueAtTime(700, start);
    f.frequency.exponentialRampToValueAtTime(7000, start + 0.03);
    f.frequency.exponentialRampToValueAtTime(closeTo || 1800, start + dur);
    const g = ac.createGain();
    env(ac, g, start, 0.01, gain, dur);
    f.connect(g).connect(busIn);
    const spread = [
      [-28, -0.8],
      [-12, -0.4],
      [0, 0],
      [12, 0.4],
      [28, 0.8],
    ];
    freqs.forEach((fr) => {
      spread.forEach(([cents, pan]) => {
        const o = ac.createOscillator();
        o.type = "sawtooth";
        o.frequency.value = fr;
        o.detune.value = cents;
        if (ac.createStereoPanner) {
          const p = ac.createStereoPanner();
          p.pan.value = pan;
          o.connect(p).connect(f);
        } else {
          o.connect(f);
        }
        o.start(start);
        o.stop(start + dur + 0.02);
      });
    });
    // 1オクターブ下の土台（歪ませて太く）
    tone(ac, freqs[0] / 2, start, dur, "square", gain * 0.6, 0, 0, driveIn);
  }

  // 「キュイーン」：音程が一気に駆け上がり（キュ）、高いところで細かく揺れながら伸びる（イーン）。
  // 音量は伸びている間は保ち、最後だけ消していく。最初から減衰させると、
  // 音程が上がりきる前に音が消えて「キュ」しか聞こえなくなる。
  function kyuin(ac, start, dur, gain, from = 320, to = 2600, pan = 0) {
    const rise = Math.min(0.16, dur * 0.3);
    const end = start + dur;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + 0.012);
    g.gain.setValueAtTime(gain, start + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    const f = ac.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 7000;
    f.connect(g).connect(outlet(ac, pan));

    // 揺れ（ビブラート）は上がりきってから深くする
    const lfo = ac.createOscillator();
    lfo.frequency.value = 30;
    const depth = ac.createGain();
    depth.gain.setValueAtTime(0, start);
    depth.gain.linearRampToValueAtTime(to * 0.035, start + rise + 0.03);
    lfo.connect(depth);

    // 鋸波と矩形波を少しずらして重ね、太くする
    [["sawtooth", 0], ["square", 8]].forEach(([type, cents]) => {
      const o = ac.createOscillator();
      o.type = type;
      o.detune.value = cents;
      o.frequency.setValueAtTime(from, start);
      o.frequency.exponentialRampToValueAtTime(to, start + rise);
      o.frequency.linearRampToValueAtTime(to * 1.06, end); // 伸ばしながら少しだけ上ずらせる
      depth.connect(o.frequency);
      o.connect(f);
      o.start(start);
      o.stop(end + 0.02);
    });
    lfo.start(start);
    lfo.stop(end + 0.02);
  }

  // 溜め「シュワァァ」：ノイズと鋸波がせり上がる
  function riser(ac, start, dur, gain) {
    noise(ac, start, dur, gain, "bandpass", 400, 9000, dur * 0.9);
    const o = ac.createOscillator();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(110, start);
    o.frequency.exponentialRampToValueAtTime(1760, start + dur);
    const g = ac.createGain();
    env(ac, g, start, dur * 0.9, gain * 0.5, dur + 0.02);
    o.connect(g).connect(busIn);
    o.start(start);
    o.stop(start + dur + 0.04);
  }

  // レーザー「ピュン」
  function zap(ac, start, gain, pan, from = 3200, to = 160, dur = 0.12) {
    tone(ac, from, start, dur, "square", gain, to, pan);
  }

  // 和音を16分で駆け上がる粒。左右交互に振る
  function arp(ac, notes, start, step, count, gain) {
    for (let i = 0; i < count; i++) {
      const fr = notes[i % notes.length] * Math.pow(2, Math.floor(i / notes.length));
      tone(ac, fr, start + i * step, step * 1.6, "square", gain, 0, i % 2 ? 0.6 : -0.6);
    }
  }

  // スタッター「ダダダダ」
  function glitch(ac, start, freq, count, step, gain) {
    for (let i = 0; i < count; i++) {
      tone(ac, freq * (1 + i * 0.08), start + i * step, step * 0.6, "square", gain, 0, 0, crushIn);
    }
  }

  // 音名ごとの周波数
  const N = {
    E4: 329.63, F4: 349.23, G4: 392.0, Ab4: 415.3, A4: 440.0, B4: 493.88,
    C5: 523.25, D5: 587.33, Eb5: 622.25, E5: 659.25, Fs5: 739.99, G5: 783.99, A5: 880.0, C6: 1046.5,
  };
  const C_MAJ = [N.C5, N.E5, N.G5];
  const D_MAJ = [N.D5, N.Fs5, N.A5];
  const G_MAJ = [N.G4, N.B4, N.D5];

  function playFanfare(tier) {
    const ac = ctx();
    if (!ac) return;
    // 中リールが止まってから一拍（約0.12秒）の無音を置いてから鳴らす。
    // 「止まった→静か→ドン」の間があるほうが、当たった瞬間が際立つ
    const t = ac.currentTime + 0.12;
    if (tier === "rush") {
      // キュインキュイン → 溜め＋スタッター → 落ち（ドゥーン＋シャーン）→ G G G C ＋ 駆け上がる粒 ＋ 左右のレーザー
      kyuin(ac, t, 0.3, 0.18, 320, 2600, -0.5);
      kyuin(ac, t + 0.3, 0.3, 0.18, 320, 2600, 0.5);
      riser(ac, t + 0.55, 0.45, 0.25);
      glitch(ac, t + 0.8, 880, 8, 0.025, 0.16);
      const s = t + 1.0;
      subDrop(ac, s, 1.2, 0.9);
      kick(ac, s, 170, 40, 0.35, 0.9);
      crash(ac, s, 1.4, 0.35);
      supersaw(ac, G_MAJ, s, 0.11, 0.13);
      supersaw(ac, G_MAJ, s + 0.13, 0.11, 0.13);
      supersaw(ac, G_MAJ, s + 0.26, 0.11, 0.13);
      supersaw(ac, C_MAJ.concat([N.C6]), s + 0.4, 1.3, 0.15);
      kick(ac, s + 0.4, 150, 40, 0.3, 0.75);
      arp(ac, C_MAJ, s + 0.45, 0.06, 12, 0.08);
      [0, 0.2, 0.4, 0.6].forEach((d, i) => zap(ac, s + 0.5 + d, 0.08, i % 2 ? 0.8 : -0.8));
      return;
    }
    if (tier === "big") {
      // 短い溜め → 落ち → パッパッパーン → 転調して伸ばす ＋ 粒
      riser(ac, t, 0.3, 0.22);
      const s = t + 0.3;
      subDrop(ac, s, 1.0, 0.85);
      kick(ac, s, 160, 40, 0.3, 0.85);
      crash(ac, s, 1.2, 0.3);
      supersaw(ac, C_MAJ, s, 0.1, 0.13);
      supersaw(ac, C_MAJ, s + 0.12, 0.1, 0.13);
      supersaw(ac, C_MAJ, s + 0.24, 0.28, 0.13);
      supersaw(ac, D_MAJ.concat([N.D5 * 2]), s + 0.56, 1.2, 0.15);
      kick(ac, s + 0.56, 150, 40, 0.3, 0.75);
      crash(ac, s + 0.56, 1.0, 0.25);
      arp(ac, D_MAJ, s + 0.6, 0.06, 12, 0.07);
      zap(ac, s + 0.6, 0.08, -0.7);
      zap(ac, s + 0.8, 0.08, 0.7);
      return;
    }
    // 大当たり：落ち → パッパッパーン → 駆け上がる粒
    subDrop(ac, t, 0.8, 0.8);
    kick(ac, t, 160, 40, 0.3, 0.85);
    crash(ac, t, 0.9, 0.3);
    supersaw(ac, C_MAJ, t, 0.1, 0.13);
    supersaw(ac, C_MAJ, t + 0.12, 0.1, 0.13);
    supersaw(ac, C_MAJ.concat([N.C6]), t + 0.24, 0.8, 0.15);
    arp(ac, C_MAJ, t + 0.3, 0.055, 9, 0.065);
  }

  // リーチ中の鼓動「ドクン、ドクン」。歪ませて重く
  function playHeartbeat(hot) {
    const ac = ctx();
    if (!ac) return;
    const t = ac.currentTime + 0.01;
    kick(ac, t, hot ? 110 : 90, 36, 0.2, 0.9);
    kick(ac, t + 0.17, hot ? 95 : 80, 34, 0.22, 0.7);
    if (hot) noise(ac, t, 0.08, 0.12, "highpass", 7000);
  }

  // リーチがかかった瞬間（テンパイ音）。段階が上がるほど派手に。
  // キュイン音はここでは使わない：最上位の「確定告知」専用にして、価値を下げないため。
  function playReachCue(tier) {
    const ac = ctx();
    if (!ac) return;
    const t = ac.currentTime + 0.01;
    if (tier === "hot") {
      // 一瞬の無音（鳴っている鼓動などを止めた「間」）→ ドン＋シャーン → 警報音 → 緊張感のある和音
      const s = t + 0.18;
      subDrop(ac, s, 0.9, 0.85);
      kick(ac, s, 170, 40, 0.35, 0.95);
      crash(ac, s, 1.0, 0.3);
      for (let i = 0; i < 4; i++) {
        tone(ac, i % 2 ? 660 : 990, s + 0.08 + i * 0.16, 0.15, "square", 0.12, 0, i % 2 ? 0.5 : -0.5);
      }
      supersaw(ac, [N.Ab4, N.C5, N.E5], s + 0.72, 0.7, 0.13, 900); // 増三和音で「来るか!?」
      return;
    }
    if (tier === "sp") {
      // 溜め → ドン ＋ 短調の和音
      riser(ac, t, 0.32, 0.2);
      const s = t + 0.34;
      kick(ac, s, 150, 40, 0.3, 0.85);
      subDrop(ac, s, 0.5, 0.5);
      supersaw(ac, [N.A4, N.C5, N.E5], s, 0.45, 0.12, 900);
      return;
    }
    // 通常リーチ：明るい2音のテンパイ音＋軽いドン
    tone(ac, 1318.5, t, 0.07, "square", 0.22, 0, -0.3);
    tone(ac, 1760, t + 0.07, 0.14, "square", 0.22, 0, 0.3);
    tone(ac, 659.25, t, 0.2, "sawtooth", 0.1);
    kick(ac, t, 150, 50, 0.16, 0.55);
  }

  // リーチが外れたとき。普段のリーチは小さく「プスッ」で済ませ、
  // SPリーチ・激アツのように期待させた後だけ、電源が落ちるように沈ませる
  function playReachMiss(tier) {
    const ac = ctx();
    if (!ac) return;
    const t = ac.currentTime + 0.01;
    if (tier === "normal") {
      tone(ac, 330, t, 0.12, "triangle", 0.12, 160);
      return;
    }
    const o = ac.createOscillator();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(880, t);
    o.frequency.exponentialRampToValueAtTime(40, t + 0.6);
    const f = ac.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(5000, t);
    f.frequency.exponentialRampToValueAtTime(200, t + 0.6);
    const g = ac.createGain();
    env(ac, g, t, 0.005, tier === "hot" ? 0.55 : 0.4, 0.65);
    o.connect(f).connect(g).connect(crushIn);
    o.start(t);
    o.stop(t + 0.7);
  }

  // ---- 遊技中の細かい効果音 ----
  // 実機の音作りの基本は「信頼度と頻度」：毎回鳴る音ほど地味に、めったに鳴らない音ほど派手にする。
  // そのため回すたびに鳴る START・停止・保留は短く控えめにしている。
  // 「速い」で連打されても重ならないよう、同じ音は最短間隔を空けて鳴らす。
  const SFX = {
    // START：短いクリック
    start(ac, t) {
      noise(ac, t, 0.035, 0.3, "bandpass", 2400);
      kick(ac, t, 200, 80, 0.05, 1.0);
    },
    // リール停止「カッ」。左右のリールは音も左右に振る
    stopL(ac, t) {
      kick(ac, t, 240, 70, 0.06, 1.4);
      tone(ac, 2400, t, 0.015, "square", 0.18, 0, -0.6);
    },
    stopR(ac, t) {
      kick(ac, t, 240, 70, 0.06, 1.4);
      tone(ac, 2400, t, 0.015, "square", 0.18, 0, 0.6);
    },
    // 中リール（最後の停止）は少し重く「ドッ」
    stopLast(ac, t) {
      kick(ac, t, 200, 50, 0.12, 2.2);
      tone(ac, 1600, t, 0.025, "square", 0.2);
    },
    // 保留が1つ貯まった：控えめな「ピッ」
    hold(ac, t) {
      tone(ac, 2093, t, 0.05, "square", 0.9);
      tone(ac, 1046.5, t, 0.05, "triangle", 0.5); // 低い音で補強
    },
    // 確定告知「キュイーーン」：高音のスイープを、1オクターブ下の音で太く補強する
    kakutei(ac, t) {
      kyuin(ac, t, 1.1, 0.3, 400, 2400);
      kyuin(ac, t, 1.1, 0.18, 200, 1200);
      kick(ac, t, 160, 40, 0.3, 0.8);
    },
    // RUSH・連チャン終了：短調の和音が閉じていく（毎回の終わりなので控えめ）
    rushEnd(ac, t) {
      supersaw(ac, [N.A4, N.C5, N.E5], t, 0.3, 0.06, 1200);
      supersaw(ac, [N.F4, N.A4, N.C5], t + 0.32, 0.3, 0.06, 1000);
      supersaw(ac, [N.E4, N.Ab4, N.B4], t + 0.64, 1.0, 0.06, 150);
      kick(ac, t + 0.64, 100, 38, 0.3, 0.45);
    },
  };
  const SFX_MIN_GAP_MS = { stopL: 40, stopR: 40, stopLast: 40, hold: 60, start: 80, kakutei: 500 };
  const lastSfxAt = {};
  function playSfx(name) {
    const fn = SFX[name];
    if (!fn) return;
    const now = Date.now();
    const gap = SFX_MIN_GAP_MS[name] || 0;
    if (gap && lastSfxAt[name] && now - lastSfxAt[name] < gap) return;
    lastSfxAt[name] = now;
    const ac = ctx();
    if (!ac) return;
    fn(ac, ac.currentTime + 0.005);
  }

  function vibrate(tier) {
    if (!navigator.vibrate) return;
    const pattern = { hit: [60], big: [80, 50, 120], rush: [120, 60, 120, 60, 240] }[tier] || [60];
    try {
      navigator.vibrate(pattern);
    } catch (_) {}
  }

  // ---- 本体 ---------------------------------------------------------------
  function create({ container, soundToggle }) {
    let soundOn = readPref();
    let current = null; // 表示中の演出レイヤー（連続当たりで重ならないよう、新しい方で置き換える）

    const badge = document.createElement("div");
    badge.className = "fx-streak-badge";
    badge.hidden = true;
    container.appendChild(badge);

    function syncToggle() {
      if (!soundToggle) return;
      soundToggle.setAttribute("aria-pressed", soundOn ? "true" : "false");
      soundToggle.textContent = soundOn ? "演出音 ON" : "演出音 OFF";
    }
    if (soundToggle) {
      soundToggle.addEventListener("click", () => {
        soundOn = !soundOn;
        writePref(soundOn);
        syncToggle();
        // ONにした瞬間に短く鳴らす（ブラウザは操作の中でしか音を出させないため、ここで音声を有効化する）
        if (soundOn) playFanfare("hit");
      });
      syncToggle();
    }

    // RUSH中の当たりは、出玉を画面いっぱいに数え上げて見せる（payout）。
    // payout: { balls, rounds, renchan, total, entry } … roundsは表示用の合計R（不明ならnull）
    function buildPayout(payout) {
      const el = document.createElement("div");
      // 1回の当たりで4500玉以上は、数え上げが4500を超えた瞬間に金からレインボーに変える
      el.className = "fx-payout";
      const head = payout.entry ? "RUSH突入" : `RUSH ${PachiSim.format.number(payout.renchan)}連目`;
      el.innerHTML = `
        <span class="fx-payout__head">${head}</span>
        <span class="fx-payout__balls"><b class="fx-payout__num">+0</b><small>玉</small></span>
        ${payout.rounds ? `<span class="fx-payout__rounds">${payout.rounds}R</span>` : ""}
        <span class="fx-payout__total">TOTAL <b>${PachiSim.format.number(payout.total)}</b>玉</span>`;
      const num = el.querySelector(".fx-payout__num");
      // 数え上げは0.75秒だけ（毎フレーム描き直すので、長く回し続けない）
      const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const target = payout.balls;
      if (reduce) {
        num.textContent = `+${PachiSim.format.number(target)}`;
        if (target >= RAINBOW_BALLS) el.classList.add("fx-payout--rainbow");
      } else {
        const start = performance.now();
        const DUR = 750;
        const step = (now) => {
          if (!el.isConnected && now - start > 50) return;
          const t = Math.min(1, (now - start) / DUR);
          const v = Math.round(target * (1 - Math.pow(1 - t, 3)));
          num.textContent = `+${PachiSim.format.number(v)}`;
          if (v >= RAINBOW_BALLS && !el.classList.contains("fx-payout--rainbow")) {
            el.classList.add("fx-payout--rainbow");
          }
          if (t < 1) requestAnimationFrame(step);
          else el.classList.add("fx-payout--done");
        };
        requestAnimationFrame(step);
      }
      return el;
    }

    function celebrate({ tier = "hit", sub = "", payout = null } = {}) {
      if (current) current.remove();
      const layer = document.createElement("div");
      layer.className = `fx-layer fx-layer--${tier}${payout ? " fx-layer--payout" : ""}`;
      layer.setAttribute("aria-hidden", "true");

      const flash = document.createElement("div");
      flash.className = "fx-flash";
      layer.appendChild(flash);

      const burst = document.createElement("div");
      burst.className = "fx-burst";
      const n = PARTICLES[tier] || PARTICLES.hit;
      for (let i = 0; i < n; i++) {
        const p = document.createElement("span");
        p.className = "fx-ball";
        const angle = (Math.PI * 2 * i) / n + Math.random() * 0.4;
        const dist = 90 + Math.random() * (tier === "hit" ? 60 : 120);
        p.style.setProperty("--dx", `${Math.cos(angle) * dist}px`);
        p.style.setProperty("--dy", `${Math.sin(angle) * dist}px`);
        p.style.setProperty("--delay", `${Math.random() * 120}ms`);
        p.style.setProperty("--size", `${8 + Math.random() * 8}px`);
        burst.appendChild(p);
      }
      layer.appendChild(burst);

      if (payout) {
        layer.appendChild(buildPayout(payout));
      } else {
        const banner = document.createElement("div");
        banner.className = "fx-banner";
        banner.innerHTML = `<span class="fx-banner__title">${TITLES[tier] || TITLES.hit}</span>${
          sub ? `<span class="fx-banner__sub">${sub}</span>` : ""
        }`;
        layer.appendChild(banner);
      }

      container.appendChild(layer);
      current = layer;
      if (tier !== "hit") {
        container.classList.remove("fx-shake");
        // 同じクラスを付け直してもアニメーションが再生されないため、一度レイアウトを確定させる
        void container.offsetWidth;
        container.classList.add("fx-shake");
      }
      const life = payout ? 2200 : tier === "hit" ? 1300 : 1900;
      setTimeout(() => {
        if (current === layer) current = null;
        layer.remove();
        container.classList.remove("fx-shake");
      }, life);

      if (soundOn) {
        playFanfare(tier);
        vibrate(tier);
      }
    }

    // streak: { renchan, balls } を渡すとバッジを出す。null で消す。
    function setStreak(streak) {
      if (!streak || streak.renchan < 1) {
        badge.hidden = true;
        return;
      }
      badge.hidden = false;
      badge.textContent = `${PachiSim.format.number(streak.renchan)}連 / ${PachiSim.format.number(streak.balls)}玉`;
      badge.classList.remove("fx-streak-badge--bump");
      void badge.offsetWidth;
      badge.classList.add("fx-streak-badge--bump");
    }

    // ---- リーチ演出 ----
    // tier: "normal"（リーチ）／"sp"（SPリーチ）／"hot"（激アツ）。見た目だけで、抽選結果には関与しない。
    const REACH_TITLES = { normal: "リーチ", sp: "SPリーチ", hot: "激アツ!!" };
    let reachLayer = null;
    let heartbeatTimer = null;
    let reachTier = null;

    function reachStart(tier) {
      reachEnd();
      reachTier = tier;
      container.dataset.reach = tier;
      const layer = document.createElement("div");
      layer.className = `fx-reach fx-reach--${tier}`;
      layer.setAttribute("aria-hidden", "true");
      layer.innerHTML = `<span class="fx-reach__title">${REACH_TITLES[tier] || REACH_TITLES.normal}</span>`;
      // 見出しは回転数の行に重ねる（状態名・確率の行は読めるまま残す）。
      // 回転数の行は .simulation-area（position:relative）からの位置で測る
      const counter = container.querySelector(".spin-counter");
      if (counter) {
        layer.style.paddingTop = `${Math.max(4, counter.offsetTop + counter.offsetHeight / 2 - 26)}px`;
      }
      container.appendChild(layer);
      reachLayer = layer;
      if (soundOn) {
        playReachCue(tier);
        if (tier !== "normal") {
          // 鼓動はテンパイ音が鳴り終わってから始める（音を重ねず「間」を残す）
          const beat = () => playHeartbeat(tier === "hot");
          heartbeatTimer = setTimeout(() => {
            beat();
            heartbeatTimer = setInterval(beat, tier === "hot" ? 520 : 700);
          }, tier === "hot" ? 1300 : 750);
        }
        if (tier === "hot" && navigator.vibrate) {
          try {
            navigator.vibrate([40, 80, 40]);
          } catch (_) {}
        }
      }
    }

    // 遊技中の細かい効果音（name は SFX のキー）。演出音がOFFなら何もしない
    function sfx(name) {
      if (soundOn) playSfx(name);
    }

    // match: true=当たり／false=外れ／null・省略=途中で打ち切り（音なし）
    function reachEnd(match) {
      if (match === false && reachTier && soundOn) playReachMiss(reachTier);
      reachTier = null;
      if (heartbeatTimer) {
        clearTimeout(heartbeatTimer);
        clearInterval(heartbeatTimer);
      }
      heartbeatTimer = null;
      if (reachLayer) reachLayer.remove();
      reachLayer = null;
      delete container.dataset.reach;
    }

    function clear() {
      if (current) current.remove();
      current = null;
      container.classList.remove("fx-shake");
      reachEnd();
    }

    // 次の回転が始まったら、出玉の数え上げ（画面いっぱいの表示）はすぐ薄くして下げる。
    // 残したままだとリールが見えないまま回ってしまうため。
    function dismiss() {
      const layer = current;
      if (!layer || !layer.classList.contains("fx-layer--payout")) return;
      layer.classList.add("fx-layer--leaving");
      setTimeout(() => {
        if (current === layer) current = null;
        layer.remove();
      }, 200);
    }

    return { celebrate, setStreak, clear, dismiss, reachStart, reachEnd, sfx };
  }

  return { create };
})();
