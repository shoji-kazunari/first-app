/* 投げ銭の受信口その1: テスト用。YouTube / TikTok 用も同じ形で send() を呼べばつながる。 */
(function () {
  'use strict';
  const LG = window.LiveGame;
  const VIEWERS = ['みかん', 'たろう', 'ゆず茶', 'くろねこ', '深夜のパン', 'sora'];
  const VALUES = { 1: 10, 2: 300, 3: 3000 };

  LG.sources.test = function (send) {
    let auto = false;
    let timer = 1;
    function gift(name, side, tier) {
      send({ platform: 'test', userId: name, name, side, value: VALUES[tier] });
    }
    return {
      viewers: VIEWERS,
      gift,
      setAuto(on) { auto = on; timer = 0.5; },
      update(dt) {
        if (!auto || (timer -= dt) > 0) return;
        timer = 3 + Math.random() * 5;
        const r = Math.random();
        gift(VIEWERS[Math.floor(Math.random() * VIEWERS.length)],
          Math.random() < 0.52 ? 'hinder' : 'help', r < 0.6 ? 1 : r < 0.9 ? 2 : 3);
      },
    };
  };
})();
