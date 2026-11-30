let appState = null;
let currentLanguage = 'en-IN';
let modalSelectedLanguage = 'en-IN';
let ivrActive = false;
let ivrTimerInterval = null;
let ivrSeconds = 0;
let activeRecorder = null;
let activeStream = null;
let activeRecognition = null;
let meterRaf = null;
let speakingTimer = null;
let pendingConfirmation = null; // { mode: 'customer' | 'ivr', transcript: string }
let vendorFilter = 'all';
let vendorSearch = '';
let lastUpdatedCustomerId = null;

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

const YES_CONFIRM_REGEX = /^(haan|ha|han|yes|yeah|yep|ok|okay|confirm|karo|theek|thik|sahi|ji|sure|हाँ|हां|जी|అవును|ఆమా|ஆமா|ஆமாம்|ಹೌದು|അതെ|হ্যাঁ|हो|હા|ਹਾਂ|ହଁ|ہاں)$/i;
const NO_CANCEL_REGEX = /^(naa|na|nah|no|nope|cancel|mat karo|nahi|nahin|stop|नहीं|ना|వద్దు|வேண்டாம்|ಬೇಡ|വേണ്ട|না|नाही|ના|ਨਾਂਹ|ନା|نہیں)$/i;

function t() {
  const dict = window.SWAR_TRANSLATIONS || {};
  return dict[currentLanguage] || dict['en-IN'] || {};
}

function getLangMeta(code) {
  const list = window.SWAR_LANGUAGES || [];
  return list.find((l) => l.code === code) || list[0] || { code: 'en-IN', native: 'English / Hinglish', english: 'English', greeting: 'Hello', sample: '' };
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showToast(message) {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(6px)';
    el.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
    setTimeout(() => el.remove(), 220);
  }, 2600);
}

function showNotice(html) {
  const banner = document.getElementById('micNoticeBanner');
  banner.innerHTML = `<span>${html}</span><button class="btn btn-ghost btn-sm" type="button" onclick="this.parentElement.classList.add('hidden')">Dismiss</button>`;
  banner.classList.remove('hidden');
}

function applyStaticTranslations() {
  const tr = t();
  const meta = getLangMeta(currentLanguage);
  document.documentElement.lang = currentLanguage.split('-')[0] || 'en';

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.dataset.i18n;
    if (typeof tr[key] === 'string') el.textContent = tr[key];
  });

  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    const key = el.dataset.i18nPlaceholder;
    if (typeof tr[key] === 'string') el.placeholder = tr[key];
  });

  const chipMap = [
    ['chipMulti', tr.chipMultiLabel, tr.chipMultiText],
    ['chipRegional', tr.chipRegionalLabel, tr.chipRegionalText],
    ['chipBill', tr.chipBillLabel, tr.chipBillText],
    ['chipSafety', tr.chipSafetyLabel, tr.chipSafetyText],
    ['vendorChipRoute', tr.vendorChipRoute, tr.vendorChipRouteText],
    ['vendorChipDeliv', tr.vendorChipDeliv, tr.vendorChipDelivText],
    ['vendorChipNotHome', tr.vendorChipNotHome, tr.vendorChipNotHomeText]
  ];
  chipMap.forEach(([id, label, text]) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (label) el.textContent = label;
    if (text) el.dataset.text = text;
  });

  [
    ['ivrQuick1', tr.ivrQ1],
    ['ivrQuick2', tr.ivrQ2],
    ['ivrQuick3', tr.ivrQ3]
  ].forEach(([id, phrase]) => {
    const el = document.getElementById(id);
    if (!el || !phrase) return;
    el.textContent = `“${phrase}”`;
    el.dataset.text = phrase;
  });

  const activeChipLabel = document.getElementById('activeLangChipLabel');
  if (activeChipLabel) activeChipLabel.textContent = meta.native;

  const langSelect = document.getElementById('langSelect');
  if (langSelect) langSelect.value = currentLanguage;

  const confirmText = document.getElementById('confirmLangBtnText');
  if (confirmText) confirmText.textContent = `${tr.modalLangConfirm || 'Continue in'} ${meta.native}`;

  const ivrStatus = document.getElementById('ivrStatus');
  if (ivrStatus && !ivrActive) {
    ivrStatus.textContent = tr.ivrReady;
  }
}

async function applyLanguage(langCode, { syncServer = true, saveLocal = true } = {}) {
  const valid = getLangMeta(langCode).code;
  currentLanguage = valid;
  modalSelectedLanguage = valid;

  if (saveLocal) {
    localStorage.setItem('swardairy_lang', valid);
  }

  applyStaticTranslations();
  renderLanguageModalCards();
  renderAll();

  if (syncServer) {
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language: valid })
      });
      const data = await res.json();
      if (data?.state) {
        appState = data.state;
        renderAll();
      }
    } catch (_) {
      // Keep UI responsive even if offline
    }
  }
}

function renderLanguageModalCards() {
  const grid = document.getElementById('languageCardsGrid');
  if (!grid) return;
  const languages = window.SWAR_LANGUAGES || [];
  grid.innerHTML = languages
    .map(
      (l) => `
      <button type="button" class="lang-card ${l.code === modalSelectedLanguage ? 'selected' : ''}" data-lang-code="${escapeHtml(l.code)}">
        <span class="lang-greeting">${escapeHtml(l.greeting)}</span>
        <span class="lang-native">${escapeHtml(l.native)}</span>
        <span class="lang-english">${escapeHtml(l.english)}</span>
      </button>`
    )
    .join('');

  const selectedMeta = getLangMeta(modalSelectedLanguage);
  const preview = document.getElementById('langPreviewBar');
  if (preview) {
    preview.innerHTML = `<strong>${escapeHtml(selectedMeta.native)}:</strong> <em>“${escapeHtml(selectedMeta.sample)}”</em>`;
  }

  const tr = t();
  const confirmText = document.getElementById('confirmLangBtnText');
  if (confirmText) confirmText.textContent = `${tr.modalLangConfirm || 'Continue in'} ${selectedMeta.native}`;

  grid.querySelectorAll('.lang-card').forEach((card) => {
    card.addEventListener('click', () => {
      const chosen = card.dataset.langCode;
      applyLanguage(chosen, { syncServer: true, saveLocal: false });
    });
    card.addEventListener('dblclick', () => {
      confirmLanguageChoice();
    });
  });
}

