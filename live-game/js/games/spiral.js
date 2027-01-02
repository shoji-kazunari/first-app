/* 螺旋の塔のリズムゲーム（計算だけ。絵は spiral-view.js、曲は music.js）。
   足場に着く瞬間＝拍。拍に合わせて 1〜3段ジャンプのボタンを押し、外すと転げ落ちる。
   キャラ（自動プレイ）も人間も、同じ press(n) を通って遊ぶ。

   ゲームが必ず持つもの: title / effects / update / canAccept(side) / apply / status / state
   出来事の種類（全ゲーム共通。キャラはこれだけを見て反応する）:
     start, hindered, helped, endured（妨害に耐えた）, raised（応援で進んだ）, tumble, fell, slip, streak, checkpoint, nearGoal, win, timeup

   妨害6段階・応援6段階の決まり: 配信は数秒遅れて届くので、「この妨害にはこの応援」「何秒以内に」は作らない。
   どれも単独で効き、ほかの効果を打ち消さない。安い段階は結果が読めず、高い段階は必ず大きく動く。 */
(function () {
  'use strict';
  const LG = window.LiveGame;
  const GOOD = 0.11; // 秒。押すのがこれ以上ずれたら失敗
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
    const P = config.power;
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
        mute: null, blind: null, rush: null, rock: null, quake: null, fever: 0, feverBy: null, tumble: null, fly: null, path: [], judge: null, judgeAge: 9, near: false, mark: 0, streakAt: 30,
      });
      stand(0);
      emit('start', {});
    }

    // k番目の足場に立ち、次の小節の頭から登り始める
    function stand(k) {
      let start = Math.ceil(s.beat / 4) * 4;
      if (start - s.beat < 3) start += 4;
      s.k = s.from = k; s.T = s.hopAt = s.ready = start; s.pressed = null; s.mode = 'hop';
      tempo();
      plan();
    }

    const tempo = () => { s.bpm = config.bpm[zoneOf(s.nodes[s.k].step)] * (s.rush ? 1.4 : 1); };

    // 自動プレイの指。次の音をいつ押すか先に決める（null は押しそこない）
    function plan() {
      if (s.manual && !(s.fever > 0)) { s.finger = null; return; }
      let err = gauss() * Math.max(0.026, s.mute ? P.mute : 0, s.blind ? P.blind : 0, s.rush ? P.rush : 0);
      if (s.fever > 0) err = 0;
      else if (rng() < slipRate) err = 1;
      s.finger = Math.abs(err) > GOOD ? null : s.T + (err * s.bpm) / 60;
    }

    function press(n) {
      if (s.phase !== 'play' || s.mode !== 'hop' || s.pressed || s.k >= s.nodes.length - 1) return;
      const off = Math.abs(sec(s.beat - s.T));
      if (off > GOOD) return;
      const ok = s.fever > 0 || n === s.nodes[s.k].n; // ダッシュ中は、どのボタンでもいい
      s.pressed = { n, judge: ok ? 'good' : 'miss' };
      s.judge = s.pressed.judge; s.judgeAge = 0; s.taps++;
    }

    // 落ちる段数。コンボが続くほど痛い（＝邪魔する狙い目になる）
    const danger = (base = 12) => Math.round(base + Math.min(P.comboMax, s.combo * P.combo));
    // いまミスしたら誰のせいか。いちばん強い妨害の人
    const culprit = () => s.rush || s.blind || s.mute;

    function tumble(size, user) {
      const at = pos();
      let k = s.from;
      while (k > 0 && !(s.nodes[k].head && s.nodes[k].step <= at - size)) k--;
      const steps = Math.round(at) - s.nodes[k].step;
      s.judge = 'miss'; s.judgeAge = 0; s.combo = 0; s.streakAt = 30; s.mute = s.blind = s.rush = s.quake = null; s.rock = s.rock && !s.rock.passed ? s.rock : null;
      s.mode = 'tumble';
      s.tumble = { from: at, to: s.nodes[k].step, k, t: 0, dur: Math.min(3.6, Math.max(0.9, 0.8 + steps * 0.014)), steps, user };
      emit(steps < 1 ? 'slip' : 'tumble', { steps, user });
    }

    // 応援が終わった直後の2小節は、半拍の連打を1つの大きなジャンプにまとめて、やさしくする
    function ease(k) {
      const out = s.nodes.slice(0, k); let heads = 0; let i = k;
      for (; i < s.nodes.length - 1; i++) {
        const a = s.nodes[i]; const b = s.nodes[i + 1]; if (a.head && ++heads > 2) break;
        if (a.len === e && b.len === e && a.n + b.n <= 3) { out.push({ ...a, n: a.n + b.n, len: 1 }); i++; } else out.push(a);
      }
      s.nodes = out.concat(s.nodes.slice(i));
    }

    // 応援で飛ぶ。小節の頭に着くので、着いた次の拍からそのまま登れる
    function fly(size, kind, user) {
      const at = pos(); let k = s.k;
      while (k < s.nodes.length - 1 && !(s.nodes[k].head && s.nodes[k].step >= at + size)) k++;
      ease(k); const steps = s.nodes[k].step - Math.round(at);
      let land = Math.ceil((s.beat + Math.max(1.5, ((0.5 + steps * 0.008) * s.bpm) / 60) + 1) / 4) * 4;
      if (s.rock && !s.rock.passed) s.rock.step += steps; // 岩は付いてくる。応援で妨害は消えない
      Object.assign(s, { mode: 'fly', from: k, k, T: land, hopAt: land, ready: land, pressed: null, finger: null });
      s.fly = { from: at, to: s.nodes[k].step, t0: s.beat, t1: land - 1, steps, kind, user };
    }
    function landed() {
      const f = s.fly; s.fly = null; s.mode = 'hop'; tempo(); reach(f.to);
      if (s.fever > 0) { s.feverBy.from += f.steps; route(s.fever, s.fever * s.feverBy.perBeat); }
      plan();
      emit('raised', { steps: f.steps, user: f.user, kind: f.kind });
    }
    function reach(step) {
      s.best = Math.max(s.best, step);
      const mark = Math.floor(step / 100);
      if (mark > s.mark) { s.mark = mark; if (step < top) emit('checkpoint', { no: mark * 100 }); }
      if (!s.near && step >= top * 0.93 && step < top) { s.near = true; emit('nearGoal', {}); }
    }

    // ダッシュとフィーバーの道順。曲の速さも拍も変えず、1拍に1回の大きなジャンプで進む。
    // 小節の頭の拍に、譜面の頭の足場へ着くので、途切れずふだんの譜面へ戻れる
    function route(beats, size) {
      const last = s.nodes.length - 1; const first = Math.floor(s.T) + 1; const end = Math.ceil((first + beats - 1) / 4) * 4;
      let goal = s.k; while (goal < last && !(s.nodes[goal].head && s.nodes[goal].step >= s.nodes[s.k].step + size)) goal++;
      ease(goal);
      const n = Math.min(end - first + 1, goal - s.k); const a = s.nodes[s.k].step; s.path = []; let k = s.k;
      for (let i = 1; i <= n; i++) { k++; while (k < goal - (n - i) && s.nodes[k].step < a + ((s.nodes[goal].step - a) * i) / n) k++; s.path.push(i === n ? goal : k); }
      s.fever = s.path.length;
    }
    // これから来る音。n が 0 なら、どのボタンでもいい
    function ahead(count) {
      const out = []; let k = s.k; let beat = s.T; let i = 0;
      while (out.length < count && k < s.nodes.length - 1) {
        const free = i < s.fever; out.push({ k, beat, n: free ? 0 : s.nodes[k].n });
        if (free) { k = s.path[i++]; beat = Math.floor(beat) + 1; } else beat += s.nodes[k++].len;
      }
      return out;
    }
    function advance(at) {
      const node = s.nodes[s.k];
      s.combo++; s.maxCombo = Math.max(s.maxCombo, s.combo);
      s.from = s.k; s.hopAt = at; s.pressed = null;
      if (s.fever > 0) {
        s.k = s.path.shift(); s.T = Math.floor(s.T) + 1; s.fever--;
        if (!s.fever) { const b = s.feverBy; emit('raised', { steps: Math.max(1, Math.round(s.nodes[s.k].step - b.from - (s.T - b.beat) * 1.5)), user: b.user, kind: b.kind }); } // ふだんより余分に進んだ段数
      } else { s.k++; s.T += node.len; }
      tempo(); reach(node.step);
      if (s.combo >= s.streakAt) { emit('streak', { count: s.combo }); s.streakAt += 40; }
      plan();
    }

    function finish(won) {
      s.phase = 'result'; s.won = won; s.resultT = 9; s.rock = s.mute = s.blind = s.rush = s.quake = null; s.fever = 0;
      if (won) s.best = top;
      emit(won ? 'win' : 'timeup', {});
    }

    const hop = () => (s.T <= s.hopAt ? 1 : Math.max(0, Math.min(1, (s.beat - s.hopAt) / (s.T - s.hopAt))));
    const flight = () => { const k = Math.max(0, Math.min(1, (s.beat - s.fly.t0) / (s.fly.t1 - s.fly.t0))); return k * k * (3 - 2 * k); };
    // いまの高さ（段。足場の間は小数）
    function pos() {
      if (s.mode === 'tumble') {
        const k = Math.min(1, s.tumble.t / s.tumble.dur);
        return s.tumble.from + (s.tumble.to - s.tumble.from) * (1 - (1 - k) * (1 - k));
      }
      if (s.mode === 'fly') return s.fly.from + (s.fly.to - s.fly.from) * flight();
      const a = s.nodes[s.from].step;
      return a + (s.nodes[s.k].step - a) * hop();
    }

    const fever = (beats, size, kind) => (user) => { s.pressed = null; s.feverBy = { user, kind, from: s.nodes[s.k].step, beat: s.T, perBeat: size / beats }; route(beats, size); plan(); };
    const lift = (kind) => (user) => fly(P[kind], kind, user);
    const spell = (kind, beats, fall) => (user) => { s[kind] = { until: s.beat + beats, user, fall }; tempo(); plan(); };
    const roll = (giant) => (user) => { s.rock = { step: pos() + 60, user, giant }; };
    // cue は、その妨害専用のセリフ（lines.js）
    const effects = {
      hinder: {
        1: { label: '音消し', hint: '曲が止まる', cue: 'mute', run: spell('mute', 10, 15) },
        2: { label: '目かくし', hint: '煙で見えない', cue: 'blind', run: spell('blind', 14, 30) },
        3: { label: '岩', hint: `約${P.rock}段落とす`, run: roll(false) },
        4: { label: '暴走', hint: '急に超高速', cue: 'rush', run: spell('rush', 24, P.rushFall) },
        5: { label: '巨大岩', hint: `約${P.giant}段落とす`, run: roll(true) },
        6: { label: '塔くずし', hint: `約${P.quake}段落とす`, run(user) { s.quake = { t: 2, user }; } },
      },
      help: {
        1: { label: 'ダッシュ', hint: 'どれを押しても進む', run: fever(8, 26, 'dash') },
        2: { label: 'バネ', hint: `約${P.spring}段上がる`, run: lift('spring') },
        3: { label: '風船', hint: `約${P.balloon}段上がる`, run: lift('balloon') },
        4: { label: 'フィーバー', hint: '落ちずにぐんぐん進む', run: fever(32, 128, 'fever') },
        5: { label: 'ロケット', hint: `約${P.rocket}段上がる`, run: lift('rocket') },
        6: { label: '悪魔の翼', hint: `約${P.wings}段上がる`, run: lift('wings') },
      },
    };

    function apply(gift) {
      const fx = effects[gift.side][gift.tier];
      emit(gift.side === 'hinder' ? 'hindered' : 'helped', { user: gift, tier: gift.tier, label: fx.label, cue: fx.cue });
      fx.run(gift);
    }

    function updateRock(dt) {
      const r = s.rock;
      r.step -= dt * 30;
      if (r.passed) { if (r.step < r.passed - 40) s.rock = null; return; }
      if (s.mode !== 'hop' || s.fever > 0) { r.step = Math.max(r.step, pos() + 12); return; } // 飛行中と無敵中は、上で待つ
      if (r.step > pos() + 0.7) return;
      r.passed = Math.max(0.1, r.step);
      tumble(danger(r.giant ? P.giant : P.rock), r.user);
    }

    function update(dt) {
      s.beat += (dt * s.bpm) / 60; s.judgeAge += dt;
      if (s.phase === 'result') { if ((s.resultT -= dt) <= 0) reset(); return; }
      if (s.mode === 'hop') for (const k of ['mute', 'blind', 'rush']) {
        if (s[k] && s.beat > s[k].until) { const { user } = s[k]; s[k] = null; tempo(); emit('endured', { user }); }
      }
      if (s.quake && s.mode === 'hop' && !(s.fever > 0) && (s.quake.t -= dt) <= 0) { const { user } = s.quake; s.quake = null; s.burst++; tumble(danger(P.quake), user); }
      if (s.rock) updateRock(dt);
      if (s.mode === 'tumble') {
        const d = s.tumble; d.t += dt;
        if (d.t >= d.dur) { s.tumble = null; if (s.rock && !s.rock.passed) s.rock.step = Math.max(s.nodes[d.k].step + 60, s.rock.step - d.steps); stand(d.k); if (d.steps > 0) emit('fell', { steps: d.steps, user: d.user }); }
      } else if (s.mode === 'fly') { if (s.beat >= s.fly.t1) landed(); } else {
        if (s.k === s.nodes.length - 1) { if (s.beat >= s.T) finish(true); return; }
        if (s.finger != null && !s.pressed && s.beat >= s.finger) press(s.nodes[s.k].n);
        const miss = s.pressed ? s.pressed.judge === 'miss' : sec(s.beat - s.T) > GOOD;
        if (miss && s.beat >= s.T) { const c = culprit(); tumble(danger(c ? c.fall : 12), c ? c.user : null); }
        else if (s.pressed && s.beat >= s.T) advance(Math.max(s.T, s.beat - 0.05));
      }
      if (s.phase === 'play' && (s.left -= dt) <= 0) finish(false);
    }

    reset();
    return {
      title: '千段リズム塔',
      // 部屋（room.js）へ渡すもの。どのゲームもこの3つを返す
      room: () => ({ pulse: s.mode === 'hop' && !s.mute ? Math.pow(1 - (s.beat % 1), 2) : 0, taps: s.taps, glow: s.quake || s.rush ? '#ff5a3c' : s.mute || s.blind ? '#55506a' : s.mode === 'tumble' ? '#ff3a5c' : s.fever > 0 ? '#ffd23f' : '#7fe9ff' }),
      effects, ahead, update, apply, press, reset, state: s, pos, hop, danger: () => danger(), zoneOf,
      // 受け付けられないものは、司令塔が捨てずに待たせる。種類が違えば重ねて効く
      canAccept(side, tier) {
        if (s.phase !== 'play' || s.mode !== 'hop' || s.k >= s.nodes.length - 1) return false;
        if (side === 'help') return !(s.fever > 0) || (tier !== 1 && tier !== 4);
        if (s.fever > 0 || s.beat < s.ready || s.quake) return false; // 無敵の間に投げた妨害を、無駄にしない
        return !s[['mute', 'blind', 'rock', 'rush', 'rock', 'quake'][tier - 1]];
      },
      setSkill(v) { slipRate = Math.max(0, v); },
      setManual(on) { s.manual = on; if (s.mode === 'hop' && !s.pressed) plan(); },
      status: () => ({ step: Math.round(pos()), top, best: s.best, rest: top - Math.round(pos()), combo: s.combo, danger: danger(), left: Math.max(0, s.left), phase: s.phase, won: s.won }),
    };
  };
})();
