/* node live-game/tests/run.js — 絵を出さずに計算部分だけを高速で回して確かめる。 */
'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('assert');
global.window = {};
for (const f of ['core', 'config', 'director', 'games/tower', 'character/lines', 'character/brain']) {
  (0, eval)(fs.readFileSync(path.join(__dirname, '../js', f + '.js'), 'utf8'));
}
const LG = window.LiveGame;
function seeded(a) {
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function setup(seed) {
  const rng = seeded(seed);
  const bus = LG.createBus();
  const events = [];
  const store = {};
  const storage = { getItem: (k) => store[k] || null, setItem: (k, v) => { store[k] = v; } };
  const memory = LG.createMemory(storage);
  const brain = LG.createBrain({ bus, lines: LG.lines, names: LG.config.names, memory, rng });
  bus.on('game', (e) => events.push(e));
  const game = LG.games.tower({ config: LG.config.tower, rng, emit: (type, d) => bus.emit('game', { type, ...d }) });
  const director = LG.createDirector({ bus, config: LG.config.director, getGame: () => game });
  const step = (sec, each) => { for (let i = 0; i < sec * 60; i++) { if (each) each(i); director.update(1 / 60); game.update(1 / 60); brain.update(1 / 60); } };
  return { rng, bus, events, memory, storage, game, director, brain, step };
}
const gift = (side, value, name = 'みかん') => ({ platform: 'test', userId: name, name, side, value });
const tests = {
  '邪魔なしなら必ず登り切る'() {
    const times = [];
    for (let n = 1; n <= 20; n++) {
      const a = setup(n); let t = 0;
      while (!a.events.some((e) => e.type === 'win' || e.type === 'timeup')) { a.step(1); t++; }
      assert(a.events.some((e) => e.type === 'win'), 'seed ' + n); times.push(t);
    }
    console.log('   所要秒', Math.min(...times), '〜', Math.max(...times));
  },
  'ギフトが飛び交っても壊れず、次の回へ進む'() {
    let win = 0, end = 0;
    for (let n = 1; n <= 20; n++) {
      const a = setup(n);
      a.step(1200, (i) => {
        if (i % 240 === 0) a.director.receive(gift(a.rng() < 0.55 ? 'hinder' : 'help', [10, 10, 300, 3000][Math.floor(a.rng() * 4)], 'v' + Math.floor(a.rng() * 5)));
        const p = a.game.state.p;
        assert(Number.isFinite(p.x) && p.x >= 50 && p.x <= 670 && p.y >= -60, `seed ${n} x=${p.x} y=${p.y}`);
      });
      assert(!/[{}]|undefined/.test(a.brain.text), a.brain.text);
      win += a.events.filter((e) => e.type === 'win').length;
      end += a.events.filter((e) => e.type === 'win' || e.type === 'timeup').length;
      assert(end > 0);
    }
    console.log('   登頂', win, '/', end, '回');
  },
  '効果: 落とす・飛ばす・防ぐ'() {
    const a = setup(3); a.game.setSkill(0); a.step(45);
    const at = () => a.game.status().step;
    let b = at(); a.director.receive(gift('help', 3000)); a.step(2.6); assert(at() >= b + 12);
    b = at(); a.director.receive(gift('hinder', 3000)); a.step(2); assert(at() <= b - 12);
    a.director.receive(gift('help', 300)); a.step(1); assert.equal(a.game.state.p.shield, 1);
    a.step(3); a.director.receive(gift('hinder', 300)); a.step(3);
    assert.equal(a.game.state.p.shield, 0); assert(a.events.some((e) => e.type === 'blocked'));
  },
  '妨害の一時停止: 捨てずに待たせ、応援は通す'() {
    const a = setup(4); a.director.settings.hinderPaused = true;
    a.director.receive(gift('hinder', 10)); a.director.receive(gift('help', 10)); a.step(5);
    assert(!a.events.some((e) => e.type === 'hindered')); assert(a.events.some((e) => e.type === 'helped'));
    assert.equal(a.director.pending(), 1);
    a.director.settings.hinderPaused = false; a.step(3); assert.equal(a.director.pending(), 0);
  },
  '名前のそうじと、不正な入力'() {
    const d = setup(5).director;
    assert.equal(d.cleanName('し ね！'), '名無し'); assert.equal(d.cleanName('\u202e\n'), '名無し');
    assert.equal(d.cleanName(null), '名無し'); assert.equal(Array.from(d.cleanName('あ'.repeat(50))).length, 12);
    assert.equal(d.receive({ side: 'x', value: 1 }), null); assert.equal(d.receive(gift('help', 'abc')), null);
  },
  '記憶は保存され、消せる'() {
    const a = setup(6); a.director.receive(gift('hinder', 10)); a.step(3);
    const m = LG.createMemory(a.storage); assert.equal(m.top('hinder', 3)[0].name, 'みかん');
    m.clear(); assert.equal(LG.createMemory(a.storage).top('hinder', 3).length, 0);
  },
};
let bad = 0;
for (const [name, fn] of Object.entries(tests)) {
  try { fn(); console.log('OK  ' + name); } catch (e) { bad++; console.log('NG  ' + name + '\n    ' + e.stack); }
}
process.exit(bad ? 1 : 0);
