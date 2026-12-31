chrome.runtime.onInstalled.addListener(() => {
  if (chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
  }
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: "agy-ask-selection",
      title: "用 agy 解释选中内容",
      contexts: ["selection"]
    });
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== "agy-ask-selection" || !tab || !tab.id) {
    return;
  }
  const text = (info.selectionText || "").trim();
  await chrome.storage.local.set({
    pendingSelection: {
      text,
      title: tab.title || "",
      url: tab.url || "",
      ts: Date.now()
    }
  });
  try {
    await chrome.sidePanel.open({ tabId: tab.id });
  } catch (_) {
    // User can open the panel manually if Chrome blocks programmatic open.
  }
});
