let appState = null;
let currentPage = 'dashboard';
let ivrActive = false;
let activeRecorder = null;
let activeStream = null;
let meterRaf = null;

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

const LANG_OPTIONS = [
  ['en-IN', 'Hinglish / English'],
  ['hi-IN', 'Hindi'],
  ['te-IN', 'Telugu'],
  ['ta-IN', 'Tamil'],
  ['kn-IN', 'Kannada'],
  ['ml-IN', 'Malayalam'],
  ['bn-IN', 'Bengali'],
  ['mr-IN', 'Marathi'],
  ['gu-IN', 'Gujarati'],
  ['pa-IN', 'Punjabi'],
  ['or-IN', 'Odia'],
  ['ur-IN', 'Urdu']
];

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showNotice(html) {
  const banner = document.getElementById('micNoticeBanner');
  banner.innerHTML = `<span>${html}</span><button class="btn btn-ghost btn-sm" onclick="this.parentElement.classList.add('hidden')">Dismiss</button>`;
  banner.classList.remove('hidden');
}

let availableVoices = [];

function loadTtsVoices() {
  if (!('speechSynthesis' in window)) return;
  const raw = window.speechSynthesis.getVoices() || [];
  // Sort Natural / Google / Indian voices to the top
  availableVoices = [...raw].sort((a, b) => {
    const score = (v) =>
      (v.name.includes('Natural') ? 40 : 0) +
      (v.name.includes('Google') ? 30 : 0) +
      (v.lang.endsWith('-IN') ? 25 : 0) +
      (v.name.includes('Neerja') || v.name.includes('Swara') || v.name.includes('Heera') ? 20 : 0);
    return score(b) - score(a);
  });

  const sel = document.getElementById('setTtsVoice');
  if (!sel) return;
  const savedName = localStorage.getItem('swardairy_tts_voice') || '';
  sel.innerHTML = `<option value="">Auto (Best Natural / Indian Voice)</option>` +
    availableVoices.map((v) => `<option value="${esc(v.name)}" ${v.name === savedName ? 'selected' : ''}>${esc(v.name)} (${esc(v.lang)})</option>`).join('');
}

if ('speechSynthesis' in window) {
  loadTtsVoices();
  window.speechSynthesis.onvoiceschanged = loadTtsVoices;
}

function pickBestVoice(lang) {
  if (!availableVoices.length) loadTtsVoices();
  const chosenName = localStorage.getItem('swardairy_tts_voice');
  if (chosenName) {
    const exact = availableVoices.find((v) => v.name === chosenName);
    if (exact) return exact;
  }
  const langPrefix = (lang || 'en-IN').split('-')[0];
  return (
    availableVoices.find((v) => v.lang === lang && (v.name.includes('Natural') || v.name.includes('Google'))) ||
    availableVoices.find((v) => v.lang === lang) ||
    availableVoices.find((v) => v.lang.startsWith(langPrefix) && v.name.includes('Natural')) ||
    availableVoices.find((v) => v.lang.endsWith('-IN')) ||
    availableVoices[0] ||
    null
  );
}

let activeTtsAudio = null;

function speakWithBrowserTts(text, lang) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = lang;
  const bestVoice = pickBestVoice(lang);
  if (bestVoice) utter.voice = bestVoice;
  utter.rate = appState?.settings?.speechRate || 1.0;
  utter.pitch = 1.0;
  window.speechSynthesis.speak(utter);
}

function speakText(text) {
  const toggle = document.getElementById('ttsToggle');
  if (!toggle || !toggle.checked || !text) return;
  const langSelect = document.getElementById('langSelect');
  const lang = langSelect ? langSelect.value : (appState?.settings?.language || 'en-IN');
  const chosenVoice = localStorage.getItem('swardairy_tts_voice');

  if (activeTtsAudio) {
    activeTtsAudio.pause();
    activeTtsAudio = null;
  }
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();

  // If user chose a specific local browser voice, use it; otherwise use natural Indian TTS stream with fallback
  if (chosenVoice) {
    speakWithBrowserTts(text, lang);
    return;
  }

  const audio = new Audio(`/api/voice/tts?lang=${encodeURIComponent(lang)}&text=${encodeURIComponent(text.slice(0, 195))}`);
  audio.playbackRate = appState?.settings?.speechRate || 1.0;
  activeTtsAudio = audio;
  audio.onerror = () => speakWithBrowserTts(text, lang);
  audio.play().catch(() => speakWithBrowserTts(text, lang));
}

window.closeModal = (id) => {
  document.getElementById(id).classList.add('hidden');
};

function navigateTo(page) {
  currentPage = page;
  document.querySelectorAll('.nav-item[data-page]').forEach((el) => {
    el.classList.toggle('active', el.dataset.page === page);
  });
  document.querySelectorAll('.page').forEach((p) => {
    p.classList.toggle('active', p.id === `page-${page}`);
  });
  document.getElementById('appShell').classList.remove('mobile-open');
}

async function fetchState() {
  const res = await fetch('/api/state');
  appState = await res.json();
  renderAll();
}

function renderAll() {
  if (!appState) return;
  const biz = appState.business || {};
  const a = appState.analytics || {};

  // Topbar & Sidebar
  document.getElementById('sidebarBoothName').textContent = biz.name || 'Fresh Booth #14';
  document.getElementById('vendorNameTop').textContent = biz.vendorName || 'Vendor';
  document.getElementById('routeTimeTop').textContent = `${appState.settings.routeTime || '05:30 AM'} Route`;
  const initials = (biz.vendorName || 'RY').split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  document.getElementById('vendorAvatar').textContent = initials;
  document.getElementById('engineBadge').textContent = appState.engineStatus.mode;
  document.getElementById('ttsToggle').checked = appState.settings.voiceReplyEnabled !== false;

  // Populate compact language selector on Dashboard
  const dashLang = document.getElementById('dashLangSelect');
  dashLang.innerHTML = LANG_OPTIONS.map(([val, lbl]) => `<option value="${val}">${lbl}</option>`).join('');
  dashLang.value = appState.settings.language || 'en-IN';
  document.getElementById('langSelect').value = appState.settings.language || 'en-IN';

  renderNotifications(a);
  renderDashboard(a);
  renderCustomersPage();
  renderSubscriptionsPage();
  renderVendorPage(a);
  renderUdhaarPage(a);
  renderInventoryPage();
  renderAnalyticsPage(a);
  renderVoicePage();
  renderSettingsPage();

  applyUiLanguage(appState.settings.language || 'en-IN');
}

