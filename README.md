# x-queue

X自動投稿の置き場（サイトの配信物ではない）。

- `drafts/YYYY-MM-DD.json`（日本時間）＋画像：その日の下書き。毎朝の定期チェックで置く。ここに置いただけでは投稿されない
- `queue/YYYY-MM-DD.json`：投稿予定。**ここにpushした瞬間に** `.github/workflows/x-post-on-push.yml` が起動して投稿する。毎日19:45 JSTに drafts/ から移される
- `posted/`：投稿済み（postId 入り）

JSONは `{"text": "本文", "image": "画像ファイル名"}`。本文にURLやドメインは入れない（API料金が約13倍になるため、入っていると止まる）。
