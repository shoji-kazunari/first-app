/* 螺旋の塔の絵（three.js）。spiral.js の状態を読むだけで、書き換えない。
   カメラがキャラを追って回るので、塔のほうが回って見える。 */
(function () {
  'use strict';
  const LG = window.LiveGame;
  const T = window.THREE;
  const ANG = (Math.PI * 2) / 26; // 1段ぶんの角度
  const RISE = 0.52;              // 1段ぶんの高さ
  const R = 6.5;
  const SKY = [0xff9e6d, 0xff5f86, 0x5b2a86, 0x0c1038].map((c) => new T.Color(c));
  // 1/2/3段ジャンプの印。流れる印・足場・ボタンで同じ形と色を使う（ボタンの色は style.css）
  LG.MARKS = [null,
    { color: '#ff6fc4', path: (g, x, y, r) => g.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7) },
    { color: '#f0333f', path: (g, x, y, r) => g.arc(x, y, r, 0, 7) },
    { color: '#12b886', path: (g, x, y, r) => { g.moveTo(x, y - r * 1.05); g.lineTo(x + r * 1.05, y + r * 0.75); g.lineTo(x - r * 1.05, y + r * 0.75); g.closePath(); } },
  ];
  const PAD = LG.MARKS.map((m) => new T.Color(m ? m.color : 0xffffff));
  const DIM = [0x9a6a8a, 0xb5688f, 0x6f5bb5, 0x4b62b8].map((c) => new T.Color(c));

  const GOLD = new T.Color(0xffd23f); const GREY = new T.Color(0x3c3844); const RED = new T.Color(0xb3122e);

  function wallTexture() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d');
    g.fillStyle = '#7d5a86'; g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 8; y++) for (let x = -1; x < 8; x++) {
      const l = 44 + ((x * 7 + y * 13) % 5) * 2; g.fillStyle = `hsl(292 20% ${l}%)`;
      g.fillRect(x * 64 + (y % 2) * 32 + 3, y * 64 + 3, 58, 58);
    }
    for (const [x, y] of [[110, 120], [366, 376]]) {
      g.fillStyle = '#3a2147'; g.beginPath(); g.arc(x, y, 40, Math.PI, 0); g.lineTo(x + 40, y + 74); g.lineTo(x - 40, y + 74); g.fill();
      g.fillStyle = '#ffd98a'; g.beginPath(); g.arc(x, y, 28, Math.PI, 0); g.lineTo(x + 28, y + 64); g.lineTo(x - 28, y + 64); g.fill();
      g.fillStyle = '#3a2147'; g.fillRect(x - 3, y - 30, 6, 96); g.fillRect(x - 30, y + 14, 60, 6);
    }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; return t;
  }
  function signTexture(text) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 192; const g = c.getContext('2d');
    g.fillStyle = '#2b1230'; g.beginPath(); g.roundRect(8, 8, 496, 176, 40); g.fill();
    g.lineWidth = 12; g.strokeStyle = '#ffd23f'; g.stroke();
    g.fillStyle = '#fff'; g.font = '110px "Mochiy Pop One","Yu Gothic",sans-serif'; g.textAlign = 'center'; g.fillText(text, 256, 136);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  }
  function markTexture(m) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.lineWidth = 17; g.lineJoin = 'round'; g.strokeStyle = '#fff'; m.path(g, 64, 66, 42); g.stroke();
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  }
  function makePal() {
    const mat = (c) => new T.MeshLambertMaterial({ color: c });
    const ball = (c, r, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new T.Mesh(new T.SphereGeometry(r, 24, 18), mat(c)); m.position.set(x, y, z); m.scale.set(sx, sy, sz); return m; };
    const g = new T.Group(); // 正面は +z、足もとが原点
    const body = ball(0x4fdcc8, 0.62, 0, 0.58, 0, 1.08, 0.94, 1); g.add(body);
    g.add(ball(0xe6fff9, 0.4, 0, 0.45, 0.31, 1, 0.8, 0.85));
    for (const d of [-1, 1]) {
      g.add(ball(0x15303a, 0.085, d * 0.22, 0.74, 0.55, 1, 1.35, 0.6), ball(0xffffff, 0.03, d * 0.22 + 0.03, 0.8, 0.61));
      g.add(ball(0xff9fb0, 0.085, d * 0.38, 0.58, 0.48, 1.2, 0.7, 0.5), ball(0x2aa898, 0.17, d * 0.25, 0.08, 0.1, 1, 0.6, 1.4));
      const wing = ball(0x2aa898, 0.3, d * 0.72, 0.68, -0.1, 1, 0.5, 0.25); wing.name = 'wing' + d; g.add(wing);
    }
    g.add(ball(0x4fdcc8, 0.13, 0, 1.2, 0), ball(0x4fdcc8, 0.09, 0.1, 1.34, 0));
    return g;
  }

  LG.createSpiralView = function (canvas, game) {
    const s = game.state;
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    const scene = new T.Scene(); scene.background = new T.Color(); scene.fog = new T.Fog(0xffffff, 22, 75);
    const cam = new T.PerspectiveCamera(50, 1, 0.1, 400);
    const sun = new T.DirectionalLight(0xfff0d8, 2.2); scene.add(new T.HemisphereLight(0xffffff, 0x70508a, 1.9), sun, sun.target);
    const at = (step, r = R, a = step * ANG) => { return new T.Vector3(Math.cos(a) * r, step * RISE, -Math.sin(a) * r); };

    const height = s.top * RISE;
    const tex = wallTexture(); tex.repeat.set(4, height / 8);
    const tower = new T.Mesh(new T.CylinderGeometry(4.5, 4.5, height + 30, 48, 1, true), new T.MeshLambertMaterial({ map: tex }));
    tower.position.y = height / 2 - 15; scene.add(tower);
    const cap = new T.Mesh(new T.CylinderGeometry(8.4, 4.5, 2, 48), new T.MeshLambertMaterial({ color: 0xffd23f })); cap.position.y = height - 1.1; scene.add(cap);
    const ground = new T.Mesh(new T.CylinderGeometry(26, 20, 4, 40), new T.MeshLambertMaterial({ color: 0xb8567e })); ground.position.y = -2.6; scene.add(ground);
    // 拍で光る輪
    const rings = [...Array(7)].map(() => { const m = new T.Mesh(new T.TorusGeometry(4.6, 0.1, 8, 64), new T.MeshBasicMaterial({ color: 0xffd23f })); m.rotation.x = Math.PI / 2; scene.add(m); return m; });
    for (let n = 100; n <= s.top; n += 100) {
      const m = new T.Sprite(new T.SpriteMaterial({ map: signTexture(n === s.top ? 'ゴール' : String(n)) })); m.scale.set(3.2, 1.2, 1);
      const p = at(n, 8.8); m.position.set(p.x, p.y + (n === s.top ? 4.5 : 3.2), p.z); scene.add(m);
    }
    // 遠くの浮き島と星
    const island = new T.InstancedMesh(new T.ConeGeometry(3, 5, 7), new T.MeshLambertMaterial({ color: 0xa7507c, flatShading: true }), 90);
    const o = new T.Object3D(); const hash = (i) => { const v = Math.sin(i * 127.1) * 43758.5; return v - Math.floor(v); };
    for (let i = 0; i < 90; i++) { const a = hash(i) * 6.28; const r = 32 + hash(i + 200) * 26; o.position.set(Math.cos(a) * r, i * (height / 86) - 6, Math.sin(a) * r); o.rotation.set(Math.PI, hash(i + 9) * 6, 0); o.scale.setScalar(0.6 + hash(i + 70) * 1.3); o.updateMatrix(); island.setMatrixAt(i, o.matrix); }
    scene.add(island);
    const sp = []; for (let i = 0; i < 900; i++) { const a = hash(i + 1000) * 6.28; const r = 90 + hash(i + 3000) * 60; sp.push(Math.cos(a) * r, height * 0.4 + hash(i + 5000) * height * 0.8, Math.sin(a) * r); }
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(sp, 3));
    const stars = new T.Points(sg, new T.PointsMaterial({ color: 0xffffff, size: 0.7, fog: false, transparent: true })); scene.add(stars);

    // 足場
    const pads = new T.InstancedMesh(new T.BoxGeometry(2.6, 0.34, 1.45), new T.MeshLambertMaterial({}), s.top + 1); pads.frustumCulled = false; scene.add(pads);
    const signs = [null, 1, 2, 3].map((n) => n && new T.MeshBasicMaterial({ map: markTexture(LG.MARKS[n]), transparent: true, depthWrite: false }));
    const marks = [...Array(7)].map(() => { const m = new T.Mesh(new T.PlaneGeometry(1.15, 1.7), signs[1]); m.rotation.order = 'YXZ'; scene.add(m); return m; });
    let built = null; let painted = ''; const range = [0, 0]; const col = new T.Color();
    function buildPads() {
      built = s.nodes; pads.count = s.nodes.length;
      s.nodes.forEach((n, i) => { const p = at(n.step, R - 0.2); o.position.set(p.x, p.y - 0.17, p.z); o.rotation.set(0, n.step * ANG, 0); o.scale.setScalar(1); o.updateMatrix(); pads.setMatrixAt(i, o.matrix); pads.setColorAt(i, DIM[game.zoneOf(n.step)]); });
      pads.instanceMatrix.needsUpdate = true; pads.instanceColor.clearUpdateRanges(); pads.instanceColor.needsUpdate = true; painted = ''; range[0] = range[1] = 0;
    }

    const pal = makePal(); const spin = new T.Group(); spin.add(pal); pal.position.y = 0; scene.add(spin);
    const shade = new T.Mesh(new T.CircleGeometry(0.6, 24), new T.MeshBasicMaterial({ color: 0x2b1230, transparent: true, opacity: 0.35 })); shade.rotation.x = -Math.PI / 2; scene.add(shade);
    // 応援で飛ぶときの道具。足もとが原点
    const gear = {}; const solid = (geo, color, x, y, z) => { const m = new T.Mesh(geo, new T.MeshLambertMaterial({ color, side: T.DoubleSide })); m.position.set(x, y, z); return m; };
    for (const k of ['spring', 'balloon', 'rocket', 'wings']) { gear[k] = new T.Group(); gear[k].visible = false; spin.add(gear[k]); }
    for (let i = 0; i < 4; i++) { const c = solid(new T.TorusGeometry(0.42, 0.07, 8, 20), 0xffd23f, 0, -0.12 - i * 0.2, 0); c.rotation.x = Math.PI / 2; gear.spring.add(c); }
    [[-0.6, 2.5, 0xff4f81], [0, 3, 0xffd23f], [0.6, 2.5, 0x6fb7ff]].forEach(([x, y, c]) => { const b = solid(new T.SphereGeometry(0.52, 20, 16), c, x, y, 0); b.scale.y = 1.18; const l = solid(new T.CylinderGeometry(0.015, 0.015, y - 1.2, 4), 0xffffff, x / 2, (y + 0.9) / 2, 0); l.rotation.z = -x * 0.5; gear.balloon.add(b, l); });
    gear.rocket.add(solid(new T.CylinderGeometry(0.55, 0.62, 1.5, 20), 0xffffff, 0, -0.75, 0)); { const f = solid(new T.ConeGeometry(0.42, 1.5, 16), 0xff8a1e, 0, -2.2, 0); f.rotation.x = Math.PI; f.name = 'flame'; gear.rocket.add(f); }
    for (let i = 0; i < 3; i++) { const a = (i * Math.PI * 2) / 3; const f = solid(new T.BoxGeometry(0.1, 0.8, 0.6), 0xff4f81, Math.sin(a) * 0.75, -1.15, Math.cos(a) * 0.75); f.rotation.y = a; gear.rocket.add(f); }
    for (const d of [-1, 1]) { // こうもりの翼
      const w = new T.Shape(); w.moveTo(0, 0); w.quadraticCurveTo(0.9, 1.7, 2.7, 1.5); w.quadraticCurveTo(2.3, 0.9, 2.3, 0.1); w.quadraticCurveTo(1.8, 0.5, 1.5, -0.35); w.quadraticCurveTo(1.0, 0.2, 0.6, -0.5); w.lineTo(0, 0);
      const m = solid(new T.ShapeGeometry(w), 0x8d2bd6, d * 0.4, 0.8, -0.35); m.material.emissive.set(0x6a1fc0); m.scale.set(d * 1.35, 1.35, 1); m.name = 'w' + d; gear.wings.add(m);
    }
    const rock = new T.Mesh(new T.DodecahedronGeometry(0.9, 0), new T.MeshLambertMaterial({ color: 0x6a5a68, flatShading: true })); scene.add(rock);
    // 破片と紙吹雪
    const bits = [...Array(50)].map(() => { const m = new T.Mesh(new T.BoxGeometry(0.22, 0.22, 0.22), new T.MeshBasicMaterial()); m.visible = false; m.v = new T.Vector3(); m.life = 0; scene.add(m); return m; });
    let bi = 0;
    function burst(p, n, colors, power) {
      for (let i = 0; i < n; i++) { const b = bits[bi++ % bits.length]; b.position.copy(p); b.v.set((Math.random() - 0.5) * power, Math.random() * power, (Math.random() - 0.5) * power); b.life = 0.9; b.visible = true; b.material.color.set(colors[i % colors.length]); }
    }

    let camStep = 0; let look = 0; let roll = 0; let shake = 0; let was = ''; let bursts = 0; let lastK = -1; let camA = 0; let fov = 50;
    const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    function draw(t, dt) {
      if (built !== s.nodes) buildPads();
      const step = game.pos(); const f = s.mode === 'hop' ? game.hop() : 0;
      const beatPulse = Math.pow(1 - (s.beat % 1), 2);
      // 足場の色。次の数個だけ、跳ぶ段数の色で光らせる。変わったときに、その周りだけ塗り直す
      const look2 = s.k + (s.blind ? 'b' : s.mute ? 'm' : '') + 'f' + s.fever;
      if (look2 !== painted) {
        painted = look2; const soon = s.mute || s.blind ? [] : game.ahead(9); const from = Math.max(0, s.k - 10); const to = Math.min(s.nodes.length, s.k + 36); const pc = pads.instanceColor; pc.clearUpdateRanges();
        for (const [a, b2, lit] of [[range[0], range[1], false], [from, to, true]]) {
          for (let i = a; i < b2; i++) {
            const n = s.nodes[i]; if (!n) break; const ahead = soon.findIndex((x) => x.k === i); col.copy(DIM[game.zoneOf(n.step)]);
            if (lit && ahead >= 0) { if (soon[ahead].n) col.lerp(PAD[n.n], 1 - ahead * 0.09); else col.copy(GOLD); }
            pads.setColorAt(i, col);
          }
          if (b2 > a) pc.addUpdateRange(a * 3, (b2 - a) * 3);
        }
        marks.forEach((m, i) => { // 次の7つの足場に、押す印を描く
          const n = soon[i] && s.nodes[soon[i].k]; m.visible = !!n && soon[i].n > 0; if (!m.visible) return;
          const q = at(n.step, R - 0.1); m.material = signs[n.n]; m.position.set(q.x, q.y + 0.02, q.z); m.rotation.set(-Math.PI / 2, n.step * ANG + Math.PI / 2, 0);
        });
        range[0] = from; range[1] = to; pc.needsUpdate = true;
      }

      // キャラ
      // 大きく飛ぶ・落ちるときは、目が回らないように、塔を回る量を2周までに抑える
      const move = s.mode === 'tumble' ? s.tumble : s.mode === 'fly' ? s.fly : null; let ang = step * ANG; let out = R;
      if (move && move.to !== move.from) {
        const d = move.to - move.from; const k = (step - move.from) / d; const size = Math.abs(d) % 26 + (Math.abs(d) >= 26 ? 26 : 0);
        ang = (move.from + Math.sign(d) * size * k) * ANG; if (Math.abs(d) >= 26) out = R + Math.min(1, Math.sin(k * Math.PI) * 3) * 1.1;
      }
      const p = at(step, out, ang); const size = s.k > s.from ? s.nodes[s.k].step - s.nodes[s.from].step : 0;
      const hopY = s.mode === 'hop' && f < 1 ? Math.sin(f * Math.PI) * (0.9 + Math.min(3.5, size) * 0.45) : 0;
      if (s.mode === 'tumble') {
        if (was !== 'tumble') { shake = 1; burst(p, 24, ['#ffffff', '#ffd23f', '#ff4f81'], 12); roll = 0; }
        roll += dt * 15; p.y += 0.5 + Math.abs(Math.sin(s.tumble.t * 9)) * 1.1;
      } else roll = 0;
      spin.position.set(p.x, p.y + hopY, p.z);
      spin.rotation.set(0, ang + Math.PI * (s.mode === 'hop' ? 0.72 : s.mode === 'fly' ? 0.58 : 1), 0); // 少しカメラ側へ顔を向ける
      pal.position.y = s.mode === 'tumble' ? -0.5 : 0;
      pal.rotation.x = s.mode === 'tumble' ? -roll : hopY ? 0.15 : 0;
      const squash = s.mode === 'hop' && (f > 0.9 || f < 0.08) ? 0.8 : hopY ? 1.1 : 1 - 0.08 * beatPulse;
      spin.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
      pal.children.forEach((c) => { if (c.name) c.rotation.z = Math.sin(t * 20) * 0.5 * (hopY ? 1 : 0.2); });
      shade.position.set(p.x, at(step).y + 0.03, p.z); shade.visible = s.mode === 'hop';
      const kind = s.mode === 'fly' ? s.fly.kind : '';
      for (const k in gear) gear[k].visible = k === kind;
      if (kind) {
        if (was !== 'fly') burst(p, 16, ['#ffd23f', '#4fdcc8', '#ffffff'], 9);
        gear.spring.scale.y = 0.6 + Math.abs(Math.sin(t * 14)) * 1.1; gear.balloon.rotation.z = Math.sin(t * 3) * 0.12; gear.rocket.getObjectByName('flame').scale.setScalar(0.8 + Math.random() * 0.5);
        gear.wings.children.forEach((w) => { w.rotation.y = (w.name === 'w1' ? -1 : 1) * Math.sin(t * 13) * 0.6; });
        if ((kind === 'rocket' || kind === 'wings') && Math.random() < 0.6) burst(new T.Vector3(p.x, p.y - 2, p.z), 2, kind === 'rocket' ? ['#ffb13f', '#ff6a2e', '#ffffff'] : ['#c77dff', '#ffd23f'], 5);
      }
      if (s.k !== lastK) { if (s.fever > 0) burst(p, s.feverBy.kind === 'dash' ? 2 : 3, ['#ffd23f', '#4fdcc8', '#ff4f81'], 7); lastK = s.k; }

      rock.visible = !!s.rock && s.rock.step > 0;
      if (s.rock) {
        const k = s.rock.giant ? 2.4 : 1.15; const q = at(s.rock.step, R + (s.rock.giant ? 0.6 : 0));
        rock.scale.setScalar(k); rock.position.set(q.x, q.y + 0.9 * k + Math.abs(Math.sin(s.rock.step * 0.8)) * 0.7, q.z); rock.rotation.set(t * 7, t * 3, 0);
      }
      if (s.quake) { shake = Math.max(shake, 1.1 - s.quake.t * 0.35); if (Math.random() < 0.5) burst(at(step + 6 + Math.random() * 8, 5.5), 2, ['#8a7a88', '#7d5a86', '#5a4a58'], 6); }
      if (s.burst !== bursts) { bursts = s.burst; shake = 1.6; burst(p, 40, ['#8a7a88', '#5a4a58', '#7d5a86'], 16); }
      if (s.phase === 'result' && s.won && Math.random() < 0.4) burst(new T.Vector3(p.x, p.y + 4, p.z), 4, ['#ffd23f', '#4fdcc8', '#ff4f81', '#ffffff'], 9);
      for (const b of bits) { if (!b.visible) continue; b.life -= dt; b.v.y -= 18 * dt; b.position.addScaledVector(b.v, dt); b.rotation.x += dt * 9; if (b.life <= 0) b.visible = false; }
      was = s.mode;

      // カメラ
      camStep += (step - camStep) * Math.min(1, dt * (move ? 7 : 4.5));
      camStep = Math.max(step - 1.5, Math.min(step + 1.5, camStep)); // 速く落ちても画面から出さない
      let turn = (ang - camA) % (Math.PI * 2); if (turn > Math.PI) turn -= Math.PI * 2; if (turn < -Math.PI) turn += Math.PI * 2;
      { const q = Math.min(1, dt * (move ? 12 : 4.5)); camA += turn * q; const l = (move ? 0.5 : 1.5) * ANG; const r = turn * (1 - q); if (Math.abs(r) > l) camA += r - Math.sign(r) * l; }
      look += ((s.rock && !s.rock.passed ? 1 : 0) - look) * Math.min(1, dt * 3);
      shake = Math.max(0, shake - dt * 1.6);
      const a = camA + 0.2; const y = camStep * RISE; const far = 20.5 + look * 3 - (calm ? 0 : beatPulse * 0.25);
      const j = calm ? 0 : (shake + (s.rush ? 0.12 : 0)) * 0.5;
      const wantFov = s.rush ? 60 : kind ? 56 : 50; if (Math.abs(wantFov - fov) > 0.05) { fov += (wantFov - fov) * Math.min(1, dt * 5); cam.fov = fov; cam.updateProjectionMatrix(); } // 速いときは広く見せる
      cam.position.set(Math.cos(a) * far + (Math.random() - 0.5) * j, y + 5 + look * 1.5 + (Math.random() - 0.5) * j, -Math.sin(a) * far);
      cam.lookAt(0, y + 2.9 + look * 1.2, 0);
      sun.position.set(Math.cos(a + 0.7) * 20, y + 22, -Math.sin(a + 0.7) * 20); sun.target.position.set(0, y, 0);

      const z = Math.min(2.999, (camStep / s.top) * 3.2); const zi = Math.floor(z);
      scene.background.copy(SKY[zi]).lerp(SKY[zi + 1], z - zi); if (s.mute) scene.background.lerp(GREY, 0.75); else if (s.rush || s.quake) scene.background.lerp(RED, 0.5);
      scene.fog.color.copy(scene.background); stars.material.opacity = Math.max(0, z - 1.2) / 1.5;
      const base = Math.round(y / 4);
      rings.forEach((m, i) => { const n = base - 3 + i; m.visible = n >= 0 && n * 4 < height; m.position.y = n * 4; m.scale.set(1, 1, s.mute ? 0.5 : 0.7 + beatPulse * 2.6); m.material.color.set(s.mute ? 0x5d5666 : n % 2 ? 0xffd23f : 0x4fdcc8); });
      renderer.render(scene, cam);
    }
    return {
      draw,
      resize(w, h, ratio) { renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); },
    };
  };
})();
