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
  const brain = LG.createBrain({ bus, lines: LG.lines, names: cfg.names, memory });
  const game = LG.games[cfg.game]({ config: cfg[cfg.game], emit: (type, data) => bus.emit('game', Object.assign({ type }, data)) });
  const director = LG.createDirector({ bus, config: cfg.director, getGame: () => game });
  const source = LG.sources.test(director.receive);
  const stage = LG.createStage({ canvas: $('stage'), bus, names: cfg.names });
  const sound = LG.createSound(bus);

  document.querySelectorAll('[data-name]').forEach((el) => { el.textContent = fill(el.dataset.name); });
  for (const v of source.viewers) $('viewer').add(new Option(v + 'さん', v));
  for (const side of ['hinder', 'help']) {
    for (const tier of [1, 2, 3]) {
      const fx = game.effects[side][tier];
      const b = document.createElement('button');
      const name = document.createElement('b'); const hint = document.createElement('span');
      name.textContent = fx.label; hint.textContent = fx.hint;
      b.append(name, hint); b.type = 'button'; b.className = side; b.id = `gift-${side}-${tier}`;
      b.addEventListener('click', () => source.gift($('viewer').value, side, tier));
      $(side).append(b);
    }
  }
  $('auto').addEventListener('change', (e) => source.setAuto(e.target.checked));
  $('hold').addEventListener('change', (e) => { director.settings.hinderPaused = e.target.checked; });
  $('sound').addEventListener('change', (e) => sound.set(e.target.checked));
  const gap = () => { director.settings.hinderGap = Number($('gap').value); $('gapOut').textContent = $('gap').value + '秒'; };
  const skill = () => { game.setSkill($('miss').value / 100); $('missOut').textContent = $('miss').value + '%'; };
  $('gap').addEventListener('input', gap); $('miss').addEventListener('input', skill); gap(); skill();
  $('forget').addEventListener('click', () => { memory.clear(); showMemory(); });

  function showMemory() {
    for (const [side, id] of [['hinder', 'foes'], ['help', 'friends']]) {
      const items = memory.top(side, 3).map((u) => { const li = document.createElement('li'); li.textContent = `${u.name}さん ${u[side]}回`; return li; });
      if (!items.length) { const li = document.createElement('li'); li.textContent = 'まだいません'; items.push(li); }
      $(id).replaceChildren(...items);
    }
  }
  const showQueue = () => { $('queue').textContent = `順番待ち ${director.pending()}件`; };
  bus.on('game', showMemory); bus.on('gift:received', showQueue); bus.on('gift:applied', showQueue);
  showMemory();

  const sizer = new ResizeObserver(stage.resize);
  sizer.observe($('stage')); stage.resize();
  let prev = performance.now(); let t = 0;
  function frame(now) {
    const dt = Math.min(0.1, Math.max(0, (now - prev) / 1000)); prev = now; t += dt;
    for (let left = dt; left > 1e-6; left -= 1 / 60) {
      const d = Math.min(left, 1 / 60);
      source.update(d); director.update(d); game.update(d); brain.update(d);
    }
    stage.draw(t, dt, game, brain, game.effects);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  LG.app = { bus, director, game, brain, source }; // コンソールからの確認用
})();
