# SwarDairy — Voice-First Daily Milk & Local Vendor Route

**Track:** Livelihoods and Small Business (*India Runs on Voice — Scaler × Wispr Flow Hackathon*)

SwarDairy is a two-sided voice-first prototype for India's daily milk and neighborhood dairy/kirana ecosystem:
- **Customer Voice & IVR Call-to-Book:** Households speak naturally in Hinglish/Hindi/regional languages (e.g., *"Kal subah 1 liter toned milk pause karo, aur aaj shaam 2 packet dahi bhejo"*) — like LPG gas booking, with spoken confirmation and 1-tap Undo.
- **Vendor 5:30 AM Hands-Free Route:** Local *doodhwalas* and dairy shops hear a grouped morning street summary and update deliveries + *udhaar* (credit) by voice (*"Flat 102 delivered, 60 rupees cash"*).

---

## Quick Start (Docker Compose — Zero API Keys Needed)

```bash
docker compose up --build
```

Then open **http://localhost:3000** in Chrome or Edge.

> **No `.env` file or secret API keys are required.** SwarDairy starts immediately with its built-in Hinglish/regional NLP parser and browser Web Speech API (`SpeechRecognition` + `speechSynthesis`).

---

## Local Development (Without Docker)

```bash
npm install
npm test
npm start
```

Open **http://localhost:3000**.

---

## Environment Variables (`.env.example`)

All API keys are **optional**. If unset, the UI displays `"key not set"` in the status footer and runs on the built-in voice & NLP engine.

| Variable | Required | Description |
| :--- | :--- | :--- |
| `PORT` | No | Server port (defaults to `3000`) |
| `WISPR_API_KEY` | No | Optional Wispr Flow STT key |
| `OPENAI_API_KEY` | No | Optional OpenAI key for cloud intent parsing |
| `GEMINI_API_KEY` | No | Optional Gemini key for cloud intent parsing |
