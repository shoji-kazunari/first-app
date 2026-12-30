// 第134号機: e ゴジラ対エヴァンゲリオン ～WIND BURST～（2026年12月21日導入 Bisty（ビスティ） スマパチ/ラッキートリガー）
//
// 情報源: 1geki.jp（https://1geki.jp/pachinko/e_godzilleva_wb/、最終更新日 2026年12月22日）と
// P-WORLD（https://www.p-world.co.jp/machine/database/10620、2026年12月30日更新）。
// 1gekiの円グラフ画像（e_godzilleva_wb_en1〜en9・en11）とゲームフロー図をダウンロードして
// Readツールで直接読み取り、対戦相手別の表はP-WORLDの表とも一致することを確かめた。
//
// 確率: 通常時 図柄揃い 約1/399.9（大当たり約1/349.9は図柄揃いにチャージを含む値。図柄揃いを採用＝
//       e-danberu2.jsと同じ）、暴風ZONE 図柄揃い 約1/249（大当たり約1/229はチャージ・C時短当りを含む）
// 振り分け（円グラフ・払い出し）:
//   ・通常時（ヘソ）: 約1500個→G-BATTLE RUSH 約49.7% / 約1500個→通常（時短なし） 約49.7%
//                     / 約300個（チャージ）→RUSH 約0.6%（RUSH突入率 約50.3%と一致）
//   ・暴風ZONE中（電チュー）: 暴風アタック→RUSH 約37.7% / 約1500個→RUSH 約31.0%
//                     / 約1500個→暴風ZONE 約31.0% / チャージ→RUSH 約0.3%（RUSH引き戻し 約69%と一致）
//   ・暴風アタック: 約7500個 2.0% / 約6000個 15.0% / 約4500個 34.0% / 約3000個 35.0% / 約1500個 14.0%
//   ・RUSH中の対戦相手別（継続期待度・実質大当たり確率・暴風アタック/1500個）:
//       メカキングギドラ 約71%・約1/25.6・40/60、スペースゴジラ 約74%・約1/23.7・35/65、
//       ヘドラ 約78%・約1/21.4・30/70、マンダ 約81%・約1/19.7・25/75、
//       デストロイア 約80%・約1/19.7・50/50、ガイガンレクス 約90%・約1/13.8・61/39
// 暴風ZONE: RUSH終了後の40回転（左打ち）。1-(1-1/249)^40≈14.9%で、公表の引き戻し率 約14.8%と一致。
//
// 【RUSHの回数】RUSHは「ST30回+α」（αはリーチが外れても増えるEX分）。相手ごとに、
// 実質大当たり確率で継続期待度に届く回数を求めると31〜32回になり（30回+α）、その回数のST
// とした: メカキングギドラ31回（≈70.9%）、スペースゴジラ31回（≈73.7%）、ヘドラ32回（≈78.4%）、
// マンダ32回（≈81.1%）、デストロイア31回（≈80.1%）、ガイガンレクス31回（≈90.3%）。
//
// 【対戦相手が選ばれる割合（公表なし・依頼者の指示で決めた値）】
// 1geki・P-WORLDとも、相手が選ばれる割合は載っていない（「継続するたびに対戦する怪獣が選択され」
// 「初回の対戦相手は必ずデストロイア」「暴風ATTACK後はデストロイアに移行しやすい」のみ）。
// 依頼者の指示（2026-12-30）により、相手ごとの継続率から全体の継続率 約80.5%（公表）になるように決めた:
//   ・全体の継続率は「RUSHの平均継続率約78%と暴風ZONEでの引き戻し率約14.8%の合算値」。
//     暴風ZONEからRUSHへ戻る割合は、ZONE中に当たる約14.9%のうち約69%がRUSH、約31%はZONEの
//     やり直しなので、0.149×0.69÷(1-0.149×0.31)≈10.7%。
//   ・RUSHに入るたびの最初の相手はデストロイア（約80%）で固定なので、選ぶ割合だけでなくそれも込みで
//     合わせた。ガイガンレクス（継続約90%）だけを6%、残りの5体を18.8%ずつにすると、このデータを
//     100万回動かしたときの全体の継続率（RUSHが続いた回数÷(続いた回数＋通常に戻った回数)）が約80.5%。
//     このとき2回目以降の相手の平均継続率は 0.188×(70.9+73.7+78.4+81.1+80.1)%＋0.06×90.3%≈77.7%で、
//     公表の「平均継続率約78%」とも合う。
//   ・RUSHに入るたび（通常時からも暴風ZONEからも）最初の相手はデストロイア。
//   ・「暴風ATTACK後はデストロイアに移行しやすい」は度合いの数字が無いため反映していない。
//
// 【入れていないもの】もう1つのRUSH「ゴジラVSカイザーギドラMODE」は「継続率と出玉振り分けは
// 非告知」のシークレットタイプで数字が無いため入れていない。
//
// 【出玉は「実獲得個数」を採用】10R 約1500個（約1400個）、2R 約300個（約280個）。暴風アタックの
// 約3000〜7500個は「1500個×2〜5回」なので、実獲得も1400個×2〜5回（2800〜7000個）とした。
//
// 【spinsPer1000Yen】デカヘソ等の「回る」記載が無いため既定値16のまま。
window.PachiSim = window.PachiSim || {};

