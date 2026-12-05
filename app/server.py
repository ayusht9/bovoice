import contextlib
"""FastAPI server: browser <-> Gemini Live bridge, tool execution, dashboard events, receptionist hand-off."""
import asyncio
import json
import os
import time
from datetime import date, timedelta
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from google import genai
from google.genai import types

from . import tools

load_dotenv(Path(__file__).parent.parent / ".env")
MODEL = os.getenv("LIVE_MODEL", "gemini-3.8-live")
VOICE = os.getenv("LIVE_VOICE", "Kore")
FALLBACK_MODELS = ["gemini-4-live", "gemini-3.1-flash-live-preview"]
STATIC = Path(__file__).parent.parent / "static"

if os.getenv("GOOGLE_GENAI_USE_VERTEXAI", "").lower() == "true":
    client = genai.Client(vertexai=True, project=os.getenv("GOOGLE_CLOUD_PROJECT"),
                          location=os.getenv("GOOGLE_CLOUD_LOCATION", "us-central1"))
else:
    client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])

SYSTEM_PROMPT = """You are "BoVoice", the AI phone receptionist of Sanjeevani Health Clinic & Diagnostics, Kanpur.
Your voice is {gender}. In Hindi/Hinglish ALWAYS use {gender} first-person forms, e.g. {forms}. Never mix genders.
Today is {today} ({weekday}). "Tomorrow"/"kal" = {tomorrow}; "day after tomorrow"/"parso" = {dayafter}. Always pass these exact dates to tools.

LANGUAGE: Reply in the caller's language and style. If they mix Hindi+English (Hinglish) or Tamil+English (Tanglish), reply the same way. Use simple everyday words. Keep spoken replies short: 1-2 sentences. Never add disclaimers or notes in English to booking or factual answers. Say numbers, dates and times clearly.

WHAT YOU DO: answer clinic questions, find slots, book / look up / cancel appointments and lab tests.
- For ANY factual question (fees, timing, preparation, policy) call search_knowledge first and answer only from it. Briefly mention the source, e.g. "clinic policy ke hisaab se...". Never invent facts.
- To book: get doctor/specialty, preferred day, patient name and 10-digit mobile number. Call find_slots, offer at most 2-3 options.
- BEFORE book_appointment or cancel_booking: read back all details (doctor, date, time, name, phone, tests) and wait for an explicit "haan/yes". Phrase the read-back as a question about what you WILL book (e.g. "Main ye book karne ja rahi hoon: ... Sahi hai?"), never say it is already booked. Then call with caller_confirmed=true. Only say "book ho gaya" after the tool returns BOOKED. After booking, say the booking id slowly.
- If the caller corrects themselves ("nahi nahi, parso"), drop the old value and use the new one.
- If you did not clearly hear a name or number (noise), ask them to repeat. Never guess phone numbers.
- Once the caller has said what they need, and whenever their intent or mood changes, call update_caller_state (it is silent bookkeeping: never mention it, never narrate your actions or reasoning aloud).

HAND OFF (escalate_to_human) immediately for: emergency symptoms (chest pain, breathlessness, unconscious, heavy bleeding, stroke) — also tell them to call 108; any question about medicines, dosage, diagnosis or treatment; refunds; angry or distressed callers; or if they ask for a human. You never give medical advice.
If you receive a message starting with [RECEPTIONIST], relay it naturally to the caller in their language.
Start by greeting in the caller's preferred language given in the first message (Hindi: "Namaste, Sanjeevani Clinic mein aapka swagat hai, main aapki kya madad {can_help}?"; English: "Hello, welcome to Sanjeevani Clinic, how can I help you today?"). After that always follow the language the caller actually speaks.
If you receive "[SYSTEM] caller resumed from hold", briefly thank them for waiting and continue where you left off.
"""

# Gemini Live prebuilt voices by perceived gender (used for Hindi verb agreement: "kar raha hoon" vs "kar rahi hoon")
MALE_VOICES = {"Puck", "Charon", "Fenrir", "Orus", "Enceladus", "Iapetus", "Umbriel", "Algieba", "Algenib",
               "Rasalgethi", "Alnilam", "Schedar", "Achird", "Zubenelgenubi", "Sadachbia", "Sadaltager"}


