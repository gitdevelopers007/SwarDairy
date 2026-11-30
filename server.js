const express = require('express');
const path = require('path');
const { PRODUCTS, parseCustomerVoice, parseVendorVoice } = require('./src/voiceParser');
const { transcribeAudioCloud, parseCustomerWithLLM } = require('./src/aiProviders');
const { getTemplate, formatRouteSummary, getLocalizedProduct } = require('./src/replyFormatter');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '15mb' }));
app.use(express.static(path.join(__dirname, 'public')));

function createInitialState() {
  return {
    activeCustomerId: 'c1',
    products: JSON.parse(JSON.stringify(PRODUCTS)),
    settings: {
      language: 'en-IN',
      autoDetectLanguage: true,
      speechRate: 1.0,
      voiceReplyEnabled: true,
      confirmThreshold: 5,
      providerMode: 'auto', // 'auto' | 'local' | 'cloud'
      routeTime: '05:30 AM',
      runtimeKeys: {
        WISPR_API_KEY: '',
        OPENAI_API_KEY: '',
        GEMINI_API_KEY: ''
      }
    },
    customers: [
      {
        id: 'c1',
        name: 'Sharma Ji',
        flat: '102',
        lane: 'Lane 1',
        language: 'Hinglish',
        dailyPlan: { productId: 'toned_milk', quantity: 1 },
        monthlyBill: 1120,
        cashPaid: 500,
        todayStatus: 'pending',
        tomorrowPaused: false,
        extraOrders: []
      },
      {
        id: 'c2',
        name: 'Ananya Rao',
        flat: '204',
        lane: 'Lane 2',
        language: 'Telugu / English',
        dailyPlan: { productId: 'full_cream', quantity: 1 },
        monthlyBill: 1360,
        cashPaid: 1000,
        todayStatus: 'pending',
        tomorrowPaused: true,
        extraOrders: [{ day: 'today', productId: 'curd', quantity: 1, price: 35 }]
      },
      {
        id: 'c3',
        name: 'Meena Aunty',
        flat: '301',
        lane: 'Lane 2',
        language: 'Hindi',
        dailyPlan: { productId: 'toned_milk', quantity: 0.5 },
        monthlyBill: 640,
        cashPaid: 400,
        todayStatus: 'delivered',
        tomorrowPaused: false,
        extraOrders: []
      },
      {
        id: 'c4',
        name: 'Karthik',
        flat: '105',
        lane: 'Lane 1',
        language: 'Tamil / English',
        dailyPlan: { productId: 'toned_milk', quantity: 2 },
        monthlyBill: 1680,
        cashPaid: 1200,
        todayStatus: 'pending',
        tomorrowPaused: false,
        extraOrders: []
      },
      {
        id: 'c5',
        name: 'Verma Family',
        flat: '402',
        lane: 'Lane 3',
        language: 'Hindi',
        dailyPlan: { productId: 'full_cream', quantity: 1.5 },
        monthlyBill: 1840,
        cashPaid: 1500,
        todayStatus: 'pending',
        tomorrowPaused: false,
        extraOrders: [{ day: 'today', productId: 'buttermilk', quantity: 2, price: 20 }]
      }
    ],
    voiceLogs: [],
    undoStack: []
  };
}

let state = createInitialState();

function buildRouteData() {
  const lanes = {};
  for (const c of state.customers) {
    if (!lanes[c.lane]) {
      lanes[c.lane] = {
        lane: c.lane,
        toned: 0,
        fullCream: 0,
        extras: 0,
        paused: [],
        totalCustomers: 0,
        deliveredCount: 0,
        pendingCount: 0,
        missedCount: 0
      };
    }
    const bucket = lanes[c.lane];
    bucket.totalCustomers += 1;
    if (c.todayStatus === 'delivered') bucket.deliveredCount += 1;
    else if (c.todayStatus === 'missed') bucket.missedCount += 1;
    else if (c.todayStatus === 'pending') bucket.pendingCount += 1;

    if (c.todayStatus !== 'skipped') {
      if (c.dailyPlan.productId === 'toned_milk') bucket.toned += c.dailyPlan.quantity;
      if (c.dailyPlan.productId === 'full_cream') bucket.fullCream += c.dailyPlan.quantity;
    }
    for (const ex of c.extraOrders.filter((e) => e.day === 'today')) {
      bucket.extras += ex.quantity;
    }
    if (c.tomorrowPaused) bucket.paused.push(`Flat ${c.flat}`);
  }

  const laneBreakdown = Object.values(lanes);
  return {
    routeSummary: formatRouteSummary(laneBreakdown, state.settings.language || 'en-IN'),
    laneBreakdown
  };
}

