// popup.js
let currentFilter = 'all';
let currentSearchQuery = '';

document.addEventListener('DOMContentLoaded', () => {
  loadClipboardHistory();
  setupEventListeners();
  renderClipboard();
  // 添加智能建议输入框和展示区
  const container = document.createElement('div');
  container.style.marginTop = '16px';
  const input = document.createElement('input');
  input.type = 'text';
  input.placeholder = '输入关键词获取智能建议';
  input.style.width = '70%';
  input.style.marginRight = '8px';
  const btn = document.createElement('button');
  btn.textContent = '获取建议';
  const suggestionList = document.createElement('ul');
  suggestionList.style.marginTop = '8px';
  btn.onclick = () => {
    getIntelligentSuggestions(input.value).then(suggestions => {
      suggestionList.innerHTML = '';
      suggestions.forEach(s => {
        const li = document.createElement('li');
        li.textContent = s;
        suggestionList.appendChild(li);
      });
      if (suggestions.length === 0) {
        const li = document.createElement('li');
        li.textContent = '无匹配建议';
        suggestionList.appendChild(li);
      }
    });
  };
  container.appendChild(input);
  container.appendChild(btn);
  container.appendChild(suggestionList);
  document.body.appendChild(container);
});

function setupEventListeners() {
  // Search functionality
  document.getElementById('search-input').addEventListener('input', (e) => {
    currentSearchQuery = e.target.value;
    filterAndDisplayHistory();
  });

  // Filter functionality
  document.getElementById('filter-select').addEventListener('change', (e) => {
    currentFilter = e.target.value;
    filterAndDisplayHistory();
  });

  // Clear all functionality
  document.getElementById('clear-all-btn').addEventListener('click', () => {
    if (confirm('Are you sure you want to clear all clipboard history? This cannot be undone! 😱')) {
      clearAllHistory();
    }
  });
}

function loadClipboardHistory() {
  chrome.storage.local.get(['clipboardHistory'], (result) => {
    const history = result.clipboardHistory || [];
    updateStats(history);
    filterAndDisplayHistory();
  });
}

function filterAndDisplayHistory() {
  chrome.storage.local.get(['clipboardHistory'], (result) => {
    let history = result.clipboardHistory || [];
    
    // Apply type filter
    if (currentFilter !== 'all') {
      history = history.filter(item => item.type === currentFilter);
    }
    
    // Apply search filter
    if (currentSearchQuery) {
      history = history.filter(item => 
        item.content.toLowerCase().includes(currentSearchQuery.toLowerCase())
      );
    }
    
    displayClipboardHistory(history);
  });
}

function updateStats(history) {
  const totalCount = history.length;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayCount = history.filter(item => new Date(item.timestamp) >= today).length;
  
  document.getElementById('total-count').textContent = totalCount;
  document.getElementById('today-count').textContent = todayCount;
}

function displayClipboardHistory(history) {
  const container = document.getElementById('clipboard-content');
  container.innerHTML = '';
  
  if (history.length === 0) {
    const emptyMessage = currentFilter !== 'all' || currentSearchQuery 
      ? '🤷‍♂️ No items match your filter! Try a different search or category.'
      : '🤷‍♂️ Nothing copied yet! Start copying some text and I\'ll remember it for you!';
    container.innerHTML = `<div class="empty-state">${emptyMessage}</div>`;
    return;
  }
  
  // Enhance items with usage data
  const enhancedHistory = enhanceHistoryWithMetadata(history);
  
  enhancedHistory.forEach((item, index) => {
    const itemElement = createClipboardItem(item, index);
    container.appendChild(itemElement);
  });
}

function enhanceHistoryWithMetadata(history) {
  return history.map(item => {
    // Add usage frequency and recency data
    const now = Date.now();
    const hoursSinceCreated = (now - item.timestamp) / (1000 * 60 * 60);
    const daysSinceCreated = hoursSinceCreated / 24;
    
    // Determine categories
    const categories = [];
    if (hoursSinceCreated < 1) categories.push('recent');
    if (item.usageCount && item.usageCount > 3) categories.push('frequent');
    if (item.isFavorite) categories.push('favorite');
    
    return {
      ...item,
      categories,
      isRecent: hoursSinceCreated < 1,
      isFrequent: item.usageCount && item.usageCount > 3,
      daysSinceCreated: Math.floor(daysSinceCreated)
    };
  });
}

function createClipboardItem(item, index) {
  const div = document.createElement('div');
  div.className = 'clipboard-item';
  div.setAttribute('data-type', item.type);
  
  // Add category classes
  if (item.categories) {
    item.categories.forEach(category => div.classList.add(category));
  }
  
  const preview = item.content.length > 50 ? item.content.substring(0, 50) + '...' : item.content;
  const timeAgo = getTimeAgo(item.timestamp);
  const usageCount = item.usageCount || 0;
  
  div.innerHTML = `
    <div class="item-header">
      <span class="item-type">${getTypeIcon(item.type)} ${item.type}</span>
      <span class="item-time">${timeAgo}</span>
    </div>
    <div class="item-content">${escapeHtml(preview)}</div>
    <div class="item-meta">
      <span class="usage-count">Used ${usageCount} times</span>
      ${item.isRecent ? '<span class="badge recent-badge">🔥 Recent</span>' : ''}
      ${item.isFrequent ? '<span class="badge frequent-badge">⚡ Popular</span>' : ''}
    </div>
    <div class="item-actions">
      <button class="action-btn copy-btn" data-content="${escapeHtml(item.content)}">📋 Copy</button>
      <button class="action-btn fill-btn" data-content="${escapeHtml(item.content)}">✨ Fill</button>
      <button class="action-btn favorite-btn" data-id="${item.id}">${item.isFavorite ? '⭐' : '☆'} Fav</button>
      <button class="action-btn delete-btn" data-id="${item.id}">🗑️ Delete</button>
    </div>
  `;
  
  // Add event listeners
  div.querySelector('.copy-btn').addEventListener('click', () => copyToClipboard(item.content, item.id));
  div.querySelector('.fill-btn').addEventListener('click', () => fillActiveField(item.content, item.id));
  div.querySelector('.favorite-btn').addEventListener('click', () => toggleFavorite(item.id));
  div.querySelector('.delete-btn').addEventListener('click', () => deleteItem(item.id));
  
  return div;
}

