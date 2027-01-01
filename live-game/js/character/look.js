/* 配信者キャラの仮の見た目。3Dモデル（VRM）に替えるときは drawBust と drawHands だけ差し替える。
   表情名は brain.js と共通。mouth は口の開き 0〜1（声の大きさ）。 */
(function () {
  'use strict';
  const LG = window.LiveGame;
  const INK = '#2a1228';
  const path = (ctx, fill, fn) => { ctx.beginPath(); fn(ctx); ctx.fillStyle = fill; ctx.fill(); };
  const line = (ctx, color, w, fn) => { ctx.beginPath(); fn(ctx); ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke(); };
  const mirror = (ctx, fn) => { for (const d of [-1, 1]) { ctx.save(); ctx.scale(d, 1); fn(d); ctx.restore(); } };
  const grad = (ctx, x0, y0, x1, y1, ...c) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); c.forEach((v, i) => g.addColorStop(i / (c.length - 1), v)); return g; };
  const glow = (ctx, x, y, r, c) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); return g; };

  function backHair(ctx, sway) {
    path(ctx, grad(ctx, 0, -130, 0, 290, '#3b2145', '#2b1636', '#4b2456', '#a23a86'), (c) => {
      c.moveTo(-84, -60); c.bezierCurveTo(-112, -170, 112, -170, 84, -60);
      c.bezierCurveTo(118, 40, 104, 130, 128 + sway, 220); c.quadraticCurveTo(116, 272, 84 + sway, 286); c.quadraticCurveTo(70, 180, 40, 120);
      c.lineTo(-40, 120); c.quadraticCurveTo(-70, 180, -84 + sway, 286); c.quadraticCurveTo(-116, 272, -128 + sway, 220); c.bezierCurveTo(-104, 130, -118, 40, -84, -60);
    });
    for (const d of [-1, 1]) for (let i = 0; i < 4; i++) line(ctx, 'rgba(214,120,200,.28)', 2, (c) => { const x = d * (78 + i * 9); c.moveTo(x - d * 4, -20); c.bezierCurveTo(x + d * 8, 60, x - d * 6, 150, x + d * 6 + sway, 262 - i * 9); });
  }

  function body(ctx, breath) {
    // 首と胸もと
    path(ctx, grad(ctx, 0, 60, 0, 190, '#e8a898', '#fbd6c6', '#f6c8b6'), (c) => { c.moveTo(-23, 50); c.quadraticCurveTo(-22, 104, -40, 116); c.quadraticCurveTo(-90, 132, -120, 148); c.lineTo(-60, 250); c.lineTo(60, 250); c.lineTo(120, 148); c.quadraticCurveTo(90, 132, 40, 116); c.quadraticCurveTo(22, 104, 23, 50); });
    path(ctx, 'rgba(160,70,90,.38)', (c) => { c.moveTo(-23, 58); c.quadraticCurveTo(0, 104, 23, 58); c.quadraticCurveTo(26, 100, 0, 106); c.quadraticCurveTo(-26, 100, -23, 58); });
    line(ctx, 'rgba(190,110,110,.5)', 2.5, (c) => { c.moveTo(-12, 142); c.quadraticCurveTo(-44, 132, -74, 138); c.moveTo(12, 142); c.quadraticCurveTo(44, 132, 74, 138); });
    ctx.save(); ctx.translate(0, breath);
    // 黒いトップス
    path(ctx, grad(ctx, 0, 150, 0, 290, '#33233f', '#17101f'), (c) => { c.moveTo(-74, 148); c.quadraticCurveTo(-46, 196, 0, 192); c.quadraticCurveTo(46, 196, 74, 148); c.lineTo(104, 300); c.lineTo(-104, 300); });
    line(ctx, '#a64fc0', 3, (c) => { c.moveTo(-74, 150); c.quadraticCurveTo(-46, 198, 0, 194); c.quadraticCurveTo(46, 198, 74, 150); });
    // ざっくりしたカーディガン
    mirror(ctx, () => {
      path(ctx, grad(ctx, 60, 130, 180, 290, '#f4dbe6', '#dcb3cd', '#a77aa8'), (c) => { c.moveTo(58, 122); c.quadraticCurveTo(128, 128, 160, 172); c.quadraticCurveTo(196, 230, 204, 310); c.lineTo(86, 310); c.quadraticCurveTo(96, 210, 58, 122); });
      for (let i = 0; i < 7; i++) line(ctx, 'rgba(140,80,130,.22)', 3, (c) => { c.moveTo(78 + i * 15, 140 + i * 5); c.quadraticCurveTo(104 + i * 14, 210, 104 + i * 15, 310); });
      line(ctx, 'rgba(255,244,250,.75)', 9, (c) => { c.moveTo(60, 126); c.quadraticCurveTo(98, 212, 90, 310); });
    });
    ctx.restore();
    path(ctx, '#1b1222', (c) => { c.moveTo(-25, 84); c.quadraticCurveTo(0, 96, 25, 84); c.lineTo(25, 95); c.quadraticCurveTo(0, 107, -25, 95); });
    path(ctx, grad(ctx, -8, 96, 8, 120, '#ff8fb0', '#c8184c'), (c) => { c.moveTo(0, 99); c.lineTo(9, 109); c.lineTo(0, 124); c.lineTo(-9, 109); });
  }

  function eye(ctx, d, expr, t, gaze) {
    const blink = t % 3.9 < 0.11 || (t % 7.8 > 0.25 && t % 7.8 < 0.34);
    const arc = (y) => line(ctx, INK, 5.5, (c) => { c.moveTo(17, 4); c.quadraticCurveTo(35, y, 55, 1); });
    if (expr === 'happy') { arc(-22); return; }
    if (expr === 'dizzy') { line(ctx, INK, 5.5, (c) => { c.moveTo(22, -14); c.lineTo(48, -2); c.lineTo(22, 10); }); return; }
    if (blink) { arc(13); return; }
    const up = expr === 'shock' ? 27 : expr === 'smug' ? 15 : expr === 'angry' ? 17 : 21;
    const shape = (c) => { c.moveTo(15, 3); c.quadraticCurveTo(22, -up, 40, -up + 1); c.quadraticCurveTo(55, -up + 6, 56, 0); c.quadraticCurveTo(50, 16, 35, 16); c.quadraticCurveTo(22, 15, 15, 3); };
    path(ctx, '#fffafa', shape);
    ctx.save(); ctx.beginPath(); shape(ctx); ctx.clip();
    const r = expr === 'shock' ? 10 : 15; const gx = 36 + gaze[0] * d; const gy = -3 + gaze[1];
    path(ctx, grad(ctx, 0, gy - r, 0, gy + r * 1.2, '#4a0a2c', '#c41a58', '#ff8fb4'), (c) => c.ellipse(gx, gy, r, r * 1.22, 0, 0, 7));
    path(ctx, '#2a0618', (c) => c.ellipse(gx, gy, r * 0.42, r * 0.6, 0, 0, 7));
    path(ctx, '#fff', (c) => { c.ellipse(gx - 5 * d, gy - 7, 4.6, 5.4, 0, 0, 7); }); path(ctx, 'rgba(255,255,255,.8)', (c) => c.arc(gx + 5 * d, gy + 7, 2.4, 0, 7));
    path(ctx, 'rgba(70,20,60,.28)', (c) => c.rect(0, -40, 70, 40 - up + 9));
    ctx.restore();
    path(ctx, INK, (c) => { c.moveTo(12, 5); c.quadraticCurveTo(20, -up - 4, 40, -up - 4); c.quadraticCurveTo(56, -up + 1, 66, -12); c.quadraticCurveTo(62, -3, 57, 2); c.quadraticCurveTo(55, -up + 7, 40, -up + 3); c.quadraticCurveTo(24, -up + 4, 12, 5); });
    line(ctx, 'rgba(150,70,90,.55)', 2, (c) => { c.moveTo(20, -up - 6); c.quadraticCurveTo(38, -up - 14, 56, -up - 2); });
  }

  function head(ctx, expr, t, mouth, gaze) {
    const droop = expr === 'cry' || expr === 'dizzy'; const perk = expr === 'shock' || expr === 'angry';
    mirror(ctx, () => { ctx.save(); ctx.translate(70, -6); ctx.rotate(droop ? 0.4 : perk ? -0.2 : 0.05); path(ctx, grad(ctx, 0, 0, 50, -20, '#f4bfae', '#ffdccd'), (c) => { c.moveTo(-6, -14); c.quadraticCurveTo(30, -32, 54, -28); c.quadraticCurveTo(34, 10, -4, 17); }); path(ctx, 'rgba(200,100,110,.45)', (c) => { c.moveTo(4, -6); c.quadraticCurveTo(26, -20, 40, -20); c.quadraticCurveTo(24, 4, 4, 9); }); ctx.restore(); });
    const face = (c) => { c.moveTo(-71, -56); c.bezierCurveTo(-76, 4, -58, 44, -22, 70); c.quadraticCurveTo(0, 84, 22, 70); c.bezierCurveTo(58, 44, 76, 4, 71, -56); c.quadraticCurveTo(0, -130, -71, -56); };
    path(ctx, grad(ctx, 0, -70, 0, 84, '#ffe6da', '#ffe0d2', '#f7c6b6'), face);
    ctx.save(); ctx.beginPath(); face(ctx); ctx.clip();
    path(ctx, 'rgba(190,90,110,.25)', (c) => { c.moveTo(-80, -70); c.lineTo(80, -70); c.lineTo(80, -34); c.quadraticCurveTo(30, -12, 0, -32); c.quadraticCurveTo(-34, -10, -80, -30); });
    const red = { blush: 0.75, cry: 0.55, happy: 0.5 }[expr] || 0.26;
    mirror(ctx, () => { ctx.fillStyle = glow(ctx, 43, 28, 26, `rgba(255,90,110,${red})`); ctx.fillRect(10, 0, 66, 60); });
    ctx.restore();
    line(ctx, 'rgba(190,100,100,.7)', 2.5, (c) => { c.moveTo(-3, 30); c.quadraticCurveTo(1, 34, 4, 30); });
    ctx.lineCap = ctx.lineJoin = 'round';
    mirror(ctx, (d) => {
      eye(ctx, d, expr, t, gaze);
      line(ctx, '#3b2145', 4.5, (c) => {
        if (expr === 'angry') { c.moveTo(14, -27); c.quadraticCurveTo(34, -36, 56, -44); } else if (droop || expr === 'blush') { c.moveTo(16, -44); c.quadraticCurveTo(36, -44, 56, -32); }
        else if (expr === 'shock') { c.moveTo(18, -46); c.quadraticCurveTo(38, -56, 56, -46); } else { c.moveTo(16, d > 0 ? -38 : -33); c.quadraticCurveTo(38, d > 0 ? -50 : -42, 57, -36); }
      });
      if (expr === 'cry') path(ctx, grad(ctx, 0, 12, 0, 60, 'rgba(190,235,255,.9)', 'rgba(120,205,255,.95)'), (c) => { const y = 14 + ((t * 34) % 14); c.moveTo(42, y); c.quadraticCurveTo(56, y + 24, 44, y + 31); c.quadraticCurveTo(31, y + 24, 42, y); });
    });
    // 口
    const o = Math.min(1, mouth);
    if (o > 0.08 || expr === 'shock' || expr === 'happy') {
      const h = Math.max(o * 24, expr === 'shock' ? 12 : expr === 'happy' ? 10 : 3); const w = expr === 'shock' ? 12 : 17 - o * 3;
      const m = (c) => { c.moveTo(-w, 47); c.quadraticCurveTo(0, expr === 'shock' || expr === 'cry' ? 41 : 50, w, 47); c.quadraticCurveTo(w * 0.8, 47 + h, 0, 48 + h); c.quadraticCurveTo(-w * 0.8, 47 + h, -w, 47); };
      path(ctx, '#7c1c38', m); ctx.save(); ctx.beginPath(); m(ctx); ctx.clip();
      path(ctx, '#f0718a', (c) => c.ellipse(0, 51 + h, w * 0.8, h * 0.5, 0, 0, 7)); path(ctx, '#fff', (c) => { c.moveTo(7, 46); c.lineTo(14, 46); c.lineTo(10, 55); }); ctx.restore();
      line(ctx, 'rgba(120,30,60,.8)', 2.5, m);
    } else line(ctx, '#8c3450', 3.6, (c) => {
      if (expr === 'smug') { c.moveTo(-13, 50); c.quadraticCurveTo(6, 58, 19, 44); } else if (expr === 'blush') { c.moveTo(-11, 50); c.quadraticCurveTo(-5, 45, 0, 50); c.quadraticCurveTo(5, 55, 11, 50); } else { c.moveTo(-11, 54); c.quadraticCurveTo(0, 46, 11, 54); }
    });
    // 前髪と横髪
    const hair = grad(ctx, 0, -140, 0, 60, '#55306a', '#3b2145', '#2e1839');
    mirror(ctx, () => path(ctx, grad(ctx, 0, -60, 0, 170, '#3b2145', '#48264f', '#a23a86'), (c) => { c.moveTo(62, -70); c.bezierCurveTo(88, -20, 74, 50, 84, 110); c.quadraticCurveTo(84, 146, 72, 168); c.quadraticCurveTo(70, 110, 58, 60); c.quadraticCurveTo(64, 0, 50, -50); }));
    path(ctx, hair, (c) => { c.moveTo(-84, 14); c.bezierCurveTo(-108, -166, 108, -166, 84, 14); c.quadraticCurveTo(80, -26, 64, -52); c.quadraticCurveTo(58, -30, 42, -20); c.quadraticCurveTo(44, -44, 34, -64); c.quadraticCurveTo(22, -32, 4, -20); c.quadraticCurveTo(8, -46, -4, -66); c.quadraticCurveTo(-18, -34, -42, -22); c.quadraticCurveTo(-36, -44, -42, -58); c.quadraticCurveTo(-72, -32, -84, 14); });
    for (const [a, b, e] of [[-46, -62, -30], [-20, -30, -40], [8, 2, -34], [36, 40, -28], [58, 66, -30]]) line(ctx, 'rgba(25,10,35,.45)', 2, (c) => { c.moveTo(a * 0.5, -122); c.quadraticCurveTo(a * 1.05, -96, b, e); });
    ctx.save(); ctx.globalAlpha = 0.55; path(ctx, '#d79be0', (c) => { c.moveTo(-64, -74); c.quadraticCurveTo(0, -116, 64, -74); c.quadraticCurveTo(50, -84, 42, -76); c.quadraticCurveTo(30, -96, 18, -84); c.quadraticCurveTo(4, -100, -10, -84); c.quadraticCurveTo(-24, -96, -34, -78); c.quadraticCurveTo(-50, -86, -64, -74); }); ctx.restore();
    // 角
    mirror(ctx, () => { path(ctx, grad(ctx, 40, -100, 90, -190, '#1d0f20', '#5a2438', '#c76a78'), (c) => { c.moveTo(36, -108); c.bezierCurveTo(46, -146, 80, -150, 82, -184); c.bezierCurveTo(108, -146, 94, -104, 66, -88); }); for (let i = 0; i < 4; i++) line(ctx, 'rgba(255,200,200,.25)', 2, (c) => { c.moveTo(47 + i * 9, -116 - i * 13); c.quadraticCurveTo(64 + i * 8, -110 - i * 13, 80 + i * 5, -104 - i * 15); }); });
    // ヘッドセット
    line(ctx, '#201728', 13, (c) => c.arc(0, -36, 92, Math.PI + 0.2, -0.2)); line(ctx, 'rgba(255,255,255,.3)', 3, (c) => c.arc(0, -36, 95, Math.PI + 0.6, -1.2));
    mirror(ctx, () => { path(ctx, grad(ctx, 70, -50, 100, 20, '#3a2c44', '#16101c'), (c) => c.ellipse(86, -14, 17, 31, 0, 0, 7)); path(ctx, '#ff5f92', (c) => c.ellipse(92, -14, 7, 18, 0, 0, 7)); path(ctx, glow(ctx, 92, -14, 34, 'rgba(255,90,150,.55)'), (c) => c.arc(92, -14, 34, 0, 7)); });
  }

  function tail(ctx, expr, t) {
    const wag = Math.sin(t * (expr === 'blush' || expr === 'happy' ? 10 : 2.6)) * 14; // 口では強がっても、しっぽは喜ぶ
    const lift = expr === 'cry' || expr === 'dizzy' ? 40 : expr === 'angry' || expr === 'shock' ? -46 : 0; const x = 232 + wag; const y = 120 + lift;
    line(ctx, '#3b2145', 9, (c) => { c.moveTo(130, 290); c.bezierCurveTo(230, 300, 190, 190, x, y); });
    ctx.save(); ctx.translate(x, y); ctx.rotate(0.35 + wag / 50); path(ctx, grad(ctx, 0, -30, 0, 10, '#ff8fc4', '#9c2f8c'), (c) => { c.moveTo(0, -34); c.quadraticCurveTo(28, -6, 19, 9); c.quadraticCurveTo(0, 0, -19, 9); c.quadraticCurveTo(-28, -6, 0, -34); }); ctx.restore();
  }

  LG.drawBust = function (ctx, x, y, k, o) {
    const { expr, t, mouth, nod } = o;
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.lineCap = ctx.lineJoin = 'round';
    if (expr === 'shock') ctx.translate(Math.sin(t * 60) * 2, 0);
    tail(ctx, expr, t);
    const bob = Math.sin(t * 1.9) * 2 + nod * 9; const tilt = (expr === 'smug' ? 0.05 : expr === 'cry' ? -0.07 : 0) + Math.sin(t * 0.8) * 0.02;
    ctx.save(); ctx.translate(0, bob); backHair(ctx, Math.sin(t * 1.3) * 4); ctx.restore();
    body(ctx, Math.sin(t * 1.9) * 1.5);
    // ふだんは画面を見て、煽るときや喜ぶときはカメラを見る
    const gaze = expr === 'smug' && o.talking ? [0, 0] : [3 * Math.sin(t * 0.7), 4];
    ctx.translate(0, bob + (droopy(expr) ? 8 : 0)); ctx.rotate(tilt); head(ctx, expr, t, mouth, gaze);
    ctx.restore();
  };
  const droopy = (e) => e === 'cry' || e === 'dizzy';

  // キーボードの上の手。down は [左, 右] の押し込み 0〜1
  LG.drawHands = function (ctx, x, y, k, down) {
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.lineCap = 'round';
    mirror(ctx, (d) => {
      const p = down[d < 0 ? 0 : 1] * 5;
      path(ctx, grad(ctx, 60, -60, 130, 20, '#f4dbe6', '#c99bbd'), (c) => { c.moveTo(150, 50); c.quadraticCurveTo(150, -14, 104, -22); c.quadraticCurveTo(80, -18, 78, 4); c.lineTo(96, 50); });
      path(ctx, grad(ctx, 0, -20, 0, 20, '#ffe0d2', '#eeb3a2'), (c) => { c.moveTo(104, -18); c.quadraticCurveTo(60, -28, 48, -6 + p * 0.4); c.quadraticCurveTo(46, 12, 70, 14); c.quadraticCurveTo(100, 16, 104, -18); });
      for (let i = 0; i < 4; i++) { const fx = 48 + i * 12; const fy = 8 + (i === 1 ? p * 1.3 : 0) - Math.abs(i - 1.4) * 1.5; line(ctx, '#f6c5b5', 10, (c) => { c.moveTo(fx + 8, -4); c.lineTo(fx, fy + 4); }); path(ctx, '#d6447e', (c) => c.ellipse(fx - 0.5, fy + 7, 3.6, 3, 0, 0, 7)); }
    });
    ctx.restore();
  };
})();
