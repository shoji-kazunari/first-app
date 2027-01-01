/* 配信に映る画面の文字まわり。上がキャラの部屋（ワイプ）、下がゲーム画面で、互いに重ならない。
   コメント欄が重なりやすい画面の下側には、大事な文字を置かない。 */
(function () {
  'use strict';
  const LG = window.LiveGame;
  const W = 720; const CAM_H = 290; const HUD_H = 990;
  const FONT = '"Mochiy Pop One", "Hiragino Maru Gothic ProN", "Yu Gothic", sans-serif';
  const INK = '#2b1230';
  const SIZE_COLOR = ['', '#fff3dc', '#ffd23f', '#ff6f98'];

  LG.createStage = function ({ cam, hud, bus, names }) {
    const a = cam.getContext('2d'); const b = hud.getContext('2d');
    const toast = { gift: null, age: 9 };
    const foes = new Map(); // この配信で落とした段数
    let loss = null;
    bus.on('gift:applied', (g) => { toast.gift = g; toast.age = 0; });
    bus.on('game', (e) => {
      if (e.type !== 'tumble') return;
      loss = { steps: e.steps, age: 0 };
      if (!e.user) return;
      const id = e.user.platform + ':' + e.user.userId; const m = foes.get(id) || { steps: 0 };
      m.name = e.user.name; m.steps += e.steps; foes.set(id, m);
    });

    function resize(ratio) {
      for (const [c, h] of [[cam, CAM_H], [hud, HUD_H]]) { const k = Math.min(2, (c.clientWidth * ratio) / W) || 1; c.width = Math.round(W * k); c.height = Math.round(h * k); }
    }
    function text(ctx, str, x, y, size, fill, align = 'left', max) {
      ctx.font = `${size}px ${FONT}`; ctx.textAlign = align; ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(6, size * 0.2); ctx.strokeStyle = INK;
      ctx.strokeText(str, x, y, max); ctx.fillStyle = fill; ctx.fillText(str, x, y, max);
    }
    const box = (ctx, x, y, w, h, r, fill) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); };

    function drawCam(t, game, brain) {
      const k = cam.width / W; a.setTransform(k, 0, 0, k, 0, 0);
      const s = game.state; const pulse = s.mute ? 0 : Math.pow(1 - (s.beat % 1), 2);
      // 部屋
      box(a, 0, 0, W, CAM_H, 0, '#2f8f95'); box(a, 0, 214, W, 80, 0, '#1f6670');
      box(a, 34, 34, 96, 120, 10, '#ffb27a'); box(a, 42, 42, 80, 104, 6, '#ff7f7a'); box(a, 79, 42, 6, 104, 0, '#ffb27a');
      a.fillStyle = '#ffe9b8'; a.beginPath(); a.arc(104, 72, 14, 0, 7); a.fill();
      // ゲーミングチェア
      box(a, 158, 44, 184, 260, 44, '#1d1526'); box(a, 172, 58, 156, 240, 34, '#c8305f'); box(a, 196, 58, 108, 240, 26, '#2b1f38');
      LG.drawBust(a, 250, 146, 212, brain.expr, t, brain.talking, s.mode === 'hop' ? pulse : 0);
      // 机とマイク
      box(a, 0, 262, W, 40, 0, '#3b2440'); box(a, 0, 258, W, 8, 0, '#8a5a86');
      a.strokeStyle = '#15101c'; a.lineWidth = 9; a.lineCap = 'round'; a.beginPath(); a.moveTo(60, 262); a.lineTo(92, 206); a.lineTo(146, 214); a.stroke();
      box(a, 138, 192, 30, 46, 14, '#15101c'); box(a, 142, 206, 22, 5, 2, brain.talking ? '#6dff9c' : '#6b5d75');
      text(a, names.me, 250, 282, 24, '#fff', 'center');
      // 落とした段数ランキング
      box(a, 424, 22, 272, 216, 20, '#1b3f4a');
      text(a, '落とした段数', 560, 62, 25, '#ffd23f', 'center');
      const rank = [...foes.values()].sort((p, q) => q.steps - p.steps).slice(0, 3);
      if (!rank.length) { a.font = `21px ${FONT}`; a.fillStyle = '#d5f2ee'; a.textAlign = 'center'; a.fillText('まだ誰もいない', 560, 140); a.fillText('最初の1人は誰？', 560, 172); }
      rank.forEach((m, i) => { const y = 108 + i * 48; a.font = `23px ${FONT}`; a.fillStyle = ['#ffd23f', '#e8eef2', '#f0a878'][i]; a.textAlign = 'left'; a.fillText(`${i + 1}`, 444, y); a.fillStyle = '#fff'; a.fillText(m.name, 474, y, 112); a.textAlign = 'right'; a.fillText(`${m.steps}段`, 680, y, 88); });
    }

    function drawHud(t, dt, game) {
      const k = hud.width / W; b.setTransform(k, 0, 0, k, 0, 0); b.clearRect(0, 0, W, HUD_H);
      const s = game.state; const st = game.status();
      // 音符の流れるレーン。丸が左の輪に重なったら押す
      box(b, 20, 18, W - 40, 88, 44, 'rgba(43,18,48,.82)');
      const hx = 92; const y = 62;
      if (s.mute) text(b, '♪ 音が消えた！', W / 2, 76, 36, '#ff8fa8', 'center');
      else {
        b.save(); b.beginPath(); b.roundRect(20, 18, W - 40, 88, 44); b.clip();
        let beat = s.T;
        for (let i = s.k; i < Math.min(s.nodes.length - 1, s.k + 14); i++) {
          const x = hx + (beat - s.beat) * 128; if (x > W) break;
          const n = s.nodes[i];
          if (s.mode === 'hop' && !(i === s.k && s.pressed)) {
            b.fillStyle = SIZE_COLOR[n.n]; b.beginPath(); b.arc(x, y, n.n === 1 ? 21 : 27, 0, 7); b.fill();
            b.fillStyle = INK; b.font = `${n.n === 1 ? 24 : 31}px ${FONT}`; b.textAlign = 'center'; b.fillText(n.n, x, y + (n.n === 1 ? 9 : 11));
          }
          beat += s.fever > 0 ? 0.5 : n.len;
        }
        b.restore();
        const flash = s.judge !== 'miss' && s.judgeAge < 0.12;
        b.lineWidth = 7; b.strokeStyle = flash ? '#6dff9c' : '#fff'; b.beginPath(); b.arc(hx, y, flash ? 38 : 33, 0, 7); b.stroke();
      }
      // 段数
      text(b, `${st.step}`, 30, 184, 64, '#fff'); const w = b.measureText(`${st.step}`).width; text(b, `/ ${st.top}段`, 44 + w, 184, 26, '#fff');
      text(b, `残り ${Math.floor(st.left / 60)}:${String(Math.floor(st.left % 60)).padStart(2, '0')}`, W - 30, 158, 26, st.left < 60 ? '#ffd23f' : '#fff', 'right');
      // 塔の全体図
      const gx = W - 44; const gy = 196; const gh = 500; box(b, gx, gy, 14, gh, 7, 'rgba(43,18,48,.75)');
      const gyAt = (v) => gy + gh - (gh - 8) * (v / st.top) - 4;
      box(b, gx + 3, gyAt(st.step), 8, gy + gh - gyAt(st.step) - 3, 4, '#4fdcc8'); b.fillStyle = '#ffd23f'; b.fillRect(gx - 8, gyAt(st.best) - 2, 30, 4);
      b.fillStyle = '#4fdcc8'; b.strokeStyle = INK; b.lineWidth = 5; b.beginPath(); b.arc(gx + 7, gyAt(st.step), 13, 0, 7); b.stroke(); b.fill();
      // いま落ちたら何段か。コンボが続くほど大きく、赤くなる
      if (s.mode === 'hop' && st.phase === 'play' && s.beat > s.ready) {
        const hot = Math.min(1, st.combo / 120); const size = 24 + hot * 14;
        text(b, `${st.combo} コンボ`, 30, 232, 30, '#ffd23f');
        text(b, `いま落ちたら 約−${st.danger}段`, 30, 282, size, hot > 0.3 ? '#ff7f9c' : '#fff');
      }
      if (s.fever > 0) text(b, 'フィーバー！', W / 2, 470, 62, `hsl(${(t * 300) % 360} 100% 70%)`, 'center');
      else if (s.mode === 'hop' && st.phase === 'play' && s.beat < s.ready) { const n = Math.ceil(s.ready - s.beat); text(b, n <= 3 ? String(n) : 'よーい', W / 2, 400, n <= 3 ? 110 : 60, '#fff', 'center'); }
      else if (s.judge && s.judge !== 'miss' && s.judgeAge < 0.35 && !s.mute) text(b, s.judge === 'perfect' ? 'ぴったり' : 'おしい', 30, 336, 28, s.judge === 'perfect' ? '#6dff9c' : '#fff');
      // 落下
      if (loss && (loss.age += dt) < 2.6) text(b, `−${loss.steps}段`, W / 2, 440, 60 + Math.min(60, loss.steps * 0.35), '#ff4f6f', 'center', 640);
      if (s.rock && !s.rock.passed && Math.sin(t * 16) > -0.3) text(b, s.rock.giant ? '巨大岩 接近！' : '岩 接近！', W / 2, 466, 54, '#ffd23f', 'center');
      toast.age += dt;
      if (toast.gift && toast.age < 3 && !(loss && loss.age < 2.6)) {
        const g = toast.gift; const pop = Math.min(1, toast.age * 6); const label = `${g.name}さんの${game.effects[g.side][g.tier].label}！`;
        b.save(); b.translate(W / 2, 372); b.scale(pop, pop); b.font = `30px ${FONT}`; const tw = Math.min(W - 120, b.measureText(label).width + 60);
        box(b, -tw / 2, -30, tw, 60, 30, g.side === 'hinder' ? '#d81e4a' : '#0c7f78'); b.fillStyle = '#fff'; b.textAlign = 'center'; b.fillText(label, 0, 11, tw - 40); b.restore();
      }
      if (st.phase === 'result') { text(b, st.won ? '登頂！' : '時間切れ', W / 2, 420, 100, st.won ? '#ffd23f' : '#fff', 'center'); text(b, `最高 ${st.best}段　最大 ${s.maxCombo}コンボ`, W / 2, 480, 30, '#fff', 'center'); }
    }
    return { resize, draw(t, dt, game, brain) { drawCam(t, game, brain); drawHud(t, dt, game); } };
  };
})();
