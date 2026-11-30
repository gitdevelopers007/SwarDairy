let appState = null;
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

const YES_CONFIRM_REGEX = /^(haan|ha|han|yes|yeah|yep|ok|okay|confirm|karo|theek|thik|sahi|ji|sure|हाँ|हां|जी|అవును|ஆமா|ஆமாம்)$/i;
const NO_CANCEL_REGEX = /^(naa|na|nah|no|nope|cancel|mat karo|nahi|nahin|stop|नहीं|ना|వద్దు|வேண்டாம்)$/i;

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

function getActiveStageElements() {
  const activeTab = document.querySelector('.tab-btn.active')?.dataset?.tab || 'customer';
  if (activeTab === 'vendor') {
    return {
      stage: document.getElementById('vendorMicStage'),
      orb: document.getElementById('vendorOrbWrap'),
      eq: document.getElementById('vendorEq'),
      stateLabel: document.getElementById('vendorVoiceState'),
      stopBtn: document.getElementById('vendorStopTtsBtn'),
      idleStateText: 'Ready for route update'
    };
  }
  return {
    stage: document.getElementById('customerMicStage'),
    orb: document.getElementById('customerOrbWrap'),
    eq: document.getElementById('customerEq'),
    stateLabel: document.getElementById('customerVoiceState'),
    stopBtn: document.getElementById('customerStopTtsBtn'),
    idleStateText: 'Ready to listen'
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
      if (stateEl) stateEl.textContent = kind === 'vendor' ? 'Ready for route update' : 'Ready to listen';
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
  const langSelect = document.getElementById('langSelect');
  utter.lang = langSelect ? langSelect.value : 'en-IN';
  utter.rate = appState?.settings?.speechRate || 1.0;

  const activeTab = document.querySelector('.tab-btn.active')?.dataset?.tab || 'customer';
  const els = getActiveStageElements();

  const startVisuals = () => {
    if (activeTab === 'ivr') {
      document.getElementById('ivrWave')?.classList.add('active');
      return;
    }
    if (els.stage) els.stage.classList.add('is-speaking');
    if (els.stateLabel) els.stateLabel.textContent = 'Speaking reply…';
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
  renderAll();
}

function renderAll() {
  if (!appState) return;
  document.getElementById('engineBadge').textContent = appState.engineStatus.mode;
  document.getElementById('keyStatusFooter').textContent =
    `Wispr: ${appState.engineStatus.optionalKeys.WISPR_API_KEY} | Gemini: ${appState.engineStatus.optionalKeys.GEMINI_API_KEY}`;
  document.getElementById('routeTimeTitle').textContent = appState.settings.routeTime || '05:30 AM';
  document.getElementById('langSelect').value = appState.settings.language || 'en-IN';
  document.getElementById('ttsToggle').checked = appState.settings.voiceReplyEnabled !== false;

  const pendingCount = appState.customers.filter((c) => c.todayStatus === 'pending').length;
  const pendingBadge = document.getElementById('vendorPendingBadge');
  if (pendingBadge) pendingBadge.textContent = `${pendingCount} pending`;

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
  const prod = appState.products[c.dailyPlan.productId] || Object.values(appState.products)[0];
  const due = Math.max(0, c.monthlyBill - c.cashPaid);
  const extrasHtml = c.extraOrders.length
    ? c.extraOrders
        .map((e) => {
          const pName = appState.products[e.productId]?.name || e.productId;
          return `<span class="pill pill-blue">+${escapeHtml(e.quantity)} ${escapeHtml(pName)} (${escapeHtml(e.day)})</span>`;
        })
        .join(' ')
    : '<span class="check-sub">No one-off extras scheduled</span>';

  document.getElementById('customerCardDetail').innerHTML = `
    <div class="stat-grid">
      <div class="stat-box">
        <div class="stat-label">Daily Subscription</div>
        <div class="stat-val">${escapeHtml(c.dailyPlan.quantity)} ${escapeHtml(prod.unit)} ${escapeHtml(prod.name)}</div>
      </div>
      <div class="stat-box">
        <div class="stat-label">Tomorrow Morning</div>
        <div class="stat-val">${c.tomorrowPaused ? '<span class="pill pill-amber">⏸️ PAUSED</span>' : '<span class="pill pill-green">✓ ACTIVE</span>'}</div>
      </div>
      <div class="stat-box">
        <div class="stat-label">Monthly Bill / Paid</div>
        <div class="stat-val mono">₹${escapeHtml(c.monthlyBill)} / ₹${escapeHtml(c.cashPaid)}</div>
      </div>
      <div class="stat-box ${due > 0 ? 'highlight' : ''}">
        <div class="stat-label">Balance Due (Udhaar)</div>
        <div class="stat-val mono">₹${escapeHtml(due)}</div>
      </div>
    </div>
    <div class="extras-strip"><strong>Extras:</strong> ${extrasHtml}</div>
  `;
}

function renderQuickCatalog() {
  const grid = document.getElementById('quickCatalogGrid');
  if (!grid || !appState?.products) return;
  const quickPhrases = {
    toned_milk: 'Aaj 1 liter toned milk bhejo',
    full_cream: 'Aaj 1 liter full cream bhejo',
    curd: 'Aaj 1 packet dahi bhejo',
    buttermilk: 'Aaj 1 packet chaas bhejo',
    paneer: 'Aaj 1 packet paneer bhejo'
  };
  grid.innerHTML = Object.values(appState.products)
    .map(
      (p) => `
      <button type="button" class="catalog-btn" data-phrase="${escapeHtml(quickPhrases[p.id] || `Aaj 1 ${p.name} bhejo`)}">
        <strong>+1 ${escapeHtml(p.name)}</strong>
        <span>₹${escapeHtml(p.price)} / ${escapeHtml(p.unit)}</span>
      </button>`
    )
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
  const box = document.getElementById('customerLogs');
  const countBadge = document.getElementById('logCountBadge');
  if (countBadge) countBadge.textContent = `${appState.voiceLogs.length} events`;

  if (!appState.voiceLogs.length) {
    box.innerHTML = '<p class="check-sub">No voice commands yet. Tap the mic, click a quick test, or tap a dairy item!</p>';
    return;
  }
  box.innerHTML = appState.voiceLogs
    .map(
      (l) => `
      <div class="log-item ${l.status === 'retry' ? 'log-retry' : ''}">
        <div class="log-meta">
          <strong>${escapeHtml(l.speaker)} · ${escapeHtml(l.role.toUpperCase())}</strong>
          <span class="mono">${escapeHtml(l.timestamp)}</span>
        </div>
        <div><em>"${escapeHtml(l.transcript)}"</em></div>
        <div class="log-reply">→ ${escapeHtml(l.reply)}</div>
      </div>`
    )
    .join('');
}

function renderVendorPanel() {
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
        <div class="kpi-label">Route Progress</div>
        <div class="kpi-value mono">${delivered}/${customers.length} stops (${progressPct}%)</div>
        <div class="kpi-progress"><div class="kpi-progress-fill" style="width:${progressPct}%"></div></div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Pending Deliveries</div>
        <div class="kpi-value mono">${pending}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Not Home / Skipped</div>
        <div class="kpi-value mono">${missedOrSkipped}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Total Udhaar Due</div>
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
        if (l.toned) parts.push(`${l.toned}L Toned`);
        if (l.fullCream) parts.push(`${l.fullCream}L Gold`);
        if (l.extras) parts.push(`+${l.extras} extras`);
        return `
          <div class="lane-card ${activeClass}" data-lane-filter="lane:${escapeHtml(l.lane)}">
            <div class="lane-card-top">
              <span>${escapeHtml(l.lane)}</span>
              <span class="pill pill-blue mono">${l.deliveredCount}/${l.totalCustomers}</span>
            </div>
            <div class="lane-card-sub">${escapeHtml(parts.join(' · ') || 'No deliveries today')}</div>
            ${l.paused.length ? `<div class="lane-card-sub">⏸️ Kal paused: ${escapeHtml(l.paused.join(', '))}</div>` : ''}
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
      { id: 'all', label: `All (${customers.length})` },
      { id: 'pending', label: `Pending (${pending})` },
      { id: 'delivered', label: `Delivered (${delivered})` },
      { id: 'paused', label: `Kal Paused (${customers.filter((c) => c.tomorrowPaused).length})` },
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
    list.innerHTML = '<p class="check-sub">No flats match this filter. Clear search or pick "All".</p>';
    return;
  }

  list.innerHTML = filtered
    .map((c) => {
      const prod = appState.products[c.dailyPlan.productId] || Object.values(appState.products)[0];
      const due = Math.max(0, c.monthlyBill - c.cashPaid);
      const badgeClass =
        c.todayStatus === 'delivered'
          ? 'pill-green'
          : c.todayStatus === 'missed' || c.todayStatus === 'skipped'
            ? 'pill-red'
            : 'pill-amber';
      const todayExtras = c.extraOrders.filter((e) => e.day === 'today');
      const extrasNote = todayExtras.length
        ? ` · +${todayExtras.map((e) => `${e.quantity} ${appState.products[e.productId]?.name || e.productId}`).join(', ')}`
        : '';
      const flashClass = c.id === lastUpdatedCustomerId ? 'pulse-updated' : '';

      return `
        <div class="check-row ${flashClass}">
          <div>
            <strong>Flat ${escapeHtml(c.flat)} · ${escapeHtml(c.name)}</strong> <span class="check-sub">(${escapeHtml(c.lane)})</span>
            <div class="check-sub">${escapeHtml(c.dailyPlan.quantity)} ${escapeHtml(prod.unit)} ${escapeHtml(prod.name)}${escapeHtml(extrasNote)} · Udhaar: <span class="mono">₹${escapeHtml(due)}</span> ${c.tomorrowPaused ? '· ⏸️ Kal Paused' : ''}</div>
          </div>
          <div class="check-row-right">
            <span class="pill ${badgeClass}">${escapeHtml(c.todayStatus.toUpperCase())}</span>
            <div class="row-actions">
              <button type="button" class="row-action-btn" data-vendor-cmd="Flat ${escapeHtml(c.flat)} delivered">✓ Delivered</button>
              <button type="button" class="row-action-btn" data-vendor-cmd="Flat ${escapeHtml(c.flat)} delivered, ${escapeHtml(prod.price)} rupees cash">+₹${escapeHtml(prod.price)}</button>
              <button type="button" class="row-action-btn" data-vendor-cmd="Flat ${escapeHtml(c.flat)} not home">✕ Absent</button>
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
  const chips = actions.map((a) => {
    if (a.type === 'check_bill') return '<span class="diff-chip">💰 Bill Checked</span>';
    if (a.type === 'pause') return `<span class="diff-chip">⏸️ ${escapeHtml(a.day === 'today' ? 'Today' : 'Tomorrow')} Paused</span>`;
    return `<span class="diff-chip">+${escapeHtml(a.quantity)} ${escapeHtml(a.productName)} (${escapeHtml(a.day)})</span>`;
  });
  return `<div class="action-diff-row">${chips.join('')}</div>`;
}

function showReplyBox(elementId, text, undoId, needsConfirmation, actions = []) {
  const box = document.getElementById(elementId);
  box.classList.remove('hidden', 'warn');
  if (needsConfirmation) box.classList.add('warn');

  const safeText = escapeHtml(text);
  const diffHtml = buildActionDiffChips(actions);

  box.innerHTML = `
    <div class="reply-top">
      <div><strong>SwarDairy:</strong> ${safeText}</div>
      <div class="reply-actions" data-reply-actions></div>
    </div>
    ${diffHtml}
  `;

  const actionsContainer = box.querySelector('[data-reply-actions]');
  const replayBtn = document.createElement('button');
  replayBtn.type = 'button';
  replayBtn.className = 'btn btn-ghost btn-sm';
  replayBtn.textContent = '🔊 Replay';
  replayBtn.addEventListener('click', () => speakText(text));
  actionsContainer.appendChild(replayBtn);

  if (needsConfirmation && pendingConfirmation) {
    const confirmBtn = document.createElement('button');
    confirmBtn.type = 'button';
    confirmBtn.className = 'btn btn-primary btn-sm';
    confirmBtn.textContent = '✓ Haan, Confirm';
    confirmBtn.addEventListener('click', () => resolveConfirmation(true));

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'btn btn-ghost btn-sm';
    cancelBtn.textContent = '✕ Naa, Cancel';
    cancelBtn.addEventListener('click', () => resolveConfirmation(false));

    actionsContainer.appendChild(confirmBtn);
    actionsContainer.appendChild(cancelBtn);
  } else if (undoId) {
    const undoBtn = document.createElement('button');
    undoBtn.type = 'button';
    undoBtn.className = 'btn btn-ghost btn-sm';
    undoBtn.textContent = '↩ Undo';
    undoBtn.addEventListener('click', () => undoAction(undoId, elementId));
    actionsContainer.appendChild(undoBtn);
  }
}

async function resolveConfirmation(confirmed) {
  if (!pendingConfirmation) return;
  const { mode, transcript } = pendingConfirmation;
  pendingConfirmation = null;

  if (!confirmed) {
    const cancelMsg = 'Theek hai, bada order cancel kar diya gaya hai.';
    if (mode === 'ivr') {
      appendIvrMessage('bot', cancelMsg);
    } else {
      showReplyBox('customerReplyBox', cancelMsg, null, false, []);
    }
    speakText(cancelMsg);
    showToast('Large order cancelled');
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
    showToast('Last action undone');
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
        confirmed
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
      body: JSON.stringify({ transcript: trimmed })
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
      confirmed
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
  if (stateEl) stateEl.textContent = 'Listening… tap button to stop';
  if (liveEl) {
    liveEl.textContent = 'Listening to microphone audio…';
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
    if (stateEl) stateEl.textContent = 'Transcribing audio…';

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
          language: document.getElementById('langSelect').value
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
  recognition.lang = document.getElementById('langSelect').value || 'en-IN';
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  let finalTranscript = '';
  let speechPulseTimer = null;

  buttonEl.classList.add('listening');
  labelEl.textContent = 'Listening… Speak';
  if (stageEl) stageEl.classList.add('is-listening');
  if (stateEl) stateEl.textContent = 'Listening… speak naturally';
  if (liveEl) {
    liveEl.textContent = 'Listening…';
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
      if (liveEl) liveEl.textContent = `Heard: “${cleaned}”`;
      onTranscript(cleaned);
    } else if (liveEl) {
      liveEl.classList.add('hidden');
    }
  };

  recognition.start();
}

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
        <span>${escapeHtml(p.name)} (₹ / ${escapeHtml(p.unit)})</span>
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
  if (e.key === 'Escape') closeSettings();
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
      language: document.getElementById('langSelect').value,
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
  showToast('Settings updated');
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
    showToast(`Added ${name} (Flat ${flat})`);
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
  await fetch('/api/settings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ language: e.target.value })
  });
  showToast(`Language set to ${e.target.value}`);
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
  startMicCapture({
    buttonEl: document.getElementById('customerMicBtn'),
    labelEl: document.getElementById('customerMicLabel'),
    stageEl: document.getElementById('customerMicStage'),
    orbEl: document.getElementById('customerOrbWrap'),
    eqEl: document.getElementById('customerEq'),
    stateEl: document.getElementById('customerVoiceState'),
    liveEl: document.getElementById('customerLiveTranscript'),
    idleText: 'Tap & Speak',
    idleStateText: 'Ready to listen',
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
  startMicCapture({
    buttonEl: document.getElementById('vendorMicBtn'),
    labelEl: document.getElementById('vendorMicLabel'),
    stageEl: document.getElementById('vendorMicStage'),
    orbEl: document.getElementById('vendorOrbWrap'),
    eqEl: document.getElementById('vendorEq'),
    stateEl: document.getElementById('vendorVoiceState'),
    liveEl: document.getElementById('vendorLiveTranscript'),
    idleText: 'Vendor Voice Update',
    idleStateText: 'Ready for route update',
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
  ivrActive = true;
  startIvrTimer();
  document.getElementById('ivrStatus').textContent = 'Connected · 1800-SWAR-MILK';
  document.getElementById('ivrCallBtn').classList.add('hidden');
  document.getElementById('ivrSpeakBtn').classList.remove('hidden');
  document.getElementById('ivrEndBtn').classList.remove('hidden');
  const chat = document.getElementById('ivrTranscriptBox');
  if (chat) chat.innerHTML = '';
  const greeting = 'SwarDairy mein aapka swagat hai. Aaj ya kal ke doodh ke liye apna order boliye.';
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
    idleText: '🎙️ Speak Order',
    idleStateText: '',
    onTranscript: (text) => sendIvrTranscript(text)
  });
});

document.getElementById('ivrEndBtn').addEventListener('click', () => {
  ivrActive = false;
  pendingConfirmation = null;
  stopIvrTimer();
  stopTts();
  document.getElementById('ivrStatus').textContent = 'Call ended';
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
  const res = await fetch('/api/reset', { method: 'POST' });
  const data = await res.json();
  appState = data.state;
  document.getElementById('customerInput').value = '';
  document.getElementById('vendorInput').value = '';
  document.getElementById('customerReplyBox').classList.add('hidden');
  document.getElementById('vendorReplyBox').classList.add('hidden');
  document.getElementById('customerLiveTranscript')?.classList.add('hidden');
  document.getElementById('vendorLiveTranscript')?.classList.add('hidden');
  renderAll();
  showToast('Demo state reset');
});

fetchState();