function openLanguageModal() {
  modalSelectedLanguage = currentLanguage;
  renderLanguageModalCards();
  document.getElementById('languageModal')?.classList.remove('hidden');
}

function closeLanguageModal() {
  localStorage.removeItem('swardairy_prompt_lang');
  if (window.location.search.includes('chooseLang=')) {
    const cleanUrl = `${window.location.pathname}${window.location.hash || ''}`;
    window.history.replaceState({}, document.title, cleanUrl);
  }
  document.getElementById('languageModal')?.classList.add('hidden');
}

async function confirmLanguageChoice() {
  await applyLanguage(modalSelectedLanguage, { syncServer: true, saveLocal: true });
  closeLanguageModal();
  const meta = getLangMeta(currentLanguage);
  showToast(`${meta.greeting}! ${meta.native}`);
}

function getActiveStageElements() {
  const tr = t();
  const activeTab = document.querySelector('.tab-btn.active')?.dataset?.tab || 'customer';
  if (activeTab === 'vendor') {
    return {
      stage: document.getElementById('vendorMicStage'),
      orb: document.getElementById('vendorOrbWrap'),
      eq: document.getElementById('vendorEq'),
      stateLabel: document.getElementById('vendorVoiceState'),
      stopBtn: document.getElementById('vendorStopTtsBtn'),
      idleStateText: tr.vendorReady
    };
  }
  return {
    stage: document.getElementById('customerMicStage'),
    orb: document.getElementById('customerOrbWrap'),
    eq: document.getElementById('customerEq'),
    stateLabel: document.getElementById('customerVoiceState'),
    stopBtn: document.getElementById('customerStopTtsBtn'),
    idleStateText: tr.readyListen
  };
}

function setEqLevel(eqEl, normalizedLevel) {
  if (!eqEl) return;
  const bars = eqEl.querySelectorAll('span');
  const mid = (bars.length - 1) / 2;
  bars.forEach((bar, i) => {
    const dist = Math.abs(i - mid) / (mid || 1);
    const waveWeight = 1 - dist * 0.55;
    const jitter = 0.78 + Math.random() * 0.42;
    const px = Math.round(6 + normalizedLevel * 22 * waveWeight * jitter);
    bar.style.height = `${Math.max(6, Math.min(28, px))}px`;
  });
}

function resetStageVisuals(stageEl, orbEl, eqEl, stateEl, idleText) {
  if (stageEl) stageEl.classList.remove('is-listening', 'is-speaking');
  if (orbEl) orbEl.style.setProperty('--voice-scale', '1');
  if (eqEl) eqEl.querySelectorAll('span').forEach((b) => { b.style.height = '6px'; });
  if (stateEl && idleText) stateEl.textContent = idleText;
}

function stopSpeakingVisuals() {
  const tr = t();
  if (speakingTimer) {
    clearInterval(speakingTimer);
    speakingTimer = null;
  }
  ['customer', 'vendor'].forEach((kind) => {
    const stage = document.getElementById(`${kind}MicStage`);
    const orb = document.getElementById(`${kind}OrbWrap`);
    const eq = document.getElementById(`${kind}Eq`);
    const stateEl = document.getElementById(`${kind}VoiceState`);
    const stopBtn = document.getElementById(`${kind}StopTtsBtn`);
    if (stage?.classList.contains('is-speaking')) {
      stage.classList.remove('is-speaking');
      if (orb) orb.style.setProperty('--voice-scale', '1');
      if (eq) eq.querySelectorAll('span').forEach((b) => { b.style.height = '6px'; });
      if (stateEl) stateEl.textContent = kind === 'vendor' ? tr.vendorReady : tr.readyListen;
    }
    if (stopBtn) stopBtn.classList.add('hidden');
  });
  const ivrWave = document.getElementById('ivrWave');
  if (ivrWave && !activeRecognition) ivrWave.classList.remove('active');
}

function stopTts() {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  stopSpeakingVisuals();
}

function speakText(text) {
  const toggle = document.getElementById('ttsToggle');
  if (!toggle || !toggle.checked || !('speechSynthesis' in window) || !text) return;

  stopTts();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = currentLanguage || 'en-IN';
  utter.rate = appState?.settings?.speechRate || 1.0;

  const activeTab = document.querySelector('.tab-btn.active')?.dataset?.tab || 'customer';
  const els = getActiveStageElements();
  const tr = t();

  const startVisuals = () => {
    if (activeTab === 'ivr') {
      document.getElementById('ivrWave')?.classList.add('active');
      return;
    }
    if (els.stage) els.stage.classList.add('is-speaking');
    if (els.stateLabel) els.stateLabel.textContent = tr.speakingMsg;
    if (els.stopBtn) els.stopBtn.classList.remove('hidden');

    if (speakingTimer) clearInterval(speakingTimer);
    speakingTimer = setInterval(() => {
      const level = 0.35 + Math.random() * 0.55;
      if (els.orb) els.orb.style.setProperty('--voice-scale', (1 + level * 0.06).toFixed(3));
      setEqLevel(els.eq, level);
    }, 110);
  };

  utter.onstart = startVisuals;
  utter.onend = stopSpeakingVisuals;
  utter.onerror = stopSpeakingVisuals;

  startVisuals();
  window.speechSynthesis.speak(utter);
}

async function fetchState() {
  const res = await fetch('/api/state');
  appState = await res.json();

  const params = new URLSearchParams(window.location.search);
  const cameFromIntro = params.get('chooseLang') === '1' || localStorage.getItem('swardairy_prompt_lang') === '1';
  const savedLang = localStorage.getItem('swardairy_lang');

  if (savedLang) {
    await applyLanguage(savedLang, { syncServer: savedLang !== appState.settings.language, saveLocal: false });
  } else {
    await applyLanguage(appState.settings.language || 'en-IN', { syncServer: false, saveLocal: false });
  }

  if (cameFromIntro || !savedLang) {
    openLanguageModal();
  }
}

function getLocalizedProductName(productId, fallbackName) {
  return t().products?.[productId]?.name || fallbackName;
}

