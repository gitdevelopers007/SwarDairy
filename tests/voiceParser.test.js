const assert = require('assert');
const { parseCustomerVoice, parseVendorVoice } = require('../src/voiceParser');
const { formatRouteSummary, getLocalizedProduct } = require('../src/replyFormatter');

// 1. Multi-intent Hinglish command
const multi = parseCustomerVoice('Kal subah 1 liter toned milk pause karo, aur aaj shaam 2 packet dahi bhejo');
assert.strictEqual(multi.understood, true);
assert.strictEqual(multi.needsConfirmation, false);
assert.strictEqual(multi.actions.length, 2);
assert.strictEqual(multi.actions[0].type, 'pause');
assert.strictEqual(multi.actions[0].day, 'tomorrow');
assert.strictEqual(multi.actions[1].type, 'add_once');
assert.strictEqual(multi.actions[1].day, 'today');
assert.strictEqual(multi.actions[1].productId, 'curd');
assert.strictEqual(multi.actions[1].quantity, 2);

// 2. Bill inquiry
const bill = parseCustomerVoice('Mera monthly bill kitna hua?');
assert.strictEqual(bill.understood, true);
assert.strictEqual(bill.actions[0].type, 'check_bill');

// 3. Safety check for >5L
const large = parseCustomerVoice('Kal 10 liter full cream milk bhejo');
assert.strictEqual(large.understood, true);
assert.strictEqual(large.needsConfirmation, true);

// 4. Noise / short input
const noisy = parseCustomerVoice('hm');
assert.strictEqual(noisy.understood, false);

// 5. Vendor route & delivery + cash
const route = parseVendorVoice('Aaj ka route sunao');
assert.strictEqual(route.understood, true);
assert.strictEqual(route.type, 'read_route');

const delivered = parseVendorVoice('Flat 102 delivered, 60 rupees cash');
assert.strictEqual(delivered.understood, true);
assert.strictEqual(delivered.type, 'mark_delivered');
assert.strictEqual(delivered.flat, '102');
assert.strictEqual(delivered.cashPaid, 60);

const missed = parseVendorVoice('Flat 105 not home');
assert.strictEqual(missed.understood, true);
assert.strictEqual(missed.type, 'mark_missed');
assert.strictEqual(missed.flat, '105');

// 6. Native Hindi Unicode multi-intent
const hindi = parseCustomerVoice('कल सुबह 1 दूध बंद करो और आज 2 दही भेजो', { language: 'hi-IN' });
assert.strictEqual(hindi.understood, true);
assert.strictEqual(hindi.actions.length, 2);
assert.strictEqual(hindi.actions[0].type, 'pause');
assert.strictEqual(hindi.actions[0].day, 'tomorrow');
assert.strictEqual(hindi.actions[1].type, 'add_once');
assert.strictEqual(hindi.actions[1].productId, 'curd');
assert.strictEqual(hindi.actions[1].quantity, 2);

// 7. All regional Indic language samples parse natively
const regionalSamples = [
  ['te-IN', 'రేపు ఉదయం 1 లీటర్ పాలు ఆపు, ఇవ్వాళ 2 పెరుగు పంపు'],
  ['ta-IN', 'நாளை 1 லிட்டர் பால் நிறுத்து, இன்று 2 தயிர் அனுப்பு'],
  ['kn-IN', 'ನಾಳೆ 1 ಹಾಲು ನಿಲ್ಲಿಸು, ಇಂದು 2 ಮೊಸರು ಕಳಿಸು'],
  ['ml-IN', 'നാളെ 1 പാൽ നിർത്തൂ, ഇന്ന് 2 തൈര് അയക്കൂ'],
  ['bn-IN', 'কাল ১ লিটার দুধ বন্ধ করো এবং আজ ২ দই পাঠাও'],
  ['mr-IN', 'उद्या 1 लिटर दूध बंद करा आणि आज 2 दही पाठवा'],
  ['gu-IN', 'આવતીકાલે 1 લિટર દૂધ બંધ કરો અને આજે 2 દહીં મોકલો'],
  ['pa-IN', 'ਕੱਲ੍ਹ 1 ਲੀਟਰ ਦੁੱਧ ਬੰਦ ਕਰੋ ਅਤੇ ਅੱਜ 2 ਦਹੀਂ ਭੇਜੋ'],
  ['or-IN', 'କାଲି 1 ଲିଟର କ୍ଷୀର ବନ୍ଦ କର ଏବଂ ଆଜି 2 ଦହି ପଠାଅ'],
  ['ur-IN', 'کل 1 لیٹر دودھ بند کرو اور آج 2 دہی بھیجو']
];

for (const [lang, sample] of regionalSamples) {
  const res = parseCustomerVoice(sample, { language: lang });
  assert.strictEqual(res.understood, true, `Failed to parse ${lang}`);
  assert.strictEqual(res.actions.length, 2, `Expected 2 actions for ${lang}`);
  assert.strictEqual(res.actions[0].type, 'pause', `Expected pause first for ${lang}`);
  assert.strictEqual(res.actions[1].type, 'add_once', `Expected add_once second for ${lang}`);
  assert.strictEqual(res.actions[1].productId, 'curd', `Expected curd second for ${lang}`);
  assert.strictEqual(res.actions[1].quantity, 2, `Expected qty 2 for ${lang}`);
}

// 8. Localized route summary and product labels
const hiRoute = formatRouteSummary([{ lane: 'Lane 1', toned: 3, fullCream: 0, extras: 2, paused: ['Flat 102'] }], 'hi-IN');
assert.ok(hiRoute.includes('लीटर') && hiRoute.includes('कल बंद'), 'Expected Hindi route summary');
const teProd = getLocalizedProduct('te-IN', 'curd', 'Fresh Curd (Dahi)', 'pkt');
assert.strictEqual(teProd.prodName, 'పెరుగు');

console.log('All SwarDairy voiceParser tests passed!');
