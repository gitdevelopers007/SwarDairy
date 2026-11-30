/**
 * Localized voice reply & route summary formatter for SwarDairy's 12 Indian languages.
 * Defaults to Hinglish (en-IN) so existing demo scripts stay unchanged.
 */

const LOCAL_PRODUCTS = {
  'en-IN': { toned_milk: 'Toned Milk', full_cream: 'Full Cream Milk', curd: 'Fresh Curd (Dahi)', buttermilk: 'Buttermilk (Chaas)', paneer: 'Fresh Paneer (200g)' },
  'hi-IN': { toned_milk: 'टोंड दूध', full_cream: 'फुल क्रीम दूध', curd: 'ताज़ा दही', buttermilk: 'छाछ', paneer: 'ताज़ा पनीर' },
  'te-IN': { toned_milk: 'టోన్డ్ పాలు', full_cream: 'ఫుల్ క్రీమ్ పాలు', curd: 'పెరుగు', buttermilk: 'మజ్జిగ', paneer: 'పనీర్' },
  'ta-IN': { toned_milk: 'டோன்ட் பால்', full_cream: 'ஃபுல் கிரீம் பால்', curd: 'தயிர்', buttermilk: 'மோர்', paneer: 'பன்னீர்' },
  'kn-IN': { toned_milk: 'ಟೋನ್ಡ್ ಹಾಲು', full_cream: 'ಫುಲ್ ಕ್ರೀಮ್ ಹಾಲು', curd: 'ಮೊಸರು', buttermilk: 'ಮಜ್ಜಿಗೆ', paneer: 'ಪನೀರ್' },
  'ml-IN': { toned_milk: 'ടോൺഡ് പാൽ', full_cream: 'ഫുൾ ക്രീം പാൽ', curd: 'തൈര്', buttermilk: 'മോര്', paneer: 'പനീർ' },
  'bn-IN': { toned_milk: 'টোন্ড দুধ', full_cream: 'ফুল ক্রিম দুধ', curd: 'দই', buttermilk: 'ঘোল', paneer: 'পনির' },
  'mr-IN': { toned_milk: 'टोन्ड दूध', full_cream: 'फुल क्रीम दूध', curd: 'दही', buttermilk: 'ताक', paneer: 'पनीर' },
  'gu-IN': { toned_milk: 'ટોન્ડ દૂધ', full_cream: 'ફુલ ક્રીમ દૂધ', curd: 'દહીં', buttermilk: 'છાશ', paneer: 'પનીર' },
  'pa-IN': { toned_milk: 'ਟੋਂਡ ਦੁੱਧ', full_cream: 'ਫੁੱਲ ਕਰੀਮ ਦੁੱਧ', curd: 'ਦਹੀਂ', buttermilk: 'ਲੱਸੀ', paneer: 'ਪਨੀਰ' },
  'or-IN': { toned_milk: 'ଟୋନ୍ଡ କ୍ଷୀର', full_cream: 'ଫୁଲ୍ କ୍ରିମ୍ କ୍ଷୀର', curd: 'ଦହି', buttermilk: 'ଘୋଳ', paneer: 'ପନିର' },
  'ur-IN': { toned_milk: 'ٹونڈ دودھ', full_cream: 'فل کریم دودھ', curd: 'دہی', buttermilk: 'لسی', paneer: 'پنیر' }
};

const UNIT_MAP = {
  'en-IN': { L: 'L', pkt: 'pkt' },
  'hi-IN': { L: 'लीटर', pkt: 'पैकेट' },
  'te-IN': { L: 'లీటర్', pkt: 'ప్యాకెట్' },
  'ta-IN': { L: 'லிட்டர்', pkt: 'பாக்கெட்' },
  'kn-IN': { L: 'ಲೀಟರ್', pkt: 'ಪ್ಯಾಕೆಟ್' },
  'ml-IN': { L: 'ലിറ്റർ', pkt: 'പാക്കറ്റ്' },
  'bn-IN': { L: 'লিটার', pkt: 'প্যাকেট' },
  'mr-IN': { L: 'लिटर', pkt: 'पॅकेट' },
  'gu-IN': { L: 'લિટર', pkt: 'પેકેટ' },
  'pa-IN': { L: 'ਲੀਟਰ', pkt: 'ਪੈਕੇਟ' },
  'or-IN': { L: 'ଲିଟର', pkt: 'ପ୍ୟାକେଟ୍' },
  'ur-IN': { L: 'لیٹر', pkt: 'پیکٹ' }
};