const SAAS_I18N = {
  'hi-IN': {
    nav: { dashboard: 'डैशबोर्ड', customers: 'ग्राहक', subscriptions: 'सदस्यता', vendor: 'विक्रेता मार्ग', udhaar: 'उधार और बिल', inventory: 'इन्वेंटरी', analytics: 'विश्लेषण', voice: 'वॉइस इंटेलिजेंस', settings: 'सेटिंग्स' },
    dashTitle: 'सुबह के संचालन का अवलोकन',
    dashSub: 'डिलीवरी, कलेक्शन, उधार और वॉइस गतिविधि का लाइव विवरण।',
    kpis: ['आज की डिलीवरी', 'आज की अनुमानित आय', 'कुल संग्रह (माह)', 'बकाया उधार'],
    quickVoice: 'त्वरित वॉइस कमांड',
    demandTitle: '7-दिन दूध मांग और पूर्वानुमान (लीटर)',
    routeSnap: 'आज का मार्ग सारांश',
    recentAct: 'हाल की वॉइस और भुगतान गतिविधि'
  },
  'te-IN': {
    nav: { dashboard: 'డ్యాష్‌బోర్డ్', customers: 'కస్టమర్లు', subscriptions: 'సబ్‌స్క్రిప్షన్లు', vendor: 'వెండర్ రూట్', udhaar: 'ఉధార్ & బిల్లింగ్', inventory: 'ఇన్వెంటరీ', analytics: 'అనలిటిక్స్', voice: 'వాయిస్ ఇంటెలిజెన్స్', settings: 'సెట్టింగ్స్' },
    dashTitle: 'ఉదయం కార్యకలాపాల అవలోకనం',
    dashSub: 'డెలివరీలు, వసూళ్లు, ఉధార్ మరియు వాయిస్ కార్యకలాపాల ప్రత్యక్ష సమాచారం.',
    kpis: ['నేటి డెలివరీలు', 'నేటి అంచనా ఆదాయం', 'మొత్తం వసూలు (నెల)', 'బాకీ ఉధార్'],
    quickVoice: 'త్వరిత వాయిస్ కమాండ్',
    demandTitle: '7-రోజుల పాల డిమాండ్ & అంచనా (లీటర్లు)',
    routeSnap: 'నేటి రూట్ వివరాలు',
    recentAct: 'ఇటీవలి వాయిస్ & చెల్లింపులు'
  },
  'ta-IN': {
    nav: { dashboard: 'முகப்பு', customers: 'வாடிக்கையாளர்கள்', subscriptions: 'சந்தாக்கள்', vendor: 'விற்பனையாளர் வழி', udhaar: 'கடன் & பில்', inventory: 'சரக்கு', analytics: 'பகுப்பாய்வு', voice: 'குரல் நுண்ணறிவு', settings: 'அமைப்புகள்' },
    dashTitle: 'காலை செயல்பாடுகள் சுருக்கம்',
    dashSub: 'டெலிவரி, வசூல், கடன் மற்றும் குரல் செயல்பாடுகளின் நேரடி நிலை.',
    kpis: ['இன்றைய டெலிவரி', 'இன்றைய வருவாய்', 'மொத்த வசூல்', 'நிலுவை கடன்'],
    quickVoice: 'விரைவு குரல் கட்டளை',
    demandTitle: '7-நாள் பால் தேவை & கணிப்பு (லிட்டர்)',
    routeSnap: 'இன்றைய வழி சுருக்கம்',
    recentAct: 'சமீபத்திய குரல் & கட்டணங்கள்'
  },
  'kn-IN': {
    nav: { dashboard: 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್', customers: 'ಗ್ರಾಹಕರು', subscriptions: 'ಚಂದಾದಾರಿಕೆ', vendor: 'ಮಾರಾಟಗಾರರ ಮಾರ್ಗ', udhaar: 'ಉಧಾರ್ & ಬಿಲ್', inventory: 'ದಾಸ್ತಾನು', analytics: 'ವಿಶ್ಲೇಷಣೆ', voice: 'ಧ್ವನಿ ಬುದ್ಧಿಮತ್ತೆ', settings: 'ಸೆಟ್ಟಿಂಗ್ಸ್' },
    dashTitle: 'ಬೆಳಗಿನ ಕಾರ್ಯಾಚರಣೆ ಅವಲೋಕನ',
    dashSub: 'ವಿತರಣೆಗಳು, ಸಂಗ್ರಹಣೆ, ಉಧಾರ್ ಮತ್ತು ಧ್ವನಿ ಚಟುವಟಿಕೆಯ ನೇರ ನೋಟ.',
    kpis: ['ಇಂದಿನ ವಿತರಣೆಗಳು', 'ಇಂದಿನ ಅಂದಾಜು ಆದಾಯ', 'ಒಟ್ಟು ಸಂಗ್ರಹ', 'ಬಾಕಿ ಉಧಾರ್'],
    quickVoice: 'ತ್ವರಿತ ಧ್ವನಿ ಆಜ್ಞೆ',
    demandTitle: '7-ದಿನದ ಹಾಲಿನ ಬೇಡಿಕೆ ಮತ್ತು ಮುನ್ಸೂಚನೆ',
    routeSnap: 'ಇಂದಿನ ಮಾರ್ಗದ ನೋಟ',
    recentAct: 'ಇತ್ತೀಚಿನ ಧ್ವನಿ ಮತ್ತು ಪಾವತಿ'
  },
  'mr-IN': {
    nav: { dashboard: 'डॅशबोर्ड', customers: 'ग्राहक', subscriptions: 'सदस्यता', vendor: 'विक्रेता मार्ग', udhaar: 'उधार व बिल', inventory: 'साठा', analytics: 'विश्लेषण', voice: 'व्हॉइस इंटेलिजन्स', settings: 'सेटिंग्ज' },
    dashTitle: 'सकाळच्या कामकाजाचा आढावा',
    dashSub: 'वितरण, संकलन, उधार आणि व्हॉइस क्रियाकलापांची थेट माहिती.',
    kpis: ['आजची वितरणे', 'आजचा अंदाजे महसूल', 'एकूण संकलन', 'थकीत उधार'],
    quickVoice: 'त्वरित व्हॉइस कमांड',
    demandTitle: '7-दिवसांची दूध मागणी व अंदाज (लिटर)',
    routeSnap: 'आजचा मार्ग',
    recentAct: 'अलीकडील व्हॉइस व पेमेंट्स'
  },
  'bn-IN': {
    nav: { dashboard: 'ড্যাশবোর্ড', customers: 'গ্রাহক', subscriptions: 'সাবস্ক্রিপশন', vendor: 'ভেন্ডর রুট', udhaar: 'বাকি ও বিল', inventory: 'ইনভেন্টরি', analytics: 'বিশ্লেষণ', voice: 'ভয়েস ইন্টেলিজেন্স', settings: 'সেটিংস' },
    dashTitle: 'সকালের কাজের সারসংক্ষেপ',
    dashSub: 'ডেলিভারি, সংগ্রহ, বাকি এবং ভয়েস কার্যকলাপের লাইভ তথ্য।',
    kpis: ['আজকের ডেলিভারি', 'আজকের আনুমানিক আয়', 'মোট সংগ্রহ', 'বকেয়া বাকি'],
    quickVoice: 'দ্রুত ভয়েস কমান্ড',
    demandTitle: '৭-দিনের দুধের চাহিদা ও পূর্বাভাস',
    routeSnap: 'আজকের রুটের অবস্থা',
    recentAct: 'সাম্প্রতিক ভয়েস ও পেমেন্ট'
  },
  'gu-IN': {
    nav: { dashboard: 'ડેશબોર્ડ', customers: 'ગ્રાહકો', subscriptions: 'સબ્સ્ક્રિપ્શન', vendor: 'વેન્ડર રૂટ', udhaar: 'ઉધાર અને બિલ', inventory: 'ઇન્વેન્ટરી', analytics: 'એનાલિટિક્સ', voice: 'વોઇસ ઇન્ટેલિજન્સ', settings: 'સેટિંગ્સ' },
    dashTitle: 'સવારના કામકાજની ઝાંખી',
    dashSub: 'ડિલિવરી, કલેક્શન, ઉધાર અને વોઇસ પ્રવૃત્તિનું લાઇવ સ્ટેટસ.',
    kpis: ['આજની ડિલિવરી', 'આજની અંદાજિત આવક', 'કુલ કલેક્શન', 'બાકી ઉધાર'],
    quickVoice: 'ઝડપી વોઇસ કમાન્ડ',
    demandTitle: '7-દિવસ દૂધની માંગ અને અંદાજ',
    routeSnap: 'આજનો રૂટ',
    recentAct: 'તાજેતરની વોઇસ અને ચુકવણી'
  },
  'ml-IN': {
    nav: { dashboard: 'ഡാഷ്ബോർഡ്', customers: 'ഉപഭോക്താക്കൾ', subscriptions: 'സബ്സ്ക്രിപ്ഷൻ', vendor: 'വെണ്ടർ റൂട്ട്', udhaar: 'ഉധാർ & ബിൽ', inventory: 'ഇൻവെന്ററി', analytics: 'അനലിറ്റിക്സ്', voice: 'വോയ്സ് ഇന്റലിജൻസ്', settings: 'സെറ്റിംഗ്സ്' },
    dashTitle: 'പ്രഭാത പ്രവർത്തന അവലോകനം',
    dashSub: 'ഡെലിവറികൾ, കളക്ഷൻ, ഉധാർ എന്നിവയുടെ തത്സമയ വിവരങ്ങൾ.',
    kpis: ['ഇന്നത്തെ ഡെലിവറി', 'ഇന്നത്തെ വരുമാനം', 'ആകെ കളക്ഷൻ', 'ബാക്കി ഉധാർ'],
    quickVoice: 'വേഗത്തിലുള്ള വോയ്സ് കമാൻഡ്',
    demandTitle: '7-ദിവസത്തെ പാൽ ആവശ്യകത',
    routeSnap: 'ഇന്നത്തെ റൂട്ട്',
    recentAct: 'സമീപകാല വോയ്സ് പ്രവർത്തനങ്ങൾ'
  },
  'pa-IN': {
    nav: { dashboard: 'ਡੈਸ਼ਬੋਰਡ', customers: 'ਗਾਹਕ', subscriptions: 'ਸਬਸਕ੍ਰਿਪਸ਼ਨ', vendor: 'ਵਿਕਰੇਤਾ ਰੂਟ', udhaar: 'ਉਧਾਰ ਅਤੇ ਬਿੱਲ', inventory: 'ਇਨਵੈਂਟਰੀ', analytics: 'ਵਿਸ਼ਲੇਸ਼ਣ', voice: 'ਵੌਇਸ ਇੰਟੈਲੀਜੈਂਸ', settings: 'ਸੈਟਿੰਗਾਂ' },
    dashTitle: 'ਸਵੇਰ ਦੇ ਕੰਮਕਾਜ ਦੀ ਝਲਕ',
    dashSub: 'ਡਿਲੀਵਰੀ, ਕਲੈਕਸ਼ਨ, ਉਧਾਰ ਅਤੇ ਵੌਇਸ ਗਤੀਵਿਧੀ ਦਾ ਲਾਈਵ ਵੇਰਵਾ।',
    kpis: ['ਅੱਜ ਦੀ ਡਿਲੀਵਰੀ', 'ਅੱਜ ਦੀ ਅੰਦਾਜ਼ਨ ਆਮਦਨ', 'ਕੁੱਲ ਕਲੈਕਸ਼ਨ', 'ਬਾਕੀ ਉਧਾਰ'],
    quickVoice: 'ਤੁਰੰਤ ਵੌਇਸ ਕਮਾਂਡ',
    demandTitle: '7-ਦਿਨ ਦੁੱਧ ਦੀ ਮੰਗ ਅਤੇ ਅਨੁਮਾਨ',
    routeSnap: 'ਅੱਜ ਦਾ ਰੂਟ',
    recentAct: 'ਤਾਜ਼ਾ ਵੌਇਸ ਅਤੇ ਭੁਗਤਾਨ'
  },
  'or-IN': {
    nav: { dashboard: 'ଡ୍ୟାସବୋର୍ଡ', customers: 'ଗ୍ରାହକ', subscriptions: 'ସବସ୍କ୍ରିପସନ୍', vendor: 'ଭେଣ୍ଡର ରୁଟ୍', udhaar: 'ଉଧାର ଓ ବିଲ୍', inventory: 'ଇନଭେଣ୍ଟରି', analytics: 'ଆନାଲିଟିକ୍ସ', voice: 'ଭଏସ୍ ଇଣ୍ଟେଲିଜେନ୍ସ', settings: 'ସେଟିଂସ୍' },
    dashTitle: 'ସକାଳ କାର୍ଯ୍ୟକଳାପ ସାରାଂଶ',
    dashSub: 'ଡେଲିଭରି, ସଂଗ୍ରହ, ଉଧାର ଏବଂ ଭଏସ୍ କାର୍ଯ୍ୟକଳାପର ଲାଇଭ୍ ସ୍ଥିତି।',
    kpis: ['ଆଜିର ଡେଲିଭରି', 'ଆଜିର ଆନୁମାନିକ ଆୟ', 'ମୋଟ ସଂଗ୍ରହ', 'ବାକି ଉଧାର'],
    quickVoice: 'ତ୍ୱରିତ ଭଏସ୍ କମାଣ୍ଡ',
    demandTitle: '7-ଦିନ କ୍ଷୀର ଚାହିଦା ଏବଂ ପୂର୍ବାନୁমান',
    routeSnap: 'ଆଜିର ରୁଟ୍',
    recentAct: 'ସାମ୍ପ୍ରତିକ ଭଏସ୍ ଏବଂ ଦେୟ'
  },
  'ur-IN': {
    nav: { dashboard: 'ڈیش بورڈ', customers: 'کسٹمرز', subscriptions: 'سبسکرپشنز', vendor: 'وینڈر روٹ', udhaar: 'ادھار اور بل', inventory: 'انوینٹری', analytics: 'تجزیات', voice: 'وائس انٹیلیجنس', settings: 'ترتیبات' },
    dashTitle: 'صبح کے کام کا خلاصہ',
    dashSub: 'ڈیلیوری، وصولی، ادھار اور وائس سرگرمی کی لائیو تفصیلات۔',
    kpis: ['آج کی ڈیلیوری', 'آج کی متوقع آمدنی', 'کل وصولی', 'باقی ادھار'],
    quickVoice: 'فوری وائس کمانڈ',
    demandTitle: '7 دن کی دودھ کی طلب اور پیش گوئی',
    routeSnap: 'آج کا روٹ',
    recentAct: 'حالیہ وائس اور ادائیگیاں'
  }
};

function applyUiLanguage(lang) {
  const dict = (window.SWAR_TRANSLATIONS && (window.SWAR_TRANSLATIONS[lang] || window.SWAR_TRANSLATIONS['en-IN'])) || {};

  const setText = (sel, val) => {
    const el = document.querySelector(sel);
    if (el && val) el.textContent = val;
  };
  const setAttr = (sel, attr, val) => {
    const el = document.querySelector(sel);
    if (el && val) el.setAttribute(attr, val);
  };

  setText('.brand-name', dict.appName);
  setText('#openLangModalBtn', `🌐 ${lang.split('-')[0].toUpperCase()}`);
  setText('#resetBtn .nav-lbl', dict.resetBtn);
  setText('.nav-item[href="/index.html"] .nav-lbl', dict.introBtn);

  // Translate all 9 sidebar navigation items
  const saas = SAAS_I18N[lang];
  if (saas) {
    Object.entries(saas.nav).forEach(([page, label]) => {
      setText(`.nav-item[data-page="${page}"] .nav-lbl`, label);
    });
    setText('#page-dashboard .page-head h1', saas.dashTitle);
    setText('#page-dashboard .page-head .page-sub', saas.dashSub);
    const kpiLabels = document.querySelectorAll('#dashboardKpis .kpi-label');
    saas.kpis.forEach((lbl, i) => { if (kpiLabels[i]) kpiLabels[i].textContent = lbl; });
    const dashCardHeads = document.querySelectorAll('#page-dashboard .card-header h2');
    if (dashCardHeads[0]) dashCardHeads[0].textContent = saas.demandTitle;
    if (dashCardHeads[1]) dashCardHeads[1].textContent = saas.quickVoice;
    if (dashCardHeads[2]) dashCardHeads[2].textContent = saas.routeSnap;
    if (dashCardHeads[3]) dashCardHeads[3].textContent = saas.recentAct;
  } else {
    // Default English labels
    const enNav = { dashboard: 'Dashboard', customers: 'Customers', subscriptions: 'Subscriptions', vendor: 'Vendor Ops', udhaar: 'Udhaar & Billing', inventory: 'Inventory', analytics: 'Analytics', voice: 'Voice Intelligence', settings: 'Settings' };
    Object.entries(enNav).forEach(([page, label]) => setText(`.nav-item[data-page="${page}"] .nav-lbl`, label));
    setText('#page-dashboard .page-head h1', 'Morning Operations Overview');
    setText('#page-dashboard .page-head .page-sub', 'Live snapshot of deliveries, collections, udhaar, and voice activity.');
  }

  // Voice & Vendor & Settings labels
  setText('#page-voice h2', dict.cmdHeading);
  setText('#dashMicLabel', dict.tapSpeak);
  setText('#customerMicLabel', dict.tapSpeak);
  setText('#dashVoiceSend', dict.sendBtn);
  setText('#customerSendBtn', dict.sendBtn);
  setAttr('#customerInput', 'placeholder', dict.inputPlaceholder);
  setText('#readRouteBtn', dict.readRouteBtn);
  setText('#vendorMicLabel', dict.vendorMicBtn);
  setText('#vendorSendBtn', dict.updateBtn);
  setAttr('#vendorInput', 'placeholder', dict.vendorPlaceholder);
  setText('#saveSettingsBtn', dict.saveSettings);
  setText('#engineBadge', appState?.engineStatus?.mode?.includes('Hybrid') ? dict.engineCloud : dict.engineZeroKey);

  // Update sample chips on Voice page
  const chips = document.querySelectorAll('#page-voice .chip[data-target="customer"]');
  if (chips[0]) { chips[0].textContent = dict.chipMultiLabel; chips[0].dataset.text = dict.chipMultiText; }
  if (chips[1]) { chips[1].textContent = dict.chipRegionalLabel; chips[1].dataset.text = dict.chipRegionalText; }
  if (chips[2]) { chips[2].textContent = dict.chipBillLabel; chips[2].dataset.text = dict.chipBillText; }
  if (chips[3]) { chips[3].textContent = dict.chipSafetyLabel; chips[3].dataset.text = dict.chipSafetyText; }

  setText('#langModal .modal-header h2', `🌐 ${dict.modalLangTitle}`);
}

function renderNotifications(a) {
  const items = [];
  if (a.lowStockCount > 0) {
    a.lowStockItems.forEach((p) => items.push({ text: `Low stock: ${p.name} (${p.stock} ${p.unit} left)`, page: 'inventory', pill: 'pill-amber' }));
  }
  if (a.pausedTomorrow > 0) {
    items.push({ text: `${a.pausedTomorrow} household(s) paused tomorrow morning`, page: 'subscriptions', pill: 'pill-blue' });
  }
  if (a.totalUdhaar > 0) {
    items.push({ text: `₹${a.totalUdhaar} total udhaar pending across ${a.totalCustomers} homes`, page: 'udhaar', pill: 'pill-amber' });
  }
  document.getElementById('notifDot').textContent = items.length;
  const dd = document.getElementById('notifDropdown');
  dd.innerHTML = items.length
    ? items.map((it) => `<div class="dropdown-item" onclick="jumpFromDropdown('${it.page}')"><span>${esc(it.text)}</span><span class="pill ${it.pill}">View</span></div>`).join('')
    : '<div class="dropdown-item">All caught up!</div>';
}

window.jumpFromDropdown = (page) => {
  document.getElementById('notifDropdown').classList.add('hidden');
  document.getElementById('searchResults').classList.add('hidden');
  navigateTo(page);
};

/* 1. DASHBOARD */
function renderDashboard(a) {
  document.getElementById('dashboardKpis').innerHTML = `
    <div class="kpi-card">
      <div class="kpi-label">Deliveries Today</div>
      <div class="kpi-value">${a.deliveredCount} / ${a.totalCustomers}</div>
      <div class="kpi-sub">${a.pendingCount} pending · ${a.completionRate}% complete</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Today's Est. Revenue</div>
      <div class="kpi-value">₹${a.todayRevenue}</div>
      <div class="kpi-sub">${a.dailyMilkLiters}L milk scheduled</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Total Collected (Month)</div>
      <div class="kpi-value">₹${a.totalCashPaid}</div>
      <div class="kpi-sub">Across Cash &amp; UPI</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Outstanding Udhaar</div>
      <div class="kpi-value">₹${a.totalUdhaar}</div>
      <div class="kpi-sub">${a.pausedTomorrow} paused tomorrow</div>
    </div>
  `;

  renderBarChart('dashDemandChart', a.weeklySeries, 'liters', 'L');

  document.getElementById('dashRouteList').innerHTML = appState.customers.slice(0, 5).map((c) => {
    const p = appState.products[c.dailyPlan.productId];
    const badge = c.todayStatus === 'delivered' ? 'pill-green' : c.todayStatus === 'missed' ? 'pill-red' : 'pill-amber';
    return `
      <div class="list-row clickable" onclick="openCustomerDrawer('${c.id}')">
        <div><strong>Flat ${esc(c.flat)} · ${esc(c.name)}</strong><div class="check-sub">${esc(c.lane)} · ${c.dailyPlan.quantity} ${p?.unit || ''} ${esc(p?.name || '')}</div></div>
        <span class="pill ${badge}">${c.todayStatus.toUpperCase()}</span>
      </div>`;
  }).join('');

  const logs = appState.voiceLogs || [];
  document.getElementById('dashActivityList').innerHTML = logs.length
    ? logs.slice(0, 5).map((l) => `
      <div class="log-item">
        <div class="log-meta"><strong>${esc(l.speaker)}</strong><span>${esc(l.timestamp)}</span></div>
        <div><em>"${esc(l.transcript)}"</em></div>
        <div>→ ${esc(l.reply)}</div>
      </div>`).join('')
    : '<p class="check-sub">Speak a command on the right or open Voice Intelligence to see live activity.</p>';
}

function renderBarChart(containerId, series, key, unit) {
  const el = document.getElementById(containerId);
  if (!el || !series?.length) return;
  const max = Math.max(...series.map((s) => s[key]), 1);
  el.innerHTML = `<div class="bar-chart">${series.map((s) => {
    const pct = Math.max(12, Math.round((s[key] / max) * 100));
    const isForecast = s.day.includes('Forecast');
    return `
      <div class="bar-col">
        <span class="bar-val">${unit === '₹' ? '₹' + s[key] : s[key] + unit}</span>
        <div class="bar-fill ${isForecast ? 'forecast' : ''}" style="height:${pct}%"></div>
        <span class="bar-lbl">${esc(s.day.replace(' (Forecast)', '*'))}</span>
      </div>`;
  }).join('')}</div>`;
}

/* 2. CUSTOMERS */
function renderCustomersPage() {
  const q = (document.getElementById('customerFilterInput').value || '').toLowerCase();
  const lane = document.getElementById('laneFilterSelect').value;
  const rows = appState.customers.filter((c) => {
    const matchText = !q || c.name.toLowerCase().includes(q) || c.flat.toLowerCase().includes(q) || c.lane.toLowerCase().includes(q);
    const matchLane = lane === 'all' || c.lane === lane;
    return matchText && matchLane;
  });

  document.getElementById('customersTableBody').innerHTML = rows.map((c) => {
    const prod = appState.products[c.dailyPlan.productId];
    const due = Math.max(0, c.monthlyBill - c.cashPaid);
    return `
      <tr onclick="openCustomerDrawer('${c.id}')">
        <td><strong>Flat ${esc(c.flat)} · ${esc(c.name)}</strong><div class="check-sub">${esc(c.address || '')}</div></td>
        <td>${esc(c.lane)}<div class="check-sub">${esc(c.phone || '')}</div></td>
        <td>${c.dailyPlan.quantity} ${prod?.unit || ''} ${esc(prod?.name || '')}</td>
        <td>${c.tomorrowPaused ? '<span class="pill pill-amber">PAUSED</span>' : '<span class="pill pill-green">ACTIVE</span>'}</td>
        <td><strong>₹${due}</strong><div class="check-sub">Bill ₹${c.monthlyBill}</div></td>
        <td><button class="btn btn-ghost btn-sm" onclick="event.stopPropagation(); openCustomerDrawer('${c.id}')">Manage</button></td>
      </tr>`;
  }).join('');
}

window.openCustomerDrawer = (customerId) => {
  const c = appState.customers.find((x) => x.id === customerId);
  if (!c) return;
  const due = Math.max(0, c.monthlyBill - c.cashPaid);
  const prodOpts = Object.values(appState.products).map((p) => `<option value="${p.id}" ${p.id === c.dailyPlan.productId ? 'selected' : ''}>${esc(p.name)} (₹${p.price}/${p.unit})</option>`).join('');

  document.getElementById('drawerCustTitle').textContent = `Flat ${c.flat} · ${c.name}`;
  document.getElementById('drawerCustBody').innerHTML = `
    <div class="stat-grid">
      <div class="stat-box"><div class="stat-label">Monthly Bill</div><div class="stat-val">₹${c.monthlyBill}</div></div>
      <div class="stat-box"><div class="stat-label">Balance Due (Udhaar)</div><div class="stat-val">₹${due}</div></div>
    </div>
    <div class="stack-form">
      <label>Address <input id="editCustAddr" type="text" value="${esc(c.address || '')}" /></label>
      <label>Delivery Preferences <input id="editCustPref" type="text" value="${esc(c.preferences || '')}" /></label>
      <label>Daily Product <select id="editCustProd">${prodOpts}</select></label>
      <label>Daily Quantity <input id="editCustQty" type="number" step="0.5" min="0.5" value="${c.dailyPlan.quantity}" /></label>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn btn-primary" onclick="saveCustomerEdits('${c.id}')">Save Profile</button>
        <button class="btn btn-ghost" onclick="toggleCustomerPause('${c.id}', ${!c.tomorrowPaused})">${c.tomorrowPaused ? '▶ Resume Tomorrow' : '⏸ Pause Tomorrow'}</button>
        <button class="btn btn-ghost" onclick="openPaymentModal('${c.id}')">💳 Record Payment</button>
      </div>
    </div>
    <h3 class="section-title">One-Time Extras</h3>
    <div class="compact-list">
      ${(c.extraOrders || []).length ? c.extraOrders.map((e) => `<div class="list-row"><span>${esc(e.day)}: +${e.quantity} ${esc(appState.products[e.productId]?.name || e.productId)}</span><strong>₹${Math.round(e.quantity * e.price)}</strong></div>`).join('') : '<p class="check-sub">No one-time extras recorded.</p>'}
    </div>
  `;
  document.getElementById('customerDrawer').classList.remove('hidden');
};

window.saveCustomerEdits = async (id) => {
  const res = await fetch(`/api/customers/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      address: document.getElementById('editCustAddr').value,
      preferences: document.getElementById('editCustPref').value,
      productId: document.getElementById('editCustProd').value,
      quantity: Number(document.getElementById('editCustQty').value)
    })
  });
  const data = await res.json();
  if (data.ok) {
    appState = data.state;
    renderAll();
    closeModal('customerDrawer');
  }
};

window.toggleCustomerPause = async (id, paused) => {
  const res = await fetch(`/api/customers/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tomorrowPaused: paused })
  });
  const data = await res.json();
  if (data.ok) {
    appState = data.state;
    renderAll();
    if (!document.getElementById('customerDrawer').classList.contains('hidden')) {
      openCustomerDrawer(id);
    }
  }
};