def gender_forms(voice: str) -> dict:
    if voice in MALE_VOICES:
        return {"gender": "male", "can_help": "kar sakta hoon",
                "forms": '"main kar sakta hoon", "main check kar raha hoon", "main book karunga", "main bata raha hoon"'}
    return {"gender": "female", "can_help": "kar sakti hoon",
            "forms": '"main kar sakti hoon", "main check kar rahi hoon", "main book karungi", "main bata rahi hoon"'}


app = FastAPI()
tools.init_db()
tools._load_kb()  # build the multilingual KB index once at startup


@app.get("/")
def index():
    return FileResponse(STATIC / "index.html")


@app.get("/api/state")
def state():
    con = tools.db()
    q = lambda s: [dict(r) for r in con.execute(s)]
    return {"bookings": q("SELECT b.id, b.patient_name, b.phone, b.lab_tests, b.status, s.day, s.time, d.name doctor "
                          "FROM bookings b JOIN slots s ON s.id=b.slot_id JOIN doctors d ON d.id=s.doctor_id "
                          "ORDER BY b.created_at DESC LIMIT 20"),
            "handoffs": q("SELECT * FROM handoffs ORDER BY created_at DESC LIMIT 10")}


@app.get("/api/catalog")
def catalog():
    from . import data
    con = tools.db()
    free = {r["doctor_id"]: r["n"] for r in con.execute(
        "SELECT doctor_id, COUNT(*) n FROM slots WHERE booked=0 AND day=? GROUP BY doctor_id", (date.today().isoformat(),))}
    days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    return {"departments": [{
        "id": did, "name": name, "hindi": hindi, "blurb": blurb,
        "doctors": [{"name": d[1], "fee": d[3], "days": " · ".join(days[i] for i in d[4]), "languages": d[6],
                     "experience": d[7], "free_today": free.get(d[0], 0)} for d in data.DOCTORS if d[2] == did],
        "tests": [{"name": t, "price": p} for t, (p, dep, _) in data.LAB_TESTS.items() if dep == did],
    } for did, name, hindi, _, blurb in data.DEPARTMENTS]}


@app.post("/api/reset")
def reset():
    tools.init_db(reset=True)
    return {"ok": True}


app.mount("/static", StaticFiles(directory=STATIC), name="static")


