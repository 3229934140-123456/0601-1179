const state = {
  currentTab: 'generate',
  currentScene: 'pre-sales',
  currentTone: 'friendly',
  currentCategory: 'greeting',
  currentShop: 'default',
  settings: null,
  phraseLibrary: null,
  history: [],
  qualityRecords: [],
  stats: {
    totalGenerated: 0,
    totalAdopted: 0,
    adoptionRate: 0
  },
  currentReply: '',
  originalReply: '',
  analysisResult: null
};

document.addEventListener('DOMContentLoaded', () => {
  initTabs();
  initSceneTags();
  initToneButtons();
  initGenerateActions();
  initSettings();
  loadData();
  renderPhraseCategories();
  renderPhraseList();
  renderHistory();
  renderQualityRecords();
  updateStats();
});

function loadData() {
  chrome.storage.local.get(['settings', 'phraseLibrary', 'history', 'qualityRecords', 'stats'], (result) => {
    if (result.settings) {
      state.settings = result.settings;
      state.currentShop = result.settings.currentShop || 'default';
      updateShopSelector();
    }
    if (result.phraseLibrary) {
      state.phraseLibrary = result.phraseLibrary;
      renderPhraseCategories();
      renderPhraseList();
    }
    if (result.history) {
      state.history = result.history;
      renderHistory();
    }
    if (result.qualityRecords) {
      state.qualityRecords = result.qualityRecords;
      renderQualityRecords();
    }
    if (result.stats) {
      state.stats = result.stats;
      updateStats();
    }
  });
}

function saveData() {
  chrome.storage.local.set({
    settings: state.settings,
    phraseLibrary: state.phraseLibrary,
    history: state.history,
    qualityRecords: state.qualityRecords,
    stats: state.stats
  });
}

function initTabs() {
  const tabBtns = document.querySelectorAll('.tab-btn');
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      switchTab(tab);
    });
  });
}

function switchTab(tab) {
  state.currentTab = tab;
  
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });
  
  document.querySelectorAll('.tab-pane').forEach(pane => {
    pane.classList.toggle('active', pane.id === `tab-${tab}`);
  });
}

function initSceneTags() {
  const sceneTags = document.querySelectorAll('.scene-tag');
  sceneTags.forEach(tag => {
    tag.addEventListener('click', () => {
      state.currentScene = tag.dataset.scene;
      sceneTags.forEach(t => t.classList.toggle('active', t === tag));
    });
  });
}

function initToneButtons() {
  const toneBtns = document.querySelectorAll('.tone-btn');
  toneBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      state.currentTone = btn.dataset.tone;
      toneBtns.forEach(b => b.classList.toggle('active', b === btn));
    });
  });
}

function initGenerateActions() {
  document.getElementById('generateReplyBtn').addEventListener('click', generateReply);
  document.getElementById('refreshConversation').addEventListener('click', refreshConversation);
  document.getElementById('copyBtn').addEventListener('click', copyReply);
  document.getElementById('sendBtn').addEventListener('click', sendReply);
  document.getElementById('favoriteBtn').addEventListener('click', favoriteReply);
  document.getElementById('extractQuestionBtn').addEventListener('click', extractQuestions);
  document.getElementById('polishBtn').addEventListener('click', togglePolishSection);
  document.getElementById('compareBtn').addEventListener('click', compareModify);
  document.getElementById('promotionBtn').addEventListener('click', generatePromotion);
  document.getElementById('returnGuideBtn').addEventListener('click', generateReturnGuide);
  
  document.getElementById('replyText').addEventListener('input', (e) => {
    document.getElementById('charCount').textContent = `${e.target.value.length} 字`;
  });

  document.getElementById('insertProductBtn').addEventListener('click', insertProductParams);
  document.getElementById('phraseSearch').addEventListener('input', handlePhraseSearch);
}

function initSettings() {
  document.getElementById('settingsBtn').addEventListener('click', openSettings);
  document.getElementById('closeSettings').addEventListener('click', closeSettings);
  document.querySelector('.modal-overlay').addEventListener('click', closeSettings);
  document.getElementById('saveSettingsBtn').addEventListener('click', saveSettings);
  document.getElementById('addShopBtn').addEventListener('click', addShop);
  
  document.getElementById('shopSelector').addEventListener('change', (e) => {
    state.currentShop = e.target.value;
    if (state.settings) {
      state.settings.currentShop = e.target.value;
      saveData();
    }
    showToast('已切换店铺', 'success');
  });
}

