"""Mock clinic backend (SQLite) + knowledge-base search + tool declarations for Gemini Live."""
import json
import math
import os
import re
import sqlite3
import uuid
from datetime import date, datetime, timedelta
from pathlib import Path

ROOT = Path(__file__).parent
DB_PATH = ROOT.parent / "clinic.db"
KB_DIR = ROOT / "kb"

from . import data

LAB_TESTS = {k: v[0] for k, v in data.LAB_TESTS.items()}
DEPT = {d[0]: d for d in data.DEPARTMENTS}


# ---------------------------------------------------------------- database
def db():
    con = sqlite3.connect(DB_PATH)
    con.row_factory = sqlite3.Row
    return con


def init_db(reset: bool = False):
    con = db()
    if reset:  # drop tables rather than deleting the file (Windows keeps the file locked)
        con.executescript("DROP TABLE IF EXISTS doctors; DROP TABLE IF EXISTS slots; "
                          "DROP TABLE IF EXISTS bookings; DROP TABLE IF EXISTS handoffs;")
    con.executescript("""
    CREATE TABLE IF NOT EXISTS doctors(id TEXT PRIMARY KEY, name TEXT, specialty TEXT, fee INT, dept TEXT,
        aliases TEXT, languages TEXT, experience INT);
    CREATE TABLE IF NOT EXISTS slots(id TEXT PRIMARY KEY, doctor_id TEXT, day TEXT, time TEXT, booked INT DEFAULT 0);
    CREATE TABLE IF NOT EXISTS bookings(id TEXT PRIMARY KEY, slot_id TEXT, patient_name TEXT, phone TEXT,
        lab_tests TEXT, status TEXT, created_at TEXT);
    CREATE TABLE IF NOT EXISTS handoffs(id TEXT PRIMARY KEY, reason TEXT, urgency TEXT, summary TEXT,
        status TEXT, created_at TEXT);
    """)
    if not con.execute("SELECT 1 FROM doctors").fetchone():
        import random
        rnd = random.Random(42)
        today = date.today()
        for did, name, dept, fee, days, times, langs, exp in data.DOCTORS:
            _, dname, hindi, aliases, _ = DEPT[dept]
            con.execute("INSERT INTO doctors VALUES(?,?,?,?,?,?,?,?)",
                        (did, name, dname, fee, dept, f"{dname} {hindi} {aliases}".lower(), langs, exp))
            for i in range(14):
                d = today + timedelta(days=i)
                if d.weekday() in days:
                    for t in times:
                        con.execute("INSERT INTO slots(id,doctor_id,day,time) VALUES(?,?,?,?)",
                                    (f"{did}-{d:%m%d}-{t.replace(':', '')}", did, d.isoformat(), t))
        # synthetic existing bookings (~35% of the next 3 days is taken, so "full" cases happen)
        soon = con.execute("SELECT id FROM slots WHERE day<=?", ((today + timedelta(days=3)).isoformat(),)).fetchall()
        tests = list(LAB_TESTS)
        for s in rnd.sample(soon, k=int(len(soon) * 0.35)):
            pname, phone = rnd.choice(data.PATIENTS)
            t = rnd.sample(tests, k=rnd.choice([0, 0, 0, 1, 2]))
            con.execute("UPDATE slots SET booked=1 WHERE id=?", (s["id"],))
            con.execute("INSERT INTO bookings VALUES(?,?,?,?,?,?,?)",
                        ("SHC-" + uuid.UUID(int=rnd.getrandbits(128)).hex[:5].upper(), s["id"], pname, phone,
                         json.dumps(t), "confirmed",
                         (datetime.now() - timedelta(hours=rnd.randint(2, 96))).isoformat()))
    con.commit()
    con.close()


# ---------------------------------------------------------------- knowledge base
_chunks: list[dict] = []
_embs: list[list[float]] | None = None


def _load_kb():
    global _embs
    docs = [(f.name, f.read_text(encoding="utf-8")) for f in sorted(KB_DIR.glob("*.md"))]
    docs.append(("doctors_directory.md", data.kb_markdown()))
    for fname, text in docs:
        for part in re.split(r"\n(?=## )", text):
            lines = part.strip().splitlines()
            if not lines or lines[0].startswith("# "):
                lines = lines[1:]
            if not lines:
                continue
            heading = lines[0].lstrip("# ").strip()
            _chunks.append({"source": f"{fname} › {heading}", "text": "\n".join(lines[1:]).strip(), "heading": heading})
    try:
        _embs = _embed([c["heading"] + "\n" + c["text"] for c in _chunks], "RETRIEVAL_DOCUMENT")
    except Exception as e:  # fall back to keyword search
        print("KB embeddings unavailable, using keyword search:", e)


