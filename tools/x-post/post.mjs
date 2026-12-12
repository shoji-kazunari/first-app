// X（旧Twitter）への自動投稿スクリプト。GitHub Actions（.github/workflows/x-post.yml）から呼ばれる。
//
// 投稿予定は x-queue ブランチの queue/ に置く（サイトの配信物とは別ブランチなので、投稿前の
// 下書きが gijipachi.jp 側に出ることはない）。1件 = 1つのJSON:
//   queue/2026-12-02.json  { "text": "本文", "image": "2026-12-02.png", "video": "2026-12-02.mp4" }
//   image・videoは任意（queue/内の相対パス）。videoがあれば動画で投稿し、動画のアップロードに
//   失敗したときはimageに切り替える（両方置いておくと安全）。動画はMP4（H.264）。
//   本文にURL・ドメインを入れると止まる（URL付き投稿はAPI料金が約13倍のため）。入れる日だけ "allowUrl": true
// 実行日（日本時間）と同じ日付のファイルがあれば投稿し、queue/ から posted/ へ移す。
// 無ければ何もせず終わる（投稿しない日があっても失敗扱いにしない）。
//
// 認証は OAuth 1.0a（ユーザーコンテキスト）。キーは GitHub の Secrets から環境変数で受け取る:
//   X_API_KEY / X_API_SECRET / X_ACCESS_TOKEN / X_ACCESS_TOKEN_SECRET
// キーの値はログに一切出さない。
//
// 使い方:
//   node tools/x-post/post.mjs <queueRoot> [--dry-run] [--date YYYY-MM-DD]
//   --dry-run: 投稿せず、送る予定の内容（本文・画像の有無）だけ表示する
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const API_TWEETS = "https://api.x.com/2/tweets";
const API_MEDIA_V2 = "https://api.x.com/2/media/upload";
const API_MEDIA_V11 = "https://upload.twitter.com/1.1/media/upload.json";