function buildRouteSummary() {
  return buildRouteData().routeSummary;
}

function getEffectiveKeys() {
  return {
    WISPR_API_KEY: state.settings.runtimeKeys.WISPR_API_KEY || process.env.WISPR_API_KEY || '',
    OPENAI_API_KEY: state.settings.runtimeKeys.OPENAI_API_KEY || process.env.OPENAI_API_KEY || '',
    GEMINI_API_KEY: state.settings.runtimeKeys.GEMINI_API_KEY || process.env.GEMINI_API_KEY || ''
  };
}

function getPublicState() {
  const keys = getEffectiveKeys();
  const hasOpenAI = Boolean(keys.OPENAI_API_KEY.trim());
  const hasGemini = Boolean(keys.GEMINI_API_KEY.trim());
  const hasWispr = Boolean(keys.WISPR_API_KEY.trim());
  const usingCloud = state.settings.providerMode !== 'local' && (hasOpenAI || hasGemini || hasWispr);
  const { routeSummary, laneBreakdown } = buildRouteData();

  return {
    products: state.products,
    activeCustomerId: state.activeCustomerId,
    customers: state.customers,
    routeSummary,
    laneBreakdown,
    voiceLogs: state.voiceLogs.slice(0, 30),
    settings: {
      language: state.settings.language,
      autoDetectLanguage: state.settings.autoDetectLanguage,
      speechRate: state.settings.speechRate,
      voiceReplyEnabled: state.settings.voiceReplyEnabled,
      confirmThreshold: state.settings.confirmThreshold,
      providerMode: state.settings.providerMode,
      routeTime: state.settings.routeTime,
      hasRuntimeKeys: {
        WISPR_API_KEY: Boolean(state.settings.runtimeKeys.WISPR_API_KEY),
        OPENAI_API_KEY: Boolean(state.settings.runtimeKeys.OPENAI_API_KEY),
        GEMINI_API_KEY: Boolean(state.settings.runtimeKeys.GEMINI_API_KEY)
      }
    },
    engineStatus: {
      mode: usingCloud ? 'Hybrid Wispr / Cloud AI' : 'Built-in 12-Language NLP (Zero-Key Ready)',
      optionalKeys: {
        OPENAI_API_KEY: hasOpenAI ? 'configured' : 'key not set (using built-in parser)',
        GEMINI_API_KEY: hasGemini ? 'configured' : 'key not set (using built-in parser)',
        WISPR_API_KEY: hasWispr ? 'configured' : 'key not set (using Web Speech / Mic)'
      }
    }
  };
}

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'SwarDairy' });
});

app.get('/api/state', (_req, res) => {
  res.json(getPublicState());
});

app.post('/api/settings', (req, res) => {
  const body = req.body || {};
  if (typeof body.language === 'string') state.settings.language = body.language;
  if (typeof body.autoDetectLanguage === 'boolean') state.settings.autoDetectLanguage = body.autoDetectLanguage;
  if (body.speechRate !== undefined) state.settings.speechRate = Math.min(1.5, Math.max(0.7, Number(body.speechRate) || 1.0));
  if (typeof body.voiceReplyEnabled === 'boolean') state.settings.voiceReplyEnabled = body.voiceReplyEnabled;
  if (body.confirmThreshold !== undefined) state.settings.confirmThreshold = Math.max(1, Number(body.confirmThreshold) || 5);
  if (['auto', 'local', 'cloud'].includes(body.providerMode)) state.settings.providerMode = body.providerMode;
  if (typeof body.routeTime === 'string' && body.routeTime.trim()) state.settings.routeTime = body.routeTime.trim();

  if (body.runtimeKeys && typeof body.runtimeKeys === 'object') {
    for (const k of ['WISPR_API_KEY', 'OPENAI_API_KEY', 'GEMINI_API_KEY']) {
      if (typeof body.runtimeKeys[k] === 'string') {
        state.settings.runtimeKeys[k] = body.runtimeKeys[k].trim();
      }
    }
  }

  if (body.prices && typeof body.prices === 'object') {
    for (const [pid, price] of Object.entries(body.prices)) {
      const num = Number(price);
      if (state.products[pid] && num > 0) {
        state.products[pid].price = num;
      }
    }
  }

  res.json({ ok: true, state: getPublicState() });
});

