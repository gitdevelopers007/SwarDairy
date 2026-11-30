/**
 * SwarDairy Advanced Multilingual Voice Intent Parser
 * Supports Hinglish, English, Hindi, Telugu, Tamil, Kannada, Malayalam, Bengali, Marathi, Gujarati, Punjabi, Odia, Urdu.
 * Runs 100% zero-key locally, and seamlessly upgrades to LLM parsing when an API key is configured.
 */

const { getTemplate } = require('./replyFormatter');

const DEFAULT_PRODUCTS = {
  toned_milk: {
    id: 'toned_milk',
    name: 'Toned Milk',
    unit: 'L',
    price: 56,
    aliases: [
      'toned milk', 'toned', 'tone', 'normal milk', 'regular milk',
      'doodh', 'dudh', 'milk', 'paal', 'paalu', 'haalu', 'kshir', 'kheer',
      'दूध', 'टोंड', 'పాలు', 'பால்', 'ಹಾಲು', 'പാൽ', 'দুধ', 'દૂધ', 'ਦੁੱਧ', 'କ୍ଷୀର', 'دودھ'
    ]
  },
  full_cream: {
    id: 'full_cream',
    name: 'Full Cream Milk',
    unit: 'L',
    price: 68,
    aliases: [
      'full cream', 'full-cream', 'malai', 'cream milk', 'gold', 'amul gold',
      'rich milk', 'gatti paalu', 'thick milk',
      'फुल क्रीम', 'मलाई', 'చిక్కని పాలు', 'மலாய்', 'ಕೆನೆ ಹಾಲು', 'ഫുൾ ക്രീം', 'ফুল ক্রিম', 'મલાઈ', 'ਮਲਾਈ', 'ଫୁଲ କ୍ରିମ', 'فل کریم'
    ]
  },
  curd: {
    id: 'curd',
    name: 'Fresh Curd (Dahi)',
    unit: 'pkt',
    price: 35,
    aliases: [
      'dahi', 'doi', 'curd', 'perugu', 'thayir', 'mosaru', 'yogurt',
      'दही', 'పెరుగు', 'தயிர்', 'ಮೊಸರು', 'തൈര്', 'দই', 'દહીં', 'ਦਹੀਂ', 'ଦହି', 'دہی'
    ]
  },
  buttermilk: {
    id: 'buttermilk',
    name: 'Buttermilk (Chaas)',
    unit: 'pkt',
    price: 20,
    aliases: [
      'chaas', 'tak', 'ghol', 'buttermilk', 'lassi', 'majjiga', 'majjige', 'mor', 'moru',
      'छाछ', 'लस्सी', 'मठ्ठा', 'మజ్జిగ', 'மோர்', 'ಮಜ್ಜಿಗೆ', 'മോര്', 'ঘোল', 'છાશ', 'ਲੱਸੀ', 'ଘୋଳ', 'لسی', 'چھاچھ'
    ]
  },
  paneer: {
    id: 'paneer',
    name: 'Fresh Paneer (200g)',
    unit: 'pkt',
    price: 90,
    aliases: [
      'paneer', 'cottage cheese', 'chhena',
      'पनीर', 'పనీర్', 'பன்னீர்', 'ಪನೀರ್', 'പനീർ', 'পনির', 'પનીર', 'ਪਨੀਰ', 'ପନିର', 'پنیر'
    ]
  }
};