function renderAll() {
  if (!appState) return;
  const tr = t();
  const isCloudMode = appState.engineStatus.mode.includes('Hybrid');
  document.getElementById('engineBadge').textContent = isCloudMode
    ? (tr.engineCloud || appState.engineStatus.mode)
    : (tr.engineZeroKey || appState.engineStatus.mode);
  document.getElementById('keyStatusFooter').textContent =
    `Wispr: ${appState.engineStatus.optionalKeys.WISPR_API_KEY} | Gemini: ${appState.engineStatus.optionalKeys.GEMINI_API_KEY}`;
  document.getElementById('routeTimeTitle').textContent = appState.settings.routeTime || '05:30 AM';
  document.getElementById('langSelect').value = currentLanguage;
  document.getElementById('ttsToggle').checked = appState.settings.voiceReplyEnabled !== false;

  const pendingCount = appState.customers.filter((c) => c.todayStatus === 'pending').length;
  const pendingBadge = document.getElementById('vendorPendingBadge');
  if (pendingBadge) pendingBadge.textContent = `${pendingCount} ${tr.pendingWord}`;

  renderCustomerSelect();
  renderCustomerDetail();
  renderQuickCatalog();
  renderLogs();
  renderVendorPanel();
}

function renderCustomerSelect() {
  const sel = document.getElementById('customerSelect');
  sel.innerHTML = appState.customers
    .map((c) => `<option value="${escapeHtml(c.id)}" ${c.id === appState.activeCustomerId ? 'selected' : ''}>${escapeHtml(c.name)} (Flat ${escapeHtml(c.flat)})</option>`)
    .join('');

  const active = appState.customers.find((c) => c.id === appState.activeCustomerId);
  if (active) {
    const flatBadge = document.getElementById('activeFlatBadge');
    if (flatBadge) flatBadge.textContent = `Flat ${active.flat} · ${active.lane}`;
    const callerLabel = document.getElementById('ivrCallerLabel');
    if (callerLabel) callerLabel.textContent = `${active.name} · Flat ${active.flat}`;
  }
}

function renderCustomerDetail() {
  const c = appState.customers.find((x) => x.id === appState.activeCustomerId);
  if (!c) return;
  const tr = t();
  const prod = appState.products[c.dailyPlan.productId] || Object.values(appState.products)[0];
  const prodName = getLocalizedProductName(prod.id, prod.name);
  const due = Math.max(0, c.monthlyBill - c.cashPaid);
  const extrasHtml = c.extraOrders.length
    ? c.extraOrders
        .map((e) => {
          const pName = getLocalizedProductName(e.productId, appState.products[e.productId]?.name || e.productId);
          const dayTxt = tr.dayMap?.[e.day] || e.day;
          return `<span class="pill pill-blue">+${escapeHtml(e.quantity)} ${escapeHtml(pName)} (${escapeHtml(dayTxt)})</span>`;
        })
        .join(' ')
    : `<span class="check-sub">${escapeHtml(tr.noExtras)}</span>`;

  document.getElementById('customerCardDetail').innerHTML = `
    <div class="stat-grid">
      <div class="stat-box">
        <div class="stat-label">${escapeHtml(tr.statDaily)}</div>
        <div class="stat-val">${escapeHtml(c.dailyPlan.quantity)} ${escapeHtml(prod.unit)} ${escapeHtml(prodName)}</div>
      </div>
      <div class="stat-box">
        <div class="stat-label">${escapeHtml(tr.statTomorrow)}</div>
        <div class="stat-val">${c.tomorrowPaused ? `<span class="pill pill-amber">${escapeHtml(tr.statusPaused)}</span>` : `<span class="pill pill-green">${escapeHtml(tr.statusActive)}</span>`}</div>
      </div>
      <div class="stat-box">
        <div class="stat-label">${escapeHtml(tr.statBillPaid)}</div>
        <div class="stat-val mono">₹${escapeHtml(c.monthlyBill)} / ₹${escapeHtml(c.cashPaid)}</div>
      </div>
      <div class="stat-box ${due > 0 ? 'highlight' : ''}">
        <div class="stat-label">${escapeHtml(tr.statBalance)}</div>
        <div class="stat-val mono">₹${escapeHtml(due)}</div>
      </div>
    </div>
    <div class="extras-strip"><strong>${escapeHtml(tr.extrasLabel)}</strong> ${extrasHtml}</div>
  `;
}

function renderQuickCatalog() {
  const grid = document.getElementById('quickCatalogGrid');
  if (!grid || !appState?.products) return;
  const tr = t();
  grid.innerHTML = Object.values(appState.products)
    .map((p) => {
      const localProd = tr.products?.[p.id];
      const displayName = localProd?.name || p.name;
      const phrase = localProd?.phrase || `Aaj 1 ${p.name} bhejo`;
      return `
        <button type="button" class="catalog-btn" data-phrase="${escapeHtml(phrase)}">
          <strong>+1 ${escapeHtml(displayName)}</strong>
          <span>₹${escapeHtml(p.price)} / ${escapeHtml(p.unit)}</span>
        </button>`;
    })
    .join('');

  grid.querySelectorAll('.catalog-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const phrase = btn.dataset.phrase;
      document.getElementById('customerInput').value = phrase;
      sendCustomerTranscript(phrase);
    });
  });
}

function renderLogs() {
  const tr = t();
  const box = document.getElementById('customerLogs');
  const countBadge = document.getElementById('logCountBadge');
  if (countBadge) countBadge.textContent = `${appState.voiceLogs.length} ${tr.eventsWord}`;

  if (!appState.voiceLogs.length) {
    box.innerHTML = `<p class="check-sub">${escapeHtml(tr.noLogs)}</p>`;
    return;
  }
  box.innerHTML = appState.voiceLogs
    .map(
      (l) => `
      <div class="log-item ${l.status === 'retry' ? 'log-retry' : ''}">
        <div class="log-meta">
          <strong>${escapeHtml(l.speaker)} · ${escapeHtml(tr.roleMap?.[l.role] || l.role.toUpperCase())}</strong>
          <span class="mono">${escapeHtml(l.timestamp)}</span>
        </div>
        <div><em>"${escapeHtml(l.transcript)}"</em></div>
        <div class="log-reply">→ ${escapeHtml(l.reply)}</div>
      </div>`
    )
    .join('');
}