/* 3. SUBSCRIPTIONS & ORDERS */
function renderSubscriptionsPage() {
  document.getElementById('subscriptionsList').innerHTML = appState.customers.map((c) => {
    const prod = appState.products[c.dailyPlan.productId];
    return `
      <div class="list-row">
        <div>
          <strong>Flat ${esc(c.flat)} · ${esc(c.name)}</strong>
          <div class="check-sub">${c.dailyPlan.quantity} ${prod?.unit || ''} ${esc(prod?.name || '')} · ${(c.extraOrders || []).length} extra(s)</div>
        </div>
        <button class="btn btn-sm ${c.tomorrowPaused ? 'btn-primary' : 'btn-ghost'}" onclick="toggleCustomerPause('${c.id}', ${!c.tomorrowPaused})">
          ${c.tomorrowPaused ? '▶ Resume Tomorrow' : '⏸ Pause Tomorrow'}
        </button>
      </div>`;
  }).join('');

  document.getElementById('extraCustSelect').innerHTML = appState.customers.map((c) => `<option value="${c.id}">Flat ${esc(c.flat)} · ${esc(c.name)}</option>`).join('');
  document.getElementById('extraProdSelect').innerHTML = Object.values(appState.products).map((p) => `<option value="${p.id}">${esc(p.name)} (₹${p.price}/${p.unit})</option>`).join('');

  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Today', 'Tomorrow'];
  document.getElementById('weeklyCalendarGrid').innerHTML = `
    <table class="data-table">
      <thead><tr><th>Household</th>${days.map((d) => `<th>${d}</th>`).join('')}</tr></thead>
      <tbody>
        ${appState.customers.map((c) => {
          const prod = appState.products[c.dailyPlan.productId];
          const tmrExtras = (c.extraOrders || []).filter((e) => e.day === 'tomorrow');
          const todayExtras = (c.extraOrders || []).filter((e) => e.day === 'today');
          return `<tr>
            <td><strong>Flat ${esc(c.flat)}</strong> (${esc(c.name)})</td>
            ${days.map((d) => {
              if (d === 'Tomorrow' && c.tomorrowPaused) return `<td><span class="pill pill-amber">Paused</span></td>`;
              if (d === 'Tomorrow' && tmrExtras.length) {
                const exStr = tmrExtras.map((e) => `+${e.quantity}${appState.products[e.productId]?.unit || ''}`).join(' ');
                return `<td>${c.dailyPlan.quantity}${prod?.unit || ''} <span class="pill pill-blue">${esc(exStr)}</span></td>`;
              }
              if (d === 'Today' && c.todayStatus === 'skipped') return `<td><span class="pill pill-red">Skipped</span></td>`;
              if (d === 'Today' && todayExtras.length) {
                const exStr = todayExtras.map((e) => `+${e.quantity}${appState.products[e.productId]?.unit || ''}`).join(' ');
                return `<td>${c.dailyPlan.quantity}${prod?.unit || ''} <span class="pill pill-green">${esc(exStr)}</span></td>`;
              }
              return `<td>${c.dailyPlan.quantity}${prod?.unit || ''}</td>`;
            }).join('')}
          </tr>`;
        }).join('')}
      </tbody>
    </table>`;
}

