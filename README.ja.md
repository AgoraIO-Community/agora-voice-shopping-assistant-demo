# Agora 音声ショッピングアシスタント デモ

[English](README.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja.md)

この文書のみを日本語に翻訳しています。アプリの画面と音声会話は英語です。以下の発話例は英語で話してください。日本語訳は意味を確認するためのものです。

オフィス用ヘッドセットの販売会社からの営業電話を体験できます。営業担当の Jamie が Agora Conversational AI で応対し、Shopify の最新の商品情報を比較します。

**[デモを試す →](https://agora-voice-shopping-assistant-demo.vercel.app/?utm_source=github&utm_medium=referral&utm_campaign=recipes_top10&utm_content=readme_live_demo_v1)**

**[Agora Recipes で音声 AI デモをもっと探す →](https://recipes.agora.io/topics/popular-use-cases?utm_source=github&utm_medium=referral&utm_campaign=recipes_top10&utm_content=readme_topics_v1#recipes)**

[![Agora](https://img.shields.io/badge/Voice_AI-Agora-099DFD)](https://www.agora.io/en/products/conversational-ai-engine/)
[![Next.js](https://img.shields.io/badge/Next.js-black?logo=nextdotjs&logoColor=white)](https://nextjs.org/docs)
[![Shopify](https://img.shields.io/badge/Shopify-Global_Catalog-7AB55C)](https://shopify.dev/docs/agents/catalog/global-catalog)
[![MIT License](https://img.shields.io/badge/License-MIT-green)](LICENSE)

[機能](#features) · [技術構成](#tech-stack) · [ローカル実行](#run-locally) · [Vercel へのデプロイ](#deploy-to-vercel) · [使い方](#how-it-works) · [カスタマイズ](#customize) · [よくある質問](#faq) · [関連リンク](#more)

<a id="what-you-can-do"></a>

<a id="features"></a>

## 機能

- **模擬の営業電話。** Jamie が会話を始め、チームの購入要件を確認します。
- **会話に沿った Shopify 検索。** 提案済みの商品について質問したり、別の候補や条件の変更をリクエストしたりできます。
- **市場の選択：** 配送先の初期設定は米国です。配送先や希望通貨は音声で指定できます。
- **予算に応じた比較：** 任意の予算内で商品を比較します。
- **商品詳細：** 価格、販売状況、バリエーション、販売元を確認できます。
- **追加質問と文字起こし：** 条件を変更し、リアルタイムのテキストを確認できます。
- **フィードバック：** 通話後に使い心地と作りたいものを伝えられます。用途が合わない場合は、開始ボタンの下の **Don't see your use case?** を選びます。セルフホストの場合は、`lib/submit-feedback.ts` で送信先を設定すると回答を収集できます。
- **ツール呼び出しの表示：** 各ツール呼び出しは、引数、結果、所要時間とともに文字起こしに表示されます。Shopify カタログと Northline CRM のツール呼び出しが両方表示されます。

<a id="tech-stack"></a>

## 技術構成

- **フロントエンド：**  Next.js、React、TypeScript。
- **音声 AI：**  Agora Conversational AI、Agents SDK、RTC、RTM。
- **モデル：**  Deepgram STT、OpenAI LLM、MiniMax TTS。
- **商品データ：** 読み取り専用ツールから Shopify Global Catalog にアクセスします。

<a id="quick-start"></a>

<a id="run-it"></a>

<a id="try-it"></a>

<a id="conversation"></a>

## はじめに

<a id="run-locally"></a>

### npm でプロジェクトを作成

Node.js 24 で編集可能なプロジェクト全体を作成します。

```bash
npx agora-voice-shopping-assistant-demo@latest my-app
cd my-app
```

続いて、以下の手順で依存関係と認証情報を設定してください。作成先は存在しないか、空のディレクトリである必要があります。生成ツールは依存関係のインストールや認証情報の設定を行いません。`@latest` は npm の最新公開版を使用するため、リポジトリと異なる場合があります。メンテナー向けの説明は [npm リリースと Vercel 自動化（英語）](https://github.com/AgoraIO-Community/agora-voice-shopping-assistant-demo/blob/main/docs/npm-release.md) を参照してください。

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

Shopify の任意設定は [env.local.example](env.local.example) を参照してください。

字幕に商品カードや比較表を表示するには、Agora からアクセスできる HTTPS オリジンが必要です。Vercel 本番環境ではシステムの本番 URL を使用できます。その他の環境では `SHOPPING_TOOL_ORIGIN` に設定します。サーバーは既存の App ID と App Certificate で短期 Signaling トークンを発行します。基本設定で音声ショッピングを利用できます。

**2. アプリを起動**

```bash
pnpm run doctor
pnpm run dev
```

[http://localhost:3000](http://localhost:3000) を開き、**Start simulated call** を選んでマイクの使用を許可します。必要に応じて要約を依頼し、終了ボタン（**End session**）で通話を終えます。

各セッションは10分後に自動終了します。続けるには Start again を選択してください。

<a id="deployment"></a>

<a id="deploy-to-vercel"></a>

### Vercel へのデプロイ

[![Vercel にデプロイ](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FAgoraIO-Community%2Fagora-voice-shopping-assistant-demo&env=NEXT_PUBLIC_AGORA_APP_ID%2CNEXT_AGORA_APP_CERTIFICATE&envDescription=Agora%20App%20ID%20and%20App%20Certificate%20from%20Agora%20Console.%20Enable%20Conversational%20AI%20for%20the%20project.&envLink=https%3A%2F%2Fdocs.agora.io%2Fen%2Fintroduction%2Fconsole-setup&project-name=agora-voice-shopping-assistant-demo&repository-name=agora-voice-shopping-assistant-demo)

1. ボタンからリポジトリを自分の Git アカウントにクローンし、Vercel に取り込みます。
2. **Next.js** と Node.js 24 を選びます。
3. **Environment Variables** で `NEXT_PUBLIC_AGORA_APP_ID` と `NEXT_AGORA_APP_CERTIFICATE` を設定してデプロイします。

Community の公式デモは、GitHub Actions で検証に成功した後に本番へデプロイします。README やドキュメントのみの変更ではデプロイせず、`main` のアプリ、静的アセット、依存関係、ビルド設定の変更で実行します。認証情報、パスフィルター、手動デプロイは[メンテナー向けデプロイ設定（英語）](https://github.com/AgoraIO-Community/agora-voice-shopping-assistant-demo/blob/main/docs/npm-release.md#production-website-deployment-with-github-actions)を参照してください。本番デプロイの workflow は Community リポジトリでのみ実行します。

<a id="how-it-works"></a>

## 使い方

1. **模擬通話を開始します。** マイクの使用を許可し、アシスタントからの挨拶を待ちます。
2. **購入要件を伝えます。** オフィス用ヘッドセットの用途、予算、数量、導入時期を伝えます。
3. **質問して比較します。** Jamie は会話中の商品情報を使って答え、必要な情報だけを追加で調べます。重要な点が聞き取れない場合は、先に確認します。
4. **営業からの連絡を希望するか選びます。** 購入意向が明確な場合、アシスタントは CRM に営業フォローアップを準備し、承認を求めます。音声で答えるか、文字起こし内の **Approve** または **Decline** を選びます。承認後、模擬の営業引き継ぎで会話を締めくくります。接続を切るには **End session** を選びます。

### アーキテクチャ

```mermaid
flowchart TB
  Browser[ブラウザーの音声画面] <-->|RTC 音声| Agent[Agora 音声 AI Agent]
  Agent -->|RTM 文字起こしとイベント| Browser
  Browser -->|開始と停止のリクエスト| Server[Next.js サーバー]
  Server -->|RTC と RTM のトークン| Browser
  Server -->|開始と停止| Agent
  Agent -->|読み取り専用 HTTP ツール| Catalog[Shopify Global Catalog MCP]
  Catalog -->|検索結果と商品詳細| Agent
```

Next.js がブラウザー用トークンを発行し、Agora Agent を起動します。Agent は会話中に Shopify の商品を検索します。詳細は [ARCHITECTURE.md](ARCHITECTURE.md) を参照してください。

<a id="faq-and-limitations"></a>

<a id="faq"></a>

## よくある質問

### Shopify ストアや API キーは必要ですか？

デモを試す際は不要です。本番利用は [Shopify の認証ガイド](https://shopify.dev/docs/agents/get-started/authentication)を参照してください。

### 何を質問できますか？

例：「We need 20 wired headsets for our support team next month. What can we get for under $100 each?」（来月、サポートチーム用に有線ヘッドセットが20台必要です。1台100ドル以下でどんな製品がありますか？）

### おすすめ商品はどこから取得しますか？

Shopify Global Catalog から現在の販売情報を取得します。詳細と最終価格は販売元のサイトで確認し、購入も販売元のサイトで行います。

### 希望する商品が見つからないのはなぜですか？

検索語、配送先の国、通貨、予算によって結果が異なります。語句や予算を変えてください。レート制限の場合は時間をおいて再試行してください。

### 音声セッションを開始できないのはなぜですか？

ブラウザーのマイク権限、入力機器、Agora App ID、App Certificate、Conversational AI の利用権限を確認します。localhost または HTTPS を使ってください。`pnpm run doctor` でローカル設定を確認し、画面のエラーに従って再試行します。

### 会話のコピーを保存できますか？

はい。Inspector で **Export session evidence** を選び、現在または直前の通話を JSON でダウンロードできます。次の通話やページ更新の前にエクスポートしてください。

<a id="customize"></a>

### 実際の業務に近づけるにはどうしますか？

[RAG](https://docs.agora.io/en/ai/build/custom-model-integration/custom-llm)、[ツール呼び出し](https://docs.agora.io/en/ai/build/tools/custom-tools)、[MCP](https://docs.agora.io/en/ai/build/tools/mcp-tools) で独自のナレッジベースや業務サービスに接続します。

### 自分の用途に合わせるにはどうしますか？

用途に合わせて Agent のプロンプト、業務ツール、インターフェースを変更します。

## ライセンスと出典

[MIT License](LICENSE) の下で公開しています。[第三者の権利表記](THIRD_PARTY_NOTICES.md)を保持してください。 商品データ：[Shopify Global Catalog](https://shopify.dev/docs/agents/catalog/global-catalog)。

<a id="more"></a>

## 関連リンク

- **[Recipes](https://recipes.agora.io/)：** Agora のデモや連携例を探せます。
- **[Docs](https://docs.agora.io/en/ai)：** 音声 Agent の構築と拡張を学べます。
- **[Console](https://console.agora.io/)：** プロジェクト、認証情報、使用量を管理します。

ローカルの CRM 承認結果は Node 24 の SQLite に保存されます。`SHOPPING_DECISIONS_DB_PATH` でファイルを指定できます。Vercel では EVAL 対応 Redis の HTTPS REST エンドポイントとトークンを `SHOPPING_DECISIONS_REDIS_URL` と `SHOPPING_DECISIONS_REDIS_TOKEN` に設定してください。保存対象は有効期間内の識別用ハッシュと判断結果です。商品比較から市場とバリエーション ID をダウンロードできます。
