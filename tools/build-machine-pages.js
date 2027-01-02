#!/usr/bin/env node
// 機種ページ（machines/<slug>/index.html）を、テンプレート1枚から生成する。
//
// 機種ページは機種名・メーカー名・slug以外まったく同じ内容で、機種を増やすたびに
// 130行のHTMLをコピーしていた。10機種になると共通レイアウトの修正1回につき
// 10ファイル直すことになるので、雛形を1枚だけ持ってここから展開する。
//
// あわせてTOP（index.html）の機種データ読み込み行も書き換える。
// これで機種の追加は「assets/js/data/machines/<slug>.js を書いて、このスクリプトを
// 実行する」の2手で済む。
//
// 各ページのcanonical（検索エンジンに伝える正式なURL）も、ここでまとめて
// config.siteBaseUrl から組み立て直す。ページごとに手書きしていると、公開先が
// サブパス配下(/first-app/)であることを忘れて実在しないURLを宣言してしまうため
// （実際に一度そうなっていた）。独自ドメインへ移すときも、configの1行を直して
// このスクリプトを流せば全ページが揃う。
//
// 使い方:
//   node tools/build-machine-pages.js          生成して書き込む
//   node tools/build-machine-pages.js --check  生成物とファイルの差分を報告するだけ（書き込まない）
//
// 機種の一覧は assets/js/data/machines/*.js を実際に読み込んで取得するので、
// このスクリプト側に機種名を書き足す必要はない。
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { computeAllWithCache, CYCLES } = require("./machine-stats");

const ROOT = path.resolve(__dirname, "..");
const MACHINE_DATA_DIR = path.join(ROOT, "assets", "js", "data", "machines");
const TEMPLATE_PATH = path.join(__dirname, "machine-page.template.html");
const TOP_MARKER_START = "<!-- machines:start -->";
const TOP_MARKER_END = "<!-- machines:end -->";

// 雛形から作らない手書きのページ。canonicalの貼り直しだけここで面倒を見る。
const STATIC_PAGES = [
  "index.html",
  path.join("privacy", "index.html"),
  path.join("yosou", "index.html"),
  path.join("naniutsu", "index.html"),
  path.join("about", "index.html"),
  path.join("unei", "index.html"),
  path.join("guide", "index.html"),
];

// 機種データの読み込み行（machines:start/end）を持つページ。
// srcPrefix: そのページから見たassetsまでの相対パス
const MACHINE_LIST_PAGES = [
  { relativePath: "index.html", srcPrefix: "", label: "index.html" },
  { relativePath: path.join("tests", "index.html"), srcPrefix: "../", label: "tests/index.html" },
  { relativePath: path.join("naniutsu", "index.html"), srcPrefix: "../", label: "naniutsu/index.html" },
];

const CANONICAL_PATTERN = /<link rel="canonical" href="[^"]*">/;

// 機種データファイルはブラウザ用に書かれている（windowとPachiSim.machineRegistryが
// 前提）。同じ形の入れ物を用意して、そのまま読み込ませる。
function loadSite() {
  const context = {};
  context.window = context; // ブラウザと同じく window.X が素の X として見えるようにする
  context.console = console;
  vm.createContext(context);

  const run = (filePath) => vm.runInContext(fs.readFileSync(filePath, "utf8"), context, {
    filename: filePath,
  });

  run(path.join(ROOT, "assets", "js", "core", "config.js"));
  run(path.join(ROOT, "assets", "js", "core", "format.js"));
  // 「シミュレーションで見る」欄の計算に、ブラウザと同じ抽選エンジンを使う
  run(path.join(ROOT, "assets", "js", "core", "rng.js"));
  run(path.join(ROOT, "assets", "js", "core", "stateEngine.js"));

  const machines = [];
  const machineFiles = new Map(); // slug -> データファイルのパス（統計のキャッシュキーに使う）
  let currentFile = null;
  context.PachiSim.machineRegistry = {
    register(machine) {
      machines.push(machine);
      machineFiles.set(machine.slug, currentFile);
      return machine;
    },
  };

  fs.readdirSync(MACHINE_DATA_DIR)
    .filter((f) => f.endsWith(".js"))
    .sort()
    .forEach((f) => {
      currentFile = path.join(MACHINE_DATA_DIR, f);
      run(currentFile);
    });

  return {
    machines,
    machineFiles,
    PachiSim: context.PachiSim,
    format: context.PachiSim.format,
    siteTitle: context.PachiSim.config.siteTitle,
    siteBaseUrl: context.PachiSim.config.siteBaseUrl,
  };
}

