# 投げ銭で遊ぶ配信ゲーム（試作）

キャラが自分でゲームを遊び、視聴者の投げ銭が妨害や応援になる。パチンコサイト本体とは無関係で、
ファイルも共有していない。いずれ専用のリポジトリへ移す前提。

声のファイルを読むため、`python3 -m http.server -d live-game` で開いて http://localhost:8000 を見る。
計算部分の確認は `node live-game/tests/run.js`。

## つくり

| ファイル | 役割 |
|---|---|
| `js/config.js` | **名前**、間隔、NGワード、難しさ |
| `js/sources/` | 投げ銭の受信口。今はテスト用だけ |
| `js/director.js` | 強さへの換算、名前のそうじ、順番待ち、一時停止 |
| `js/games/` | 差し替えるゲーム。計算（`spiral`）と絵（`spiral-view`）を分けてある |
| `js/music.js` | ゲームの拍に合わせて、その場で演奏する曲と効果音 |
| `js/character/` | キャラ本体。`brain`=反応と記憶、`lines`=セリフ、`look`=見た目 |
| `js/voice.js` | 録音した声を、曲と同じ音の通り道で鳴らす |
| `js/room.js` | 画面の上側。キャラの部屋。**どのゲームとも組める** |
| `assets/` | 部屋の絵（`tools/render-room.py`）、声（`tools/build-voice.js`）、キャラの部品（`tools/build-bust.py`）。すべて生成物 |
| `art/` | キャラの元絵。正面の絵 `base.png` と、写っていない所を補う素材2枚（後ろ髪、瞳）。配信には使わない |
| `vendor/` | three.js 0.160.0（MIT） |

- **ゲームを足す**: `js/games/` に置き、`spiral.js` 冒頭の形と出来事の種類に合わせ、`config.game` を変える。
  出来事の種類を守れば、キャラ側は直さなくてよい。絵・曲・画面の文字（`spiral-view` `music` `spiral-hud`）は
  塔専用なので、2本目を作るときにゲームごとに選べるようにする
- **キャラの絵を替える**: `art/` を差し替え、`tools/build-bust.py` の位置を測り直して実行する
- **Live2Dや3Dにする**: `look.js` の `createBust` を同じ形で作り直す
- **妨害と応援**: それぞれ6段階（`spiral.js` の `effects`、強さは `config.js` の `power`、金額の境目は `director.tiers`）。
  配信は数秒遅れて届くため、「この妨害にはこの応援」「何秒以内に」という仕掛けは作らない。互いに打ち消さない。
  妨害の1・2・4段階は耐えることもある賭け、ほかは必ず動く。強さを変えたら `tests/run.js` の登頂率を見る
- **セリフを変える**: `lines.js` を直し、VOICEVOX を起動して `node live-game/tools/build-voice.js`

## 声のクレジット（必須）

声は VOICEVOX の四国めたん。利用規約により、配信や動画でも **「VOICEVOX:四国めたん」** の表記が必要。
規約: https://zunko.jp/con_ongen_kiyaku.html

## まだ無いもの

- YouTube / TikTok からの受信、録音に無い名前の読み上げ（今は「そこのキミ」と呼ぶ）、生成AIの会話、3Dモデル
- 妨害か応援かの決め方（YouTubeはコメントの言葉、TikTokはギフトの種類、などを決める必要がある）
- 本番用のNGワード（今は形だけの数語）
