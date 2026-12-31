# agy Chrome Side Panel

一个极简、零依赖、完全可审计的 **Chrome 侧边栏插件 + 本地 `agy` CLI 桥接**。  
无需申请或填写 API Key，直接复用你本机已登录的 [Google Antigravity CLI (`agy`)](https://antigravity.google/docs/getting-started) 账号配额在浏览器里随时提问、读网页、划词解释。

---

## 给 AI 助手的安装指南 / Instructions for AI Agents

如果你是用户派来安装本项目的 AI 助手（Antigravity / Claude Code / Cursor / Codex 等），请严格按以下 5 步执行，并仅在需要用户点浏览器确认时提示用户：

1. **检查 Python 3.9+**（`python3 --version` 或 Windows `python --version`）。本桥接仅用 Python 标准库，无需 `pip install`。
2. **检查并安装 `agy` CLI**：
   - 先检测 `agy --version`（同时检查 `~/.local/bin/agy` 或 Windows `%LOCALAPPDATA%\agy\bin\agy.exe`）。
   - 未安装则执行官方安装命令：
     - macOS / Linux：`curl -fsSL https://antigravity.google/cli/install.sh | bash`
     - Windows (PowerShell)：`irm https://antigravity.google/cli/install.ps1 | iex`
3. **确认 `agy` 已登录**：
   - 如果尚未登录，提示用户在终端运行 `agy login`（在浏览器完成 Google 账号授权）。
4. **启动本地桥接并验证健康检查**：
   - macOS / Linux：`bash bridge/start.sh`（后台或独立终端保持运行）
   - Windows (PowerShell)：`powershell -ExecutionPolicy Bypass -File bridge\start.ps1`
   - 验证 `curl -s http://127.0.0.1:4789/health` 返回 `"ok": true` 和 `"agy_installed": true`。
5. **引导用户加载 Chrome 扩展（唯一需用户手点一步）**：
   - 打开 `chrome://extensions`
   - 打开右上角 **开发者模式**
   - 点击 **加载已解压的扩展程序**，选择本仓库中的 `extension/` 文件夹
   - 点击浏览器工具栏扩展图标打开侧边栏；绿点亮起即安装成功。

*(可选加固：加载完扩展后，可从 `chrome://extensions` 复制扩展 ID，启动桥接前设置 `AGY_BRIDGE_ALLOWED_EXT_ID=<扩展ID>` 将桥接锁死为仅该扩展可访问。)*

---

## 目录结构

```text
agy-chrome-sidepanel/
├── bridge/
│   ├── server.py     # 零依赖 Python 本地桥接（127.0.0.1:4789，SSE 流式 + 常驻预热进程）
│   ├── start.sh      # macOS / Linux 启动脚本
│   └── start.ps1     # Windows PowerShell 启动脚本
├── extension/        # 纯原生 Chrome Manifest V3 侧边栏（无打包、无外部依赖）
│   ├── manifest.json
│   ├── background.js
│   ├── sidepanel.html
│   ├── sidepanel.css
│   └── sidepanel.js
├── SECURITY.md       # 安全模型与权限说明
└── LICENSE           # MIT
```

## 常用配置（环境变量）

| 变量 | 默认值 | 说明 |
|---|---|---|
| `AGY_BRIDGE_MODEL` | `gemini-4-hydrogen-low` | 默认模型（可用 `agy models` 查看可选值） |
| `AGY_BRIDGE_PORT` | `4789` | 本地监听端口（修改后需同步修改 `extension/manifest.json` 和 `sidepanel.js`） |
| `AGY_BRIDGE_ALLOWED_EXT_ID` | *(空)* | 填 32 位扩展 ID 后仅放行该扩展的 Origin |
| `AGY_BRIDGE_MAX_CONTEXT` | `10000` | 单次附带网页正文/选中文字的最大字符数 |

## 安全说明

全部代码均为明文、无混淆、零第三方依赖，详见 [SECURITY.md](./SECURITY.md)：
- 仅监听 `127.0.0.1`，严格校验 `Origin` 与 `Content-Type`，拒绝外部网页跨域调用。
- `agy` 进程以 `--mode plan --disable-slash-commands` 运行在独立空临时目录中，防范网页提示词注入触碰本地文件。
- 扩展不申请 `<all_urls>` 权限，不读取 Cookie / 密码 / 浏览历史，无任何外部上报。
