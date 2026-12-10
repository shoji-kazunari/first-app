// 機種ページに載せる「シミュレーションで見る◯◯」の数値を、生成時に計算する。
//
// 機種ページは雛形が共通で、スペック以外の文章が少ない。AdSenseの審査で
// 「有用性の低いコンテンツ」「複製されたコンテンツ」と判定されたため、
// このサイトにしか無い情報として、実際のエンジン（core/stateEngine.js）で
// 初当たりから通常へ戻るまでを大量に回した結果をページに書き込む。
//
// ・乱数は機種ごとに固定のシード（slugから作る）を使う。同じデータ・同じエンジンなら
//   毎回同じ数値になるので、`build-machine-pages.js --check` が誤って差分を出さない。
// ・数値が変わるのは、機種データかエンジンを直したときだけ（それは意図した変化）。
"use strict";

// 1機種あたりの試行回数（初当たり→通常へ戻る、を1回と数える）。4000回では機種によって
// RUSH突入率が公表値から3%近くずれることがあった（乱数の種の当たり外れ）ため、10000回にした。
// 全機種をいちから計算すると数分かかるので、結果は machine-stats.cache.json に保存し、
// 機種データ・エンジン・このファイルのどれかが変わった機種だけ計算し直す。
const CYCLES = 10000;
// 1サイクルで回す上限（当たり・消化の回数）。通常へ戻らない作りの状態（「次回まで」を
// 自分自身へ戻り続ける無期限状態として持つ機種など）があると、サイクルが終わらない。
// その場合は数値を出さない（computeMachineStatsがnullを返す）。
const MAX_ACTIONS_PER_CYCLE = 5000;

function seedFromSlug(slug) {
  let h = 2166136261;
  for (let i = 0; i < slug.length; i++) {
    h ^= slug.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// 1サイクル: 通常（基点状態）にいるところから、1回以上当たったあと再び基点状態へ
// 戻るまで。左打ち（accruesInvestment）の状態で回した回転数を投資回転数として数える。
function simulate(PachiSim, machine) {
  const engine = PachiSim.engine;
  const rng = PachiSim.rng.createSeededRng(seedFromSlug(machine.slug));
  const base = machine.baseStateId;
  const cycles = [];
  let session = engine.createSession(machine);

  for (let c = 0; c < CYCLES; c++) {
    let investSpins = 0;
    let balls = 0;
    let hits = 0;
    let rush = false;
    let ended = false;
    for (let a = 0; a < MAX_ACTIONS_PER_CYCLE; a++) {
      const state = machine.states[session.stateId];
      const r = engine.resolveAction(session, machine, rng);
      if (state.accruesInvestment) investSpins += r.outcome.attempts;
      if (r.outcome.type === "hit") {
        hits += 1;
        balls += r.outcome.balls || 0;
      }
      session = r.newSession;
      if (machine.states[session.stateId].isRushEntry) rush = true;
      if (hits > 0 && session.stateId === base) {
        ended = true;
        break;
      }
    }
    if (!ended) return null;
    cycles.push({ investSpins, balls, hits, rush });
  }
  return cycles;
}

function summarize(machine, cycles) {
  const n = cycles.length;
  const sum = (f) => cycles.reduce((s, c) => s + f(c), 0);
  const rushCycles = cycles.filter((c) => c.rush);
  const spinsPer1000Yen = machine.spinsPer1000Yen || 16;
  const avgInvestSpins = sum((c) => c.investSpins) / n;
  const buckets = [
    { label: "1,000個未満", test: (b) => b < 1000 },
    { label: "1,000〜2,999個", test: (b) => b >= 1000 && b < 3000 },
    { label: "3,000〜4,999個", test: (b) => b >= 3000 && b < 5000 },
    { label: "5,000〜9,999個", test: (b) => b >= 5000 && b < 10000 },
    { label: "10,000個以上", test: (b) => b >= 10000 },
  ].map((bk) => ({ label: bk.label, rate: cycles.filter((c) => bk.test(c.balls)).length / n }));
  return {
    cycles: n,
    avgInvestSpins,
    avgInvestYen: (avgInvestSpins / spinsPer1000Yen) * 1000,
    avgBalls: sum((c) => c.balls) / n,
    rushRate: rushCycles.length / n,
    avgHitsInRush: rushCycles.length ? rushCycles.reduce((s, c) => s + c.hits, 0) / rushCycles.length : null,
    over10000: buckets[4].rate,
    buckets,
  };
}

// 通常へ戻らないサイクルがあった機種はnull（ページにセクションを出さない）
function computeMachineStats(PachiSim, machine) {
  const cycles = simulate(PachiSim, machine);
  return cycles ? summarize(machine, cycles) : null;
}

// ---- キャッシュ ----
// キーは「このファイル・乱数・エンジン・その機種のデータファイル」の中身のハッシュ。
// どれか1つでも変われば計算し直す（古い数値が残り続けることはない）。
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const ROOT = path.resolve(__dirname, "..");
const CACHE_PATH = path.join(__dirname, "machine-stats.cache.json");
const SHARED_SOURCES = [
  path.join(__dirname, "machine-stats.js"),
  path.join(ROOT, "assets", "js", "core", "rng.js"),
  path.join(ROOT, "assets", "js", "core", "stateEngine.js"),
];

function cacheKey(machineFilePath) {
  const h = crypto.createHash("sha1");
  SHARED_SOURCES.concat([machineFilePath]).forEach((f) => h.update(fs.readFileSync(f)));
  return h.digest("hex");
}

// machines: [{machine, filePath}]。戻り値: { stats: Map(slug -> stats|null), cacheContent, recomputed }
function computeAllWithCache(PachiSim, entries) {
  let cache = {};
  if (fs.existsSync(CACHE_PATH)) cache = JSON.parse(fs.readFileSync(CACHE_PATH, "utf8"));
  const next = {};
  const stats = new Map();
  let recomputed = 0;
  entries.forEach(({ machine, filePath }) => {
    const key = cacheKey(filePath);
    const hit = cache[machine.slug];
    let value;
    if (hit && hit.key === key) {
      value = hit.stats;
    } else {
      value = computeMachineStats(PachiSim, machine);
      recomputed += 1;
    }
    next[machine.slug] = { key, stats: value };
    stats.set(machine.slug, value);
  });
  const sorted = {};
  Object.keys(next).sort().forEach((k) => (sorted[k] = next[k]));
  return { stats, cacheContent: JSON.stringify(sorted, null, 1) + "\n", cachePath: CACHE_PATH, recomputed };
}

module.exports = { computeMachineStats, computeAllWithCache, CYCLES };
