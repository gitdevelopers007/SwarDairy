<div align="center">

# SwarDairy

### **Your morning. Reimagined.**

*A two-sided, voice-first operating system for India's neighborhood dairy ecosystem — connecting daily milk-buying households and local milk vendors across **12 Indian languages** with zero-key Docker & Render readiness.*

<p>
  <a href="https://swardairy.onrender.com"><img src="https://img.shields.io/badge/Live%20Demo-swardairy.onrender.com-1d4ed8?style=for-the-badge&logo=render&logoColor=white" alt="Live Demo" /></a>
  <a href="media/swardairy-launch-film.mp4"><img src="https://img.shields.io/badge/Watch%20Film-30s%203D%20Launch%20Video-059669?style=for-the-badge&logo=youtube&logoColor=white" alt="Launch Film" /></a>
  <img src="https://img.shields.io/badge/Languages-12%20Indian%20Languages-0f172a?style=for-the-badge" alt="12 Indian Languages" />
  <img src="https://img.shields.io/badge/Zero--Key-Docker%20Compose%20Ready-2563eb?style=for-the-badge&logo=docker&logoColor=white" alt="Zero-Key Docker" />
  <img src="https://img.shields.io/badge/Node.js-20%2B-339933?style=for-the-badge&logo=node.js&logoColor=white" alt="Node.js 20+" />
</p>

<p>
  <a href="#-3d-product-launch-film">Launch Film</a> ·
  <a href="#-the-problem--two-sided-solution">Solution</a> ·
  <a href="#-platform-overview-9-page-saas">Platform</a> ·
  <a href="#-12-indian-languages">12 Languages</a> ·
  <a href="#-architecture">Architecture</a> ·
  <a href="#-quick-start">Quick Start</a> ·
  <a href="#-api-reference">API Reference</a>
</p>

</div>

---

## 🎬 3D Product Launch Film

<div align="center">
  <a href="media/swardairy-launch-film.mp4" title="Watch the SwarDairy 3D Product Launch Film">
    <img src="media/swardairy-launch-poster.jpg" alt="SwarDairy 3D Product Launch Film Poster" width="880" />
  </a>
  <br />
  <sub>👆 Click the preview above to open <a href="media/swardairy-launch-film.mp4"><code>media/swardairy-launch-film.mp4</code></a> · Built around SwarDairy's white &amp; royal blue product identity</sub>
</div>

---

## 🧩 The Problem & Two-Sided Solution

Every morning across India, **100M+ households** buy `0.5–2 L` of fresh milk and dairy staples from **1.2M+ neighborhood *doodhwalas*, dairy booths, and *kirana* vendors**. Yet India's highest-frequency morning habit still runs on 6:00 AM phone calls, unread WhatsApp messages, and paper *udhaar* diaries.

| Who | Everyday Friction | How SwarDairy Solves It |
| :--- | :--- | :--- |
| **Households & Elders** | Multi-step D2C grocery apps are hard to navigate just to pause tomorrow's milk or add curd. | **Speak naturally in 12 Indian languages** (or call the toll-free IVR simulator) — e.g., *"Kal subah 1 liter toned milk pause karo, aur aaj shaam 2 packet dahi bhejo."* Includes **safety confirmation** for large orders and **1-tap Undo**. |
| **Local Milk Vendors** | Riding two-wheelers at 5:30 AM with wet hands — impossible to read 60+ chat messages or update paper *udhaar* books. | **Hands-free 5:30 AM Route Readout** grouped by lane, **Tomorrow Packing List**, phone-call extra order intake, and voice logging (*"Flat 102 delivered, 60 rupees cash"* / *"Flat 105 not home"*) that updates *udhaar* live. |

> Unlike closed D2C milk brands that sell only private-label inventory, **SwarDairy** is B2B2C software built to empower independent neighborhood dairy booths and milkmen — running **100% out of the box with zero API keys**.

---

## 🚀 Platform Overview (9-Page SaaS)

SwarDairy ships as a **scrolling product story** at `/` ([`public/index.html`](public/index.html)) paired with a **9-page operational SaaS workspace** at `/app.html` ([`public/app.html`](public/app.html)) backed by JSON state persistence (`data/swardairy.json` via [`src/store.js`](src/store.js)).