function renderVendorPanel() {
  const tr = t();
  const customers = appState.customers;
  const total = customers.length || 1;
  const delivered = customers.filter((c) => c.todayStatus === 'delivered').length;
  const pending = customers.filter((c) => c.todayStatus === 'pending').length;
  const missedOrSkipped = customers.filter((c) => c.todayStatus === 'missed' || c.todayStatus === 'skipped').length;
  const totalDue = customers.reduce((sum, c) => sum + Math.max(0, c.monthlyBill - c.cashPaid), 0);
  const progressPct = Math.round((delivered / total) * 100);

  const kpiStrip = document.getElementById('vendorKpiStrip');
  if (kpiStrip) {
    kpiStrip.innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">${escapeHtml(tr.kpiProgress)}</div>
        <div class="kpi-value mono">${delivered}/${customers.length} ${escapeHtml(tr.stopsWord)} (${progressPct}%)</div>
        <div class="kpi-progress"><div class="kpi-progress-fill" style="width:${progressPct}%"></div></div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">${escapeHtml(tr.kpiPending)}</div>
        <div class="kpi-value mono">${pending}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">${escapeHtml(tr.kpiMissed)}</div>
        <div class="kpi-value mono">${missedOrSkipped}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">${escapeHtml(tr.kpiUdhaar)}</div>
        <div class="kpi-value mono">₹${totalDue}</div>
      </div>
    `;
  }

  const laneGrid = document.getElementById('laneSummaryGrid');
  const lanes = appState.laneBreakdown || [];
  if (laneGrid) {
    laneGrid.innerHTML = lanes
      .map((l) => {
        const activeClass = vendorFilter === `lane:${l.lane}` ? 'active' : '';
        const parts = [];
        if (l.toned) parts.push(`${l.toned}L ${getLocalizedProductName('toned_milk', 'Toned')}`);
        if (l.fullCream) parts.push(`${l.fullCream}L ${getLocalizedProductName('full_cream', 'Full Cream')}`);
        if (l.extras) parts.push(`+${l.extras}`);
        return `
          <div class="lane-card ${activeClass}" data-lane-filter="lane:${escapeHtml(l.lane)}">
            <div class="lane-card-top">
              <span>${escapeHtml(l.lane)}</span>
              <span class="pill pill-blue mono">${l.deliveredCount}/${l.totalCustomers}</span>
            </div>
            <div class="lane-card-sub">${escapeHtml(parts.join(' · ') || '—')}</div>
            ${l.paused.length ? `<div class="lane-card-sub">${escapeHtml(tr.kalPausedNote)}: ${escapeHtml(l.paused.join(', '))}</div>` : ''}
          </div>`;
      })
      .join('');

    laneGrid.querySelectorAll('.lane-card').forEach((card) => {
      card.addEventListener('click', () => {
        const target = card.dataset.laneFilter;
        vendorFilter = vendorFilter === target ? 'all' : target;
        renderVendorPanel();
      });
    });
  }

  document.getElementById('routeSummaryBox').textContent = appState.routeSummary;

  const filterBox = document.getElementById('vendorFilterPills');
  if (filterBox) {
    const filterDefs = [
      { id: 'all', label: `${tr.filterAll} (${customers.length})` },
      { id: 'pending', label: `${tr.filterPending} (${pending})` },
      { id: 'delivered', label: `${tr.filterDelivered} (${delivered})` },
      { id: 'paused', label: `${tr.filterPaused} (${customers.filter((c) => c.tomorrowPaused).length})` },
      ...lanes.map((l) => ({ id: `lane:${l.lane}`, label: l.lane }))
    ];
    filterBox.innerHTML = filterDefs
      .map((f) => `<button type="button" class="filter-pill ${vendorFilter === f.id ? 'active' : ''}" data-filter="${escapeHtml(f.id)}">${escapeHtml(f.label)}</button>`)
      .join('');

    filterBox.querySelectorAll('.filter-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        vendorFilter = btn.dataset.filter;
        renderVendorPanel();
      });
    });
  }

  const query = vendorSearch.trim().toLowerCase();
  const filtered = customers.filter((c) => {
    if (vendorFilter === 'pending' && c.todayStatus !== 'pending') return false;
    if (vendorFilter === 'delivered' && c.todayStatus !== 'delivered') return false;
    if (vendorFilter === 'paused' && !c.tomorrowPaused) return false;
    if (vendorFilter.startsWith('lane:') && c.lane !== vendorFilter.slice(5)) return false;
    if (query) {
      const hay = `${c.flat} ${c.name} ${c.lane}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  const list = document.getElementById('vendorChecklist');
  if (!filtered.length) {
    list.innerHTML = '<p class="check-sub">—</p>';
    return;
  }

  list.innerHTML = filtered
    .map((c) => {
      const prod = appState.products[c.dailyPlan.productId] || Object.values(appState.products)[0];
      const prodName = getLocalizedProductName(prod.id, prod.name);
      const due = Math.max(0, c.monthlyBill - c.cashPaid);
      const badgeClass =
        c.todayStatus === 'delivered'
          ? 'pill-green'
          : c.todayStatus === 'missed' || c.todayStatus === 'skipped'
            ? 'pill-red'
            : 'pill-amber';
      const statusText = tr.statusMap?.[c.todayStatus] || c.todayStatus.toUpperCase();
      const todayExtras = c.extraOrders.filter((e) => e.day === 'today');
      const extrasNote = todayExtras.length
        ? ` · +${todayExtras.map((e) => `${e.quantity} ${getLocalizedProductName(e.productId, appState.products[e.productId]?.name || e.productId)}`).join(', ')}`
        : '';
      const flashClass = c.id === lastUpdatedCustomerId ? 'pulse-updated' : '';

      return `
        <div class="check-row ${flashClass}">
          <div>
            <strong>Flat ${escapeHtml(c.flat)} · ${escapeHtml(c.name)}</strong> <span class="check-sub">(${escapeHtml(c.lane)})</span>
            <div class="check-sub">${escapeHtml(c.dailyPlan.quantity)} ${escapeHtml(prod.unit)} ${escapeHtml(prodName)}${escapeHtml(extrasNote)} · <span class="mono">₹${escapeHtml(due)}</span> ${c.tomorrowPaused ? `· ${escapeHtml(tr.kalPausedNote)}` : ''}</div>
          </div>
          <div class="check-row-right">
            <span class="pill ${badgeClass}">${escapeHtml(statusText)}</span>
            <div class="row-actions">
              <button type="button" class="row-action-btn" data-vendor-cmd="Flat ${escapeHtml(c.flat)} delivered">${escapeHtml(tr.btnDelivered)}</button>
              <button type="button" class="row-action-btn" data-vendor-cmd="Flat ${escapeHtml(c.flat)} delivered, ${escapeHtml(prod.price)} rupees cash">+₹${escapeHtml(prod.price)}</button>
              <button type="button" class="row-action-btn" data-vendor-cmd="Flat ${escapeHtml(c.flat)} not home">${escapeHtml(tr.btnAbsent)}</button>
            </div>
          </div>
        </div>`;
    })
    .join('');

  list.querySelectorAll('.row-action-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cmd = btn.dataset.vendorCmd;
      document.getElementById('vendorInput').value = cmd;
      sendVendorTranscript(cmd);
    });
  });

  if (lastUpdatedCustomerId) {
    setTimeout(() => { lastUpdatedCustomerId = null; }, 1300);
  }
}

