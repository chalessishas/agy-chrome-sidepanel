const BRIDGE_URL = "http://127.0.0.1:4789";

const statusBtn = document.getElementById("status-btn");
const statusDot = document.getElementById("status-dot");
const statusText = document.getElementById("status-text");
const btnLogin = document.getElementById("btn-login");
const btnNew = document.getElementById("btn-new");
const offlineBar = document.getElementById("offline-bar");
const offlineMsg = document.getElementById("offline-msg");
const btnRetry = document.getElementById("btn-retry");
const chatEl = document.getElementById("chat");
const inputEl = document.getElementById("input");
const chkPage = document.getElementById("chk-page");
const btnSend = document.getElementById("btn-send");
const iconSend = document.getElementById("icon-send");
const iconStop = document.getElementById("icon-stop");

let conversationId = null;
let lastSentPageKey = "";
let isBusy = false;
let activeController = null;

function setStatus(kind, text, showLogin = false) {
  statusDot.className = `dot dot-${kind}`;
  statusText.textContent = text;
  btnLogin.classList.toggle("hidden", !showLogin);
}

function setBusy(busy) {
  isBusy = busy;
  iconSend.classList.toggle("hidden", busy);
  iconStop.classList.toggle("hidden", !busy);
  btnSend.title = busy ? "停止" : "发送";
  btnSend.setAttribute("aria-label", busy ? "停止" : "发送");
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderInline(text) {
  return text
    .replace(/`([^`\n]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*\n]+)\*/g, "<em>$1</em>")
    .replace(
      /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
    );
}

function renderMarkdown(md) {
  const source = String(md || "").replace(/\r\n/g, "\n");
  const codeBlocks = [];
  const withPlaceholders = source.replace(/```[\w+-]*\n([\s\S]*?)```/g, (_, code) => {
    const idx = codeBlocks.length;
    codeBlocks.push(`<pre><code>${escapeHtml(code.replace(/\n$/, ""))}</code></pre>`);
    return `\n@@CB_${idx}@@\n`;
  });

  const lines = withPlaceholders.split("\n");
  const out = [];
  let inUl = false;
  let inOl = false;

  const closeLists = () => {
    if (inUl) { out.push("</ul>"); inUl = false; }
    if (inOl) { out.push("</ol>"); inOl = false; }
  };

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    const trimmed = line.trim();
    if (!trimmed) { closeLists(); continue; }

    const cb = trimmed.match(/^@@CB_(\d+)@@$/);
    if (cb) { closeLists(); out.push(codeBlocks[Number(cb[1])]); continue; }

    const h = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (h) { closeLists(); out.push(`<h${h[1].length}>${renderInline(escapeHtml(h[2]))}</h${h[1].length}>`); continue; }

    if (trimmed.startsWith("> ")) {
      closeLists();
      out.push(`<blockquote>${renderInline(escapeHtml(trimmed.slice(2)))}</blockquote>`);
      continue;
    }

    const ul = trimmed.match(/^[-*•]\s+(.+)$/);
    if (ul) {
      if (inOl) { out.push("</ol>"); inOl = false; }
      if (!inUl) { out.push("<ul>"); inUl = true; }
      out.push(`<li>${renderInline(escapeHtml(ul[1]))}</li>`);
      continue;
    }

    const ol = trimmed.match(/^\d+\.\s+(.+)$/);
    if (ol) {
      if (inUl) { out.push("</ul>"); inUl = false; }
      if (!inOl) { out.push("<ol>"); inOl = true; }
      out.push(`<li>${renderInline(escapeHtml(ol[1]))}</li>`);
      continue;
    }

    closeLists();
    out.push(`<p>${renderInline(escapeHtml(line))}</p>`);
  }

  closeLists();
  return out.join("");
}

function scrollBottom() {
  chatEl.scrollTop = chatEl.scrollHeight;
}

function appendMessage(className, text = "") {
  const el = document.createElement("div");
  el.className = className;
  el.textContent = text;
  chatEl.appendChild(el);
  scrollBottom();
  return el;
}

async function checkHealth() {
  setStatus("idle", "");
  offlineBar.classList.add("hidden");

  try {
    const res = await fetch(`${BRIDGE_URL}/health`, { cache: "no-store" });
    const data = await res.json();

    if (!data.agy_installed) {
      setStatus("err", "未安装");
      offlineMsg.textContent = "未检测到 agy CLI，请先安装";
      offlineBar.classList.remove("hidden");
      return;
    }

    if (data.authenticated === false) {
      setStatus("warn", "未登录", true);
      return;
    }

    setStatus("ok", data.version || "");
  } catch (_) {
    setStatus("err", "未连接");
    offlineMsg.textContent = "请先运行 bash bridge/start.sh";
    offlineBar.classList.remove("hidden");
  }
}

async function triggerLogin() {
  btnLogin.disabled = true;
  try {
    const res = await fetch(`${BRIDGE_URL}/login`, { method: "POST" });
    const data = await res.json();
    appendMessage("msg-muted", data.message || "已打开登录终端，完成后点击左上角刷新。");
  } catch (err) {
    appendMessage("msg-error", err.message);
  } finally {
    btnLogin.disabled = false;
  }
}

async function capturePageContext() {
  if (!chkPage.checked) return null;

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id) return null;
  if (tab.url && (tab.url.startsWith("chrome://") || tab.url.startsWith("chrome-extension://"))) {
    return null;
  }

  try {
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        const selection = (window.getSelection() || "").toString().trim();
        const text = (document.body ? document.body.innerText : "").trim().slice(0, 10000);
        return {
          title: document.title || "",
          url: location.href || "",
          selection,
          text: selection ? "" : text
        };
      }
    });
    if (!result) return null;
    if (result.selection) return result;
    const pageKey = `${result.url}|${result.text.length}`;
    if (conversationId && pageKey === lastSentPageKey) {
      return null;
    }
    lastSentPageKey = pageKey;
    return result;
  } catch (_) {
    return null;
  }
}