<table>
  <tr>
    <td width="33%" valign="top">
      <h4>🎙️ Voice &amp; IVR Loop</h4>
      <ul>
        <li><strong>Voice Intelligence:</strong> Audio-reactive mic orb, 9-bar live EQ, multi-intent Hinglish &amp; Indic script parsing, and <strong>↩ 1-tap Undo</strong>.</li>
        <li><strong>IVR Call-to-Book:</strong> Feature-phone simulator (<code>1800-7927-014</code>) with live call timer and spoken confirmation.</li>
        <li><strong>Native 12-Language TTS:</strong> Auto-selects Indian/Natural browser voices with a zero-key server TTS proxy fallback (<code>/api/voice/tts</code>).</li>
      </ul>
    </td>
    <td width="33%" valign="top">
      <h4>🛵 5:30 AM Vendor Ops</h4>
      <ul>
        <li><strong>Grouped Lane Readout:</strong> Spoken street-by-street summary across Lane 1, Lane 2, and Lane 3.</li>
        <li><strong>Tomorrow Packing List:</strong> Auto-computed liters, extra packets, and paused flats before dawn dispatch.</li>
        <li><strong>1-Tap &amp; Voice Logging:</strong> Mark <em>Delivered</em>, collect cash/UPI, flag <em>Not Home</em>, or log phone-call extra orders.</li>
      </ul>
    </td>
    <td width="33%" valign="top">
      <h4>📊 SaaS Ledger &amp; Ops</h4>
      <ul>
        <li><strong>Dashboard &amp; Analytics:</strong> Live route progress, daily liters, revenue mix, and delivery rate.</li>
        <li><strong>Customers &amp; Subscriptions:</strong> Add flats, pause/resume plans, and manage recurring deliveries.</li>
        <li><strong>Udhaar, Inventory &amp; Settings:</strong> Monthly credit ledger, stock &amp; low-stock alerts, price controls, and optional AI keys.</li>
      </ul>
    </td>
  </tr>
</table>

---

## 🌐 12 Indian Languages

Completing onboarding opens the **Choose Your Language** selector ([`public/i18n.js`](public/i18n.js)), dynamically localizing the entire SaaS UI, quick commands, catalog labels, spoken route summaries, `SpeechRecognition` input locale, and TTS voice output.

| Code | Language | Greeting | Sample Voice Command |
| :--- | :--- | :--- | :--- |
| `en-IN` | **English / Hinglish** | Hello · Namaste | `Kal subah 1L toned milk pause karo, aaj 2 dahi bhejo` |
| `hi-IN` | **हिन्दी (Hindi)** | नमस्ते | `कल सुबह 1 लीटर दूध बंद करो और आज 2 दही भेजो` |
| `te-IN` | **తెలుగు (Telugu)** | నమస్కారం | `రేపు ఉదయం 1 లీటర్ పాలు ఆపు, ఇవ్వాళ 2 పెరుగు పంపు` |
| `ta-IN` | **தமிழ் (Tamil)** | வணக்கம் | `நாளை 1 லிட்டர் பால் நிறுத்து, இன்று 2 தயிர் அனுப்பு` |
| `kn-IN` | **ಕನ್ನಡ (Kannada)** | ನಮಸ್ಕಾರ | `ನಾಳೆ 1 ಹಾಲು ನಿಲ್ಲಿಸು, ಇಂದು 2 ಮೊಸರು ಕಳಿಸು` |
| `ml-IN` | **മലയാളം (Malayalam)** | നമസ്കാരം | `നാളെ 1 പാൽ നിർത്തൂ, ഇന്ന് 2 തൈര് അയക്കൂ` |
| `bn-IN` | **বাংলা (Bengali)** | নমস্কার | `কাল ১ লিটার দুধ বন্ধ করো এবং আজ ২ দই পাঠাও` |
| `mr-IN` | **मराठी (Marathi)** | नमस्कार | `उद्या 1 लिटर दूध बंद करा आणि आज 2 दही पाठवा` |
| `gu-IN` | **ગુજરાતી (Gujarati)** | નમસ્તે | `આવતીકાલે 1 લિટર દૂધ બંધ કરો અને આજે 2 દહીં મોકલો` |
| `pa-IN` | **ਪੰਜਾਬੀ (Punjabi)** | ਸਤ ਸ੍ਰੀ ਅਕਾਲ | `ਕੱਲ੍ਹ 1 ਲੀਟਰ ਦੁੱਧ ਬੰਦ ਕਰੋ ਅਤੇ ਅੱਜ 2 ਦਹੀਂ ਭੇਜੋ` |
| `or-IN` | **ଓଡ଼ିଆ (Odia)** | ନମସ୍କାର | `କାଲି 1 ଲିଟର କ୍ଷୀର ବନ୍ଦ କର ଏବଂ ଆଜି 2 ଦହି ପଠାଅ` |
| `ur-IN` | **اردو (Urdu)** | السلام علیکم | `کل 1 لیٹر دودھ بند کرو اور آج 2 دہی بھیجو` |