function buildActionDiffChips(actions = []) {
  if (!actions || !actions.length) return '';
  const tr = t();
  const chips = actions.map((a) => {
    if (a.type === 'check_bill') return `<span class="diff-chip">${escapeHtml(tr.chipBillLabel)}</span>`;
    if (a.type === 'pause') {
      const dayTxt = tr.dayMap?.[a.day] || a.day;
      return `<span class="diff-chip">⏸️ ${escapeHtml(dayTxt)} · ${escapeHtml(tr.statusPaused)}</span>`;
    }
    const prodName = getLocalizedProductName(a.productId, a.productName);
    const dayTxt = tr.dayMap?.[a.day] || a.day;
    return `<span class="diff-chip">+${escapeHtml(a.quantity)} ${escapeHtml(prodName)} (${escapeHtml(dayTxt)})</span>`;
  });
  return `<div class="action-diff-row">${chips.join('')}</div>`;
}

function showReplyBox(elementId, text, undoId, needsConfirmation, actions = []) {
  const tr = t();
  const box = document.getElementById(elementId);
  box.classList.remove('hidden', 'warn');
  if (needsConfirmation) box.classList.add('warn');

  const safeText = escapeHtml(text);
  const diffHtml = buildActionDiffChips(actions);

  box.innerHTML = `
    <div class="reply-top">
      <div><strong>${escapeHtml(tr.appName)}:</strong> ${safeText}</div>
      <div class="reply-actions" data-reply-actions></div>
    </div>
    ${diffHtml}
  `;

  const actionsContainer = box.querySelector('[data-reply-actions]');
  const replayBtn = document.createElement('button');
  replayBtn.type = 'button';
  replayBtn.className = 'btn btn-ghost btn-sm';
  replayBtn.textContent = tr.replayBtn;
  replayBtn.addEventListener('click', () => speakText(text));
  actionsContainer.appendChild(replayBtn);

  if (needsConfirmation && pendingConfirmation) {
    const confirmBtn = document.createElement('button');
    confirmBtn.type = 'button';
    confirmBtn.className = 'btn btn-primary btn-sm';
    confirmBtn.textContent = tr.confirmBtn;
    confirmBtn.addEventListener('click', () => resolveConfirmation(true));

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'btn btn-ghost btn-sm';
    cancelBtn.textContent = tr.cancelBtn;
    cancelBtn.addEventListener('click', () => resolveConfirmation(false));

    actionsContainer.appendChild(confirmBtn);
    actionsContainer.appendChild(cancelBtn);
  } else if (undoId) {
    const undoBtn = document.createElement('button');
    undoBtn.type = 'button';
    undoBtn.className = 'btn btn-ghost btn-sm';
    undoBtn.textContent = tr.undoBtn;
    undoBtn.addEventListener('click', () => undoAction(undoId, elementId));
    actionsContainer.appendChild(undoBtn);
  }
}

async function resolveConfirmation(confirmed) {
  if (!pendingConfirmation) return;
  const { mode, transcript } = pendingConfirmation;
  pendingConfirmation = null;

  if (!confirmed) {
    const cancelMsg = t().cancelBtn;
    if (mode === 'ivr') {
      appendIvrMessage('bot', cancelMsg);
    } else {
      showReplyBox('customerReplyBox', cancelMsg, null, false, []);
    }
    speakText(cancelMsg);
    showToast(cancelMsg);
    return;
  }

  if (mode === 'ivr') {
    await sendIvrTranscript(transcript, true);
  } else {
    await sendCustomerTranscript(transcript, true);
  }
}

async function undoAction(undoId, elementId) {
  const res = await fetch(`/api/undo/${encodeURIComponent(undoId)}`, { method: 'POST' });
  const data = await res.json();
  if (data.state) {
    appState = data.state;
    renderAll();
    showReplyBox(elementId, data.spokenReply, null, false, []);
    speakText(data.spokenReply);
    showToast(t().undoBtn);
  }
}

async function sendCustomerTranscript(transcript, confirmed = false) {
  const trimmed = (transcript || '').trim();
  if (!trimmed) return;

  if (!confirmed && pendingConfirmation && pendingConfirmation.mode === 'customer') {
    if (YES_CONFIRM_REGEX.test(trimmed)) {
      await resolveConfirmation(true);
      return;
    }
    if (NO_CANCEL_REGEX.test(trimmed)) {
      await resolveConfirmation(false);
      return;
    }
    pendingConfirmation = null;
  }

  const sendBtn = document.getElementById('customerSendBtn');
  if (sendBtn) sendBtn.disabled = true;

  try {
    const res = await fetch('/api/voice/customer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        transcript: trimmed,
        customerId: appState.activeCustomerId,
        confirmed,
        language: currentLanguage
      })
    });
    const data = await res.json();
    appState = data.state;

    if (data.needsConfirmation && data.pendingTranscript) {
      pendingConfirmation = { mode: 'customer', transcript: data.pendingTranscript };
    } else {
      pendingConfirmation = null;
    }

    renderAll();
    showReplyBox('customerReplyBox', data.spokenReply, data.undoId, data.needsConfirmation, data.actions || []);
    speakText(data.spokenReply);
  } finally {
    if (sendBtn) sendBtn.disabled = false;
  }
}

async function sendVendorTranscript(transcript) {
  const trimmed = (transcript || '').trim();
  if (!trimmed) return;

  const sendBtn = document.getElementById('vendorSendBtn');
  if (sendBtn) sendBtn.disabled = true;

  try {
    const res = await fetch('/api/voice/vendor', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transcript: trimmed, language: currentLanguage })
    });
    const data = await res.json();
    appState = data.state;
    if (data.updatedCustomerId) lastUpdatedCustomerId = data.updatedCustomerId;
    renderAll();
    showReplyBox('vendorReplyBox', data.spokenReply, data.undoId, false, []);
    speakText(data.spokenReply);
  } finally {
    if (sendBtn) sendBtn.disabled = false;
  }
}