function openSettings() {
  const modal = document.getElementById('settingsModal');
  modal.style.display = 'flex';
  
  if (state.settings) {
    document.getElementById('apiKeyInput').value = state.settings.apiKey || '';
    document.getElementById('modelSelect').value = state.settings.model || 'gpt-4';
    document.getElementById('defaultToneSelect').value = state.settings.defaultTone || 'friendly';
    document.getElementById('autoDetectScene').checked = state.settings.autoDetectScene !== false;
    document.getElementById('showEmotionTip').checked = state.settings.showEmotionTip !== false;
    document.getElementById('enableQualityCheck').checked = state.settings.enableQualityCheck !== false;
    document.getElementById('sensitiveWordsInput').value = (state.settings.sensitiveWords || []).join(', ');
    renderShopList();
  }
}

function closeSettings() {
  document.getElementById('settingsModal').style.display = 'none';
}

function saveSettings() {
  if (!state.settings) state.settings = {};
  
  state.settings.apiKey = document.getElementById('apiKeyInput').value;
  state.settings.model = document.getElementById('modelSelect').value;
  state.settings.defaultTone = document.getElementById('defaultToneSelect').value;
  state.settings.autoDetectScene = document.getElementById('autoDetectScene').checked;
  state.settings.showEmotionTip = document.getElementById('showEmotionTip').checked;
  state.settings.enableQualityCheck = document.getElementById('enableQualityCheck').checked;
  state.settings.sensitiveWords = document.getElementById('sensitiveWordsInput').value.split(',').map(s => s.trim()).filter(s => s);
  
  saveData();
  closeSettings();
  showToast('设置已保存', 'success');
}

function renderShopList() {
  const shopList = document.getElementById('shopList');
  const shops = state.settings?.shops || [{ id: 'default', name: '默认店铺', rules: [] }];
  
  shopList.innerHTML = shops.map(shop => `
    <div class="shop-item">
      <span class="shop-item-name">${shop.name}</span>
      <div class="shop-item-actions">
        <button class="shop-item-btn" onclick="editShop('${shop.id}')" title="编辑">✏️</button>
        ${shop.id !== 'default' ? `<button class="shop-item-btn" onclick="deleteShop('${shop.id}')" title="删除">🗑️</button>` : ''}
      </div>
    </div>
  `).join('');
}

function updateShopSelector() {
  const selector = document.getElementById('shopSelector');
  const shops = state.settings?.shops || [{ id: 'default', name: '默认店铺', rules: [] }];
  
  selector.innerHTML = shops.map(shop => 
    `<option value="${shop.id}" ${shop.id === state.currentShop ? 'selected' : ''}>${shop.name}</option>`
  ).join('');
}

function addShop() {
  const name = prompt('请输入店铺名称：');
  if (name) {
    if (!state.settings.shops) state.settings.shops = [];
    const newShop = {
      id: 'shop_' + Date.now(),
      name: name,
      rules: []
    };
    state.settings.shops.push(newShop);
    renderShopList();
    updateShopSelector();
    saveData();
    showToast('店铺添加成功', 'success');
  }
}

function editShop(id) {
  const shop = state.settings.shops.find(s => s.id === id);
  if (shop) {
    const name = prompt('请输入店铺名称：', shop.name);
    if (name) {
      shop.name = name;
      renderShopList();
      updateShopSelector();
      saveData();
      showToast('店铺已更新', 'success');
    }
  }
}

function deleteShop(id) {
  if (confirm('确定要删除这个店铺吗？')) {
    state.settings.shops = state.settings.shops.filter(s => s.id !== id);
    if (state.currentShop === id) {
      state.currentShop = 'default';
    }
    renderShopList();
    updateShopSelector();
    saveData();
    showToast('店铺已删除', 'success');
  }
}