> Also recognizes **romanized regional dairy terms** (`doodh`, `paalu`, `haalu`, `dahi`, `perugu`, `thayir`, `mosaru`, `chaas`, `majjiga`) and **Indic Unicode numerals** (`०-९`, `౦-౯`, `০-৯`, etc.) in [`src/voiceParser.js`](src/voiceParser.js).

---

## 🏗️ Architecture

```mermaid
flowchart LR
  U["Customer / Vendor UI<br/>(Web Speech · MediaRecorder · 9-Page SaaS)"] --> API["Express Server<br/>(server.js)"]
  API --> AI{"Cloud Key Set &<br/>Mode != local?"}
  AI -- Yes --> Cloud["aiProviders.js<br/>(Gemini · OpenAI · Wispr Flow)"]
  AI -- No --> Local["voiceParser.js<br/>(12-Language Deterministic NLP)"]
  Cloud -- Automatic Fallback --> Local
  Local --> Store["Persistent JSON Store<br/>(src/store.js -> data/swardairy.json)"]
  Cloud --> Store
  Store --> Reply["replyFormatter.js<br/>(Localized Replies & Route Readout)"]
  Reply --> TTS["Browser SpeechSynthesis +<br/>/api/voice/tts Audio Proxy"]
```

---

## ⚡ Quick Start

### 1. Docker Compose *(Recommended — Zero API Keys Required)*

```bash
docker compose up --build
```

Open **http://localhost:3000** for the product story landing page, or **http://localhost:3000/app.html** for the 9-page SaaS workspace *(recommended in **Google Chrome** or **Microsoft Edge** for live Web Speech mic capture)*.

### 2. Local Node.js *(Requires Node.js 20+)*

```bash
npm install
npm test
npm start
```

Override the port anytime with `PORT=8080 npm start`.

### 3. Deploy on Render

Includes [`render.yaml`](render.yaml) configured as a zero-key Node web service with `/api/health` checks — live at **https://swardairy.onrender.com**.

---

## ⚙️ Optional Environment Variables (`.env.example`)

SwarDairy runs cleanly **without a `.env` file**. Add keys only if you want optional cloud speech transcription or LLM intent parsing (also configurable at runtime in **Settings**):

| Variable | Required | Default | Purpose |
| :--- | :--- | :--- | :--- |
| `PORT` | No | `3000` | HTTP server port |
| `WISPR_API_KEY` | No | *(empty)* | Optional Wispr Flow STT API key |
| `GEMINI_API_KEY` | No | *(empty)* | Optional Google Gemini key (audio STT + intent parsing) |
| `OPENAI_API_KEY` | No | *(empty)* | Optional OpenAI key (Whisper STT + GPT-4o-mini intent) |

---

## 📁 Project Structure

