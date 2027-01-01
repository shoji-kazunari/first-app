/* 配信に映る画面。ゲームの絵の上に、キャラの顔・セリフ・進み具合を重ねる。
   コメント欄が重なりやすい下側には、文字を置かない。 */
(function () {
  'use strict';
  const LG = window.LiveGame;
  const W = 720; const H = 1280;
  const FONT = '"Mochiy Pop One", "Hiragino Maru Gothic ProN", "Yu Gothic", sans-serif';

  LG.createStage = function ({ canvas, bus, names }) {
    const ctx = canvas.getContext('2d');
    const toast = { text: '', side: 'help', age: 9 };
    bus.on('gift:applied', (g) => { toast.gift = g; toast.age = 0; });

    function resize() {
      const scale = Math.min(2, (canvas.clientWidth * (window.devicePixelRatio || 1)) / W) || 1;
      canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
    }
    function wrap(text, width) {
      const lines = ['']; // 文字ごとに折り返し、行頭に句読点を置かない
      for (const ch of text) {
        const cur = lines[lines.length - 1];
        if (ctx.measureText(cur + ch).width > width && !'、。！？…ー〜'.includes(ch)) lines.push(ch); else lines[lines.length - 1] += ch;
      }
      return lines;
    }
    function outlined(text, x, y, fill) {
      ctx.lineJoin = 'round'; ctx.lineWidth = 8; ctx.strokeStyle = '#2b1230'; ctx.strokeText(text, x, y); ctx.fillStyle = fill; ctx.fillText(text, x, y);
    }

    function draw(t, dt, game, brain, effects) {
      const scale = canvas.width / W;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      game.draw(ctx, { W, H, t, expr: brain.expr, font: FONT });
      const st = game.status();
      // 進み具合
      ctx.textAlign = 'left'; ctx.font = `30px ${FONT}`;
      outlined(`${st.step}段 / ${st.top}段`, 30, 62, '#fff');
      ctx.textAlign = 'right';
      outlined(`残り ${Math.floor(st.left / 60)}:${String(Math.floor(st.left % 60)).padStart(2, '0')}`, W - 30, 62, st.left < 60 ? '#ffd76a' : '#fff');
      ctx.fillStyle = '#2b1230'; ctx.beginPath(); ctx.roundRect(30, 80, W - 60, 20, 10); ctx.fill();
      ctx.fillStyle = '#ffd76a'; ctx.beginPath(); ctx.roundRect(34, 84, Math.max(12, (W - 68) * (st.step / st.top)), 12, 6); ctx.fill();
      // 顔
      const px = 30; const py = 122; const ps = 250;
      ctx.save(); ctx.beginPath(); ctx.roundRect(px, py, ps, ps, 28); ctx.fillStyle = '#54c7bd'; ctx.fill(); ctx.clip();
      ctx.fillStyle = '#7fdcd0'; for (let i = -2; i < 6; i++) { ctx.beginPath(); ctx.moveTo(px + i * 70, py + ps); ctx.lineTo(px + i * 70 + 130, py); ctx.lineTo(px + i * 70 + 165, py); ctx.lineTo(px + i * 70 + 35, py + ps); ctx.fill(); }
      LG.drawBust(ctx, px + ps / 2, py + 138, 185, brain.expr, t, brain.talking);
      ctx.restore();
      ctx.lineWidth = 7; ctx.strokeStyle = '#2b1230'; ctx.beginPath(); ctx.roundRect(px, py, ps, ps, 28); ctx.stroke();
      ctx.font = `24px ${FONT}`; ctx.textAlign = 'center'; outlined(names.me, px + ps / 2, py + ps - 14, '#fff');
      // セリフ
      if (brain.visible) {
        ctx.font = `29px ${FONT}`;
        const lines = wrap(brain.text, 330).slice(0, 5);
        const h = lines.length * 42 + 42; const bx = 308; const by = py + 8;
        ctx.fillStyle = '#fff'; ctx.strokeStyle = '#2b1230'; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.roundRect(bx, by, W - bx - 28, h, 24); ctx.stroke(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(bx + 4, by + 34); ctx.lineTo(bx - 24, by + 54); ctx.lineTo(bx + 4, by + 62); ctx.stroke(); ctx.fill();
        ctx.fillRect(bx + 2, by + 32, 8, 32);
        ctx.fillStyle = '#2b1230'; ctx.textAlign = 'left';
        lines.forEach((l, i) => ctx.fillText(l, bx + 24, by + 51 + i * 42));
      }
      // ギフトのお知らせ
      toast.age += dt;
      if (toast.gift && toast.age < 3) {
        const g = toast.gift; const pop = Math.min(1, toast.age * 6);
        ctx.save(); ctx.translate(W / 2, 424); ctx.scale(pop, pop); ctx.font = `28px ${FONT}`;
        const text = `${g.name}さんの${effects[g.side][g.tier].label}！`; const w = Math.min(W - 40, ctx.measureText(text).width + 56);
        ctx.fillStyle = g.side === 'hinder' ? '#d81e4a' : '#0c7f78'; ctx.beginPath(); ctx.roundRect(-w / 2, -28, w, 56, 28); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(text, 0, 11, w - 40); ctx.restore();
      }
      if (st.phase === 'result') {
        ctx.textAlign = 'center'; ctx.font = `76px ${FONT}`; ctx.lineWidth = 14;
        outlined(st.won ? 'クリア！' : '時間切れ', W / 2, 570, st.won ? '#ffd76a' : '#fff');
        ctx.font = `32px ${FONT}`; outlined(`最高 ${st.best}段　すぐ次の回へ`, W / 2, 630, '#fff');
      }
    }
    return { draw, resize };
  };
})();
