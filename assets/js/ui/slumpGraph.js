// スランプグラフ（持ち玉の推移の折れ線）。横軸は総通常回転数、縦軸は持ち玉。
// データは core/slumpStore.js の点列 [[回転数, 持ち玉], ...] をそのまま受け取る。
// SVGで描くので、どの画面幅でもくっきり表示できる。幅は入れ物に合わせて描き直す。
// 0より上（プラス）は緑、下（マイナス）は赤で塗り分ける。
window.PachiSim = window.PachiSim || {};
PachiSim.ui = PachiSim.ui || {};

PachiSim.ui.SlumpGraph = (function () {
  const H = 180;
  const PAD = { left: 52, right: 14, top: 14, bottom: 26 };
  const SVGNS = "http://www.w3.org/2000/svg";

  // 目盛りの幅を「1・2・5の倍数」から選び、だいたいcount本に収まるようにする
  function niceStep(range, count) {
    const raw = range / Math.max(1, count);
    const pow = Math.pow(10, Math.floor(Math.log10(raw)));
    for (const m of [1, 2, 5, 10]) {
      if (m * pow >= raw) return m * pow;
    }
    return 10 * pow;
  }

  function fmtSigned(n) {
    const s = PachiSim.format.number(Math.abs(n));
    return n > 0 ? `+${s}` : n < 0 ? `-${s}` : "0";
  }

  function el(name, attrs, text) {
    const e = document.createElementNS(SVGNS, name);
    Object.entries(attrs || {}).forEach(([k, v]) => e.setAttribute(k, String(v)));
    if (text != null) e.textContent = text;
    return e;
  }

  function SlumpGraph(container) {
    this.container = container;
    this.points = [[0, 0]];
    this.uid = `slump${Math.floor(Math.random() * 1e9)}`;
    let timer = null;
    window.addEventListener("resize", () => {
      clearTimeout(timer);
      timer = setTimeout(() => this.render(this.points), 150);
    });
  }

  SlumpGraph.prototype.render = function (points) {
    this.points = points && points.length ? points : [[0, 0]];
    const c = this.container;
    c.innerHTML = "";
    if (this.points.length < 2) {
      const p = document.createElement("p");
      p.className = "slump-empty";
      p.textContent = "回すと、ここに持ち玉の推移が折れ線で出ます";
      c.appendChild(p);
      return;
    }

    const W = Math.max(260, Math.round(c.clientWidth || 320));
    const xs = this.points.map((p) => p[0]);
    const ys = this.points.map((p) => p[1]);
    const xMax = Math.max(100, ...xs);
    let yMin = Math.min(0, ...ys);
    let yMax = Math.max(0, ...ys);
    if (yMax - yMin < 1000) {
      yMax += 500;
      yMin -= 500;
    }
    const yStep = niceStep(yMax - yMin, 4);
    yMin = Math.floor(yMin / yStep) * yStep;
    yMax = Math.ceil(yMax / yStep) * yStep;
    const xStep = niceStep(xMax, 4);

    const plotW = W - PAD.left - PAD.right;
    const plotH = H - PAD.top - PAD.bottom;
    const sx = (x) => PAD.left + (x / xMax) * plotW;
    const sy = (y) => PAD.top + ((yMax - y) / (yMax - yMin)) * plotH;
    const zeroY = sy(0);

    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: "slump-svg", role: "img" });
    svg.setAttribute("aria-label", `スランプグラフ。現在の持ち玉は${fmtSigned(ys[ys.length - 1])}玉`);

    // 横の目盛り線と持ち玉の数字
    for (let y = yMin; y <= yMax + 1e-9; y += yStep) {
      const yy = sy(y);
      svg.appendChild(el("line", { x1: PAD.left, x2: W - PAD.right, y1: yy, y2: yy, class: y === 0 ? "slump-zero" : "slump-grid" }));
      svg.appendChild(el("text", { x: PAD.left - 6, y: yy + 3.5, class: "slump-label", "text-anchor": "end" }, fmtSigned(y)));
    }
    // 縦の目盛り（回転数）
    for (let x = xStep; x <= xMax + 1e-9; x += xStep) {
      const xx = sx(x);
      svg.appendChild(el("line", { x1: xx, x2: xx, y1: PAD.top, y2: H - PAD.bottom, class: "slump-grid" }));
      svg.appendChild(el("text", { x: xx, y: H - 8, class: "slump-label", "text-anchor": "middle" }, `${PachiSim.format.number(x)}`));
    }
    svg.appendChild(el("text", { x: PAD.left, y: H - 8, class: "slump-label", "text-anchor": "start" }, "回転"));

    // 0の線より上は緑、下は赤で塗る（同じ面を2回描いて、上下で切り抜く）
    const defs = el("defs");
    const clipUp = el("clipPath", { id: `${this.uid}-up` });
    clipUp.appendChild(el("rect", { x: 0, y: 0, width: W, height: Math.max(0, zeroY) }));
    const clipDown = el("clipPath", { id: `${this.uid}-down` });
    clipDown.appendChild(el("rect", { x: 0, y: zeroY, width: W, height: Math.max(0, H - zeroY) }));
    defs.appendChild(clipUp);
    defs.appendChild(clipDown);
    svg.appendChild(defs);

    const line = this.points.map((p, i) => `${i ? "L" : "M"}${sx(p[0]).toFixed(1)},${sy(p[1]).toFixed(1)}`).join(" ");
    const last = this.points[this.points.length - 1];
    const area = `${line} L${sx(last[0]).toFixed(1)},${zeroY.toFixed(1)} L${sx(0).toFixed(1)},${zeroY.toFixed(1)} Z`;
    svg.appendChild(el("path", { d: area, class: "slump-area slump-area--plus", "clip-path": `url(#${this.uid}-up)` }));
    svg.appendChild(el("path", { d: area, class: "slump-area slump-area--minus", "clip-path": `url(#${this.uid}-down)` }));
    svg.appendChild(el("path", { d: line, class: "slump-line" }));

    // 今の位置に点と数字
    const lx = sx(last[0]);
    const ly = sy(last[1]);
    svg.appendChild(el("circle", { cx: lx, cy: ly, r: 3.5, class: last[1] >= 0 ? "slump-dot is-plus" : "slump-dot is-minus" }));

    c.appendChild(svg);

    const summary = document.createElement("p");
    summary.className = "slump-summary";
    const maxY = Math.max(...ys);
    const minY = Math.min(...ys);
    summary.innerHTML = `<span>いま <strong class="${last[1] >= 0 ? "is-plus" : "is-minus"}">${fmtSigned(last[1])}玉</strong></span>` +
      `<span>最高 ${fmtSigned(maxY)}玉 ／ 最低 ${fmtSigned(minY)}玉</span>`;
    c.appendChild(summary);
  };

  return SlumpGraph;
})();
