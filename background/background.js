chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.set({
    settings: {
      apiKey: '',
      model: 'gpt-4',
      defaultTone: 'friendly',
      autoDetectScene: true,
      showEmotionTip: true,
      enableQualityCheck: true,
      sensitiveWords: ['保证', '绝对', '一定', '100%', '最', '第一'],
      currentShop: 'default',
      shops: [
        { id: 'default', name: '默认店铺', rules: [] }
      ]
    },
    phraseLibrary: {
      categories: [
        {
          id: 'greeting',
          name: '欢迎语',
          phrases: [
            { id: 'g1', text: '亲，您好！欢迎光临本店，请问有什么可以帮您的呢？', favorite: false },
            { id: 'g2', text: '您好呀~ 很高兴为您服务，请问您想了解哪款产品呢？', favorite: false }
          ]
        },
        {
          id: 'pre-sales',
          name: '售前咨询',
          phrases: [
            { id: 'p1', text: '这款产品是我们的热销款哦，质量有保障，很多客户反馈都很好呢~', favorite: false },
            { id: 'p2', text: '目前这款有优惠活动哦，现在下单非常划算呢！', favorite: false }
          ]
        },
        {
          id: 'after-sales',
          name: '售后服务',
          phrases: [
            { id: 'a1', text: '非常抱歉给您带来不好的体验，我们会尽快为您处理的~', favorite: false },
            { id: 'a2', text: '您的问题我们已经收到了，请您稍等，我们马上为您核实。', favorite: false }
          ]
        },
        {
          id: 'return',
          name: '退换货',
          phrases: [
            { id: 'r1', text: '您好，本店支持7天无理由退换货，请确保商品完好不影响二次销售哦~', favorite: false },
            { id: 'r2', text: '退货地址：XX省XX市XX区XX路XX号，收货人：XXX，电话：XXXXXXX', favorite: false }
          ]
        },
        {
          id: 'promotion',
          name: '优惠活动',
          phrases: [
            { id: 'pr1', text: '现在下单可以享受满200减20的优惠哦，还有精美小礼品赠送~', favorite: false },
            { id: 'pr2', text: '亲，这款商品正在限时特惠中，活动明天就结束了，抓紧时间哦！', favorite: false }
          ]
        }
      ]
    },
    history: [],
    qualityRecords: [],
    stats: {
      totalGenerated: 0,
      totalAdopted: 0,
      adoptionRate: 0
    }
  });
});

chrome.action.onClicked.addListener(async (tab) => {
  if (tab.id) {
    chrome.sidePanel.open({ tabId: tab.id });
  }
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === 'GENERATE_REPLY') {
    generateReply(request.data).then(reply => {
      sendResponse({ success: true, data: reply });
    });
    return true;
  }
  
  if (request.type === 'ANALYZE_CONVERSATION') {
    analyzeConversation(request.data).then(result => {
      sendResponse({ success: true, data: result });
    });
    return true;
  }
  
  if (request.type === 'EXPORT_QC_RECORDS') {
    exportQCRecords().then(result => {
      sendResponse({ success: true, data: result });
    });
    return true;
  }
});

