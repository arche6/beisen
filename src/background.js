chrome.runtime.onMessage.addListener((message, sender) => {
  if (message?.type !== 'beisen-helper:records' || !sender.frameId || sender.tab?.id == null) {
    return;
  }

  // 内嵌页与门户可能跨域。只在扩展内向同一标签页的顶层传递记录。
  chrome.tabs.sendMessage(sender.tab.id, message, { frameId: 0 }).catch(() => {
    // 顶层页面可能已经离开北森门户。
  });
});