async function generateReply() {
  const btn = document.getElementById('generateReplyBtn');
  btn.disabled = true;
  btn.innerHTML = '<span class="btn-icon">⏳</span><span>生成中...</span>';
  
  try {
    const replyText = document.getElementById('replyText').value;
    const customerQuestion = state.analysisResult?.questions?.[0] || '';
    const productInfo = document.getElementById('productParams').value;
    
    const response = await chrome.runtime.sendMessage({
      type: 'GENERATE_REPLY',
      data: {
        scene: state.currentScene,
        tone: state.currentTone,
        conversation: replyText,
        customerQuestion,
        productInfo
      }
    });
    
    if (response.success) {
      state.currentReply = response.data.text;
      state.originalReply = response.data.text;
      document.getElementById('replyText').value = response.data.text;
      document.getElementById('charCount').textContent = `${response.data.text.length} 字`;
      
      const historyItem = {
        id: Date.now(),
        type: 'generate',
        text: response.data.text,
        scene: state.currentScene,
        tone: state.currentTone,
        timestamp: Date.now(),
        adopted: false,
        favorite: false
      };
      state.history.unshift(historyItem);
      
      state.stats.totalGenerated++;
      updateStats();
      saveData();
      renderHistory();
      
      performQualityCheck(response.data.text);
      
      showToast('生成成功', 'success');
    }
  } catch (error) {
    showToast('生成失败，请重试', 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<span class="btn-icon">✨</span><span>生成回复</span>';
  }
}

async function refreshConversation() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    chrome.tabs.sendMessage(tab.id, { type: 'GET_CONVERSATION' }, async (response) => {
      if (response && response.text) {
        document.getElementById('conversationSummary').innerHTML = `
          <div class="summary-text">${response.text.substring(0, 200)}${response.text.length > 200 ? '...' : ''}</div>
        `;
        
        const analysisResponse = await chrome.runtime.sendMessage({
          type: 'ANALYZE_CONVERSATION',
          data: { conversationText: response.text }
        });
        
        if (analysisResponse.success) {
          state.analysisResult = analysisResponse.data;
          updateAnalysisDisplay(analysisResponse.data);
          
          if (state.settings?.autoDetectScene) {
            state.currentScene = analysisResponse.data.scene;
            document.querySelectorAll('.scene-tag').forEach(t => {
              t.classList.toggle('active', t.dataset.scene === analysisResponse.data.scene);
            });
          }
        }
      } else {
        document.getElementById('conversationSummary').innerHTML = `
          <div class="empty-state">未检测到聊天内容<br><span style="font-size:11px;color:#ccc;">请确保在电商后台聊天页面</span></div>
        `;
      }
    });
  } catch (error) {
    document.getElementById('conversationSummary').innerHTML = `
      <div class="empty-state">无法读取页面内容</div>
    `;
  }
}

function updateAnalysisDisplay(data) {
  const emotionIcons = { happy: '😊', neutral: '😐', angry: '😠' };
  const emotionLabels = { happy: '满意', neutral: '中性', angry: '不满' };
  
  document.getElementById('emotionIcon').textContent = emotionIcons[data.emotion] || '😐';
  document.getElementById('emotionLabel').textContent = emotionLabels[data.emotion] || '中性';
  document.getElementById('emotionFill').style.width = `${data.emotionScore * 100}%`;
  
  const riskBadge = document.getElementById('riskBadge');
  riskBadge.textContent = { low: '低', medium: '中', high: '高' }[data.riskLevel] || '低';
  riskBadge.className = `risk-badge ${data.riskLevel}`;
  
  if (data.orderNumber) {
    document.getElementById('orderCard').innerHTML = `
      <div class="order-info">
        <div>
          <div class="order-number">${data.orderNumber}</div>
          <div style="font-size:11px;color:#999;">订单号</div>
        </div>
        <div class="order-status">待处理</div>
      </div>
    `;
  }
  
  const questionsList = document.getElementById('questionsList');
  if (data.questions && data.questions.length > 0) {
    questionsList.innerHTML = data.questions.map(q => 
      `<div class="question-item">• ${q}</div>`
    ).join('');
  } else {
    questionsList.innerHTML = '<div class="empty-state-small">暂无提取的问题</div>';
  }
}

function copyReply() {
  const text = document.getElementById('replyText').value;
  if (!text) {
    showToast('没有可复制的内容', 'error');
    return;
  }
  
  navigator.clipboard.writeText(text).then(() => {
    showToast('已复制到剪贴板', 'success');
  }).catch(() => {
    showToast('复制失败', 'error');
  });
}

