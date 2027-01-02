/* 配信者キャラの見た目。分けた部品（assets/bust、作り方は tools/build-bust.py）を重ね、部品ごとに動かす。
   髪は頭の動きに遅れて揺れ、顔・髪・ヘッドホンは奥行きの差で少しずつずれて、横を向いたように見える。
   表情名は brain.js と共通。Live2D などに替えるときは createBust を同じ形で作り直す。 */
(function () {
  'use strict';
  const LG = window.LiveGame;
  const CX = 510; const PIVOT = [535, 780]; // 顔の中心と、首の付け根（元の絵の座標）
  const ZOOM = 0.27; const TOP = 12;        // 部屋に置く大きさと、上の余白

  const VS = `attribute vec2 p; varying vec2 uv; varying vec2 q0;
uniform vec4 at, src; uniform vec2 sheet, view; uniform vec4 head; uniform vec3 turn; uniform vec4 eye; uniform vec4 hair; uniform vec4 hair2; uniform vec3 body; uniform vec2 slant; uniform vec2 pivot;
void main(){
  vec2 q = at.xy + p * at.zw; uv = (src.xy + p * src.zw) / sheet; q0 = q;
  q = eye.xy + (q - eye.xy) * eye.zw; q.y += (q.x - slant.y) * slant.x;                     // 目や口の開き
  float t = clamp((q.y - hair2.x) / 560.0, 0.0, 1.0); t *= t; // 毛先ほど大きく揺れる
  float side = smoothstep(110.0, 210.0, abs(q.x - ${CX}.0)); float s = sign(q.x - ${CX}.0);
  q.x += t * mix(hair.x, s < 0.0 ? hair.y : hair.z, side) + t * s * side * hair.w; q.y += t * hair2.y * mix(0.35, 1.0, side);
  float r = (q.x - ${CX}.0) / 340.0; float dome = turn.z + 0.55 * (1.0 - min(1.0, r * r));
  vec2 h = q + turn.xy * dome - pivot; float c = cos(head.x), n = sin(head.x);
  h = vec2(h.x * c - h.y * n, h.x * n + h.y * c) + pivot + head.yz; q = mix(q, h, head.w);
  q = (q - vec2(${CX}.0, 900.0)) * body.z + vec2(${CX}.0, 900.0) + body.xy;
  vec2 v = vec2((q.x - ${CX}.0) * ${ZOOM} + view.x * 0.5, q.y * ${ZOOM} + ${TOP}.0);
  gl_Position = vec4(v.x / view.x * 2.0 - 1.0, 1.0 - v.y / view.y * 2.0, 0.0, 1.0); }`;
  const FS = `precision highp float; varying vec2 uv; varying vec2 q0; uniform sampler2D tex; uniform vec2 sheet; uniform vec4 irisAt, irisSrc; uniform vec3 look; uniform float alpha;
void main(){
  vec4 c = texture2D(tex, uv);
  if (look.z > 0.0) {                                       // 白目の中にだけ、瞳を描く
    vec2 m = irisAt.xy + irisAt.zw * 0.5 + look.xy; vec2 k = (q0 - m) / (irisAt.zw * look.z) + 0.5;
    if (k.x > 0.0 && k.x < 1.0 && k.y > 0.0 && k.y < 1.0) { vec4 i = texture2D(tex, (irisSrc.xy + k * irisSrc.zw) / sheet); c = i * c.a + c * (1.0 - i.a); }
  }
  gl_FragColor = c * alpha; }`;

  // 表情ごとの姿勢。open=目の開き browY/browR=眉 tilt=首の傾き y=沈み込み zoom=乗り出し yaw/pitch=顔の向き lift=髪の浮き
  const N = { open: 1, browY: 0, browR: 0, tilt: 0, y: 0, zoom: 1, yaw: 0, pitch: 0, iris: 1, lift: 0 };
  const POSE = {
    smug: { tilt: -0.07, pitch: -10 }, happy: { open: 0, browY: -10, y: -8, pitch: -8 }, shock: { open: 1.28, browY: -22, iris: 0.62, zoom: 1.06, y: -16, lift: -80 },
    angry: { open: 0.86, browY: 11, browR: 0.3, zoom: 1.1, pitch: 12 }, cry: { open: 0, browY: -6, browR: -0.3, y: 62, tilt: 0.12, pitch: 20 },
    blush: { open: 0.86, browY: -6, browR: -0.2, yaw: 20, tilt: 0.07, pitch: 6 }, dizzy: { open: 0.55, browR: -0.25, y: 20, tilt: 0.05 },
  };

  LG.createBust = function (W, H) {
    const canvas = document.createElement('canvas'); const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    const none = { canvas, draw() {}, resize() {} }; if (!gl) return none;
    const shader = (type, text) => { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); return s; };
    const prog = gl.createProgram(); gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS)); gl.bindAttribLocation(prog, 0, 'p'); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) console.error(gl.getProgramInfoLog(prog)); gl.useProgram(prog);
    const u = {}; for (const n of ['at', 'src', 'sheet', 'view', 'head', 'turn', 'eye', 'hair', 'hair2', 'body', 'pivot', 'slant', 'irisAt', 'irisSrc', 'look', 'alpha']) u[n] = gl.getUniformLocation(prog, n);
    const GX = 14; const GY = 14; const v = []; const ix = [];
    for (let y = 0; y <= GY; y++) for (let x = 0; x <= GX; x++) v.push(x / GX, y / GY);
    for (let y = 0; y < GY; y++) for (let x = 0; x < GX; x++) { const a = y * (GX + 1) + x; ix.push(a, a + 1, a + GX + 1, a + 1, a + GX + 2, a + GX + 1); }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniform2f(u.view, W, H); gl.uniform2f(u.pivot, ...PIVOT);

    let parts = null; let anchor = [0, 0]; // anchor: 全部の口に共通の基準点
    const img = new Image();
    Promise.all([fetch('assets/bust/parts.json').then((r) => r.json()), new Promise((ok, ng) => { img.onload = ok; img.onerror = ng; img.src = 'assets/bust/parts.webp'; })]).then(([j]) => {
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, x);
      gl.uniform2f(u.sheet, ...j.size); anchor = j.mouth; parts = j.parts;
    }).catch((e) => console.error('キャラの絵を読み込めませんでした', e));

    // ばね。目標へ、少し行きすぎながら追いつく
    const spring = (k, c) => ({ x: 0, v: 0, step(to, dt) { this.v += ((to - this.x) * k - this.v * c) * dt; this.x += this.v * dt; return this.x; } });
    const pose = Object.assign({}, N); const sp = { tilt: spring(70, 11), y: spring(90, 11), zoom: spring(110, 13), yaw: spring(45, 11), pitch: spring(60, 12) }; sp.zoom.x = 1;
    const hb = spring(75, 5), hl = spring(38, 3.4), hr = spring(34, 3.1), hk = spring(28, 3.6), lift = spring(40, 4.5), eyeX = spring(160, 24), eyeY = spring(160, 24), hand = spring(260, 22);
    let blink = 2; let glance = 1; const gaze = [0, 0];

    function draw(dt, o) {
      if (!parts) return;
      const { t, expr } = o; dt = Math.min(dt, 0.05); const want = Object.assign({}, N, POSE[expr]);
      for (const k of ['open', 'browY', 'browR', 'iris']) pose[k] += (want[k] - pose[k]) * Math.min(1, dt * 16);
      if ((blink -= dt) < -0.16) blink = 1.6 + Math.random() * 3.5;
      // ふだんは画面のあちこちを見る。煽って喋るときは、視聴者のほうを見る
      if ((glance -= dt) < 0) { glance = 0.7 + Math.random() * 1.8; const cam = (expr === 'smug' && o.talking) || Math.random() < 0.25; gaze[0] = cam ? 0 : (Math.random() - 0.5) * 24; gaze[1] = cam ? 0 : 3 + Math.random() * 6; }
      const gx = eyeX.step(expr === 'blush' ? 15 : gaze[0], dt), gy = eyeY.step(gaze[1], dt);
      const talk = o.talking ? o.mouth : 0; const shake = expr === 'shock' || (expr === 'angry' && o.talking) ? 1 : 0;
      const spin = expr === 'dizzy' ? 1 : 0;
      const tilt = sp.tilt.step(want.tilt + Math.sin(t * 0.9) * 0.028 + Math.sin(t * 2.3) * 0.01 + spin * Math.sin(t * 5) * 0.08 + (expr === 'happy' ? Math.sin(t * 9) * 0.05 : 0), dt);
      const y = sp.y.step(want.y + Math.sin(t * 1.7) * 3 + o.nod * 20 - talk * 7, dt);
      const yaw = sp.yaw.step(want.yaw + gx * 0.7 + Math.sin(t * 0.63) * 9, dt), pitch = sp.pitch.step(want.pitch + gy * 0.6 + o.nod * 9, dt); const zoom = sp.zoom.step(want.zoom + talk * 0.008, dt);
      // 髪は、頭が動いた向きと逆に残り、傾くと真下へ垂れようとする
      const push = -(sp.yaw.v * 0.42 + sp.tilt.v * -230) - tilt * -330; const drop = -sp.y.v * 0.32;
      hb.step(push * 0.35 + Math.sin(t * 1.5) * 3, dt); hl.step(push + Math.sin(t * 1.25) * 7, dt); hr.step(push + Math.sin(t * 1.25 + 0.7) * 7, dt); hk.step(push * 0.8 + Math.sin(t * 1.1 + 1.4) * 6, dt); lift.step(want.lift + drop, dt);
      const sx = shake * Math.sin(t * 61) * 4; const breath = Math.sin(t * 1.7) * 2.2;

      gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform3f(u.body, sx, 0, zoom); gl.uniform4f(u.head, tilt, 0, y, 1);
      function part(name, depth, f = {}) {
        const p = parts[name]; const at = f.at ? [...f.at, p.at[2], p.at[3]] : p.at; gl.uniform4f(u.at, ...at); gl.uniform4f(u.src, ...p.src); gl.uniform3f(u.turn, yaw, pitch, depth); gl.uniform4f(u.eye, ...(f.eye || [0, 0, 1, 1]));
        gl.uniform2f(u.slant, ...(f.slant || [0, 0])); gl.uniform4f(u.hair, ...(f.hair || [0, 0, 0, 0])); gl.uniform4f(u.hair2, f.root || 0, f.hair ? lift.x : 0, 0, 0); gl.uniform1f(u.alpha, f.alpha == null ? 1 : f.alpha);
        if (f.iris) { const q = parts[f.iris]; gl.uniform4f(u.irisAt, ...q.at); gl.uniform4f(u.irisSrc, ...q.src); gl.uniform3f(u.look, gx, gy, pose.iris); } else gl.uniform3f(u.look, 0, 0, 0);
        gl.drawElements(gl.TRIANGLES, ix.length, gl.UNSIGNED_SHORT, 0);
      }
      const spread = -lift.x * 0.55;
      part('hairBack', -0.55, { hair: [hk.x * 0.5, hk.x, hk.x, spread * 0.8], root: 260 });
      part('face', 0.36);
      if (expr === 'blush' || expr === 'happy') { part('blush', 0.35, { at: [352, 528] }); part('blush', 0.35, { at: [598, 528] }); }
      const open = blink < 0 ? Math.min(pose.open, Math.abs(blink + 0.08) / 0.08) : pose.open;
      const lashes = [];
      for (const d of ['L', 'R']) {
        const w = parts['white' + d].at, l = parts['lash' + d].at, b = parts['brow' + d].at; const k = d === 'L' ? 1 : -1;
        const low = w[1] + w[3] - 5; const high = w[1] + 9;
        part('brow' + d, 0.4, { at: [b[0], b[1] + pose.browY], eye: [0, b[1] + b[3] / 2 + pose.browY, 1, 1 + Math.abs(pose.browR)], slant: [k * pose.browR, b[0] + b[2] / 2] });
        if (open > 0.3) {
          part('white' + d, 0.42, { eye: [0, low, 1, open], iris: 'iris' + d }); part('rim' + d, 0.42, { eye: [0, low, 1, open] });
          // 上まつげは、まぶたと一緒に上下する
          lashes.push(() => part('lash' + d, 0.42, { at: [l[0], l[1] + (low - high) * (1 - open)], eye: [0, l[1] + l[3] / 2, 1, 0.75 + Math.min(open, 1) * 0.25] }));
        } else lashes.push(() => part((expr === 'happy' ? 'smile' : 'shut') + d, 0.42));
      }
      if (expr === 'cry') for (const [x, k] of [[386, 0], [640, 0.5]]) { const f = (t * 0.9 + k) % 1; part('tear', 0.42, { at: [x, 514], alpha: 0.9 }); part('tear', 0.42, { at: [x + 3, 528 + f * 60], alpha: 1 - f }); }
      const m = o.talking ? o.mouth : 0; let mouth = m > 0.55 ? 'mouth3' : m > 0.26 ? 'mouth2' : m > 0.07 ? 'mouth1' : 'mouth0'; let my = 1;
      if (expr === 'shock') { mouth = m > 0.2 ? 'scream' : 'sob'; my = 0.8 + m * 0.35; }
      else if (expr === 'cry') { mouth = 'sob'; my = 0.7 + m * 0.6; }
      else if (expr === 'angry') { mouth = m > 0.4 ? 'scream' : 'grit'; my = mouth === 'grit' ? 1 + m * 0.3 : 0.7; }
      else if (expr === 'happy' && mouth !== 'mouth3') mouth = 'mouth2';
      part(mouth, 0.36, { eye: [...anchor, 1, my] }); // 奥行きは顔と同じ。違えると、顔を向けたときに口だけずれる
      // 体は首ほど動かさない
      // 手元は映らないので、押すたびに左右の肩を交互に動かして、操作しているように見せる
      gl.uniform4f(u.head, tilt * 0.14 + hand.step(o.tap * 0.03, dt), 0, y * 0.28 + breath + Math.abs(o.tap) * 3, 1);
      const still = (name) => { const p = parts[name]; gl.uniform2f(u.slant, 0, 0); gl.uniform4f(u.at, ...p.at); gl.uniform4f(u.src, ...p.src); gl.uniform3f(u.turn, yaw * 0.15, 0, 0); gl.uniform4f(u.eye, 0, 0, 1, 1); gl.uniform4f(u.hair, 0, 0, 0, 0); gl.uniform4f(u.hair2, 0, 0, 0, 0); gl.uniform1f(u.alpha, 1); gl.uniform3f(u.look, 0, 0, 0); gl.drawElements(gl.TRIANGLES, ix.length, gl.UNSIGNED_SHORT, 0); };
      still('body'); gl.uniform4f(u.head, tilt, 0, y, 1);
      part('hairFront', 0.5, { hair: [hb.x, hl.x, hr.x, spread], root: 250 });
      for (const f of lashes) f(); // まつげは、元の絵と同じく髪の上に出す
      part('headset', 0.5);
    }
    return { canvas, draw, resize(w, h) { canvas.width = w; canvas.height = h; } };
  };

  // 漫画っぽい印。怒りマーク、汗、ぐるぐる
  LG.drawMarks = function (ctx, expr, t) {
    ctx.save(); ctx.lineCap = 'round';
    if (expr === 'angry') { ctx.translate(478, 50); const k = 1 + Math.sin(t * 14) * 0.1; ctx.scale(k, k); ctx.strokeStyle = '#ff3355'; ctx.lineWidth = 5; for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(4, 15); ctx.quadraticCurveTo(5, 5, 15, 4); ctx.stroke(); } }
    if (expr === 'shock') { ctx.fillStyle = '#bfeaff'; for (let i = 0; i < 3; i++) { const f = (t * 1.6 + i / 3) % 1; ctx.globalAlpha = 1 - f; ctx.beginPath(); ctx.ellipse(464 + f * 34 + i * 5, 74 + i * 24 - f * 18, 4, 8, 0.9 + i * 0.3, 0, 7); ctx.fill(); } }
    if (expr === 'dizzy') { ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 3.5; for (let i = 0; i < 3; i++) { const a = t * 3 + i * 2.1; ctx.beginPath(); ctx.arc(360 + Math.cos(a) * 74, 20 + Math.sin(a) * 10, 5, 0, 5); ctx.stroke(); } }
    ctx.restore();
  };
})();