_EMBED = {"provider": None}


def _embed(texts: list[str], task: str) -> list[list[float]]:
    """Multilingual embeddings: Gemini first (best cross-language), OpenAI as fallback."""
    if os.getenv("GEMINI_API_KEY") and _EMBED["provider"] in (None, "gemini"):
        try:
            from google import genai
            from google.genai import types
            if "client" not in _EMBED:
                _EMBED["client"] = genai.Client(api_key=os.environ["GEMINI_API_KEY"])
            out = []
            for text in texts:  # one call per text: embedding-2 merges multi-part contents into one vector
                r = _EMBED["client"].models.embed_content(
                    model="gemini-embedding-2", contents=text, config=types.EmbedContentConfig(task_type=task))
                out.append(r.embeddings[0].values)
            _EMBED["provider"] = "gemini"
            return out
        except Exception as e:
            if _EMBED["provider"] == "gemini":
                raise
            print("Gemini embeddings failed, trying OpenAI:", e)
    from openai import OpenAI
    _EMBED["provider"] = "openai"
    return [d.embedding for d in OpenAI().embeddings.create(model="text-embedding-3-small", input=texts).data]


def _cos(a, b):
    return sum(x * y for x, y in zip(a, b)) / (math.sqrt(sum(x * x for x in a)) * math.sqrt(sum(y * y for y in b)))


def search_knowledge(query: str, top_k: int = 3) -> dict:
    if not _chunks:
        _load_kb()
    if _embs:
        q = _embed([query], "RETRIEVAL_QUERY")[0]
        scored = sorted(((_cos(q, e), c) for e, c in zip(_embs, _chunks)), key=lambda x: -x[0])
    else:
        words = set(re.findall(r"\w+", query.lower()))
        scored = sorted(((len(words & set(re.findall(r"\w+", (c["heading"] + " " + c["text"]).lower()))), c)
                         for c in _chunks), key=lambda x: -x[0])
    return {"results": [{"source": c["source"], "content": c["text"]} for _, c in scored[:top_k]],
            "note": "Answer only from these results, in the caller's language. Mention the source briefly."}


# ---------------------------------------------------------------- clinic actions
def _wd(day: str) -> str:
    """Weekday for an ISO date, so the agent never has to compute it (it gets this wrong)."""
    return date.fromisoformat(day).strftime("%A")


def find_slots(doctor_or_specialty: str, date_str: str = "", part_of_day: str = "any") -> dict:
    con = db()
    words = [w for w in re.findall(r"\w+", doctor_or_specialty.lower()) if w not in ("dr", "doctor", "ka", "ke", "ki", "wala", "specialist")]
    docs = []
    for w in words or [""]:
        docs = con.execute("SELECT * FROM doctors WHERE lower(name) LIKE ? OR aliases LIKE ?", (f"%{w}%", f"%{w}%")).fetchall()
        if docs:
            break
    if not docs:
        names = [f"{r['name']} ({r['specialty']})" for r in con.execute("SELECT * FROM doctors")]
        return {"error": "No matching doctor.", "available_doctors": names}
    docs = docs[:3]
    out = []
    for d in docs:
        sql, args = "SELECT * FROM slots WHERE doctor_id=? AND booked=0 AND day>=?", [d["id"], date.today().isoformat()]
        if date_str:
            sql += " AND day=?"; args.append(date_str)
        if part_of_day == "morning":
            sql += " AND time<'13:00'"
        elif part_of_day == "evening":
            sql += " AND time>='13:00'"
        sql += " AND NOT (day=? AND time<=?)"; args += [date.today().isoformat(), datetime.now().strftime("%H:%M")]
        rows = con.execute(sql + " ORDER BY day,time LIMIT 6", args).fetchall()
        out.append({"doctor": d["name"], "specialty": d["specialty"], "fee_rs": d["fee"],
                    "free_slots": [{"slot_id": r["id"], "date": r["day"], "weekday": _wd(r["day"]), "time": r["time"]} for r in rows]})
    return {"results": out}


