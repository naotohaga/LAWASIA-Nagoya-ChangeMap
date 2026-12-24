# Change Map MVP

社内プロジェクト・組織変更可視化システムのMVP実装。
`ChangeMap_MVP_要件定義書.md` に基づき、タスク管理ではなく **変更と意思決定の可視化** を目的とする。

- いま何が進行しているか / なぜ行われているか / どの段階か
- 何が決定済みで何が未決定か / 誰が責任者・決定者か
- 誰にどんな影響があるか / どの事項について意見を募集しているか

## 技術構成

| 項目 | 内容 |
|---|---|
| フレームワーク | Next.js 16 (App Router) + TypeScript |
| DB | SQLite (better-sqlite3)。`data/changemap.db` に自動作成 |
| スタイル | Tailwind CSS v4 |
| 認証 | MVP用の簡易ログイン(ユーザー選択式、cookieに actor_id 保持) |
| 通知 | システム内通知(ヘッダーのベルアイコン) |

## 起動方法

```bash
npm install
npm run dev
```

http://localhost:3000 を開くとログイン画面が表示される。
初回起動時にサンプルデータ(職員10名+プロジェクト6件+意見・更新履歴)が自動投入される。

**データをリセットするには** `data/changemap.db` を削除して再起動する。

## サンプルユーザー

| ユーザー | 役割 | できること |
|---|---|---|
| 山田 太郎(情シス部長) | 管理者 | 全プロジェクト閲覧・編集、投稿削除 |
| 佐藤 花子 / 鈴木 一郎 / 田中 美咲 | プロジェクト担当者 | 担当プロジェクトの登録・更新・意見処理 |
| 高橋 健太 ほか | 一般職員 | 閲覧・検索・意見投稿・自分の投稿確認 |
| 加藤 剛(営業部長) | 一般職員(管理職) | 「管理職」公開範囲のプロジェクトも閲覧可 |

## 画面構成

| パス | 画面 |
|---|---|
| `/login` | 簡易ログイン(ユーザー選択) |
| `/` | プロジェクト一覧(フィルター・並べ替え・検索) |
| `/projects/[id]` | プロジェクト詳細(現在地・意思決定・影響・意見・更新履歴) |
| `/projects/[id]/feedback` | 意見提出(受付番号発行) |
| `/projects/[id]/update` | 状況更新(何が/なぜ/次に の3項目+テンプレート・プレビュー・下書き) |
| `/projects/[id]/manage-feedback` | 意見処理(ステータス・回答・意思決定との関連付け) |
| `/projects/new` | プロジェクト新規登録(担当者・管理者のみ) |
| `/my-feedback` | 自分の投稿一覧(処理状況の確認) |

## データモデル

要件8章のとおり `actors` / `projects` / `project_actor_relations` / `decisions` /
`impacts` / `feedbacks` / `updates` / `notifications` を分離して保持
(スキーマは [lib/db.ts](lib/db.ts)、選択肢定数は [lib/constants.ts](lib/constants.ts))。
IDはすべて接頭辞付き文字列(`prj_` / `act_` / `dec_` …)で、将来のDecisionGraph
(グラフDB移行)を想定している。

データアクセスはすべて `/api/*` の API Routes 経由(将来のAPI公開を想定):

- `GET/POST /api/projects`、`GET/PATCH /api/projects/[id]`
- `POST /api/projects/[id]/updates`(更新確定+通知生成)
- `GET/POST /api/projects/[id]/feedbacks`、`PATCH/DELETE /api/feedbacks/[id]`
- `GET /api/feedbacks/mine`、`GET/PATCH /api/notifications`
- `POST /api/auth/login|logout`、`GET /api/auth/me|users`、`GET /api/actors`

## 外部公開(一時デモ)

PCでアプリを起動している間だけ、外部の人が見られる共有URLを発行する手順。
Cloudflare Tunnel(Quick Tunnel)を使うため、アカウント登録・費用は不要。

```powershell
# 0. 初回のみ: cloudflared をインストール
winget install --id Cloudflare.cloudflared

# 1. (任意) 合言葉をかけたい場合は .env.local の SITE_PASSCODE の
#    コメントを外して任意の値を設定(現在は無効化中 = 合言葉なしでログイン可)

# 2. アプリを本番モードで起動(ChangeMapフォルダで)
npm run build
npm start

# 3. 別のターミナルでトンネルを開始
cloudflared tunnel --url http://localhost:3000
```

**ポート3000が他のプロジェクト(Project Governance Designer等)に使われている場合**は、
別ポートで起動してトンネルもそのポートに向ける:

```powershell
npm start -- -p 3100
cloudflared tunnel --url http://localhost:3100
```

3.で表示される `https://xxxx.trycloudflare.com` が共有URL。URLと合言葉を(できれば別経路で)相手に伝える。

**注意**
- PCを閉じる・トンネルを止めると見えなくなる
- URLはトンネルを再起動するたびに変わる(固定にはCloudflareアカウント+独自ドメインのNamed Tunnel、または常時ホスティングが必要)
- データはPC内の `data/changemap.db` に保存される
- `.env.local` の `SITE_PASSCODE` を削除すると合言葉なしでログインできる(ローカル開発向け)

## MVPの範囲外(未実装)

パスワード認証、メール通知、ファイルアップロード(ファイル名のみ記録)、
ユーザー管理UI(シードで代替)、監査ログ画面、完全匿名投稿
(「表示上匿名」のみ。担当者には氏名が見える旨をUIに明示)。
