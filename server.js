const express = require('express');
const path = require('path');
const { parseCustomerVoice, parseVendorVoice } = require('./src/voiceParser');
const { transcribeAudioCloud, parseCustomerWithLLM } = require('./src/aiProviders');
const { createSeedState, loadState, saveState } = require('./src/store');
const { getTemplate, formatRouteSummary, getLocalizedProduct } = require('./src/replyFormatter');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '15mb' }));
app.use(express.static(path.join(__dirname, 'public')));

let state = loadState();

function buildRouteSummary() {
  const lanes = {};
  for (const c of state.customers) {
    if (!lanes[c.lane]) {
      lanes[c.lane] = { lane: c.lane, toned: 0, fullCream: 0, extras: 0, paused: [] };
    }
    const bucket = lanes[c.lane];
    if (c.dailyPlan.productId === 'toned_milk') bucket.toned += c.dailyPlan.quantity;
    if (c.dailyPlan.productId === 'full_cream') bucket.fullCream += c.dailyPlan.quantity;
    for (const ex of (c.extraOrders || []).filter((e) => e.day === 'today')) {
      bucket.extras += ex.quantity;
    }
    if (c.tomorrowPaused) bucket.paused.push(`Flat ${c.flat}`);
  }

  return formatRouteSummary(Object.values(lanes), state.settings.language);
}