def book_appointment(slot_id: str, patient_name: str, phone: str, lab_tests: list | None = None,
                     caller_confirmed: bool = False) -> dict:
    if not caller_confirmed:
        return {"status": "NOT_BOOKED", "reason": "Read back doctor, date, time, name, phone and tests to the caller "
                "and get an explicit yes first, then call again with caller_confirmed=true."}
    digits = re.sub(r"\D", "", phone)[-10:]
    if len(digits) != 10:
        return {"status": "NOT_BOOKED", "reason": "Phone number must have 10 digits. Ask the caller to repeat it."}
    lab_tests = lab_tests or []
    unknown = [t for t in lab_tests if t.lower() not in LAB_TESTS]
    if unknown:
        return {"status": "NOT_BOOKED", "reason": f"Unknown tests {unknown}. Valid: {list(LAB_TESTS)}"}
    con = db()
    slot = con.execute("SELECT s.*, d.name dname, d.fee FROM slots s JOIN doctors d ON d.id=s.doctor_id WHERE s.id=?",
                       (slot_id,)).fetchone()
    if not slot:
        return {"status": "NOT_BOOKED", "reason": "Invalid slot_id. Call find_slots again."}
    if slot["booked"]:
        return {"status": "NOT_BOOKED", "reason": "Slot just got taken. Offer another slot."}
    dup = con.execute("SELECT b.id FROM bookings b JOIN slots s ON s.id=b.slot_id WHERE b.phone=? AND s.day=? "
                      "AND s.doctor_id=? AND b.status='confirmed'", (digits, slot["day"], slot["doctor_id"])).fetchone()
    if dup:
        return {"status": "NOT_BOOKED", "reason": f"Duplicate: this phone already has booking {dup['id']} with this "
                "doctor that day. Ask if they want to reschedule instead."}
    bid = "SHC-" + uuid.uuid4().hex[:5].upper()
    con.execute("UPDATE slots SET booked=1 WHERE id=?", (slot_id,))
    con.execute("INSERT INTO bookings VALUES(?,?,?,?,?,?,?)",
                (bid, slot_id, patient_name, digits, json.dumps(lab_tests), "confirmed", datetime.now().isoformat()))
    con.commit()
    total = slot["fee"] + sum(LAB_TESTS[t.lower()] for t in lab_tests)
    return {"status": "BOOKED", "booking_id": bid, "doctor": slot["dname"], "date": slot["day"], "weekday": _wd(slot["day"]), "time": slot["time"],
            "estimated_total_rs": total, "sms_sent_to": f"XXXXXX{digits[-4:]}"}


def lookup_booking(phone_or_booking_id: str) -> dict:
    con = db()
    key = phone_or_booking_id.strip().upper()
    digits = re.sub(r"\D", "", key)[-10:]
    rows = con.execute("SELECT b.*, s.day, s.time, d.name dname FROM bookings b JOIN slots s ON s.id=b.slot_id "
                       "JOIN doctors d ON d.id=s.doctor_id WHERE (b.id=? OR b.phone=?) AND b.status='confirmed'",
                       (key, digits or "-")).fetchall()
    return {"bookings": [{"booking_id": r["id"], "patient": r["patient_name"], "doctor": r["dname"],
                          "date": r["day"], "weekday": _wd(r["day"]), "time": r["time"], "lab_tests": json.loads(r["lab_tests"])} for r in rows]}


def cancel_booking(booking_id: str, caller_confirmed: bool = False) -> dict:
    if not caller_confirmed:
        return {"status": "NOT_CANCELLED", "reason": "Confirm with the caller first, then call with caller_confirmed=true."}
    con = db()
    r = con.execute("SELECT * FROM bookings WHERE id=? AND status='confirmed'", (booking_id.upper(),)).fetchone()
    if not r:
        return {"status": "NOT_CANCELLED", "reason": "Booking not found."}
    con.execute("UPDATE bookings SET status='cancelled' WHERE id=?", (r["id"],))
    con.execute("UPDATE slots SET booked=0 WHERE id=?", (r["slot_id"],))
    con.commit()
    return {"status": "CANCELLED", "booking_id": r["id"]}