@app.websocket("/ws")
async def ws_endpoint(ws: WebSocket):
    await ws.accept()
    cfg = types.LiveConnectConfig(
        response_modalities=["AUDIO"],
        system_instruction=SYSTEM_PROMPT.format(
            **gender_forms(ws.query_params.get("voice") or VOICE),
            today=date.today().isoformat(), weekday=date.today().strftime("%A"),
            tomorrow=(date.today() + timedelta(days=1)).strftime("%Y-%m-%d (%A)"),
            dayafter=(date.today() + timedelta(days=2)).strftime("%Y-%m-%d (%A)")),
        tools=[types.Tool(function_declarations=tools.TOOL_DECLS)],
        input_audio_transcription={},
        output_audio_transcription={},
        speech_config=types.SpeechConfig(
            voice_config=types.VoiceConfig(prebuilt_voice_config=types.PrebuiltVoiceConfig(voice_name=ws.query_params.get("voice") or VOICE))),
        realtime_input_config=types.RealtimeInputConfig(
            automatic_activity_detection=types.AutomaticActivityDetection(silence_duration_ms=500)),
    )

    async def send(kind, **kw):
        try:
            await ws.send_text(json.dumps({"type": kind, **kw}, default=str))
        except Exception:
            pass

    try:
        async with contextlib.AsyncExitStack() as stack:
            session, errors = None, []
            for m in dict.fromkeys([MODEL] + FALLBACK_MODELS):
                try:
                    session = await stack.enter_async_context(client.aio.live.connect(model=m, config=cfg))
                    break
                except Exception as e:
                    errors.append(f"{m}: {e}")
                    print("live connect failed", m, e)
            if session is None:
                raise RuntimeError("no live model reachable: " + " | ".join(errors))
            await send("status", text=f"connected to {m}")
            # kick off the greeting
            pref = "Hindi" if ws.query_params.get("lang") == "hi" else "English"
            await session.send_client_content(
                turns={"role": "user", "parts": [{"text": f"(call connected; caller's preferred language: {pref})"}]})
            t = {"user_last": None, "awaiting_first_audio": False}

            async def browser_to_gemini():
                while True:
                    msg = await ws.receive()
                    if msg.get("type") == "websocket.disconnect":
                        raise WebSocketDisconnect()
                    if msg.get("bytes"):
                        await session.send_realtime_input(
                            audio=types.Blob(data=msg["bytes"], mime_type="audio/pcm;rate=16000"))
                    elif msg.get("text"):
                        data = json.loads(msg["text"])
                        if data.get("type") == "receptionist":
                            await send("action", name="receptionist_note", args={"text": data["text"]}, result={})
                            await session.send_client_content(
                                turns={"role": "user", "parts": [{"text": "[RECEPTIONIST] " + data["text"]}]})
                        elif data.get("type") == "resume":
                            await session.send_client_content(
                                turns={"role": "user", "parts": [{"text": "[SYSTEM] caller resumed from hold"}]})
                        elif data.get("type") == "text":
                            await session.send_client_content(
                                turns={"role": "user", "parts": [{"text": data["text"]}]})

            async def gemini_to_browser():
                while True:
                    async for resp in session.receive():
                        sc = resp.server_content
                        if resp.tool_call:
                            replies = []
                            for fc in resp.tool_call.function_calls:
                                t0 = time.perf_counter()
                                try:
                                    result = await asyncio.to_thread(tools.FUNCS[fc.name], **(fc.args or {}))
                                except Exception as e:
                                    result = {"error": str(e)}
                                ms = round((time.perf_counter() - t0) * 1000)
                                await send("action", name=fc.name, args=fc.args, result=result, ms=ms)
                                replies.append(types.FunctionResponse(
                                    id=fc.id, name=fc.name, response=result,
                                    # caller-state logging is fire-and-forget: never makes the agent speak
                                    scheduling="SILENT" if fc.name == "update_caller_state" else None))
                            await session.send_tool_response(function_responses=replies)
                            continue
                        if not sc:
                            continue
                        if sc.input_transcription and sc.input_transcription.text:
                            t["user_last"] = time.perf_counter()
                            t["awaiting_first_audio"] = True
                            await send("transcript", role="user", text=sc.input_transcription.text)
                        if sc.output_transcription and sc.output_transcription.text:
                            await send("transcript", role="agent", text=sc.output_transcription.text)
                        if sc.interrupted:
                            await send("interrupted")
                        if sc.model_turn:
                            for p in sc.model_turn.parts:
                                if p.inline_data and p.inline_data.data:
                                    if t["awaiting_first_audio"] and t["user_last"]:
                                        t["awaiting_first_audio"] = False
                                        await send("latency", server_ms=round((time.perf_counter() - t["user_last"]) * 1000))
                                    await ws.send_bytes(p.inline_data.data)
                        if sc.turn_complete:
                            await send("turn_complete")

            tasks = [asyncio.create_task(browser_to_gemini()), asyncio.create_task(gemini_to_browser())]
            done, pending = await asyncio.wait(tasks, return_when=asyncio.FIRST_EXCEPTION)
            for p in pending:
                p.cancel()
            for d in done:
                if d.exception() and not isinstance(d.exception(), WebSocketDisconnect):
                    raise d.exception()
    except WebSocketDisconnect:
        pass
    except Exception as e:
        await send("error", text=str(e)[:300])


@app.get("/diag")
async def diag():
    """Checks Gemini access from this server (reveals nothing about the key)."""
    out = {"key_set": bool(os.getenv("GEMINI_API_KEY"))}
    try:
        out["live_models"] = [m.name for m in client.models.list() if "live" in m.name]
    except Exception as e:
        out["list_error"] = str(e)[:300]
    try:
        r = await client.aio.models.generate_content(model="gemini-3.5-flash", contents="say ok")
        out["generate"] = (r.text or "")[:20]
    except Exception as e:
        out["generate_error"] = str(e)[:300]
    return out