const ROUTE_VOCAB = {
  'en-IN': { liter: 'liter', toned: 'toned', fullCream: 'full cream', extraOne: 'extra packet', extraMany: 'extra packets', none: 'no milk scheduled', pausedForTomorrow: (flats) => `, ${flats} paused for tomorrow` },
  'hi-IN': { liter: 'लीटर', toned: 'टोंड', fullCream: 'फुल क्रीम', extraOne: 'अतिरिक्त पैकेट', extraMany: 'अतिरिक्त पैकेट', none: 'कोई दूध नहीं', pausedForTomorrow: (flats) => `, ${flats} कल बंद` },
  'te-IN': { liter: 'లీటర్', toned: 'టోన్డ్', fullCream: 'ఫుల్ క్రీమ్', extraOne: 'అదనపు ప్యాకెట్', extraMany: 'అదనపు ప్యాకెట్లు', none: 'పాలు లేవు', pausedForTomorrow: (flats) => `, ${flats} రేపు ఆపబడింది` },
  'ta-IN': { liter: 'லிட்டர்', toned: 'டோன்ட்', fullCream: 'ஃபுல் கிரீம்', extraOne: 'கூடுதல் பாக்கெட்', extraMany: 'கூடுதல் பாக்கெட்டுகள்', none: 'பால் இல்லை', pausedForTomorrow: (flats) => `, ${flats} நாளை நிறுத்தம்` },
  'kn-IN': { liter: 'ಲೀಟರ್', toned: 'ಟೋನ್ಡ್', fullCream: 'ಫುಲ್ ಕ್ರೀಮ್', extraOne: 'ಹೆಚ್ಚುವರಿ ಪ್ಯಾಕೆಟ್', extraMany: 'ಹೆಚ್ಚುವರಿ ಪ್ಯಾಕೆಟ್‌ಗಳು', none: 'ಹಾಲು ಇಲ್ಲ', pausedForTomorrow: (flats) => `, ${flats} ನಾಳೆ ನಿಲ್ಲಿಸಿದೆ` },
  'ml-IN': { liter: 'ലിറ്റർ', toned: 'ടോൺഡ്', fullCream: 'ഫുൾ ക്രീം', extraOne: 'അധിക പാക്കറ്റ്', extraMany: 'അധിക പാക്കറ്റുകൾ', none: 'പാൽ ഇല്ല', pausedForTomorrow: (flats) => `, ${flats} നാളെ നിർത്തി` },
  'bn-IN': { liter: 'লিটার', toned: 'টোন্ড', fullCream: 'ফুল ক্রিম', extraOne: 'অতিরিক্ত প্যাকেট', extraMany: 'অতিরিক্ত প্যাকেট', none: 'দুধ নেই', pausedForTomorrow: (flats) => `, ${flats} কাল বন্ধ` },
  'mr-IN': { liter: 'लिटर', toned: 'टोन्ड', fullCream: 'फुल क्रीम', extraOne: 'अतिरिक्त पॅकेट', extraMany: 'अतिरिक्त पॅकेट्स', none: 'दूध नाही', pausedForTomorrow: (flats) => `, ${flats} उद्या बंद` },
  'gu-IN': { liter: 'લિટર', toned: 'ટોન્ડ', fullCream: 'ફુલ ક્રીમ', extraOne: 'વધારાનું પેકેટ', extraMany: 'વધારાના પેકેટ', none: 'દૂધ નથી', pausedForTomorrow: (flats) => `, ${flats} કાલે બંધ` },
  'pa-IN': { liter: 'ਲੀਟਰ', toned: 'ਟੋਂਡ', fullCream: 'ਫੁੱਲ ਕਰੀਮ', extraOne: 'ਵਾਧੂ ਪੈਕੇਟ', extraMany: 'ਵਾਧੂ ਪੈਕੇਟ', none: 'ਦੁੱਧ ਨਹੀਂ', pausedForTomorrow: (flats) => `, ${flats} ਕੱਲ੍ਹ ਬੰਦ` },
  'or-IN': { liter: 'ଲିଟର', toned: 'ଟୋନ୍ଡ', fullCream: 'ଫୁଲ୍ କ୍ରିମ୍', extraOne: 'ଅତିରିକ୍ତ ପ୍ୟାକେଟ୍', extraMany: 'ଅତିରିକ୍ତ ପ୍ୟାକେଟ୍', none: 'କ୍ଷୀର ନାହିଁ', pausedForTomorrow: (flats) => `, ${flats} କାଲି ବନ୍ଦ` },
  'ur-IN': { liter: 'لیٹر', toned: 'ٹونڈ', fullCream: 'فل کریم', extraOne: 'اضافی پیکٹ', extraMany: 'اضافی پیکٹ', none: 'دودھ نہیں', pausedForTomorrow: (flats) => `, ${flats} کل بند` }
};

function formatRouteSummary(laneBreakdown, language = 'en-IN') {
  const v = ROUTE_VOCAB[language] || ROUTE_VOCAB['en-IN'];
  const parts = laneBreakdown.map((l) => {
    const items = [];
    if (l.toned) items.push(`${l.toned} ${v.liter} ${v.toned}`);
    if (l.fullCream) items.push(`${l.fullCream} ${v.liter} ${v.fullCream}`);
    if (l.extras) items.push(`${l.extras} ${l.extras === 1 ? v.extraOne : v.extraMany}`);
    const pausedNote = l.paused.length ? v.pausedForTomorrow(l.paused.join(', ')) : '';
    return `${l.lane}: ${items.join(', ') || v.none}${pausedNote}`;
  });
  return parts.join('. ') + '.';
}

function getLocalizedProduct(language, productId, fallbackName, fallbackUnit) {
  const prodName = LOCAL_PRODUCTS[language]?.[productId] || fallbackName;
  const unitName = UNIT_MAP[language]?.[fallbackUnit] || fallbackUnit;
  return { prodName, unitName };
}

