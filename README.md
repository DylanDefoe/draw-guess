# 你画我猜 · Gemini

一个基于 `React + TypeScript + Canvas API` 的单人你画我猜小游戏：
玩家在画布上作画，Gemini 模型会在你停笔后自动给出中文猜测。

## 功能

- 自由绘图：支持鼠标和触屏
- 工具栏：颜色、粗细、橡皮擦、清空画布
- AI 猜测流：停笔后防抖触发识图猜测
- 结果固定中文：提示词和结果清洗双重约束
- 配置面板：可设置 API Key / 模型 / 猜测间隔
- 响应式布局：桌面左右分栏、移动端上下布局

## 环境要求

- Node.js 18+
- pnpm 8+

## 启动项目

```bash
pnpm install
pnpm dev
```

访问终端输出的本地地址（通常是 `http://localhost:5173`）。

## 构建

```bash
pnpm build
pnpm preview
```

## Gemini Key 获取

1. 打开 Google AI Studio
2. 创建 API Key
3. 在页面右侧设置面板填写 `Gemini API Key`

默认模型是 `gemini-2.0-flash`，也可以在设置中自行改成其他可用模型。

## 可选环境变量

你可以通过 `.env` 覆盖默认模型（可选）：

```bash
VITE_GEMINI_MODEL=gemini-2.0-flash
```

## 重要说明

- 当前是前端直连模型 API，API Key 会暴露在浏览器环境，只适合个人测试或 Demo。
- 若要上线生产环境，建议改成后端代理调用。

## 常见问题

- `API Key 无效或没有权限`：检查 Key 是否正确、模型是否可访问。
- `请求过于频繁或额度不足`：命中免费额度或速率限制，稍后再试。
- 长时间无结果：检查网络，或把猜测间隔适当调大（如 1500ms）。
