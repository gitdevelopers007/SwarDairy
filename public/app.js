let appState = null;
let ivrActive = false;
let activeRecorder = null;
let activeStream = null;
let meterRaf = null;

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

function showNotice(html) {
  const banner = document.getElementById('micNoticeBanner');
  banner.innerHTML = `<span>${html}</span><button class="btn btn-ghost" onclick="this.parentElement.classList.add('hidden')">Dismiss</button>`;
  banner.classList.remove('hidden');
}

function speakText(text) {
  const toggle = document.getElementById('ttsToggle');
  if (!toggle || !toggle.checked || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  const langSelect = document.getElementById('langSelect');
  utter.lang = langSelect ? langSelect.value : 'en-IN';
  utter.rate = appState?.settings?.speechRate || 1.0;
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

  renderCustomerSelect();
  renderCustomerDetail();
  renderLogs();
  renderVendorPanel();
}

function renderCustomerSelect() {
  const sel = document.getElementById('customerSelect');
  sel.innerHTML = appState.customers
    .map((c) => `<option value="${c.id}" ${c.id === appState.activeCustomerId ? 'selected' : ''}>${c.name} (Flat ${c.flat})</option>`)
    .join('');
}

function renderCustomerDetail() {
  const c = appState.customers.find((x) => x.id === appState.activeCustomerId);
  if (!c) return;
  const prod = appState.products[c.dailyPlan.productId];
  const due = Math.max(0, c.monthlyBill - c.cashPaid);
  const extrasHtml = c.extraOrders.length
    ? c.extraOrders.map((e) => `<span class="pill pill-green">+${e.quantity} ${appState.products[e.productId]?.name || e.productId} (${e.day})</span>`).join(' ')
    : '<span class="check-sub">No one-off extras</span>';

  document.getElementById('customerCardDetail').innerHTML = `
    <div class="stat-grid">
      <div class="stat-box">
        <div class="stat-label">Daily Subscription</div>
        <div class="stat-val">${c.dailyPlan.quantity} ${prod.unit} ${prod.name}</div>
      </div>
      <div class="stat-box">
        <div class="stat-label">Tomorrow Morning</div>
        <div class="stat-val">${c.tomorrowPaused ? '<span class="pill pill-amber">PAUSED</span>' : '<span class="pill pill-green">ACTIVE</span>'}</div>
      </div>
      <div class="stat-box">
        <div class="stat-label">Monthly Bill / Paid</div>
        <div class="stat-val">₹${c.monthlyBill} / ₹${c.cashPaid}</div>
      </div>
      <div class="stat-box">
        <div class="stat-label">Balance Due (Udhaar)</div>
        <div class="stat-val">₹${due}</div>
      </div>
    </div>
    <div><strong>One-off Extras:</strong> ${extrasHtml}</div>
  `;
}

function renderLogs() {
  const box = document.getElementById('customerLogs');
  if (!appState.voiceLogs.length) {
    box.innerHTML = '<p class="check-sub">No voice commands yet. Tap the mic or try a quick test!</p>';
    return;
  }
  box.innerHTML = appState.voiceLogs
    .map(
      (l) => `
      <div class="log-item">
        <div class="log-meta"><strong>${l.speaker}</strong><span>${l.timestamp}</span></div>
        <div><em>"${l.transcript}"</em></div>
        <div>→ ${l.reply}</div>
      </div>`
    )
    .join('');
}

function renderVendorPanel() {
  document.getElementById('routeSummaryBox').textContent = appState.routeSummary;
  const list = document.getElementById('vendorChecklist');
  list.innerHTML = appState.customers
    .map((c) => {
      const prod = appState.products[c.dailyPlan.productId];
      const due = Math.max(0, c.monthlyBill - c.cashPaid);
      const badgeClass =
        c.todayStatus === 'delivered'
          ? 'pill-green'
          : c.todayStatus === 'missed'
            ? 'pill-red'
            : 'pill-amber';
      return `
        <div class="check-row">
          <div>
            <strong>Flat ${c.flat} · ${c.name}</strong> <span class="check-sub">(${c.lane})</span>
            <div class="check-sub">${c.dailyPlan.quantity} ${prod.unit} ${prod.name} · Udhaar Due: ₹${due} ${c.tomorrowPaused ? '· ⏸️ Kal Paused' : ''}</div>
          </div>
          <span class="pill ${badgeClass}">${c.todayStatus.toUpperCase()}</span>
        </div>`;
    })
    .join('');
}

function showReplyBox(elementId, text, undoId, needsConfirmation, pendingTranscript) {
  const box = document.getElementById(elementId);
  box.classList.remove('hidden', 'warn');
  if (needsConfirmation) box.classList.add('warn');

  let actionsHtml = '';
  if (needsConfirmation) {
    actionsHtml = `
      <div style="display:flex;gap:8px;">
        <button class="btn btn-primary" onclick="confirmLargeOrder('${pendingTranscript.replace(/'/g, "\\'")}')">Haan, Confirm</button>
        <button class="btn btn-ghost" onclick="dismissReply('${elementId}')">Naa, Cancel</button>
      </div>`;
  } else if (undoId) {
    actionsHtml = `<button class="btn btn-ghost" onclick="undoAction('${undoId}', '${elementId}')">↩ Undo</button>`;
  }

  box.innerHTML = `<div><strong>SwarDairy:</strong> ${text}</div>${actionsHtml}`;
}

window.dismissReply = (elementId) => {
  document.getElementById(elementId).classList.add('hidden');
};

window.confirmLargeOrder = async (transcript) => {
  await sendCustomerTranscript(transcript, true);
};

window.undoAction = async (undoId, elementId) => {
  const res = await fetch(`/api/undo/${undoId}`, { method: 'POST' });
  const data = await res.json();
  if (data.state) {
    appState = data.state;
    renderAll();
    showReplyBox(elementId, data.spokenReply, null, false, '');
    speakText(data.spokenReply);
  }
};

async function sendCustomerTranscript(transcript, confirmed = false) {
  if (!transcript || !transcript.trim()) return;
  const res = await fetch('/api/voice/customer', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      transcript,
      customerId: appState.activeCustomerId,
      confirmed
    })
  });
  const data = await res.json();
  appState = data.state;
  renderAll();
  showReplyBox('customerReplyBox', data.spokenReply, data.undoId, data.needsConfirmation, data.pendingTranscript);
  speakText(data.spokenReply);
}