async function sendReply() {
  const text = document.getElementById('replyText').value;
  if (!text) {
    showToast('没有可发送的内容', 'error');
    return;
  }
  
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    chrome.tabs.sendMessage(tab.id, { type: 'SEND_REPLY', text }, (response) => {
      if (response && response.success) {
        markAsAdopted();
        showToast('已发送到输入框', 'success');
      } else {
        navigator.clipboard.writeText(text);
        showToast('已复制到剪贴板', 'success');
      }
    });
  } catch (error) {
    navigator.clipboard.writeText(text);
    showToast('已复制到剪贴板', 'success');
  }
}

function markAsAdopted() {
  if (state.history.length > 0 && !state.history[0].adopted) {
    state.history[0].adopted = true;
    state.stats.totalAdopted++;
    state.stats.adoptionRate = state.stats.totalGenerated > 0 
      ? Math.round((state.stats.totalAdopted / state.stats.totalGenerated) * 100) 
      : 0;
    updateStats();
    saveData();
    renderHistory();
  }
}

function favoriteReply() {
  const text = document.getElementById('replyText').value;
  if (!text) {
    showToast('没有可收藏的内容', 'error');
    return;
  }
  
  if (state.history.length > 0) {
    state.history[0].favorite = !state.history[0].favorite;
    const isFav = state.history[0].favorite;
    saveData();
    renderHistory();
    showToast(isFav ? '已收藏' : '已取消收藏', 'success');
  }
}

function extractQuestions() {
  if (state.analysisResult?.questions?.length > 0) {
    const questions = state.analysisResult.questions.join('；');
    document.getElementById('replyText').value = `客户咨询问题：${questions}\n\n`;
    document.getElementById('charCount').textContent = `${document.getElementById('replyText').value.length} 字`;
    showToast('已提取客户问题', 'success');
  } else {
    showToast('暂未识别到客户问题', 'error');
  }
}

function togglePolishSection() {
  const section = document.getElementById('polishSection');
  const text = document.getElementById('replyText').value;
  
  if (section.style.display === 'none') {
    if (!text) {
      showToast('请先生成回复内容', 'error');
      return;
    }
    state.originalReply = text;
    document.getElementById('originalText').textContent = text;
    document.getElementById('modifiedText').value = '';
    section.style.display = 'block';
  } else {
    section.style.display = 'none';
  }
}

function compareModify() {
  const original = state.originalReply;
  const modified = document.getElementById('modifiedText').value;
  
  if (!modified) {
    showToast('请输入修改后的内容', 'error');
    return;
  }
  
  const resultDiv = document.getElementById('compareResult');
  const diff = Math.abs(original.length - modified.length);
  const diffPercent = original.length > 0 ? Math.round((diff / original.length) * 100) : 0;
  
  resultDiv.innerHTML = `
    修改前后字数对比：${original.length}字 → ${modified.length}字（${diff > 0 ? '+' : ''}${modified.length - original.length}字）<br>
    修改幅度约：${diffPercent}%
  `;
  resultDiv.classList.add('show');
  
  document.getElementById('replyText').value = modified;
  document.getElementById('charCount').textContent = `${modified.length} 字`;
}

function generatePromotion() {
  const promotions = [
    '亲~ 现在下单可以享受满200减20的优惠活动哦，还有精美小礼品赠送呢~ 活动时间有限，抓紧下单哦！😊',
    '您好呀~ 目前这款商品正在参加限时特惠，原价XXX元，现在只要XXX元就可以带回家啦！库存不多了哦~',
    '亲~ 今天下单的话可以享受会员专享价，而且还包邮呢！这么划算的价格可不要错过啦~'
  ];
  
  const random = Math.floor(Math.random() * promotions.length);
  const text = promotions[random];
  
  document.getElementById('replyText').value = text;
  document.getElementById('charCount').textContent = `${text.length} 字`;
  showToast('已生成优惠说明', 'success');
}

