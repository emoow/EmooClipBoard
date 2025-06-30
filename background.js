// background.js
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "saveToEmooClipboard",
    title: "Save to emoo clipboard",
    contexts: ["selection"]
  });
  chrome.contextMenus.create({
    id: "pasteFromEmooClipboard",
    title: "Paste from emoo clipboard",
    contexts: ["editable"]
  });
  console.log('Smart Clipboard extension installed.');
});

// Listen for messages from content script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'clipboard_event') {
    console.log(`Clipboard event detected: ${message.eventType}`);
    // Optionally, you can process clipboard data here if sent
  }
});

// Listen for context menu click to save selected text or paste from clipboard
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "saveToEmooClipboard" && info.selectionText) {
    chrome.storage.local.get({clipboardHistory: []}, (result) => {
      const updated = result.clipboardHistory;
      updated.push({
        content: info.selectionText,
        timestamp: Date.now(),
        id: Date.now().toString(36) + Math.random().toString(36).substr(2)
      });
      chrome.storage.local.set({clipboardHistory: updated});
    });
  } else if (info.menuItemId.startsWith("pasteFromEmooClipboard_")) {
    // Paste the selected clipboard item
    const idx = parseInt(info.menuItemId.replace("pasteFromEmooClipboard_", ""), 10);
    chrome.storage.local.get({clipboardHistory: []}, (result) => {
      const items = result.clipboardHistory.slice(0, 10);
      if (items[idx]) {
        chrome.tabs.sendMessage(tab.id, {
          action: 'pasteFromClipboardHistory',
          content: items[idx].content
        });
      }
    });
  }
});

// Dynamically update submenu for paste options
chrome.contextMenus.onShown.addListener((info, tab) => {
  if (info.menuIds.includes("pasteFromEmooClipboard")) {
    chrome.contextMenus.removeAll(() => {
      chrome.contextMenus.create({
        id: "saveToEmooClipboard",
        title: "Save to emoo clipboard",
        contexts: ["selection"]
      });
      chrome.contextMenus.create({
        id: "pasteFromEmooClipboard",
        title: "Paste from emoo clipboard",
        contexts: ["editable"]
      });
      chrome.storage.local.get({clipboardHistory: []}, (result) => {
        const items = result.clipboardHistory.slice(0, 10);
        items.forEach((item, idx) => {
          chrome.contextMenus.create({
            id: `pasteFromEmooClipboard_${idx}`,
            parentId: "pasteFromEmooClipboard",
            title: item.content.length > 30 ? item.content.slice(0, 30) + '...' : item.content,
            contexts: ["editable"]
          });
        });
      });
    });
  }
});


