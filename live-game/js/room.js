/* 配信画面の上側。キャラが自分の部屋でパソコンに向かっている「現実」の世界。
   どのゲームとも組める。ゲームから受け取るのは、拍 pulse（0〜1）、押した回数 taps、画面の光の色 glow だけ。 */
(function () {
  'use strict';
  const LG = window.LiveGame;
  const W = 720; const H = 290; const FPS = 30;

  LG.createRoom = function (canvas) {
    const ctx = canvas.getContext('2d');
    const front = new Image(); front.src = 'assets/room/front.webp';
    const layer = document.createElement('canvas'); const lc = layer.getContext('2d');
    let scale = 1; let wait = 0; let taps = 0; const down = [0, 0]; let mouth = 0;

    function draw(t, dt, o) {
      if (o.taps !== taps) { taps = o.taps; down[taps % 2] = 1; }
      wait += dt; if (wait < 1 / FPS - 0.004) return; // 部屋は毎秒30枚で十分。残りをゲームに回す
      const d = wait; wait = 0;
      down[0] = Math.max(0, down[0] - d * 9); down[1] = Math.max(0, down[1] - d * 9);
      mouth += (Math.min(1, o.level * 5) - mouth) * 0.6;
      lc.setTransform(scale, 0, 0, scale, 0, 0); lc.globalCompositeOperation = 'source-over'; lc.clearRect(0, 0, W, H);
      LG.drawBust(lc, 360, 116, 0.56, { expr: o.expr, t, mouth, nod: o.pulse, talking: o.talking });
      // 部屋の光をキャラに当てる。左からピンク、右から紫、手前から画面の光
      lc.globalCompositeOperation = 'source-atop';
      const side = lc.createLinearGradient(240, 0, 480, 0); side.addColorStop(0, 'rgba(255,40,130,.42)'); side.addColorStop(0.35, 'rgba(120,30,100,.08)'); side.addColorStop(0.68, 'rgba(70,20,120,.1)'); side.addColorStop(1, 'rgba(110,50,255,.5)');
      lc.fillStyle = side; lc.fillRect(0, 0, W, H);
      const low = lc.createRadialGradient(360, 300, 20, 360, 300, 190); low.addColorStop(0, o.glow); low.addColorStop(1, 'rgba(0,0,0,0)');
      lc.globalAlpha = 0.28 + o.pulse * 0.2; lc.fillStyle = low; lc.fillRect(0, 0, W, H); lc.globalAlpha = 1;
      ctx.setTransform(scale, 0, 0, scale, 0, 0); ctx.clearRect(0, 0, W, H);
      ctx.drawImage(layer, 0, 0, W, H);
      if (front.complete && front.naturalWidth) ctx.drawImage(front, 0, 0, W, H);
      LG.drawHands(ctx, 360, 262, 0.62, down);
    }
    return { draw, resize(ratio) { scale = Math.min(1.5, (canvas.clientWidth * ratio) / W) || 1; canvas.width = layer.width = Math.round(W * scale); canvas.height = layer.height = Math.round(H * scale); wait = 1; } };
  };
})();