function generateReturnGuide() {
  const guide = `退换货须知：

1. 本店支持7天无理由退换货（自签收之日起）
2. 退换货请确保商品完好、包装齐全，不影响二次销售
3. 质量问题退换货：运费由本店承担
4. 非质量问题退换货：运费由买家承担
5. 退货地址：请联系客服获取最新退货地址

退款说明：
- 退款将在收到退货后1-3个工作日内原路返回
- 银行卡退款到账时间以银行为准

如需帮助，请随时联系在线客服~`;

  document.getElementById('replyText').value = guide;
  document.getElementById('charCount').textContent = `${guide.length} 字`;
  showToast('已生成退换货指引', 'success');
}

function insertProductParams() {
  const productName = document.getElementById('productName').value;
  const productParams = document.getElementById('productParams').value;
  
  if (!productName && !productParams) {
    showToast('请先填写商品参数', 'error');
    return;
  }
  
  let text = '';
  if (productName) {
    text += `【商品名称】${productName}\n`;
  }
  if (productParams) {
    text += `【规格参数】\n${productParams}\n`;
  }
  
  const replyText = document.getElementById('replyText');
  replyText.value = replyText.value + '\n' + text;
  document.getElementById('charCount').textContent = `${replyText.value.length} 字`;
  showToast('已插入商品参数', 'success');
}

function renderPhraseCategories() {
  const container = document.getElementById('phraseCategories');
  if (!state.phraseLibrary) return;
  
  const allCategory = {
    id: 'all',
    name: '全部'
  };
  
  const categories = [allCategory, ...state.phraseLibrary.categories];
  
  container.innerHTML = categories.map(cat => `
    <span class="phrase-category ${cat.id === state.currentCategory ? 'active' : ''}" data-id="${cat.id}">
      ${cat.name}
    </span>
  `).join('');
  
  container.querySelectorAll('.phrase-category').forEach(el => {
    el.addEventListener('click', () => {
      state.currentCategory = el.dataset.id;
      renderPhraseCategories();
      renderPhraseList();
    });
  });
}

function renderPhraseList(filter = '') {
  const container = document.getElementById('phraseList');
  if (!state.phraseLibrary) return;
  
  let phrases = [];
  
  if (state.currentCategory === 'all') {
    state.phraseLibrary.categories.forEach(cat => {
      cat.phrases.forEach(p => {
        phrases.push({ ...p, categoryId: cat.id, categoryName: cat.name });
      });
    });
  } else {
    const category = state.phraseLibrary.categories.find(c => c.id === state.currentCategory);
    if (category) {
      phrases = category.phrases.map(p => ({ ...p, categoryId: category.id, categoryName: category.name }));
    }
  }
  
  if (filter) {
    const lowerFilter = filter.toLowerCase();
    phrases = phrases.filter(p => p.text.toLowerCase().includes(lowerFilter));
  }
  
  if (phrases.length === 0) {
    container.innerHTML = '<div class="empty-state">暂无话术</div>';
    return;
  }
  
  container.innerHTML = phrases.map(phrase => `
    <div class="phrase-item" data-id="${phrase.id}">
      <span class="phrase-favorite ${phrase.favorite ? 'active' : ''}" data-id="${phrase.id}" title="收藏">
        ${phrase.favorite ? '★' : '☆'}
      </span>
      <div class="phrase-text">${phrase.text}</div>
      <div style="margin-top:6px;font-size:11px;color:#999;">${phrase.categoryName}</div>
    </div>
  `).join('');
  
  container.querySelectorAll('.phrase-item').forEach(item => {
    item.addEventListener('click', (e) => {
      if (!e.target.classList.contains('phrase-favorite')) {
        const id = item.dataset.id;
        const phrase = findPhraseById(id);
        if (phrase) {
          document.getElementById('replyText').value = phrase.text;
          document.getElementById('charCount').textContent = `${phrase.text.length} 字`;
          switchTab('generate');
          showToast('已插入话术', 'success');
        }
      }
    });
  });
  
  container.querySelectorAll('.phrase-favorite').forEach(star => {
    star.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = star.dataset.id;
      togglePhraseFavorite(id);
    });
  });
}

function findPhraseById(id) {
  if (!state.phraseLibrary) return null;
  
  for (const cat of state.phraseLibrary.categories) {
    const phrase = cat.phrases.find(p => p.id === id);
    if (phrase) return phrase;
  }
  return null;
}