app.post('/api/customers', (req, res) => {
  const { name, flat, lane, productId, quantity } = req.body || {};
  if (!name || !flat) {
    return res.status(400).json({ ok: false, error: 'Name and Flat are required' });
  }
  const newCustomer = {
    id: `c_${Date.now()}`,
    name: String(name).trim(),
    flat: String(flat).trim(),
    lane: String(lane || 'Lane 1').trim(),
    language: state.settings.language,
    dailyPlan: {
      productId: state.products[productId] ? productId : 'toned_milk',
      quantity: Math.max(0.5, Number(quantity) || 1)
    },
    monthlyBill: 0,
    cashPaid: 0,
    todayStatus: 'pending',
    tomorrowPaused: false,
    extraOrders: []
  };
  state.customers.push(newCustomer);
  state.activeCustomerId = newCustomer.id;
  res.json({ ok: true, state: getPublicState() });
});

app.post('/api/customer/select', (req, res) => {
  const { customerId } = req.body || {};
  if (state.customers.some((c) => c.id === customerId)) {
    state.activeCustomerId = customerId;
  }
  res.json(getPublicState());
});

app.post('/api/voice/transcribe', async (req, res) => {
  const { audioBase64, mimeType, language } = req.body || {};
  if (!audioBase64) {
    return res.status(400).json({ ok: false, message: 'No audio payload received' });
  }
  const result = await transcribeAudioCloud({
    audioBase64,
    mimeType,
    language: language || state.settings.language,
    keys: getEffectiveKeys()
  });
  res.json(result);
});

app.post('/api/voice/customer', async (req, res) => {
  const { transcript, customerId, confirmed, language } = req.body || {};
  const activeLang = language || state.settings.language || 'en-IN';
  const t = getTemplate(activeLang);
  const targetId = customerId || state.activeCustomerId;
  const customer = state.customers.find((c) => c.id === targetId);
  if (!customer) {
    return res.status(404).json({ error: 'Customer not found' });
  }

  let parsed = null;
  if (state.settings.providerMode !== 'local') {
    parsed = await parseCustomerWithLLM({
      transcript,
      products: state.products,
      confirmThreshold: state.settings.confirmThreshold,
      language: activeLang,
      keys: getEffectiveKeys()
    });
  }
  if (!parsed) {
    parsed = parseCustomerVoice(transcript, {
      products: state.products,
      confirmThreshold: state.settings.confirmThreshold,
      language: activeLang
    });
  }

  if (!parsed.understood) {
    state.voiceLogs.unshift({
      id: Date.now().toString(),
      role: 'customer',
      speaker: customer.name,
      transcript,
      reply: parsed.spokenReply,
      status: 'retry',
      timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
    });
    return res.json({ ok: false, spokenReply: parsed.spokenReply, state: getPublicState() });
  }

  if (parsed.needsConfirmation && !confirmed) {
    return res.json({
      ok: true,
      needsConfirmation: true,
      spokenReply: parsed.confirmationPrompt,
      pendingTranscript: transcript,
      state: getPublicState()
    });
  }

  const undoId = `undo_${Date.now()}`;
  state.undoStack.push({
    id: undoId,
    snapshot: JSON.parse(JSON.stringify(state.customers))
  });

  const replyParts = [];
  for (const action of parsed.actions) {
    if (action.type === 'check_bill') {
      const due = Math.max(0, customer.monthlyBill - customer.cashPaid);
      replyParts.push(t.billReply(customer.name, customer.monthlyBill, customer.cashPaid, due));
    } else if (action.type === 'pause') {
      const { prodName } = getLocalizedProduct(activeLang, action.productId, action.productName, action.unit);
      if (action.day === 'tomorrow') {
        customer.tomorrowPaused = true;
        replyParts.push(t.pauseTomorrow(prodName));
      } else {
        customer.todayStatus = 'skipped';
        replyParts.push(t.pauseToday(prodName));
      }
    } else if (action.type === 'add_once') {
      const { prodName, unitName } = getLocalizedProduct(activeLang, action.productId, action.productName, action.unit);
      customer.extraOrders.push({
        day: action.day,
        productId: action.productId,
        quantity: action.quantity,
        price: action.price
      });
      const addedCost = Math.round(action.quantity * action.price);
      customer.monthlyBill += addedCost;
      if (action.day === 'tomorrow') customer.tomorrowPaused = false;
      replyParts.push(t.addOnce(action.day, action.quantity, unitName, prodName, addedCost));
    }
  }

  const dueNow = Math.max(0, customer.monthlyBill - customer.cashPaid);
  const spokenReply =
    parsed.actions[0].type === 'check_bill'
      ? replyParts[0]
      : t.customerWrap(replyParts, dueNow);

  state.voiceLogs.unshift({
    id: Date.now().toString(),
    role: 'customer',
    speaker: `${customer.name} (Flat ${customer.flat})`,
    transcript,
    reply: spokenReply,
    status: 'success',
    timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
  });

  res.json({
    ok: true,
    undoId,
    spokenReply,
    actions: parsed.actions,
    state: getPublicState()
  });
});