```text
SwarDairy/
├── server.js                      # Express API, analytics, tomorrow packing builder, TTS proxy, undo stack
├── src/
│   ├── store.js                   # Seed data & persistent JSON storage (data/swardairy.json)
│   ├── voiceParser.js             # Zero-key 12-language NLP parser (romanized + native Indic scripts)
│   ├── replyFormatter.js          # Localized replies, product names/units, and grouped route readouts
│   └── aiProviders.js             # Optional Wispr Flow, Gemini, and OpenAI cloud providers
├── public/
│   ├── index.html                 # GSAP scroll-animated landing story (served at /)
│   ├── app.html                   # Full 9-page SaaS application (served at /app.html)
│   ├── app.js                     # Mic/EQ capture, TTS voice auto-picker, language modal, SaaS pages
│   ├── i18n.js                    # Complete 12-language UI & voice dictionary
│   └── styles.css                 # White & royal blue SaaS design system
├── media/
│   ├── swardairy-launch-film.mp4  # 30-second 3D cinematic product launch video
│   └── swardairy-launch-poster.jpg# Launch film preview poster
├── docs/
│   ├── SwarDairy_Pitch_Deck.html  # Printable pitch deck
│   ├── SwarDairy_Full_Details.txt # Full product brief & architecture notes
│   └── YouTube_Demo_Script.md     # 2m 30s live voice demo walkthrough
├── tests/
│   └── voiceParser.test.js        # Unit tests across Hinglish, vendor ops, and 11 Indic scripts
├── Dockerfile                     # node:20-alpine container with /api/health check
├── docker-compose.yml             # Single-command zero-key startup on port 3000
├── render.yaml                    # Render web service Blueprint
└── package.json                   # Node >=20 engine, start & test scripts
```

---

## 🔌 API Reference

<details>
<summary><strong>View all 17 REST &amp; Voice Endpoints in <code>server.js</code></strong></summary>

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service healthcheck (`{ status: "ok", service: "SwarDairy" }`) |
| `GET` | `/api/state` | Returns business profile, products, customers, analytics, `routeSummary`, `tomorrowPacking`, and `engineStatus` |
| `GET` | `/api/voice/tts` | Zero-key 12-language MP3 TTS proxy fallback (`?text=...&lang=hi-IN`) |
| `POST` | `/api/settings` | Updates language, speech rate, safety threshold, provider mode, route time, business profile, and runtime keys |
| `POST` | `/api/customers` | Adds a new household (`name`, `flat`, `lane`, `productId`, `quantity`) to the route |
| `PATCH` | `/api/customers/:id` | Updates household profile, daily plan, or tomorrow pause state |
| `POST` | `/api/customer/select` | Switches the active customer (`customerId`) |
| `POST` | `/api/payments` | Records cash/UPI payment against a household's *udhaar* balance |
| `POST` | `/api/products` | Adds a new dairy SKU to the catalog & inventory |
| `PATCH` | `/api/products/:id` | Updates SKU price, stock, low-stock threshold, or active state |
| `POST` | `/api/delivery/status` | 1-tap delivery status update (`delivered`, `missed`, `pending`) |
| `POST` | `/api/vendor/extra` | Logs extra phone-call orders directly onto a customer's today/tomorrow drop |
| `POST` | `/api/voice/transcribe` | Transcribes recorded audio (`audioBase64`) when a cloud STT key is active |
| `POST` | `/api/voice/customer` | Parses & applies customer voice commands (`pause`, `add_once`, `check_bill`) with confirmation & undo |
| `POST` | `/api/voice/vendor` | Parses & applies vendor commands (`read_route`, `mark_delivered` + cash, `mark_missed`) |
| `POST` | `/api/undo/:id` | Reverts the last customer/route state change from the undo stack |
| `POST` | `/api/reset` | Resets demo state to defaults while preserving the selected language |

</details>

---

## 🧪 Testing

```bash
npm test
```

[`tests/voiceParser.test.js`](tests/voiceParser.test.js) validates multi-intent Hinglish commands, monthly *udhaar* bill queries, large-order safety confirmation thresholds, short-input retry prompts, vendor route & cash collection parsing, and native Unicode scripts across all 11 regional Indian languages.

---

## 📌 Market & Prototype Scope

- **Addressable Market:** `100M+` daily milk-buying households & `1.2M+` local vendors (TAM); `35M+` smartphone households & `400K+` UPI-enabled booths (SAM); Year-1 target of `2,000` vendors across 5 cities (SOM).
- **Business Model:** Free for households; `₹199/month` SaaS for neighborhood dairy vendors & booths.
- **Prototype Scope Note:** Uses local JSON persistence (`data/swardairy.json`) and an in-browser toll-free IVR simulator (`1800-7927-014`) so judges and users can evaluate the full voice loop immediately with zero external accounts or API keys.
