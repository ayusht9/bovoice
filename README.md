<p align="center"><img src="docs/summary.jpg" alt="BoVoice" width="820"></p>

<p align="center">
  <a href="https://bovoice.onrender.com"><img src="https://img.shields.io/badge/live_demo-bovoice.onrender.com-6c5ce7" alt="Live demo"></a>
  <a href="https://youtu.be/Sh1Cp6nDgFU"><img src="https://img.shields.io/badge/video-YouTube-red?logo=youtube" alt="Demo video"></a>
  <img src="https://img.shields.io/badge/Gemini_Live-gemini--3.8--live-1a73e8?logo=googlegemini&logoColor=white" alt="Gemini Live">
  <img src="https://img.shields.io/badge/python-3.11+-3776ab?logo=python&logoColor=white" alt="Python">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-green" alt="MIT license"></a>
</p>

# BoVoice — Booking over Voice

A real-time phone receptionist for Tier-2/3 city clinics, built on the **Gemini Live API** (native audio-to-audio).
Callers speak Hinglish, Hindi, English or Tanglish. The agent answers from the clinic's knowledge base, books, looks up and cancels appointments and lab tests, and hands off to a human receptionist when needed.

Built by **Doomsday Developers** for *Build with Google Gemini* (Customer & Frontline Voice Agents).

![Call screen and live operations dashboard](docs/dashboard.jpg)

## Run locally
```
pip install -r requirements.txt
echo GEMINI_API_KEY=your-key > .env
python -m uvicorn app.server:app --port 8000
```
Open http://localhost:8000, click **Start call** and speak. Use headphones so the agent doesn't hear itself.
No microphone? `python scripts/simulate_call.py` runs a scripted call against the server.

| `.env` key | Purpose |
|---|---|
| `GEMINI_API_KEY` | Gemini Live and knowledge-base embeddings |
| `LIVE_MODEL` | Default `gemini-3.8-live` |
| `OPENAI_API_KEY` | Optional fallback for embeddings |
| `GOOGLE_GENAI_USE_VERTEXAI=true` + `GOOGLE_CLOUD_PROJECT` | Use Vertex AI instead |

## Deploy
The included `Dockerfile` runs anywhere that serves containers. `render.yaml` deploys to Render in one click; set `GEMINI_API_KEY` there. `/diag` checks Gemini access from the server.
Keep `google-genai` pinned at 2.x: 3.x does not reach the Live models.

## Architecture
```
Browser mic ─16kHz PCM─▶ FastAPI /ws ─▶ Gemini Live (gemini-3.8-live)
   ▲  24kHz PCM, transcripts,             │ function calls
   │  actions, latency                     ▼
Dashboard ◀──────────────────────── tools.py
 (transcript, latency,                ├─ search_knowledge → KB (English + Hindi docs, gemini-embedding-2)
  actions, receptionist desk)         ├─ find_slots / book_appointment / lookup_booking / cancel_booking → SQLite
                                      ├─ escalate_to_human → receptionist queue (dashboard)
                                      └─ update_caller_state → intent / sentiment / language tiles
Receptionist types a note ──▶ injected as [RECEPTIONIST] ──▶ agent relays it to the caller by voice
```

## Safety and trust built into the tools
- `book_appointment` and `cancel_booking` **refuse** unless `caller_confirmed=true`, so the agent must read the details back and get a yes first.
- Phone numbers are checked (10 digits), and duplicate bookings (same phone, doctor and day) are caught.
- 14 departments, 16 doctors and 16 tests come from synthetic data in `app/data.py`, which also generates the doctors directory in the knowledge base, so the database and the agent never disagree. Hinglish words such as "dil", "haddi" and "aankh" match the right department.
- Answers name their source ("clinic policy ke hisaab se…"). The knowledge base deliberately includes a **Hindi policy document** that English queries retrieve, showing search across languages.
- Emergencies, medicine or dosage questions, refunds and upset callers are escalated to the receptionist. The agent never gives medical advice.

## Try it
1. *"Mujhe kal Dr. Sharma ka appointment chahiye, aur sugar test ke liye fasting karni padegi kya?"* — answer plus slot options
2. Interrupt mid-sentence: *"Nahi, kal nahi, parso evening"* — it stops and re-plans
3. Give name and number, say *"haan"* — a booking appears in the Bookings tab
4. *"Cancel karne ka charge lagta hai kya?"* — answered from the Hindi policy document
5. *"BP ki dawai kitni leni chahiye?"* — handed to the receptionist desk; type a note and the agent relays it

## License
[MIT](LICENSE) © 2026 Doomsday Developers
