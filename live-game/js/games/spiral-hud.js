/* 螺旋の塔に重ねる文字。コメント欄が重なりやすい下側には、大事な文字を置かない。 */
(function () {
  'use strict';
  const LG = window.LiveGame;
  const W = 720; const H = 990;
  const FONT = '"Mochiy Pop One", "Hiragino Maru Gothic ProN", "Yu Gothic", sans-serif';
  const INK = '#2b1230';
  const SIZE_COLOR = ['', '#fff3dc', '#ffd23f', '#ff6f98'];

  LG.createSpiralHud = function (canvas, game, bus) {
    const b = canvas.getContext('2d'); const s = game.state;
    const toast = { gift: null, age: 9 }; const foes = new Map(); let loss = null; let scale = 1;
    let cache = new Map();
    bus.on('gift:applied', (g) => { toast.gift = g; toast.age = 0; });
    bus.on('game', (e) => {
      if (e.type !== 'tumble') return;
      loss = { steps: e.steps, age: 0 };
      if (!e.user) return;
      const id = e.user.platform + ':' + e.user.userId; const m = foes.get(id) || { steps: 0 };
      m.name = e.user.name; m.steps += e.steps; foes.set(id, m);
    });

    // ふち付き文字は描くのが重い。一度描いたら絵として使い回す
    function sprite(str, size, fill, edge) {
      const key = str + size + fill + edge; let c = cache.get(key);
      if (c) return c;
      if (cache.size > 160) cache = new Map();
      b.font = `${size}px ${FONT}`; const w = b.measureText(str).width; const pad = edge + 4;
      c = document.createElement('canvas'); c.w = w + pad * 2; c.h = size * 1.3 + pad * 2; c.pad = pad; c.textW = w;
      c.width = Math.ceil(c.w * scale); c.height = Math.ceil(c.h * scale);
      const g = c.getContext('2d'); g.scale(scale, scale); g.font = `${size}px ${FONT}`; g.lineJoin = 'round'; g.textBaseline = 'alphabetic';
      if (edge) { g.lineWidth = edge * 2; g.strokeStyle = INK; g.strokeText(str, pad, pad + size); }
      g.fillStyle = fill; g.fillText(str, pad, pad + size); cache.set(key, c); return c;
    }
    function text(str, x, y, size, fill, align = 'left', max = 0, edge = Math.max(3, size * 0.1)) {
      size = Math.round(size); const c = sprite(String(str), size, fill, edge); const k = max && c.textW > max ? max / c.textW : 1;
      const left = align === 'left' ? x : align === 'right' ? x - c.textW * k : x - (c.textW * k) / 2;
      b.drawImage(c, left - c.pad * k, y - size - c.pad, c.w * k, c.h); return c.textW * k;
    }
    const box = (x, y, w, h, r, fill) => { b.fillStyle = fill; b.beginPath(); b.roundRect(x, y, w, h, r); b.fill(); };

    function draw(t, dt) {
      b.setTransform(scale, 0, 0, scale, 0, 0); b.clearRect(0, 0, W, H);
      const st = game.status(); const playing = s.mode === 'hop' && st.phase === 'play';
      // 音符の流れるレーン。丸が左の輪に重なったら押す
      box(20, 18, W - 40, 88, 44, 'rgba(43,18,48,.82)');
      const hx = 92; const y = 62;
      if (s.mute) text('♪ 音が消えた！', W / 2, 76, 36, '#ff8fa8', 'center');
      else {
        let beat = s.T;
        for (let i = s.k; i < Math.min(s.nodes.length - 1, s.k + 14) && playing; i++) {
          const x = hx + (beat - s.beat) * 128; if (x > W - 52) break;
          const n = s.nodes[i];
          if (x > 46 && !(i === s.k && s.pressed)) { b.fillStyle = SIZE_COLOR[n.n]; b.beginPath(); b.arc(x, y, n.n === 1 ? 21 : 27, 0, 7); b.fill(); text(n.n, x, y + (n.n === 1 ? 9 : 11), n.n === 1 ? 24 : 31, INK, 'center', 0, 0); }
          beat += s.fever > 0 ? 0.5 : n.len;
        }
        const flash = s.judge !== 'miss' && s.judgeAge < 0.12;
        b.lineWidth = 7; b.strokeStyle = flash ? '#6dff9c' : '#fff'; b.beginPath(); b.arc(hx, y, flash ? 38 : 33, 0, 7); b.stroke();
      }
      const w = text(st.step, 30, 184, 64, '#fff'); text(`/ ${st.top}段`, 44 + w, 184, 26, '#fff');
      text(`残り ${Math.floor(st.left / 60)}:${String(Math.floor(st.left % 60)).padStart(2, '0')}`, W - 30, 158, 26, st.left < 60 ? '#ffd23f' : '#fff', 'right');
      // 塔の全体図
      const gx = W - 44; const gy = 330; const gh = 420; box(gx, gy, 14, gh, 7, 'rgba(43,18,48,.75)');
      const at = (v) => gy + gh - (gh - 8) * (v / st.top) - 4;
      box(gx + 3, at(st.step), 8, gy + gh - at(st.step) - 3, 4, '#4fdcc8'); b.fillStyle = '#ffd23f'; b.fillRect(gx - 8, at(st.best) - 2, 30, 4);
      b.fillStyle = '#4fdcc8'; b.strokeStyle = INK; b.lineWidth = 5; b.beginPath(); b.arc(gx + 7, at(st.step), 13, 0, 7); b.stroke(); b.fill();
      // 落とした段数ランキング
      const rank = [...foes.values()].sort((p, q) => q.steps - p.steps).slice(0, 3);
      box(W - 236, 174, 214, 44 + Math.max(1, rank.length) * 32, 16, 'rgba(43,18,48,.78)'); text('落とした段数', W - 129, 203, 20, '#ffd23f', 'center', 0, 0);
      if (!rank.length) text('最初は誰？', W - 129, 236, 19, '#fff', 'center', 0, 0);
      rank.forEach((m, i) => { text(m.name, W - 222, 236 + i * 32, 19, ['#ffe27a', '#fff', '#f5c4a4'][i], 'left', 104, 0); text(`${m.steps}段`, W - 36, 236 + i * 32, 19, '#fff', 'right', 82, 0); });
      // いま落ちたら何段か。コンボが続くほど大きく、赤くなる
      if (playing && s.beat > s.ready) { const hot = Math.min(1, st.combo / 120); text(`${st.combo} コンボ`, 30, 232, 30, '#ffd23f'); text(`いま落ちたら 約−${st.danger}段`, 30, 282, 24 + Math.round(hot * 4) * 2, hot > 0.3 ? '#ff7f9c' : '#fff'); }
      if (s.fever > 0) text('フィーバー！', W / 2, 470, 62, `hsl(${(Math.floor(t * 8) % 12) * 30} 100% 70%)`, 'center');
      else if (playing && s.beat < s.ready) { const n = Math.ceil(s.ready - s.beat); text(n <= 3 ? n : 'よーい', W / 2, 460, n <= 3 ? 110 : 60, '#fff', 'center'); }
      else if (s.judge && s.judge !== 'miss' && s.judgeAge < 0.35 && !s.mute) text(s.judge === 'perfect' ? 'ぴったり' : 'おしい', 30, 336, 28, s.judge === 'perfect' ? '#6dff9c' : '#fff');
      if (loss && (loss.age += dt) < 2.6) text(`−${loss.steps}段`, W / 2, 470, 60 + Math.min(60, loss.steps * 0.35), '#ff4f6f', 'center', 560);
      if (s.rock && !s.rock.passed && Math.sin(t * 16) > -0.3) text(s.rock.giant ? '巨大岩 接近！' : '岩 接近！', W / 2, 480, 54, '#ffd23f', 'center');
      toast.age += dt;
      if (toast.gift && toast.age < 3 && !(loss && loss.age < 2.6)) {
        const g = toast.gift; const label = `${g.name}さんの${game.effects[g.side][g.tier].label}！`; const tw = Math.min(W - 120, sprite(label, 30, '#fff', 0).textW + 60);
        b.save(); b.translate(W / 2, 384); const pop = Math.min(1, toast.age * 6); b.scale(pop, pop); box(-tw / 2, -30, tw, 60, 30, g.side === 'hinder' ? '#d81e4a' : '#0c7f78'); text(label, 0, 11, 30, '#fff', 'center', tw - 40, 0); b.restore();
      }
      if (st.phase === 'result') { text(st.won ? '登頂！' : '時間切れ', W / 2, 440, 100, st.won ? '#ffd23f' : '#fff', 'center'); text(`最高 ${st.best}段　最大 ${s.maxCombo}コンボ`, W / 2, 500, 30, '#fff', 'center'); }
    }
    if (document.fonts && document.fonts.ready) { const clear = () => { cache = new Map(); }; document.fonts.ready.then(clear); document.fonts.addEventListener('loadingdone', clear); }
    return { draw, resize(ratio) { scale = Math.min(1.5, (canvas.clientWidth * ratio) / W) || 1; canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale); cache = new Map(); } };
  };
})();
