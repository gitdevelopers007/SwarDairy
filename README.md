# SwarDairy — Voice-First Daily Milk & Local Vendor Route

> **Track:** Livelihoods and Small Business · *India Runs on Voice (Scaler × Wispr Flow Hackathon)*  
> **Branch:** `feat/language-selector` · **Zero-Key Ready (`docker compose up`)**

---

## Abstract


Every morning across India, more than **100 million households** buy 0.5–2 liters of fresh milk and daily dairy staples from over **1.2 million neighborhood *doodhwalas*, dairy booths, and *kirana* vendors**. Yet one of the country's highest-frequency daily habits still runs on fragmented 6:00 AM phone calls, unread WhatsApp chats, and handwritten paper *udhaar* (credit) diaries. Households—especially elders and domestic helpers—struggle with multi-step D2C grocery apps just to pause tomorrow's delivery or add curd, while local vendors riding two-wheelers with wet hands at 5:30 AM cannot read dozens of chat messages or type updates on the move.

**SwarDairy** solves this with a **two-sided, voice-first operating loop** built specifically for Bharat:
1. **Customer Voice & LPG-Style IVR Booking:** Households speak naturally in any of **12 Indian languages** (plus Hinglish/regional code-switching)—for example, *"Kal subah 1 liter toned milk pause karo, aur aaj shaam 2 packet dahi bhejo."* SwarDairy parses multiple intents in one breath, applies safety confirmations for unusually large orders (`>5L`/packets), speaks back confirmation aloud, updates the monthly *udhaar* balance, and supports instant **1-tap Undo**.
2. **Vendor 5:30 AM Hands-Free Route:** Vendors hear a grouped, street-by-street morning readout (*"Lane 1: 3 liter toned, 2 extra packets, Flat 102 paused for tomorrow"*) and log deliveries or cash collections by voice (*"Flat 102 delivered, 60 rupees cash"* / *"Flat 105 not home"*) to keep routes and household ledgers reconciled in real time.

Unlike closed D2C milk apps that sell only their own private-label inventory, **SwarDairy** is B2B2C SaaS that empowers independent local vendors and neighborhood dairy booths—and runs **100% out of the box with zero API keys** via Docker Compose, Web Speech API, and a deterministic 12-language NLP engine.

---

## Key Features Implemented


### 1. Post-Intro 12-Language Onboarding & Full-Site Localization
- **Intro → Language Selector Flow:** Completing the interactive scroll story (`public/intro.html`) automatically opens a **Choose Your Language** pop-up modal (`public/index.html`) displaying all 12 supported languages with native greetings and live phrase previews.
- **Dynamic Whole-App Switching (`public/i18n.js`):** Selecting any language immediately translates the entire interface—navigation, Voice Command Center, quick test chips, Quick Catalog items, household ledger labels, IVR guide, Vendor Route KPIs, filter pills, spoken route summaries, `SpeechRecognition` input locale, and `speechSynthesis` reply voice—and persists across reloads.
- **Supported Languages (12):**
  - `en-IN` English / Hinglish · `hi-IN` हिन्दी (Hindi) · `te-IN` తెలుగు (Telugu) · `ta-IN` தமிழ் (Tamil) · `kn-IN` ಕನ್ನಡ (Kannada) · `ml-IN` മലയാളം (Malayalam) · `bn-IN` বাংলা (Bengali) · `mr-IN` मराठी (Marathi) · `gu-IN` ગુજરાતી (Gujarati) · `pa-IN` ਪੰਜਾਬੀ (Punjabi) · `or-IN` ଓଡ଼ିଆ (Odia) · `ur-IN` اردو (Urdu)

### 2. Three Interactive Modes (`public/index.html`, `public/app.js`)
- **🎙️ Customer Voice:**
  - Audio-reactive scaling mic orb, concentric rings, 9-bar equalizer, and live interim speech transcript preview.
  - Multi-intent Hinglish & native Indic parsing (`pause`, `add_once`, `check_bill`) with action diff chips, **🔊 Replay**, and **↩ Undo**.
  - Spoken (`"Haan"` / `"Naa"`) and clickable safety confirmation when quantities exceed the configurable threshold (default `>5`).
  - 1-tap **Quick Catalog** cards to add daily dairy items with full voice feedback.
