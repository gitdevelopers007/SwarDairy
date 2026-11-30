# SwarDairy — YouTube Demo Script (2 min 30 sec, ≤ 3 min limit)

**Checklist before recording:**
- Open **http://localhost:8080** in **Google Chrome** or **Microsoft Edge** (so live microphone `SpeechRecognition` and `speechSynthesis` work smoothly).
- Turn on **🔊 Voice Reply** in the top bar.
- Upload to YouTube as **Public** or **Unlisted** (do NOT set to Private; do NOT use Google Drive or Vimeo).

---

## Script

### 0:00 – 0:25 | The Problem (Hook)
> "Every morning in India, over 100 million households buy 1 to 2 liters of milk from local milkmen or neighborhood booths. Whenever you need to pause tomorrow's milk or add curd, it turns into 6 AM phone calls, missed WhatsApp messages, and month-end billing fights. Meanwhile, vendors are on bikes with wet hands—they can't type."

### 0:25 – 1:15 | Live Demo 1: Customer Voice (Multi-Intent Hinglish)
1. Show the **Customer Voice** tab (`Sharma Ji - Flat 102`).
2. Click **Tap & Speak** and say live into your mic:
   > *"Kal subah 1 liter toned milk pause karo, aur aaj shaam 2 packet dahi bhejo"*
3. Show how SwarDairy parses **both** actions, speaks back the confirmation aloud, updates **Tomorrow Morning: PAUSED**, adds **+2 Fresh Curd**, and updates the **Balance Due**.
4. Mention the **1-Tap Undo** button and click **Safety Check (>5L)** to show how it catches accidental large orders (*"Kya aapne 10 liter bola? Haan ya Naa boliye"*).

### 1:15 – 1:45 | Live Demo 2: IVR Call-to-Book (LPG Gas Style)
1. Switch to the **IVR Call-to-Book** tab.
2. Click **Call SwarDairy IVR** — let the viewer hear the IVR greeting.
3. Click **Speak Order** and say:
   > *"Kal subah 1 liter full cream bhejo"*
4. Explain: *"Just like booking an LPG gas cylinder in India—no smartphone app or typing needed."*

### 1:45 – 2:25 | Live Demo 3: Vendor 5:30 AM Hands-Free Route
1. Switch to **Vendor 5:30 AM Route**.
2. Click **Read Route Aloud** — let it speak the grouped lane summary.
3. Click **Vendor Voice Update** and say live into your mic:
   > *"Flat 102 delivered, 60 rupees cash"*
4. Point to the ledger updating **DELIVERED** and reducing Sharma Ji's **Udhaar Due** in real time.

### 2:25 – 2:35 | Closing
> "SwarDairy runs out-of-the-box with `docker compose up` and zero API keys required. Thank you!"
