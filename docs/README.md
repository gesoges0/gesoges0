# 筋トレの記録（docs/）

筋トレの記録アプリ kintore-memo の履歴の「カレンダー」と「グラフ」を、GitHub Pages（https://gesoges0.github.io/gesoges0/）で誰でも見られるようにしたページです。描き方は kintore-memo と同じです。記録の入力・ログイン・画像の共有はなく、見るだけです。

## 画面

上の「カレンダー」「グラフ」で切り替えます。選んだほうはブラウザに覚えます。

- カレンダー: 日ごとの部位（記録した順に最大 3 つ。有酸素をした日は最後に「有酸素」）。‹ › で月を移る
- 月のまとめ: カレンダーの下に、表示中の月のトレーニング日数（筋トレ時間）・セット数・合計回数・総ボリューム・kg/rep と、種目ごとのセット数・合計回数・総重量・やった日数・最大重量・kg/rep を総重量の多い順に並べる。kg/rep の分母には重量を入れたセットの回数だけを数える
- グラフ: 期間の要約、総ボリューム・筋トレ時間の縦棒、毎日のセット数、毎日の筋トレ時間、部位ごとの毎日の積み上げ、部位ごとのセット数・総ボリューム・その推移、種目の推移、有酸素

## データの流れ

1. 毎日 7:00 JST に kintore-memo の Cloud Run Job が、公開用の集計 `kintore.json` を GCS のバケットに書き出す
2. 毎日 8:06 JST に `.github/workflows/kintore-fetch.yml` がそれを取得し、`docs/data/kintore.json` としてコミットする
   - GCP への認証は Workload Identity 連携（鍵なし）。GCP 側の条件はこの workflow のパスと main ブランチに固定している
   - 中身が `generatedAt` 以外変わっていなければコミットしない
3. GitHub Pages（main ブランチの `/docs`）が `index.html` と `data/kintore.json` を配信し、`graphs.js` がブラウザで描く

`docs/data/kintore.json` が読めないときは「まだデータがありません」と出ます。

## README の草

プロフィールの README に貼る `docs/kintore-grass-light.svg` / `docs/kintore-grass-dark.svg` は、GitHub の草と同じ形（日曜はじまりの 53 週）で筋トレした日を塗った画像です。`scripts/kintore-grass.mjs` が `docs/data/kintore.json` から作り、色の濃さはその日のセット数を過去 1 年の四分位で 4 段階に分けたもの（有酸素だけの日はいちばん薄い色）。`kintore-fetch.yml` が毎日作り直してコミットします。手元では `node scripts/kintore-grass.mjs [--end YYYY-MM-DD]`（省略時は日本時間の今日）で作れます。

README にはほかに、ページの「グラフ」と同じ 4 つ（毎日のセット数の合計・部位ごとの毎日の積み上げ（総ボリューム）・部位ごとのセット数・部位ごとの総ボリューム）を貼っています。`scripts/kintore-charts.mjs` が `docs/kintore-daily-sets-*.svg`・`docs/kintore-part-stack-*.svg`・`docs/kintore-part-sets-*.svg`・`docs/kintore-part-volume-*.svg` を作ります。期間は草と同じ過去1年（日本時間の今日までの 365 日）で、数え方と色はページと同じです。草と同じく毎日作り直します。手元では `node scripts/kintore-charts.mjs [--end YYYY-MM-DD]` です。

README の画像の下には「よくやる種目」として、胸・背中・肩・腕・脚それぞれで、合計レップ数の多い種目を 3 つずつ「種目 (レップ数)」の表にしています（腕は三頭と二頭をまとめて順位を付ける。記録の最初から全部。レップ数を入れていないセットは 0 回。レップ数が同じならセット数、次にやった日数の多い順。3 つに満たない部位は「—」）。`scripts/kintore-favorites.mjs` が README の `<!-- kintore-favorites:start -->` と `<!-- kintore-favorites:end -->` の間を書き換え、`kintore-fetch.yml` が毎日作り直します。

どの画像もライト用（`-light.svg`）とダーク用（`-dark.svg`）の 2 枚を作り、README では `<picture>` の `prefers-color-scheme` で出し分けます。GitHub はこれを閲覧者の GitHub のテーマ設定に合わせて切り替えます（SVG の中の `@media` だと OS の設定に従ってしまい、GitHub だけダークにしたときにずれるため）。

## 公開しないもの

`kintore.json` に入るのは、日付・種目名・部位・セットの重量と回数・筋トレ時間（秒）・有酸素の時間/距離/カロリーだけです。体重（自重の種目は重量を `null` にするので、総ボリューム・最大重量・kg/rep には数えない）、メモ、開始・終了の時刻、アカウント情報、写真・メーカー・Spotify の記録は入りません。

## 設定

リポジトリの Variables に `GCP_WORKLOAD_IDENTITY_PROVIDER` と `KINTORE_PAGES_BUCKET`（`gs://` なし）を登録し、Settings → Pages を「Deploy from a branch」・`main`・`/docs` にします。

## MITANA の作品一覧

観た作品を記録するサービス MITANA の作品一覧を、`docs/data/mitana.json` として取り込みます。

1. 毎日 5:00 JST に MITANA の Cloud Run Job が、作品一覧 `items.json` を GCS のバケットに書き出す
2. 毎日 5:36 JST に `.github/workflows/mitana-fetch.yml` がそれを取得し、`docs/data/mitana.json` としてコミットする
   - GCP への認証は kintore と同じく Workload Identity 連携（鍵なし）。GCP 側の条件はこの workflow のパスと main ブランチに固定していて、読めるのは `items.json` だけ
   - 中身が `exported_at` 以外変わっていなければコミットしない

