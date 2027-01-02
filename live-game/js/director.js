/* 配信の司令塔。受け取ったギフトを共通の形にそろえ、順番待ちと間隔を管理してゲームへ渡す。
   ゲームへ渡る形: { platform, userId, name, side: 'hinder' | 'help', tier: 1〜6 } */
(function () {
  'use strict';
  const LG = window.LiveGame;

  LG.createDirector = function ({ bus, config, getGame }) {
    const queue = [];
    const wait = { hinder: 0, help: 0 };
    const settings = { hinderGap: config.hinderGap, helpGap: config.helpGap, hinderPaused: false };

    function cleanName(raw) {
      const name = String(raw == null ? '' : raw)
        .normalize('NFKC')
        .replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, '')
        .trim();
      const flat = name.toLowerCase().replace(/[\s\p{P}\p{S}]/gu, '');
      const ng = config.ngWords.some((w) => flat.includes(w.normalize('NFKC').toLowerCase()));
      if (!flat || ng) return config.ngReplacement;
      return Array.from(name).slice(0, config.nameMax).join('');
    }

    function receive(raw) {
      if (!raw || (raw.side !== 'hinder' && raw.side !== 'help')) return null;
      const value = Number(raw.value);
      if (!Number.isFinite(value) || value < 0) return null;
      const gift = {
        platform: String(raw.platform || 'unknown'),
        userId: String(raw.userId || raw.name || 'unknown'),
        name: cleanName(raw.name),
        side: raw.side,
        tier: config.tiers.find((t) => value >= t.min).tier,
      };
      queue.push(gift);
      bus.emit('gift:received', gift);
      return gift;
    }

    function update(dt) {
      wait.hinder = Math.max(0, wait.hinder - dt);
      wait.help = Math.max(0, wait.help - dt);
      const game = getGame();
      if (!queue.length) return;
      // 届いた順。ただし間隔待ち・停止中の側は飛ばす（捨てずに残す）
      const i = queue.findIndex((g) => wait[g.side] === 0 && game.canAccept(g.side, g.tier) && !(g.side === 'hinder' && settings.hinderPaused));
      if (i < 0) return;
      const gift = queue.splice(i, 1)[0];
      wait[gift.side] = gift.side === 'hinder' ? settings.hinderGap : settings.helpGap;
      bus.emit('gift:applied', gift);
      game.apply(gift);
    }

    return { receive, update, settings, cleanName, pending: () => queue.length };
  };
})();
