/* 螺旋の塔のリズムゲーム（計算だけ。絵は spiral-view.js、曲は music.js）。
   足場に着く瞬間＝拍。拍に合わせて 1〜3段ジャンプのボタンを押し、外すと転げ落ちる。
   キャラ（自動プレイ）も人間も、同じ press(n) を通って遊ぶ。

   ゲームが必ず持つもの: title / effects / update / canAccept(side) / apply / status / state
   出来事の種類（全ゲーム共通。キャラはこれだけを見て反応する）:
     start, hindered, helped, blocked, dodged, tumble, fell, slip, streak, checkpoint, nearGoal, win, timeup */
(function () {
  'use strict';
  const LG = window.LiveGame;
  const PERFECT = 0.05; // 秒
  const GOOD = 0.11;
  const e = 0.5;
  // 4拍ぶんの譜面。[何段ジャンプか, 何拍で着くか]。高い所ほど下の行を使う
  const PHRASES = [
    [[[1, 1], [1, 1], [1, 1], [1, 1]], [[1, 1], [1, 1], [2, 1], [1, 1]], [[1, 1], [2, 1], [1, 1], [2, 1]]],
    [[[1, 1], [1, 1], [2, 1], [2, 1]], [[1, e], [1, e], [2, 1], [1, 1], [2, 1]], [[3, 1], [1, 1], [1, 1], [1, 1]]],
    [[[2, 1], [2, 1], [3, 1], [1, 1]], [[1, e], [1, e], [1, e], [1, e], [3, 1], [2, 1]], [[3, 1], [1, e], [1, e], [3, 1], [1, 1]]],
    [[[3, 1], [1, e], [1, e], [3, 1], [2, 1]], [[1, e], [1, e], [2, e], [1, e], [3, 1], [3, 1]], [[1, e], [2, e], [1, e], [2, e], [1, e], [2, e], [3, 1]]],
  ];

  LG.games.spiral = function ({ config, emit, rng = Math.random }) {
    const top = config.steps;
    let slipRate = config.slipRate;
    const s = { top, nodes: [], beat: 0, bpm: config.bpm[0], manual: false, burst: 0, taps: 0 };
    const zoneOf = (step) => Math.min(3, Math.floor((step / top) * 4));
    const gauss = () => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
    const sec = (beats) => (beats * 60) / s.bpm;

    function build() {
      s.nodes = [];
      let step = 0;
      while (step < top) {
        const set = PHRASES[zoneOf(step)];
        set[Math.floor(rng() * set.length)].forEach(([n, len], i) => {
          if (step >= top) return;
          const size = Math.min(n, top - step);
          s.nodes.push({ step, n: size, len, head: i === 0 });
          step += size;
        });
      }
      s.nodes.push({ step: top, n: 0, len: 1, head: true });
    }

    function reset() {
      build();
      Object.assign(s, {
        phase: 'play', mode: 'hop', left: config.timeLimit, resultT: 0, won: false, combo: 0, best: 0, maxCombo: 0,
        shield: 0, mute: null, clap: 0, fever: 0, rock: null, tumble: null, judge: null, judgeAge: 9, near: false, mark: 0, streakAt: 30,
      });
      stand(0);
      emit('start', {});
    }

    // k番目の足場に立ち、次の小節の頭から登り始める
    function stand(k) {
      let start = Math.ceil(s.beat / 4) * 4;
      if (start - s.beat < 3) start += 4;
      s.k = s.from = k; s.T = s.hopAt = s.ready = start; s.pressed = null; s.mode = 'hop';
      s.bpm = config.bpm[zoneOf(s.nodes[k].step)];
      plan();
    }

    // 自動プレイの指。次の音をいつ押すか先に決める（null は押しそこない）
    function plan() {
      if (s.manual && !(s.fever > 0)) { s.finger = null; return; }
      let err = gauss() * (s.mute ? 0.062 : s.clap > 0 ? 0.01 : 0.026);
      if (s.fever > 0) err = 0;
      else if (s.rock && !s.rock.passed && s.rock.step - s.nodes[s.k].step < 14) {
        if (s.rock.dodge == null) s.rock.dodge = !s.rock.giant && rng() < 0.3;
        err = s.rock.dodge ? 0 : 0.075; // 岩に焦って、ぎりぎりになる
      } else if (!s.clap && rng() < slipRate) err = 1;
      s.finger = Math.abs(err) > GOOD ? null : s.T + (err * s.bpm) / 60;
    }

    function press(n) {
      if (s.phase !== 'play' || s.mode !== 'hop' || s.pressed || s.k >= s.nodes.length - 1) return;
      const off = Math.abs(sec(s.beat - s.T));
      if (off > GOOD) return;
      const ok = n === s.nodes[s.k].n;
      s.pressed = { n, judge: ok ? (off <= PERFECT ? 'perfect' : 'good') : 'miss' };
      s.judge = s.pressed.judge; s.judgeAge = 0; s.taps++;
    }

    // 落ちる段数。コンボが続くほど痛い（＝邪魔する狙い目になる）
    function danger(giant) {
      const base = 12 + s.combo * 0.7;
      return Math.round(giant ? Math.min(300, Math.max(60, base * 2)) : Math.min(200, base));
    }

    function tumble(size, user) {
      const at = pos();
      let k = s.from;
      while (k > 0 && !(s.nodes[k].head && s.nodes[k].step <= at - size)) k--;
      const steps = Math.round(at) - s.nodes[k].step;
      s.judge = 'miss'; s.judgeAge = 0; s.combo = 0; s.streakAt = 30; s.mute = null; s.clap = 0;
      s.mode = 'tumble';
      s.tumble = { from: at, to: s.nodes[k].step, k, t: 0, dur: Math.min(4, Math.max(0.9, 0.8 + steps * 0.018)), steps, user };
      emit(steps < 1 ? 'slip' : 'tumble', { steps, user });
    }

    function advance(at) {
      const node = s.nodes[s.k];
      const next = s.nodes[s.k + 1];
      s.combo++; s.maxCombo = Math.max(s.maxCombo, s.combo);
      s.from = s.k; s.k++; s.hopAt = at; s.pressed = null;
      s.T += s.fever > 0 ? 0.5 : node.len;
      if (s.clap > 0) s.clap--;
      // フィーバーは譜面の頭まで続け、そこで拍に合わせ直す
      if (s.fever > 1) s.fever--;
      if (s.fever === 1 && next.head) { s.fever = 0; s.T = Math.ceil(s.T); }
      s.best = Math.max(s.best, node.step);
      s.bpm = config.bpm[zoneOf(node.step)];
      const mark = Math.floor(node.step / 100);
      if (mark > s.mark) { s.mark = mark; emit('checkpoint', { no: mark * 100 }); }
      if (!s.near && node.step >= top * 0.93) { s.near = true; emit('nearGoal', {}); }
      if (s.combo >= s.streakAt) { emit('streak', { count: s.combo }); s.streakAt += 40; }
      plan();
    }

    function finish(won) {
      s.phase = 'result'; s.won = won; s.resultT = 9; s.rock = s.mute = null; s.fever = 0;
      if (won) s.best = top;
      emit(won ? 'win' : 'timeup', {});
    }

    const hop = () => (s.T <= s.hopAt ? 1 : Math.max(0, Math.min(1, (s.beat - s.hopAt) / (s.T - s.hopAt))));
    // いまの高さ（段。足場の間は小数）
    function pos() {
      if (s.mode === 'tumble') {
        const k = Math.min(1, s.tumble.t / s.tumble.dur);
        return s.tumble.from + (s.tumble.to - s.tumble.from) * (1 - (1 - k) * (1 - k));
      }
      const a = s.nodes[s.from].step;
      return a + (s.nodes[s.k].step - a) * hop();
    }

    const effects = {
      hinder: {
        1: { label: '音消し', hint: '曲が止まる', run(user) { s.mute = { until: s.beat + 10, user }; } },
        2: { label: '岩', hint: '転がってくる', run(user) { s.rock = { step: pos() + 75, user, giant: false }; } },
        3: { label: '巨大岩', hint: '避けられない', run(user) { s.rock = { step: pos() + 75, user, giant: true }; } },
      },
      help: {
        1: { label: '手拍子', hint: 'リズムが安定', run() { s.clap = 20; s.mute = null; plan(); } },
        2: { label: 'バリア', hint: '妨害を1回防ぐ', run() { s.shield = Math.min(3, s.shield + 1); } },
        3: { label: 'フィーバー', hint: '無敵で倍速', run() { s.fever = 48; s.mute = null; plan(); } },
      },
    };

    function apply(gift) {
      const fx = effects[gift.side][gift.tier];
      const info = { user: gift, tier: gift.tier, label: fx.label };
      if (gift.side === 'hinder' && gift.tier === 1 && s.shield > 0) { s.shield--; emit('blocked', info); return; }
      emit(gift.side === 'hinder' ? 'hindered' : 'helped', info);
      fx.run(gift);
    }

    function updateRock(dt) {
      const r = s.rock;
      r.step -= dt * 30;
      if (r.passed) { if (r.step < r.passed - 40) s.rock = null; return; }
      if (s.mode !== 'hop' || r.step > pos() + 0.7) return;
      const info = { user: r.user, tier: r.giant ? 3 : 2, label: effects.hinder[r.giant ? 3 : 2].label };
      if (s.fever > 0 || s.shield > 0) {
        if (!(s.fever > 0)) s.shield--;
        s.rock = null; s.burst++; emit('blocked', info);
        return;
      }
      r.passed = Math.max(0.1, r.step);
      if (!r.giant && s.judge === 'perfect' && s.beat > s.ready) emit('dodged', info);
      else tumble(danger(r.giant), r.user);
    }

    function update(dt) {
      s.beat += (dt * s.bpm) / 60; s.judgeAge += dt;
      if (s.phase === 'result') { if ((s.resultT -= dt) <= 0) reset(); return; }
      if (s.mute && s.beat > s.mute.until) s.mute = null;
      if (s.rock) updateRock(dt);
      if (s.mode === 'tumble') {
        const d = s.tumble; d.t += dt;
        if (d.t >= d.dur) { s.tumble = null; stand(d.k); if (d.steps > 0) emit('fell', { steps: d.steps, user: d.user }); }
      } else {
        if (s.k === s.nodes.length - 1) { if (s.beat >= s.T) finish(true); return; }
        if (s.finger != null && !s.pressed && s.beat >= s.finger) press(s.nodes[s.k].n);
        const miss = s.pressed ? s.pressed.judge === 'miss' : sec(s.beat - s.T) > GOOD;
        if (miss && s.beat >= s.T) tumble(danger(false), s.mute ? s.mute.user : null);
        else if (s.pressed && s.beat >= s.T) advance(Math.max(s.T, s.beat - 0.05));
      }
      if (s.phase === 'play' && (s.left -= dt) <= 0) finish(false);
    }

    reset();
    return {
      title: '千段リズム塔',
      // 部屋（room.js）へ渡すもの。どのゲームもこの3つを返す
      room: () => ({ pulse: s.mode === 'hop' && !s.mute ? Math.pow(1 - (s.beat % 1), 2) : 0, taps: s.taps, glow: s.mute ? '#55506a' : s.mode === 'tumble' ? '#ff3a5c' : s.fever > 0 ? '#ffd23f' : '#7fe9ff' }),
      effects, update, apply, press, reset, state: s, pos, hop, danger: () => danger(false), zoneOf,
      canAccept(side) {
        if (s.phase !== 'play' || s.mode !== 'hop' || s.fever > 0) return false;
        return side === 'help' || (!s.rock && !s.mute && s.beat >= s.ready);
      },
      setSkill(v) { slipRate = Math.max(0, v); },
      setManual(on) { s.manual = on; if (s.mode === 'hop' && !s.pressed) plan(); },
      status: () => ({ step: Math.round(pos()), top, best: s.best, rest: top - Math.round(pos()), combo: s.combo, danger: danger(false), left: Math.max(0, s.left), phase: s.phase, won: s.won }),
    };
  };
})();