def escalate_to_human(reason: str, urgency: str, summary: str, caller_sentiment: str = "neutral") -> dict:
    hid = "H-" + uuid.uuid4().hex[:4].upper()
    con = db()
    con.execute("INSERT INTO handoffs VALUES(?,?,?,?,?,?)",
                (hid, reason, urgency, f"[{caller_sentiment}] {summary}", "waiting", datetime.now().isoformat()))
    con.commit()
    return {"status": "RECEPTIONIST_NOTIFIED", "handoff_id": hid,
            "instruction": "Tell the caller a receptionist is joining now. Keep them calm. If the receptionist sends "
                           "a note, relay it. If urgency is emergency, also tell them to call 108 immediately."}


def update_caller_state(intent: str, sentiment: str, language: str) -> dict:
    return {"ok": True}


FUNCS = {f.__name__: f for f in [search_knowledge, find_slots, book_appointment, lookup_booking,
                                 cancel_booking, escalate_to_human, update_caller_state]}

# ---------------------------------------------------------------- declarations for Gemini
S, B, A = "STRING", "BOOLEAN", "ARRAY"
TOOL_DECLS = [
    {"name": "search_knowledge", "description": "Search the clinic knowledge base (timings, fees, doctors, address, "
     "lab test preparation & prices, cancellation/refund/emergency policy). Use before answering any factual question.",
     "parameters": {"type": "OBJECT", "properties": {"query": {"type": S, "description": "Search query in English."}},
                    "required": ["query"]}},
    {"name": "find_slots", "description": "Find free appointment slots for a doctor or specialty.",
     "parameters": {"type": "OBJECT", "properties": {
         "doctor_or_specialty": {"type": S, "description": "Doctor surname or department/body-part word in English, e.g. 'Sharma', 'heart', 'bone', 'child', 'skin', 'eye', 'teeth', 'sugar'"},
         "date_str": {"type": S, "description": "YYYY-MM-DD, optional"},
         "part_of_day": {"type": S, "enum": ["any", "morning", "evening"]}}, "required": ["doctor_or_specialty"]}},
    {"name": "book_appointment", "description": "Book a slot. Must read back details and get caller's yes first.",
     "parameters": {"type": "OBJECT", "properties": {
         "slot_id": {"type": S}, "patient_name": {"type": S}, "phone": {"type": S, "description": "10-digit mobile"},
         "lab_tests": {"type": A, "items": {"type": S}, "description": f"Optional, from: {list(LAB_TESTS)}"},
         "caller_confirmed": {"type": B, "description": "true only after the caller said yes to the read-back"}},
         "required": ["slot_id", "patient_name", "phone", "caller_confirmed"]}},
    {"name": "lookup_booking", "description": "Find existing bookings by phone number or booking id.",
     "parameters": {"type": "OBJECT", "properties": {"phone_or_booking_id": {"type": S}},
                    "required": ["phone_or_booking_id"]}},
    {"name": "cancel_booking", "description": "Cancel a booking (also used to undo a wrong booking or before rebooking).",
     "parameters": {"type": "OBJECT", "properties": {"booking_id": {"type": S}, "caller_confirmed": {"type": B}},
                    "required": ["booking_id", "caller_confirmed"]}},
    {"name": "escalate_to_human", "description": "Hand off to the human receptionist: emergencies, medical/medicine "
     "questions, angry or distressed callers, refunds, or anything you cannot do.",
     "parameters": {"type": "OBJECT", "properties": {
         "reason": {"type": S}, "urgency": {"type": S, "enum": ["emergency", "high", "normal"]},
         "summary": {"type": S, "description": "One-line English summary for the receptionist"},
         "caller_sentiment": {"type": S, "enum": ["calm", "neutral", "confused", "frustrated", "angry", "distressed"]}},
         "required": ["reason", "urgency", "summary"]}},
    {"name": "update_caller_state", "behavior": "NON_BLOCKING", "description": "Silently record the caller's current intent, sentiment and "
     "language whenever they change. Never mention this to the caller.",
     "parameters": {"type": "OBJECT", "properties": {
         "intent": {"type": S}, "sentiment": {"type": S, "enum": ["calm", "neutral", "confused", "frustrated", "angry", "distressed"]},
         "language": {"type": S, "description": "e.g. Hinglish, Hindi, Tamil, Tanglish, English"}},
         "required": ["intent", "sentiment", "language"]}},
]
