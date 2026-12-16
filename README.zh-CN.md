# Agora 语音购物助手演示

[English](README.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja.md)

## Northline 开发预览

无需麦克风即可浏览 12 款虚构耳机、选择颜色、更新购物车并查看模拟结账。价格以美元显示，不会付款或下单。购物车仅在单个进程中保存一小时以内，重启后清空。

使用 Node 24 和 pnpm 9.15.9 运行 `pnpm install --frozen-lockfile` 和 `pnpm dev`。如需语音功能，仅在 `.env.local` 不存在时从 `env.local.example` 复制，设置 `NEXT_PUBLIC_AGORA_APP_ID` 和仅限服务器使用的 `NEXT_AGORA_APP_CERTIFICATE`。将 `SHOPPING_TOOL_ORIGIN` 设为指向同一进程的公网 HTTPS 来源。重启后选择 Talk to Jamie，用英语交流。用 `pnpm verify:store` 离线验证。暂不支持多实例部署或 Shopify 开发商店。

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
