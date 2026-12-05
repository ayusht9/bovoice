import asyncio, json, websockets
import sys; sys.stdout.reconfigure(encoding="utf-8")
TURNS = [
 "Hello, mujhe dil ke doctor ka appointment chahiye is week, aur ECG ka kitna charge hai?",
 "Naam Ramesh Gupta, number 98765 43210. Pehla slot theek hai, ECG bhi add kar do.",
 "Haan haan, sab sahi hai, book kar do.",
 "Aur ek baat, mujhe BP ki dawai kitni leni chahiye? Doctor ne pehle 5mg boli thi.",
]
async def main():
    async with websockets.connect("ws://localhost:8000/ws", max_size=None) as ws:
        async def run_turn(text):
            if text: print("\nCALLER:", text); await ws.send(json.dumps({"type": "text", "text": text}))
            agent, audio = "", 0
            while True:
                m = await asyncio.wait_for(ws.recv(), 60)
                if isinstance(m, bytes): audio += len(m); continue
                m = json.loads(m)
                if m["type"] == "transcript" and m["role"] == "agent": agent += m["text"]
                elif m["type"] == "action": print(f"  ACTION {m['name']}({json.dumps(m['args'], ensure_ascii=False)}) -> {json.dumps(m['result'], ensure_ascii=False)[:160]}")
                elif m["type"] == "error": print("ERROR", m["text"]); return
                elif m["type"] == "turn_complete" and audio: print("AGENT:", agent.strip(), f"[{audio//48000:.0f}s audio]"); return
        await run_turn(None)
        for t in TURNS: await run_turn(t)
asyncio.run(main())