(function () {
  // 対戦相手: [状態id, 表示名, 実質大当たり確率, ST回数, 暴風アタックの割合, 選ばれる割合]
  const OPPONENTS = [
    ["vsMecha", "メカキングギドラ", 1 / 25.6, 31, 0.4, 0.188],
    ["vsSpace", "スペースゴジラ", 1 / 23.7, 31, 0.35, 0.188],
    ["vsHedorah", "ヘドラ", 1 / 21.4, 32, 0.3, 0.188],
    ["vsManda", "マンダ", 1 / 19.7, 32, 0.25, 0.188],
    ["vsDestoroyah", "デストロイア", 1 / 19.7, 31, 0.5, 0.188],
    ["vsGigan", "ガイガンレクス", 1 / 13.8, 31, 0.61, 0.06],
  ];
  const FIRST = "vsDestoroyah";

  // 暴風アタックの出玉（1500個×n回、実獲得1400個×n回）
  const ATTACK = [
    [5, 0.02],
    [4, 0.15],
    [3, 0.34],
    [2, 0.35],
    [1, 0.14],
  ];

  function attackOutcome(n, weight, nextState, tag, resultNote) {
    const o = { weight, rounds: 10, balls: 1400 * n, nextState, tag, resultNote };
    if (n > 1) o.displayRounds = 10 * n;
    return o;
  }

  // RUSH中の当たり: 出玉（暴風アタック or 1500個）× 次の対戦相手
  function rushOutcomes(attackShare) {
    const list = [];
    for (const [nextId, nextName, , , , pick] of OPPONENTS) {
      const note = "次の相手：" + nextName;
      for (const [n, w] of ATTACK) {
        list.push(attackOutcome(n, attackShare * w * pick, nextId, "attack" + n + "To" + nextId, "暴風アタック／" + note));
      }
      list.push({ weight: (1 - attackShare) * pick, rounds: 10, balls: 1400, nextState: nextId, tag: "r10To" + nextId, resultNote: note });
    }
    return list;
  }

  const states = {
    normal: {
      id: "normal",
      label: "通常",
      mode: "countUp",
      maxAttempts: null,
      probability: 1 / 399.9,
      actionLabel: "START",
      theme: "normal",
      accruesInvestment: true,
      isBaseState: true,
      isRushEntry: false,
      onHit: {
        outcomes: [
          { weight: 0.497, rounds: 10, balls: 1400, nextState: FIRST, tag: "toRush", resultNote: "G-BATTLE RUSH（vsデストロイア）" },
          { weight: 0.497, rounds: 10, balls: 1400, nextState: "normal", tag: "toNormal" },
          { weight: 0.006, rounds: 2, balls: 280, nextState: FIRST, tag: "chargeToRush", resultNote: "チャージからRUSH" },
        ],
      },
      onExhausted: null,
    },

    zone: {
      id: "zone",
      label: "暴風ZONE",
      mode: "countDown",
      maxAttempts: 40,
      probability: 1 / 249,
      actionLabel: "START",
      theme: "chance",
      // 暴風ZONEは「左打ちで消化」なので、回した分だけ玉が減る。
      accruesInvestment: true,
      isBaseState: false,
      // 暴風ZONEでの当たりは「引き戻し」と呼ばれるが、手前のRUSHとは別の一撃として扱う
      // （依頼者確認 2026-12-30）。RUSHを抜けて暴風ZONEに入った時点で一撃（連チャン数・出玉）を
      // 締めてRESULTを出し、暴風ZONEでの当たりは新しい一撃として数え始める
      // （pa-ainofujichaku-sweet.jsと同じresetsStreak）。
      resetsStreak: true,
      isRushEntry: false,
      onHit: {
        outcomes: [
          ...ATTACK.map(([n, w]) => attackOutcome(n, 0.377 * w, FIRST, "zoneAttack" + n, "暴風アタック／RUSH引き戻し")),
          { weight: 0.31, rounds: 10, balls: 1400, nextState: FIRST, tag: "zoneToRush", resultNote: "RUSH引き戻し" },
          { weight: 0.31, rounds: 10, balls: 1400, nextState: "zone", tag: "zoneAgain", resultNote: "暴風ZONE再セット" },
          { weight: 0.003, rounds: 2, balls: 280, nextState: FIRST, tag: "zoneCharge", resultNote: "チャージからRUSH" },
        ],
      },
      onExhausted: { nextState: "normal", tag: "zoneEnd", resultLabel: "暴風ZONE終了" },
    },
  };

  for (const [id, name, prob, st, attackShare] of OPPONENTS) {
    states[id] = {
      id,
      label: "G-BATTLE RUSH（vs" + name + "）",
      mode: "countDown",
      maxAttempts: st,
      probability: prob,
      actionLabel: "START",
      theme: "rush",
      accruesInvestment: false,
      isBaseState: false,
      isRushEntry: true,
      onHit: { outcomes: rushOutcomes(attackShare) },
      onExhausted: { nextState: "zone", tag: id + "End", resultLabel: "RUSH終了・暴風ZONEへ" },
    };
  }

  PachiSim.machineRegistry.register({
    id: "e-godzilleva-wb",
    slug: "e-godzilleva-wb",
    name: "e ゴジラ対エヴァンゲリオン ～WIND BURST～",
    nameKana: "いーごじらたいえゔぁんげりおんういんどばーすと",
    aliases: [
      "ゴジエヴァ3",
      "ゴジエヴァ WIND BURST",
      "ゴジエヴァ ウィンドバースト",
      "ゴジラ対エヴァンゲリオン3",
      "ウィンドバースト",
      "WIND BURST",
      "暴風ATTACK",
      "ゴジエヴァ新台",
    ],
    manufacturer: { id: "besty", name: "ビスティ" },
    releaseYear: 2026,
    releaseDate: "2026-12-21",
    category: "スマパチ（ラッキートリガー・一種二種混合機）",

    spinsPer1000Yen: 16,
    baseStateId: "normal",

    highlights:
      "RUSHは当たるたびに対戦する怪獣が選ばれ、相手ごとに継続期待度（約71〜90%）と暴風アタック（最大約7500個）の割合が変わる。RUSHが終わっても40回転の暴風ZONEで約15%の引き戻しがあり、全体の継続率は約80.5%。",

    rules: [
      "通常時の図柄揃い確率：約1/399.9（大当たり確率は約1/349.9）",
      "RUSH突入率：約50.3%（チャージからの突入を含む）",
      "G-BATTLE RUSH：ST30回+α、継続率約80.5%（平均継続率約78%＋暴風ZONEでの引き戻し）",
      "RUSH中の相手別：メカキングギドラ 約71%（1/25.6）、スペースゴジラ 約74%（1/23.7）、ヘドラ 約78%（1/21.4）、マンダ 約81%（1/19.7）、デストロイア 約80%（1/19.7）、ガイガンレクス 約90%（1/13.8）",
      "RUSH中の暴風アタックの割合：メカキングギドラ40%、スペースゴジラ35%、ヘドラ30%、マンダ25%、デストロイア50%、ガイガンレクス61%（残りは約1500個）",
      "暴風アタックの出玉：約7500個2%、約6000個15%、約4500個34%、約3000個35%、約1500個14%",
      "暴風ZONE：RUSH終了後の左打ち40回転（約1/249、回した分だけ玉が減る）。当たりの約69%でRUSHへ、約31%で暴風ZONEをやり直し",
      "暴風ZONEでの当たり（引き戻し）は、手前のRUSHとは別の一撃として数える（RUSHを抜けた時点でRESULTを出す）",
      "対戦相手が選ばれる割合は公表されていないため、全体の継続率が約80.5%になるよう、ガイガンレクス6%・ほかの5体18.8%ずつとしている（最初の相手は必ずデストロイア）",
      "シークレットの「ゴジラVSカイザーギドラMODE」は数字が非公表のため未実装",
    ],

    states,

    distributionTables: {},

    payoutTable: { 10: 1400, 2: 280 },
  });
})();
