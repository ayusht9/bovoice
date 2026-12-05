# BoVoice — Booking over Voice (Challenge 3)

BoVoice is a real-time voice agent, shown here for a Tier-2 city clinic and diagnostic lab, built on the **Gemini Live API** (native audio-to-audio).
Callers speak Hinglish, Hindi or Tanglish. The agent answers from the clinic's knowledge base, books, looks up and cancels appointments and lab tests in a mock clinic database, and hands off to a human receptionist when a decision needs one.

## Run it
```
pip install -r requirements.txt
python -m uvicorn app.server:app --port 8000
```
Open http://localhost:8000, click **Start call** and speak. Use headphones so the agent doesn't hear its own voice and interrupt itself.

`.env` settings:
| Key | Purpose |
|---|---|
| `GEMINI_API_KEY` | Gemini Live API and multilingual embeddings for the knowledge base |
| `LIVE_MODEL` | Default `gemini-3.8-live` |
| `OPENAI_API_KEY` | Optional fallback for knowledge-base embeddings |
| `GOOGLE_GENAI_USE_VERTEXAI=true` + `GOOGLE_CLOUD_PROJECT` | Switch to Vertex AI (needs billing) |

Test without a microphone: `python scripts/simulate_call.py` (server must be running).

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

## Demo script (about 3 minutes, tick **Clinic background noise**)
1. *"Hello, mujhe kal Dr. Sharma ka appointment chahiye, morning mein, aur sugar test ke liye fasting karni padegi kya?"* → answer from the knowledge base plus slot options
2. **Interrupt** while the agent is listing slots: *"Nahi nahi, kal nahi, parso evening"* → the agent stops talking and re-plans
3. Give name and number, the agent reads back, you say *"haan"* → **BOOKED** row appears in the database table
4. *"Cancel karne ka charge lagta hai kya?"* → answer from the **Hindi** policy document
5. *"Mujhe BP ki dawai kitni leni chahiye?"* → handoff card appears on the receptionist desk; type a note, and the agent relays it
6. Point at the latency tiles (first audio typically ≈0.5–1 s after you stop speaking)

## Measured so far
- Gemini Live time to first audio: **0.44 s** (text-prompt test), `gemini-3.8-live`
- Knowledge-base search: ≈0.5 s, with English queries finding the right Hindi policy section 4/4 times
- Simulated Hinglish call: question answered, read-back, booked, medicine question escalated, all correct

## Next steps
- Telephony channel (Twilio/Exotel media stream into the same `/ws` bridge)
- ROI sheet: cost per resolved call compared with the receptionist cost, first-call resolution, calls handled after hours
- Bonus: summarise call themes for the clinic (common questions, missed demand)
