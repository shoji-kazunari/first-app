/* カセット1本目: 塔登り。キャラの性格やセリフは知らず、「出来事」を emit するだけ。
   ゲームが必ず持つもの: title / effects / update / draw / canAccept / apply / setSkill / status
   出来事の種類（全ゲーム共通）:
     start, hindered, helped, blocked, fell, slip, checkpoint, nearGoal, win, timeup
   ここは計算だけ。絵は tower-view.js にある。 */
(function () {
  'use strict';
  const LG = window.LiveGame;
  const STEP = 105;
  const G = 1700;
  const APEX = 46;
  const EDGE = 8; // 足場の端の甘さ。着地と踏み外しで必ず同じ値を使う（ずれると端で滑り続ける）
  const WALL = { left: 70, right: 650 };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  LG.games.tower = function ({ config, emit, rng = Math.random }) {
    const per = config.stepsPerFloor;
    const top = config.floors * per;
    let missRate = config.missRate;
    const s = { plats: [], p: null, rock: null, wind: null, camY: 0, t: 0, top, per, STEP };
    const rand = (a, b) => a + rng() * (b - a);

    function reset() {
      s.plats = [];
      let x = 360;
      for (let i = 0; i <= top; i++) {
        if (i % per === 0) { s.plats.push({ x: 360, y: i * STEP, w: 620, floor: true }); continue; }
        const dir = x < 220 ? 1 : x > 500 ? -1 : rng() < 0.5 ? -1 : 1;
        x = clamp(x + dir * rand(110, 210), 130, 590);
        s.plats.push({ x, y: i * STEP, w: rand(96, 146), floor: false });
      }
      s.p = {
        x: 360, y: 0, vx: 0, vy: 0, mode: 'stand', idx: 0, best: 0, face: 1,
        think: 1.5, shield: 0, spring: false, stun: 0, move: null, cause: null, checkpoint: 0, near: false,
      };
      s.rock = null; s.wind = null; s.left = config.timeLimit; s.phase = 'play'; s.resultT = 0; s.won = false;
      s.camY = 0;
      emit('start', {});
    }

    const settle = (i) => {
      const p = s.p;
      const plat = s.plats[i];
      const drop = p.idx - i;
      const jumped = p.mode === 'air' && p.jumping;
      p.x = clamp(p.x, plat.x - plat.w / 2, plat.x + plat.w / 2);
      p.y = plat.y; p.vx = p.vy = 0; p.mode = 'stand'; p.idx = i; p.move = null; p.jumping = false;
      p.think = rand(0.35, 0.8);
      if (drop > 0) {
        p.stun = drop > 3 ? 1.1 : 0.5;
        emit('fell', { steps: drop, user: p.cause });
      } else if (drop === 0 && jumped) { p.stun = 0.35; emit('slip', {}); }
      p.cause = null;
      p.best = Math.max(p.best, i);
      if (i === top) { finish(true); return; }
      if (i % per === 0 && i > p.checkpoint) { p.checkpoint = i; emit('checkpoint', { no: i / per }); }
      if (i >= top - 8 && !p.near) { p.near = true; emit('nearGoal', {}); }
    };

    function finish(won) {
      s.phase = 'result'; s.won = won; s.resultT = 8; s.rock = s.wind = null;
      emit(won ? 'win' : 'timeup', { progress: s.p.best / top });
    }

    function jump() {
      const p = s.p;
      const sure = p.spring;
      const to = Math.min(top, p.idx + (sure ? 3 : 1));
      const plat = s.plats[to];
      const rise = plat.y - p.y + APEX;
      const half = plat.w / 2;
      let tx = plat.floor ? clamp(p.x + rand(-110, 110), WALL.left + 30, WALL.right - 30) : plat.x + rand(-half, half) * 0.35;
      let vy = Math.sqrt(2 * G * rise);
      const T = vy / G + Math.sqrt((2 * APEX) / G);
      if (!sure && p.idx > 0 && rng() < missRate) {
        const over = plat.x + (plat.x >= p.x ? 1 : -1) * (half + rand(28, 50));
        if (!plat.floor && over > WALL.left && over < WALL.right) tx = over; // 行きすぎ
        else vy *= 0.78; // 届かない
      }
      p.vx = (tx - p.x) / T; p.vy = vy; p.mode = 'air'; p.jumping = true; p.spring = false;
      p.face = p.vx >= 0 ? 1 : -1;
    }

    // 決まった段まで必ず運ぶ移動（岩・床抜け・羽）
    function carry(kind, to, dur, user) {
      const p = s.p;
      const plat = s.plats[to];
      const x = plat.floor ? clamp(p.x, WALL.left + 30, WALL.right - 30) : plat.x;
      p.mode = 'carry'; p.jumping = false; p.cause = user || null;
      p.move = { kind, to, x0: p.x, y0: p.y, x1: x, y1: plat.y, t: 0, dur };
    }

    const effects = {
      hinder: {
        1: { label: '突風', hint: 'よろけさせる', run(user) { s.wind = { t: 1.2, dir: rng() < 0.5 ? -1 : 1, v: rand(45, 110), user }; } },
        2: { label: '岩落とし', hint: '最大4段落とす', run(user) { s.rock = { x: s.p.x, y: s.p.y + 720, vy: 260, user, spin: 0 }; } },
        3: { label: '床抜け', hint: '15段落とす', run(user) { carry('drop', Math.max(0, s.p.idx - 15), 1.7, user); } },
      },
      help: {
        1: { label: '光る足場', hint: '3段飛ばし', run() { s.p.spring = true; s.p.think = Math.min(s.p.think, 0.5); } },
        2: { label: 'バリア', hint: '妨害を1回防ぐ', run() { s.p.shield = Math.min(3, s.p.shield + 1); } },
        3: { label: '羽', hint: '12段飛ぶ', run() { carry('fly', Math.min(top, s.p.idx + 12), 2.4); } },
      },
    };

    function apply(gift) {
      const fx = effects[gift.side][gift.tier];
      const info = { user: gift, tier: gift.tier, label: fx.label };
      if (gift.side === 'hinder') {
        // 岩はぶつかる瞬間に防ぐ。それ以外はその場で防ぐ
        if (s.p.shield > 0 && gift.tier !== 2) { s.p.shield--; emit('blocked', info); return; }
        emit('hindered', info);
      } else emit('helped', info);
      fx.run(gift);
    }

    function updateRock(dt) {
      const r = s.rock;
      const p = s.p;
      r.vy += 500 * dt; r.y -= r.vy * dt; r.spin += dt * 5;
      r.x += (p.x - r.x) * Math.min(1, dt * 9);
      if (r.y > p.y + 105) return;
      const user = r.user;
      s.rock = null;
      if (p.shield > 0) { p.shield--; emit('blocked', { user, tier: 2, label: effects.hinder[2].label }); return; }
      const to = Math.max(Math.floor(p.idx / per) * per, p.idx - 4);
      if (to < p.idx) carry('hit', to, 0.9, user);
      else { p.mode = 'air'; p.vx = p.vy = 0; p.jumping = false; p.stun = 1.4; emit('fell', { steps: 0, user }); }
    }

    function update(dt) {
      s.t += dt;
      const p = s.p;
      s.camY += (p.y - s.camY) * Math.min(1, dt * 5);
      if (s.phase === 'result') { if ((s.resultT -= dt) <= 0) reset(); return; }
      if (s.wind) {
        p.cause = s.wind.user;
        if (p.mode === 'stand') p.x += s.wind.dir * s.wind.v * dt;
        else if (p.mode === 'air') p.vx += s.wind.dir * s.wind.v * 3 * dt;
        if ((s.wind.t -= dt) <= 0) { s.wind = null; if (p.mode === 'stand') p.cause = null; }
      }
      if (s.rock) updateRock(dt);

      if (p.mode === 'stand') {
        const plat = s.plats[p.idx];
        p.x = clamp(p.x, WALL.left, WALL.right);
        if (Math.abs(p.x - plat.x) > plat.w / 2 + EDGE) { p.mode = 'air'; p.vx = Math.sign(p.x - plat.x) * 70; p.vy = 0; }
        else if (p.stun > 0) p.stun -= dt;
        else if (!s.wind && (p.think -= dt) <= 0) jump();
      } else if (p.mode === 'air') {
        const y0 = p.y;
        p.vy -= G * dt; p.y += p.vy * dt;
        p.x = clamp(p.x + p.vx * dt, WALL.left, WALL.right);
        if (p.vy < 0) {
          for (let i = Math.min(top, Math.ceil(y0 / STEP)); i >= 0; i--) {
            const q = s.plats[i];
            if (y0 >= q.y && p.y <= q.y && Math.abs(p.x - q.x) < q.w / 2 + EDGE) { settle(i); break; }
            if (q.y < p.y) break;
          }
        }
      } else if (p.mode === 'carry') {
        const m = p.move;
        m.t = Math.min(m.dur, m.t + dt);
        const k = m.t / m.dur;
        const e = m.kind === 'fly' ? k * k * (3 - 2 * k) : k * k;
        const hop = m.kind === 'hit' ? Math.sin(k * Math.PI) * 50 : 0;
        p.x = m.x0 + (m.x1 - m.x0) * e; p.y = m.y0 + (m.y1 - m.y0) * e + hop;
        if (k === 1) settle(m.to);
      }
      if (s.phase === 'play' && (s.left -= dt) <= 0) finish(false);
    }

    reset();
    return {
      title: '魔界帰りの塔',
      effects, update, apply, reset, state: s,
      canAccept: () => s.phase === 'play' && s.p.mode !== 'carry' && !s.rock && !s.wind,
      setSkill(v) { missRate = clamp(v, 0, 0.5); },
      status: () => ({ step: s.p.idx, top, best: s.p.best, left: Math.max(0, s.left), phase: s.phase, won: s.won }),
      draw: (ctx, view) => LG.drawTower(ctx, s, view),
    };
  };
})();
