/* node live-game/tests/run.js — 絵を出さずに計算部分だけを高速で回して確かめる。 */
'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('assert');
global.window = {};
for (const f of ['core', 'config', 'director', 'games/spiral', 'character/lines', 'character/brain']) {
  (0, eval)(fs.readFileSync(path.join(__dirname, '../js', f + '.js'), 'utf8'));
}
const LG = window.LiveGame;
const recorded = JSON.parse(fs.readFileSync(path.join(__dirname, '../assets/voice/voice.json'), 'utf8')); const missing = new Set();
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
  let game = null;
  const brain = LG.createBrain({ bus, lines: LG.lines, names: LG.config.names, memory, rng, unknownName: LG.config.voice.unknownName, voice: { speaking: false, has: (x) => { if (!(x in recorded)) missing.add(x); return x in recorded; }, speak(x) { if (!(x in recorded)) missing.add('!' + x); } }, getStatus: () => (game ? game.status() : {}) });
  bus.on('game', (e) => events.push(e));
  game = LG.games.spiral({ config: LG.config.spiral, rng, emit: (type, d) => bus.emit('game', { type, ...d }) });
  const director = LG.createDirector({ bus, config: LG.config.director, getGame: () => game });
  const step = (sec, each) => { for (let i = 0; i < sec * 60; i++) { if (each) each(i); director.update(1 / 60); game.update(1 / 60); brain.update(1 / 60); } };
  return { rng, bus, events, memory, storage, game, director, brain, step };
}
const gift = (side, value, name = 'みかん') => ({ platform: 'test', userId: name, name, side, value });
const until = (a, fn, max = 60) => { let t = 0; while (!fn()) { a.step(1 / 60); t += 1 / 60; assert(t < max, '起きるはずの事が起きない'); } return t; };
const has = (a, type) => a.events.some((e) => e.type === type);
const tests = {
  '譜面は0段から1000段まで、1〜3段の幅でつながる'() {
    for (let n = 1; n <= 20; n++) {
      const { nodes, top } = setup(n).game.state;
      nodes.forEach((d, i) => { if (i < nodes.length - 1) { assert(d.n >= 1 && d.n <= 3); assert.equal(d.step + d.n, nodes[i + 1].step); } });
      assert.equal(nodes[nodes.length - 1].step, top);
      const a = setup(n); a.step(20); for (const v of [100, 500, 2000, 5000]) a.director.receive(gift('help', v)); a.step(60); const m = a.game.state.nodes;
      m.forEach((d, i) => { if (i < m.length - 1) { assert(d.n >= 1 && d.n <= 3); assert.equal(d.step + d.n, m[i + 1].step); } });
    }
  },
  '邪魔なしなら登り切る'() {
    const times = [];
    for (let n = 1; n <= 30; n++) {
      const a = setup(n); let t = 0;
      while (!has(a, 'win') && !has(a, 'timeup')) { a.step(1); t++; }
      if (has(a, 'win')) times.push(t);
    }
    times.sort((x, y) => x - y);
    console.log(`   ${times.length}/30回 所要秒 ${times[0]}〜${times[times.length - 1]} 中央${times[times.length >> 1]}`);
    assert(times.length >= 29);
  },
  'ギフトが飛び交っても壊れない'() {
    for (const gapSec of [6, 12, 20]) {
      let win = 0, end = 0, fall = [];
      for (let n = 1; n <= 10; n++) {
        const a = setup(n);
        a.step(1800, (i) => {
          if (i % (gapSec * 60) === 0) a.director.receive(gift(a.rng() < 0.55 ? 'hinder' : 'help', [100, 100, 500, 1000, 2000, 5000, 10000][Math.floor(a.rng() * 7)], 'v' + Math.floor(a.rng() * 5)));
          const p = a.game.pos(); assert(p >= 0 && p <= 1000, 'pos ' + p);
        });
        assert(!/[{}]|undefined|NaN/.test(a.brain.text), a.brain.text);
        win += a.events.filter((e) => e.type === 'win').length;
        end += a.events.filter((e) => e.type === 'win' || e.type === 'timeup').length;
        fall.push(...a.events.filter((e) => e.type === 'fell' && e.user).map((e) => e.steps));
      }
      assert(end > 0); fall.sort((x, y) => x - y);
      console.log(`   ${gapSec}秒に1回: 登頂 ${win}/${end}  邪魔での落下 中央${fall[fall.length >> 1]}段 最大${fall[fall.length - 1]}段`);
    }
  },
  'コンボが続くほど、落ちる段数が増える'() {
    const a = setup(3); a.game.setSkill(0); const d0 = a.game.danger(); a.step(60); assert(a.game.danger() > d0 + 30);
  },
  '6段階: 応援はどれも上がり、確実な妨害は表示どおり落とし、強いほど大きい'() {
    const V = [100, 500, 1000, 2000, 5000, 10000]; const med = { help: [], hinder: [] };
    for (const side of ['help', 'hinder']) V.forEach((v, t) => {
      const got = [];
      for (let n = 1; n <= 20; n++) {
        const a = setup(n); a.game.setSkill(0); a.step(70); if (side === 'hinder') { a.director.receive(gift('help', 10000)); a.step(12); }
        const n0 = a.events.length; a.director.receive(gift(side, v)); const seen = () => a.events.slice(n0).find((e) => e.type === (side === 'help' ? 'raised' : 'fell') || e.type === 'endured');
        until(a, seen); got.push(seen().type === 'endured' ? 0 : seen().steps);
      }
      got.sort((x, y) => x - y); med[side].push(got.reduce((x, y) => x + y) / 20);
      if (side === 'help' || [2, 4, 5].includes(t)) assert(got[0] > 0, side + (t + 1));
    });
    console.log('   平均の段数  応援 ' + med.help.map(Math.round).join(' / ') + '  妨害 ' + med.hinder.map(Math.round).join(' / '));
    for (const k of ['help', 'hinder']) for (let i = 1; i < 6; i++) assert(med[k][i] > med[k][i - 1], k + (i + 1) + 'が下の段階より弱い');
  },
  '応援と妨害は打ち消し合わない: 岩が来ていても飛べるし、飛んでも岩は当たる'() {
    for (const v of [500, 1000, 5000]) {
      const a = setup(3); a.game.setSkill(0); a.step(40); a.director.receive(gift('hinder', 1000)); until(a, () => a.game.state.rock);
      a.director.receive(gift('help', v)); until(a, () => has(a, 'raised')); until(a, () => has(a, 'fell'));
    }
    const a = setup(4); a.step(20); a.director.receive(gift('hinder', 100)); until(a, () => a.game.state.mute); a.director.receive(gift('help', 500)); until(a, () => a.game.state.mode === 'fly', 2); assert(a.game.state.mute);
  },
  'どの組み合わせで重なっても、投げた分は必ず全部使われる'() {
    const a = setup(8); a.game.setSkill(0); a.step(20); for (const v of [100, 500, 1000, 2000, 5000, 10000]) for (const side of ['help', 'hinder']) a.director.receive(gift(side, v));
    a.step(150); assert.equal(a.director.pending(), 0); assert.equal(a.events.filter((e) => e.type === 'helped').length, 6); assert.equal(a.events.filter((e) => e.type === 'hindered').length, 6);
  },
  'フィーバーのあと、拍に合わせて戻る'() {
    const a = setup(4); a.game.setSkill(0); a.step(20); a.director.receive(gift('help', 2000)); until(a, () => a.game.state.fever > 0); until(a, () => a.game.state.fever === 0);
    assert.equal(a.game.state.T % 4, 0); a.step(4); assert(!has(a, 'tumble'));
  },
  '人が遊ぶ: ダッシュとフィーバーは、曲の速さも拍も変えず、どう押しても落ちず、途切れず元へ戻る'() {
    for (const v of [100, 2000]) for (const how of ['放置', '連打', '拍どおり']) for (let n = 1; n <= 8; n++) {
      const a = setup(n); a.game.setManual(true); a.game.setSkill(0); const s = a.game.state; const hit = () => { if (s.beat >= s.T && !s.pressed) a.game.press(s.nodes[s.k].n); };
      a.step(12 + n * 0.37, hit); a.director.receive(gift('help', v)); let wait = 0; while (!(s.fever > 0)) { a.step(1 / 60, hit); assert(++wait < 1200); }
      const from = a.game.pos(); const combo = s.combo; const bpm = s.bpm; let t = 0; let T = s.T;
      while (s.fever > 0) {
        if (how === '連打') a.game.press(1 + (t % 3)); a.step(1 / 60, how === '拍どおり' ? hit : null); assert(++t < 3600);
        if (s.T !== T) { assert(s.T - T <= 1 && s.T % 1 === 0, '拍が飛んだ'); T = s.T; } assert(s.bpm <= bpm + 6);
      }
      assert(s.combo > combo && a.game.pos() > from + 15); assert(s.nodes[s.k].head && s.T % 4 === 0 && s.ready < s.beat);
      let b = 0; for (let i = s.k; b < 8 && i < s.nodes.length - 1; i++) { assert(s.nodes[i].len === 1, '直後に連打'); b++; }
      a.step(8, hit); assert(!has(a, 'tumble') && !has(a, 'slip'), how);
    }
  },
  '人が遊ぶ: 押さないと落ち、拍どおりなら続き、段数違いは落ちる'() {
    const a = setup(5); a.game.setManual(true); a.step(20); assert(has(a, 'slip') && a.game.pos() === 0);
    const s = a.game.state; const play = (wrong) => () => { if (s.beat >= s.T && !s.pressed) a.game.press(wrong ? (s.nodes[s.k].n % 3) + 1 : s.nodes[s.k].n); };
    a.step(30, play(false)); assert(s.combo > 20, 'combo ' + s.combo);
    a.step(3, play(true)); assert(has(a, 'tumble'));
  },
  '話すセリフは、知らない名前でも全部録音がある'() {
    assert.deepEqual([...missing].filter((x) => x[0] === '!'), []);
  },
  '妨害の一時停止: 捨てずに待たせ、応援は通す'() {
    const a = setup(4); a.director.settings.hinderPaused = true;
    a.director.receive(gift('hinder', 10)); a.director.receive(gift('help', 10)); a.step(12);
    assert(!a.events.some((e) => e.type === 'hindered')); assert(a.events.some((e) => e.type === 'helped'));
    assert.equal(a.director.pending(), 1);
    a.director.settings.hinderPaused = false; a.step(5); assert.equal(a.director.pending(), 0);
  },
  '名前のそうじと、不正な入力'() {
    const d = setup(5).director;
    assert.equal(d.cleanName('し ね！'), '名無し'); assert.equal(d.cleanName('\u202e\n'), '名無し');
    assert.equal(d.cleanName(null), '名無し'); assert.equal(Array.from(d.cleanName('あ'.repeat(50))).length, 12);
    assert.equal(d.receive({ side: 'x', value: 1 }), null); assert.equal(d.receive(gift('help', 'abc')), null);
  },
  '記憶は保存され、消せる'() {
    const a = setup(6); a.director.receive(gift('hinder', 10)); a.step(12);
    const m = LG.createMemory(a.storage); assert.equal(m.top('hinder', 3)[0].name, 'みかん');
    m.clear(); assert.equal(LG.createMemory(a.storage).top('hinder', 3).length, 0);
  },
};
tests['口はどの形でも、同じ枠と同じ中心に置く'] = () => {
  const j = JSON.parse(fs.readFileSync(path.join(__dirname, '../assets/bust/parts.json'), 'utf8'));
  for (const n of ['mouth0', 'mouth1', 'mouth2', 'mouth3', 'scream', 'sob', 'grit']) {
    const at = j.parts[n].at; assert.deepStrictEqual(at, j.parts.mouth0.at, n); assert.ok(Math.abs(at[0] + at[2] / 2 - j.mouth[0]) < 0.1, n);
  }
};
let bad = 0;
for (const [name, fn] of Object.entries(tests)) {
  try { fn(); console.log('OK  ' + name); } catch (e) { bad++; console.log('NG  ' + name + '\n    ' + e.stack); }
}
process.exit(bad ? 1 : 0);