const TEMPLATES = {
  'en-IN': {
    noisy: 'Shoor zyada tha ya aawaz saaf nahi aayi. Kripya ek baar phir boliye.',
    unrecognized: 'Maaf kijiye, samajh nahi aaya. Jaise boliye: "Kal 1 liter toned pause karo" ya "Aaj 2 packet dahi bhejo".',
    confirmLarge: (dayLabel, qty, unit, prod) =>
      `Kya aapne ${dayLabel} ke liye ${qty} ${unit} ${prod} bola? Haan ya Naa boliye.`,
    todayWord: 'aaj',
    tomorrowWord: 'kal',
    billReply: (name, total, paid, due) =>
      `${name}, aapka total monthly bill ₹${total} hai, ₹${paid} jama ho chuka hai, aur ₹${due} baaki hai.`,
    pauseTomorrow: (prod) => `Kal subah ka ${prod} pause kar diya hai`,
    pauseToday: (prod) => `Aaj ka ${prod} skip kar diya hai`,
    addOnce: (day, qty, unit, prod, cost) =>
      `${day === 'today' ? 'Aaj' : 'Kal'} ke liye ${qty} ${unit} ${prod} (₹${cost}) add ho gaya`,
    customerWrap: (parts, due) => `Theek hai! ${parts.join(', aur ')}. Abhi balance due: ₹${due}.`,
    vendorNoisy: 'Aawaz saaf nahi aayi. Boliye jaise: "Flat 102 delivered, 60 cash".',
    vendorNoFlat: 'Flat number nahi mila. Kripya flat number ke saath boliye, jaise "Flat 102 delivered".',
    vendorNotFound: (flat) => `Flat ${flat} list mein nahi mila.`,
    vendorMissed: (flat, name) => `Flat ${flat} (${name}) not home mark kar diya hai.`,
    vendorDeliveredCash: (flat, cash, rem) =>
      `Flat ${flat} delivered, ₹${cash} cash jama hua. Baaki udhaar: ₹${rem}.`,
    vendorDelivered: (flat, name) => `Flat ${flat} (${name}) delivered mark ho gaya.`,
    undo: 'Pichla action undo kar diya gaya hai.',
    cancelLarge: 'Theek hai, bada order cancel kar diya gaya hai.'
  },
  'hi-IN': {
    noisy: 'आवाज़ साफ़ नहीं आई। कृपया एक बार फिर बोलिए।',
    unrecognized: 'माफ़ कीजिए, समझ नहीं आया। बोलिए: "कल 1 लीटर दूध बंद करो" या "आज 2 दही भेजो"।',
    confirmLarge: (dayLabel, qty, unit, prod) =>
      `क्या आपने ${dayLabel} के लिए ${qty} ${unit} ${prod} बोला? हाँ या ना बोलिए।`,
    todayWord: 'आज',
    tomorrowWord: 'कल',
    billReply: (name, total, paid, due) =>
      `${name}, आपका कुल मासिक बिल ₹${total} है, ₹${paid} जमा हो चुका है, और ₹${due} बाकी है।`,
    pauseTomorrow: (prod) => `कल सुबह का ${prod} रोक दिया गया है`,
    pauseToday: (prod) => `आज का ${prod} छोड़ दिया गया है`,
    addOnce: (day, qty, unit, prod, cost) =>
      `${day === 'today' ? 'आज' : 'कल'} के लिए ${qty} ${unit} ${prod} (₹${cost}) जोड़ दिया गया`,
    customerWrap: (parts, due) => `ठीक है! ${parts.join(' और ')}. अभी बकाया: ₹${due}।`,
    vendorNoisy: 'आवाज़ साफ़ नहीं आई। बोलिए जैसे: "फ्लैट 102 डिलीवर, 60 कैश"।',
    vendorNoFlat: 'फ्लैट नंबर नहीं मिला। कृपया फ्लैट नंबर के साथ बोलिए।',
    vendorNotFound: (flat) => `फ्लैट ${flat} सूची में नहीं मिला।`,
    vendorMissed: (flat, name) => `फ्लैट ${flat} (${name}) घर पर नहीं चिह्नित किया गया।`,
    vendorDeliveredCash: (flat, cash, rem) =>
      `फ्लैट ${flat} डिलीवर हुआ, ₹${cash} नकद जमा। बकाया उधार: ₹${rem}।`,
    vendorDelivered: (flat, name) => `फ्लैट ${flat} (${name}) डिलीवर चिह्नित हो गया।`,
    undo: 'पिछला बदलाव वापस कर दिया गया है।',
    cancelLarge: 'ठीक है, बड़ा ऑर्डर रद्द कर दिया गया है।'
  },
  'te-IN': {
    noisy: 'మాట స్పష్టంగా వినిపించలేదు. దయచేసి మళ్లీ చెప్పండి.',
    unrecognized: 'క్షమించండి, అర్థం కాలేదు. ఇలా చెప్పండి: "రేపు 1 లీటర్ పాలు ఆపు" లేదా "ఇవ్వాళ 2 పెరుగు పంపు".',
    confirmLarge: (dayLabel, qty, unit, prod) =>
      `మీరు ${dayLabel} కోసం ${qty} ${unit} ${prod} కావాలన్నారా? అవును లేదా వద్దు అని చెప్పండి.`,
    todayWord: 'ఈరోజు',
    tomorrowWord: 'రేపు',
    billReply: (name, total, paid, due) =>
      `${name}, మీ నెలవారీ బిల్లు ₹${total}, ₹${paid} చెల్లించారు, ఇంకా ₹${due} బాకీ ఉంది.`,
    pauseTomorrow: (prod) => `రేపు ఉదయం ${prod} ఆపబడింది`,
    pauseToday: (prod) => `ఈరోజు ${prod} ఆపబడింది`,
    addOnce: (day, qty, unit, prod, cost) =>
      `${day === 'today' ? 'ఈరోజు' : 'రేపు'} కోసం ${qty} ${unit} ${prod} (₹${cost}) జోడించబడింది`,
    customerWrap: (parts, due) => `సరే! ${parts.join(', మరియు ')}. ప్రస్తుత బాకీ: ₹${due}.`,
    vendorNoisy: 'స్పష్టంగా వినిపించలేదు. ఉదాహరణకు: "Flat 102 delivered, 60 cash" అని చెప్పండి.',
    vendorNoFlat: 'ఫ్లాట్ నంబర్ వినిపించలేదు. దయచేసి ఫ్లాట్ నంబర్ చెప్పండి.',
    vendorNotFound: (flat) => `ఫ్లాట్ ${flat} జాబితాలో లేదు.`,
    vendorMissed: (flat, name) => `ఫ్లాట్ ${flat} (${name}) ఇంట్లో లేరు అని నమోదు చేయబడింది.`,
    vendorDeliveredCash: (flat, cash, rem) =>
      `ఫ్లాట్ ${flat} డెలివరీ అయింది, ₹${cash} నగదు జమ అయింది. మిగిలిన బాకీ: ₹${rem}.`,
    vendorDelivered: (flat, name) => `ఫ్లాట్ ${flat} (${name}) డెలివరీ అయింది.`,
    undo: 'చివరి మార్పు రద్దు చేయబడింది.',
    cancelLarge: 'సరే, పెద్ద ఆర్డర్ రద్దు చేయబడింది.'
  },
  'ta-IN': {
    noisy: 'குரல் தெளிவாகக் கேட்கவில்லை. தயவுசெய்து மீண்டும் சொல்லுங்கள்.',
    unrecognized: 'மன்னிக்கவும், புரியவில்லை. "நாளை 1 லிட்டர் பால் நிறுத்து" அல்லது "இன்று 2 தயிர் அனுப்பு" எனச் சொல்லுங்கள்.',
    confirmLarge: (dayLabel, qty, unit, prod) =>
      `${dayLabel}க்கு ${qty} ${unit} ${prod} கேட்டீர்களா? ஆமாம் அல்லது வேண்டாம் என்று சொல்லுங்கள்.`,
    todayWord: 'இன்று',
    tomorrowWord: 'நாளை',
    billReply: (name, total, paid, due) =>
      `${name}, உங்கள் மாத பில் ₹${total}, ₹${paid} செலுத்தப்பட்டது, மீதி ₹${due} உள்ளது.`,
    pauseTomorrow: (prod) => `நாளை காலை ${prod} நிறுத்தப்பட்டது`,
    pauseToday: (prod) => `இன்றைய ${prod} தவிர்க்கப்பட்டது`,
    addOnce: (day, qty, unit, prod, cost) =>
      `${day === 'today' ? 'இன்று' : 'நாளை'}க்கு ${qty} ${unit} ${prod} (₹${cost}) சேர்க்கப்பட்டது`,
    customerWrap: (parts, due) => `சரி! ${parts.join(', மற்றும் ')}. நிலுவை: ₹${due}.`,
    vendorNoisy: 'தெளிவாக இல்லை. "Flat 102 delivered, 60 cash" எனச் சொல்லுங்கள்.',
    vendorNoFlat: 'பிளாட் எண் கிடைக்கவில்லை. பிளாட் எண்ணுடன் சொல்லுங்கள்.',
    vendorNotFound: (flat) => `பிளாட் ${flat} பட்டியலில் இல்லை.`,
    vendorMissed: (flat, name) => `பிளாட் ${flat} (${name}) வீட்டில் இல்லை எனப் பதிவானது.`,
    vendorDeliveredCash: (flat, cash, rem) =>
      `பிளாட் ${flat} டெலிவரி ஆனது, ₹${cash} ரொக்கம் பெறப்பட்டது. மீதி: ₹${rem}.`,
    vendorDelivered: (flat, name) => `பிளாட் ${flat} (${name}) டெலிவரி செய்யப்பட்டது.`,
    undo: 'கடைசி செயல் மாற்றப்பட்டது.',
    cancelLarge: 'சரி, பெரிய ஆர்டர் ரத்து செய்யப்பட்டது.'
  },
  'kn-IN': {
    noisy: 'ಧ್ವನಿ ಸ್ಪಷ್ಟವಾಗಿ ಕೇಳಿಸಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೊಮ್ಮೆ ಹೇಳಿ.',
    unrecognized: 'ಕ್ಷಮಿಸಿ, ಅರ್ಥವಾಗಲಿಲ್ಲ. "ನಾಳೆ 1 ಲೀಟರ್ ಹಾಲು ನಿಲ್ಲಿಸು" ಅಥವಾ "ಇಂದು 2 ಮೊಸರು ಕಳಿಸು" ಎಂದು ಹೇಳಿ.',
    confirmLarge: (dayLabel, qty, unit, prod) =>
      `${dayLabel}ಗಾಗಿ ${qty} ${unit} ${prod} ಬೇಕೇ? ಹೌದು ಅಥವಾ ಬೇಡ ಎಂದು ಹೇಳಿ.`,
    todayWord: 'ಇಂದು',
    tomorrowWord: 'ನಾಳೆ',
    billReply: (name, total, paid, due) =>
      `${name}, ನಿಮ್ಮ ತಿಂಗಳ ಬಿಲ್ ₹${total}, ₹${paid} ಪಾವತಿಸಲಾಗಿದೆ, ಬಾಕಿ ₹${due} ಇದೆ.`,
    pauseTomorrow: (prod) => `ನಾಳೆ ಬೆಳಿಗ್ಗೆಯ ${prod} ನಿಲ್ಲಿಸಲಾಗಿದೆ`,
    pauseToday: (prod) => `ಇಂದಿನ ${prod} ಬಿಡಲಾಗಿದೆ`,
    addOnce: (day, qty, unit, prod, cost) =>
      `${day === 'today' ? 'ಇಂದು' : 'ನಾಳೆ'}ಗಾಗಿ ${qty} ${unit} ${prod} (₹${cost}) ಸೇರಿಸಲಾಗಿದೆ`,
    customerWrap: (parts, due) => `ಸರಿ! ${parts.join(' ಮತ್ತು ')}. ಬಾಕಿ: ₹${due}.`,
    vendorNoisy: 'ಧ್ವನಿ ಸ್ಪಷ್ಟವಾಗಿಲ್ಲ. "Flat 102 delivered, 60 cash" ಎಂದು ಹೇಳಿ.',
    vendorNoFlat: 'ಫ್ಲಾಟ್ ಸಂಖ್ಯೆ ಸಿಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಫ್ಲಾಟ್ ಸಂಖ್ಯೆ ಹೇಳಿ.',
    vendorNotFound: (flat) => `ಫ್ಲಾಟ್ ${flat} ಪಟ್ಟಿಯಲ್ಲಿಲ್ಲ.`,
    vendorMissed: (flat, name) => `ಫ್ಲಾಟ್ ${flat} (${name}) ಮನೆಯಲ್ಲಿ ಇಲ್ಲ ಎಂದು ಗುರುತಿಸಲಾಗಿದೆ.`,
    vendorDeliveredCash: (flat, cash, rem) =>
      `ಫ್ಲಾಟ್ ${flat} ವಿತರಿಸಲಾಗಿದೆ, ₹${cash} ನಗದು ಜಮಾ. ಬಾಕಿ: ₹${rem}.`,
    vendorDelivered: (flat, name) => `ಫ್ಲಾಟ್ ${flat} (${name}) ವಿತರಿಸಲಾಗಿದೆ.`,
    undo: 'ಹಿಂದಿನ ಕ್ರಿಯೆಯನ್ನು ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ.',
    cancelLarge: 'ಸರಿ, ದೊಡ್ಡ ಆರ್ಡರ್ ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ.'
  },
  'ml-IN': {
    noisy: 'ശബ്ദം വ്യക്തമായില്ല. ദയവായി വീണ്ടും പറയുക.',
    unrecognized: 'ക്ഷമിക്കണം, മനസ്സിലായില്ല. "നാളെ 1 ലിറ്റർ പാൽ നിർത്തൂ" അല്ലെങ്കിൽ "ഇന്ന് 2 തൈര് അയക്കൂ" എന്ന് പറയുക.',
    confirmLarge: (dayLabel, qty, unit, prod) =>
      `${dayLabel}ത്തേക്ക് ${qty} ${unit} ${prod} വേണോ? അതെ അല്ലെങ്കിൽ വേണ്ട എന്ന് പറയുക.`,
    todayWord: 'ഇന്ന്',
    tomorrowWord: 'നാളെ',
    billReply: (name, total, paid, due) =>
      `${name}, നിങ്ങളുടെ മാസ ബിൽ ₹${total} ആണ്, ₹${paid} അടച്ചു, ബാക്കി ₹${due}.`,
    pauseTomorrow: (prod) => `നാളെ രാവിലത്തെ ${prod} താൽക്കാലികമായി നിർത്തി`,
    pauseToday: (prod) => `ഇന്നത്തെ ${prod} ഒഴിവാക്കി`,
    addOnce: (day, qty, unit, prod, cost) =>
      `${day === 'today' ? 'ഇന്ന്' : 'നാളെ'}ത്തേക്ക് ${qty} ${unit} ${prod} (₹${cost}) ചേർത്തു`,
    customerWrap: (parts, due) => `ശരി! ${parts.join(', ')}. ബാക്കി തുക: ₹${due}.`,
    vendorNoisy: 'വ്യക്തമായില്ല. "Flat 102 delivered, 60 cash" എന്ന് പറയുക.',
    vendorNoFlat: 'ഫ്ലാറ്റ് നമ്പർ ലഭിച്ചില്ല. ഫ്ലാറ്റ് നമ്പർ പറയുക.',
    vendorNotFound: (flat) => `ഫ്ലാറ്റ് ${flat} പട്ടികയിൽ ഇല്ല.`,
    vendorMissed: (flat, name) => `ഫ്ലാറ്റ് ${flat} (${name}) വീട്ടിൽ ഇല്ല എന്ന് രേഖപ്പെടുത്തി.`,
    vendorDeliveredCash: (flat, cash, rem) =>
      `ഫ്ലാറ്റ് ${flat} നൽകി, ₹${cash} പണം ലഭിച്ചു. ബാക്കി: ₹${rem}.`,
    vendorDelivered: (flat, name) => `ഫ്ലാറ്റ് ${flat} (${name}) നൽകി എന്ന് രേഖപ്പെടുത്തി.`,
    undo: 'അവസാന മാറ്റം റദ്ദാക്കി.',
    cancelLarge: 'ശരി, വലിയ ഓർഡർ റദ്ദാക്കി.'
  },
  'bn-IN': {
    noisy: 'কথা স্পষ্ট শোনা যায়নি। অনুগ্রহ করে আবার বলুন।',
    unrecognized: 'দুঃখিত, বুঝতে পারিনি। বলুন: "কাল ১ লিটার দুধ বন্ধ করো" বা "আজ ২ প্যাকেট দই পাঠাও"।',
    confirmLarge: (dayLabel, qty, unit, prod) =>
      `আপনি কি ${dayLabel}-এর জন্য ${qty} ${unit} ${prod} বলেছেন? হ্যাঁ বা না বলুন।`,
    todayWord: 'আজ',
    tomorrowWord: 'কাল',
    billReply: (name, total, paid, due) =>
      `${name}, আপনার মোট মাসিক বিল ₹${total}, ₹${paid} জমা হয়েছে, এবং ₹${due} বাকি আছে।`,
    pauseTomorrow: (prod) => `কাল সকালের ${prod} বন্ধ করা হয়েছে`,
    pauseToday: (prod) => `আজকের ${prod} বাদ দেওয়া হয়েছে`,
    addOnce: (day, qty, unit, prod, cost) =>
      `${day === 'today' ? 'আজ' : 'কাল'}-এর জন্য ${qty} ${unit} ${prod} (₹${cost}) যোগ হয়েছে`,
    customerWrap: (parts, due) => `ঠিক আছে! ${parts.join(' এবং ')}. এখন বাকি: ₹${due}।`,
    vendorNoisy: 'স্পষ্ট শোনা যায়নি। বলুন: "Flat 102 delivered, 60 cash"।',
    vendorNoFlat: 'ফ্ল্যাট নম্বর পাওয়া যায়নি। অনুগ্রহ করে ফ্ল্যাট নম্বর বলুন।',
    vendorNotFound: (flat) => `ফ্ল্যাট ${flat} তালিকায় নেই।`,
    vendorMissed: (flat, name) => `ফ্ল্যাট ${flat} (${name}) বাড়িতে নেই চিহ্নিত হয়েছে।`,
    vendorDeliveredCash: (flat, cash, rem) =>
      `ফ্ল্যাট ${flat} ডেলিভারি হয়েছে, ₹${cash} নগদ জমা। বাকি ধার: ₹${rem}।`,
    vendorDelivered: (flat, name) => `ফ্ল্যাট ${flat} (${name}) ডেলিভারি চিহ্নিত হয়েছে।`,
    undo: 'শেষ কাজটি পূর্বাবস্থায় ফেরানো হয়েছে।',
    cancelLarge: 'ঠিক আছে, বড় অর্ডার বাতিল করা হয়েছে।'
  },
  'mr-IN': {
    noisy: 'आवाज स्पष्ट आला नाही. कृपया पुन्हा सांगा.',
    unrecognized: 'माफ करा, समजले नाही. असे बोला: "उद्या 1 लिटर दूध बंद करा" किंवा "आज 2 दही पाठवा".',
    confirmLarge: (dayLabel, qty, unit, prod) =>
      `तुम्ही ${dayLabel} साठी ${qty} ${unit} ${prod} सांगितले का? हो किंवा नाही बोला.`,
    todayWord: 'आज',
    tomorrowWord: 'उद्या',
    billReply: (name, total, paid, due) =>
      `${name}, तुमचे एकूण मासिक बिल ₹${total} आहे, ₹${paid} जमा झाले आहेत, आणि ₹${due} बाकी आहे.`,
    pauseTomorrow: (prod) => `उद्या सकाळचे ${prod} बंद केले आहे`,
    pauseToday: (prod) => `आजचे ${prod} वगळले आहे`,
    addOnce: (day, qty, unit, prod, cost) =>
      `${day === 'today' ? 'आज' : 'उद्या'} साठी ${qty} ${unit} ${prod} (₹${cost}) जोडले गेले`,
    customerWrap: (parts, due) => `ठीक आहे! ${parts.join(' आणि ')}. सध्या बाकी: ₹${due}.`,
    vendorNoisy: 'आवाज स्पष्ट नाही. असे बोला: "Flat 102 delivered, 60 cash".',
    vendorNoFlat: 'फ्लॅट नंबर मिळाला नाही. कृपया फ्लॅट नंबर सांगा.',
    vendorNotFound: (flat) => `फ्लॅट ${flat} यादीत सापडला नाही.`,
    vendorMissed: (flat, name) => `फ्लॅट ${flat} (${name}) घरी नाहीत असे नोंदवले.`,
    vendorDeliveredCash: (flat, cash, rem) =>
      `फ्लॅट ${flat} दिले, ₹${cash} रोख जमा. बाकी उधार: ₹${rem}.`,
    vendorDelivered: (flat, name) => `फ्लॅट ${flat} (${name}) डिलिव्हर नोंदवले गेले.`,
    undo: 'मागील बदल पूर्ववत केला आहे.',
    cancelLarge: 'ठीक आहे, मोठी ऑर्डर रद्द केली आहे.'
  },
  'gu-IN': {
    noisy: 'અવાજ સ્પષ્ટ આવ્યો નહીં. કૃપા કરીને ફરીથી બોલો.',
    unrecognized: 'માફ કરશો, સમજાયું નહીં. બોલો: "આવતીકાલે 1 લિટર દૂધ બંધ કરો" અથવા "આજે 2 દહીં મોકલો".',
    confirmLarge: (dayLabel, qty, unit, prod) =>
      `શું તમે ${dayLabel} માટે ${qty} ${unit} ${prod} કહ્યું? હા કે ના બોલો.`,
    todayWord: 'આજે',
    tomorrowWord: 'આવતીકાલે',
    billReply: (name, total, paid, due) =>
      `${name}, તમારું કુલ માસિક બિલ ₹${total} છે, ₹${paid} જમા થયા છે, અને ₹${due} બાકી છે.`,
    pauseTomorrow: (prod) => `આવતીકાલે સવારનું ${prod} બંધ કર્યું છે`,
    pauseToday: (prod) => `આજનું ${prod} બંધ કર્યું છે`,
    addOnce: (day, qty, unit, prod, cost) =>
      `${day === 'today' ? 'આજે' : 'આવતીકાલે'} માટે ${qty} ${unit} ${prod} (₹${cost}) ઉમેરાયું`,
    customerWrap: (parts, due) => `ઠીક છે! ${parts.join(' અને ')}. બાકી રકમ: ₹${due}.`,
    vendorNoisy: 'અવાજ સ્પષ્ટ નથી. બોલો: "Flat 102 delivered, 60 cash".',
    vendorNoFlat: 'ફ્લેટ નંબર મળ્યો નથી. કૃપા કરીને ફ્લેટ નંબર બોલો.',
    vendorNotFound: (flat) => `ફ્લેટ ${flat} યાદીમાં નથી.`,
    vendorMissed: (flat, name) => `ફ્લેટ ${flat} (${name}) ઘરે નથી નોંધાયું.`,
    vendorDeliveredCash: (flat, cash, rem) =>
      `ફ્લેટ ${flat} ડિલિવર થયું, ₹${cash} રોકડ જમા. બાકી ઉધાર: ₹${rem}.`,
    vendorDelivered: (flat, name) => `ફ્લેટ ${flat} (${name}) ડિલિવર નોંધાયું.`,
    undo: 'છેલ્લો ફેરફાર રદ કરવામાં આવ્યો છે.',
    cancelLarge: 'ઠીક છે, મોટો ઓર્ડર રદ કરવામાં આવ્યો છે.'
  },
  'pa-IN': {
    noisy: 'ਆਵਾਜ਼ ਸਾਫ਼ ਨਹੀਂ ਆਈ। ਕਿਰਪਾ ਕਰਕੇ ਦੁਬਾਰਾ ਬੋਲੋ।',
    unrecognized: 'ਮਾਫ਼ ਕਰਨਾ, ਸਮਝ ਨਹੀਂ ਆਇਆ। ਬੋਲੋ: "ਕੱਲ੍ਹ 1 ਲੀਟਰ ਦੁੱਧ ਬੰਦ ਕਰੋ" ਜਾਂ "ਅੱਜ 2 ਦਹੀਂ ਭੇਜੋ"।',
    confirmLarge: (dayLabel, qty, unit, prod) =>
      `ਕੀ ਤੁਸੀਂ ${dayLabel} ਲਈ ${qty} ${unit} ${prod} ਬੋਲਿਆ? ਹਾਂ ਜਾਂ ਨਾਂਹ ਬੋਲੋ।`,
    todayWord: 'ਅੱਜ',
    tomorrowWord: 'ਕੱਲ੍ਹ',
    billReply: (name, total, paid, due) =>
      `${name}, ਤੁਹਾਡਾ ਕੁੱਲ ਮਹੀਨਾਵਾਰ ਬਿੱਲ ₹${total} ਹੈ, ₹${paid} ਜਮ੍ਹਾਂ ਹੋ ਚੁੱਕੇ ਹਨ, ਅਤੇ ₹${due} ਬਾਕੀ ਹੈ।`,
    pauseTomorrow: (prod) => `ਕੱਲ੍ਹ ਸਵੇਰ ਦਾ ${prod} ਰੋਕ ਦਿੱਤਾ ਗਿਆ ਹੈ`,
    pauseToday: (prod) => `ਅੱਜ ਦਾ ${prod} ਛੱਡ ਦਿੱਤਾ ਗਿਆ ਹੈ`,
    addOnce: (day, qty, unit, prod, cost) =>
      `${day === 'today' ? 'ਅੱਜ' : 'ਕੱਲ੍ਹ'} ਲਈ ${qty} ${unit} ${prod} (₹${cost}) ਜੋੜਿਆ ਗਿਆ`,
    customerWrap: (parts, due) => `ਠੀਕ ਹੈ! ${parts.join(' ਅਤੇ ')}. ਹੁਣ ਬਾਕੀ: ₹${due}।`,
    vendorNoisy: 'ਆਵਾਜ਼ ਸਾਫ਼ ਨਹੀਂ ਆਈ। ਬੋਲੋ: "Flat 102 delivered, 60 cash"।',
    vendorNoFlat: 'ਫਲੈਟ ਨੰਬਰ ਨਹੀਂ ਮਿਲਿਆ। ਕਿਰਪਾ ਕਰਕੇ ਫਲੈਟ ਨੰਬਰ ਬੋਲੋ।',
    vendorNotFound: (flat) => `ਫਲੈਟ ${flat} ਸੂਚੀ ਵਿੱਚ ਨਹੀਂ ਮਿਲਿਆ।`,
    vendorMissed: (flat, name) => `ਫਲੈਟ ${flat} (${name}) ਘਰ ਨਹੀਂ ਹਨ ਦਰਜ ਕੀਤਾ ਗਿਆ।`,
    vendorDeliveredCash: (flat, cash, rem) =>
      `ਫਲੈਟ ${flat} ਡਿਲੀਵਰ ਹੋਇਆ, ₹${cash} ਨਕਦ ਜਮ੍ਹਾਂ। ਬਾਕੀ ਉਧਾਰ: ₹${rem}।`,
    vendorDelivered: (flat, name) => `ਫਲੈਟ ${flat} (${name}) ਡਿਲੀਵਰ ਦਰਜ ਹੋ ਗਿਆ।`,
    undo: 'ਪਿਛਲਾ ਬਦਲਾਅ ਵਾਪਸ ਕਰ ਦਿੱਤਾ ਗਿਆ ਹੈ।',
    cancelLarge: 'ਠੀਕ ਹੈ, ਵੱਡਾ ਆਰਡਰ ਰੱਦ ਕਰ ਦਿੱਤਾ ਗਿਆ ਹੈ।'
  },
  'or-IN': {
    noisy: 'ଆୱାଜ ସ୍ପଷ୍ଟ ଶୁଣାଗଲା ନାହିଁ। ଦୟାକରି ଆଉଥରେ କୁହନ୍ତୁ।',
    unrecognized: 'କ୍ଷମା କରିବେ, ବୁଝିପାରିଲି ନାହିଁ। କୁହନ୍ତୁ: "କାଲି 1 ଲିଟର କ୍ଷୀର ବନ୍ଦ କର" କିମ୍ବା "ଆଜି 2 ଦହି ପଠାଅ"।',
    confirmLarge: (dayLabel, qty, unit, prod) =>
      `ଆପଣ ${dayLabel} ପାଇଁ ${qty} ${unit} ${prod} କହିଛନ୍ତି କି? ହଁ କିମ୍ବା ନା କୁହନ୍ତୁ।`,
    todayWord: 'ଆଜି',
    tomorrowWord: 'କାଲି',
    billReply: (name, total, paid, due) =>
      `${name}, ଆପଣଙ୍କ ମାସିକ ବିଲ୍ ₹${total}, ₹${paid} ଜମା ହୋଇଛି, ଏବଂ ₹${due} ବାକି ଅଛି।`,
    pauseTomorrow: (prod) => `କାଲି ସକାଳର ${prod} ବନ୍ଦ କରାଯାଇଛି`,
    pauseToday: (prod) => `ଆଜିର ${prod} ଛାଡ଼ କରାଯାଇଛି`,
    addOnce: (day, qty, unit, prod, cost) =>
      `${day === 'today' ? 'ଆଜି' : 'କାଲି'} ପାଇଁ ${qty} ${unit} ${prod} (₹${cost}) ଯୋଡ଼ାଗଲା`,
    customerWrap: (parts, due) => `ଠିକ୍ ଅଛି! ${parts.join(' ଏବଂ ')}. ବର୍ତ୍ତମାନ ବାକି: ₹${due}।`,
    vendorNoisy: 'ଆୱାଜ ସ୍ପଷ୍ଟ ନାହିଁ। କୁହନ୍ତୁ: "Flat 102 delivered, 60 cash"।',
    vendorNoFlat: 'ଫ୍ଲାଟ୍ ନମ୍ବର ମିଳିଲା ନାହିଁ। ଦୟାକରି ଫ୍ଲାଟ୍ ନମ୍ବର କୁହନ୍ତୁ।',
    vendorNotFound: (flat) => `ଫ୍ଲାଟ୍ ${flat} ତାଲିକାରେ ନାହିଁ।`,
    vendorMissed: (flat, name) => `ଫ୍ଲାଟ୍ ${flat} (${name}) ଘରେ ନାହାନ୍ତି ଚିହ୍ନିତ ହୋଇଛି।`,
    vendorDeliveredCash: (flat, cash, rem) =>
      `ଫ୍ଲାଟ୍ ${flat} ଦିଆଗଲା, ₹${cash} ନଗଦ ଜମା। ବାକି ଉଧାର: ₹${rem}।`,
    vendorDelivered: (flat, name) => `ଫ୍ଲାଟ୍ ${flat} (${name}) ଡେଲିଭରି ଚିହ୍ନିତ ହୋଇଛି।`,
    undo: 'ଶେଷ ପରିବର୍ତ୍ତନ ଫେରସ୍ତ କରାଯାଇଛି।',
    cancelLarge: 'ଠିକ୍ ଅଛି, ବଡ଼ ଅର୍ଡର ବାତିଲ୍ କରାଯାଇଛି।'
  },
  'ur-IN': {
    noisy: 'آواز صاف نہیں آئی۔ براہ کرم دوبارہ بولیں۔',
    unrecognized: 'معاف کیجیے، سمجھ نہیں آیا۔ بولیں: "کل 1 لیٹر دودھ بند کرو" یا "آج 2 دہی بھیجو"۔',
    confirmLarge: (dayLabel, qty, unit, prod) =>
      `کیا آپ نے ${dayLabel} کے لیے ${qty} ${unit} ${prod} کہا؟ ہاں یا نہ بولیں۔`,
    todayWord: 'آج',
    tomorrowWord: 'کل',
    billReply: (name, total, paid, due) =>
      `${name}، آپ کا کل ماہانہ بل ₹${total} ہے، ₹${paid} جمع ہو چکا ہے، اور ₹${due} باقی ہے۔`,
    pauseTomorrow: (prod) => `کل صبح کا ${prod} روک دیا گیا ہے`,
    pauseToday: (prod) => `آج کا ${prod} چھوڑ دیا گیا ہے`,
    addOnce: (day, qty, unit, prod, cost) =>
      `${day === 'today' ? 'آج' : 'کل'} کے لیے ${qty} ${unit} ${prod} (₹${cost}) شامل کر دیا گیا`,
    customerWrap: (parts, due) => `ٹھیک ہے! ${parts.join(' اور ')}. ابھی باقی رقم: ₹${due}۔`,
    vendorNoisy: 'آواز صاف نہیں آئی۔ بولیں: "Flat 102 delivered, 60 cash"۔',
    vendorNoFlat: 'فلیٹ نمبر نہیں ملا۔ براہ کرم فلیٹ نمبر بتائیں۔',
    vendorNotFound: (flat) => `فلیٹ ${flat} فہرست میں نہیں ملا۔`,
    vendorMissed: (flat, name) => `فلیٹ ${flat} (${name}) گھر پر نہیں نشان زد کیا گیا۔`,
    vendorDeliveredCash: (flat, cash, rem) =>
      `فلیٹ ${flat} ڈیلیور ہو گیا، ₹${cash} نقد جمع۔ باقی ادھار: ₹${rem}۔`,
    vendorDelivered: (flat, name) => `فلیٹ ${flat} (${name}) ڈیلیور نشان زد ہو گیا۔`,
    undo: 'پچھلا عمل واپس کر دیا گیا ہے۔',
    cancelLarge: 'ٹھیک ہے، بڑا آرڈر منسوخ کر دیا گیا ہے۔'
  }
};

function getTemplate(language) {
  return TEMPLATES[language] || TEMPLATES['en-IN'];
}

module.exports = { getTemplate, formatRouteSummary, getLocalizedProduct };