async function streamFromBridge(payload, signal, onUpdate) {
  const res = await fetch(`${BRIDGE_URL}/ask-stream`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal
  });

  if (!res.ok) {
    let errMsg = `请求失败 (${res.status})`;
    try {
      const data = await res.json();
      if (data && data.error) errMsg = data.error;
    } catch (_) {}
    throw new Error(errMsg);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";
  let accumulated = "";
  let finalResponse = "";

  const processBlock = (block) => {
    const lines = block.split("\n");
    let eventName = "message";
    const dataLines = [];
    for (const line of lines) {
      if (line.startsWith("event:")) eventName = line.slice(6).trim();
      else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
    }
    if (!dataLines.length) return;
    let parsed;
    try { parsed = JSON.parse(dataLines.join("\n")); } catch (_) { return; }

    if (eventName === "error") throw new Error(parsed.error || "agy 返回错误");
    if (eventName === "delta" && typeof parsed.text === "string") {
      accumulated += parsed.text;
      onUpdate(accumulated);
      return;
    }
    if (eventName === "message" && parsed && typeof parsed === "object") {
      if (parsed.conversation_id) conversationId = parsed.conversation_id;
      if (parsed.event === "step_update" && parsed.step_update) {
        const su = parsed.step_update;
        if (su.conversation_id) conversationId = su.conversation_id;
        if (typeof su.text_delta === "string" && su.text_delta) {
          accumulated += su.text_delta;
          onUpdate(accumulated);
        }
      } else if (parsed.event === "result" && parsed.result) {
        const r = parsed.result;
        if (r.conversation_id) conversationId = r.conversation_id;
        if (r.status && r.status !== "SUCCESS" && r.error) throw new Error(r.error);
        if (typeof r.response === "string") {
          finalResponse = r.response;
          onUpdate(finalResponse);
        }
      }
    }
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let sepIdx;
    while ((sepIdx = buffer.indexOf("\n\n")) !== -1) {
      const block = buffer.slice(0, sepIdx);
      buffer = buffer.slice(sepIdx + 2);
      processBlock(block);
    }
  }
  if (buffer.trim()) processBlock(buffer.trim());

  return finalResponse || accumulated || "(空回复)";
}

async function sendPrompt(rawPrompt, overrideContext = null) {
  const prompt = (rawPrompt || "").trim();
  if (!prompt || isBusy) return;

  setBusy(true);
  inputEl.value = "";
  autoResize();

  appendMessage("msg-user", prompt);
  const assistantEl = appendMessage("msg-assistant msg-muted", "…");
  activeController = new AbortController();

  try {
    const context = overrideContext || (await capturePageContext());
    const text = await streamFromBridge(
      { prompt, context, conversation_id: conversationId },
      activeController.signal,
      (partial) => {
        assistantEl.className = "msg-assistant";
        assistantEl.innerHTML = renderMarkdown(partial);
        scrollBottom();
      }
    );
    assistantEl.className = "msg-assistant";
    assistantEl.innerHTML = renderMarkdown(text);
  } catch (err) {
    if (err.name === "AbortError") {
      if (assistantEl.textContent === "…") assistantEl.remove();
    } else {
      const msg = err.message || "请求失败";
      assistantEl.className = "msg-error";
      assistantEl.textContent = msg;
      const lower = msg.toLowerCase();
      if (lower.includes("login") || lower.includes("auth")) {
        setStatus("warn", "未登录", true);
      } else if (lower.includes("fetch") || lower.includes("network")) {
        setStatus("err", "未连接");
        offlineBar.classList.remove("hidden");
      }
    }
  } finally {
    activeController = null;
    setBusy(false);
    scrollBottom();
  }
}

function autoResize() {
  inputEl.style.height = "auto";
  inputEl.style.height = `${Math.min(inputEl.scrollHeight, 140)}px`;
}

statusBtn.addEventListener("click", checkHealth);
btnRetry.addEventListener("click", checkHealth);
btnLogin.addEventListener("click", triggerLogin);
btnNew.addEventListener("click", () => {
  if (activeController) activeController.abort();
  conversationId = null;
  lastSentPageKey = "";
  chatEl.innerHTML = "";
  fetch(`${BRIDGE_URL}/reset`, { method: "POST" }).catch(() => {});
});

btnSend.addEventListener("click", () => {
  if (isBusy && activeController) {
    activeController.abort();
    return;
  }
  sendPrompt(inputEl.value);
});

inputEl.addEventListener("input", autoResize);
inputEl.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    if (!isBusy) sendPrompt(inputEl.value);
  }
});

async function consumePendingSelection() {
  try {
    const { pendingSelection } = await chrome.storage.local.get("pendingSelection");
    if (!pendingSelection || !pendingSelection.text) return;
    if (Date.now() - (pendingSelection.ts || 0) > 15000) {
      await chrome.storage.local.remove("pendingSelection");
      return;
    }
    await chrome.storage.local.remove("pendingSelection");
    await sendPrompt("解释选中的这段内容。", {
      title: pendingSelection.title || "",
      url: pendingSelection.url || "",
      selection: pendingSelection.text,
      text: ""
    });
  } catch (_) {}
}

checkHealth();
consumePendingSelection();
