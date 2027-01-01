/* 名前と調整値。キャラの名前を変えるのは、この names だけでよい。
   セリフや画面の中の {me} {pal} は、使うときにここの名前へ置き換わる。 */
(function () {
  'use strict';
  window.LiveGame.config = {
    names: { me: 'ベルナ', pal: 'もちゃ' },
    game: 'spiral',
    director: {
      hinderGap: 5,      // 妨害と妨害のあいだの秒数
      helpGap: 1,        // 応援と応援のあいだの秒数
      // 金額・コイン数などの「値」を強さに直す境目（テスト用の仮の値）
      tiers: [{ min: 1000, tier: 3 }, { min: 100, tier: 2 }, { min: 0, tier: 1 }],
      nameMax: 12,
      ngWords: ['死ね', '殺す', 'しね', 'ころす'], // 名前は読み上げる。配信前に必ず増やすこと
      ngReplacement: '名無し',
    },
    spiral: {
      steps: 1000, timeLimit: 600,
      bpm: [124, 130, 136, 144],  // 250段ごとに速くなる
      slipRate: 0.002,            // キャラが1音ごとにうっかりミスする率
    },
    voice: { unknownName: 'そこのキミ', credit: 'VOICEVOX:四国めたん' }, // 録音に無い名前は、こう呼ぶ
  };
})();