/* 4. VENDOR OPERATIONS */
function renderVendorPage(a) {
  const pct = a.totalCustomers ? Math.round((a.deliveredCount / a.totalCustomers) * 100) : 0;
  document.getElementById('routeProgressLabel').textContent = `${a.deliveredCount} of ${a.totalCustomers} Delivered (${pct}%)`;
  document.getElementById('routeSummaryText').textContent = appState.routeSummary;
  document.getElementById('routeProgressFill').style.width = `${pct}%`;

  const tp = a.tomorrowPacking || { totalLiters: 0, totalExtraPackets: 0, pausedFlats: [], extraFlats: [] };
  document.getElementById('tomorrowPackingBox').innerHTML = `
    <div class="stat-box"><div class="stat-label">Tomorrow Milk</div><div class="stat-val">${tp.totalLiters} L</div></div>
    <div class="stat-box"><div class="stat-label">1-Day Extra Pkts</div><div class="stat-val">+${tp.totalExtraPackets} pkt</div></div>
    <div class="stat-box"><div class="stat-label">Paused Tomorrow</div><div class="stat-val">${tp.pausedFlats.length}</div></div>
    <div class="stat-box"><div class="stat-label">Extra Requests</div><div class="stat-val">${tp.extraFlats.length}</div></div>
  `;
  document.getElementById('tomorrowExtraTags').innerHTML = [
    ...tp.extraFlats.map((t) => `<span class="pill pill-blue">${esc(t)}</span>`),
    ...tp.pausedFlats.map((f) => `<span class="pill pill-amber">${esc(f)} Paused</span>`)
  ].join('') || '<span class="check-sub">No tomorrow overrides yet — add one via Voice or Quick Phone-Call Order below.</span>';

  document.getElementById('vExtraCust').innerHTML = appState.customers.map((c) => `<option value="${c.id}">Flat ${esc(c.flat)} · ${esc(c.name)}</option>`).join('');
  document.getElementById('vExtraProd').innerHTML = Object.values(appState.products).map((p) => `<option value="${p.id}">${esc(p.name)} (₹${p.price}/${p.unit})</option>`).join('');

  document.getElementById('reconciliationBox').innerHTML = `
    <div class="stat-box"><div class="stat-label">Delivered</div><div class="stat-val">${a.deliveredCount}</div></div>
    <div class="stat-box"><div class="stat-label">Pending</div><div class="stat-val">${a.pendingCount}</div></div>
    <div class="stat-box"><div class="stat-label">Not Home / Skipped</div><div class="stat-val">${a.missedCount}</div></div>
    <div class="stat-box"><div class="stat-label">Est. Route Value</div><div class="stat-val">₹${a.todayRevenue}</div></div>
  `;

  document.getElementById('vendorChecklist').innerHTML = appState.customers.map((c) => {
    const prod = appState.products[c.dailyPlan.productId];
    const due = Math.max(0, c.monthlyBill - c.cashPaid);
    const badge = c.todayStatus === 'delivered' ? 'pill-green' : c.todayStatus === 'missed' ? 'pill-red' : 'pill-amber';
    const tmrExtras = (c.extraOrders || []).filter((e) => e.day === 'tomorrow');
    const extraNote = tmrExtras.length
      ? ` · 📦 Kal Extra: ${tmrExtras.map((e) => `+${e.quantity} ${appState.products[e.productId]?.name || e.productId}`).join(', ')}`
      : '';
    return `
      <div class="check-row" onclick="openDeliveryModal('${c.id}')">
        <div>
          <strong>Flat ${esc(c.flat)} · ${esc(c.name)}</strong> <span class="check-sub">(${esc(c.lane)})</span>
          <div class="check-sub">${c.dailyPlan.quantity} ${prod?.unit || ''} ${esc(prod?.name || '')} · Udhaar Due: ₹${due}${c.tomorrowPaused ? ' · ⏸️ Kal Paused' : ''}${esc(extraNote)}</div>
        </div>
        <span class="pill ${badge}">${c.todayStatus.toUpperCase()}</span>
      </div>`;
  }).join('');
}