プロフィールの README の筋トレの画像の下に「今週観た作品」を出します。`scripts/mitana-week.mjs` が `docs/data/mitana.json` から、日曜はじまり（筋トレのカレンダーと草に合わせる）の今週（日本時間の今日まで）の視聴を新しい順に Markdown の表（観た日・タイトル・シリーズ・ジャンル・サービス・評価）にして、README の `<!-- mitana:start -->` と `<!-- mitana:end -->` の間を書き換えます。週が日付とともに進むので、`mitana-fetch.yml` がデータの変化にかかわらず毎日作り直します。手元では `node scripts/mitana-week.mjs [--today YYYY-MM-DD]` です。

これまでに観た作品すべては `archive/mitana.md` に、同じ列（観た日は年付き）の表で、評価（星）の多い順に並べます（同じ評価なら新しい順、評価なしは最後）。`scripts/mitana-archive.mjs` が `mitana.json` の全件から毎回作り直し、`mitana-fetch.yml` が README と一緒にコミットします。README の「今週観た作品」の下にこの一覧へのリンク（件数付き）を出します。手元では `node scripts/mitana-archive.mjs` です。

毎週日曜 6:16 JST に `.github/workflows/readme-pdf.yml` が、終わった週（日曜〜土曜）の README を PDF にして `archive/readme/{土曜の日付}.pdf` にコミットします。「今週観た作品」は土曜までの視聴で作り直してから描きます（リポジトリの README は変えません）。描画は GitHub の Markdown API、PDF 化は headless Chrome で、画像はライト用を使います。過去の週を作るときは、手動実行で `week_end`（土曜）を指定します。

`mitana.json` に入るのは、作品のタイトル・シリーズ・ジャンル・観た日とサービス・観る予定のサービス・評価・作品のリンク・登録日時だけです。コメント、アカウント情報、ID は入りません。

リポジトリの Variables に `MITANA_WORKLOAD_IDENTITY_PROVIDER` と `MITANA_PAGES_BUCKET`（`gs://` なし）を登録します。

## 手元で見る・テスト

```sh
python3 -m http.server 8000 -d docs
for f in docs/*.js; do node --check "$f"; done
node --test tests/*.test.js
```

`tests/fixture.json` は作り物のデータです。CI（`.github/workflows/kintore-ci.yml`）でも pull request と main への push で同じテストを動かします。

## キャッシュ

GitHub Pages は `max-age=600` で配信するので、`index.html` は `style.css` と `graphs.js` を中身のハッシュ付き（`?v=`）で読む。`docs/style.css` か `docs/graphs.js` を変えたら `node scripts/stamp-assets.mjs` を実行する（CI が `--check` でずれを見つける）。

## README の睡眠の草

プロフィールの README で、筋トレの記録より上（いちばん上）に `docs/sleep-grass-light.svg` / `docs/sleep-grass-dark.svg` を貼っています。筋トレの草と同じ形（日曜はじまりの 53 週）で、眠った日を青で塗った画像です。`scripts/sleep-grass.mjs` が `docs/data/sleep.json` から作ります。週の並べ方と描き方は `scripts/kintore-grass.mjs` と同じものを使います。

- 色の濃さは睡眠時間の固定のしきい値で 4 段階です（5 時間未満・6 時間未満・7 時間未満・7 時間以上）。記録のない日は塗りません
- `docs/data/sleep.json` は起床日と睡眠時間（分）だけを持ちます。このリポジトリは公開なので、就寝と起床の時刻は入れません。形は `{"version": 1, "generatedAt": "...", "days": [{"date": "2026-10-28", "minutesAsleep": 345}]}` です
- 毎日 11:00 JST に sleep-log の Cloud Run Job が `sleep.json` を GCS に書き出し、11:36 JST に `.github/workflows/sleep-fetch.yml` が取得してコミットします。GCP への認証は Workload Identity 連携（鍵なし）で、GCP 側の条件はこの workflow のパスと main ブランチに固定しています
- 取得した JSON に `date` と `minutesAsleep` 以外の項目があれば、コミットせずに失敗します
- 手元では `node scripts/sleep-grass.mjs [--end YYYY-MM-DD]`（省略時は日本時間の今日）で作れます

## README の開発の草

睡眠の草の上に `docs/github-grass-light.svg` / `docs/github-grass-dark.svg` を貼っています。公開プロフィールの GitHub の草を、筋トレ・睡眠の草と同じ形で描き直したものです。

- 毎日 0:46 JST に `.github/workflows/github-fetch.yml` が、ログインせずに `https://github.com/users/gesoges0/contributions` を読みます。`scripts/github-calendar.mjs` が日ごとの件数と色の段階（GitHub が付けた `data-level`）を取り出して `docs/data/github.json`（`{"version": 1, "days": [{"date": "2026-12-16", "count": 45, "level": 3}]}`）にし、`scripts/github-grass.mjs` が草を作ります
- 件数と色の段階はプロフィールの草とまったく同じです。プロフィールが非公開の貢献を件数として表示しているので、非公開リポジトリ（会社のものも含む）の分も件数だけ入ります。リポジトリ名や内容は入りません
- ページの形が変わってマスを読めなくなったら、ワークフローは失敗してコミットしません
- 手元では `node scripts/github-calendar.mjs <保存した HTML>` と `node scripts/github-grass.mjs [--end YYYY-MM-DD]` で作れます