const NUMBER_WORDS = {
  aadha: 0.5, half: 0.5, ara: 0.5, ardha: 0.5, आधा: 0.5, అర: 0.5, அரை: 0.5, ಅರ್ಧ: 0.5, അര: 0.5, অর্ধেক: 0.5, અડધું: 0.5, ਅੱਧਾ: 0.5, ଅଧା: 0.5, آدھا: 0.5,
  ek: 1, one: 1, okati: 1, ondru: 1, ondu: 1, एक: 1, ఒకటి: 1, ஒன்று: 1, ಒಂದು: 1, ഒന്ന്: 1, এক: 1, એક: 1, ਇੱਕ: 1, ଏକ: 1, ایک: 1,
  do: 2, two: 2, rendu: 2, irandu: 2, eradu: 2, dui: 2, be: 2, दो: 2, రెండు: 2, இரண்டு: 2, ಎರಡು: 2, രണ്ട്: 2, দুই: 2, બે: 2, ਦੋ: 2, ଦୁଇ: 2, دو: 2,
  teen: 3, three: 3, moodu: 3, moondru: 3, mooru: 3, tin: 3, tran: 3, तीन: 3, మూడు: 3, மூன்று: 3, ಮೂರು: 3, മൂന്ന്: 3, তিন: 3, ત્રણ: 3, ਤਿੰਨ: 3, ତିନି: 3, تین: 3,
  chaar: 4, four: 4, naalugu: 4, naangu: 4, naalku: 4, char: 4, चार: 4, నాలుగు: 4, நான்கு: 4, ನಾಲ್ಕು: 4, നാല്: 4, চার: 4, ચાર: 4, ਚਾਰ: 4, ଚାରି: 4, چار: 4,
  paanch: 5, five: 5, aidu: 5, ainthu: 5, panch: 5, पांच: 5, पाँच: 5, ఐదు: 5, ஐந்து: 5, ಐದು: 5, അഞ്ച്: 5, পাঁচ: 5, પાંચ: 5, ਪੰਜ: 5, ପାଞ୍ଚ: 5, پانچ: 5,
  chhe: 6, six: 6, aaru: 6, छह: 6, ಆರು: 6, ആറ്: 6, ছয়: 6, ছয়: 6, ਛੇ: 6,
  saat: 7, seven: 7, edu: 7, ezhu: 7, सात: 7, ஏழு: 7, ಏಳು: 7, সাত: 7,
  aath: 8, eight: 8, enimidi: 8, ettu: 8, आठ: 8, ಎಂಟು: 8, আট: 8,
  nau: 9, nine: 9, tommidi: 9, नौ: 9, ಒಂಬತ್ತು: 9, নয়: 9,
  das: 10, ten: 10, padi: 10, patthu: 10, दस: 10, పది: 10, பத்து: 10, ಹತ್ತು: 10, দশ: 10
};

const PAUSE_WORDS = [
  'pause', 'skip', 'band', 'bandh', 'bondho', 'stop', 'mat bhejna', 'mat bhejo',
  'nahi chahiye', 'cancel', 'off', 'nahi', 'roko', 'no milk', 'dont send', "don't send",
  'aapu', 'vaddu', 'niruthu', 'vendam', 'beda', 'nako', 'band karo', 'rok do',
  'बंद', 'मत भेजना', 'मत भेजो', 'नहीं चाहिए', 'रोको',
  'ఆపు', 'వద్దు', 'ఆపండి',
  'நிறுத்து', 'வேண்டாம்',
  'ನಿಲ್ಲಿಸು', 'ಬೇಡ',
  'നിർത്തൂ', 'വേണ്ട',
  'বন্ধ', 'লাগবে না',
  'थांबवा', 'नको',
  'બંધ', 'નથી જોઈતું',
  'ਬੰਦ', 'ਨਹੀਂ ਚਾਹੀਦਾ',
  'ବନ୍ଦ', 'ଦରକାର ନାହିଁ',
  'بند', 'مت بھیجو', 'نہیں چاہیے'
];

const ADD_WORDS = [
  'add', 'extra', 'bhejo', 'bhej do', 'chahiye', 'send', 'order', 'book',
  'laao', 'dena', 'de do', 'resume', 'start', 'chalu', 'pampu', 'kaavali',
  'anuppu', 'kodu', 'pathao', 'pathav',
  'भेजो', 'भेज दो', 'चाहिए', 'लाओ',
  'పంపు', 'కావాలి', 'పంపండి',
  'அனுப்பு', 'வேண்டும்',
  'ಕಳಿಸು', 'ಬೇಕು',
  'അയക്കൂ', 'വേണം',
  'পাঠাও', 'দিন', 'চাই',
  'पाठवा', 'हवे',
  'મોકલો', 'જોઈએ',
  'ਭੇਜੋ', 'ਚਾਹੀਦਾ',
  'ପଠାଅ', 'ଦରକାର',
  'بھیجو', 'چاہیے', 'بھیجیں'
];