window.openDeliveryModal = (customerId) => {
  const c = appState.customers.find((x) => x.id === customerId);
  if (!c) return;
  const prod = appState.products[c.dailyPlan.productId];
  document.getElementById('appModalTitle').textContent = `Delivery · Flat ${c.flat} (${c.name})`;
  document.getElementById('appModalBody').innerHTML = `
    <p><strong>Plan:</strong> ${c.dailyPlan.quantity} ${prod?.unit || ''} ${esc(prod?.name || '')}</p>
    <p><strong>Preferences:</strong> ${esc(c.preferences || 'Standard doorstep drop')}</p>
    <label>Optional Cash Collected (₹) <input id="delivCashInput" type="number" min="0" value="0" /></label>
    <div style="display:flex;gap:8px;flex-wrap:wrap;">
      <button class="btn btn-primary" onclick="updateDeliveryStatus('${c.id}', 'delivered')">✓ Mark Delivered</button>
      <button class="btn btn-danger" onclick="updateDeliveryStatus('${c.id}', 'missed')">✕ Not Home</button>
      <button class="btn btn-ghost" onclick="updateDeliveryStatus('${c.id}', 'pending')">↺ Reset Pending</button>
    </div>
  `;
  document.getElementById('appModal').classList.remove('hidden');
};

window.updateDeliveryStatus = async (customerId, status) => {
  const cashPaid = Number(document.getElementById('delivCashInput')?.value || 0);
  const res = await fetch('/api/delivery/status', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ customerId, status, cashPaid })
  });
  const data = await res.json();
  if (data.ok) {
    appState = data.state;
    renderAll();
    closeModal('appModal');
  }
};

/* 5. UDHAAR & BILLING */
function renderUdhaarPage(a) {
  document.getElementById('udhaarSummaryKpis').innerHTML = `
    <div class="kpi-card"><div class="kpi-label">Total Monthly Billed</div><div class="kpi-value">₹${a.totalMonthlyBill}</div></div>
    <div class="kpi-card"><div class="kpi-label">Total Collected</div><div class="kpi-value">₹${a.totalCashPaid}</div></div>
    <div class="kpi-card"><div class="kpi-label">Outstanding Udhaar</div><div class="kpi-value">₹${a.totalUdhaar}</div></div>
    <div class="kpi-card"><div class="kpi-label">Payments Recorded</div><div class="kpi-value">${(appState.payments || []).length}</div></div>
  `;

  document.getElementById('udhaarLedgerList').innerHTML = appState.customers.map((c) => {
    const due = Math.max(0, c.monthlyBill - c.cashPaid);
    return `
      <div class="list-row">
        <div>
          <strong>Flat ${esc(c.flat)} · ${esc(c.name)}</strong>
          <div class="check-sub">Billed: ₹${c.monthlyBill} · Paid: ₹${c.cashPaid} · <strong>Due: ₹${due}</strong></div>
        </div>
        <div style="display:flex;gap:6px;">
          <button class="btn btn-ghost btn-sm" onclick="openInvoiceModal('${c.id}')">Invoice</button>
          <button class="btn btn-primary btn-sm" onclick="openPaymentModal('${c.id}')">Pay</button>
        </div>
      </div>`;
  }).join('');

  document.getElementById('paymentHistoryList').innerHTML = (appState.payments || []).map((p) => `
    <div class="list-row">
      <div><strong>Flat ${esc(p.flat)} · ${esc(p.customerName)}</strong><div class="check-sub">${esc(p.note)} · ${esc(p.timestamp)}</div></div>
      <div style="text-align:right;"><strong>₹${p.amount}</strong><div><span class="pill ${p.method === 'UPI' ? 'pill-blue' : 'pill-green'}">${esc(p.method)}</span></div></div>
    </div>`).join('');
}

