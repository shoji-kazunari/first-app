// 第132号機: P 俺の妹がこんなに可愛いわけがない。ハッピーハッピーライトver.（2027年1月12日導入 OK!!（オッケー） 甘デジ/一種二種混合機）
//
// 情報源: 1geki.jp（https://1geki.jp/pachinko/p_oreimo_happylight/、最終更新日 2026年12月23日）。
// スペック表・各状態の表の文字と、同ページの円グラフ画像2枚（p_oreimo_happylight_en1・en2）と
// ゲームフロー図（p_oreimo_happylight_gameflow）をダウンロードしてReadツールで直接読み取った。
//
// 大当たり確率（スペック表）: 通常時 約1/88.9、右打ち中 約1/50.2
// 振り分け（円グラフ）:
//   ・通常時（ヘソ・特図1）: 約200個 → 運命の審判（ST21回+4回） 100%
//   ・右打ち中（電チュー・特図2）: 約800個 15% / 約600個 15% / 約400個 20% / 約200個 50%（いずれもRUSHへ）
//     注記「※ 右打ち中は約0.6%で800個+プレミアムRUSHに突入（突入後はST回数が145回+4回に変化）」。
//     円グラフの4つの扇だけで合計100%になり、0.6%の扇は別に描かれていない。0.6%は「800個+」と
//     書かれているので、約800個の15%の内数として、約800個→RUSHを14.4%、約800個→プレミアムRUSHを
//     0.6%に分けた。
//   ・プレミアムRUSH中の当たりも電チュー入賞（右打ち中）なので同じ円グラフの出玉で、プレミアムRUSHの表の
//     「消化中の大当たりで再度プレミアムRUSHに突入」に従い、移行先はすべてプレミアムRUSHとした。
//   ・「ごほうびタイム」（4/6/8R、約400〜約800個のランクアップ型）や「パネルボーナス」（2 or 8R）は
//     出玉の決まり方の演出で、最終的な出玉は上の円グラフの4区分に含まれるため、別には扱っていない。
//
// 【残保留の扱い】継続率はすべて「残保留4回を合わせたトータル値」（※1）。素の計算で
//   運命の審判 1-(1-1/50.2)^25≈39.5%（公表 約40%）、RUSH 1-(1-1/50.2)^104≈87.7%（公表 約88%）、
//   プレミアムRUSH 1-(1-1/50.2)^149≈95.0%（公表 約95%）と一致する。
// 運命の審判・RUSHは、残保留での当たりも同じ右打ち中の振り分けなので、ST回数に4を足したcountDownで表す。
// プレミアムRUSHだけは「※2 残保留で引き戻した場合はRUSH中の振り分けとなる」ため、ST145回の後に
// 残保留4回の状態（RUSH中の振り分け＝RUSHへ戻る）を分けた（e-akudamadrive79.js・pa-momotetsu.jsと同じ形）。
// 時短回数は「21回 or 100回 or 145回」のみで、消化しきった後に別の時短は無いため、外れれば通常へ。
//
// 【出玉は「実獲得個数」を採用】（p-oreimo.js と同じ方針）
// 表の「払い出し個数（実獲得個数）」: 8R 約800個（約720個）、6R 約600個（約540個）、
// 4R 約400個（約360個）、2R 約200個（約180個）。
//
// 【spinsPer1000Yen】ボーダーは「現在調査中」で、デカヘソ等の「回る」記載も無いため既定値16のまま。
window.PachiSim = window.PachiSim || {};