function getTypeIcon(type) {
  const icons = {
    'url': '🔗',
    'email': '📧',
    'phone': '📞',
    'number': '🔢',
    'text-long': '📄',
    'text-short': '📝'
  };
  return icons[type] || '📝';
}

function getTimeAgo(timestamp) {
  const now = Date.now();
  const diff = now - timestamp;
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  return `${days}d ago`;
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function copyToClipboard(text, itemId) {
  navigator.clipboard.writeText(text).then(() => {
    incrementUsageCount(itemId);
    showNotification('Copied to clipboard! 🎉');
  });
}

function fillActiveField(text, itemId) {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    chrome.tabs.sendMessage(tabs[0].id, { action: 'fillText', text: text }, (response) => {
      if (response && response.success) {
        incrementUsageCount(itemId);
        showNotification('Text filled! ✨');
      } else {
        showNotification('Please click on an input field first! 🎯');
      }
    });
  });
}

function incrementUsageCount(itemId) {
  chrome.storage.local.get(['clipboardHistory'], (result) => {
    let history = result.clipboardHistory || [];
    const itemIndex = history.findIndex(item => item.id === itemId);
    
    if (itemIndex !== -1) {
      history[itemIndex].usageCount = (history[itemIndex].usageCount || 0) + 1;
      history[itemIndex].lastUsed = Date.now();
      chrome.storage.local.set({ clipboardHistory: history });
    }
  });
}

function toggleFavorite(itemId) {
  chrome.storage.local.get(['clipboardHistory'], (result) => {
    let history = result.clipboardHistory || [];
    const itemIndex = history.findIndex(item => item.id === itemId);
    
    if (itemIndex !== -1) {
      history[itemIndex].isFavorite = !history[itemIndex].isFavorite;
      chrome.storage.local.set({ clipboardHistory: history }, () => {
        loadClipboardHistory();
        showNotification(history[itemIndex].isFavorite ? 'Added to favorites! ⭐' : 'Removed from favorites! ☆');
      });
    }
  });
}

function deleteItem(id) {
  chrome.storage.local.get(['clipboardHistory'], (result) => {
    let history = result.clipboardHistory || [];
    history = history.filter(item => item.id !== id);
    chrome.storage.local.set({ clipboardHistory: history }, () => {
      loadClipboardHistory();
      showNotification('Item deleted! 🗑️');
    });
  });
}

function clearAllHistory() {
  chrome.storage.local.set({ clipboardHistory: [] }, () => {
    loadClipboardHistory();
    showNotification('All history cleared! 🧹');
  });
}

function showNotification(message) {
  const notification = document.createElement('div');
  notification.className = 'notification';
  notification.textContent = message;
  document.body.appendChild(notification);
  
  setTimeout(() => {
    notification.remove();
  }, 2000);
};

function renderClipboard() {
  chrome.storage.local.get({clipboardHistory: []}, (result) => {
    const list = document.getElementById('clipboard-list');
    list.innerHTML = '';
    result.clipboardHistory.forEach((item, idx) => {
      const li = document.createElement('li');
      // Create editable textarea
      const textarea = document.createElement('textarea');
      textarea.value = item.content;
      textarea.rows = 2;
      textarea.style.width = '80%';
      textarea.onchange = () => {
        result.clipboardHistory[idx].content = textarea.value;
        chrome.storage.local.set({clipboardHistory: result.clipboardHistory});
      };
      li.appendChild(textarea);
      // Edit time display (optional)
      const timeSpan = document.createElement('span');
      timeSpan.textContent = ' ' + new Date(item.timestamp).toLocaleString();
      timeSpan.style.fontSize = '0.8em';
      timeSpan.style.color = '#888';
      li.appendChild(timeSpan);
      // Delete button
      const delBtn = document.createElement('button');
      delBtn.textContent = 'Delete';
      delBtn.style.marginLeft = '8px';
      delBtn.onclick = () => {
        result.clipboardHistory.splice(idx, 1);
        chrome.storage.local.set({clipboardHistory: result.clipboardHistory}, renderClipboard);
      };
      li.appendChild(delBtn);
      list.appendChild(li);
    });
  });
}

// Function to get intelligent suggestions for a field
function getIntelligentSuggestions(fieldContext) {
  return new Promise((resolve) => {
    chrome.storage.local.get(['clipboardHistory'], (result) => {
      const history = result.clipboardHistory || [];
      // 简单关键词匹配：包含 fieldContext 关键词的内容
      const suggestions = history
        .filter(item => item.content && item.content.includes(fieldContext))
        .map(item => item.content);
      // 去重
      const uniqueSuggestions = [...new Set(suggestions)];
      resolve(uniqueSuggestions);
    });
  });
}