window.openPaymentModal = (preselectId) => {
  const opts = appState.customers.map((c) => `<option value="${c.id}" ${c.id === preselectId ? 'selected' : ''}>Flat ${esc(c.flat)} · ${esc(c.name)} (Due ₹${Math.max(0, c.monthlyBill - c.cashPaid)})</option>`).join('');
  document.getElementById('appModalTitle').textContent = 'Record Cash / UPI Payment';
  document.getElementById('appModalBody').innerHTML = `
    <div class="stack-form">
      <label>Household <select id="payCustId">${opts}</select></label>
      <label>Amount (₹) <input id="payAmount" type="number" min="1" value="100" /></label>
      <label>Method <select id="payMethod"><option value="UPI">UPI</option><option value="Cash">Cash</option></select></label>
      <label>Note <input id="payNote" type="text" placeholder="e.g. Monthly partial settlement" /></label>
      <button class="btn btn-primary" onclick="submitPayment()">Save Payment</button>
    </div>`;
  document.getElementById('appModal').classList.remove('hidden');
};

window.submitPayment = async () => {
  const res = await fetch('/api/payments', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      customerId: document.getElementById('payCustId').value,
      amount: Number(document.getElementById('payAmount').value),
      method: document.getElementById('payMethod').value,
      note: document.getElementById('payNote').value
    })
  });
  const data = await res.json();
  if (data.ok) {
    appState = data.state;
    renderAll();
    closeModal('appModal');
  }
};

window.openInvoiceModal = (customerId) => {
  const c = appState.customers.find((x) => x.id === customerId);
  if (!c) return;
  const due = Math.max(0, c.monthlyBill - c.cashPaid);
  const prod = appState.products[c.dailyPlan.productId];
  document.getElementById('appModalTitle').textContent = `Monthly Invoice · Flat ${c.flat}`;
  document.getElementById('appModalBody').innerHTML = `
    <div class="stat-box">
      <strong>${esc(appState.business.name)}</strong><br/>
      <span class="check-sub">UPI: ${esc(appState.business.upiId)} · Phone: ${esc(appState.business.phone)}</span>
    </div>
    <p><strong>Billed To:</strong> ${esc(c.name)} (Flat ${esc(c.flat)}, ${esc(c.lane)})</p>
    <p><strong>Daily Plan:</strong> ${c.dailyPlan.quantity} ${prod?.unit || ''} ${esc(prod?.name || '')} @ ₹${prod?.price || 0}/${prod?.unit || ''}</p>
    <div class="stat-grid">
      <div class="stat-box"><div class="stat-label">Total Billed</div><div class="stat-val">₹${c.monthlyBill}</div></div>
      <div class="stat-box"><div class="stat-label">Paid</div><div class="stat-val">₹${c.cashPaid}</div></div>
    </div>
    <div class="reply-box"><strong>Net Balance Due:</strong><strong>₹${due}</strong></div>
    <button class="btn btn-primary" onclick="window.print()">🖨️ Print / Save Invoice PDF</button>
  `;
  document.getElementById('appModal').classList.remove('hidden');
};

/* 6. INVENTORY */
function renderInventoryPage() {
  document.getElementById('inventoryGrid').innerHTML = Object.values(appState.products).map((p) => {
    const low = (p.stock || 0) <= (p.lowStockThreshold || 10);
    return `
      <div class="card">
        <div class="card-header">
          <h2>${esc(p.name)}</h2>
          <span class="pill ${low ? 'pill-amber' : 'pill-green'}">${low ? 'LOW STOCK' : 'IN STOCK'}</span>
        </div>
        <p class="check-sub">${esc(p.category || 'Dairy')} · ₹${p.price} / ${esc(p.unit)}</p>
        <div class="stat-box" style="margin:10px 0;">
          <div class="stat-label">Available Stock</div>
          <div class="stat-val">${p.stock ?? 0} ${esc(p.unit)}</div>
        </div>
        <div style="display:flex;gap:8px;">
          <button class="btn btn-ghost btn-sm" onclick="adjustStock('${p.id}', -5)">-5</button>
          <button class="btn btn-ghost btn-sm" onclick="adjustStock('${p.id}', 10)">+10</button>
          <button class="btn btn-primary btn-sm" onclick="adjustStock('${p.id}', 25)">+25 Restock</button>
        </div>
      </div>`;
  }).join('');
}

