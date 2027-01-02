/* 部品を組み立てて動かす。操作パネルもここ。 */
(function () {
  'use strict';
  const LG = window.LiveGame;
  const cfg = LG.config;
  const $ = (id) => document.getElementById(id);
  const fill = (s) => s.replace(/\{(\w+)\}/g, (m, k) => cfg.names[k] || m);

  let storage = { getItem: () => null, setItem() {} };
  try { storage = window.localStorage || storage; } catch (e) { /* 保存なしで続ける */ }

  const bus = LG.createBus();
  const memory = LG.createMemory(storage);
  const audio = LG.createAudio();
  const voice = LG.createVoice(audio);
  let game = null;
  const brain = LG.createBrain({ bus, lines: LG.lines, names: cfg.names, memory, voice, unknownName: cfg.voice.unknownName, getStatus: () => (game ? game.status() : {}) });
  game = LG.games[cfg.game]({ config: cfg[cfg.game], emit: (type, data) => bus.emit('game', Object.assign({ type }, data)) });
  const director = LG.createDirector({ bus, config: cfg.director, getGame: () => game });
  const source = LG.sources.test(director.receive);
  const room = LG.createRoom($('cam'));
  const hud = LG.createSpiralHud($('hud'), game, bus);
  const music = LG.createMusic(game, bus, audio);
  let view = null;
  try { view = LG.createSpiralView($('world'), game); } catch (e) { console.error(e); $('start').textContent = 'この端末では3Dを表示できません'; $('start').disabled = true; }

  document.querySelectorAll('[data-name]').forEach((el) => { el.textContent = fill(el.dataset.name); });
  for (const v of source.viewers) $('viewer').add(new Option(v + 'さん', v));
  for (const side of ['hinder', 'help']) {
    for (const tier of [1, 2, 3, 4, 5, 6]) {
      const fx = game.effects[side][tier];
      const b = document.createElement('button'); const name = document.createElement('b'); const hint = document.createElement('span');
      name.textContent = `${tier} ${fx.label}`; hint.textContent = fx.hint;
      b.append(name, hint); b.type = 'button'; b.className = side; b.id = `gift-${side}-${tier}`;
      b.addEventListener('click', () => source.gift($('viewer').value, side, tier));
      $(side).append(b);
    }
  }

  let running = false;
  $('start').addEventListener('click', () => {
    running = true; $('start').hidden = true;
    try { music.start(); } catch (e) { console.error(e); }
    brain.age = 99; game.reset();
    $('voiceStatus').textContent = voice.status;
  });
  $('auto').addEventListener('change', (e) => source.setAuto(e.target.checked));
  $('hold').addEventListener('change', (e) => { director.settings.hinderPaused = e.target.checked; });
  $('manual').addEventListener('change', (e) => { game.setManual(e.target.checked); $('pads').hidden = !e.target.checked; });
  const range = (id, show, set) => { const run = () => { const v = Number($(id).value); $(id + 'Out').textContent = show(v); set(v); }; $(id).addEventListener('input', run); run(); };
  range('musicVol', (v) => v + '%', (v) => music.setVolume(v / 100));
  range('voiceVol', (v) => v + '%', (v) => { voice.volume = v / 100; if (!v) voice.stop(); });
  range('gap', (v) => v + '秒', (v) => { director.settings.hinderGap = v; });
  range('miss', (v) => v.toFixed(1) + '%', (v) => game.setSkill(v / 100));
  $('forget').addEventListener('click', () => { memory.clear(); showMemory(); });
  document.querySelectorAll('#pads button').forEach((b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); game.press(Number(b.value)); }));
  addEventListener('keydown', (e) => { if (!$('manual').checked || e.repeat) return; const n = { 1: 1, 2: 2, 3: 3, j: 1, k: 2, l: 3 }[e.key.toLowerCase()]; if (n) game.press(n); });

  function showMemory() {
    for (const [side, id] of [['hinder', 'foes'], ['help', 'friends']]) {
      const items = memory.top(side, 3).map((u) => `${u.name}さん ${u[side]}回`);
      $(id).replaceChildren(...(items.length ? items : ['まだいません']).map((x) => { const li = document.createElement('li'); li.textContent = x; return li; }));
    }
  }
  const showQueue = () => { $('queue').textContent = `順番待ち ${director.pending()}件`; };
  bus.on('game', (e) => { if (e.type === 'hindered' || e.type === 'helped') showMemory(); }); bus.on('gift:received', showQueue); bus.on('gift:applied', showQueue);
  showMemory();

  function resize() {
    const ratio = window.devicePixelRatio || 1; room.resize(ratio); hud.resize(ratio); sizeView();
  }
  // 端末が追いつかないときは、3Dの細かさを自動で落として滑らかさを守る
  const LEVELS = [1.5, 1.25, 1, 0.8, 0.6]; let level = 0; let slow = 0; let frames = 0; let sum = 0;
  function sizeView() { const box = $('play'); if (view && box.clientWidth) view.resize(box.clientWidth, box.clientHeight, Math.min(window.devicePixelRatio || 1, LEVELS[level])); }
  function watch(ms) {
    if (ms > 200) return; // 画面の切り替えなど
    sum += ms; if (++frames < 30) return;
    slow = sum / frames > 21 ? slow + 1 : 0; frames = sum = 0;
    if (slow >= 2 && level < LEVELS.length - 1) { level++; slow = 0; sizeView(); }
  }
  const sizer = new ResizeObserver(resize); sizer.observe($('play')); resize();
  document.addEventListener('visibilitychange', () => { if (document.hidden) voice.stop(); });
  let prev = performance.now(); let t = 0;
  function frame(now) {
    if (running) watch(now - prev);
    const dt = Math.min(0.1, Math.max(0, (now - prev) / 1000)); prev = now; t += dt;
    if (running) {
      for (let left = dt; left > 1e-6; left -= 1 / 120) { const d = Math.min(left, 1 / 120); source.update(d); director.update(d); game.update(d); brain.update(d); }
      music.update();
    }
    if (view) view.draw(t, dt);
    hud.draw(t, dt);
    room.draw(t, dt, Object.assign(game.room(), { expr: brain.expr, talking: brain.talking, level: voice.level() }));
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  LG.app = { bus, director, game, brain, source, voice, music, audio, quality: () => LEVELS[level] }; // コンソールからの確認用
})();