async function generateReply(data) {
  const { scene, tone, conversation, customerQuestion, productInfo } = data;
  
  await new Promise(resolve => setTimeout(resolve, 800));
  
  const templates = {
    'pre-sales': {
      friendly: [
        `亲~ 关于您问到的"${customerQuestion || '产品问题'}"，我来为您详细介绍一下哦~ 这款产品${productInfo || '采用优质材料，做工精细'}，很多买过的客户都反馈很不错呢！现在下单还有优惠活动哦，您还有其他想了解的吗？😊`,
        `您好呀~ 您问的这个问题真的很好呢！${productInfo ? '这款产品' + productInfo : '我们的产品'}都是经过严格质检的，质量方面您可以放心哦~ 有任何其他问题随时问我哈~`
      ],
      professional: [
        `您好，关于您咨询的"${customerQuestion || '产品问题'}"，为您说明如下：${productInfo || '该产品采用行业领先技术，符合国家质量标准。'}如需了解更多详情，欢迎继续咨询。`,
        `感谢您的咨询。${productInfo ? '该产品' + productInfo : '我们的产品'}具备完善的质量保证体系，提供正规售后服务。如有其他问题，请随时告知。`
      ],
      concise: [
        `${customerQuestion || '产品'}：${productInfo || '质量保证，现货速发。'}需要的话可以直接下单哦~`,
        `您好，${productInfo || '产品质量可靠'}，有问题随时联系。`
      ]
    },
    'after-sales': {
      friendly: [
        `亲亲~ 非常抱歉给您带来不好的体验了😔 您说的问题我们已经了解了，我们一定会认真处理的~ 请问您方便提供一下订单号和相关照片吗？我们会尽快给您一个满意的答复~`,
        `您好呀~ 真的很抱歉让您不满意了🙏 您的问题我们非常重视，能跟我说一下具体情况吗？我们一定全力帮您解决~`
      ],
      professional: [
        `您好，非常抱歉给您带来不便。您反馈的问题我们已记录，请提供订单号和相关凭证，我们将尽快核实处理。感谢您的理解与配合。`,
        `您好，对于您遇到的问题我们深表歉意。请您提供详细信息，我们将按照售后流程为您处理，确保您的权益得到保障。`
      ],
      concise: [
        `抱歉给您带来不便，请提供订单号，我们尽快处理。`,
        `已收到您的反馈，订单号发一下，马上处理。`
      ]
    },
    'return': {
      friendly: [
        `亲~ 退换货没问题的哦~ 本店支持7天无理由退换货呢！请确保商品完好、包装齐全，不影响二次销售就可以啦~ 需要我给您发退货地址吗？😊`,
        `您好呀~ 可以退换的呢~ 只要商品保持完好，吊牌包装都在，7天内都可以申请退换哦~ 您看是想换还是退呢？`
      ],
      professional: [
        `您好，本店支持7天无理由退换货服务。请确保商品及包装完好，不影响二次销售。如需办理退换货，请提供订单号，我们将为您发送退货地址和流程说明。`,
        `您好，根据退换货政策，商品在签收后7天内保持完好可申请退换。请您提供订单号，我们将安排售后专员为您处理。`
      ],
      concise: [
        `7天无理由退换，商品完好即可。订单号发一下。`,
        `可以退换，保持商品完好，地址我发您。`
      ]
    }
  };
  
  const sceneTemplates = templates[scene] || templates['pre-sales'];
  const toneTemplates = sceneTemplates[tone] || sceneTemplates['friendly'];
  const randomIndex = Math.floor(Math.random() * toneTemplates.length);
  
  return {
    text: toneTemplates[randomIndex],
    scene: scene,
    tone: tone,
    timestamp: Date.now()
  };
}

async function analyzeConversation(data) {
  const { conversationText } = data;
  
  await new Promise(resolve => setTimeout(resolve, 500));
  
  const lowerText = conversationText.toLowerCase();
  
  let scene = 'pre-sales';
  if (lowerText.includes('退款') || lowerText.includes('退货') || lowerText.includes('换货') || lowerText.includes('质量问题') || lowerText.includes('坏了')) {
    scene = 'after-sales';
  }
  if (lowerText.includes('退') && (lowerText.includes('货') || lowerText.includes('款')) || lowerText.includes('换')) {
    scene = 'return';
  }
  
  let emotion = 'neutral';
  let emotionScore = 0.5;
  let riskLevel = 'low';
  
  const angryWords = ['垃圾', '骗子', '投诉', '差评', '假货', '骗人', '垃圾', '傻逼', '他妈', '艹'];
  const happyWords = ['谢谢', '好的', '不错', '很好', '喜欢', '满意', '棒'];
  
  let angryCount = 0;
  let happyCount = 0;
  
  angryWords.forEach(word => {
    if (lowerText.includes(word)) angryCount++;
  });
  
  happyWords.forEach(word => {
    if (lowerText.includes(word)) happyCount++;
  });
  
  if (angryCount > 0) {
    emotion = 'angry';
    emotionScore = 0.2 + angryCount * 0.1;
    riskLevel = angryCount >= 2 ? 'high' : 'medium';
  } else if (happyCount > 0) {
    emotion = 'happy';
    emotionScore = 0.7 + happyCount * 0.05;
  }
  
  const questions = [];
  const questionPatterns = [/请问(.+?)[？?]/g, /(.+?)怎么/g, /(.+?)吗[？?]/g, /(.+?)呢[？?]/g];
  
  questionPatterns.forEach(pattern => {
    const matches = conversationText.match(pattern);
    if (matches) {
      matches.forEach(m => questions.push(m.replace(/[？?]/g, '')));
    }
  });
  
  const orderMatch = conversationText.match(/\d{10,}/g);
  
  return {
    scene,
    emotion,
    emotionScore,
    riskLevel,
    questions: questions.slice(0, 3),
    orderNumber: orderMatch ? orderMatch[0] : null,
    summary: conversationText.length > 50 ? conversationText.substring(0, 50) + '...' : conversationText,
    timestamp: Date.now()
  };
}

async function exportQCRecords() {
  const result = await chrome.storage.local.get('qualityRecords');
  const records = result.qualityRecords || [];
  
  let csvContent = '日期,客户,场景,情绪,风险等级,质检结果,问题描述\n';
  records.forEach(record => {
    csvContent += `${new Date(record.timestamp).toLocaleString()},${record.customer || ''},${record.scene || ''},${record.emotion || ''},${record.riskLevel || ''},${record.result || ''},"${(record.issues || []).join('; ')}"\n`;
  });
  
  return {
    csv: csvContent,
    count: records.length
  };
}
