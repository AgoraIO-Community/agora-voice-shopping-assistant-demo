# Agora 音声ショッピングアシスタント デモ

[English](README.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja.md)

> このデモは Agora Conversational AI v3（`agora-agents` 3.x、Platform API `https://agents.api.agora.io`）を使用します。v2 版は [`v2` ブランチ](https://github.com/AgoraIO-Community/agora-voice-shopping-assistant-demo/tree/v2)にあります。

## Northline 開発版

架空の生活用品、旅行用品、オーディオ製品の計9点をマイクなしで閲覧できます。色を選んでカートに追加し、模擬チェックアウトを確認できます。米ドル表示で、決済や注文は発生しません。カートの有効期限は作成から1時間です。ローカルで Redis を使わずに単一プロセスで実行すると、再起動時にカートが消えます。

**Talk to Jamie** を選ぶと音声で買い物を始められます。会話履歴はデスクトップでは商品一覧の左側、スマートフォンでは下側に表示され、閲覧中も通話を操作できます。2点の商品の **Compare** を順に選ぶと比較できます。色を選んで画像を確認してからカートに追加できます。

Jamie は会話から買い物の意図を読み取ります。ストアは商品、検索範囲、予算、在庫、選択した種類とカートのバージョンを確認します。曖昧な場合は商品、種類と数量を伝えてください。商品詳細で種類が未選択の場合、ブラウザーは発話に一致する種類が一つだけあれば、その ID を同じアプリに送ります。文字起こしは送りません。カートの更新には一致する署名付きの追加リクエストが必要です。

通話開始後は英語の音声だけで操作できます。“Compare two headphones for calls under $100 each” で2点を並べて比較し、“Suggest two travel gifts under $100 each” でおすすめを表示します。“Show Drift in Cream” の後に “Switch to Lake” と言って画像の変化を確認します。色が曖昧な場合は希望の色を伝えてください。手動で選んだ色も使えます。“Put two of this color in my cart” で2点を追加し、“Preview the demo checkout” で158米ドルの模擬チェックアウトが自動表示されます。1点に変更すると小計は79米ドルになり、以前の確認内容は無効になります。チェックアウトで個人情報を収集しません。音声認識、モデルのツール選択、RTM 配信は別途実際の通話で確認してください。

Node 24 と pnpm 9.15.9 で `pnpm install --frozen-lockfile`、`pnpm dev` を実行します。音声には `env.local.example` を未作成の `.env.local` にコピーし、`NEXT_PUBLIC_AGORA_APP_ID` とサーバー専用の `NEXT_AGORA_APP_CERTIFICATE` を設定します。`SHOPPING_TOOL_ORIGIN` は同じデプロイ先に届く公開 HTTPS オリジンにしてください。再起動し Talk to Jamie を選び、英語で話します。オフライン検証は `pnpm verify:store` です。

Vercel または複数インスタンスにデプロイする前に、サーバー専用の `REDIS_URL` を設定します。画面と音声ツールは同じ Redis 7 を使用し、プレビューと本番のデータベースは分けてください。TLS 接続の `rediss://` を推奨します。Lua と `SET KEEPTTL` が必要です。Vercel で共有ストレージを使用できない場合は HTTP 503 を返します。ローカルの Redis で `pnpm run test:shared-cart` を実行すると、2プロセス間の動作を確認できます。既定のポートは 6379 で、`TEST_REDIS_PORT` で変更できます。

任意で SHOPIFY_STORE_DOMAIN（myshopify.com ドメイン）と SHOPIFY_STOREFRONT_ACCESS_TOKEN（商品読み取り用の公開トークン）を設定し再起動します。新しいカートごとに公開済みの米ドル商品を最大24点、各12種類まで読み込みます。音声でおすすめと比較を表示できます。商品情報はモデルに送信されるため、公開サンプルのみ使用してください。カートと決済は模擬動作です。

[Recipe](RECIPE.md) · [Architecture](ARCHITECTURE.md) · [Third-party notices](THIRD_PARTY_NOTICES.md) · [License](LICENSE)

### ローカル実行

Node.js 24、pnpm 9.15.9、Conversational AI を有効にした [Agora プロジェクト](https://console.agora.io/)が必要です。

**1. インストールと設定**

このリポジトリをクローンまたはダウンロードし、そのディレクトリでターミナルを開きます。

```bash
pnpm install --frozen-lockfile

if [ ! -f .env.local ]; then
  cp env.local.example .env.local
fi
```

[Agora Console](https://console.agora.io/) でプロジェクトを作成または選択します。**Manage credentials** を開き、**App ID** と **Primary certificate** を `.env.local` にコピーします（[手順](https://docs.agora.io/en/introduction/console-setup)）。

```dotenv
NEXT_PUBLIC_AGORA_APP_ID=your_agora_app_id
NEXT_AGORA_APP_CERTIFICATE=your_agora_app_certificate
```

デフォルトの音声・言語モデルには別途 API キーは不要です。App Certificate はサーバー専用です。`.env.local` に保存し、ブラウザーのコードに公開しないでください。設定例は [env.local.example](env.local.example) を参照してください。

### 音声セッションを開始できないのはなぜですか？

ブラウザーのマイク権限、入力機器、Agora App ID、App Certificate、Conversational AI の利用権限を確認します。localhost または HTTPS を使ってください。`pnpm run doctor` でローカル設定を確認し、画面のエラーに従って再試行します。

### 会話のコピーを保存できますか？

はい。Inspector で **Export session evidence** を選び、現在または直前の通話を JSON でダウンロードできます。次の通話やページ更新の前にエクスポートしてください。

## 関連リンク

- **[Recipes](https://recipes.agora.io/)：** Agora のデモや連携例を探せます。
- **[Docs](https://docs.agora.io/en/ai)：** 音声 Agent の構築と拡張を学べます。
- **[Console](https://console.agora.io/)：** プロジェクト、認証情報、使用量を管理します。
