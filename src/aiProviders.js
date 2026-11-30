/**
 * Optional Cloud AI & Voice Providers (Wispr Flow, OpenAI, Gemini).
 * If no keys are configured, SwarDairy gracefully falls back to Browser Web Speech + Built-in NLP.
 */

const { getTemplate } = require('./replyFormatter');

async function transcribeAudioCloud({ audioBase64, mimeType = 'audio/webm', language = 'en-IN', keys = {} }) {
  const wisprKey = keys.WISPR_API_KEY || process.env.WISPR_API_KEY;
  const openaiKey = keys.OPENAI_API_KEY || process.env.OPENAI_API_KEY;
  const geminiKey = keys.GEMINI_API_KEY || process.env.GEMINI_API_KEY;

  // 1. Gemini Audio Transcription (supports all Indian languages & code-switching)
  if (geminiKey) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(geminiKey)}`;
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `Transcribe this Indian voice message accurately (preserve Hinglish/regional words like dahi, doodh, kal, aaj, flat number). Language hint: ${language}. Return ONLY the plain transcript text.`
                },
                { inline_data: { mime_type: mimeType, data: audioBase64 } }
              ]
            }
          ]
        })
      });
      if (resp.ok) {
        const data = await resp.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text) return { ok: true, provider: 'Gemini Audio', transcript: text };
      }
    } catch (_) {
      // Fall through to next provider
    }
  }

  // 2. OpenAI Whisper Transcription
  if (openaiKey) {
    try {
      const buffer = Buffer.from(audioBase64, 'base64');
      const form = new FormData();
      form.append('file', new Blob([buffer], { type: mimeType }), 'audio.webm');
      form.append('model', 'whisper-1');
      const resp = await fetch('https://api.openai.com/v1/audio/transcriptions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${openaiKey}` },
        body: form
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data.text) return { ok: true, provider: 'OpenAI Whisper', transcript: data.text.trim() };
      }
    } catch (_) {
      // Fall through
    }
  }

  // 3. Wispr Flow API endpoint (when WISPR_API_KEY is supplied)
  if (wisprKey) {
    try {
      const resp = await fetch('https://api.wisprflow.ai/v1/transcribe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${wisprKey}`
        },
        body: JSON.stringify({ audio: audioBase64, language })
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data.text) return { ok: true, provider: 'Wispr Flow', transcript: data.text.trim() };
      }
    } catch (_) {
      // Fall through
    }
  }

  return {
    ok: false,
    reason: 'no_cloud_stt_key',
    message: 'Cloud STT key not set. Use Google Chrome/Edge for live Web Speech mic, or add a Gemini/OpenAI/Wispr key in Settings.'
  };
}

async function parseCustomerWithLLM({ transcript, products, confirmThreshold = 5, language = 'en-IN', keys = {} }) {
  const geminiKey = keys.GEMINI_API_KEY || process.env.GEMINI_API_KEY;
  const openaiKey = keys.OPENAI_API_KEY || process.env.OPENAI_API_KEY;

  const systemPrompt = `You are SwarDairy's multilingual Indian dairy intent parser.
Given a user utterance in any Indian language (Hindi, Hinglish, Telugu, Tamil, Kannada, Malayalam, Bengali, Marathi, Gujarati, English), return strict JSON:
{"understood":boolean,"actions":[{"type":"pause"|"add_once"|"check_bill","day":"today"|"tomorrow","productId":"toned_milk"|"full_cream"|"curd"|"buttermilk"|"paneer","quantity":number}]}.
Products: ${Object.values(products).map((p) => `${p.id} (${p.name})`).join(', ')}.`;

  if (geminiKey) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(geminiKey)}`;
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `${systemPrompt}\nUtterance: "${transcript}"` }] }],
          generationConfig: { responseMimeType: 'application/json' }
        })
      });
      if (resp.ok) {
        const data = await resp.json();
        const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        const parsed = JSON.parse(raw);
        if (parsed && parsed.understood && Array.isArray(parsed.actions) && parsed.actions.length) {
          return enrichLLMActions(parsed, products, confirmThreshold, 'Gemini LLM', language);
        }
      }
    } catch (_) {
      // Fallback to built-in parser
    }
  }

  if (openaiKey) {
    try {
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiKey}`
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: transcript }
          ]
        })
      });
      if (resp.ok) {
        const data = await resp.json();
        const parsed = JSON.parse(data?.choices?.[0]?.message?.content || '{}');
        if (parsed && parsed.understood && Array.isArray(parsed.actions) && parsed.actions.length) {
          return enrichLLMActions(parsed, products, confirmThreshold, 'OpenAI LLM', language);
        }
      }
    } catch (_) {
      // Fallback
    }
  }

  return null;
}

function enrichLLMActions(parsed, products, confirmThreshold, provider, language = 'en-IN') {
  const t = getTemplate(language);
  const actions = parsed.actions.map((a) => {
    const prod = products[a.productId] || products.toned_milk;
    return {
      type: a.type,
      day: a.day || 'tomorrow',
      productId: prod.id,
      productName: prod.name,
      quantity: Number(a.quantity || 1),
      unit: prod.unit,
      price: prod.price
    };
  });
  const large = actions.find((a) => a.type !== 'check_bill' && a.quantity > confirmThreshold);
  const dayLabel = large ? (large.day === 'today' ? t.todayWord : t.tomorrowWord) : '';
  return {
    understood: true,
    provider,
    needsConfirmation: Boolean(large),
    confirmationPrompt: large
      ? t.confirmLarge(dayLabel, large.quantity, large.unit, large.productName)
      : undefined,
    actions
  };
}

module.exports = {
  transcribeAudioCloud,
  parseCustomerWithLLM
};