- **📞 IVR Call-to-Book Simulator (`1800-SWAR-MILK`):**
  - Feature-phone-inspired call screen with live call timer, animated call wave, multi-turn conversation bubbles, and spoken confirmation support.
- **🛵 Vendor 5:30 AM Route:**
  - **KPI Strip:** Live route progress bar, pending stops, not-home/skipped count, and total *udhaar* due.
  - **Clickable Lane Summary Cards & Spoken Readout:** Grouped by lane (`Lane 1`, `Lane 2`, `Lane 3`) with localized `Read Route Aloud`.
  - **Scalable Delivery Ledger:** Search by flat or customer name, filter by status (`All`, `Pending`, `Delivered`, `Kal Paused`, or lane), log updates by voice or 1-tap fallback buttons (`✓ Delivered`, `+₹`, `✕ Absent`), and highlight updated flats.

### 3. Zero-Key NLP Engine + Optional Hybrid Cloud AI
- **Zero-Key Local Engine (`src/voiceParser.js` & `src/replyFormatter.js`):** Handles multi-clause splitting, romanized regional dairy aliases (`doodh`, `paalu`, `perugu`, `thayir`, `mosaru`, `chaas`, `majjiga`), native Unicode scripts across all 12 languages, Indic numerals (`०-९`, `౦-౯`, `০-৯`, etc.), and localized voice replies.
- **Hybrid Cloud Upgrade (`src/aiProviders.js`):** Optionally accepts `WISPR_API_KEY`, `GEMINI_API_KEY`, or `OPENAI_API_KEY` via `.env` or the in-memory Settings modal (`Auto`, `Built-in NLP Only`, or `Force Cloud AI`).

---

## Architecture Overview

```mermaid
flowchart LR
  U["Customer / Vendor Voice<br/>(Web Speech / MediaRecorder / Text)"] --> API["Express Server<br/>(server.js)"]
  API --> AI{"Cloud Key Set &<br/>Mode != local?"}
  AI -- Yes --> Cloud["aiProviders.js<br/>(Gemini / OpenAI / Wispr)"]
  AI -- No --> Local["voiceParser.js<br/>(12-Language Deterministic NLP)"]
  Cloud -- Fallback on error --> Local
  Local --> State["In-Memory Store<br/>(Customers, Route, Udhaar, Undo Stack)"]
  Cloud --> State
  State --> Reply["replyFormatter.js<br/>(Localized Reply & Route Summary)"]
  Reply --> TTS["UI Update + Browser TTS<br/>(speechSynthesis)"]
```

---

## Quick Start

### Option 1: Docker Compose (Recommended — Zero API Keys Required)

```bash
docker compose up --build
```

Then open **http://localhost:3000/intro.html** (or directly **http://localhost:3000/**) in **Google Chrome** or **Microsoft Edge** for live microphone (`SpeechRecognition`) and spoken voice replies (`speechSynthesis`).

> **Zero-Key Guarantee:** No `.env` file or secret API keys are needed to start or evaluate SwarDairy. When keys are unset, the UI clearly displays `"key not set"` in the status footer and runs on the built-in 12-language voice and NLP engine.

### Option 2: Local Node.js (Without Docker)

Requires **Node.js 20+**.

```bash
npm install
npm test
npm start
```

Open **http://localhost:3000/intro.html** in Chrome or Edge (override port anytime with `PORT=8080 npm start`).

---

## Environment Variables (`.env.example`)

All variables are **optional**. Copy `.env.example` to `.env` only if you want cloud transcription or LLM intent parsing:

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `PORT` | No | `3000` | HTTP port exposed by Express and Docker Compose |
| `WISPR_API_KEY` | No | *(empty)* | Optional Wispr Flow STT API key |
| `GEMINI_API_KEY` | No | *(empty)* | Optional Google Gemini key (audio transcription + LLM intent) |
| `OPENAI_API_KEY` | No | *(empty)* | Optional OpenAI key (Whisper STT + GPT-4o-mini intent) |

---

## Project Structure

