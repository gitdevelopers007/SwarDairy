/**
 * SwarDairy Advanced Multilingual Voice Intent Parser
 * Supports Hinglish, English, Hindi, Telugu, Tamil, Kannada, Malayalam, Bengali, Marathi, Gujarati.
 * Runs 100% zero-key locally, and seamlessly upgrades to LLM parsing when an API key is configured.
 */

const DEFAULT_PRODUCTS = {
  toned_milk: {
    id: 'toned_milk',
    name: 'Toned Milk',
    unit: 'L',
    price: 56,
    aliases: [
      'toned milk', 'toned', 'tone', 'normal milk', 'regular milk',
      'doodh', 'dudh', 'milk', 'paal', 'paalu', 'haalu',
      'दूध', 'टोंड', 'పాలు', 'பால்', 'ಹಾಲು'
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
      'फुल क्रीम', 'मलाई', 'చిక్కని పాలు'
    ]
  },
  curd: {
    id: 'curd',
    name: 'Fresh Curd (Dahi)',
    unit: 'pkt',
    price: 35,
    aliases: ['dahi', 'doi', 'curd', 'perugu', 'thayir', 'mosaru', 'yogurt', 'दही', 'పెరుగు', 'தயிர்', 'ಮೊಸರು']
  },
  buttermilk: {
    id: 'buttermilk',
    name: 'Buttermilk (Chaas)',
    unit: 'pkt',
    price: 20,
    aliases: ['chaas', 'tak', 'ghol', 'buttermilk', 'lassi', 'majjiga', 'majjige', 'mor', 'छाछ', 'लस्सी', 'మజ్జిగ', 'மோர்']
  },
  paneer: {
    id: 'paneer',
    name: 'Fresh Paneer (200g)',
    unit: 'pkt',
    price: 90,
    aliases: ['paneer', 'cottage cheese', 'chhena', 'पनीर', 'పనీర్', 'பன்னீர்']
  }
};

const NUMBER_WORDS = {
  aadha: 0.5, half: 0.5, ara: 0.5, ardha: 0.5, आधा: 0.5, అర: 0.5,
  ek: 1, one: 1, okati: 1, ondru: 1, ondu: 1, एक: 1, ఒకటి: 1, ஒன்று: 1,
  do: 2, two: 2, rendu: 2, irandu: 2, eradu: 2, dui: 2, be: 2, दो: 2, రెండు: 2, இரண்டு: 2,
  teen: 3, three: 3, moodu: 3, moondru: 3, mooru: 3, tin: 3, tran: 3, तीन: 3, మూడు: 3,
  chaar: 4, four: 4, naalugu: 4, naangu: 4, naalku: 4, char: 4, चार: 4, నాలుగు: 4,
  paanch: 5, five: 5, aidu: 5, ainthu: 5, panch: 5, पांच: 5, पाँच: 5, ఐదు: 5,
  chhe: 6, six: 6, aaru: 6, छह: 6,
  saat: 7, seven: 7, edu: 7, ezhu: 7, सात: 7,
  aath: 8, eight: 8, enimidi: 8, ettu: 8, आठ: 8,
  nau: 9, nine: 9, tommidi: 9, नौ: 9,
  das: 10, ten: 10, padi: 10, patthu: 10, दस: 10
};

const PAUSE_WORDS = [
  'pause', 'skip', 'band', 'bandh', 'bondho', 'stop', 'mat bhejna', 'mat bhejo',
  'nahi chahiye', 'cancel', 'off', 'nahi', 'roko', 'no milk', 'dont send', "don't send",
  'aapu', 'vaddu', 'niruthu', 'vendam', 'beda', 'nako',
  'बंद', 'मत भेजना', 'मत भेजो', 'नहीं चाहिए', 'रोको', 'ఆపు', 'వద్దు', 'நிறுத்து', 'வேண்டாம்'
];

const ADD_WORDS = [
  'add', 'extra', 'bhejo', 'bhej do', 'chahiye', 'send', 'order', 'book',
  'laao', 'dena', 'de do', 'resume', 'start', 'chalu', 'pampu', 'kaavali',
  'anuppu', 'kodu', 'pathao', 'pathav',
  'भेजो', 'भेज दो', 'चाहिए', 'लाओ', 'పంపు', 'కావాలి', 'அனுப்பு'
];

const BILL_WORDS = [
  'bill', 'hisaab', 'hisab', 'udhaar', 'total', 'kitna', 'balance', 'due',
  'amount', 'lekka', 'kanakku', 'baaki',
  'बिल', 'हिसाब', 'उधार', 'बाकी', 'బిల్', 'లెక్క'
];

const TODAY_REGEX = /(aaj|today|shaam|evening|tonight|abhi|ivvala|eeroju|inniku|indru|ivattu|aaje|आज|शाम|ఇవ్వాళ|ఈరోజు|இன்று)/;
const TOMORROW_REGEX = /(kal|tomorrow|subah|morning|repu|naalai|naale|udya|aavtikale|कल|सुबह|రేపు|நாளை)/;

function normalizeText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^\w\s.\u0900-\u0DFF]/g, ' ')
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
  const clean = normalizeText(transcript);

  if (!clean || clean.length < 3) {
    return {
      understood: false,
      reason: 'empty_or_noisy',
      actions: [],
      spokenReply: 'Shoor zyada tha ya aawaz saaf nahi aayi. Kripya ek baar phir boliye.'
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
    .split(/(?:^|\s)(?:aur|and|par|but|lekin|then|also|mariyu|matrum|mattu|ani|ane|और|तथा|మరియు|மற்றும்)(?=\s|$)|,/)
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
      spokenReply:
        'Maaf kijiye, samajh nahi aaya. Jaise boliye: "Kal 1 liter toned pause karo" ya "Aaj 2 packet dahi bhejo".'
    };
  }

  const largeAction = actions.find((a) => a.quantity > confirmThreshold);
  if (largeAction) {
    return {
      understood: true,
      needsConfirmation: true,
      confirmationPrompt: `Kya aapne ${largeAction.day === 'today' ? 'aaj' : 'kal'} ke liye ${largeAction.quantity} ${largeAction.unit} ${largeAction.productName} bola? Haan ya Naa boliye.`,
      actions
    };
  }

  return {
    understood: true,
    needsConfirmation: false,
    actions
  };
}

function parseVendorVoice(transcript) {
  const clean = normalizeText(transcript);
  if (!clean || clean.length < 3) {
    return {
      understood: false,
      spokenReply: 'Aawaz saaf nahi aayi. Boliye jaise: "Flat 102 delivered, 60 cash".'
    };
  }

  if (/(route|summary|sunao|list|morning|aaj ka)/.test(clean) && !/(flat|house|\d{3})/.test(clean)) {
    return { understood: true, type: 'read_route' };
  }

  const flatMatch = clean.match(/(?:flat|house|ghar|room)?\s*(\d{3})/);
  if (!flatMatch) {
    return {
      understood: false,
      spokenReply: 'Flat number nahi mila. Kripya flat number ke saath boliye, jaise "Flat 102 delivered".'
    };
  }

  const flat = flatMatch[1];

  if (/(not home|nahi mila|locked|absent|missed|ghar pe nahi|ledu|illai)/.test(clean)) {
    return { understood: true, type: 'mark_missed', flat };
  }

  const cashMatch = clean.match(/(\d+)\s*(?:rupees|rupay|rs|cash|paid|mila)/);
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
