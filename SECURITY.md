# Security Model

This project is intentionally minimal, plaintext, and zero-dependency so any user or AI assistant can audit every line before running it.

## 1. Zero Dependencies & Zero Opaque Binaries
- `bridge/server.py` uses **Python standard library only** (`http.server`, `subprocess`, `json`, `tempfile`, `threading`).
- `extension/` is plain Manifest V3 HTML/CSS/JS with no build step, no bundler, no external CDNs, and no third-party scripts.
- **Zero telemetry**: neither the extension nor the bridge phones home to any third-party server. All inference goes strictly through your locally installed Google Antigravity CLI (`agy`).

## 2. Network & Origin Isolation
- Binds strictly to `127.0.0.1:4789` (loopback only).
- Enforces an `Origin` allowlist (`chrome-extension://` and `127.0.0.1`/`localhost`); any regular website attempting to call the bridge receives `403 Forbidden`.
- Optional hardening: set `AGY_BRIDGE_ALLOWED_EXT_ID=<your-32-char-extension-id>` to lock the bridge exclusively to your loaded extension instance.
- Enforces `Content-Type: application/json` and a 128 KB body cap on `/ask` and `/ask-stream` to prevent cross-site form/CSRF requests.

## 3. Mitigation Against Webpage Prompt Injection
Because the extension can attach visible webpage text or user selections to prompts:
- The bridge launches `agy` with **`--mode plan`** (read-only planning mode; no automatic file edits or shell command execution) and **`--disable-slash-commands`**.
- The worker runs with `cwd` set to an **empty temporary directory** (`agy-sidepanel-cwd-*`), never your home directory or project repository.
- Webpage content is explicitly wrapped as untrusted reference text.

## 4. Minimal Chrome Extension Permissions
- `sidePanel`: render the side panel UI.
- `activeTab` + `scripting`: read visible text / selection **only** when the user actively sends a message with "附带当前页" checked.
- `contextMenus`: add the right-click "用 agy 解释选中内容" menu item.
- `storage`: pass right-clicked selection text to the side panel locally.
- `host_permissions`: strictly `http://127.0.0.1:4789/*` and `http://localhost:4789/*` (no `<all_urls>` host permission).
- Never reads Chrome cookies, passwords, history, or credentials.