const BILL_WORDS = [
  'bill', 'hisaab', 'hisab', 'udhaar', 'total', 'kitna', 'balance', 'due',
  'amount', 'lekka', 'kanakku', 'baaki',
  'बिल', 'हिसाब', 'उधार', 'बाकी',
  'బిల్', 'లెక్క', 'బిల్లు',
  'பில்', 'கணக்கு',
  'ಬಿಲ್', 'ಲೆಕ್ಕ',
  'ബിൽ', 'കണക്ക്',
  'বিল', 'হিসাব', 'বাকি',
  'बिल', 'हिशोब',
  'બિલ', 'હિસાબ',
  'ਬਿੱਲ', 'ਹਿਸਾਬ',
  'ବିଲ୍', 'ହିସାବ',
  'بل', 'حساب', 'ادھار'
];

const TODAY_REGEX = /(aaj|today|shaam|evening|tonight|abhi|ivvala|eeroju|inniku|indru|ivattu|aaje|आज|शाम|ఇవ్వాళ|ఈరోజు|இன்று|ಇಂದು|ഇന്ന്|আজ|आता|આજે|ਅੱਜ|ଆଜି|آج)/;
const TOMORROW_REGEX = /(kal|tomorrow|subah|morning|repu|naalai|naale|udya|aavtikale|कल|सुबह|రేపు|நாளை|ನಾಳೆ|നാളെ|কাল|उद्या|આવતીકાલે|ਕੱਲ੍ਹ|କାଲି|کل)/;

const INDIC_ZERO_CODES = [0x0966, 0x09e6, 0x0a66, 0x0ae6, 0x0b66, 0x0be6, 0x0c66, 0x0ce6, 0x0d66, 0x0660, 0x06f0];

function normalizeIndicDigits(str) {
  return str.replace(/[\u0660-\u0669\u06F0-\u06F9\u0966-\u096F\u09E6-\u09EF\u0A66-\u0A6F\u0AE6-\u0AEF\u0B66-\u0B6F\u0BE6-\u0BEF\u0C66-\u0C6F\u0CE6-\u0CEF\u0D66-\u0D6F]/g, (ch) => {
    const code = ch.charCodeAt(0);
    for (const zero of INDIC_ZERO_CODES) {
      if (code >= zero && code <= zero + 9) return String(code - zero);
    }
    return ch;
  });
}

