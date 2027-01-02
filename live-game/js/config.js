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
      // 金額・コイン数などの「値」を6段階に直す境目（円を想定した仮の値）
      tiers: [{ min: 10000, tier: 6 }, { min: 5000, tier: 5 }, { min: 2000, tier: 4 }, { min: 1000, tier: 3 }, { min: 500, tier: 2 }, { min: 0, tier: 1 }],
      nameMax: 12,
      ngWords: ['死ね', '殺す', 'しね', 'ころす'], // 名前は読み上げる。配信前に必ず増やすこと
      ngReplacement: '名無し',
    },
    spiral: {
      steps: 1000, timeLimit: 420,
      bpm: [124, 130, 136, 144],  // 250段ごとに速くなる
      slipRate: 0.002,            // キャラが1音ごとにうっかりミスする率
      power: {
        mute: 0.06, blind: 0.06, rush: 0.065,               // 安い妨害で、キャラのリズムがどれだけ乱れるか（秒）
        rock: 40, rushFall: 80, giant: 140, quake: 250,     // 落とす段数
        spring: 20, balloon: 50, rocket: 150, wings: 300,   // 上げる段数
        combo: 0.5, comboMax: 80,                           // コンボが続くほど、落ちる段数に足す
      },
    },
    voice: { unknownName: 'そこのキミ', credit: 'VOICEVOX:四国めたん' }, // 録音に無い名前は、こう呼ぶ
  };
})();
