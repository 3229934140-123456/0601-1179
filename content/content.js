(function() {
  'use strict';

  const chatSelectors = [
    '.chat-message',
    '.message-item',
    '.msg-item',
    '.chat-item',
    '.im-message',
    '.message-bubble',
    '[class*="message"]',
    '[class*="chat"]',
    '[class*="msg"]'
  ];

  const inputSelectors = [
    'textarea[placeholder*="输入"]',
    'textarea[placeholder*="消息"]',
    'textarea[class*="input"]',
    'div[contenteditable="true"]',
    'textarea[class*="editor"]',
    '[class*="chat-input"] textarea',
    '[class*="message-input"] textarea',
    'input[type="text"][placeholder*="聊天"]'
  ];

  function extractConversation() {
    let messages = [];

    const possibleSelectors = [
      '.chat-message',
      '.message-item',
      '.msg-item',
      '.im-msg-item',
      '.message',
      '.chat-item',
      '[data-role="message"]',
      '[class*="message-item"]',
      '[class*="chat-message"]'
    ];

    for (const selector of possibleSelectors) {
      const elements = document.querySelectorAll(selector);
      if (elements.length >= 2) {
        elements.forEach(el => {
          const text = el.innerText || el.textContent || '';
          if (text && text.trim().length > 0 && text.trim().length < 500) {
            const isCustomer = el.classList.contains('customer') ||
                              el.classList.contains('left') ||
                              el.classList.contains('other') ||
                              el.getAttribute('data-type') === 'customer' ||
                              el.querySelector('.avatar-customer') ||
                              el.querySelector('.customer-avatar');
            
            messages.push({
              text: text.trim(),
              isCustomer: isCustomer || false,
              element: el
            });
          }
        });
        
        if (messages.length >= 2) break;
      }
    }

    if (messages.length < 2) {
      const textContent = document.body.innerText;
      const lines = textContent.split('\n').filter(line => line.trim().length > 5 && line.trim().length < 200);
      messages = lines.slice(-10).map(line => ({
        text: line.trim(),
        isCustomer: false
      }));
    }

    return messages;
  }

  function getConversationText() {
    const messages = extractConversation();
    return messages.map(m => m.text).join('\n');
  }

  function findInputElement() {
    for (const selector of inputSelectors) {
      const el = document.querySelector(selector);
      if (el && isVisible(el)) {
        return el;
      }
    }
    
    const allTextareas = document.querySelectorAll('textarea');
    for (const ta of allTextareas) {
      if (isVisible(ta) && ta.offsetHeight > 30) {
        return ta;
      }
    }
    
    const editables = document.querySelectorAll('[contenteditable="true"]');
    for (const ed of editables) {
      if (isVisible(ed) && ed.offsetHeight > 30) {
        return ed;
      }
    }
    
    return null;
  }

  function isVisible(el) {
    if (!el) return false;
    const style = window.getComputedStyle(el);
    return style.display !== 'none' && style.visibility !== 'hidden' && el.offsetWidth > 0 && el.offsetHeight > 0;
  }

  function insertTextToInput(text) {
    const input = findInputElement();
    if (!input) {
      return { success: false, reason: '未找到输入框' };
    }

    if (input.tagName === 'TEXTAREA' || input.tagName === 'INPUT') {
      input.focus();
      
      const start = input.selectionStart || input.value.length;
      const end = input.selectionEnd || input.value.length;
      
      input.value = input.value.substring(0, start) + text + input.value.substring(end);
      
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
      
      input.selectionStart = input.selectionEnd = start + text.length;
      
      return { success: true };
    }
    
    if (input.isContentEditable) {
      input.focus();
      
      document.execCommand('insertText', false, text);
      
      return { success: true };
    }

    return { success: false, reason: '不支持的输入框类型' };
  }

  function findSendButton() {
    const sendSelectors = [
      'button[class*="send"]',
      'button[aria-label*="发送"]',
      '.send-btn',
      '.btn-send',
      '[class*="send-button"]',
      'button:contains("发送")'
    ];

    for (const selector of sendSelectors) {
      try {
        const btn = document.querySelector(selector);
        if (btn && isVisible(btn)) {
          return btn;
        }
      } catch (e) {}
    }

    const buttons = document.querySelectorAll('button');
    for (const btn of buttons) {
      if ((btn.innerText.includes('发送') || btn.textContent.includes('发送')) && isVisible(btn)) {
        return btn;
      }
    }

    return null;
  }

  function detectPlatform() {
    const url = location.href;
    
    if (url.includes('taobao') || url.includes('tmall')) {
      return 'taobao';
    }
    if (url.includes('jd.com') || url.includes('jd.')) {
      return 'jd';
    }
    if (url.includes('pinduoduo') || url.includes('yangkeduo')) {
      return 'pdd';
    }
    if (url.includes('douyin') || url.includes('feishu')) {
      return 'douyin';
    }
    if (url.includes('kuaishou')) {
      return 'kuaishou';
    }
    if (url.includes('meituan')) {
      return 'meituan';
    }
    
    return 'unknown';
  }

  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type === 'GET_CONVERSATION') {
      const text = getConversationText();
      sendResponse({
        success: true,
        text: text,
        platform: detectPlatform()
      });
      return true;
    }

    if (request.type === 'SEND_REPLY') {
      const result = insertTextToInput(request.text);
      sendResponse(result);
      return true;
    }

    if (request.type === 'GET_PLATFORM') {
      sendResponse({ platform: detectPlatform() });
      return true;
    }

    if (request.type === 'CLICK_SEND') {
      const sendBtn = findSendButton();
      if (sendBtn) {
        sendBtn.click();
        sendResponse({ success: true });
      } else {
        sendResponse({ success: false, reason: '未找到发送按钮' });
      }
      return true;
    }

    if (request.type === 'GET_ORDER_INFO') {
      const orderInfo = extractOrderInfo();
      sendResponse({ success: true, data: orderInfo });
      return true;
    }
  });

  function extractOrderInfo() {
    const pageText = document.body.innerText;
    
    const orderPatterns = [
      /订单号[：: ]?\s*([A-Za-z0-9]{10,})/g,
      /订单编号[：: ]?\s*([A-Za-z0-9]{10,})/g,
      /\b\d{10,}\b/g
    ];

    let orderNumber = null;
    for (const pattern of orderPatterns) {
      const matches = pageText.match(pattern);
      if (matches && matches.length > 0) {
        const match = matches[0].match(/\d{10,}/);
        if (match) {
          orderNumber = match[0];
          break;
        }
      }
    }

    let productName = null;
    const productPatterns = [
      /商品名称[：: ]?\s*(.+)/g,
      /产品名称[：: ]?\s*(.+)/g,
      /宝贝名称[：: ]?\s*(.+)/g
    ];

    for (const pattern of productPatterns) {
      const matches = pageText.match(pattern);
      if (matches && matches.length > 0) {
        productName = matches[0].replace(/商品名称[：: ]?\s*/, '').trim();
        break;
      }
    }

    return {
      orderNumber,
      productName,
      platform: detectPlatform()
    };
  }

  console.log('电商客服AI助手内容脚本已加载');
})();