function togglePhraseFavorite(id) {
  if (!state.phraseLibrary) return;
  
  for (const cat of state.phraseLibrary.categories) {
    const phrase = cat.phrases.find(p => p.id === id);
    if (phrase) {
      phrase.favorite = !phrase.favorite;
      saveData();
      renderPhraseList();
      return;
    }
  }
}

function handlePhraseSearch(e) {
  renderPhraseList(e.target.value);
}

document.getElementById('addPhraseBtn').addEventListener('click', () => {
  const text = prompt('请输入话术内容：');
  if (text) {
    const category = state.phraseLibrary.categories.find(c => c.id === state.currentCategory);
    if (category) {
      const newPhrase = {
        id: 'phrase_' + Date.now(),
        text: text,
        favorite: false
      };
      category.phrases.push(newPhrase);
      saveData();
      renderPhraseList();
      showToast('话术添加成功', 'success');
    }
  }
});

function performQualityCheck(text) {
  const issues = [];
  const sensitiveWords = state.settings?.sensitiveWords || ['保证', '绝对', '一定', '100%', '最', '第一'];
  
  const foundSensitive = sensitiveWords.filter(word => text.includes(word));
  if (foundSensitive.length > 0) {
    issues.push(`包含敏感承诺词：${foundSensitive.join('、')}`);
  }
  
  const greetings = ['亲', '您好', '你好', '欢迎'];
  const hasGreeting = greetings.some(g => text.includes(g));
  if (!hasGreeting && text.length > 20) {
    issues.push('缺少问候语');
  }
  
  const result = issues.length === 0 ? 'pass' : 'fail';
  
  const record = {
    id: Date.now(),
    text: text.substring(0, 50) + (text.length > 50 ? '...' : ''),
    fullText: text,
    result: result,
    issues: issues,
    scene: state.currentScene,
    emotion: state.analysisResult?.emotion || 'neutral',
    riskLevel: state.analysisResult?.riskLevel || 'low',
    customer: '',
    timestamp: Date.now()
  };
  
  state.qualityRecords.unshift(record);
  
  const today = new Date().toDateString();
  const todayRecords = state.qualityRecords.filter(r => 
    new Date(r.timestamp).toDateString() === today
  );
  const passRecords = todayRecords.filter(r => r.result === 'pass');
  const highRiskRecords = todayRecords.filter(r => r.riskLevel === 'high');
  
  document.getElementById('todayChecks').textContent = todayRecords.length;
  document.getElementById('passRate').textContent = todayRecords.length > 0 
    ? Math.round((passRecords.length / todayRecords.length) * 100) + '%' 
    : '0%';
  document.getElementById('highRiskCount').textContent = highRiskRecords.length;
  
  saveData();
  renderQualityRecords();
  
  if (issues.length > 0) {
    document.getElementById('replyHint').textContent = `⚠ 检测到 ${issues.length} 个问题`;
    document.getElementById('replyHint').style.color = '#ff4d4f';
  } else {
    document.getElementById('replyHint').textContent = '✓ 质检通过';
    document.getElementById('replyHint').style.color = '#52c41a';
  }
}

document.getElementById('checkSensitiveBtn').addEventListener('click', () => {
  const text = document.getElementById('sensitiveInput').value;
  if (!text) {
    showToast('请输入要检测的内容', 'error');
    return;
  }
  
  const sensitiveWords = state.settings?.sensitiveWords || ['保证', '绝对', '一定', '100%', '最', '第一'];
  const found = sensitiveWords.filter(word => text.includes(word));
  
  const resultDiv = document.getElementById('sensitiveResult');
  resultDiv.classList.add('show');
  
  if (found.length === 0) {
    resultDiv.className = 'sensitive-result show pass';
    resultDiv.textContent = '✓ 未检测到敏感词，内容合规';
  } else {
    resultDiv.className = 'sensitive-result show fail';
    resultDiv.textContent = `✗ 检测到 ${found.length} 个敏感词：${found.join('、')}`;
  }
  
  performQualityCheck(text);
});