(function () {
  // 右打ち中（運命の審判・RUSH・プレミアムRUSH後の残保留）の振り分け
  function rushOutcomes(prefix) {
    return [
      { weight: 0.144, rounds: 8, balls: 720, nextState: "rush", tag: prefix + "8r" },
      {
        weight: 0.006,
        rounds: 8,
        balls: 720,
        nextState: "premium",
        tag: prefix + "ToPremium",
        resultNote: "プレミアムRUSH突入",
      },
      { weight: 0.15, rounds: 6, balls: 540, nextState: "rush", tag: prefix + "6r" },
      { weight: 0.2, rounds: 4, balls: 360, nextState: "rush", tag: prefix + "4r" },
      { weight: 0.5, rounds: 2, balls: 180, nextState: "rush", tag: prefix + "2r" },
    ];
  }

  PachiSim.machineRegistry.register({
    id: "p-oreimo-happylight",
    slug: "p-oreimo-happylight",
    name: "P 俺の妹がこんなに可愛いわけがない。ハッピーハッピーライトver.",
    nameKana: "ぴーおれのいもうとがこんなにかわいいわけがないはっぴーはっぴーらいとばーじょん",
    aliases: [
      "俺妹 ハッピーハッピーライト",
      "俺妹ハッピーライト",
      "おれいも ハッピーライト",
      "俺妹 甘",
      "俺妹 甘デジ",
      "ハッピーハッピーSPEC",
      "俺妹新台",
    ],
    manufacturer: { id: "ok", name: "OK!!（オッケー）" },
    releaseYear: 2027,
    releaseDate: "2027-01-12",
    category: "パチンコ（甘デジ・一種二種混合機）",

    spinsPer1000Yen: 16,
    baseStateId: "normal",

    highlights:
      "1/88.9の甘デジで、初当たりは全部ST21回+4回の運命の審判へ。約40%で抜ければRUSH（ST100回+4回・継続約88%）で、右打ち中の当たりの約0.6%で継続約95%のプレミアムRUSHへ上がる。",

    rules: [
      "通常時の大当たり確率：約1/88.9",
      "右打ち中（運命の審判・RUSH・プレミアムRUSH）の大当たり確率：約1/50.2",
      "運命の審判：ST21回+残保留4回、突破率約40%",
      "RUSH：ST100回+残保留4回、継続率約88%",
      "プレミアムRUSH：ST145回+残保留4回、継続率約95%（残保留での当たりはRUSH中の振り分け）",
      "通常時の振り分け（ヘソ入賞時）：2R・実獲得約180個で運命の審判へが100%",
      "右打ち中の振り分け（電チュー入賞時）：8R・実獲得約720個が15%（うち約0.6%はプレミアムRUSHへ）、6R・約540個が15%、4R・約360個が20%、2R・約180個が50%",
      "プレミアムRUSH中の当たりはすべてプレミアムRUSH継続",
    ],

    states: {
      normal: {
        id: "normal",
        label: "通常",
        mode: "countUp",
        maxAttempts: null,
        probability: 1 / 88.9,
        actionLabel: "START",
        theme: "normal",
        accruesInvestment: true,
        isBaseState: true,
        isRushEntry: false,
        onHit: {
          outcomes: [
            { weight: 1, rounds: 2, balls: 180, nextState: "shinpan", tag: "toShinpan", resultNote: "運命の審判" },
          ],
        },
        onExhausted: null,
      },

      shinpan: {
        id: "shinpan",
        label: "運命の審判",
        mode: "countDown",
        maxAttempts: 25,
        probability: 1 / 50.2,
        actionLabel: "START",
        theme: "chance",
        accruesInvestment: false,
        isBaseState: false,
        isRushEntry: false,
        onHit: { outcomes: rushOutcomes("shinpan") },
        onExhausted: { nextState: "normal", tag: "shinpanEnd", resultLabel: "運命の審判終了" },
      },

      rush: {
        id: "rush",
        label: "俺妹RUSH",
        mode: "countDown",
        maxAttempts: 104,
        probability: 1 / 50.2,
        actionLabel: "START",
        theme: "rush",
        accruesInvestment: false,
        isBaseState: false,
        isRushEntry: true,
        onHit: { outcomes: rushOutcomes("rush") },
        onExhausted: { nextState: "normal", tag: "rushEnd", resultLabel: "RUSH終了" },
      },

      premium: {
        id: "premium",
        label: "プレミアムRUSH",
        mode: "countDown",
        maxAttempts: 145,
        probability: 1 / 50.2,
        actionLabel: "START",
        theme: "rush",
        accruesInvestment: false,
        isBaseState: false,
        isRushEntry: true,
        onHit: {
          outcomes: [
            { weight: 0.15, rounds: 8, balls: 720, nextState: "premium", tag: "premium8r" },
            { weight: 0.15, rounds: 6, balls: 540, nextState: "premium", tag: "premium6r" },
            { weight: 0.2, rounds: 4, balls: 360, nextState: "premium", tag: "premium4r" },
            { weight: 0.5, rounds: 2, balls: 180, nextState: "premium", tag: "premium2r" },
          ],
        },
        onExhausted: { nextState: "zanHoryu", tag: "premiumEnd", resultLabel: "プレミアムRUSH終了・残保留4回へ" },
      },

      zanHoryu: {
        id: "zanHoryu",
        label: "残保留4回",
        mode: "countDown",
        maxAttempts: 4,
        probability: 1 / 50.2,
        actionLabel: "START",
        theme: "chance",
        accruesInvestment: false,
        isBaseState: false,
        isRushEntry: false,
        onHit: { outcomes: rushOutcomes("zan") },
        onExhausted: { nextState: "normal", tag: "zanEnd", resultLabel: "残保留終了" },
      },
    },

    distributionTables: {},

    payoutTable: { 8: 720, 6: 540, 4: 360, 2: 180 },
  });
})();