// meta descriptionは、その機種の「通常以外の状態」の名前から組み立てる。
// 機種データ側にpageDescriptionがあればそちらを優先する。
function describeMachine(machine) {
  if (machine.pageDescription) return machine.pageDescription;
  const stageLabels = Object.keys(machine.states)
    .filter((id) => !machine.states[id].isBaseState)
    .map((id) => machine.states[id].label);
  return `${machine.name}のスペックをもとに、初当たり・${stageLabels.join(
    "・"
  )}をボタン操作で疑似体験できます。`;
}

// そのファイルが公開されたときのURL。ディレクトリ内のindex.htmlは、
// ファイル名を出さずにディレクトリのURLで参照されるので末尾はスラッシュにする。
//   index.html                     -> <base>/
//   privacy/index.html             -> <base>/privacy/
//   machines/<slug>/index.html     -> <base>/machines/<slug>/
function canonicalUrlFor(relativePath, siteBaseUrl) {
  // configに末尾スラッシュ付きで書かれても「//privacy/」にならないようにする
  const base = siteBaseUrl.replace(/\/+$/, "");
  const dir = path.dirname(relativePath).split(path.sep).join("/");
  return dir === "." ? `${base}/` : `${base}/${dir}/`;
}

// 雛形から作らない手書きページ用。canonicalの行を丸ごと差し替える。
// （雛形から作るページは{{CANONICAL}}で埋めるので、こちらは通らない）
// canonicalの行が無いページは、そのまま（何も足さない）。
function withCanonical(html, relativePath, siteBaseUrl) {
  if (!CANONICAL_PATTERN.test(html)) return html;
  const url = canonicalUrlFor(relativePath, siteBaseUrl);
  return html.replace(CANONICAL_PATTERN, `<link rel="canonical" href="${url}">`);
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// 見出しに出す基本確率。machine.js の見出しと同じ決め方（displayProbability優先）。
function baseProbabilityLabel(machine, format) {
  const base = machine.states[machine.baseStateId];
  const p = base.displayProbability != null ? base.displayProbability : base.probability;
  return format.probabilityFraction(p);
}

// 新しい順（導入日の降順、同日は名前順）
function byReleaseDesc(a, b) {
  const da = a.releaseDate || "";
  const db = b.releaseDate || "";
  if (da !== db) return da < db ? 1 : -1;
  return a.name.localeCompare(b.name, "ja");
}

// 機種へのリンク行（TOPの一覧と同じ見た目 .machine-link）。hrefPrefix はそのページから見たサイト直下
function machineLinkItem(machine, format, hrefPrefix, { showReleaseDate = false } = {}) {
  if (showReleaseDate && machine.releaseDate) {
    // TOPの新台リリース欄: 1機種1行（導入日｜機種名｜確率）。機種名が長いときは末尾を省く
    return (
      `<a class="machine-link machine-link--row" href="${hrefPrefix}machines/${machine.slug}/">` +
      `<time class="machine-link__date" datetime="${machine.releaseDate}">${releaseDateLabel(machine.releaseDate)}</time>` +
      `<span class="machine-link__name">${escapeHtml(machine.name)}</span>` +
      `<span class="machine-link__prob">${baseProbabilityLabel(machine, format)}</span></a>`
    );
  }
  return (
    `<a class="machine-link" href="${hrefPrefix}machines/${machine.slug}/">` +
    `<span class="machine-link__name">${escapeHtml(machine.name)}` +
    `<span class="machine-link__prob">${baseProbabilityLabel(machine, format)}</span></span></a>`
  );
}

// "2027-01-12" → "1/12"（TOPの新台リリース欄で、いつ導入の台かをひと目で分かるようにする）
function releaseDateLabel(iso) {
  const [, m, d] = iso.split("-").map(Number);
  return `${m}/${d}`;
}

// 機種ページ下部の「ほかの機種」。JSを実行しない検索エンジンにも機種同士のつながりが
// 見えるよう、生成時に静的なリンクとして埋める。同じメーカーの新しい順に最大8台、
// 足りなければ全体の新台で埋める。
function renderRelated(machine, machines, format) {
  const others = machines.filter((m) => m.slug !== machine.slug).sort(byReleaseDesc);
  const sameMaker = others.filter((m) => m.manufacturer.name === machine.manufacturer.name).slice(0, 8);
  const picked = sameMaker.slice();
  for (const m of others) {
    if (picked.length >= 8) break;
    if (!picked.includes(m)) picked.push(m);
  }
  const heading = sameMaker.length === picked.length
    ? `${escapeHtml(machine.manufacturer.name)}のほかの機種`
    : "ほかの機種";
  return [
    `      <section class="card" aria-label="ほかの機種">`,
    `        <h3 class="card__heading">${heading}</h3>`,
    `        <div class="related-machines">`,
    ...picked.map((m) => `          ${machineLinkItem(m, format, "../../")}`),
    `        </div>`,
    `      </section>`,
  ].join("\n");
}

function formatInt(n) {
  return Math.round(n).toLocaleString("en-US");
}
function formatPercent(rate) {
  const p = rate * 100;
  if (p > 0 && p < 0.1) return "0.1%未満";
  return `${p < 10 ? p.toFixed(1) : Math.round(p)}%`;
}

// 「シミュレーションで見る◯◯」欄。tools/machine-stats.js がエンジンで計算した数値を、
// 文章と表にして機種ページへ埋め込む（このサイトにしか無い情報として）。
// 数値が出せない機種（通常へ戻らない状態を持つ等）はnullで、欄ごと出さない。
function renderSimStats(machine, st) {
  if (!st) return "";
  const name = escapeHtml(machine.name);
  const spinsPer1000Yen = machine.spinsPer1000Yen || 16;
  const balls = Math.round(st.avgBalls / 10) * 10;
  const yen = Math.round(st.avgInvestYen / 100) * 100;
  const sentences = [
    `${name}を通常時から打ち始め、初当たりを引いて通常へ戻るまでを1回として、このサイトのシミュレーターで${formatInt(st.cycles)}回くり返しました。`,
    `1回あたり、左打ちで平均約${formatInt(st.avgInvestSpins)}回転（1,000円で${spinsPer1000Yen}回転として約${formatInt(yen)}円）回し、平均約${formatInt(balls)}個の出玉を得ています。`,
  ];
  if (st.avgHitsInRush != null && st.rushRate > 0) {
    sentences.push(`RUSHに入った回は、初当たりを含めて平均約${st.avgHitsInRush.toFixed(1)}回当たりました。`);
  }
  if (st.over10000 > 0) {
    const oneIn = Math.round(1 / st.over10000);
    sentences.push(`10,000個以上の一撃になったのは${formatPercent(st.over10000)}（およそ${formatInt(oneIn)}回に1回）でした。`);
  } else {
    sentences.push("今回の試行では、10,000個以上の一撃は出ませんでした。");
  }
  const rows = st.buckets
    .map((b) => `            <tr><th scope="row">${b.label}</th><td>${formatPercent(b.rate)}</td></tr>`)
    .join("\n");
  return [
    `      <section class="card sim-stats" aria-label="シミュレーションで見る${name}">`,
    `        <h3 class="card__heading">シミュレーションで見る${name}</h3>`,
    `        <p class="sim-stats__text">${sentences.join("")}</p>`,
    `        <table class="sim-stats__table">`,
    `          <caption>初当たり1回あたりの獲得出玉の分布</caption>`,
    `          <tbody>`,
    rows,
    `          </tbody>`,
    `        </table>`,
    `        <p class="sim-stats__note">上の「スペック・ゲームフロー」の数値をもとにした確率計算の結果です。実機の結果や収支を保証するものではありません。</p>`,
    `      </section>`,
  ].join("\n");
}

// <head>に足すSNSカード（OGP）と構造化データ（パンくず）
function renderHeadMeta(machine, siteTitle, siteBaseUrl, canonicalUrl, pageTitle, description) {
  const base = siteBaseUrl.replace(/\/+$/, "");
  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: siteTitle, item: `${base}/` },
      { "@type": "ListItem", position: 2, name: machine.name, item: canonicalUrl },
    ],
  };
  return [
    `  <meta property="og:type" content="article">`,
    `  <meta property="og:site_name" content="${escapeHtml(siteTitle)}">`,
    `  <meta property="og:title" content="${escapeHtml(pageTitle)}">`,
    `  <meta property="og:description" content="${escapeHtml(description)}">`,
    `  <meta property="og:url" content="${canonicalUrl}">`,
    `  <meta property="og:image" content="${base}/assets/img/logo-gijipachi-wordmark.png">`,
    `  <meta name="twitter:card" content="summary">`,
    `  <script type="application/ld+json">${JSON.stringify(breadcrumb).replace(/</g, "\\u003c")}</script>`,
  ].join("\n");
}