function renderQualityRecords() {
  const container = document.getElementById('qcRecords');
  
  if (state.qualityRecords.length === 0) {
    container.innerHTML = '<div class="empty-state-small">暂无质检记录</div>';
    return;
  }
  
  const records = state.qualityRecords.slice(0, 10);
  
  container.innerHTML = records.map(record => `
    <div class="qc-record-item">
      <div class="qc-record-header">
        <span class="qc-record-time">${new Date(record.timestamp).toLocaleTimeString()}</span>
        <span class="qc-record-result ${record.result}">${record.result === 'pass' ? '通过' : '不通过'}</span>
      </div>
      <div class="qc-record-content">${record.text}</div>
      ${record.issues.length > 0 ? `<div style="margin-top:4px;font-size:11px;color:#ff4d4f;">问题：${record.issues.join('、')}</div>` : ''}
    </div>
  `).join('');
}

document.getElementById('exportQCBtn').addEventListener('click', async () => {
  try {
    const response = await chrome.runtime.sendMessage({ type: 'EXPORT_QC_RECORDS' });
    if (response.success) {
      const blob = new Blob([response.data.csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      
      chrome.downloads.download({
        url: url,
        filename: `质检记录_${new Date().toISOString().split('T')[0]}.csv`
      });
      
      showToast(`已导出 ${response.data.count} 条记录`, 'success');
    }
  } catch (error) {
    showToast('导出失败', 'error');
  }
});

function renderHistory() {
  const container = document.getElementById('historyList');
  const filter = document.getElementById('historyFilter')?.value || 'all';
  
  let records = [...state.history];
  
  if (filter === 'adopted') {
    records = records.filter(r => r.adopted);
  } else if (filter === 'favorite') {
    records = records.filter(r => r.favorite);
  }
  
  if (records.length === 0) {
    container.innerHTML = '<div class="empty-state">暂无历史记录</div>';
    return;
  }
  
  const sceneNames = { 'pre-sales': '售前', 'after-sales': '售后', 'return': '退换货' };
  const toneNames = { 'friendly': '亲切', 'professional': '专业', 'concise': '简洁' };
  
  container.innerHTML = records.slice(0, 20).map(item => `
    <div class="history-item" data-id="${item.id}">
      <div class="history-item-header">
        <span class="history-item-time">${new Date(item.timestamp).toLocaleString()}</span>
        <div class="history-item-tags">
          <span class="history-tag">${sceneNames[item.scene] || item.scene}</span>
          <span class="history-tag">${toneNames[item.tone] || item.tone}</span>
          ${item.adopted ? '<span class="history-tag" style="background:#f6ffed;color:#52c41a;">已采纳</span>' : ''}
          ${item.favorite ? '<span class="history-tag" style="background:#fffbe6;color:#faad14;">已收藏</span>' : ''}
        </div>
      </div>
      <div class="history-item-content">${item.text}</div>
    </div>
  `).join('');
  
  container.querySelectorAll('.history-item').forEach(item => {
    item.addEventListener('click', () => {
      const id = parseInt(item.dataset.id);
      const record = state.history.find(r => r.id === id);
      if (record) {
        document.getElementById('replyText').value = record.text;
        document.getElementById('charCount').textContent = `${record.text.length} 字`;
        state.currentScene = record.scene;
        state.currentTone = record.tone;
        document.querySelectorAll('.scene-tag').forEach(t => {
          t.classList.toggle('active', t.dataset.scene === record.scene);
        });
        document.querySelectorAll('.tone-btn').forEach(t => {
          t.classList.toggle('active', t.dataset.tone === record.tone);
        });
        switchTab('generate');
      }
    });
  });
}

document.getElementById('historyFilter')?.addEventListener('change', () => {
  renderHistory();
});

document.getElementById('clearHistoryBtn')?.addEventListener('click', () => {
  if (confirm('确定要清空所有历史记录吗？此操作不可恢复。')) {
    state.history = [];
    state.stats = {
      totalGenerated: 0,
      totalAdopted: 0,
      adoptionRate: 0
    };
    saveData();
    renderHistory();
    updateStats();
    showToast('历史记录已清空', 'success');
  }
});

function updateStats() {
  document.getElementById('totalGenerated').textContent = state.stats.totalGenerated;
  document.getElementById('totalAdopted').textContent = state.stats.totalAdopted;
  document.getElementById('adoptionRate').textContent = state.stats.adoptionRate + '%';
}

function showToast(message, type = 'success') {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.className = `toast show ${type}`;
  
  setTimeout(() => {
    toast.classList.remove('show');
  }, 2000);
}
