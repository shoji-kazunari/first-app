// スランプグラフ（持ち玉の推移）の記録。機種(slug)ごと・日付ごとに保存し、
// 日付が変わったら「本日の成績」と一緒に空から始める。
// 1点 = [総通常回転数, 持ち玉]。大当たりのときは「当たる直前」と「出玉を足した後」の
// 2点を同じ回転数で記録するので、グラフ上では縦にジャンプして見える（実機のスランプグラフと同じ形）。
// localStorageが使えない環境でも例外を投げず、そのページを開いている間だけの記録で続ける。
window.PachiSim = window.PachiSim || {};

PachiSim.slumpStore = (function () {
  const PREFIX = "pachisim:slump:";
  const MAX_POINTS = 2000; // これを超えたら間引く（古い区間を半分にする）

  function safeGetItem(key) {
    try {
      return localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  }

  function safeSetItem(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (e) {
      // 保存できない環境ではメモリ上の記録だけで続ける
    }
  }

  function start() {
    return [[0, 0]];
  }

  function load(slug, dateKey) {
    const raw = safeGetItem(PREFIX + slug);
    if (!raw) return start();
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.date !== dateKey || !Array.isArray(parsed.points) || !parsed.points.length) {
        return start();
      }
      return parsed.points.filter((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite));
    } catch (e) {
      return start();
    }
  }

  // 点数が多くなりすぎたら、最新の半分はそのまま残し、古い半分を1つおきに間引く。
  // 縦のジャンプ（同じ回転数の2点）は形が崩れないよう、間引きの対象から外す。
  function thin(points) {
    if (points.length <= MAX_POINTS) return points;
    const half = Math.floor(points.length / 2);
    const older = points.slice(0, half).filter((p, i, arr) => {
      if (i === 0) return true;
      const prev = arr[i - 1];
      const next = arr[i + 1];
      const inJump = (prev && prev[0] === p[0]) || (next && next[0] === p[0]);
      return inJump || i % 2 === 0;
    });
    return older.concat(points.slice(half));
  }

  // 新しい点を足す。直前と全く同じ点なら足さない。
  function append(slug, dateKey, points, x, y) {
    const last = points[points.length - 1];
    if (last && last[0] === x && last[1] === y) return points;
    const next = thin(points.concat([[x, y]]));
    safeSetItem(PREFIX + slug, JSON.stringify({ date: dateKey, points: next }));
    return next;
  }

  function reset(slug, dateKey) {
    const points = start();
    safeSetItem(PREFIX + slug, JSON.stringify({ date: dateKey, points }));
    return points;
  }

  return { load, append, reset };
})();
