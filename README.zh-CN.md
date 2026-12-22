# Agora 语音购物助手演示

[English](README.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja.md)

> 本演示使用 Agora Conversational AI v3（`agora-agents` 3.x，Platform API `https://agents.api.agora.io`）。v2 版本保留在 [`v2` 分支](https://github.com/AgoraIO-Community/agora-voice-shopping-assistant-demo/tree/v2)。

## Northline 开发预览

无需麦克风即可浏览 9 款家居、旅行和音频示例商品、选择颜色、更新购物车并查看模拟结账。价格以美元显示，不会付款或下单。购物车在创建一小时后过期。单进程本地运行可不配置 Redis，重启后购物车清空。

点击 **Talk to Jamie** 开始语音购物。桌面端的对话记录在商品左侧，手机端在商品下方，浏览时可随时使用通话控件。依次点击两件商品的 **Compare** 即可手动比较。选择颜色后可查看对应图片，再加入购物车。

Jamie 根据对话理解购物意图。商店按商品目录、搜索范围、预算、库存、已选款式和购物车版本校验工具请求。遇到歧义时请明确商品、款式和数量。商品详情尚未选款时，浏览器可将当前发言唯一匹配的款式 ID 发给同一应用，不发送转写。只有对应的签名加购请求才能更新购物车。

通话开始后，可以全程用英语购物。说 “Compare two headphones for calls under $100 each” 并排对比两款耳机，或说 “Suggest two travel gifts under $100 each” 查看推荐。接着说 “Show Drift in Cream” 和 “Switch to Lake” 查看换色图片。颜色不明确时，先说明具体选项，也可以使用手动选择的颜色。说 “Put two of this color in my cart” 加入两副，再说 “Preview the demo checkout” 自动显示 158 美元的模拟结账摘要。改成一副后，小计变为 79 美元，旧摘要失效。结账不采集个人信息。离线测试无法验证真实语音识别、模型选用工具或 RTM 投递。

使用 Node 24 和 pnpm 9.15.9 运行 `pnpm install --frozen-lockfile` 和 `pnpm dev`。如需语音功能，仅在 `.env.local` 不存在时从 `env.local.example` 复制，设置 `NEXT_PUBLIC_AGORA_APP_ID` 和仅限服务器使用的 `NEXT_AGORA_APP_CERTIFICATE`。将 `SHOPPING_TOOL_ORIGIN` 设为指向同一部署的公网 HTTPS 来源。重启后选择 Talk to Jamie，用英语交流。用 `pnpm verify:store` 离线验证。

部署到 Vercel 或使用多个实例时，请先在服务端设置 `REDIS_URL`，让页面和语音工具连接同一个 Redis 7 数据库。推荐使用启用 TLS 的 `rediss://` 地址，预览环境和生产环境应使用不同的数据库。Redis 必须支持 Lua 脚本和 `SET KEEPTTL`。Vercel 无法使用共享存储时会返回 HTTP 503。使用本机 Redis 运行 `pnpm run test:shared-cart` 验证双进程购物车，默认端口为 6379，可通过 `TEST_REDIS_PORT` 指定。

可配置 SHOPIFY_STORE_DOMAIN（myshopify.com 域名）和 SHOPIFY_STOREFRONT_ACCESS_TOKEN（具备商品读取权限的公开令牌）后重启。每个新购物车只读加载最多 24 款已发布的美元商品，每款最多 12 个选项。语音助手可展示推荐商品或并排比较。仅使用公开样例数据，商品信息将发送给模型。购物车和结账仍为模拟。

[Recipe](RECIPE.md) · [Architecture](ARCHITECTURE.md) · [Third-party notices](THIRD_PARTY_NOTICES.md) · [License](LICENSE)

### 本地运行

需要 Node.js 24、pnpm 9.15.9，以及已启用 Conversational AI 的 [Agora 项目](https://console.agora.io/)。

**1. 安装与配置**

克隆或下载本仓库，然后在仓库目录中打开终端。

```bash
pnpm install --frozen-lockfile

if [ ! -f .env.local ]; then
  cp env.local.example .env.local
fi
```

在 [Agora Console](https://console.agora.io/) 创建或选择项目。打开 **Manage credentials**，将 **App ID** 和 **Primary certificate** 复制到 `.env.local`（[操作说明](https://docs.agora.io/en/introduction/console-setup)）：

```dotenv
NEXT_PUBLIC_AGORA_APP_ID=your_agora_app_id
NEXT_AGORA_APP_CERTIFICATE=your_agora_app_certificate
```

默认语音和语言模型无需单独配置 API Key。App Certificate 仅限服务端使用，请保存在 `.env.local`，不要暴露在浏览器代码中。配置模板见 [env.local.example](env.local.example)。

### 为什么无法启动语音会话？

检查浏览器麦克风权限、输入设备、Agora App ID、App Certificate 和 Conversational AI 权限。请使用 localhost 或 HTTPS。运行 `pnpm run doctor` 检查本地配置，再按页面错误提示重试。

### 可以保存对话副本吗？

可以。在 Inspector 中选择 **Export session evidence**，将当前或最近一次通话下载为 JSON。请在开始新通话或刷新页面前导出。

## 更多

- **[Recipes](https://recipes.agora.io/)：** 探索更多 Agora 演示与集成。
- **[Docs](https://docs.agora.io/en/ai)：** 学习构建和扩展语音 Agent。
- **[Console](https://console.agora.io/)：** 创建项目，管理凭据和用量。
