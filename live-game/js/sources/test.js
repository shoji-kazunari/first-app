/* 投げ銭の受信口その1: テスト用。YouTube / TikTok 用も同じ形で send() を呼べばつながる。 */
(function () {
  'use strict';
  const LG = window.LiveGame;
  const VIEWERS = ['みかん', 'たろう', 'ゆず茶', 'くろねこ', '深夜のパン', 'sora'];
  const VALUES = { 1: 100, 2: 500, 3: 1000, 4: 2000, 5: 5000, 6: 10000 };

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
        let r = Math.random() * 100; let tier = 1; for (const w of [34, 24, 18, 12, 8]) { if (r < w) break; r -= w; tier++; } // 安いほどよく来る
        gift(VIEWERS[Math.floor(Math.random() * VIEWERS.length)],
          Math.random() < 0.52 ? 'hinder' : 'help', tier);
      },
    };
  };
})();