```text
SwarDairy/
├── server.js                    # Express API, in-memory state, route builder, undo stack
├── src/
│   ├── voiceParser.js           # 12-language zero-key NLP parser (romanized + native Indic scripts)
│   ├── replyFormatter.js        # Localized voice replies, product names/units, and route summaries
│   └── aiProviders.js           # Optional Gemini, OpenAI, and Wispr Flow cloud providers
├── public/
│   ├── intro.html               # 6-section continuous-scroll intro experience (links to language modal)
│   ├── index.html               # 3-mode voice app, language modal, and settings modal
│   ├── i18n.js                  # Complete 12-language UI dictionary, phrases, and product catalog
│   ├── app.js                   # Audio-reactive orb/EQ, Web Speech/MediaRecorder, i18n & route logic
│   └── styles.css               # White & royal blue UI system, responsive grids, modal & toast styles
├── tests/
│   └── voiceParser.test.js      # Automated unit tests across Hinglish, vendor, and 11 Indic scripts
├── docs/
│   ├── SwarDairy_Pitch_Deck.html# 7-slide printable pitch deck (selectable text PDF export ready)
│   ├── SwarDairy_Full_Details.txt
│   └── YouTube_Demo_Script.md   # 2m 30s live voice demo walkthrough
├── Dockerfile                   # node:20-alpine image with /api/health check
├── docker-compose.yml           # Single-command container startup exposing port 3000
├── .env.example                 # Placeholder environment variables template
└── package.json                 # Scripts (start, test) and Express dependency
```

---

## API Reference

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Container healthcheck (`{ status: "ok", service: "SwarDairy" }`) |
| `GET` | `/api/state` | Returns products, customers, `routeSummary`, `laneBreakdown`, `voiceLogs`, and `engineStatus` |
| `POST` | `/api/settings` | Updates active language, provider mode, speech rate, threshold, route time, prices, and runtime keys |
| `POST` | `/api/customers` | Adds a new household (`name`, `flat`, `lane`, `productId`, `quantity`) to the morning route |
| `POST` | `/api/customer/select` | Switches the active household (`customerId`) |
| `POST` | `/api/voice/transcribe` | Transcribes recorded audio (`audioBase64`) when a cloud STT key is configured |
| `POST` | `/api/voice/customer` | Parses and executes customer voice commands (`pause`, `add_once`, `check_bill`) with confirmation & undo |
| `POST` | `/api/voice/vendor` | Parses and executes vendor commands (`read_route`, `mark_delivered` + cash, `mark_missed`) |
| `POST` | `/api/undo/:id` | Restores the previous customer/route snapshot from the undo stack |
| `POST` | `/api/reset` | Resets demo data while preserving the selected UI language |

---

## Testing

Run the automated parser and localization test suite:

```bash
npm test
```

`tests/voiceParser.test.js` verifies:
- Multi-intent Hinglish commands (`pause` + `add_once`)
- Monthly bill / *udhaar* queries
- Large-order safety confirmation threshold (`>5`)
- Short/noisy input retry prompts
- Vendor route readout, delivery + cash collection, and missed-delivery commands
- Native Unicode parsing across all 11 regional Indian scripts (`hi`, `te`, `ta`, `kn`, `ml`, `bn`, `mr`, `gu`, `pa`, `or`, `ur`)
- Localized route summaries and product labels

---

## Market, Dependencies & Prototype Scope

- **Addressable Market:** 100M+ daily milk-buying households & 1.2M+ local milkmen/kirana booths (TAM); 35M+ urban/tier-2 smartphone households & 400K+ UPI-enabled dairy vendors (SAM); Year-1 target of 2,000 vendors across 5 cities (SOM).
- **Go-To-Market:** Hyperlocal pilot with 20 dairy booths (~1,500 households) via crate QR stickers and toll-free IVR; free for households and ₹199/month SaaS for vendors.
- **Third-Party Dependencies & Mitigations:**
  - *Cloud STT / LLMs (Wispr Flow, OpenAI, Gemini):* Per-minute/token cost mitigated by browser Web Speech API + deterministic zero-key local parser.
  - *PSTN Telephony / IVR (Exotel / Twilio):* Call-minute cost mitigated by `<20s` calls and smartphone web/voice usage.
- **Prototype Scope Note:** The current Round 2 build uses in-memory state (resets on container restart) and a browser-based IVR call simulator (`1800-SWAR-MILK`) for instant zero-key evaluation.
