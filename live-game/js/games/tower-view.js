/* 塔登りの絵。tower.js の状態を読むだけで、書き換えない。 */
(function () {
  'use strict';
  const LG = window.LiveGame;
  const mix = (a, b, k) => 'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',') + ')';
  const DUSK = [[255, 150, 102], [214, 74, 98]];
  const NIGHT = [[196, 58, 110], [60, 22, 62]];

  LG.drawTower = function (ctx, s, view) {
    const { W, H, t, expr, font } = view;
    const p = s.p;
    const sy = (y) => H * 0.64 - (y - s.camY);
    const k = Math.min(1, s.camY / (s.top * s.STEP));
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, mix(DUSK[1], NIGHT[1], k)); sky.addColorStop(1, mix(DUSK[0], NIGHT[0], k));
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    // 月と、遠くの尖塔
    ctx.fillStyle = '#ffe2b0'; ctx.beginPath(); ctx.arc(560, 430 + k * 200, 84, 0, 7); ctx.fill();
    for (let layer = 0; layer < 2; layer++) {
      ctx.fillStyle = layer ? 'rgba(74,22,66,.55)' : 'rgba(150,44,88,.5)';
      const base = H + 60 + s.camY * (layer ? 0.1 : 0.05);
      for (let i = 0; i < 7; i++) {
        const x = i * 120 - 20 + layer * 55; const h = 560 + ((i * 137 + layer * 71) % 260);
        ctx.beginPath(); ctx.moveTo(x, base); ctx.lineTo(x + 8, base - h); ctx.lineTo(x + 40, base - h - 110); ctx.lineTo(x + 72, base - h); ctx.lineTo(x + 80, base); ctx.fill();
      }
    }
    // 塔の奥の壁と左右の柱
    ctx.fillStyle = 'rgba(44,20,50,.22)'; ctx.fillRect(40, 0, W - 80, H);
    const off = ((s.camY % 70) + 70) % 70;
    for (const x of [0, W - 46]) {
      ctx.fillStyle = '#4a2c52'; ctx.fillRect(x, 0, 46, H);
      ctx.fillStyle = '#38203f';
      for (let y = -70 + off; y < H; y += 70) { ctx.fillRect(x, y, 46, 4); ctx.fillRect(x + (x ? 12 : 30), y, 4, 35); }
      ctx.fillStyle = '#6d4472'; ctx.fillRect(x ? x : 42, 0, 4, H);
    }
    // 窓
    for (let n = Math.floor((s.camY - 700) / 420); n < (s.camY + 1000) / 420; n++) {
      if (n < 0) continue;
      const x = n % 2 ? 210 : 510; const y = sy(n * 420 + 210);
      ctx.fillStyle = 'rgba(255,190,120,.3)'; ctx.beginPath(); ctx.moveTo(x - 30, y + 50); ctx.lineTo(x - 30, y); ctx.arc(x, y, 30, Math.PI, 0); ctx.lineTo(x + 30, y + 50); ctx.fill();
    }
    // 足場
    ctx.textAlign = 'center';
    s.plats.forEach((q, i) => {
      const y = sy(q.y);
      if (y < -60 || y > H + 60) return;
      const hole = p.mode === 'carry' && p.move.kind === 'drop' && p.y > q.y - 250 && p.y < q.y + 30 && i > p.move.to;
      if (hole) return;
      const x = q.x - q.w / 2;
      const goal = i === s.top;
      ctx.fillStyle = goal ? '#b87a1e' : q.floor ? '#2f6f78' : '#57406a'; ctx.beginPath(); ctx.roundRect(x, y, q.w, q.floor ? 34 : 22, 6); ctx.fill();
      ctx.fillStyle = goal ? '#ffd76a' : q.floor ? '#6fd0c8' : '#c9a4d4'; ctx.beginPath(); ctx.roundRect(x, y, q.w, 8, 4); ctx.fill();
      if (q.floor) { ctx.fillStyle = '#fff'; ctx.font = `20px ${font}`; ctx.fillText(goal ? 'ゴール' : i === 0 ? 'スタート' : `${i / s.per}階`, 110, y + 28); }
      if (goal) {
        ctx.fillStyle = '#ffd76a'; ctx.beginPath(); ctx.moveTo(300, y); ctx.lineTo(300, y - 120); ctx.arc(360, y - 120, 60, Math.PI, 0); ctx.lineTo(420, y); ctx.fill();
        ctx.fillStyle = '#fff6d8'; ctx.beginPath(); ctx.moveTo(314, y); ctx.lineTo(314, y - 118); ctx.arc(360, y - 118, 46, Math.PI, 0); ctx.lineTo(406, y); ctx.fill();
      }
    });
    if (s.wind) {
      ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      for (let i = 0; i < 12; i++) {
        const run = (t * 900 + i * 173) % (W + 300);
        const x = s.wind.dir > 0 ? run - 200 : W + 200 - run; const y = 470 + ((i * 61) % 620);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 60, y - 14, x + 130, y); ctx.stroke();
      }
    }
    // キャラ
    const x = p.x; const y = sy(p.y);
    const kind = p.mode === 'carry' ? p.move.kind : '';
    const pose = kind === 'fly' ? 'fly' : kind ? 'fall' : p.mode === 'air' ? (p.vy < -650 ? 'fall' : 'up') : 'stand';
    if (p.spring) { ctx.fillStyle = '#fff1a0'; ctx.beginPath(); ctx.ellipse(x, y + 2, 58, 12 + Math.sin(t * 12) * 3, 0, 0, 7); ctx.fill(); }
    ctx.save();
    if (p.mode === 'stand' && p.stun > 0) { ctx.translate(x, y); ctx.scale(1.12, 0.84); ctx.translate(-x, -y); }
    LG.drawBody(ctx, x, y, p.face, pose, expr, t);
    ctx.restore();
    for (let i = 0; i < p.shield; i++) {
      ctx.strokeStyle = '#8ff5ff'; ctx.lineWidth = 5; ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.ellipse(x, y - 68, 62 + i * 10, 84 + i * 10, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
    }
    if (s.rock) {
      const r = s.rock; const ry = Math.max(sy(r.y), 560);
      LG.drawPal(ctx, r.x, ry - 76, 84, t);
      ctx.save(); ctx.translate(r.x, ry); ctx.rotate(r.spin);
      ctx.fillStyle = '#4d4352'; ctx.beginPath(); [[-44, -12], [-20, -42], [22, -38], [46, -4], [30, 34], [-22, 40]].forEach((v) => ctx.lineTo(v[0], v[1])); ctx.fill();
      ctx.fillStyle = '#8b7f90'; ctx.beginPath(); [[-36, -12], [-16, -34], [18, -31], [4, -6]].forEach((v) => ctx.lineTo(v[0], v[1])); ctx.fill();
      ctx.restore();
    } else LG.drawPal(ctx, x - p.face * 92, y - 128, 50, t);
  };
})();
