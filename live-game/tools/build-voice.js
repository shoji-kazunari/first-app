/* キャラの声を録音する。VOICEVOX（http://localhost:50021）を起動してから:
     node tools/build-voice.js          （新しいセリフだけ録り、録音済みのものは使い回す）
     node tools/build-voice.js --all    （話し方や話者を変えたとき。全部録り直す）
   全セリフを assets/voice/voice.mp3 の1本にまとめ、どこに何があるかを voice.json に書く。
   話者を変えたら、index.html のクレジットも必ず直すこと。 */
'use strict';
const fs = require('fs'); const os = require('os'); const path = require('path'); const { execFileSync } = require('child_process');
const http = require('http'); const root = path.join(__dirname, '..'); const host = process.env.VOICEVOX || 'http://127.0.0.1:50021';
global.window = {};
for (const f of ['core', 'config', 'sources/test', 'character/lines']) (0, eval)(fs.readFileSync(path.join(root, 'js', f + '.js'), 'utf8'));
const LG = window.LiveGame;
// 四国めたんの話し方 [番号, 速さ, 高さ, 抑揚]
const STYLES = { talk: [2, 1.22, 0.02, 1.35], fun: [0, 1.22, 0.04, 1.5], sweet: [0, 1.12, 0.02, 1.35], smug: [6, 1.15, 0.01, 1.5], angry: [6, 1.25, 0.03, 1.7], panic: [2, 1.38, 0.07, 1.75], scream: [2, 1.3, 0.1, 1.9], cry: [2, 1.02, 0.03, 1.15] };
const READ = { sora: 'そら', 深夜のパン: 'しんやのパン' }; // 読み間違える名前の読み方
const post = (url, body) => new Promise((ok, ng) => {
  const r = http.request(host + url, { method: 'POST', headers: { 'Content-Type': 'application/json' } }, (res) => { const b = []; res.on('data', (d) => b.push(d)); res.on('end', () => (res.statusCode === 200 ? ok(Buffer.concat(b)) : ng(new Error(url + ' ' + res.statusCode)))); });
  r.on('error', ng); r.end(body);
});
(async () => {
  const names = [...LG.sources.test(() => {}).viewers, LG.config.voice.unknownName];
  const jobs = new Map();
  for (const key in LG.lines) for (const line of LG.lines[key]) {
    let list = [{ ...LG.config.names }];
    for (const [, k] of line.matchAll(/\{(\w+)\}/g)) if (!(k in LG.config.names)) list = list.flatMap((v) => (k === 'user' ? names : LG.spoken[k]).map((x) => ({ ...v, [k]: x })));
    for (const v of list) jobs.set(LG.fillLine(line, v), { style: STYLES[LG.lineStyles[key]], read: LG.fillLine(line, { ...v, user: READ[v.user] || v.user }) });
  }
  const out = path.join(root, 'assets/voice'); let old = {}; let oldData = null;
  if (!process.argv.includes('--all') && fs.existsSync(path.join(out, 'voice.json'))) { old = JSON.parse(fs.readFileSync(path.join(out, 'voice.json'), 'utf8')); oldData = fs.readFileSync(path.join(out, 'voice.mp3')); }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'voice-')); const index = {}; const parts = []; let at = 0; let n = 0;
  for (const [text, { style, read }] of jobs) {
    if (old[text]) { const b = oldData.subarray(old[text][0], old[text][0] + old[text][1]); index[text] = [at, b.length]; at += b.length; parts.push(b); n++; continue; }
    const [id, speed, pitch, inton] = style;
    const q = JSON.parse(await post(`/audio_query?speaker=${id}&text=${encodeURIComponent(read)}`, ''));
    Object.assign(q, { speedScale: speed, pitchScale: pitch, intonationScale: inton, volumeScale: 1.25, prePhonemeLength: 0.02, postPhonemeLength: 0.06, pauseLengthScale: 0.55 });
    const wav = path.join(dir, 'a.wav'); const mp3 = path.join(dir, 'a.mp3'); fs.writeFileSync(wav, await post(`/synthesis?speaker=${id}`, JSON.stringify(q)));
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', wav, '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '48k', '-write_xing', '0', '-id3v2_version', '0', mp3]);
    const b = fs.readFileSync(mp3); index[text] = [at, b.length]; at += b.length; parts.push(b);
    if (++n % 50 === 0) console.log(n + '/' + jobs.size);
  }
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'voice.mp3'), Buffer.concat(parts));
  fs.writeFileSync(path.join(out, 'voice.json'), '{\n' + Object.entries(index).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',\n') + '\n}\n');
  fs.rmSync(dir, { recursive: true });
  console.log(jobs.size + '本 ' + (at / 1e6).toFixed(2) + 'MB');
})().catch((e) => { console.error(e); process.exit(1); });
