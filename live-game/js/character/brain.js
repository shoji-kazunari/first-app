/* キャラ本体の「心」。出来事を受けて表情とセリフを決め、誰に何をされたか覚える。
   どのゲームで起きたことかは知らない。記憶はゲームが変わっても残る。 */
(function () {
  'use strict';
  const LG = window.LiveGame;
  const KEY = 'livegame.memory.v1';
  const MAX_USERS = 500;

  LG.createMemory = function (storage) {
    let users = new Map();
    try {
      const saved = JSON.parse(storage.getItem(KEY) || '[]');
      if (Array.isArray(saved)) users = new Map(saved);
    } catch (e) { /* 保存できない環境でも、その場の記憶だけで動く */ }
    const save = () => { try { storage.setItem(KEY, JSON.stringify([...users])); } catch (e) { /* 同上 */ } };
    return {
      add(user, side) {
        const id = user.platform + ':' + user.userId;
        const m = users.get(id) || { hinder: 0, help: 0 };
        users.delete(id); // 最近の人ほど後ろへ。あふれたら古い人から忘れる
        m.name = user.name; m[side]++;
        users.set(id, m);
        if (users.size > MAX_USERS) users.delete(users.keys().next().value);
        save();
        return m;
      },
      top: (side, n) => [...users.values()].filter((u) => u[side]).sort((a, b) => b[side] - a[side]).slice(0, n),
      clear() { users.clear(); save(); },
    };
  };

  LG.createBrain = function ({ bus, lines, names, memory, rng = Math.random }) {
    const c = { expr: 'smug', text: '', age: 0, hold: 0, prio: 0 };
    const last = {};
    let idle = 6;

    function pick(list) {
      let i = Math.floor(rng() * list.length);
      if (list.length > 1 && list[i] === last[list[0]]) i = (i + 1) % list.length;
      return (last[list[0]] = list[i]);
    }
    function say(list, expr, prio, vars) {
      if (prio < c.prio && c.age < c.hold) return;
      const v = Object.assign({}, names, vars);
      c.text = pick(list).replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
      c.expr = expr; c.prio = prio; c.age = 0; c.hold = 2.2 + c.text.length * 0.06;
      idle = c.hold + 5 + rng() * 4;
      bus.emit('say', { text: c.text, expr }); // 音声合成をつなぐときはここを聞く
    }

    const react = {
      start: () => say(lines.start, 'smug', 2),
      hindered(d) {
        const m = memory.add(d.user, 'hinder');
        const grudge = m.hinder >= 3 && d.tier < 3 && rng() < 0.6;
        say(grudge ? lines.grudge : lines.hindered[d.tier - 1], grudge ? 'angry' : 'shock', 2 + d.tier, { user: d.user.name, count: m.hinder });
      },
      helped(d) {
        const m = memory.add(d.user, 'help');
        const list = d.tier < 3 && m.hinder > 0 && m.help === 1 ? lines.regret
          : d.tier < 3 && m.help >= 3 && rng() < 0.5 ? lines.regular : lines.helped[d.tier - 1];
        say(list, d.tier === 2 ? 'happy' : 'blush', 2 + d.tier, { user: d.user.name });
      },
      blocked(d) { memory.add(d.user, 'hinder'); say(lines.blocked, 'smug', 4, { user: d.user.name, label: d.label }); },
      fell(d) {
        const big = d.steps >= 5;
        say(big ? lines.fellBig : lines.fellSmall, big ? 'cry' : 'dizzy', big ? 5 : 2, { steps: d.steps });
      },
      slip: () => say(lines.slip, 'blush', 1),
      checkpoint: (d) => say(lines.checkpoint, 'happy', 3, { no: d.no }),
      nearGoal: () => say(lines.nearGoal, 'shock', 4),
      win: () => say(lines.win, 'happy', 9),
      timeup: () => say(lines.timeup, 'cry', 9),
    };
    bus.on('game', (e) => { if (react[e.type]) react[e.type](e); });

    c.update = function (dt) {
      c.age += dt; idle -= dt;
      if (c.age > c.hold) { c.prio = 0; if (c.age > c.hold + 0.6) c.expr = 'smug'; }
      if (idle <= 0) say(lines.idle, 'smug', 0);
    };
    Object.defineProperty(c, 'talking', { get: () => c.text !== '' && c.age < Math.min(c.hold, c.text.length * 0.09) });
    Object.defineProperty(c, 'visible', { get: () => c.text !== '' && c.age < c.hold });
    return c;
  };
})();