// ---- OAuth 1.0a ----------------------------------------------------------
// RFC 3986 の percent-encode（encodeURIComponent に加えて !*'() も符号化する）
export function pctEncode(s) {
  return encodeURIComponent(s).replace(/[!*'()]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
}

// 署名ベース文字列と Authorization ヘッダーを作る。
// JSON本文・multipart本文のリクエストでは、本文のパラメータは署名に含めない（OAuth 1.0a の仕様どおり）。
// extraParams はクエリ文字列や x-www-form-urlencoded 本文のパラメータ（署名に含める必要があるもの）。
export function oauthHeader({ method, url, keys, extraParams = {}, nonce, timestamp }) {
  const oauth = {
    oauth_consumer_key: keys.apiKey,
    oauth_nonce: nonce || crypto.randomBytes(16).toString("hex"),
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: String(timestamp || Math.floor(Date.now() / 1000)),
    oauth_token: keys.accessToken,
    oauth_version: "1.0",
  };
  const all = { ...extraParams, ...oauth };
  const paramString = Object.keys(all)
    .sort()
    .map((k) => `${pctEncode(k)}=${pctEncode(String(all[k]))}`)
    .join("&");
  const base = [method.toUpperCase(), pctEncode(url), pctEncode(paramString)].join("&");
  const signingKey = `${pctEncode(keys.apiSecret)}&${pctEncode(keys.accessTokenSecret)}`;
  const signature = crypto.createHmac("sha1", signingKey).update(base).digest("base64");
  const header =
    "OAuth " +
    Object.entries({ ...oauth, oauth_signature: signature })
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([k, v]) => `${pctEncode(k)}="${pctEncode(v)}"`)
      .join(", ");
  return { header, base, signature };
}

function readKeys() {
  const keys = {
    apiKey: process.env.X_API_KEY,
    apiSecret: process.env.X_API_SECRET,
    accessToken: process.env.X_ACCESS_TOKEN,
    accessTokenSecret: process.env.X_ACCESS_TOKEN_SECRET,
  };
  const envNames = { apiKey: "X_API_KEY", apiSecret: "X_API_SECRET", accessToken: "X_ACCESS_TOKEN", accessTokenSecret: "X_ACCESS_TOKEN_SECRET" };
  const missing = Object.entries(keys)
    .filter(([, v]) => !v)
    .map(([k]) => envNames[k]);
  if (missing.length) throw new Error(`X APIのキーが設定されていません（GitHubのSecretsを確認）: ${missing.join(", ")}`);
  return keys;
}

// ---- API呼び出し -----------------------------------------------------------
async function uploadImage(keys, filePath) {
  const bytes = fs.readFileSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const type = ext === ".jpg" || ext === ".jpeg" ? "image/jpeg" : "image/png";

  // まず v2 の一括アップロードを試し、だめなら v1.1 に切り替える（どちらもOAuth 1.0a・multipart）。
  const attempts = [
    { url: API_MEDIA_V2, withCategory: true },
    { url: API_MEDIA_V11, withCategory: false },
  ];
  const errors = [];
  for (const a of attempts) {
    const form = new FormData();
    form.append("media", new Blob([bytes], { type }), path.basename(filePath));
    if (a.withCategory) form.append("media_category", "tweet_image");
    const { header } = oauthHeader({ method: "POST", url: a.url, keys });
    const res = await fetch(a.url, { method: "POST", headers: { Authorization: header }, body: form });
    const bodyText = await res.text();
    if (res.ok) {
      let json = {};
      try {
        json = JSON.parse(bodyText);
      } catch (_) {}
      const id = (json.data && (json.data.id || json.data.media_id_string)) || json.media_id_string || json.id;
      if (id) return String(id);
      errors.push(`${a.url}: 応答にmedia idがありません (${bodyText.slice(0, 200)})`);
    } else {
      errors.push(`${a.url}: HTTP ${res.status} ${bodyText.slice(0, 300)}`);
    }
  }
  throw new Error("画像のアップロードに失敗しました:\n" + errors.join("\n"));
}

// ---- 動画（チャンク分割アップロード） ----------------------------------------
// 動画は一括アップロードできないため、INIT → APPEND → FINALIZE →（処理待ち）STATUS の順に送る。
// v2 の新しいエンドポイント、v1.1 の command 方式の順に試す（画像と同じく、通った方を使う）。
// OAuth 1.0a の署名には、クエリ文字列と x-www-form-urlencoded 本文のパラメータを含め、
// JSON本文・multipart本文は含めない。
async function xRequest(keys, method, baseUrl, { query = {}, form = null, json = null, multipart = null } = {}) {
  const qs = new URLSearchParams(query).toString();
  const url = qs ? `${baseUrl}?${qs}` : baseUrl;
  const { header } = oauthHeader({ method, url: baseUrl, keys, extraParams: { ...query, ...(form || {}) } });
  const headers = { Authorization: header };
  let body;
  if (json) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(json);
  } else if (form) {
    headers["Content-Type"] = "application/x-www-form-urlencoded";
    body = new URLSearchParams(form).toString();
  } else if (multipart) {
    body = multipart;
  }
  const res = await fetch(url, { method, headers, body });
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch (_) {}
  if (!res.ok) throw new Error(`${method} ${baseUrl}: HTTP ${res.status} ${text.slice(0, 300)}`);
  return data || {};
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CHUNK = 4 * 1024 * 1024;

function processingInfo(data) {
  return (data && ((data.data && data.data.processing_info) || data.processing_info)) || null;
}

async function waitProcessing(info, poll) {
  // FINALIZE の応答に processing_info が無ければ、処理済みとして扱う
  const started = Date.now();
  while (info && info.state !== "succeeded") {
    if (info.state === "failed") throw new Error("動画の処理に失敗しました: " + JSON.stringify(info.error || info));
    if (Date.now() - started > 180000) throw new Error("動画の処理が3分たっても終わりませんでした");
    await sleep(Math.max(1, info.check_after_secs || 2) * 1000);
    info = processingInfo(await poll());
  }
}

const videoStrategies = [
  {
    name: "v2",
    async upload(keys, bytes, type) {
      const init = await xRequest(keys, "POST", "https://api.x.com/2/media/upload/initialize", {
        json: { media_type: type, total_bytes: bytes.length, media_category: "tweet_video" },
      });
      const id = String((init.data && (init.data.id || init.data.media_id_string)) || init.media_id_string || "");
      if (!id) throw new Error("v2 initialize: 応答にmedia idがありません " + JSON.stringify(init).slice(0, 200));
      for (let i = 0, seg = 0; i < bytes.length; i += CHUNK, seg++) {
        const form = new FormData();
        form.append("media", new Blob([bytes.subarray(i, i + CHUNK)], { type: "application/octet-stream" }), "chunk");
        form.append("segment_index", String(seg));
        await xRequest(keys, "POST", `https://api.x.com/2/media/upload/${id}/append`, { multipart: form });
      }
      const fin = await xRequest(keys, "POST", `https://api.x.com/2/media/upload/${id}/finalize`);
      await waitProcessing(processingInfo(fin), () =>
        xRequest(keys, "GET", "https://api.x.com/2/media/upload", { query: { command: "STATUS", media_id: id } })
      );
      return id;
    },
  },
  {
    name: "v1.1",
    async upload(keys, bytes, type) {
      const url = API_MEDIA_V11;
      const init = await xRequest(keys, "POST", url, {
        form: { command: "INIT", total_bytes: String(bytes.length), media_type: type, media_category: "tweet_video" },
      });
      const id = String(init.media_id_string || init.media_id || "");
      if (!id) throw new Error("v1.1 INIT: 応答にmedia idがありません " + JSON.stringify(init).slice(0, 200));
      for (let i = 0, seg = 0; i < bytes.length; i += CHUNK, seg++) {
        const form = new FormData();
        form.append("command", "APPEND");
        form.append("media_id", id);
        form.append("segment_index", String(seg));
        form.append("media", new Blob([bytes.subarray(i, i + CHUNK)], { type: "application/octet-stream" }), "chunk");
        await xRequest(keys, "POST", url, { multipart: form });
      }
      const fin = await xRequest(keys, "POST", url, { form: { command: "FINALIZE", media_id: id } });
      await waitProcessing(processingInfo(fin), () => xRequest(keys, "GET", url, { query: { command: "STATUS", media_id: id } }));
      return id;
    },
  },
];

async function uploadVideo(keys, filePath) {
  const bytes = fs.readFileSync(filePath);
  const errors = [];
  for (const s of videoStrategies) {
    try {
      const id = await s.upload(keys, bytes, "video/mp4");
      console.log(`動画をアップロードしました（${s.name}）`);
      return id;
    } catch (e) {
      errors.push(`${s.name}: ${e.message}`);
    }
  }
  throw new Error("動画のアップロードに失敗しました:\n" + errors.join("\n"));
}

async function createPost(keys, text, mediaId) {
  const body = { text };
  if (mediaId) body.media = { media_ids: [mediaId] };
  const { header } = oauthHeader({ method: "POST", url: API_TWEETS, keys });
  const res = await fetch(API_TWEETS, {
    method: "POST",
    headers: { Authorization: header, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const bodyText = await res.text();
  if (!res.ok) throw new Error(`投稿に失敗しました: HTTP ${res.status} ${bodyText.slice(0, 500)}`);
  const json = JSON.parse(bodyText);
  return json.data && json.data.id;
}

// ---- キューの読み書き -------------------------------------------------------
function jstDateString(now = new Date()) {
  const jst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return jst.toISOString().slice(0, 10);
}

// URL・ドメインらしき文字列を含むか（https://〜、www.〜、xxx.jp/xxx.com などの裸のドメイン）
export function containsUrlLike(text) {
  return /https?:\/\/|www\.|[a-z0-9-]+\.(?:jp|com|net|org|io|co|me|app|dev|info|xyz|ly|gl|gg|tv|link)(?![a-z0-9-])/i.test(text);
}

export function loadEntry(queueRoot, date) {
  const file = path.join(queueRoot, "queue", `${date}.json`);
  if (!fs.existsSync(file)) return null;
  const entry = JSON.parse(fs.readFileSync(file, "utf8"));
  if (typeof entry.text !== "string" || !entry.text.trim()) throw new Error(`${file}: textが空です`);
  // Xの上限（日本語は1文字=2カウント、URLは23カウント固定）。ざっくりした安全側の検査のみ行う。
  const weighted = [...entry.text.replace(/https?:\/\/\S+/g, "x".repeat(23))].reduce(
    (n, ch) => n + (ch.codePointAt(0) <= 0x10ff ? 1 : 2),
    0
  );
  if (weighted > 280) throw new Error(`${file}: 本文が長すぎます（重み付き${weighted}／上限280）`);
  // X APIは「URLを含む投稿」を通常の投稿（$0.015）より大幅に高い料金（$0.200）で課金する
  // （2026年12月時点の料金表）。ギジパチでは自動投稿はURLなしで運用すると決めたため、
  // URLやドメインらしき文字列（Xは「gijipachi.jp」のような裸のドメインもリンクにする）が
  // 入っていたら投稿しない。どうしても入れたい日だけ、JSONに "allowUrl": true を書く。
  if (!entry.allowUrl && containsUrlLike(entry.text)) {
    throw new Error(
      `${file}: 本文にURL（またはドメイン）が含まれています。URL付き投稿は料金が高いため止めました。` +
        `入れる場合は "allowUrl": true を指定してください`
    );
  }
  const imagePath = entry.image ? path.join(queueRoot, "queue", entry.image) : null;
  if (imagePath && !fs.existsSync(imagePath)) throw new Error(`${file}: 画像 ${entry.image} がありません`);
  const videoPath = entry.video ? path.join(queueRoot, "queue", entry.video) : null;
  if (videoPath && !fs.existsSync(videoPath)) throw new Error(`${file}: 動画 ${entry.video} がありません`);
  return { file, entry, imagePath, videoPath, weighted };
}

function moveToPosted(queueRoot, loaded, postId) {
  const postedDir = path.join(queueRoot, "posted");
  fs.mkdirSync(postedDir, { recursive: true });
  const base = path.basename(loaded.file);
  const record = { ...loaded.entry, postId, postedAt: new Date().toISOString() };
  fs.writeFileSync(path.join(postedDir, base), JSON.stringify(record, null, 2) + "\n");
  fs.unlinkSync(loaded.file);
  for (const p of [loaded.imagePath, loaded.videoPath]) {
    if (p) fs.renameSync(p, path.join(postedDir, path.basename(p)));
  }
}

// ---- main ----------------------------------------------------------------
async function main() {
  const args = process.argv.slice(2);
  const queueRoot = args.find((a) => !a.startsWith("--")) || ".";
  const dryRun = args.includes("--dry-run");
  const dateIdx = args.indexOf("--date");
  const date = dateIdx >= 0 ? args[dateIdx + 1] : jstDateString();

  const loaded = loadEntry(queueRoot, date);
  if (!loaded) {
    console.log(`${date} の投稿予定はありません。何もしません。`);
    return;
  }
  console.log(
    `${date} の投稿予定: 本文${loaded.weighted}/280カウント、画像${loaded.imagePath ? "あり" : "なし"}、動画${loaded.videoPath ? "あり" : "なし"}`
  );
  if (dryRun) {
    console.log("--- dry-run（投稿しません） ---\n" + loaded.entry.text);
    return;
  }
  const keys = readKeys();
  // 動画があれば動画を優先し、アップロードに失敗したら画像（あれば）に切り替えて投稿する。
  let mediaId = null;
  if (loaded.videoPath) {
    try {
      mediaId = await uploadVideo(keys, loaded.videoPath);
    } catch (e) {
      if (!loaded.imagePath) throw e;
      console.error(e.message + "\n→ 画像に切り替えて投稿します");
    }
  }
  if (!mediaId && loaded.imagePath) mediaId = await uploadImage(keys, loaded.imagePath);
  const postId = await createPost(keys, loaded.entry.text, mediaId);
  console.log(`投稿しました: https://x.com/i/web/status/${postId}`);
  moveToPosted(queueRoot, loaded, postId);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