function appendIvrMessage(sender, text) {
  const chat = document.getElementById('ivrTranscriptBox');
  if (!chat) return;
  const bubble = document.createElement('div');
  bubble.className = `ivr-msg ${sender === 'user' ? 'ivr-msg-user' : 'ivr-msg-bot'}`;
  bubble.textContent = text;
  chat.appendChild(bubble);
  const screen = document.getElementById('ivrScreen');
  if (screen) screen.scrollTop = screen.scrollHeight;
}

async function sendIvrTranscript(transcript, confirmed = false) {
  const trimmed = (transcript || '').trim();
  if (!trimmed) return;

  if (!confirmed) appendIvrMessage('user', trimmed);

  if (!confirmed && pendingConfirmation && pendingConfirmation.mode === 'ivr') {
    if (YES_CONFIRM_REGEX.test(trimmed)) {
      await resolveConfirmation(true);
      return;
    }
    if (NO_CANCEL_REGEX.test(trimmed)) {
      await resolveConfirmation(false);
      return;
    }
    pendingConfirmation = null;
  }

  const res = await fetch('/api/voice/customer', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      transcript: trimmed,
      customerId: appState.activeCustomerId,
      confirmed,
      language: currentLanguage
    })
  });
  const data = await res.json();
  appState = data.state;
  if (data.needsConfirmation && data.pendingTranscript) {
    pendingConfirmation = { mode: 'ivr', transcript: data.pendingTranscript };
  } else {
    pendingConfirmation = null;
  }
  renderAll();
  appendIvrMessage('bot', data.spokenReply);
  speakText(data.spokenReply);
}

function hasAnyCloudKey() {
  const k = appState?.engineStatus?.optionalKeys || {};
  return k.WISPR_API_KEY === 'configured' || k.GEMINI_API_KEY === 'configured' || k.OPENAI_API_KEY === 'configured';
}

async function startAudioRecorderCapture(opts) {
  const { buttonEl, labelEl, stageEl, orbEl, eqEl, stateEl, liveEl, idleText, idleStateText, onTranscript } = opts;

  if (activeRecorder && activeRecorder.state === 'recording') {
    activeRecorder.stop();
    return;
  }
  try {
    activeStream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (err) {
    showNotice('Microphone permission denied or no mic found. Allow mic access in browser settings or use Quick Voice Tests.');
    return;
  }

  stopTts();
  const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const source = audioCtx.createMediaStreamSource(activeStream);
  const analyser = audioCtx.createAnalyser();
  analyser.fftSize = 256;
  source.connect(analyser);
  const dataArray = new Uint8Array(analyser.frequencyBinCount);

  if (stageEl) stageEl.classList.add('is-listening');
  if (stateEl) stateEl.textContent = t().listeningMsg;
  if (liveEl) {
    liveEl.textContent = t().listeningMsg;
    liveEl.classList.remove('hidden');
  }

  const updateMeter = () => {
    analyser.getByteFrequencyData(dataArray);
    const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
    const norm = Math.min(1, avg / 65);
    if (orbEl) orbEl.style.setProperty('--voice-scale', (1 + norm * 0.14).toFixed(3));
    setEqLevel(eqEl, norm);
    meterRaf = requestAnimationFrame(updateMeter);
  };
  updateMeter();

  const chunks = [];
  activeRecorder = new MediaRecorder(activeStream);
  buttonEl.classList.add('listening');
  labelEl.textContent = 'Recording… Tap to Stop';

  activeRecorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  activeRecorder.onstop = async () => {
    if (meterRaf) cancelAnimationFrame(meterRaf);
    meterRaf = null;
    activeStream.getTracks().forEach((t) => t.stop());
    audioCtx.close();
    buttonEl.classList.remove('listening');
    buttonEl.classList.add('processing');
    labelEl.textContent = 'Transcribing…';

    const blob = new Blob(chunks, { type: activeRecorder.mimeType || 'audio/webm' });
    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64 = String(reader.result).split(',')[1];
      const res = await fetch('/api/voice/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: base64,
          mimeType: blob.type || 'audio/webm',
          language: currentLanguage
        })
      });
      const data = await res.json();
      buttonEl.classList.remove('processing');
      labelEl.textContent = idleText;
      resetStageVisuals(stageEl, orbEl, eqEl, stateEl, idleStateText);
      if (liveEl) liveEl.classList.add('hidden');
      if (data.ok && data.transcript) {
        onTranscript(data.transcript);
      } else {
        showNotice(data.message || 'Could not transcribe audio.');
      }
    };
    reader.readAsDataURL(blob);
  };

  activeRecorder.start();
}

