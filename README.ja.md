# Agora 音声ショッピングアシスタント デモ

[English](README.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja.md)

## Northline 開発版

架空の生活用品、旅行用品、オーディオ製品の計9点をマイクなしで閲覧できます。色を選んでカートに追加し、模擬チェックアウトを確認できます。米ドル表示で、決済や注文は発生しません。カートは単一プロセスで最大1時間保持され、再起動で消えます。

Node 24 と pnpm 9.15.9 で `pnpm install --frozen-lockfile`、`pnpm dev` を実行します。音声には `env.local.example` を未作成の `.env.local` にコピーし、`NEXT_PUBLIC_AGORA_APP_ID` とサーバー専用の `NEXT_AGORA_APP_CERTIFICATE` を設定します。`SHOPPING_TOOL_ORIGIN` は同じプロセスに届く公開 HTTPS オリジンにしてください。再起動し Talk to Jamie を選び、英語で話します。オフライン検証は `pnpm verify:store` です。単一プロセスで実行します。任意で SHOPIFY_STORE_DOMAIN（myshopify.com ドメイン）と SHOPIFY_STOREFRONT_ACCESS_TOKEN（商品読み取り用の公開トークン）を設定し再起動します。新しいカートごとに公開済みの米ドル商品を最大24点、各12種類まで読み込みます。音声でおすすめと比較を表示できます。商品情報はモデルに送信されるため、公開サンプルのみ使用してください。カートと決済は模擬動作です。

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
