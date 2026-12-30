// 第133号機: P 新世紀エヴァンゲリオン ～はじまりの記憶～PREMIUM MODEL（2027年1月12日導入 Bisty（ビスティ） ライト/V-ST機）
//
// 情報源: 1geki.jp（https://1geki.jp/pachinko/p_eva17_pm/、最終更新日 2026年12月25日）。
// スペック表・各モードの表の文字と、同ページの円グラフ画像3枚（p_eva17_pm_en1〜en3）と
// ゲームフロー図（p_eva17_pm_gameflow）をダウンロードしてReadツールで直接読み取った。
// 元になった eva17-hajimari.js とはスペックの作りがまったく違う（あちらはST157回の1種）ので、
// 状態は一から組んだ。
//
// 大当り確率（スペック表）: 通常時・時短中 約1/129.9、高確率（ST中） 約1/38.9
// 振り分け（円グラフ）:
//   ・通常時（ヘソ・特図1）: 10R 約1000個 → インパクトモード 約10% / 3R 約300個 → ユニゾンバトルモード（ST30回） 約59%
//                           / 3R 約300個 → ユニゾンバトルモード（時短30回） 約31%
//   ・ユニゾンバトル/インパクト/残保留中（電チュー・特図2）: 10R 約1000個 → 超インパクト 約4%
//                           / 10R 約1000個 → インパクト 約56% / 3R 約300個 → インパクト 約40%
//   ・超インパクトモード中（電チュー・特図2）: 10R 約1000個 約60% / 3R 約300個 約40%（いずれも超インパクト継続）
//
// 【ST＋時短＋残保留の順に状態を分けた理由】
// 継続率の注記に内訳がすべて書かれていて、素の計算と一致する:
//   ※2 インパクト: ST30回 約54.2% ＋ 時短100回 約53.8% ＋ 残保留 約3.0%（合算 約80%）
//   ※3 超インパクト: ST30回 約54.2% ＋ 時短160回 約71.0% ＋ 残保留 約3.0%（合算 約87%）
//   計算: 1-(1-1/38.9)^30≈54.2%、1-(1-1/129.9)^100≈53.8%、1-(1-1/129.9)^160≈71.0%、
//         1-(1-1/129.9)^4≈3.0%。合算するとインパクト≈79.5%、超インパクト≈87.1%。
// ST（1/38.9）と時短（1/129.9）は確率が違うので、ST30回→時短→残保留4回→通常 と状態を分けた。
//
// 【ユニゾンバトルモードの残保留】ユニゾンバトルの表には残保留の記載が無いが、インパクトモード
// 突入率の注記「※1 インパクトモード突入率約10%にST30回での引き戻し率約54.2%と時短30回での
// 引き戻し率約20.7%と残保留での引き戻し約3.0%を合わせた合算値」に残保留が含まれている。
// 計算: 0.10 + 0.59×(54.2%＋(1-54.2%)×3.0%) + 0.31×(20.7%＋(1-20.7%)×3.0%) ≈ 50.0% で、
// 公表の約50%と一致するため、ユニゾンバトル（ST・時短とも）の後にも残保留4回を置いた。
// ユニゾンバトルを外しきった後の移行先の記載は無いが、時短回数は「160回 or 100回 or 30回」のみで
// 他の時短が無いため、残保留も外れれば通常へ。
//
// 【残保留での当たり】注記「※ 残保留での引き戻しはインパクトモードに突入」に従い、移行先はすべて
// インパクトモード。出玉は円グラフ「ユニゾンバトルモード/インパクトモード/残保留中」の10R・3Rの
// 比率（4%＋56%＝60%が10R、40%が3R）を使い、4%の超インパクト行きもこの注記どおりインパクトに
// まとめた（超インパクト後の残保留も同じ。注記がモードを区別していないため）。
//
// 【出玉は「実獲得個数」を採用】表の「払い出し個数（実獲得個数）」: 10R 約1000個（約900個）、
// 3R 約300個（約270個）。
//
// 【spinsPer1000Yen】ボーダーは「現在調査中」で、デカヘソ等の「回る」記載も無いため既定値16のまま。
window.PachiSim = window.PachiSim || {};