function startMicCapture(opts) {
  const { buttonEl, labelEl, stageEl, orbEl, eqEl, stateEl, liveEl, idleText, idleStateText, onTranscript } = opts;

  if (hasAnyCloudKey() && appState?.settings?.providerMode !== 'local') {
    startAudioRecorderCapture(opts);
    return;
  }

  if (!SpeechRecognition) {
    showNotice('Web Speech API is unavailable in this browser. Open <strong>http://localhost:3000</strong> in Chrome/Edge, or add a Gemini/OpenAI/Wispr key in ⚙️ Settings.');
    return;
  }

  if (activeRecognition) {
    activeRecognition.stop();
    return;
  }

  stopTts();
  const recognition = new SpeechRecognition();
  activeRecognition = recognition;
  recognition.lang = currentLanguage || 'en-IN';
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  let finalTranscript = '';
  let speechPulseTimer = null;

  buttonEl.classList.add('listening');
  labelEl.textContent = '…';
  if (stageEl) stageEl.classList.add('is-listening');
  if (stateEl) stateEl.textContent = t().listeningMsg;
  if (liveEl) {
    liveEl.textContent = t().listeningMsg;
    liveEl.classList.remove('hidden');
  }
  document.getElementById('ivrWave')?.classList.add('active');

  speechPulseTimer = setInterval(() => {
    const level = 0.25 + Math.random() * 0.55;
    if (orbEl) orbEl.style.setProperty('--voice-scale', (1 + level * 0.1).toFixed(3));
    setEqLevel(eqEl, level);
  }, 120);

  recognition.onresult = (event) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const text = event.results[i][0].transcript;
      if (event.results[i].isFinal) finalTranscript += text + ' ';
      else interim += text;
    }
    const display = (finalTranscript + interim).trim();
    if (liveEl && display) liveEl.textContent = `“${display}”`;
    if (orbEl) orbEl.style.setProperty('--voice-scale', '1.1');
  };

  recognition.onerror = (event) => {
    if (event.error === 'network') {
      showNotice(
        '<strong>Why "mic error: network" happened:</strong> Embedded preview browsers block Google\'s Web Speech server. ' +
        'Open <strong>http://localhost:3000</strong> directly in <strong>Google Chrome / Edge</strong>, OR add a <strong>Gemini / OpenAI / Wispr key</strong> in ⚙️ Settings!'
      );
    } else if (event.error !== 'aborted') {
      showNotice(`Mic error (${escapeHtml(event.error)}). Check mic permissions or use Quick Voice Tests.`);
    }
  };

  recognition.onend = () => {
    activeRecognition = null;
    if (speechPulseTimer) clearInterval(speechPulseTimer);
    buttonEl.classList.remove('listening');
    labelEl.textContent = idleText;
    resetStageVisuals(stageEl, orbEl, eqEl, stateEl, idleStateText);
    document.getElementById('ivrWave')?.classList.remove('active');

    const cleaned = finalTranscript.trim();
    if (cleaned) {
      if (liveEl) liveEl.textContent = `“${cleaned}”`;
      onTranscript(cleaned);
    } else if (liveEl) {
      liveEl.classList.add('hidden');
    }
  };

  recognition.start();
}

// Language Modal Events
document.getElementById('openLangModalBtn')?.addEventListener('click', openLanguageModal);
document.getElementById('closeLangModalBtn')?.addEventListener('click', confirmLanguageChoice);
document.getElementById('confirmLangBtn')?.addEventListener('click', confirmLanguageChoice);
document.getElementById('languageModal')?.addEventListener('click', (e) => {
  if (e.target.id === 'languageModal') confirmLanguageChoice();
});

// Settings Modal
function openSettings(focusNewCustomer = false) {
  if (!appState) return;
  document.getElementById('setProviderMode').value = appState.settings.providerMode;
  document.getElementById('setConfirmThreshold').value = appState.settings.confirmThreshold;
  document.getElementById('setSpeechRate').value = appState.settings.speechRate;
  document.getElementById('rateVal').textContent = appState.settings.speechRate;
  document.getElementById('setRouteTime').value = appState.settings.routeTime;

  const grid = document.getElementById('priceInputsGrid');
  grid.innerHTML = Object.values(appState.products)
    .map(
      (p) => `
      <label>
        <span>${escapeHtml(getLocalizedProductName(p.id, p.name))} (₹ / ${escapeHtml(p.unit)})</span>
        <input type="number" class="price-input" data-pid="${escapeHtml(p.id)}" value="${escapeHtml(p.price)}" min="1" />
      </label>`
    )
    .join('');

  document.getElementById('settingsModal').classList.remove('hidden');
  if (focusNewCustomer) {
    setTimeout(() => document.getElementById('newCustName')?.focus(), 50);
  }
}

function closeSettings() {
  document.getElementById('settingsModal').classList.add('hidden');
}

document.getElementById('openSettingsBtn').addEventListener('click', () => openSettings(false));
document.getElementById('openAddCustomerBtn')?.addEventListener('click', () => openSettings(true));
document.getElementById('closeSettingsBtn').addEventListener('click', closeSettings);
document.getElementById('settingsModal').addEventListener('click', (e) => {
  if (e.target.id === 'settingsModal') closeSettings();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeSettings();
    if (!document.getElementById('languageModal')?.classList.contains('hidden')) {
      confirmLanguageChoice();
    }
  }
});
document.getElementById('setSpeechRate').addEventListener('input', (e) => {
  document.getElementById('rateVal').textContent = e.target.value;
});

document.getElementById('saveSettingsBtn').addEventListener('click', async () => {
  const prices = {};
  document.querySelectorAll('.price-input').forEach((inp) => {
    prices[inp.dataset.pid] = Number(inp.value);
  });

  const runtimeKeys = {};
  const w = document.getElementById('setWisprKey').value.trim();
  const g = document.getElementById('setGeminiKey').value.trim();
  const o = document.getElementById('setOpenaiKey').value.trim();
  if (w) runtimeKeys.WISPR_API_KEY = w;
  if (g) runtimeKeys.GEMINI_API_KEY = g;
  if (o) runtimeKeys.OPENAI_API_KEY = o;

  const res = await fetch('/api/settings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      language: currentLanguage,
      providerMode: document.getElementById('setProviderMode').value,
      confirmThreshold: Number(document.getElementById('setConfirmThreshold').value),
      speechRate: Number(document.getElementById('setSpeechRate').value),
      routeTime: document.getElementById('setRouteTime').value,
      voiceReplyEnabled: document.getElementById('ttsToggle').checked,
      runtimeKeys,
      prices
    })
  });
  const data = await res.json();
  appState = data.state;
  renderAll();
  closeSettings();
  showToast(t().saveSettings);
});

document.getElementById('addCustBtn').addEventListener('click', async () => {
  const name = document.getElementById('newCustName').value.trim();
  const flat = document.getElementById('newCustFlat').value.trim();
  const lane = document.getElementById('newCustLane').value.trim() || 'Lane 1';
  if (!name || !flat) {
    showToast('Enter both Customer Name and Flat No');
    return;
  }
  const res = await fetch('/api/customers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, flat, lane })
  });
  const data = await res.json();
  if (data.ok) {
    appState = data.state;
    document.getElementById('newCustName').value = '';
    document.getElementById('newCustFlat').value = '';
    document.getElementById('newCustLane').value = '';
    renderAll();
    showToast(`+ ${name} (Flat ${flat})`);
  }
});

// Tab switching
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => {
      b.classList.remove('active');
      b.setAttribute('aria-selected', 'false');
    });
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
    btn.classList.add('active');
    btn.setAttribute('aria-selected', 'true');
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
  });
});

document.getElementById('langSelect').addEventListener('change', async (e) => {
  await applyLanguage(e.target.value, { syncServer: true, saveLocal: true });
  const meta = getLangMeta(e.target.value);
  showToast(`${meta.greeting}! ${meta.native}`);
});