function normalizeText(text) {
  return normalizeIndicDigits(String(text || ''))
    .toLowerCase()
    .replace(/[^\w\s.,،।\u0600-\u06FF\u0900-\u0DFF]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractQuantity(clause) {
  const digitMatch = clause.match(/(\d+(?:\.\d+)?)/);
  if (digitMatch) return parseFloat(digitMatch[1]);
  const tokens = clause.split(' ');
  for (const token of tokens) {
    if (Object.prototype.hasOwnProperty.call(NUMBER_WORDS, token)) {
      return NUMBER_WORDS[token];
    }
  }
  return 1;
}

function extractProduct(clause, products = DEFAULT_PRODUCTS) {
  const orderedKeys = ['full_cream', 'curd', 'buttermilk', 'paneer', 'toned_milk'];
  for (const key of orderedKeys) {
    const product = products[key];
    if (!product) continue;
    for (const alias of product.aliases) {
      if (clause.includes(alias)) return product;
    }
  }
  return null;
}

function extractDay(clause, fallbackDay = 'tomorrow') {
  if (TODAY_REGEX.test(clause)) return 'today';
  if (TOMORROW_REGEX.test(clause)) return 'tomorrow';
  return fallbackDay;
}

function hasAny(clause, words) {
  return words.some((w) => clause.includes(w));
}

function parseCustomerVoice(transcript, options = {}) {
  const products = options.products || DEFAULT_PRODUCTS;
  const confirmThreshold = Number(options.confirmThreshold ?? 5);
  const t = getTemplate(options.language || 'en-IN');
  const clean = normalizeText(transcript);

  if (!clean || clean.length < 2) {
    return {
      understood: false,
      reason: 'empty_or_noisy',
      actions: [],
      spokenReply: t.noisy
    };
  }

  if (hasAny(clean, BILL_WORDS) && !hasAny(clean, ADD_WORDS) && !hasAny(clean, PAUSE_WORDS)) {
    return {
      understood: true,
      actions: [{ type: 'check_bill' }],
      needsConfirmation: false
    };
  }

  const clauses = clean
    .split(/(?:^|\s)(?:aur|and|par|but|lekin|then|also|mariyu|matrum|mattu|ani|ane|और|तथा|మరియు|மற்றும்|ಮತ್ತು|ഒപ്പം|এবং|आणि|અને|ਅਤੇ|ଏବଂ|اور)(?=\s|$)|[,،।]/)
    .map((c) => c.trim())
    .filter(Boolean);

  const actions = [];
  let lastDay = 'tomorrow';

  for (const clause of clauses) {
    const day = extractDay(clause, lastDay);
    lastDay = day;

    const isPause = hasAny(clause, PAUSE_WORDS);
    const isAdd = hasAny(clause, ADD_WORDS);
    let product = extractProduct(clause, products);

    if (!product && (isPause || isAdd)) {
      product = products.toned_milk;
    }
    if (!product) continue;

    const qty = extractQuantity(clause);
    if (isPause) {
      actions.push({
        type: 'pause',
        day,
        productId: product.id,
        productName: product.name,
        quantity: qty,
        unit: product.unit
      });
    } else {
      actions.push({
        type: 'add_once',
        day,
        productId: product.id,
        productName: product.name,
        quantity: qty,
        unit: product.unit,
        price: product.price
      });
    }
  }

  if (actions.length === 0) {
    return {
      understood: false,
      reason: 'unrecognized_intent',
      actions: [],
      spokenReply: t.unrecognized
    };
  }

  const largeAction = actions.find((a) => a.quantity > confirmThreshold);
  if (largeAction) {
    const dayLabel = largeAction.day === 'today' ? t.todayWord : t.tomorrowWord;
    return {
      understood: true,
      needsConfirmation: true,
      confirmationPrompt: t.confirmLarge(dayLabel, largeAction.quantity, largeAction.unit, largeAction.productName),
      actions
    };
  }

  return {
    understood: true,
    needsConfirmation: false,
    actions
  };
}

function parseVendorVoice(transcript, options = {}) {
  const t = getTemplate(options.language || 'en-IN');
  const clean = normalizeText(transcript);
  if (!clean || clean.length < 3) {
    return {
      understood: false,
      spokenReply: t.vendorNoisy
    };
  }

  if (/(route|summary|sunao|list|morning|aaj ka|रूट|सुनाओ|రూట్|ரூட்|ರೂಟ್|റൂട്ട്|রুট|मार्ग|રૂટ|ਰੂਟ|ରୁଟ୍|روٹ)/.test(clean) && !/(flat|house|फ्लैट|ఫ్లాట్|பிளாட்|ಫ್ಲ್ಯಾಟ್|\d{3})/.test(clean)) {
    return { understood: true, type: 'read_route' };
  }

  const flatMatch = clean.match(/(?:flat|house|ghar|room|फ्लैट|ఫ్లాట్|பிளாட்|ಫ್ಲ್ಯಾಟ್|ഫ്ലാറ്റ്|ফ্ল্যাট|ફ્લેટ|ਫਲੈਟ|ଫ୍ଲାଟ୍|فلیٹ)?\s*(\d{3})/);
  if (!flatMatch) {
    return {
      understood: false,
      spokenReply: t.vendorNoFlat
    };
  }

  const flat = flatMatch[1];

  if (/(not home|nahi mila|locked|absent|missed|ghar pe nahi|ledu|illai|घर पर नहीं|नहीं मिला|ఇంట్లో లేరు|வீட்டில் இல்லை|ಮನೆಯಲ್ಲಿ ಇಲ್ಲ|വീട്ടിൽ ഇല്ല|বাড়িতে নেই|घरी नाही|ઘરે નથી|ਘਰ ਨਹੀਂ|ଘରେ ନାହାନ୍ତି|گھر پر نہیں)/.test(clean)) {
    return { understood: true, type: 'mark_missed', flat };
  }

  const cashMatch = clean.match(/(\d+)\s*(?:rupees|rupay|rs|cash|paid|mila|रुपये|कैश|नकद|రూపాయలు|నగదు|ரூபாய்|रुपये|روپے|نقد)/);
  const cashPaid = cashMatch ? parseInt(cashMatch[1], 10) : 0;

  return {
    understood: true,
    type: 'mark_delivered',
    flat,
    cashPaid
  };
}

module.exports = {
  PRODUCTS: DEFAULT_PRODUCTS,
  parseCustomerVoice,
  parseVendorVoice
};