(function () {
  // ユニゾンバトル・インパクトモード中の振り分け
  function impactOutcomes(prefix) {
    return [
      {
        weight: 0.04,
        rounds: 10,
        balls: 900,
        nextState: "superSt",
        tag: prefix + "ToSuper",
        resultNote: "超インパクトモード突入",
      },
      { weight: 0.56, rounds: 10, balls: 900, nextState: "impactSt", tag: prefix + "10r", resultNote: "インパクトモード" },
      { weight: 0.4, rounds: 3, balls: 270, nextState: "impactSt", tag: prefix + "3r", resultNote: "インパクトモード" },
    ];
  }

  // 超インパクトモード中の振り分け
  const superOutcomes = () => [
    { weight: 0.6, rounds: 10, balls: 900, nextState: "superSt", tag: "super10r" },
    { weight: 0.4, rounds: 3, balls: 270, nextState: "superSt", tag: "super3r" },
  ];

  function stState(id, label, nextOnExhausted, outcomes, isRushEntry, theme) {
    return {
      id,
      label,
      mode: "countDown",
      maxAttempts: 30,
      probability: 1 / 38.9,
      actionLabel: "START",
      theme,
      accruesInvestment: false,
      isBaseState: false,
      isRushEntry,
      onHit: { outcomes },
      onExhausted: { nextState: nextOnExhausted, tag: id + "End", resultLabel: label + "終了" },
    };
  }

  function jitanState(id, label, attempts, nextOnExhausted, outcomes, isRushEntry, theme) {
    return {
      id,
      label,
      mode: "countDown",
      maxAttempts: attempts,
      probability: 1 / 129.9,
      actionLabel: "START",
      theme,
      accruesInvestment: false,
      isBaseState: false,
      isRushEntry,
      onHit: { outcomes },
      onExhausted: { nextState: nextOnExhausted, tag: id + "End", resultLabel: label + "終了" },
    };
  }

  PachiSim.machineRegistry.register({
    id: "p-eva17-pm",
    slug: "p-eva17-pm",
    name: "P 新世紀エヴァンゲリオン ～はじまりの記憶～PREMIUM MODEL",
    nameKana: "ぴーしんせいきえゔぁんげりおんはじまりのきおくぷれみあむもでる",
    aliases: [
      "エヴァ17 PREMIUM",
      "エヴァ17 プレミアム",
      "エヴァ プレミアムモデル",
      "はじまりの記憶 PREMIUM MODEL",
      "エヴァ17 ライト",
      "エヴァ ライト",
      "エヴァ新台",
    ],
    manufacturer: { id: "besty", name: "ビスティ" },
    releaseYear: 2027,
    releaseDate: "2027-01-12",
    category: "パチンコ（ライト・V-ST機）",

    spinsPer1000Yen: 16,
    baseStateId: "normal",

    highlights:
      "1/129.9のライトで、初当たりは必ず右打ちへ。約10%はいきなりインパクトモード、残りは30回のユニゾンバトルを経由し、トータル約50%でインパクトモード（ST30回+時短100回・継続約80%）。当たりの約4%で超インパクトモード（ST30回+時短160回・継続約87%）に上がる。",

    rules: [
      "通常時・時短中の大当り確率：約1/129.9",
      "ST中（高確率）の大当り確率：約1/38.9",
      "ユニゾンバトルモード：ST30回（奇数図柄揃い）または時短30回（偶数図柄揃い）",
      "インパクトモード：ST30回+時短100回、継続率約80%（残保留込み）",
      "超インパクトモード：ST30回+時短160回、継続率約87%（残保留込み）",
      "インパクトモード突入率：約50%（ユニゾンバトルでの引き戻し込み）",
      "通常時の振り分け（ヘソ入賞時）：10R・実獲得約900個でインパクトへが約10%、3R・約270個でユニゾンバトル(ST)へが約59%、3R・約270個でユニゾンバトル(時短)へが約31%",
      "ユニゾンバトル・インパクト中の振り分け：10R・約900個で超インパクトへが約4%、10R・約900個でインパクトへが約56%、3R・約270個でインパクトへが約40%",
      "超インパクト中の振り分け：10R・約900個が約60%、3R・約270個が約40%（いずれも継続）",
      "ST・時短の後に残保留4回（約1/129.9）。残保留で当たればインパクトモードへ、外れれば通常へ",
    ],

    states: {
      normal: {
        id: "normal",
        label: "通常",
        mode: "countUp",
        maxAttempts: null,
        probability: 1 / 129.9,
        actionLabel: "START",
        theme: "normal",
        accruesInvestment: true,
        isBaseState: true,
        isRushEntry: false,
        onHit: {
          outcomes: [
            { weight: 0.1, rounds: 10, balls: 900, nextState: "impactSt", tag: "toImpact", resultNote: "インパクトモード" },
            { weight: 0.59, rounds: 3, balls: 270, nextState: "unisonSt", tag: "toUnisonSt", resultNote: "ユニゾンバトル（ST）" },
            { weight: 0.31, rounds: 3, balls: 270, nextState: "unisonJitan", tag: "toUnisonJitan", resultNote: "ユニゾンバトル（時短）" },
          ],
        },
        onExhausted: null,
      },

      unisonSt: stState("unisonSt", "ユニゾンバトル（ST）", "zanHoryu", impactOutcomes("unisonSt"), false, "chance"),
      unisonJitan: jitanState("unisonJitan", "ユニゾンバトル（時短）", 30, "zanHoryu", impactOutcomes("unisonJitan"), false, "chance"),

      impactSt: stState("impactSt", "インパクトモード（ST）", "impactJitan", impactOutcomes("impactSt"), true, "rush"),
      impactJitan: jitanState("impactJitan", "インパクトモード（時短）", 100, "zanHoryu", impactOutcomes("impactJitan"), true, "rush"),

      superSt: stState("superSt", "超インパクトモード（ST）", "superJitan", superOutcomes(), true, "rush"),
      superJitan: jitanState("superJitan", "超インパクトモード（時短）", 160, "zanHoryu", superOutcomes(), true, "rush"),

      zanHoryu: jitanState(
        "zanHoryu",
        "残保留4回",
        4,
        "normal",
        [
          { weight: 0.6, rounds: 10, balls: 900, nextState: "impactSt", tag: "zan10r", resultNote: "インパクトモード" },
          { weight: 0.4, rounds: 3, balls: 270, nextState: "impactSt", tag: "zan3r", resultNote: "インパクトモード" },
        ],
        false,
        "chance"
      ),
    },

    distributionTables: {},

    payoutTable: { 10: 900, 3: 270 },
  });
})();