document.getElementById('customerSelect').addEventListener('change', async (e) => {
  pendingConfirmation = null;
  const res = await fetch('/api/customer/select', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ customerId: e.target.value })
  });
  appState = await res.json();
  renderAll();
});

document.getElementById('customerStopTtsBtn')?.addEventListener('click', stopTts);
document.getElementById('vendorStopTtsBtn')?.addEventListener('click', stopTts);

document.getElementById('customerMicBtn').addEventListener('click', () => {
  const tr = t();
  startMicCapture({
    buttonEl: document.getElementById('customerMicBtn'),
    labelEl: document.getElementById('customerMicLabel'),
    stageEl: document.getElementById('customerMicStage'),
    orbEl: document.getElementById('customerOrbWrap'),
    eqEl: document.getElementById('customerEq'),
    stateEl: document.getElementById('customerVoiceState'),
    liveEl: document.getElementById('customerLiveTranscript'),
    idleText: tr.tapSpeak,
    idleStateText: tr.readyListen,
    onTranscript: (text) => {
      document.getElementById('customerInput').value = text;
      sendCustomerTranscript(text);
    }
  });
});

document.getElementById('customerSendBtn').addEventListener('click', () => {
  const input = document.getElementById('customerInput');
  sendCustomerTranscript(input.value);
});
document.getElementById('customerInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    sendCustomerTranscript(e.target.value);
  }
});

document.getElementById('vendorMicBtn').addEventListener('click', () => {
  const tr = t();
  startMicCapture({
    buttonEl: document.getElementById('vendorMicBtn'),
    labelEl: document.getElementById('vendorMicLabel'),
    stageEl: document.getElementById('vendorMicStage'),
    orbEl: document.getElementById('vendorOrbWrap'),
    eqEl: document.getElementById('vendorEq'),
    stateEl: document.getElementById('vendorVoiceState'),
    liveEl: document.getElementById('vendorLiveTranscript'),
    idleText: tr.vendorMicBtn,
    idleStateText: tr.vendorReady,
    onTranscript: (text) => {
      document.getElementById('vendorInput').value = text;
      sendVendorTranscript(text);
    }
  });
});

document.getElementById('vendorSendBtn').addEventListener('click', () => {
  const input = document.getElementById('vendorInput');
  sendVendorTranscript(input.value);
});
document.getElementById('vendorInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    sendVendorTranscript(e.target.value);
  }
});

document.getElementById('vendorSearchInput')?.addEventListener('input', (e) => {
  vendorSearch = e.target.value;
  renderVendorPanel();
});

document.getElementById('readRouteBtn').addEventListener('click', () => {
  sendVendorTranscript('Aaj ka route sunao');
});

document.querySelectorAll('.chip').forEach((chip) => {
  chip.addEventListener('click', async () => {
    const target = chip.dataset.target;
    const text = chip.dataset.text;
    if (target === 'customer') {
      document.getElementById('customerInput').value = text;
      await sendCustomerTranscript(text);
    } else if (target === 'vendor') {
      document.getElementById('vendorInput').value = text;
      await sendVendorTranscript(text);
    } else if (target === 'ivr') {
      if (!ivrActive) document.getElementById('ivrCallBtn').click();
      await sendIvrTranscript(text);
    }
  });
});

// IVR Call Simulator
function startIvrTimer() {
  stopIvrTimer();
  ivrSeconds = 0;
  const timerEl = document.getElementById('ivrTimer');
  if (timerEl) timerEl.textContent = '00:00';
  ivrTimerInterval = setInterval(() => {
    ivrSeconds += 1;
    const m = String(Math.floor(ivrSeconds / 60)).padStart(2, '0');
    const s = String(ivrSeconds % 60).padStart(2, '0');
    if (timerEl) timerEl.textContent = `${m}:${s}`;
  }, 1000);
}

function stopIvrTimer() {
  if (ivrTimerInterval) {
    clearInterval(ivrTimerInterval);
    ivrTimerInterval = null;
  }
}

document.getElementById('ivrCallBtn').addEventListener('click', () => {
  const tr = t();
  ivrActive = true;
  startIvrTimer();
  document.getElementById('ivrStatus').textContent = tr.ivrConnected;
  document.getElementById('ivrCallBtn').classList.add('hidden');
  document.getElementById('ivrSpeakBtn').classList.remove('hidden');
  document.getElementById('ivrEndBtn').classList.remove('hidden');
  const chat = document.getElementById('ivrTranscriptBox');
  if (chat) chat.innerHTML = '';
  const greeting = tr.ivrGreeting;
  appendIvrMessage('bot', greeting);
  speakText(greeting);
});

document.getElementById('ivrSpeakBtn').addEventListener('click', () => {
  startMicCapture({
    buttonEl: document.getElementById('ivrSpeakBtn'),
    labelEl: document.getElementById('ivrSpeakBtn'),
    stageEl: null,
    orbEl: null,
    eqEl: null,
    stateEl: null,
    liveEl: null,
    idleText: t().ivrSpeakBtn,
    idleStateText: '',
    onTranscript: (text) => sendIvrTranscript(text)
  });
});

document.getElementById('ivrEndBtn').addEventListener('click', () => {
  ivrActive = false;
  pendingConfirmation = null;
  stopIvrTimer();
  stopTts();
  document.getElementById('ivrStatus').textContent = t().ivrEnded;
  document.getElementById('ivrCallBtn').classList.remove('hidden');
  document.getElementById('ivrSpeakBtn').classList.add('hidden');
  document.getElementById('ivrEndBtn').classList.add('hidden');
});

document.getElementById('resetBtn').addEventListener('click', async () => {
  pendingConfirmation = null;
  vendorFilter = 'all';
  vendorSearch = '';
  const searchEl = document.getElementById('vendorSearchInput');
  if (searchEl) searchEl.value = '';
  const res = await fetch('/api/reset', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ language: currentLanguage })
  });
  const data = await res.json();
  appState = data.state;
  document.getElementById('customerInput').value = '';
  document.getElementById('vendorInput').value = '';
  document.getElementById('customerReplyBox').classList.add('hidden');
  document.getElementById('vendorReplyBox').classList.add('hidden');
  document.getElementById('customerLiveTranscript')?.classList.add('hidden');
  document.getElementById('vendorLiveTranscript')?.classList.add('hidden');
  renderAll();
  showToast(t().resetBtn);
});

fetchState();