async function sendVendorTranscript(transcript) {
  if (!transcript || !transcript.trim()) return;
  const res = await fetch('/api/voice/vendor', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ transcript })
  });
  const data = await res.json();
  appState = data.state;
  renderAll();
  showReplyBox('vendorReplyBox', data.spokenReply, data.undoId, false, '');
  speakText(data.spokenReply);
}

function hasAnyCloudKey() {
  const k = appState?.engineStatus?.optionalKeys || {};
  return k.WISPR_API_KEY === 'configured' || k.GEMINI_API_KEY === 'configured' || k.OPENAI_API_KEY === 'configured';
}

function stopMeter(meterEl) {
  if (meterRaf) cancelAnimationFrame(meterRaf);
  meterRaf = null;
  if (meterEl) meterEl.style.width = '0%';
}

async function startAudioRecorderCapture(buttonEl, labelEl, meterEl, idleText, onTranscript) {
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

  const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const source = audioCtx.createMediaStreamSource(activeStream);
  const analyser = audioCtx.createAnalyser();
  analyser.fftSize = 256;
  source.connect(analyser);
  const dataArray = new Uint8Array(analyser.frequencyBinCount);

  const updateMeter = () => {
    analyser.getByteFrequencyData(dataArray);
    const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
    if (meterEl) meterEl.style.width = `${Math.min(100, Math.round(avg * 1.8))}%`;
    meterRaf = requestAnimationFrame(updateMeter);
  };
  updateMeter();

  const chunks = [];
  activeRecorder = new MediaRecorder(activeStream);
  buttonEl.classList.add('listening');
  labelEl.textContent = 'Recording... Tap to Stop';

  activeRecorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  activeRecorder.onstop = async () => {
    stopMeter(meterEl);
    activeStream.getTracks().forEach((t) => t.stop());
    audioCtx.close();
    buttonEl.classList.remove('listening');
    labelEl.textContent = 'Transcribing...';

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
      labelEl.textContent = idleText;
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

function startMicCapture(buttonEl, labelEl, meterEl, idleText, onTranscript) {
  // If cloud key (Wispr/Gemini/OpenAI) is configured, use real MediaRecorder -> /api/voice/transcribe
  if (hasAnyCloudKey() && appState?.settings?.providerMode !== 'local') {
    startAudioRecorderCapture(buttonEl, labelEl, meterEl, idleText, onTranscript);
    return;
  }

  if (!SpeechRecognition) {
    showNotice('Web Speech API is unavailable in this browser. Open <strong>http://localhost:8080</strong> in Chrome/Edge, or add a Gemini/OpenAI/Wispr key in ⚙️ Settings.');
    return;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = document.getElementById('langSelect').value || 'en-IN';
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  buttonEl.classList.add('listening');
  labelEl.textContent = 'Listening... Speak now';
  if (meterEl) meterEl.style.width = '65%';

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    onTranscript(transcript);
  };

  recognition.onerror = (event) => {
    if (event.error === 'network') {
      showNotice(
        '<strong>Why "mic error: network" happened:</strong> Embedded preview browsers block Google\'s Web Speech server. ' +
        'Open <strong>http://localhost:8080</strong> directly in <strong>Google Chrome / Edge</strong>, OR add a <strong>Gemini / OpenAI / Wispr key</strong> in ⚙️ Settings to record &amp; transcribe directly!'
      );
    } else {
      showNotice(`Mic error (${event.error}). Check browser mic permissions or use Quick Voice Tests.`);
    }
  };

  recognition.onend = () => {
    buttonEl.classList.remove('listening');
    labelEl.textContent = idleText;
    if (meterEl) meterEl.style.width = '0%';
  };

  recognition.start();
}

// Settings Modal
function openSettings() {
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
        <span>${p.name} (₹ / ${p.unit})</span>
        <input type="number" class="price-input" data-pid="${p.id}" value="${p.price}" min="1" />
      </label>`
    )
    .join('');

  document.getElementById('settingsModal').classList.remove('hidden');
}

document.getElementById('openSettingsBtn').addEventListener('click', openSettings);
document.getElementById('closeSettingsBtn').addEventListener('click', () => {
  document.getElementById('settingsModal').classList.add('hidden');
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
  document.getElementById('settingsModal').classList.add('hidden');
});

document.getElementById('addCustBtn').addEventListener('click', async () => {
  const name = document.getElementById('newCustName').value.trim();
  const flat = document.getElementById('newCustFlat').value.trim();
  const lane = document.getElementById('newCustLane').value.trim() || 'Lane 1';
  if (!name || !flat) return;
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
  }
});

// Tab switching
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
  });
});

document.getElementById('langSelect').addEventListener('change', async (e) => {
  await fetch('/api/settings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ language: e.target.value })
  });
});

document.getElementById('customerSelect').addEventListener('change', async (e) => {
  const res = await fetch('/api/customer/select', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ customerId: e.target.value })
  });
  appState = await res.json();
  renderAll();
});

document.getElementById('customerMicBtn').addEventListener('click', () => {
  startMicCapture(
    document.getElementById('customerMicBtn'),
    document.getElementById('customerMicLabel'),
    document.getElementById('customerMeter'),
    'Tap & Speak',
    (text) => {
      document.getElementById('customerInput').value = text;
      sendCustomerTranscript(text);
    }
  );
});

document.getElementById('customerSendBtn').addEventListener('click', () => {
  const input = document.getElementById('customerInput');
  sendCustomerTranscript(input.value);
});

document.getElementById('vendorMicBtn').addEventListener('click', () => {
  startMicCapture(
    document.getElementById('vendorMicBtn'),
    document.getElementById('vendorMicLabel'),
    document.getElementById('vendorMeter'),
    'Vendor Voice Update',
    (text) => {
      document.getElementById('vendorInput').value = text;
      sendVendorTranscript(text);
    }
  );
});

document.getElementById('vendorSendBtn').addEventListener('click', () => {
  const input = document.getElementById('vendorInput');
  sendVendorTranscript(input.value);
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
      document.getElementById('ivrTranscriptBox').textContent = `You said: "${text}"`;
      const res = await fetch('/api/voice/customer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript: text, customerId: appState.activeCustomerId })
      });
      const data = await res.json();
      appState = data.state;
      renderAll();
      document.getElementById('ivrTranscriptBox').textContent = data.spokenReply;
      speakText(data.spokenReply);
    }
  });
});

// IVR Call Simulator
document.getElementById('ivrCallBtn').addEventListener('click', () => {
  ivrActive = true;
  document.getElementById('ivrStatus').textContent = 'Connected · 1800-SWAR-MILK';
  document.getElementById('ivrCallBtn').classList.add('hidden');
  document.getElementById('ivrSpeakBtn').classList.remove('hidden');
  document.getElementById('ivrEndBtn').classList.remove('hidden');
  const greeting = 'SwarDairy mein aapka swagat hai. Aaj ya kal ke doodh ke liye apna order boliye.';
  document.getElementById('ivrTranscriptBox').textContent = greeting;
  speakText(greeting);
});

document.getElementById('ivrSpeakBtn').addEventListener('click', () => {
  startMicCapture(
    document.getElementById('ivrSpeakBtn'),
    document.getElementById('ivrSpeakBtn'),
    null,
    '🎙️ Speak Order',
    async (text) => {
      document.getElementById('ivrTranscriptBox').textContent = `You said: "${text}"`;
      const res = await fetch('/api/voice/customer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript: text, customerId: appState.activeCustomerId })
      });
      const data = await res.json();
      appState = data.state;
      renderAll();
      document.getElementById('ivrTranscriptBox').textContent = data.spokenReply;
      speakText(data.spokenReply);
    }
  );
});

document.getElementById('ivrEndBtn').addEventListener('click', () => {
  ivrActive = false;
  window.speechSynthesis?.cancel();
  document.getElementById('ivrStatus').textContent = 'Call ended';
  document.getElementById('ivrCallBtn').classList.remove('hidden');
  document.getElementById('ivrSpeakBtn').classList.add('hidden');
  document.getElementById('ivrEndBtn').classList.add('hidden');
});

document.getElementById('resetBtn').addEventListener('click', async () => {
  const res = await fetch('/api/reset', { method: 'POST' });
  const data = await res.json();
  appState = data.state;
  document.getElementById('customerReplyBox').classList.add('hidden');
  document.getElementById('vendorReplyBox').classList.add('hidden');
  renderAll();
});

fetchState();
