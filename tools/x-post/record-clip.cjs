// X投稿用の短い動画（MP4）を撮る。機種ページを「当たりまで」でRUSHまで進め、RUSH中は
// 「速い」に切り替えて回し、出玉の多い当たり（2,000玉以上）が出た1回の最後の十数秒を切り出す。
//
// 事前にリポジトリ直下でテストサーバーを立てておくこと:  python3 -m http.server 8123
// 使い方: node tools/x-post/record-clip.cjs <機種slug> <出力.mp4> [秒数=12]
// 必要なもの: Playwright（chromium）と ffmpeg
//
// 広告・計測（googletagmanager / gstatic / googlesyndication / shinobi）は読み込まない。
// 撮った動画は演出エリア〜STARTボタンまで（横420px相当）を切り出し、横720pxのH.264にする。
const { chromium } = require("playwright");
const { execFileSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

(async () => {
  const [slug, out, secArg] = process.argv.slice(2);
  if (!slug || !out) {
    console.error("使い方: node tools/x-post/record-clip.cjs <機種slug> <出力.mp4> [秒数]");
    process.exit(1);
  }
  const seconds = Number(secArg) || 12;
  const rawDir = fs.mkdtempSync(path.join(os.tmpdir(), "clip-"));
  const W = 420, H = 760;

  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, recordVideo: { dir: rawDir, size: { width: W, height: H } } });
  const page = await ctx.newPage();
  const t0 = Date.now();
  await page.route(/googletagmanager|gstatic|googlesyndication|shinobi/, (r) => r.abort());
  await page.goto(`http://localhost:8123/machines/${slug}/`);
  const top = await page.evaluate(() => document.querySelector("#simulationArea").getBoundingClientRect().top + scrollY - 8);
  await page.evaluate((y) => scrollTo(0, y), top);

  const idle = () =>
    page.waitForFunction(() => document.querySelector("#actionButton").dataset.mode !== "stop", null, { timeout: 300000 });
  const canUse = async (id) => !(await page.$eval(`[data-speed-id="${id}"]`, (e) => e.disabled));
  const setSpeed = async (id) => {
    if (await canUse(id)) await page.click(`[data-speed-id="${id}"]`);
  };

  let hit = null;
  await setSpeed("instant");
  while (Date.now() - t0 < 15 * 60 * 1000 && !hit) {
    await idle();
    const theme = await page.$eval("#simulationArea", (e) => e.dataset.theme);
    const rush = theme === "rush";
    await setSpeed(rush ? "fast" : "instant");
    await page.click("#actionButton");
    await page.waitForTimeout(100);
    await idle();
    const end = (Date.now() - t0) / 1000;
    const eff = (await page.textContent("#effectArea")).replace(/\s+/g, " ").trim();
    const m = eff.match(/\+([\d,]+)玉/);
    if (rush && /大当たり/.test(eff) && m && Number(m[1].replace(/,/g, "")) >= 2000) hit = { end, eff };
  }
  await page.waitForTimeout(2500);
  const video = page.video();
  await ctx.close();
  await browser.close();
  if (!hit) {
    console.error("15分以内に見栄えのする当たりが出ませんでした");
    process.exit(1);
  }
  const raw = await video.path();
  const start = Math.max(0, hit.end + 2 - seconds);
  execFileSync("ffmpeg", [
    "-y", "-v", "error", "-ss", String(start), "-i", raw, "-t", String(seconds),
    "-vf", `crop=${W}:600:0:0,scale=720:-2:flags=lanczos,fps=30`,
    "-c:v", "libx264", "-crf", "20", "-pix_fmt", "yuv420p", "-profile:v", "high", "-movflags", "+faststart", "-an", out,
  ]);
  fs.rmSync(rawDir, { recursive: true, force: true });
  console.log(JSON.stringify({ out, seconds, effect: hit.eff }));
})();