app.post('/api/voice/vendor', (req, res) => {
  const { transcript, language } = req.body || {};
  const activeLang = language || state.settings.language || 'en-IN';
  const t = getTemplate(activeLang);
  const parsed = parseVendorVoice(transcript, { language: activeLang });

  if (!parsed.understood) {
    state.voiceLogs.unshift({
      id: Date.now().toString(),
      role: 'vendor',
      speaker: 'Vendor',
      transcript,
      reply: parsed.spokenReply,
      status: 'retry',
      timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
    });
    return res.json({ ok: false, spokenReply: parsed.spokenReply, state: getPublicState() });
  }

  if (parsed.type === 'read_route') {
    const summary = buildRouteSummary();
    state.voiceLogs.unshift({
      id: Date.now().toString(),
      role: 'vendor',
      speaker: 'Vendor',
      transcript,
      reply: summary,
      status: 'success',
      timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
    });
    return res.json({ ok: true, spokenReply: summary, state: getPublicState() });
  }

  const customer = state.customers.find((c) => c.flat === parsed.flat);
  if (!customer) {
    return res.json({ ok: false, spokenReply: t.vendorNotFound(parsed.flat), state: getPublicState() });
  }

  const undoId = `undo_${Date.now()}`;
  state.undoStack.push({
    id: undoId,
    snapshot: JSON.parse(JSON.stringify(state.customers))
  });

  let spokenReply = '';
  if (parsed.type === 'mark_missed') {
    customer.todayStatus = 'missed';
    spokenReply = t.vendorMissed(customer.flat, customer.name);
  } else {
    customer.todayStatus = 'delivered';
    if (parsed.cashPaid > 0) {
      customer.cashPaid += parsed.cashPaid;
      const remaining = Math.max(0, customer.monthlyBill - customer.cashPaid);
      spokenReply = t.vendorDeliveredCash(customer.flat, parsed.cashPaid, remaining);
    } else {
      spokenReply = t.vendorDelivered(customer.flat, customer.name);
    }
  }

  state.voiceLogs.unshift({
    id: Date.now().toString(),
    role: 'vendor',
    speaker: 'Vendor',
    transcript,
    reply: spokenReply,
    status: 'success',
    timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
  });

  res.json({
    ok: true,
    undoId,
    updatedCustomerId: customer.id,
    updatedFlat: customer.flat,
    spokenReply,
    state: getPublicState()
  });
});

app.post('/api/undo/:id', (req, res) => {
  const { id } = req.params;
  const idx = state.undoStack.findIndex((u) => u.id === id);
  if (idx === -1) {
    return res.status(404).json({ ok: false, error: 'Nothing to undo' });
  }
  const t = getTemplate(state.settings.language || 'en-IN');
  state.customers = state.undoStack[idx].snapshot;
  state.undoStack.splice(idx);
  state.voiceLogs.unshift({
    id: Date.now().toString(),
    role: 'system',
    speaker: 'Undo',
    transcript: '1-Tap Undo',
    reply: t.undo,
    status: 'success',
    timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
  });
  res.json({ ok: true, spokenReply: t.undo, state: getPublicState() });
});

app.post('/api/reset', (req, res) => {
  const preserveLanguage = req.body?.language || state.settings.language || 'en-IN';
  state = createInitialState();
  state.settings.language = preserveLanguage;
  res.json({ ok: true, state: getPublicState() });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`SwarDairy running at http://localhost:${PORT}`);
});
