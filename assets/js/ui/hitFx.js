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
  // パチンコ店の筐体音に寄せるため、次の3つで「重さ」と「派手さ」を出している。
  //   ・打撃音：音程が急に下がるサイン波（ドン）＋ノイズ（ガシャ）
  //   ・ブラス：少しずつずらした鋸波を3本重ね、フィルターを開閉する（パパパーン）
  //   ・キュイン：鋸波を一気に上へスイープさせ、細かく揺らす
  // 全体はリバーブ（ホールの響き）とコンプレッサー（音割れ防止）を通して出す。
  let audioCtx = null;
  let busIn = null; // すべての音の入り口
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

  function buildBus(ac) {
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 6;
    comp.attack.value = 0.003;
    comp.release.value = 0.2;
    // 最後に音割れを防ぐリミッター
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

    // 短いホールリバーブ（減衰するノイズをインパルス応答にする）
    try {
      const len = Math.floor(ac.sampleRate * 1.1);
      const ir = ac.createBuffer(2, len, ac.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
      }
      const verb = ac.createConvolver();
      verb.buffer = ir;
      const wet = ac.createGain();
      wet.gain.value = 0.22;
      busIn.connect(verb).connect(wet).connect(comp);
    } catch (_) {}

    const nlen = Math.floor(ac.sampleRate * 1.0);
    noiseBuf = ac.createBuffer(1, nlen, ac.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nlen; i++) nd[i] = Math.random() * 2 - 1;
  }

  function env(ac, g, start, attack, peak, dur) {
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(peak, start + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  }

  // 単音。freqEnd を渡すと、その音程まで滑らせる
  function tone(ac, freq, start, dur, type, gain, freqEnd) {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, start + dur);
    env(ac, g, start, 0.005, gain, dur);
    osc.connect(g).connect(busIn);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  // ノイズ（filterType: "highpass" / "lowpass" / "bandpass"）
  function noise(ac, start, dur, gain, filterType, freq) {
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    const f = ac.createBiquadFilter();
    f.type = filterType;
    f.frequency.value = freq;
    const g = ac.createGain();
    env(ac, g, start, 0.002, gain, dur);
    src.connect(f).connect(g).connect(busIn);
    src.start(start);
    src.stop(start + dur + 0.02);
  }

  // 打撃音「ドン」。スマホのスピーカーは低音がほぼ出ないので、
  // 頭に高めの成分を短く重ねて、小さなスピーカーでも「叩いた」感じが聞こえるようにする
  function kick(ac, start, from, to, dur, gain) {
    tone(ac, from, start, dur, "sine", gain, to);
    tone(ac, from * 2.2, start, Math.min(0.04, dur), "triangle", gain * 0.35, from);
  }

  // シンバルのような「シャーン」
  function crash(ac, start, dur, gain) {
    noise(ac, start, dur, gain, "highpass", 5000);
    noise(ac, start, dur * 0.5, gain * 0.6, "bandpass", 2500);
  }

  // ブラス（和音）。freqs の各音を鋸波3本で鳴らし、フィルターを開いて閉じる
  function brass(ac, freqs, start, dur, gain) {
    const f = ac.createBiquadFilter();
    f.type = "lowpass";
    f.Q.value = 2;
    f.frequency.setValueAtTime(500, start);
    f.frequency.exponentialRampToValueAtTime(4200, start + 0.04);
    f.frequency.exponentialRampToValueAtTime(1400, start + dur);
    const g = ac.createGain();
    env(ac, g, start, 0.015, gain, dur);
    f.connect(g).connect(busIn);
    freqs.forEach((fr) => {
      [-14, 0, 14].forEach((cents) => {
        const o = ac.createOscillator();
        o.type = "sawtooth";
        o.frequency.value = fr;
        o.detune.value = cents;
        o.connect(f);
        o.start(start);
        o.stop(start + dur + 0.02);
      });
    });
    // 1オクターブ下の土台
    tone(ac, freqs[0] / 2, start, dur, "square", gain * 0.5);
  }

  // 「キュイーン」：一気に上がるスイープを細かく揺らす
  function kyuin(ac, start, dur, gain, from = 320, to = 2600) {
    const o = ac.createOscillator();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(from, start);
    o.frequency.exponentialRampToValueAtTime(to, start + dur * 0.8);
    const lfo = ac.createOscillator();
    lfo.frequency.value = 28;
    const depth = ac.createGain();
    depth.gain.value = to * 0.04;
    lfo.connect(depth).connect(o.frequency);
    const f = ac.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 5000;
    const g = ac.createGain();
    env(ac, g, start, 0.02, gain, dur);
    o.connect(f).connect(g).connect(busIn);
    o.start(start);
    lfo.start(start);
    o.stop(start + dur + 0.02);
    lfo.stop(start + dur + 0.02);
  }

  // 音名ごとの周波数
  const N = {
    E4: 329.63, F4: 349.23, G4: 392.0, Ab4: 415.3, A4: 440.0, Bb4: 466.16, B4: 493.88,
    C5: 523.25, D5: 587.33, E5: 659.25, Fs5: 739.99, F5: 698.46, G5: 783.99, A5: 880.0, C6: 1046.5,
  };
  const C_MAJ = [N.C5, N.E5, N.G5];
  const D_MAJ = [N.D5, N.Fs5, N.A5];
  const G_MAJ = [N.G4, N.B4, N.D5];

  function playFanfare(tier) {
    const ac = ctx();
    if (!ac) return;
    const t = ac.currentTime + 0.02;
    if (tier === "rush") {
      // キュインキュイン → ドン＋シャーン → パッパッパッパーン（G→C）
      kyuin(ac, t, 0.32, 0.18);
      kyuin(ac, t + 0.34, 0.32, 0.18);
      const s = t + 0.7;
      kick(ac, s, 160, 40, 0.35, 0.9);
      crash(ac, s, 1.2, 0.35);
      brass(ac, G_MAJ, s, 0.12, 0.16);
      brass(ac, G_MAJ, s + 0.14, 0.12, 0.16);
      brass(ac, G_MAJ, s + 0.28, 0.12, 0.16);
      brass(ac, C_MAJ.concat([N.C6]), s + 0.44, 1.1, 0.18);
      kick(ac, s + 0.44, 140, 40, 0.3, 0.7);
      return;
    }
    // パッパッパーン（超大当たりは最後に転調して長く伸ばす）
    kick(ac, t, 150, 40, 0.3, 0.85);
    crash(ac, t, tier === "big" ? 1.2 : 0.8, 0.3);
    brass(ac, C_MAJ, t, 0.11, 0.16);
    brass(ac, C_MAJ, t + 0.13, 0.11, 0.16);
    if (tier === "big") {
      brass(ac, C_MAJ, t + 0.26, 0.3, 0.16);
      brass(ac, D_MAJ.concat([N.D5 * 2]), t + 0.6, 1.1, 0.18);
      kick(ac, t + 0.6, 140, 40, 0.3, 0.7);
      crash(ac, t + 0.6, 1.0, 0.25);
    } else {
      brass(ac, C_MAJ.concat([N.C6]), t + 0.26, 0.75, 0.17);
    }
  }

  // リーチ中の鼓動「ドクン、ドクン」
  function playHeartbeat(hot) {
    const ac = ctx();
    if (!ac) return;
    const t = ac.currentTime + 0.01;
    kick(ac, t, hot ? 95 : 80, 38, 0.18, 0.9);
    kick(ac, t + 0.17, hot ? 85 : 72, 36, 0.2, 0.7);
  }

  // リーチがかかった瞬間。段階が上がるほど派手に
  function playReachCue(tier) {
    const ac = ctx();
    if (!ac) return;
    const t = ac.currentTime + 0.01;
    if (tier === "hot") {
      // 警報のように上下する2連キュイン＋ドン＋緊張感のある和音
      kyuin(ac, t, 0.28, 0.2, 500, 2800);
      kyuin(ac, t + 0.3, 0.28, 0.2, 500, 2800);
      kick(ac, t + 0.6, 160, 40, 0.35, 0.9);
      crash(ac, t + 0.6, 0.9, 0.3);
      brass(ac, [N.Ab4, N.C5, N.E5], t + 0.6, 0.6, 0.17); // 増三和音で「来るか!?」
      return;
    }
    if (tier === "sp") {
      kyuin(ac, t, 0.4, 0.16);
      kick(ac, t + 0.38, 140, 40, 0.3, 0.8);
      brass(ac, [N.A4, N.C5, N.E5], t + 0.38, 0.45, 0.15);
      return;
    }
    // 通常リーチ：短いキュイン＋ドン
    kyuin(ac, t, 0.25, 0.13, 400, 1800);
    kick(ac, t + 0.22, 130, 45, 0.22, 0.6);
  }

  // ---- 遊技中の細かい効果音 ----
  // 回すたびに鳴るものは短く、音量も控えめにしている。
  // 「速い」で連打されても重ならないよう、同じ音は最短間隔を空けて鳴らす。
  const SFX = {
    // START：レバーを叩く「ガコッ」
    start(ac, t) {
      noise(ac, t, 0.06, 0.5, "bandpass", 1600);
      kick(ac, t, 220, 70, 0.09, 2.4);
    },
    // リール停止「ドッ」。中リールは重めの「ドン」で止まりきった感を出す
    stop(ac, t) {
      kick(ac, t, 240, 60, 0.08, 2.4);
      noise(ac, t, 0.025, 0.25, "highpass", 3000);
    },
    stopLast(ac, t) {
      kick(ac, t, 200, 45, 0.14, 3.2);
      noise(ac, t, 0.05, 0.3, "lowpass", 1800);
    },
    // 保留が1つ貯まった「ピコッ」
    hold(ac, t) {
      tone(ac, 1318.5, t, 0.035, "square", 0.56);
      tone(ac, 1975.5, t + 0.035, 0.05, "square", 0.48);
    },
    // リーチが外れた「ブゥン↓」
    reachMiss(ac, t) {
      tone(ac, 220, t, 0.5, "sawtooth", 0.4, 70);
      tone(ac, 223, t, 0.5, "sawtooth", 0.35, 72);
      kick(ac, t, 90, 35, 0.2, 1.6);
    },
    // RUSH・連チャン終了：短調で下がっていくブラス
    rushEnd(ac, t) {
      brass(ac, [N.A4, N.C5, N.E5], t, 0.3, 0.13);
      brass(ac, [N.F4, N.A4, N.C5], t + 0.32, 0.3, 0.13);
      brass(ac, [N.E4, N.Ab4, N.B4], t + 0.64, 0.9, 0.13);
      kick(ac, t + 0.64, 100, 38, 0.3, 0.5);
    },
  };
  const SFX_MIN_GAP_MS = { stop: 40, stopLast: 40, hold: 60, start: 80 };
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

    function celebrate({ tier = "hit", sub = "" } = {}) {
      if (current) current.remove();
      const layer = document.createElement("div");
      layer.className = `fx-layer fx-layer--${tier}`;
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

      const banner = document.createElement("div");
      banner.className = "fx-banner";
      banner.innerHTML = `<span class="fx-banner__title">${TITLES[tier] || TITLES.hit}</span>${
        sub ? `<span class="fx-banner__sub">${sub}</span>` : ""
      }`;
      layer.appendChild(banner);

      container.appendChild(layer);
      current = layer;
      if (tier !== "hit") {
        container.classList.remove("fx-shake");
        // 同じクラスを付け直してもアニメーションが再生されないため、一度レイアウトを確定させる
        void container.offsetWidth;
        container.classList.add("fx-shake");
      }
      const life = tier === "hit" ? 1300 : 1900;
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

    function reachStart(tier) {
      reachEnd();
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
          const beat = () => playHeartbeat(tier === "hot");
          beat();
          heartbeatTimer = setInterval(beat, tier === "hot" ? 520 : 700);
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

    function reachEnd() {
      if (heartbeatTimer) clearInterval(heartbeatTimer);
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

    return { celebrate, setStreak, clear, reachStart, reachEnd, sfx };
  }

  return { create };
})();