window.adjustStock = async (id, delta) => {
  const prod = appState.products[id];
  if (!prod) return;
  const nextStock = Math.max(0, (prod.stock || 0) + delta);
  const res = await fetch(`/api/products/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ stock: nextStock })
  });
  const data = await res.json();
  if (data.ok) {
    appState = data.state;
    renderAll();
  }
};

/* 7. ANALYTICS */
function renderAnalyticsPage(a) {
  renderBarChart('analyticsRevenueChart', a.weeklySeries, 'revenue', '₹');

  const maxRev = Math.max(...a.productMix.map((m) => m.revenue), 1);
  document.getElementById('analyticsProductBars').innerHTML = a.productMix.map((m) => `
    <div class="horiz-bar-row">
      <div class="horiz-bar-top"><span>${esc(m.name)}</span><span>${m.units} units · ₹${m.revenue}</span></div>
      <div class="horiz-track"><div class="horiz-fill" style="width:${Math.max(6, Math.round((m.revenue / maxRev) * 100))}%"></div></div>
    </div>`).join('');

  document.getElementById('analyticsSummaryCards').innerHTML = `
    <div class="kpi-card"><div class="kpi-label">Delivery Completion</div><div class="kpi-value">${a.completionRate}%</div></div>
    <div class="kpi-card"><div class="kpi-label">Active Households</div><div class="kpi-value">${a.totalCustomers}</div></div>
    <div class="kpi-card"><div class="kpi-label">Daily Milk Volume</div><div class="kpi-value">${a.dailyMilkLiters} L</div></div>
    <div class="kpi-card"><div class="kpi-label">Tomorrow Forecast</div><div class="kpi-value">${a.weeklySeries[6]?.liters || 0} L</div></div>
  `;
}

/* 8. VOICE INTELLIGENCE */
function renderVoicePage() {
  const biz = appState.business || {};
  const vCode = biz.vendorCode || 'SWAR-014';
  const vNum = biz.voiceNumber || '1800-7927-014';
  document.getElementById('vendorCallBadge').textContent = `VENDOR CODE: ${vCode}`;
  document.getElementById('vendorCallNumber').textContent = vNum;
  document.getElementById('ivrCallBtn').textContent = `📞 Call Vendor (${vCode})`;

  const sel = document.getElementById('customerSelect');
  sel.innerHTML = appState.customers.map((c) => `<option value="${c.id}" ${c.id === appState.activeCustomerId ? 'selected' : ''}>${esc(c.name)} (Flat ${esc(c.flat)})</option>`).join('');

  const box = document.getElementById('customerLogs');
  box.innerHTML = appState.voiceLogs.length
    ? appState.voiceLogs.map((l) => `
      <div class="log-item">
        <div class="log-meta"><strong>${esc(l.speaker)}</strong><span>${esc(l.timestamp)}</span></div>
        <div><em>"${esc(l.transcript)}"</em></div>
        <div>→ ${esc(l.reply)}</div>
      </div>`).join('')
    : '<p class="check-sub">No voice commands yet.</p>';
}

/* 9. SETTINGS */
function renderSettingsPage() {
  const biz = appState.business || {};
  document.getElementById('setBizName').value = biz.name || '';
  document.getElementById('setVendorName').value = biz.vendorName || '';
  document.getElementById('setVendorCode').value = biz.vendorCode || 'SWAR-014';
  document.getElementById('setVoiceNumber').value = biz.voiceNumber || '1800-7927-014';
  document.getElementById('setBizPhone').value = biz.phone || '';
  document.getElementById('setBizCity').value = biz.city || '';
  document.getElementById('setBizUpi').value = biz.upiId || '';
  document.getElementById('setRouteTime').value = appState.settings.routeTime || '05:30 AM';
  document.getElementById('setProviderMode').value = appState.settings.providerMode || 'auto';
  document.getElementById('setConfirmThreshold').value = appState.settings.confirmThreshold || 5;
  document.getElementById('setSpeechRate').value = appState.settings.speechRate || 1.0;
  document.getElementById('rateVal').textContent = appState.settings.speechRate || 1.0;
  document.getElementById('keyStatusFooter').textContent =
    `Wispr: ${appState.engineStatus.optionalKeys.WISPR_API_KEY} · Gemini: ${appState.engineStatus.optionalKeys.GEMINI_API_KEY} · OpenAI: ${appState.engineStatus.optionalKeys.OPENAI_API_KEY}`;
}

/* VOICE ENGINE HELPERS */
function showReplyBox(elementId, text, undoId, needsConfirmation, pendingTranscript) {
  const box = document.getElementById(elementId);
  box.classList.remove('hidden', 'warn');
  if (needsConfirmation) box.classList.add('warn');

  let actionsHtml = '';
  if (needsConfirmation) {
    actionsHtml = `
      <div style="display:flex;gap:8px;">
        <button class="btn btn-primary btn-sm" onclick="confirmLargeOrder('${pendingTranscript.replace(/'/g, "\\'")}', '${elementId}')">Haan, Confirm</button>
        <button class="btn btn-ghost btn-sm" onclick="dismissReply('${elementId}')">Naa, Cancel</button>
      </div>`;
  } else if (undoId) {
    actionsHtml = `<button class="btn btn-ghost btn-sm" onclick="undoAction('${undoId}', '${elementId}')">↩ Undo</button>`;
  }
  box.innerHTML = `<div><strong>SwarDairy:</strong> ${esc(text)}</div>${actionsHtml}`;
}

window.dismissReply = (id) => document.getElementById(id).classList.add('hidden');
window.confirmLargeOrder = async (transcript, replyBoxId) => sendCustomerTranscript(transcript, true, replyBoxId);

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

async function sendCustomerTranscript(transcript, confirmed = false, replyBoxId = 'customerReplyBox') {
  if (!transcript || !transcript.trim()) return;
  const res = await fetch('/api/voice/customer', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ transcript, customerId: appState.activeCustomerId, confirmed })
  });
  const data = await res.json();
  appState = data.state;
  renderAll();
  showReplyBox(replyBoxId, data.spokenReply, data.undoId, data.needsConfirmation, data.pendingTranscript);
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
  } catch (_) {
    showNotice('Microphone permission denied or no mic found.');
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

  activeRecorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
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
        body: JSON.stringify({ audioBase64: base64, mimeType: blob.type || 'audio/webm', language: document.getElementById('langSelect').value })
      });
      const data = await res.json();
      labelEl.textContent = idleText;
      if (data.ok && data.transcript) onTranscript(data.transcript);
      else showNotice(data.message || 'Could not transcribe audio.');
    };
    reader.readAsDataURL(blob);
  };
  activeRecorder.start();
}

let activeRecognition = null;

function startMicCapture(buttonEl, labelEl, meterEl, idleText, onTranscript) {
  if (activeRecorder && activeRecorder.state === 'recording') {
    activeRecorder.stop();
    return;
  }
  if (activeRecognition) {
    activeRecognition.stop();
    return;
  }
  if (hasAnyCloudKey() && appState?.settings?.providerMode !== 'local') {
    startAudioRecorderCapture(buttonEl, labelEl, meterEl, idleText, onTranscript);
    return;
  }
  if (!SpeechRecognition) {
    startAudioRecorderCapture(buttonEl, labelEl, meterEl, idleText, onTranscript);
    return;
  }
  const recognition = new SpeechRecognition();
  activeRecognition = recognition;
  recognition.lang = document.getElementById('langSelect').value || 'en-IN';
  recognition.continuous = true;
  recognition.interimResults = true;
  let finalTranscript = '';

  buttonEl.classList.add('listening');
  labelEl.textContent = 'Listening... Tap to Stop';
  if (meterEl) meterEl.style.width = '65%';

  recognition.onresult = (event) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const piece = event.results[i][0].transcript;
      if (event.results[i].isFinal) finalTranscript += piece + ' ';
      else interim += piece;
    }
    const combined = (finalTranscript + interim).trim();
    if (combined) labelEl.textContent = `Heard: "${combined.slice(0, 28)}..."`;
  };
  recognition.onerror = (event) => {
    activeRecognition = null;
    buttonEl.classList.remove('listening');
    labelEl.textContent = idleText;
    if (meterEl) meterEl.style.width = '0%';
    if (event.error === 'network' || event.error === 'service-not-allowed') {
      // Automatically switch to local MediaRecorder so the mic stays open & works!
      startAudioRecorderCapture(buttonEl, labelEl, meterEl, idleText, onTranscript);
    } else if (event.error !== 'aborted') {
      showNotice(`Mic error (${event.error}). Allow microphone permission in your browser.`);
    }
  };
  recognition.onend = () => {
    activeRecognition = null;
    buttonEl.classList.remove('listening');
    labelEl.textContent = idleText;
    if (meterEl) meterEl.style.width = '0%';
    if (finalTranscript.trim()) onTranscript(finalTranscript.trim());
  };
  recognition.start();
}

/* EVENT WIRING */
document.querySelectorAll('.nav-item[data-page]').forEach((btn) => {
  btn.addEventListener('click', () => navigateTo(btn.dataset.page));
});
document.querySelectorAll('[data-page-jump]').forEach((btn) => {
  btn.addEventListener('click', () => navigateTo(btn.dataset.pageJump));
});

document.getElementById('collapseSidebarBtn').addEventListener('click', () => {
  document.getElementById('appShell').classList.toggle('collapsed');
});
document.getElementById('mobileMenuBtn').addEventListener('click', () => {
  document.getElementById('appShell').classList.toggle('mobile-open');
});

document.getElementById('notifBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  document.getElementById('notifDropdown').classList.toggle('hidden');
});

document.getElementById('globalSearch').addEventListener('input', (e) => {
  const q = e.target.value.trim().toLowerCase();
  const dd = document.getElementById('searchResults');
  if (!q || !appState) { dd.classList.add('hidden'); return; }
  const matches = [];
  appState.customers.forEach((c) => {
    if (c.name.toLowerCase().includes(q) || c.flat.toLowerCase().includes(q) || c.lane.toLowerCase().includes(q)) {
      matches.push(`<div class="dropdown-item" onclick="jumpFromDropdown('customers'); openCustomerDrawer('${c.id}')"><span>👤 Flat ${esc(c.flat)} · ${esc(c.name)}</span><span class="pill pill-blue">${esc(c.lane)}</span></div>`);
    }
  });
  Object.values(appState.products).forEach((p) => {
    if (p.name.toLowerCase().includes(q)) {
      matches.push(`<div class="dropdown-item" onclick="jumpFromDropdown('inventory')"><span>🥛 ${esc(p.name)}</span><span class="pill pill-green">₹${p.price}</span></div>`);
    }
  });
  dd.innerHTML = matches.length ? matches.join('') : '<div class="dropdown-item">No matches found</div>';
  dd.classList.remove('hidden');
});

document.addEventListener('click', (e) => {
  if (!e.target.closest('.notif-wrap')) document.getElementById('notifDropdown').classList.add('hidden');
  if (!e.target.closest('.search-box')) document.getElementById('searchResults').classList.add('hidden');
});

document.getElementById('customerFilterInput').addEventListener('input', renderCustomersPage);
document.getElementById('laneFilterSelect').addEventListener('change', renderCustomersPage);

document.getElementById('openAddCustomerBtn').addEventListener('click', () => {
  document.getElementById('appModalTitle').textContent = 'Add New Household';
  document.getElementById('appModalBody').innerHTML = `
    <div class="stack-form">
      <label>Customer Name <input id="addCustName" type="text" placeholder="e.g. Patel Ji" /></label>
      <label>Flat / House No <input id="addCustFlat" type="text" placeholder="e.g. 501" /></label>
      <label>Lane <select id="addCustLane"><option>Lane 1</option><option>Lane 2</option><option>Lane 3</option></select></label>
      <label>Phone <input id="addCustPhone" type="text" placeholder="+91 98..." /></label>
      <button class="btn btn-primary" onclick="submitNewCustomer()">Add Household</button>
    </div>`;
  document.getElementById('appModal').classList.remove('hidden');
});

window.submitNewCustomer = async () => {
  const res = await fetch('/api/customers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: document.getElementById('addCustName').value,
      flat: document.getElementById('addCustFlat').value,
      lane: document.getElementById('addCustLane').value,
      phone: document.getElementById('addCustPhone').value
    })
  });
  const data = await res.json();
  if (data.ok) { appState = data.state; renderAll(); closeModal('appModal'); }
};

document.getElementById('openAddProductBtn').addEventListener('click', () => {
  document.getElementById('appModalTitle').textContent = 'Add Dairy Product';
  document.getElementById('appModalBody').innerHTML = `
    <div class="stack-form">
      <label>Product Name <input id="addProdName" type="text" placeholder="e.g. Cow Ghee (500ml)" /></label>
      <label>Unit <select id="addProdUnit"><option value="pkt">pkt</option><option value="L">L</option><option value="jar">jar</option></select></label>
      <label>Price (₹) <input id="addProdPrice" type="number" min="1" value="120" /></label>
      <label>Initial Stock <input id="addProdStock" type="number" min="0" value="25" /></label>
      <button class="btn btn-primary" onclick="submitNewProduct()">Add Product</button>
    </div>`;
  document.getElementById('appModal').classList.remove('hidden');
});

window.submitNewProduct = async () => {
  const res = await fetch('/api/products', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: document.getElementById('addProdName').value,
      unit: document.getElementById('addProdUnit').value,
      price: Number(document.getElementById('addProdPrice').value),
      stock: Number(document.getElementById('addProdStock').value)
    })
  });
  const data = await res.json();
  if (data.ok) { appState = data.state; renderAll(); closeModal('appModal'); }
};

document.getElementById('addExtraOrderBtn').addEventListener('click', async () => {
  const custId = document.getElementById('extraCustSelect').value;
  const prod = appState.products[document.getElementById('extraProdSelect').value];
  const qty = Number(document.getElementById('extraQtyInput').value) || 1;
  const day = document.getElementById('extraDaySelect').value;
  const transcript = `${day === 'today' ? 'Aaj' : 'Kal'} ${qty} ${prod.name} bhejo`;
  await fetch('/api/voice/customer', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ transcript, customerId: custId, confirmed: true })
  });
  await fetchState();
});

document.getElementById('openPaymentModalBtn').addEventListener('click', () => openPaymentModal());

// Voice controls
document.getElementById('dashMicBtn').addEventListener('click', () => {
  startMicCapture(document.getElementById('dashMicBtn'), document.getElementById('dashMicLabel'), document.getElementById('dashMeter'), 'Tap & Speak', (text) => {
    document.getElementById('dashVoiceInput').value = text;
    sendCustomerTranscript(text, false, 'dashReplyBox');
  });
});
document.getElementById('dashVoiceSend').addEventListener('click', () => sendCustomerTranscript(document.getElementById('dashVoiceInput').value, false, 'dashReplyBox'));

document.getElementById('customerMicBtn').addEventListener('click', () => {
  startMicCapture(document.getElementById('customerMicBtn'), document.getElementById('customerMicLabel'), document.getElementById('customerMeter'), 'Tap & Speak', (text) => {
    document.getElementById('customerInput').value = text;
    sendCustomerTranscript(text, false, 'customerReplyBox');
  });
});
document.getElementById('customerSendBtn').addEventListener('click', () => sendCustomerTranscript(document.getElementById('customerInput').value, false, 'customerReplyBox'));

document.getElementById('vendorMicBtn').addEventListener('click', () => {
  startMicCapture(document.getElementById('vendorMicBtn'), document.getElementById('vendorMicLabel'), document.getElementById('vendorMeter'), 'Vendor Voice Update', (text) => {
    document.getElementById('vendorInput').value = text;
    sendVendorTranscript(text);
  });
});
document.getElementById('vendorSendBtn').addEventListener('click', () => sendVendorTranscript(document.getElementById('vendorInput').value));
document.getElementById('readRouteBtn').addEventListener('click', () => sendVendorTranscript('Aaj ka route sunao'));

document.querySelectorAll('.chip').forEach((chip) => {
  chip.addEventListener('click', async () => {
    const { target, text } = chip.dataset;
    if (target === 'customer') {
      document.getElementById('customerInput').value = text;
      await sendCustomerTranscript(text, false, 'customerReplyBox');
    } else if (target === 'vendor') {
      document.getElementById('vendorInput').value = text;
      await sendVendorTranscript(text);
    } else if (target === 'ivr') {
      if (!ivrActive) document.getElementById('ivrCallBtn').click();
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

document.getElementById('customerSelect').addEventListener('change', async (e) => {
  const res = await fetch('/api/customer/select', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ customerId: e.target.value })
  });
  appState = await res.json();
  renderAll();
});

document.getElementById('langSelect').addEventListener('change', async (e) => {
  await fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ language: e.target.value }) });
  await fetchState();
});
document.getElementById('dashLangSelect').addEventListener('change', async (e) => {
  await fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ language: e.target.value }) });
  await fetchState();
});

document.getElementById('vAddExtraBtn').addEventListener('click', async () => {
  const res = await fetch('/api/vendor/extra', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      customerId: document.getElementById('vExtraCust').value,
      productId: document.getElementById('vExtraProd').value,
      quantity: Number(document.getElementById('vExtraQty').value) || 1,
      day: document.getElementById('vExtraDay').value
    })
  });
  const data = await res.json();
  if (data.ok) {
    appState = data.state;
    renderAll();
    showReplyBox('vendorReplyBox', 'Added extra order to Tomorrow Packing & Customer Udhaar!', null, false, '');
  }
});

// IVR / Vendor Voice Call
document.getElementById('ivrCallBtn').addEventListener('click', () => {
  const enteredCode = (document.getElementById('dialVendorCodeInput').value || '').trim().toUpperCase();
  const expectedCode = (appState?.business?.vendorCode || 'SWAR-014').toUpperCase();
  if (enteredCode && enteredCode !== expectedCode) {
    document.getElementById('ivrTranscriptBox').textContent = `Vendor code "${enteredCode}" not found. Active booth code is ${expectedCode}.`;
    return;
  }
  ivrActive = true;
  document.getElementById('ivrStatus').textContent = `Connected · ${appState?.business?.name || 'Booth'} (${expectedCode})`;
  document.getElementById('ivrCallBtn').classList.add('hidden');
  document.getElementById('ivrSpeakBtn').classList.remove('hidden');
  document.getElementById('ivrEndBtn').classList.remove('hidden');
  const greeting = `Namaste! ${appState?.business?.vendorName || 'Vendor'} ki SwarDairy line par aapka swagat hai. Kal ke extra packet ya pause ke liye boliye.`;
  document.getElementById('ivrTranscriptBox').textContent = greeting;
  speakText(greeting);
});
document.getElementById('ivrSpeakBtn').addEventListener('click', () => {
  startMicCapture(document.getElementById('ivrSpeakBtn'), document.getElementById('ivrSpeakBtn'), null, '🎙️ Speak Order', async (text) => {
    const res = await fetch('/api/voice/customer', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ transcript: text, customerId: appState.activeCustomerId })
    });
    const data = await res.json();
    appState = data.state;
    renderAll();
    document.getElementById('ivrTranscriptBox').textContent = data.spokenReply;
    speakText(data.spokenReply);
  });
});
document.getElementById('ivrEndBtn').addEventListener('click', () => {
  ivrActive = false;
  window.speechSynthesis?.cancel();
  document.getElementById('ivrStatus').textContent = 'Call ended';
  document.getElementById('ivrCallBtn').classList.remove('hidden');
  document.getElementById('ivrSpeakBtn').classList.add('hidden');
  document.getElementById('ivrEndBtn').classList.add('hidden');
});

// Settings
document.getElementById('setTtsVoice').addEventListener('change', (e) => {
  localStorage.setItem('swardairy_tts_voice', e.target.value);
});
document.getElementById('testTtsVoiceBtn').addEventListener('click', () => {
  const selVal = document.getElementById('setTtsVoice').value;
  localStorage.setItem('swardairy_tts_voice', selVal);
  speakText('Namaste! SwarDairy mein aapka swagat hai. Kal subah 1 liter toned milk confirm ho gaya.');
});
document.getElementById('setSpeechRate').addEventListener('input', (e) => {
  document.getElementById('rateVal').textContent = e.target.value;
});
document.getElementById('saveSettingsBtn').addEventListener('click', async () => {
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
      providerMode: document.getElementById('setProviderMode').value,
      confirmThreshold: Number(document.getElementById('setConfirmThreshold').value),
      speechRate: Number(document.getElementById('setSpeechRate').value),
      routeTime: document.getElementById('setRouteTime').value,
      voiceReplyEnabled: document.getElementById('ttsToggle').checked,
      business: {
        name: document.getElementById('setBizName').value,
        vendorName: document.getElementById('setVendorName').value,
        vendorCode: document.getElementById('setVendorCode').value,
        voiceNumber: document.getElementById('setVoiceNumber').value,
        phone: document.getElementById('setBizPhone').value,
        city: document.getElementById('setBizCity').value,
        upiId: document.getElementById('setBizUpi').value
      },
      runtimeKeys
    })
  });
  const data = await res.json();
  if (data.ok) { appState = data.state; renderAll(); showNotice('Settings saved and applied!'); }
});

document.getElementById('resetBtn').addEventListener('click', async () => {
  const res = await fetch('/api/reset', { method: 'POST' });
  const data = await res.json();
  appState = data.state;
  renderAll();
});

// 12-Language Selector Modal (from i18n.js)
function openLanguageModal() {
  const langs = window.SWAR_LANGUAGES || [];
  const currentLang = appState?.settings?.language || 'en-IN';
  document.getElementById('langModalGrid').innerHTML = langs.map((l) => `
    <button class="list-row clickable" style="text-align:left;width:100%;${l.code === currentLang ? 'border-color:var(--primary);background:var(--sky);' : ''}" onclick="selectAppLanguage('${l.code}')">
      <div>
        <strong>${esc(l.native)}</strong> <span class="check-sub">(${esc(l.english)})</span>
        <div class="check-sub">${esc(l.greeting)} · <em>"${esc(l.sample.slice(0, 42))}..."</em></div>
      </div>
      ${l.code === currentLang ? '<span class="pill pill-blue">Active</span>' : ''}
    </button>
  `).join('');
  document.getElementById('langModal').classList.remove('hidden');
}

window.selectAppLanguage = async (code) => {
  localStorage.setItem('swardairy_lang_chosen', code);
  await fetch('/api/settings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ language: code })
  });
  await fetchState();
  closeModal('langModal');
};

document.getElementById('openLangModalBtn').addEventListener('click', openLanguageModal);

fetchState().then(() => {
  if (!localStorage.getItem('swardairy_lang_chosen')) {
    openLanguageModal();
  }
});
