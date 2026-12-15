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
  let audioCtx = null;
  function ctx() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  }

  function tone(ac, freq, start, dur, type, gain) {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  // 音名ごとの周波数（ド=C5基準の上行アルペジオで「当たった！」感を出す）
  const C5 = 523.25, E5 = 659.25, G5 = 783.99, C6 = 1046.5, E6 = 1318.5, G6 = 1568.0;
  const FANFARE = {
    hit: [[C5, 0], [E5, 0.07], [G5, 0.14], [C6, 0.21, 0.35]],
    big: [[C5, 0], [E5, 0.06], [G5, 0.12], [C6, 0.18], [E6, 0.24], [G6, 0.3, 0.45]],
    rush: [[G5, 0], [G5, 0.09], [G5, 0.18], [C6, 0.3, 0.2], [E6, 0.5, 0.2], [G6, 0.7, 0.6]],
  };

  function playFanfare(tier) {
    const ac = ctx();
    if (!ac) return;
    const t0 = ac.currentTime + 0.02;
    (FANFARE[tier] || FANFARE.hit).forEach(([f, at, dur]) => {
      tone(ac, f, t0 + at, dur || 0.12, "square", 0.06);
      tone(ac, f / 2, t0 + at, dur || 0.12, "triangle", 0.05);
    });
  }

  // リーチ中の鼓動（低い音を2回ずつ）。SPリーチ・激アツで鳴らす
  function playHeartbeat(hot) {
    const ac = ctx();
    if (!ac) return;
    const t0 = ac.currentTime + 0.01;
    const f = hot ? 98 : 82;
    tone(ac, f, t0, 0.12, "sine", 0.35);
    tone(ac, f * 0.9, t0 + 0.16, 0.14, "sine", 0.28);
  }

  // リーチがかかった瞬間の短い音（段階が上がるほど高く・鋭く）
  function playReachCue(tier) {
    const ac = ctx();
    if (!ac) return;
    const t0 = ac.currentTime + 0.01;
    const notes = { normal: [E5, G5], sp: [G5, C6, E6], hot: [C6, E6, G6, C6 * 2] }[tier] || [E5, G5];
    notes.forEach((n, i) => tone(ac, n, t0 + i * 0.06, 0.1, tier === "hot" ? "sawtooth" : "square", 0.05));
  }

  // ---- 遊技中の細かい効果音 ----
  // 回すたびに鳴るものは耳障りにならないよう、音量を小さく・音を短くしている。
  // 「速い」で連打されても重ならないよう、同じ音は最短間隔を空けて鳴らす。
  const SFX = {
    // START：レバーを叩いた手応え（低い「コッ」＋短い上昇音）
    start(ac, t) {
      tone(ac, 180, t, 0.05, "square", 0.05);
      tone(ac, 660, t + 0.03, 0.06, "triangle", 0.04);
    },
    // リール停止：短いクリック。中リールだけ少し低くして「止まりきった」感を出す
    stop(ac, t) {
      tone(ac, 1200, t, 0.03, "square", 0.025);
    },
    stopLast(ac, t) {
      tone(ac, 900, t, 0.04, "square", 0.03);
    },
    // 保留が1つ貯まった：小さな「ポン」
    hold(ac, t) {
      tone(ac, 1480, t, 0.05, "sine", 0.04);
    },
    // リーチが外れた：下がっていく2音
    reachMiss(ac, t) {
      tone(ac, G5, t, 0.12, "triangle", 0.05);
      tone(ac, 392, t + 0.12, 0.22, "triangle", 0.05);
    },
    // RUSH・連チャン終了：ゆっくり下がる3音
    rushEnd(ac, t) {
      tone(ac, C6, t, 0.18, "triangle", 0.06);
      tone(ac, G5, t + 0.2, 0.18, "triangle", 0.06);
      tone(ac, C5, t + 0.4, 0.45, "triangle", 0.06);
    },
  };
  const SFX_MIN_GAP_MS = { stop: 40, stopLast: 40, hold: 60 };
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
