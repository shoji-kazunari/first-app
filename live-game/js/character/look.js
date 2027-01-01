/* キャラの仮の見た目。3Dモデル（VRM）に替えるときは、このファイルの2つの関数だけ差し替える。
   drawBust = 顔のアップ / drawBody = ゲームの中の全身。表情名は brain.js と共通。 */
(function () {
  'use strict';
  const LG = window.LiveGame;
  const C = {
    skin: '#ffe3d3', shade: '#f2b9a8', hair: '#3a1f4d', hairLit: '#6a3a80', horn: '#2a1526', hornLit: '#8d4a5d',
    dress: '#231428', trim: '#a03cc0', eye: '#d61f5c', line: '#2b1230', blush: '#ff7f8c', tear: '#7fd8ff',
  };
  const path = (ctx, fill, fn) => { ctx.beginPath(); fn(ctx); ctx.fillStyle = fill; ctx.fill(); };
  const mirror = (ctx, fn) => { for (const d of [-1, 1]) { ctx.save(); ctx.scale(d, 1); fn(d); ctx.restore(); } };

  // 体より先に描く
  function drawBackHair(ctx) {
    // 後ろ髪
    path(ctx, C.hair, (c) => { c.moveTo(-96, -40); c.bezierCurveTo(-130, -190, 130, -190, 96, -40); c.bezierCurveTo(140, 70, 118, 150, 84, 190); c.quadraticCurveTo(60, 130, 0, 130); c.quadraticCurveTo(-60, 130, -84, 190); c.bezierCurveTo(-118, 150, -140, 70, -96, -40); });
  }

  // 頭。原点はあごの少し上、横幅はおよそ ±100
  function drawHead(ctx, expr, t, talking) {
    const droop = expr === 'cry' || expr === 'dizzy';
    const perk = expr === 'shock' || expr === 'angry';
    // 耳
    mirror(ctx, () => { ctx.save(); ctx.translate(76, -20); ctx.rotate(droop ? 0.45 : perk ? -0.25 : 0); path(ctx, C.skin, (c) => { c.moveTo(-6, -14); c.quadraticCurveTo(40, -34, 62, -26); c.quadraticCurveTo(38, 14, -4, 18); }); path(ctx, C.shade, (c) => { c.moveTo(4, -6); c.quadraticCurveTo(30, -20, 46, -19); c.quadraticCurveTo(26, 6, 4, 9); }); ctx.restore(); });
    // 顔
    path(ctx, C.skin, (c) => { c.moveTo(-76, -60); c.bezierCurveTo(-82, 10, -52, 52, 0, 76); c.bezierCurveTo(52, 52, 82, 10, 76, -60); c.quadraticCurveTo(0, -130, -76, -60); });
    // ほお
    if (expr === 'blush' || expr === 'happy' || expr === 'cry') {
      ctx.globalAlpha = expr === 'blush' ? 0.75 : 0.4;
      mirror(ctx, () => path(ctx, C.blush, (c) => c.ellipse(46, 24, 17, 9, 0, 0, 7)));
      ctx.globalAlpha = 1;
    }
    // 目
    const blink = (t % 3.7) < 0.12;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = C.line;
    mirror(ctx, (d) => {
      ctx.lineWidth = 7;
      if (expr === 'happy' || (expr === 'cry' && blink)) {
        ctx.beginPath(); ctx.moveTo(18, 0); ctx.quadraticCurveTo(38, -24, 58, 0); ctx.stroke();
      } else if (expr === 'dizzy') {
        ctx.beginPath(); ctx.moveTo(24, -20); ctx.lineTo(52, -6); ctx.lineTo(24, 8); ctx.stroke();
      } else if (blink) {
        ctx.beginPath(); ctx.moveTo(18, 2); ctx.quadraticCurveTo(38, 12, 58, 0); ctx.stroke();
      } else {
        const h = expr === 'shock' ? 30 : expr === 'smug' || expr === 'angry' ? 20 : 25;
        path(ctx, '#fff', (c) => c.ellipse(38, -4, 20, h, 0, 0, 7));
        ctx.save(); ctx.beginPath(); ctx.ellipse(38, -4, 20, h, 0, 0, 7); ctx.clip();
        const r = expr === 'shock' ? 9 : 16;
        const look = expr === 'blush' ? 7 * d : 0;
        path(ctx, C.eye, (c) => c.ellipse(36 + look, 0, r, r * 1.25, 0, 0, 7));
        path(ctx, C.line, (c) => c.ellipse(36 + look, 0, r * 0.4, r * 0.8, 0, 0, 7));
        path(ctx, '#fff', (c) => c.arc(36 + look - 5 * d, -9, 5, 0, 7));
        ctx.restore();
        ctx.beginPath(); ctx.moveTo(17, -h + 8);
        if (expr === 'smug') ctx.quadraticCurveTo(40, -h - 4, 64, -h + 5); else ctx.quadraticCurveTo(38, -h - 12, 62, -h + 6);
        ctx.stroke();
      }
      // まゆ
      ctx.lineWidth = 6; ctx.strokeStyle = C.hair; ctx.beginPath();
      if (expr === 'angry') { ctx.moveTo(14, -32); ctx.lineTo(56, -52); }
      else if (droop || expr === 'blush') { ctx.moveTo(16, -52); ctx.lineTo(56, -38); }
      else if (expr === 'shock') { ctx.moveTo(18, -58); ctx.quadraticCurveTo(38, -70, 58, -56); }
      else { ctx.moveTo(18, -42); ctx.quadraticCurveTo(40, d > 0 ? -60 : -50, 60, -44); }
      ctx.stroke(); ctx.strokeStyle = C.line;
      if (expr === 'cry') path(ctx, C.tear, (c) => { const y = 14 + ((t * 40) % 12); c.moveTo(44, y); c.quadraticCurveTo(64, y + 34, 48, y + 42); c.quadraticCurveTo(30, y + 34, 44, y); });
    });
    // 口
    const open = talking ? 0.5 + 0.5 * Math.abs(Math.sin(t * 13)) : 0;
    ctx.lineWidth = 5;
    if (expr === 'shock' || expr === 'cry') {
      path(ctx, '#7a1f3a', (c) => c.ellipse(0, 46, 14 + 4 * open, 9 + 9 * open, 0, 0, 7));
    } else if (talking || expr === 'happy') {
      path(ctx, '#7a1f3a', (c) => { c.moveTo(-20, 38); c.quadraticCurveTo(0, 46, 20, 38); c.quadraticCurveTo(14, 48 + 18 * Math.max(open, expr === 'happy' ? 0.7 : 0), 0, 50 + 16 * Math.max(open, 0.3)); c.quadraticCurveTo(-14, 48, -20, 38); });
      path(ctx, '#fff', (c) => { c.moveTo(10, 41); c.lineTo(17, 39); c.lineTo(12, 51); });
    } else {
      ctx.beginPath();
      if (expr === 'smug') { ctx.moveTo(-16, 44); ctx.quadraticCurveTo(6, 54, 22, 36); }
      else if (expr === 'blush') { ctx.moveTo(-12, 44); ctx.quadraticCurveTo(-6, 38, 0, 44); ctx.quadraticCurveTo(6, 50, 12, 44); }
      else { ctx.moveTo(-14, 50); ctx.quadraticCurveTo(0, 38, 14, 50); }
      ctx.stroke();
    }
    // 前髪
    path(ctx, C.hair, (c) => { c.moveTo(-90, 24); c.bezierCurveTo(-118, -170, 118, -170, 90, 24); c.quadraticCurveTo(82, -30, 62, -60); c.quadraticCurveTo(54, -44, 34, -34); c.quadraticCurveTo(36, -56, 24, -76); c.quadraticCurveTo(2, -42, -34, -36); c.quadraticCurveTo(-28, -52, -32, -70); c.quadraticCurveTo(-76, -40, -90, 24); });
    ctx.lineWidth = 9; ctx.strokeStyle = C.hairLit; ctx.beginPath(); ctx.arc(0, -46, 66, -2.5, -1.35); ctx.stroke();
    // 角
    mirror(ctx, () => { path(ctx, C.horn, (c) => { c.moveTo(34, -112); c.bezierCurveTo(50, -160, 92, -160, 92, -196); c.bezierCurveTo(124, -150, 104, -104, 70, -90); }); path(ctx, C.hornLit, (c) => { c.moveTo(70, -128); c.quadraticCurveTo(96, -146, 96, -176); c.quadraticCurveTo(108, -140, 86, -116); }); });
  }

  function drawTail(ctx, expr, t, scale) {
    const speed = expr === 'blush' || expr === 'happy' ? 11 : 3; // 口では強がっても、しっぽは喜ぶ
    const wag = Math.sin(t * speed) * 16;
    const lift = expr === 'cry' || expr === 'dizzy' ? 46 : expr === 'angry' || expr === 'shock' ? -50 : 0;
    ctx.save(); ctx.scale(scale, scale);
    ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.strokeStyle = C.hair;
    const x = -78 + wag; const y = -38 + lift;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(-46, 34, -84, 10, x, y); ctx.stroke();
    ctx.translate(x, y); ctx.rotate(-0.4 + wag / 60);
    path(ctx, C.trim, (c) => { c.moveTo(0, -30); c.quadraticCurveTo(26, -6, 18, 8); c.quadraticCurveTo(0, 0, -18, 8); c.quadraticCurveTo(-26, -6, 0, -30); });
    ctx.restore();
  }

  LG.drawBust = function (ctx, x, y, size, expr, t, talking) {
    ctx.save(); ctx.translate(x, y); ctx.scale(size / 300, size / 300);
    if (expr === 'shock') ctx.translate(Math.sin(t * 60) * 3, 0);
    ctx.save(); ctx.translate(-70, 210); drawTail(ctx, expr, t, 1.15); ctx.restore();
    const bob = Math.sin(t * 2.2) * 3;
    ctx.save(); ctx.translate(0, bob); drawBackHair(ctx); ctx.restore();
    path(ctx, C.dress, (c) => { c.moveTo(-122, 260); c.bezierCurveTo(-130, 150, -70, 122, 0, 122); c.bezierCurveTo(70, 122, 130, 150, 122, 260); });
    path(ctx, C.skin, (c) => { c.moveTo(-64, 126); c.quadraticCurveTo(-26, 112, -24, 60); c.lineTo(24, 60); c.quadraticCurveTo(26, 112, 64, 126); c.quadraticCurveTo(0, 176, -64, 126); });
    path(ctx, C.shade, (c) => { c.moveTo(-24, 74); c.lineTo(24, 74); c.quadraticCurveTo(18, 100, -22, 92); });
    ctx.lineWidth = 8; ctx.strokeStyle = C.trim; ctx.beginPath(); ctx.moveTo(-70, 126); ctx.quadraticCurveTo(0, 182, 70, 126); ctx.stroke();
    path(ctx, C.dress, (c) => c.rect(-26, 92, 52, 13));
    path(ctx, C.eye, (c) => { c.moveTo(0, 96); c.lineTo(9, 108); c.lineTo(0, 124); c.lineTo(-9, 108); });
    ctx.translate(0, bob); ctx.rotate(expr === 'smug' ? 0.05 : expr === 'cry' ? -0.06 : 0);
    drawHead(ctx, expr, t, talking);
    ctx.restore();
  };

  // 足もとが原点。pose: stand / up / fall / fly
  LG.drawBody = function (ctx, x, y, face, pose, expr, t) {
    ctx.save(); ctx.translate(x, y); ctx.scale(face, 1);
    if (pose === 'fall') { ctx.translate(0, -60); ctx.rotate(t * 7); ctx.translate(0, 60); }
    else if (pose === 'up') ctx.rotate(0.12);
    const k = pose === 'up' ? 12 : 0;
    const limb = (color, w, pts) => { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke(); };
    ctx.save(); ctx.translate(-6, -52); drawTail(ctx, expr, t, 0.5); ctx.restore();
    if (pose === 'fly') {
      mirror(ctx, () => { const f = Math.sin(t * 18) * 14; path(ctx, '#fff2d8', (c) => { c.moveTo(4, -72); c.quadraticCurveTo(40, -120 + f, 86, -104 + f); c.quadraticCurveTo(66, -84 + f, 70, -70 + f); c.quadraticCurveTo(40, -66, 4, -62); }); });
    }
    ctx.save(); ctx.translate(0, -100); ctx.scale(0.27, 0.27); drawBackHair(ctx); ctx.restore();
    limb(C.dress, 11, [[-7, -42], [-9 - k, -22], [-8 - k, -4]]);
    limb(C.dress, 11, [[7, -42], [10 + k, -24 - k], [9, -4 - k]]);
    path(ctx, C.dress, (c) => { c.moveTo(-10, -84); c.lineTo(10, -84); c.quadraticCurveTo(9, -66, 24, -36); c.quadraticCurveTo(0, -28, -24, -36); c.quadraticCurveTo(-9, -66, -10, -84); });
    ctx.strokeStyle = C.trim; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-23, -38); ctx.quadraticCurveTo(0, -30, 23, -38); ctx.stroke();
    const arm = pose === 'up' || pose === 'fall' ? -104 : pose === 'fly' ? -76 : -50;
    limb(C.skin, 7, [[-11, -80], [-23, -66 + (arm + 50) / 2], [-27, arm]]);
    limb(C.skin, 7, [[11, -80], [23, -66 + (arm + 50) / 2], [27, arm]]);
    ctx.translate(0, -100); ctx.scale(0.27 * face, 0.27);
    drawHead(ctx, expr, t, false);
    ctx.restore();
  };

  // 相棒の謎生物
  LG.drawPal = function (ctx, x, y, size, t) {
    ctx.save(); ctx.translate(x, y + Math.sin(t * 6) * 4); ctx.scale(size / 100, size / 100);
    mirror(ctx, () => path(ctx, '#2a8f8a', (c) => { const f = Math.sin(t * 22) * 12; c.moveTo(34, -4); c.quadraticCurveTo(62, -40 + f, 82, -14 + f); c.quadraticCurveTo(66, 4, 36, 14); }));
    path(ctx, '#5fd3c4', (c) => { c.moveTo(-48, 22); c.bezierCurveTo(-58, -48, -18, -44, -6, -50); c.quadraticCurveTo(-4, -70, 14, -68); c.quadraticCurveTo(4, -58, 10, -50); c.bezierCurveTo(30, -44, 58, -40, 48, 22); c.bezierCurveTo(40, 50, -40, 50, -48, 22); });
    path(ctx, '#d9fff6', (c) => c.ellipse(0, 24, 28, 17, 0, 0, 7));
    path(ctx, '#15303a', (c) => { c.ellipse(-18, -8, 5, 7, 0, 0, 7); });
    path(ctx, '#15303a', (c) => { c.ellipse(18, -8, 5, 7, 0, 0, 7); });
    ctx.strokeStyle = '#15303a'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-8, 4); ctx.quadraticCurveTo(-4, 10, 0, 4); ctx.quadraticCurveTo(4, 10, 8, 4); ctx.stroke();
    ctx.restore();
  };
})();