function computeAnalytics() {
  let deliveredCount = 0;
  let pendingCount = 0;
  let missedCount = 0;
  let pausedTomorrow = 0;
  let totalMonthlyBill = 0;
  let totalCashPaid = 0;
  let dailyMilkLiters = 0;
  let todayRevenue = 0;

  const productMix = {};
  for (const p of Object.values(state.products)) {
    productMix[p.id] = { id: p.id, name: p.name, units: 0, revenue: 0 };
  }

  const tomorrowPacking = {
    totalLiters: 0,
    totalExtraPackets: 0,
    pausedFlats: [],
    extraFlats: [],
    byProduct: {}
  };

  for (const c of state.customers) {
    if (c.todayStatus === 'delivered') deliveredCount++;
    else if (c.todayStatus === 'missed' || c.todayStatus === 'skipped') missedCount++;
    else pendingCount++;

    if (c.tomorrowPaused) {
      pausedTomorrow++;
      tomorrowPacking.pausedFlats.push(`Flat ${c.flat}`);
    } else {
      const prod = state.products[c.dailyPlan.productId];
      if (prod) {
        if (prod.unit === 'L') tomorrowPacking.totalLiters += c.dailyPlan.quantity;
        tomorrowPacking.byProduct[prod.name] = (tomorrowPacking.byProduct[prod.name] || 0) + c.dailyPlan.quantity;
      }
    }

    const tmrExtras = (c.extraOrders || []).filter((e) => e.day === 'tomorrow');
    if (tmrExtras.length) {
      for (const ex of tmrExtras) {
        const exProd = state.products[ex.productId];
        if (exProd) {
          if (exProd.unit === 'L') tomorrowPacking.totalLiters += ex.quantity;
          else tomorrowPacking.totalExtraPackets += ex.quantity;
          tomorrowPacking.byProduct[exProd.name] = (tomorrowPacking.byProduct[exProd.name] || 0) + ex.quantity;
          tomorrowPacking.extraFlats.push(`Flat ${c.flat}: +${ex.quantity} ${exProd.unit} ${exProd.name}`);
        }
      }
    }

    totalMonthlyBill += c.monthlyBill || 0;
    totalCashPaid += c.cashPaid || 0;

    const prod = state.products[c.dailyPlan.productId];
    if (prod) {
      if (prod.unit === 'L') dailyMilkLiters += c.dailyPlan.quantity;
      const lineRev = Math.round(c.dailyPlan.quantity * prod.price);
      todayRevenue += lineRev;
      productMix[prod.id].units += c.dailyPlan.quantity;
      productMix[prod.id].revenue += lineRev;
    }

    for (const ex of (c.extraOrders || []).filter((e) => e.day === 'today')) {
      const exProd = state.products[ex.productId];
      const exRev = Math.round(ex.quantity * (ex.price || exProd?.price || 0));
      todayRevenue += exRev;
      if (exProd && productMix[exProd.id]) {
        productMix[exProd.id].units += ex.quantity;
        productMix[exProd.id].revenue += exRev;
      }
    }
  }

  const totalUdhaar = Math.max(0, totalMonthlyBill - totalCashPaid);
  const lowStockItems = Object.values(state.products).filter(
    (p) => p.active !== false && (p.stock || 0) <= (p.lowStockThreshold || 15)
  );

  // 7-day historical + next-day demand forecast derived from live dailyMilkLiters
  const baseL = Math.max(4, dailyMilkLiters);
  const weeklySeries = [
    { day: 'Thu', liters: +(baseL * 0.9).toFixed(1), revenue: Math.round(todayRevenue * 0.88) },
    { day: 'Fri', liters: +(baseL * 0.95).toFixed(1), revenue: Math.round(todayRevenue * 0.94) },
    { day: 'Sat', liters: +(baseL * 1.15).toFixed(1), revenue: Math.round(todayRevenue * 1.18) },
    { day: 'Sun', liters: +(baseL * 1.25).toFixed(1), revenue: Math.round(todayRevenue * 1.26) },
    { day: 'Mon', liters: +(baseL * 0.98).toFixed(1), revenue: Math.round(todayRevenue * 0.97) },
    { day: 'Today', liters: +baseL.toFixed(1), revenue: todayRevenue },
    {
      day: 'Tomorrow (Forecast)',
      liters: +Math.max(1, baseL - pausedTomorrow * 0.8).toFixed(1),
      revenue: Math.round(todayRevenue * Math.max(0.6, (state.customers.length - pausedTomorrow) / Math.max(1, state.customers.length)))
    }
  ];

  return {
    deliveredCount,
    pendingCount,
    missedCount,
    pausedTomorrow,
    totalCustomers: state.customers.length,
    totalMonthlyBill,
    totalCashPaid,
    totalUdhaar,
    todayRevenue,
    dailyMilkLiters: +dailyMilkLiters.toFixed(1),
    completionRate: state.customers.length ? Math.round((deliveredCount / state.customers.length) * 100) : 0,
    lowStockCount: lowStockItems.length,
    lowStockItems,
    tomorrowPacking,
    productMix: Object.values(productMix),
    weeklySeries
  };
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

  return {
    business: state.business,
    products: state.products,
    activeCustomerId: state.activeCustomerId,
    customers: state.customers,
    payments: (state.payments || []).slice(0, 30),
    routeSummary: buildRouteSummary(),
    analytics: computeAnalytics(),
    voiceLogs: (state.voiceLogs || []).slice(0, 20),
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

const TTS_LANG_MAP = {
  'en-IN': 'en-IN',
  'hi-IN': 'hi',
  'te-IN': 'te',
  'ta-IN': 'ta',
  'kn-IN': 'kn',
  'ml-IN': 'ml',
  'bn-IN': 'bn',
  'mr-IN': 'mr',
  'gu-IN': 'gu',
  'pa-IN': 'pa',
  'or-IN': 'or',
  'ur-IN': 'ur'
};

app.get('/api/voice/tts', async (req, res) => {
  try {
    const text = String(req.query.text || '').trim().slice(0, 200);
    const lang = String(req.query.lang || state.settings.language || 'en-IN');
    if (!text) return res.status(400).end();
    const tl = TTS_LANG_MAP[lang] || 'en-IN';
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(tl)}&q=${encodeURIComponent(text)}`;
    const upstream = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (!upstream.ok) return res.status(502).end();
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'no-store');
    res.send(buf);
  } catch (_) {
    res.status(502).end();
  }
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

  if (body.business && typeof body.business === 'object') {
    for (const field of ['name', 'vendorName', 'vendorCode', 'voiceNumber', 'phone', 'city', 'upiId']) {
      if (typeof body.business[field] === 'string' && body.business[field].trim()) {
        state.business[field] = body.business[field].trim();
      }
    }
  }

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

  saveState(state);
  res.json({ ok: true, state: getPublicState() });
});

app.post('/api/customers', (req, res) => {
  const { name, flat, lane, phone, address, preferences, productId, quantity } = req.body || {};
  if (!name || !flat) {
    return res.status(400).json({ ok: false, error: 'Name and Flat are required' });
  }
  const newCustomer = {
    id: `c_${Date.now()}`,
    name: String(name).trim(),
    flat: String(flat).trim(),
    lane: String(lane || 'Lane 1').trim(),
    phone: String(phone || '+91 98000 00000').trim(),
    address: String(address || `Flat ${flat}, ${lane || 'Lane 1'}`).trim(),
    preferences: String(preferences || 'Morning doorstep delivery').trim(),
    language: state.settings.language,
    joinedDate: new Date().toISOString().slice(0, 10),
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
  saveState(state);
  res.json({ ok: true, customer: newCustomer, state: getPublicState() });
});

app.patch('/api/customers/:id', (req, res) => {
  const customer = state.customers.find((c) => c.id === req.params.id);
  if (!customer) return res.status(404).json({ ok: false, error: 'Customer not found' });

  const { name, flat, lane, phone, address, preferences, productId, quantity, tomorrowPaused, todayStatus } = req.body || {};
  if (typeof name === 'string' && name.trim()) customer.name = name.trim();
  if (typeof flat === 'string' && flat.trim()) customer.flat = flat.trim();
  if (typeof lane === 'string' && lane.trim()) customer.lane = lane.trim();
  if (typeof phone === 'string') customer.phone = phone.trim();
  if (typeof address === 'string') customer.address = address.trim();
  if (typeof preferences === 'string') customer.preferences = preferences.trim();
  if (typeof tomorrowPaused === 'boolean') customer.tomorrowPaused = tomorrowPaused;
  if (['pending', 'delivered', 'missed', 'skipped'].includes(todayStatus)) customer.todayStatus = todayStatus;
  if (productId && state.products[productId]) customer.dailyPlan.productId = productId;
  if (quantity !== undefined && Number(quantity) > 0) customer.dailyPlan.quantity = Number(quantity);

  saveState(state);
  res.json({ ok: true, customer, state: getPublicState() });
});

app.post('/api/customer/select', (req, res) => {
  const { customerId } = req.body || {};
  if (state.customers.some((c) => c.id === customerId)) {
    state.activeCustomerId = customerId;
    saveState(state);
  }
  res.json(getPublicState());
});

app.post('/api/payments', (req, res) => {
  const { customerId, amount, method = 'Cash', note = '' } = req.body || {};
  const customer = state.customers.find((c) => c.id === customerId);
  const amt = Number(amount);
  if (!customer || !(amt > 0)) {
    return res.status(400).json({ ok: false, error: 'Valid customer and positive amount required' });
  }
  customer.cashPaid = (customer.cashPaid || 0) + amt;
  const payment = {
    id: `pay_${Date.now()}`,
    customerId: customer.id,
    customerName: customer.name,
    flat: customer.flat,
    amount: amt,
    method: method === 'UPI' ? 'UPI' : 'Cash',
    note: String(note || `${method} collection`).trim(),
    timestamp: new Date().toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
  };
  state.payments = state.payments || [];
  state.payments.unshift(payment);
  saveState(state);
  res.json({ ok: true, payment, state: getPublicState() });
});

app.post('/api/products', (req, res) => {
  const { name, unit = 'pkt', price, stock = 30, category = 'Dairy' } = req.body || {};
  if (!name || !(Number(price) > 0)) {
    return res.status(400).json({ ok: false, error: 'Product name and valid price required' });
  }
  const id = String(name).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') + '_' + Date.now().toString().slice(-3);
  state.products[id] = {
    id,
    name: String(name).trim(),
    unit,
    price: Number(price),
    category,
    stock: Math.max(0, Number(stock) || 0),
    lowStockThreshold: 10,
    active: true,
    aliases: [String(name).toLowerCase().trim()]
  };
  saveState(state);
  res.json({ ok: true, product: state.products[id], state: getPublicState() });
});

app.patch('/api/products/:id', (req, res) => {
  const prod = state.products[req.params.id];
  if (!prod) return res.status(404).json({ ok: false, error: 'Product not found' });
  const { price, stock, active } = req.body || {};
  if (price !== undefined && Number(price) > 0) prod.price = Number(price);
  if (stock !== undefined && Number(stock) >= 0) prod.stock = Number(stock);
  if (typeof active === 'boolean') prod.active = active;
  saveState(state);
  res.json({ ok: true, product: prod, state: getPublicState() });
});

app.post('/api/delivery/status', (req, res) => {
  const { customerId, status, cashPaid } = req.body || {};
  const customer = state.customers.find((c) => c.id === customerId);
  if (!customer) return res.status(404).json({ ok: false, error: 'Customer not found' });
  if (['pending', 'delivered', 'missed', 'skipped'].includes(status)) {
    customer.todayStatus = status;
  }
  if (Number(cashPaid) > 0) {
    customer.cashPaid += Number(cashPaid);
    state.payments = state.payments || [];
    state.payments.unshift({
      id: `pay_${Date.now()}`,
      customerId: customer.id,
      customerName: customer.name,
      flat: customer.flat,
      amount: Number(cashPaid),
      method: 'Cash',
      note: 'Morning route collection',
      timestamp: new Date().toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
    });
  }
  saveState(state);
  res.json({ ok: true, state: getPublicState() });
});

app.post('/api/vendor/extra', (req, res) => {
  const { customerId, productId, quantity = 1, day = 'tomorrow' } = req.body || {};
  const customer = state.customers.find((c) => c.id === customerId);
  const prod = state.products[productId];
  const qty = Number(quantity);
  if (!customer || !prod || !(qty > 0)) {
    return res.status(400).json({ ok: false, error: 'Valid customer, product, and quantity required' });
  }
  customer.extraOrders = customer.extraOrders || [];
  customer.extraOrders.push({ day, productId: prod.id, quantity: qty, price: prod.price });
  const cost = Math.round(qty * prod.price);
  customer.monthlyBill = (customer.monthlyBill || 0) + cost;
  if (day === 'tomorrow') customer.tomorrowPaused = false;

  state.voiceLogs.unshift({
    id: Date.now().toString(),
    role: 'vendor',
    speaker: `Vendor Call Order (Flat ${customer.flat})`,
    transcript: `Added +${qty} ${prod.unit} ${prod.name} for ${day}`,
    reply: `Tomorrow packing & Flat ${customer.flat} bill updated (+₹${cost}).`,
    status: 'success',
    timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
  });
  saveState(state);
  res.json({ ok: true, state: getPublicState() });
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
  const { transcript, customerId, confirmed } = req.body || {};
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
      keys: getEffectiveKeys()
    });
  }
  if (!parsed) {
    parsed = parseCustomerVoice(transcript, {
      products: state.products,
      confirmThreshold: state.settings.confirmThreshold
    });
  }

  const lang = state.settings.language || 'en-IN';
  const tpl = getTemplate(lang);

  if (!parsed.understood) {
    const reply = parsed.reason === 'empty_or_noisy' ? tpl.noisy : tpl.unrecognized;
    state.voiceLogs.unshift({
      id: Date.now().toString(),
      role: 'customer',
      speaker: customer.name,
      transcript,
      reply,
      status: 'retry',
      timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
    });
    saveState(state);
    return res.json({ ok: false, spokenReply: reply, state: getPublicState() });
  }

  if (parsed.needsConfirmation && !confirmed) {
    const first = parsed.actions[0];
    const { prodName, unitName } = getLocalizedProduct(lang, first.productId, first.productName, first.unit);
    const dayLabel = first.day === 'today' ? tpl.todayWord : tpl.tomorrowWord;
    return res.json({
      ok: true,
      needsConfirmation: true,
      spokenReply: tpl.confirmLarge(dayLabel, first.quantity, unitName, prodName),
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
      replyParts.push(tpl.billReply(customer.name, customer.monthlyBill, customer.cashPaid, due));
    } else if (action.type === 'pause') {
      const { prodName } = getLocalizedProduct(lang, action.productId, action.productName, action.unit);
      if (action.day === 'tomorrow') {
        customer.tomorrowPaused = true;
        replyParts.push(tpl.pauseTomorrow(prodName));
      } else {
        customer.todayStatus = 'skipped';
        replyParts.push(tpl.pauseToday(prodName));
      }
    } else if (action.type === 'add_once') {
      const { prodName, unitName } = getLocalizedProduct(lang, action.productId, action.productName, action.unit);
      customer.extraOrders.push({
        day: action.day,
        productId: action.productId,
        quantity: action.quantity,
        price: action.price
      });
      const addedCost = Math.round(action.quantity * action.price);
      customer.monthlyBill += addedCost;
      if (action.day === 'tomorrow') customer.tomorrowPaused = false;
      replyParts.push(tpl.addOnce(action.day, action.quantity, unitName, prodName, addedCost));
    }
  }

  const dueNow = Math.max(0, customer.monthlyBill - customer.cashPaid);
  const spokenReply =
    parsed.actions[0].type === 'check_bill'
      ? replyParts[0]
      : tpl.customerWrap(replyParts, dueNow);

  state.voiceLogs.unshift({
    id: Date.now().toString(),
    role: 'customer',
    speaker: `${customer.name} (Flat ${customer.flat})`,
    transcript,
    reply: spokenReply,
    status: 'success',
    timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
  });

  saveState(state);
  res.json({
    ok: true,
    undoId,
    spokenReply,
    actions: parsed.actions,
    state: getPublicState()
  });
});

app.post('/api/voice/vendor', (req, res) => {
  const { transcript } = req.body || {};
  const parsed = parseVendorVoice(transcript);

  const lang = state.settings.language || 'en-IN';
  const tpl = getTemplate(lang);

  if (!parsed.understood) {
    const reply = parsed.reason === 'no_flat' ? tpl.vendorNoFlat : tpl.vendorNoisy;
    state.voiceLogs.unshift({
      id: Date.now().toString(),
      role: 'vendor',
      speaker: 'Vendor',
      transcript,
      reply,
      status: 'retry',
      timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
    });
    saveState(state);
    return res.json({ ok: false, spokenReply: reply, state: getPublicState() });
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
    saveState(state);
    return res.json({ ok: true, spokenReply: summary, state: getPublicState() });
  }

  const customer = state.customers.find((c) => c.flat === parsed.flat);
  if (!customer) {
    return res.json({ ok: false, spokenReply: tpl.vendorNotFound(parsed.flat), state: getPublicState() });
  }

  const undoId = `undo_${Date.now()}`;
  state.undoStack.push({
    id: undoId,
    snapshot: JSON.parse(JSON.stringify(state.customers))
  });

  let spokenReply = '';
  if (parsed.type === 'mark_missed') {
    customer.todayStatus = 'missed';
    spokenReply = tpl.vendorMissed(customer.flat, customer.name);
  } else {
    customer.todayStatus = 'delivered';
    if (parsed.cashPaid > 0) {
      customer.cashPaid += parsed.cashPaid;
      state.payments = state.payments || [];
      state.payments.unshift({
        id: `pay_${Date.now()}`,
        customerId: customer.id,
        customerName: customer.name,
        flat: customer.flat,
        amount: parsed.cashPaid,
        method: 'Cash',
        note: 'Voice delivery cash',
        timestamp: new Date().toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
      });
      const remaining = Math.max(0, customer.monthlyBill - customer.cashPaid);
      spokenReply = tpl.vendorDeliveredCash(customer.flat, parsed.cashPaid, remaining);
    } else {
      spokenReply = tpl.vendorDelivered(customer.flat, customer.name);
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

  saveState(state);
  res.json({
    ok: true,
    undoId,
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
  state.customers = state.undoStack[idx].snapshot;
  state.undoStack.splice(idx);
  state.voiceLogs.unshift({
    id: Date.now().toString(),
    role: 'system',
    speaker: 'Undo',
    transcript: '1-Tap Undo',
    reply: 'Pichla action undo kar diya gaya hai.',
    status: 'success',
    timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
  });
  saveState(state);
  res.json({ ok: true, spokenReply: 'Pichla action undo kar diya gaya hai.', state: getPublicState() });
});

app.post('/api/reset', (_req, res) => {
  state = createSeedState();
  saveState(state);
  res.json({ ok: true, state: getPublicState() });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`SwarDairy running at http://localhost:${PORT}`);
});
