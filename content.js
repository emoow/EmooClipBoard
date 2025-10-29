// content.js
let clipboardHistory = [];

// Function to save clipboard data to storage
function saveClipboardData(data) {
  chrome.storage.local.get(['clipboardHistory'], (result) => {
    let history = result.clipboardHistory || [];
    
    // Add timestamp and type detection
    const clipboardItem = {
      content: data,
      timestamp: Date.now(),
      type: detectContentType(data),
      id: generateId(),
      usageCount: 0,
      isFavorite: false
    };
    
    // Avoid duplicates
    if (!history.some(item => item.content === data)) {
      history.unshift(clipboardItem);
      
      // Keep only last 100 items
      if (history.length > 100) {
        history = history.slice(0, 100);
      }
      
      chrome.storage.local.set({ clipboardHistory: history });
    }
  });
}

// Function to detect content type
function detectContentType(content) {
  if (content.match(/^https?:\/\//)) {
    return 'url';
  } else if (content.match(/^\d+$/)) {
    return 'number';
  } else if (content.match(/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/)) {
    return 'email';
  } else if (content.match(/^\+?[\d\s\-\(\)]+$/)) {
    return 'phone';
  } else if (content.length > 100) {
    return 'text-long';
  } else {
    return 'text-short';
  }
}

// Function to generate unique ID
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

// Function to detect field context for intelligent suggestions
function detectFieldContext(element) {
  const fieldName = (element.name || '').toLowerCase();
  const fieldId = (element.id || '').toLowerCase();
  const fieldClass = (element.className || '').toLowerCase();
  const placeholder = (element.placeholder || '').toLowerCase();
  const label = getFieldLabel(element);
  
  const allText = `${fieldName} ${fieldId} ${fieldClass} ${placeholder} ${label}`.toLowerCase();
  
  if (allText.includes('email') || allText.includes('mail')) {
    return 'email';
  } else if (allText.includes('phone') || allText.includes('tel') || allText.includes('mobile')) {
    return 'phone';
  } else if (allText.includes('url') || allText.includes('website') || allText.includes('link')) {
    return 'url';
  } else if (allText.includes('name') || allText.includes('first') || allText.includes('last')) {
    return 'name';
  } else if (allText.includes('address') || allText.includes('street') || allText.includes('city')) {
    return 'address';
  } else if (allText.includes('number') || allText.includes('amount') || allText.includes('price')) {
    return 'number';
  } else if (element.tagName === 'TEXTAREA' || allText.includes('message') || allText.includes('comment')) {
    return 'text-long';
  } else {
    return 'text-short';
  }
}

// Function to get field label
function getFieldLabel(element) {
  // Try to find associated label
  if (element.id) {
    const label = document.querySelector(`label[for="${element.id}"]`);
    if (label) return label.textContent;
  }
  
  // Try to find parent label
  const parentLabel = element.closest('label');
  if (parentLabel) return parentLabel.textContent;
  
  // Try to find nearby text
  const parent = element.parentElement;
  if (parent) {
    const textNodes = Array.from(parent.childNodes)
      .filter(node => node.nodeType === Node.TEXT_NODE)
      .map(node => node.textContent.trim())
      .filter(text => text.length > 0);
    
    if (textNodes.length > 0) {
      return textNodes.join(' ');
    }
  }
  
  return '';
}

// Function to get intelligent suggestions for a field
function getIntelligentSuggestions(fieldContext) {
  return new Promise((resolve) => {
    chrome.storage.local.get(['clipboardHistory'], (result) => {
      const history = result.clipboardHistory || [];
      
      // Filter by matching type
      let suggestions = history.filter(item => item.type === fieldContext);
      
      // If no exact matches, get related types
      if (suggestions.length === 0) {
        const relatedTypes = getRelatedTypes(fieldContext);
        suggestions = history.filter(item => relatedTypes.includes(item.type));
      }
      
      // Sort by usage count and recency
      suggestions.sort((a, b) => {
        const aScore = (a.usageCount || 0) * 2 + (Date.now() - a.timestamp) / (1000 * 60 * 60 * 24);
        const bScore = (b.usageCount || 0) * 2 + (Date.now() - b.timestamp) / (1000 * 60 * 60 * 24);
        return bScore - aScore;
      });
      
      // Return top 5 suggestions
      resolve(suggestions.slice(0, 5));
    });
  });
}

// Function to get related content types
function getRelatedTypes(fieldContext) {
  const typeMap = {
    'email': ['email'],
    'phone': ['phone', 'number'],
    'url': ['url'],
    'name': ['text-short'],
    'address': ['text-short', 'text-long'],
    'number': ['number'],
    'text-long': ['text-long', 'text-short'],
    'text-short': ['text-short', 'text-long']
  };
  
  return typeMap[fieldContext] || ['text-short'];
}

// Function to show intelligent suggestions
function showIntelligentSuggestions(element, suggestions) {
  // Remove existing suggestions
  removeExistingSuggestions();
  
  if (suggestions.length === 0) return;
  
  const suggestionBox = document.createElement('div');
  suggestionBox.id = 'smart-clipboard-suggestions';
  suggestionBox.className = 'smart-clipboard-suggestions';
  
  const rect = element.getBoundingClientRect();
  suggestionBox.style.cssText = `
    position: fixed;
    top: ${rect.bottom + window.scrollY + 5}px;
    left: ${rect.left + window.scrollX}px;
    width: ${Math.max(rect.width, 200)}px;
    max-width: 400px;
    background: linear-gradient(135deg, #FFD700, #FFA500);
    border: 2px solid rgba(139, 69, 19, 0.4);
    border-radius: 12px;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.4);
    z-index: 10000;
    font-family: 'Comic Sans MS', cursive, sans-serif;
    color: #2a1a00;
    padding: 10px;
    animation: slideIn 0.3s ease;
  `;
  
  const header = document.createElement('div');
  header.innerHTML = '🧠 Smart Suggestions';
  header.style.cssText = `
    font-weight: bold;
    margin-bottom: 8px;
    text-align: center;
    font-size: 12px;
    opacity: 0.9;
  `;
  suggestionBox.appendChild(header);
  
  suggestions.forEach((item, index) => {
    const suggestionItem = document.createElement('div');
    suggestionItem.className = 'suggestion-item';
    
    const preview = item.content.length > 30 ? item.content.substring(0, 30) + '...' : item.content;
    const typeIcon = getTypeIcon(item.type);
    
    suggestionItem.innerHTML = `
      <div style="display: flex; align-items: center; gap: 8px; padding: 8px; background: rgba(139, 69, 19, 0.2); border-radius: 8px; margin-bottom: 4px; cursor: pointer; transition: all 0.2s ease;">
        <span style="font-size: 14px;">${typeIcon}</span>
        <span style="flex: 1; font-size: 11px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: #2a1a00;">${escapeHtml(preview)}</span>
        <span style="font-size: 10px; opacity: 0.7; color: #2a1a00;">Ctrl+${index + 1}</span>
      </div>
    `;
    
    suggestionItem.addEventListener('click', () => {
      fillField(element, item.content);
      removeExistingSuggestions();
    });
    
    suggestionItem.addEventListener('mouseenter', () => {
      suggestionItem.firstElementChild.style.background = 'rgba(139, 69, 19, 0.35)';
      suggestionItem.firstElementChild.style.transform = 'scale(1.02)';
    });

    suggestionItem.addEventListener('mouseleave', () => {
      suggestionItem.firstElementChild.style.background = 'rgba(139, 69, 19, 0.2)';
      suggestionItem.firstElementChild.style.transform = 'scale(1)';
    });
    
    suggestionBox.appendChild(suggestionItem);
  });
  
  // Add close button
  const closeBtn = document.createElement('div');
  closeBtn.innerHTML = '✕';
  closeBtn.style.cssText = `
    position: absolute;
    top: 5px;
    right: 8px;
    cursor: pointer;
    font-size: 12px;
    opacity: 0.7;
    hover: opacity: 1;
  `;
  closeBtn.addEventListener('click', removeExistingSuggestions);
  suggestionBox.appendChild(closeBtn);
  
  document.body.appendChild(suggestionBox);
  
  // Store current suggestions for keyboard shortcuts
  window.currentSuggestions = suggestions;
  window.currentSuggestionElement = element;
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

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function removeExistingSuggestions() {
  const existing = document.getElementById('smart-clipboard-suggestions');
  if (existing) {
    existing.remove();
  }
  window.currentSuggestions = null;
  window.currentSuggestionElement = null;
}

function fillField(element, content) {
  if (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA') {
    element.value = content;
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
  } else if (element.contentEditable === 'true') {
    element.textContent = content;
    element.dispatchEvent(new Event('input', { bubbles: true }));
  }
  
  // Increment usage count
  chrome.storage.local.get(['clipboardHistory'], (result) => {
    let history = result.clipboardHistory || [];
    const itemIndex = history.findIndex(item => item.content === content);
    
    if (itemIndex !== -1) {
      history[itemIndex].usageCount = (history[itemIndex].usageCount || 0) + 1;
      history[itemIndex].lastUsed = Date.now();
      chrome.storage.local.set({ clipboardHistory: history });
    }
  });
}

// Listen for copy events
document.addEventListener('copy', async (event) => {
  try {
    const clipboardData = await navigator.clipboard.readText();
    if (clipboardData) {
      saveClipboardData(clipboardData);
    }
  } catch (err) {
    console.log('Could not read clipboard:', err);
  }
});

// Listen for keyboard shortcuts (Ctrl+C)
document.addEventListener('keydown', async (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === 'c') {
    setTimeout(async () => {
      try {
        const clipboardData = await navigator.clipboard.readText();
        if (clipboardData) {
          saveClipboardData(clipboardData);
        }
      } catch (err) {
        console.log('Could not read clipboard:', err);
      }
    }, 100);
  }
  
  // Handle keyboard shortcuts for suggestions
  if (window.currentSuggestions && (event.ctrlKey || event.metaKey)) {
    const num = parseInt(event.key);
    if (num >= 1 && num <= window.currentSuggestions.length) {
      event.preventDefault();
      const suggestion = window.currentSuggestions[num - 1];
      fillField(window.currentSuggestionElement, suggestion.content);
      removeExistingSuggestions();
    }
  }
  
  // Close suggestions on Escape
  if (event.key === 'Escape') {
    removeExistingSuggestions();
  }
});

// Listen for focus events on input fields
document.addEventListener('focusin', async (event) => {
  const element = event.target;
  
  if (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA' || element.contentEditable === 'true') {
    // Wait a bit to ensure the field is properly focused
    setTimeout(async () => {
      const fieldContext = detectFieldContext(element);
      const suggestions = await getIntelligentSuggestions(fieldContext);
      
      if (suggestions.length > 0) {
        showIntelligentSuggestions(element, suggestions);
      }
    }, 300);
  }
});

// Listen for focus out events to hide suggestions
document.addEventListener('focusout', (event) => {
  // Delay hiding to allow clicking on suggestions
  setTimeout(() => {
    if (!document.querySelector('#smart-clipboard-suggestions:hover')) {
      removeExistingSuggestions();
    }
  }, 200);
});

// Listen for messages from popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'fillText') {
    const activeElement = document.activeElement;
    if (activeElement && (activeElement.tagName === 'INPUT' || activeElement.tagName === 'TEXTAREA' || activeElement.contentEditable === 'true')) {
      fillField(activeElement, request.text);
      sendResponse({ success: true });
    } else {
      sendResponse({ success: false, error: 'No active input field' });
    }
  }
});

// Listen for messages from background to paste clipboard content
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'pasteFromClipboardHistory') {
    const active = document.activeElement;
    if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable)) {
      // Insert at cursor position
      if (typeof active.selectionStart === 'number') {
        const start = active.selectionStart;
        const end = active.selectionEnd;
        const value = active.value;
        active.value = value.slice(0, start) + request.content + value.slice(end);
        // Move cursor to after inserted text
        active.selectionStart = active.selectionEnd = start + request.content.length;
        active.dispatchEvent(new Event('input', { bubbles: true }));
      } else if (active.isContentEditable) {
        document.execCommand('insertText', false, request.content);
      }
    }
  }
});

// Add CSS for animations
const style = document.createElement('style');
style.textContent = `
  @keyframes slideIn {
    from {
      opacity: 0;
      transform: translateY(-10px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
`;
document.head.appendChild(style);

['copy', 'cut', 'paste'].forEach(eventType => {
  document.addEventListener(eventType, (event) => {
    chrome.runtime.sendMessage({
      type: 'clipboard_event',
      eventType: event.type
      // You can also send clipboard data if needed
    });
  });
});