function renderPage(template, machine, machines, format, simStats, siteTitle, siteBaseUrl, canonicalUrl) {
  // 検索は「機種名 シミュレーター」「機種名 スペック」で来るので、その語をタイトルに入れる
  const pageTitle = `${machine.name} シミュレーター・スペック（${machine.manufacturer.name}） | ${siteTitle}`;
  const description = describeMachine(machine);
  return template
    .split("{{PAGE_TITLE}}").join(escapeHtml(pageTitle))
    .split("{{HEAD_META}}").join(renderHeadMeta(machine, siteTitle, siteBaseUrl, canonicalUrl, pageTitle, description))
    .split("{{HEADING}}").join(escapeHtml(`${machine.name}（${baseProbabilityLabel(machine, format)}）`))
    .split("{{RELEASE_LABEL}}").join(format.releaseDateLabel(machine.releaseDate))
    // rules は machine.js でも innerHTML でそのまま流し込んでいる（書式タグを含みうる）ので同じ扱い
    .split("{{RULES}}").join(machine.rules.map((r) => `<li>${r}</li>`).join(""))
    .split("{{HIGHLIGHTS_HIDDEN}}").join(machine.highlights ? "" : " hidden")
    .split("{{HIGHLIGHTS}}").join(machine.highlights ? escapeHtml(machine.highlights) : "")
    .split("{{SIM_STATS}}").join(renderSimStats(machine, simStats))
    .split("{{RELATED}}").join(renderRelated(machine, machines, format))
    .split("{{SLUG}}").join(machine.slug)
    .split("{{NAME}}").join(machine.name)
    .split("{{MAKER}}").join(machine.manufacturer.name)
    .split("{{SITE_TITLE}}").join(siteTitle)
    .split("{{CANONICAL}}").join(canonicalUrl)
    .split("{{DESCRIPTION}}").join(escapeHtml(description));
}

