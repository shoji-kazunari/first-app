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

  // getStatus はゲームの今の状況。セリフの {step} などに使う
  LG.createBrain = function ({ bus, lines, names, memory, voice, unknownName, getStatus, rng = Math.random }) {
    const c = { expr: 'smug', text: '', age: 99, hold: 0, prio: 0 };
    const last = {};
    let idle = 7;
    const busy = () => c.age < c.hold || (voice.speaking && c.age < 12);

    function pick(list) {
      let i = Math.floor(rng() * list.length);
      if (list.length > 1 && list[i] === last[list[0]]) i = (i + 1) % list.length;
      return (last[list[0]] = list[i]);
    }
    function say(key, expr, prio, vars) {
      if (prio <= c.prio && busy()) return;
      const v = LG.roundSpoken(Object.assign({}, names, getStatus(), vars));
      const line = pick(lines[key]);
      c.text = LG.fillLine(line, v);
      if (v.user && !voice.has(c.text)) c.text = LG.fillLine(line, Object.assign(v, { user: unknownName }));
      c.expr = expr; c.prio = prio; c.age = 0; c.hold = 0.5 + c.text.length * 0.11;
      idle = c.hold + 2 + rng() * 2.5;
      voice.speak(c.text);
      bus.emit('say', { text: c.text, expr });
    }

    const react = {
      start: () => say('start', 'happy', 2),
      hindered(d) {
        const m = memory.add(d.user, 'hinder');
        const grudge = m.hinder >= 3 && d.tier <= 3 && rng() < 0.4;
        say(grudge ? 'grudge' : lines[d.cue] ? d.cue : 'hindered' + d.tier, grudge ? 'angry' : 'shock', 2 + d.tier, { user: d.user.name });
      },
      helped(d) {
        const m = memory.add(d.user, 'help');
        const key = d.tier <= 3 && m.hinder > 0 && m.help === 1 ? 'regret' : d.tier <= 3 && m.help >= 3 && rng() < 0.4 ? 'regular' : 'helped' + d.tier;
        say(key, key === 'regret' ? 'smug' : d.tier === 5 ? 'shock' : d.tier === 6 || key === 'regular' ? 'blush' : 'happy', 2 + d.tier, { user: d.user.name });
      },
      endured: (d) => say('endured', 'smug', 5, { user: d.user.name }),
      tumble: (d) => say('tumble', 'shock', 9, { steps: d.steps }),
      fell(d) {
        const big = d.steps >= 40;
        say(!big ? 'fellSmall' : d.user ? 'fellBy' : 'fellBig', !big ? 'dizzy' : d.user ? 'angry' : 'cry', 10, { steps: d.steps, user: d.user && d.user.name });
      },
      slip: () => say('slip', 'blush', 1),
      streak: (d) => say('streak', 'smug', 2, { count: d.count }),
      checkpoint: (d) => say('checkpoint', 'happy', 1, { no: d.no }),
      nearGoal: () => say('nearGoal', 'shock', 5),
      win: () => say('win', 'happy', 11),
      timeup: () => say('timeup', 'cry', 11),
    };
    bus.on('game', (e) => { if (react[e.type]) react[e.type](e); });

    c.update = function (dt) {
      c.age += dt; idle -= dt;
      if (!busy()) { c.prio = 0; if (c.age > c.hold + 0.5) c.expr = 'smug'; }
      // 黙らない。調子がいいほど煽って、邪魔したくさせる
      if (idle <= 0 && !busy()) say(getStatus().combo >= 30 && rng() < 0.5 ? 'cocky' : 'idle', 'smug', 0);
    };
    Object.defineProperty(c, 'talking', { get: () => voice.speaking });
    return c;
  };
})();