// マーカーで囲まれた機種データの読み込み行を差し替える。
// TOPとテストページの両方で使う。テストページも対象にしているのは、
// tests/machines.tests.js が「登録済みの全機種」を横断して検査する作りのため。
// 読み込み行が手書きだと、機種を足してもテストの対象から漏れて気づけない。
// srcPrefix: そのページから見たassetsまでの相対パス
function renderMachineScripts(currentHtml, machines, srcPrefix, label) {
  const startIdx = currentHtml.indexOf(TOP_MARKER_START);
  const endIdx = currentHtml.indexOf(TOP_MARKER_END);
  if (startIdx < 0 || endIdx < 0) {
    throw new Error(
      `${label} に ${TOP_MARKER_START} / ${TOP_MARKER_END} が見つかりません。` +
        "機種データの読み込み行をこのコメントで囲んでください。"
    );
  }
  const indent = "  ";
  const lines = machines.map(
    (m) => `${indent}<script src="${srcPrefix}assets/js/data/machines/${m.slug}.js"></script>`
  );
  return (
    currentHtml.slice(0, startIdx + TOP_MARKER_START.length) +
    "\n" +
    lines.join("\n") +
    "\n" +
    indent +
    currentHtml.slice(endIdx)
  );
}

// TOPの「新台」欄（new-machines:start/end の間）。導入日の新しい順に12台を静的リンクで並べる。
// TOPの機種一覧はJSで描くため、ここが無いとJSを実行しない検索エンジンからは
// TOPから機種ページへのリンクが1本も見えない。
const NEW_MARKER_START = "<!-- new-machines:start -->";
const NEW_MARKER_END = "<!-- new-machines:end -->";
function renderNewMachines(currentHtml, machines, format) {
  const startIdx = currentHtml.indexOf(NEW_MARKER_START);
  const endIdx = currentHtml.indexOf(NEW_MARKER_END);
  if (startIdx < 0 || endIdx < 0) return currentHtml;
  const latest = machines.slice().sort(byReleaseDesc).slice(0, 12);
  const lines = latest.map((m) => `        ${machineLinkItem(m, format, "", { showReleaseDate: true })}`);
  return (
    currentHtml.slice(0, startIdx + NEW_MARKER_START.length) +
    "\n" + lines.join("\n") + "\n        " +
    currentHtml.slice(endIdx)
  );
}

// 検索エンジン向けのsitemap.xml。全ページのURLをcanonicalと同じ組み立て方で列挙する。
// tests/ は開発用の検査ページなので含めない（robots.txtでも別途アクセスを止めている）。
function buildSitemap(machines, siteBaseUrl) {
  const relativePaths = [
    "index.html",
    ...machines.map((m) => path.join("machines", m.slug, "index.html")),
    path.join("yosou", "index.html"),
    path.join("naniutsu", "index.html"),
    path.join("about", "index.html"),
    path.join("unei", "index.html"),
    path.join("guide", "index.html"),
    path.join("privacy", "index.html"),
  ];
  const urls = relativePaths
    .map((rel) => `  <url>\n    <loc>${canonicalUrlFor(rel, siteBaseUrl)}</loc>\n  </url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

// 検索エンジン向けのrobots.txt。全ページのクロールを許可し、開発用の検査ページ（tests/）だけ止める。
function buildRobotsTxt(siteBaseUrl) {
  const base = siteBaseUrl.replace(/\/+$/, "");
  return `User-agent: *\nAllow: /\nDisallow: /tests/\n\nSitemap: ${base}/sitemap.xml\n`;
}

// 【CSS・JSの読み込みに版番号を付ける】
// サイトのCSS・JSはブラウザに最大10分キャッシュされる（GitHub Pagesの max-age=600）。
// 公開直後に「HTMLは新しいのにCSSだけ古い」状態になり、見た目が崩れて見えることがあった
// （2027-01-01、TOPの新台リリースの1行表示で発生）。
// そこで、ページから読み込む自前のCSS・JSの後ろに ?v=<そのファイルの中身のハッシュ先頭8桁> を付ける。
// 中身が変わったファイルだけURLが変わるので、変わったものは必ず読み直され、変わらないものは
// キャッシュがそのまま効く。CSS・JSを直したら、このスクリプトを実行し直すこと（--check でも検出する）。
const ASSET_REF_PATTERN = /(\s(?:href|src)=")([^"?#:]+\.(?:css|js))(?:\?v=[0-9a-f]+)?(")/g;
const assetHashCache = new Map();
function assetHash(absPath) {
  if (!assetHashCache.has(absPath)) {
    const hash = fs.existsSync(absPath)
      ? require("crypto").createHash("sha1").update(fs.readFileSync(absPath)).digest("hex").slice(0, 8)
      : null;
    assetHashCache.set(absPath, hash);
  }
  return assetHashCache.get(absPath);
}
function withAssetVersions(html, htmlFilePath) {
  const dir = path.dirname(htmlFilePath);
  return html.replace(ASSET_REF_PATTERN, (all, head, ref, tail) => {
    const hash = assetHash(path.resolve(dir, ref));
    return hash ? `${head}${ref}?v=${hash}${tail}` : `${head}${ref}${tail}`;
  });
}

function main() {
  const checkOnly = process.argv.includes("--check");
  const { machines, machineFiles, PachiSim, format, siteTitle, siteBaseUrl } = loadSite();
  const simStats = computeAllWithCache(
    PachiSim,
    machines.map((m) => ({ machine: m, filePath: machineFiles.get(m.slug) }))
  );
  if (simStats.recomputed > 0) {
    console.log(`  シミュレーション統計を計算: ${simStats.recomputed}機種（各${CYCLES}回）`);
  }
  const template = fs.readFileSync(TEMPLATE_PATH, "utf8");

  const outputs = machines.map((machine) => {
    const relativePath = path.join("machines", machine.slug, "index.html");
    return {
      label: machine.name,
      filePath: path.join(ROOT, relativePath),
      content: renderPage(
        template, machine, machines, format, simStats.stats.get(machine.slug), siteTitle, siteBaseUrl,
        canonicalUrlFor(relativePath, siteBaseUrl)
      ),
    };
  });

  MACHINE_LIST_PAGES.forEach(({ relativePath, srcPrefix, label }) => {
    const filePath = path.join(ROOT, relativePath);
    let html = fs.readFileSync(filePath, "utf8");
    if (relativePath === "index.html") html = renderNewMachines(html, machines, format);
    outputs.push({
      label: `${label}（機種データの読み込み行・canonical）`,
      filePath,
      content: withCanonical(renderMachineScripts(html, machines, srcPrefix, label), relativePath, siteBaseUrl),
    });
  });

  const machineListPaths = new Set(MACHINE_LIST_PAGES.map((p) => p.relativePath));
  STATIC_PAGES.filter((rel) => !machineListPaths.has(rel)).forEach((rel) => {
    const filePath = path.join(ROOT, rel);
    outputs.push({
      label: `${rel}（canonical）`,
      filePath,
      content: withCanonical(fs.readFileSync(filePath, "utf8"), rel, siteBaseUrl),
    });
  });

  outputs.push({
    label: "sitemap.xml",
    filePath: path.join(ROOT, "sitemap.xml"),
    content: buildSitemap(machines, siteBaseUrl),
  });
  outputs.push({
    label: "シミュレーション統計のキャッシュ",
    filePath: simStats.cachePath,
    content: simStats.cacheContent,
  });
  outputs.push({
    label: "robots.txt",
    filePath: path.join(ROOT, "robots.txt"),
    content: buildRobotsTxt(siteBaseUrl),
  });

  // HTMLはすべて、自前のCSS・JSの読み込みに版番号を付けてから書き出す
  outputs.forEach((out) => {
    if (out.filePath.endsWith(".html")) out.content = withAssetVersions(out.content, out.filePath);
  });

  let changed = 0;
  outputs.forEach((out) => {
    const exists = fs.existsSync(out.filePath);
    const current = exists ? fs.readFileSync(out.filePath, "utf8") : null;
    if (current === out.content) {
      console.log(`  そのまま: ${path.relative(ROOT, out.filePath)}`);
      return;
    }
    changed += 1;
    const verb = exists ? "更新" : "新規";
    if (checkOnly) {
      console.log(`  差分あり(${verb}): ${path.relative(ROOT, out.filePath)}  [${out.label}]`);
      return;
    }
    fs.mkdirSync(path.dirname(out.filePath), { recursive: true });
    fs.writeFileSync(out.filePath, out.content);
    console.log(`  ${verb}: ${path.relative(ROOT, out.filePath)}  [${out.label}]`);
  });

  console.log(`\n機種 ${machines.length} 件 / 変更 ${changed} 件`);
  if (checkOnly && changed > 0) {
    console.log("生成物がファイルと食い違っています。node tools/build-machine-pages.js を実行してください。");
    process.exit(1);
  }
}

main();
