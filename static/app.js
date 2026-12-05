// BoVoice — browser client
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

let ws, micCtx, playCtx, micStream, workletNode, noiseGain, analyser, micAnalyser, holdTone, recorder, recChunks = [], recStart = 0;
let playHead = 0, playing = [], muted = false, held = false, noiseOn = false;
let lastVoiceAt = 0, userSpoke = false, micLevel = 0, callStart = 0, timerId;
let handoffActive = false;
const latencies = [];
let cur = { role: null, convo: null, cap: null };

/* ---------------- audio worklet: mic -> 16 kHz PCM16 ---------------- */
const WORKLET = `
class Mic extends AudioWorkletProcessor {
  constructor(){ super(); this.buf=[]; this.ratio=sampleRate/16000; this.acc=0; }
  process(inputs){
    const ch = inputs[0][0]; if(!ch) return true;
    let sum=0;
    for(let i=0;i<ch.length;i++){ sum+=ch[i]*ch[i];
      this.acc+=1; if(this.acc>=this.ratio){ this.acc-=this.ratio;
        const s=Math.max(-1,Math.min(1,ch[i])); this.buf.push(s<0?s*0x8000:s*0x7fff); } }
    const rms=Math.sqrt(sum/ch.length);
    if(this.buf.length>=1600){ const out=new Int16Array(this.buf); this.buf=[];
      this.port.postMessage({pcm:out.buffer, rms},[out.buffer]); }
    else this.port.postMessage({rms});
    return true;
  }
}
registerProcessor('mic', Mic);`;

/* ---------------- phone state + orb ---------------- */
function setState(s) {
  if (held) s = "hold";
  else if (handoffActive && s !== "idle" && s !== "speaking") s = "handoff";
  if ($("phone").dataset.state === s && !muted) return;
  $("phone").dataset.state = s;
  $("stateLabel").textContent = muted && s !== "idle" && s !== "hold" ? T("muted") : T({ idle: "tap", hold: "onhold" }[s] || s);
}

let agentLevel = 0;
const fbuf = new Uint8Array(512);
function animate() {
  if (analyser && !held) {
    analyser.getByteTimeDomainData(fbuf);
    let sum = 0; for (const v of fbuf) { const x = (v - 128) / 128; sum += x * x; }
    agentLevel = agentLevel * 0.6 + Math.sqrt(sum / fbuf.length) * 0.4;
  } else agentLevel *= 0.8;
  if (window.DEMO_LEVELS) { const d = window.DEMO_LEVELS(); micLevel = d.mic; agentLevel = d.agent; } // demo replay drives the orb
  if (micAnalyser && !muted && !held) {
    micAnalyser.getByteTimeDomainData(fbuf);
    let sum = 0; for (const v of fbuf) { const x = (v - 128) / 128; sum += x * x; }
    const rms = Math.sqrt(sum / fbuf.length);
    micLevel = Math.max(micLevel, rms);
    if (rms > 0.03) { lastVoiceAt = performance.now(); if (!playing.length) userSpoke = true; }
  }
  const lvl = held ? 0 : Math.max(micLevel * 3.2, agentLevel * 4);
  $("orb").style.setProperty("--s", (1 + Math.min(lvl, 0.6) * 0.45).toFixed(3));
  $("orbGlow").style.setProperty("--g", (1 + Math.min(lvl, 0.6) * 0.9).toFixed(3));
  $("orb").classList.toggle("fast", lvl > 0.06);
  micLevel *= 0.85;
  if (micCtx) {
    if (held) setState("hold");
    else if (playing.length) setState("speaking");
    else if (performance.now() - lastVoiceAt < 400 && !muted) setState("listening");
    else if (userSpoke) setState("thinking");
    else if ($("phone").dataset.state !== "connecting") setState("listening");
  }
  requestAnimationFrame(animate);
}

/* ---------------- captions + conversation ---------------- */
function clearEmpty(el) { el.querySelector(".empty")?.remove(); }
function addTranscript(role, text) {
  if (cur.role !== role) {
    clearEmpty($("convo"));
    const b = document.createElement("div"); b.className = "bubble " + role; $("convo").append(b);
    const c = document.createElement("div"); c.className = role === "user" ? "u" : "a"; $("captions").append(c);
    while ($("captions").children.length > 3) $("captions").firstChild.remove();
    cur = { role, convo: b, cap: c };
  }
  cur.convo.textContent += text; cur.cap.textContent += text;
  $("convo").scrollTop = $("convo").scrollHeight;
}
const hhmm = () => new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
function divider(text) { clearEmpty($("convo")); const d = document.createElement("div"); d.className = "divider"; d.textContent = `${text} · ${hhmm()}`; $("convo").append(d); cur = {}; }

/* ---------------- human-readable activity ---------------- */
const locale = () => (LANG === "hi" ? "hi-IN" : "en-IN");
const fmtDate = (d) => new Date(d + "T00:00").toLocaleDateString(locale(), { weekday: "short", day: "numeric", month: "short" });
const fmtTime = (t) => { const [h, m] = t.split(":").map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };
const title = (s) => String(s || "").replace(/\b\w/g, (c) => c.toUpperCase());

function describe(name, a = {}, r = {}) {
  const E = T("ev");
  switch (name) {
    case "search_knowledge": {
      const srcs = [...new Set((r.results || []).map((x) => x.source.split("›").pop().trim()))].slice(0, 3);
      return { ic: "🔎", kind: "info", t: E.kb, s: `“${esc(a.query)}”`, chips: srcs.map((x) => `<span class="chip src">${esc(x)}</span>`).join("") };
    }
    case "find_slots": {
      if (r.error) return { ic: "🗓️", kind: "warn", t: E.noDoc, s: esc(a.doctor_or_specialty) };
      const d = (r.results || [])[0] || {}, slots = d.free_slots || [];
      return { ic: "🗓️", kind: "info", t: E.slots(esc(d.doctor || a.doctor_or_specialty)),
        s: slots.length ? E.open(slots.length) + (a.date_str ? ` · ${fmtDate(a.date_str)}` : "") : E.noOpen,
        chips: slots.slice(0, 6).map((x) => `<span class="chip">${fmtDate(x.date)} · ${fmtTime(x.time)}</span>`).join("") };
    }
    case "book_appointment":
      if (r.status === "BOOKED") return { ic: "✅", kind: "", t: E.booked(esc(r.booking_id)), s: `${E.sms} ${esc(r.sms_sent_to)}`,
        extra: `<div class="receipt"><span>${E.patient}</span><b>${esc(a.patient_name)}</b><span>${E.doctor}</span><b>${esc(r.doctor)}</b><span>${E.when}</span><b>${fmtDate(r.date)}, ${fmtTime(r.time)}</b>${(a.lab_tests || []).length ? `<span>${E.testsL}</span><b>${esc(a.lab_tests.map(title).join(", "))}</b>` : ""}<span>${E.total}</span><b>₹${r.estimated_total_rs}</b></div>` };
      return { ic: "✋", kind: "warn", t: a.caller_confirmed ? E.blocked : E.waitConfirm, s: a.caller_confirmed ? esc(r.reason) : "" };
    case "lookup_booking": {
      const n = (r.bookings || []).length;
      return { ic: "📋", kind: "info", t: E.lookup, s: E.found(n),
        chips: (r.bookings || []).map((b) => `<span class="chip">${esc(b.booking_id)} · ${esc(b.doctor)} · ${fmtDate(b.date)}</span>`).join("") };
    }
    case "cancel_booking":
      return r.status === "CANCELLED" ? { ic: "↩️", kind: "warn", t: E.cancelled(esc(r.booking_id)), s: E.released }
        : { ic: "✋", kind: "warn", t: E.cancelHold, s: "" };
    case "escalate_to_human":
      return { ic: "🧑‍⚕️", kind: "bad", t: E.handoff(title(a.urgency)), s: esc(a.reason) };
    case "receptionist_note":
      return { ic: "💬", kind: "warn", t: E.relayed, s: `“${esc(a.text)}”` };
    default:
      return { ic: "⚙️", kind: "info", t: title(name.replace(/_/g, " ")), s: "" };
  }
}

function addEvent(m) {
  if (m.name === "update_caller_state") {
    const a = m.args || {};
    $("lang").textContent = a.language || "—"; $("mood").textContent = a.sentiment || "—"; $("intent").textContent = a.intent || "—";
    $("mood").className = "cap " + (["angry", "distressed", "frustrated"].includes(a.sentiment) ? "slow" : a.sentiment === "confused" ? "ok" : "");
    return;
  }
  const d = describe(m.name, m.args || {}, m.result || {});
  clearEmpty($("feed"));
  const el = document.createElement("div"); el.className = "ev " + d.kind;
  el.innerHTML = `<div class="ev-ic">${d.ic}</div><div class="ev-body"><div class="ev-title">${d.t}</div>${d.s ? `<div class="ev-sub">${d.s}</div>` : ""}${d.chips ? `<div class="chips">${d.chips}</div>` : ""}${d.extra || ""}</div><div class="ev-time">${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</div>`;
  $("feed").append(el); $("feed").scrollTop = $("feed").scrollHeight;
  if (m.name === "escalate_to_human") showDesk(m.args || {});
  if (m.name === "receptionist_note") { clearEmpty($("convo")); const b = document.createElement("div"); b.className = "bubble rec"; b.textContent = `${T("receptionist")}: ${m.args.text}`; $("convo").append(b); cur = {}; }
  if (["book_appointment", "cancel_booking"].includes(m.name)) refreshBookings();
}

let deskArgs = null;
function showDesk(a) {
  handoffActive = true; deskArgs = a;
  $("desk").hidden = false; $("desk").classList.toggle("emergency", a.urgency === "emergency");
  renderDesk(); $("recIn").focus({ preventScroll: true });
}
function renderDesk() {
  if (deskArgs) {
    $("deskTitle").textContent = deskArgs.urgency === "emergency" ? T("deskEmergency") : T("deskNeeded");
    $("deskText").textContent = `${deskArgs.reason}${deskArgs.summary ? " — " + deskArgs.summary : ""}`;
  }
  $("quick").innerHTML = T("quick").map(([label, text]) => `<button data-q="${esc(text)}">${esc(label)}</button>`).join("");
  $("quick").querySelectorAll("button").forEach((b) => (b.onclick = () => relay(b.dataset.q)));
}
$("deskDone").onclick = () => { handoffActive = false; deskArgs = null; $("desk").hidden = true; };

/* ---------------- latency ---------------- */
function showLatency(ms) {
  if (ms) latencies.push(ms);
  if (!latencies.length) return;
  const last = latencies[latencies.length - 1], s = [...latencies].sort((a, b) => a - b), med = s[Math.floor(s.length / 2)];
  const cls = (v) => (v < 1000 ? "good" : v < 1800 ? "ok" : "slow");
  $("latLast").textContent = (last / 1000).toFixed(2) + " s"; $("latLast").className = cls(last);
  $("latMed").textContent = T("median")((med / 1000).toFixed(2), latencies.length);
}

/* ---------------- playback ---------------- */
function playPcm(buf) {
  if (held) return; // agent audio is dropped while the caller is on hold
  const i16 = new Int16Array(buf), f32 = new Float32Array(i16.length);
  for (let i = 0; i < i16.length; i++) f32[i] = i16[i] / 32768;
  const ab = playCtx.createBuffer(1, f32.length, 24000); ab.copyToChannel(f32, 0);
  const src = playCtx.createBufferSource(); src.buffer = ab; src.connect(analyser);
  playHead = Math.max(playHead, playCtx.currentTime + 0.03); src.start(playHead); playHead += ab.duration;
  playing.push(src); src.onended = () => { playing = playing.filter((p) => p !== src); };
}
function stopPlayback() { playing.forEach((s) => { try { s.stop(); } catch {} }); playing = []; playHead = 0; }

function makeNoise(ctx) { // brown noise + murmur bursts = busy clinic lobby
  const len = ctx.sampleRate * 4, b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5 + Math.sin(i / 37) * Math.random() * 0.08 * (Math.sin(i / 9000) > 0.3 ? 1 : 0); }
  const src = ctx.createBufferSource(); src.buffer = b; src.loop = true; src.start(); return src;
}

function startHoldMusic() { // soft arpeggio so the caller knows they're on hold
  const g = playCtx.createGain(); g.gain.value = 0.05; g.connect(playCtx.destination);
  const notes = [523.25, 659.25, 783.99, 659.25]; let i = 0;
  const tick = () => {
    const o = playCtx.createOscillator(), e = playCtx.createGain();
    o.type = "sine"; o.frequency.value = notes[i++ % notes.length];
    e.gain.setValueAtTime(0, playCtx.currentTime); e.gain.linearRampToValueAtTime(1, playCtx.currentTime + 0.05);
    e.gain.exponentialRampToValueAtTime(0.001, playCtx.currentTime + 0.9);
    o.connect(e).connect(g); o.start(); o.stop(playCtx.currentTime + 1);
  };
  tick(); holdTone = setInterval(tick, 700);
}
function stopHoldMusic() { clearInterval(holdTone); holdTone = null; }

function toggleHold() {
  if (!micCtx) return;
  held = !held;
  $("holdBtn").classList.toggle("on", held); $("holdBadge").hidden = !held;
  $("holdBtn").querySelector(".kl").textContent = held ? T("resume") : T("hold");
  $("connPill").textContent = held ? T("onHoldPill") : T("live");
  $("connPill").classList.toggle("hold", held); $("connPill").classList.toggle("live", !held);
  if (held) { stopPlayback(); userSpoke = false; startHoldMusic(); divider(T("heldAt")); }
  else { stopHoldMusic(); divider(T("resumedAt")); ws?.readyState === 1 && ws.send(JSON.stringify({ type: "resume" })); }
  setState(held ? "hold" : "listening");
}

/* ---------------- call lifecycle ---------------- */
async function startCall() {
  $("callBtn").disabled = true; setState("connecting"); $("callSub").textContent = T("calling");
  playCtx = new AudioContext({ sampleRate: 24000 });
  analyser = playCtx.createAnalyser(); analyser.fftSize = 512; analyser.connect(playCtx.destination);
  micCtx = new AudioContext();
  micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  await micCtx.audioWorklet.addModule(URL.createObjectURL(new Blob([WORKLET], { type: "text/javascript" })));
  workletNode = new AudioWorkletNode(micCtx, "mic");
  noiseGain = micCtx.createGain(); noiseGain.gain.value = noiseOn ? 0.35 : 0;
  makeNoise(micCtx).connect(noiseGain); noiseGain.connect(workletNode);
  const micSrc = micCtx.createMediaStreamSource(micStream);
  micSrc.connect(workletNode);
  micAnalyser = micCtx.createAnalyser(); micAnalyser.fftSize = 512; micSrc.connect(micAnalyser); // speech detection on raw mic only

  ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws?lang=${LANG}`);
  ws.binaryType = "arraybuffer";
  ws.onclose = () => endCall(true);
  ws.onmessage = (e) => {
    if (e.data instanceof ArrayBuffer) {
      if (userSpoke && !held) { userSpoke = false; const ms = performance.now() - lastVoiceAt; if (ms > 150) showLatency(ms); }
      return playPcm(e.data);
    }
    const m = JSON.parse(e.data);
    if (m.type === "status") {
      $("connPill").textContent = T("live"); $("connPill").classList.add("live"); $("callSub").textContent = T("connected");
      divider(T("callStarted")); callStart = Date.now();
    }
    else if (m.type === "transcript") addTranscript(m.role, m.text);
    else if (m.type === "action") addEvent(m);
    else if (m.type === "interrupted") { stopPlayback(); cur = {}; }
    else if (m.type === "turn_complete") cur = {};
    else if (m.type === "error") { $("stateLabel").textContent = T("connProblem"); console.error(m.text); }
  };
  workletNode.port.onmessage = ({ data }) => {
    if (muted || held) return;
    if (data.pcm && ws.readyState === 1) ws.send(data.pcm);
  };
  callStart = Date.now();
  timerId = setInterval(() => { const s = Math.floor((Date.now() - callStart) / 1000); $("timer").textContent = `${String(s / 60 | 0).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; }, 500);
  $("callBtn").classList.add("live"); $("callBtn").disabled = false; $("muteBtn").disabled = false; $("holdBtn").disabled = false; $("recBtn").disabled = false;
}

function endCall(fromClose) {
  if (!micCtx) return;
  if (!fromClose && ws) ws.close();
  stopHoldMusic(); stopRecording();
  micStream?.getTracks().forEach((t) => t.stop()); micCtx.close(); stopPlayback(); playCtx?.close();
  micCtx = playCtx = analyser = micAnalyser = null; $("captions").innerHTML = ""; cur = {}; clearInterval(timerId); userSpoke = false; held = false; muted = false;
  $("callBtn").classList.remove("live");
  ["muteBtn", "holdBtn", "recBtn"].forEach((id) => { $(id).disabled = true; $(id).classList.remove("on"); });
  $("holdBtn").querySelector(".kl").textContent = T("hold"); $("holdBadge").hidden = true;
  $("connPill").textContent = T("offline"); $("connPill").classList.remove("live", "hold");
  $("callSub").textContent = T("ended");
  divider(T("callEnded")); setState("idle");
}

/* ---------------- bookings ---------------- */
let lastBookings = [];
async function refreshBookings() {
  lastBookings = (await (await fetch("/api/state")).json()).bookings;
  renderBookings();
}
function renderBookings() {
  $("bkCount").textContent = lastBookings.filter((b) => b.status === "confirmed").length;
  $("bookings").innerHTML = lastBookings.length ? lastBookings.map((b) => {
    const d = new Date(b.day + "T00:00"), tests = JSON.parse(b.lab_tests || "[]");
    return `<div class="bk"><div class="bk-date"><b>${d.getDate()}</b><small>${d.toLocaleDateString(locale(), { month: "short" })}</small></div>
      <div class="bk-main"><b>${esc(b.patient_name)}</b><span>${esc(b.doctor)} · ${fmtTime(b.time)}${tests.length ? " · " + esc(tests.map(title).join(", ")) : ""}</span></div>
      <span class="tag ${b.status}">${b.status === "confirmed" ? esc(b.id) : T("cancelled")}</span></div>`;
  }).join("") : `<p class="empty">${T("noBookings")}</p>`;
}

/* ---------------- services catalogue ---------------- */
const AV_COLORS = ["#6d5dfc", "#12a86b", "#d6479a", "#9452e8", "#e07b2a", "#1f9bb8", "#ef4f6b"];
let catalog = [], openDept = null;
async function loadCatalog() {
  catalog = (await (await fetch("/api/catalog")).json()).departments;
  renderCatalog();
}
function renderCatalog() {
  const hi = LANG === "hi";
  $("svcCount").textContent = catalog.length;
  $("svcGrid").innerHTML = catalog.map((d) => `<button class="svc ${d.id === openDept ? "on" : ""}" data-id="${d.id}">${ART[d.id] || ""}
    <b>${esc(hi ? d.hindi : d.name)}</b><span>${esc(hi ? d.name : d.hindi)}</span>
    <span class="meta">${d.doctors.length ? T("doctors")(d.doctors.length) : T("tests")(d.tests.length)}</span></button>`).join("");
  $("svcGrid").querySelectorAll(".svc").forEach((b) => (b.onclick = () => showDept(b.dataset.id)));
  if (openDept) showDept(openDept, false);
}
function showDept(id, scroll = true) {
  const d = catalog.find((x) => x.id === id); if (!d) return;
  openDept = id;
  $("svcGrid").querySelectorAll(".svc").forEach((b) => b.classList.toggle("on", b.dataset.id === id));
  const initials = (n) => n.replace(/^Dr\.\s*/, "").split(" ").map((w) => w[0]).slice(0, 2).join("");
  $("svcDetail").hidden = false;
  $("svcDetail").innerHTML = `<div class="svc-hero">${ART[d.id] || ""}<div><h3>${esc(d.name)} · ${esc(d.hindi)}</h3><p>${esc(d.blurb)}</p></div></div>
    ${d.doctors.map((x, i) => `<div class="doc"><div class="doc-av" style="background:${AV_COLORS[(x.name.length + i) % AV_COLORS.length]}">${esc(initials(x.name))}</div>
      <div class="doc-main"><b>${esc(x.name)}</b><span>${x.experience} ${T("yrs")} · ${esc(x.days)} · ${T("speaks")} ${esc(x.languages)}</span></div>
      <div class="doc-fee"><b>₹${x.fee}</b><span class="free ${x.free_today ? "" : "none"}">${x.free_today ? T("slotsToday")(x.free_today) : T("notToday")}</span></div></div>`).join("")}
    ${d.tests.length ? `<h3 style="margin:12px 0 4px;font-size:13px;color:var(--muted)">${T("testsHeading")}</h3><div class="test-list">${d.tests.map((t) => `<span class="chip">${esc(title(t.name))} · ₹${t.price}</span>`).join("")}</div>` : ""}`;
  if (scroll) $("svcDetail").scrollIntoView({ behavior: "smooth", block: "nearest" });
}

/* ---------------- language ---------------- */
function setLang(l) {
  LANG = l; try { localStorage.setItem("bv-lang", l); } catch {}
  applyI18n(); renderDesk(); renderBookings(); renderCatalog(); showLatency();
  const st = $("phone").dataset.state; $("phone").dataset.state = ""; setState(st);
  if (micCtx) { $("recBtn").querySelector(".kl").textContent = recorder ? T("stopRec") : T("record"); $("connPill").textContent = held ? T("onHoldPill") : T("live"); $("holdBtn").querySelector(".kl").textContent = held ? T("resume") : T("hold"); }
}
document.querySelectorAll(".lang-toggle button").forEach((b) => (b.onclick = () => setLang(b.dataset.lang)));

/* ---------------- wiring ---------------- */
function openTab(name) {
  document.querySelectorAll(".tab").forEach((x) => x.classList.toggle("on", x.dataset.tab === name));
  document.querySelectorAll(".pane").forEach((p) => (p.hidden = p.id !== "pane-" + name));
}
document.querySelectorAll(".tab").forEach((t) => (t.onclick = () => { openTab(t.dataset.tab); history.replaceState(null, "", "#/" + t.dataset.tab); }));
function relay(text) { if (ws?.readyState === 1 && text) ws.send(JSON.stringify({ type: "receptionist", text })); }

$("callBtn").onclick = () => (micCtx ? endCall() : startCall().catch((e) => { endCall(true); setState("idle"); $("stateLabel").textContent = T("micBlocked"); $("callBtn").disabled = false; console.error(e); }));
$("muteBtn").onclick = () => { muted = !muted; $("muteBtn").classList.toggle("on", muted); $("phone").dataset.state = ""; };
$("holdBtn").onclick = toggleHold;
$("recBtn").onclick = () => (recorder ? stopRecording() : startRecording());

/* ---------------- call recording (caller + agent mixed) ---------------- */
function startRecording() {
  if (!playCtx || recorder) return;
  const dest = playCtx.createMediaStreamDestination();
  analyser.connect(dest);                                   // agent voice
  playCtx.createMediaStreamSource(micStream).connect(dest); // caller voice
  recChunks = []; recStart = Date.now();
  recorder = new MediaRecorder(dest.stream);
  recorder.ondataavailable = (e) => e.data.size && recChunks.push(e.data);
  recorder.onstop = () => {
    const secs = Math.round((Date.now() - recStart) / 1000);
    const url = URL.createObjectURL(new Blob(recChunks, { type: recorder?.mimeType || "audio/webm" }));
    const name = `bovoice-call-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")}.webm`;
    clearEmpty($("feed"));
    const el = document.createElement("div"); el.className = "ev info";
    el.innerHTML = `<div class="ev-ic">🎙️</div><div class="ev-body"><div class="ev-title">${T("recSaved")}</div><div class="ev-sub">${T("recSub")(`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`)}</div><audio controls src="${url}"></audio><a class="dl" href="${url}" download="${name}">⬇ ${T("download")}</a></div><div class="ev-time">${hhmm()}</div>`;
    $("feed").append(el); $("feed").scrollTop = $("feed").scrollHeight;
    recorder = null;
  };
  recorder.start(1000);
  $("recBtn").classList.add("on"); $("recBtn").querySelector(".kl").textContent = T("stopRec");
  divider(T("recording"));
}
function stopRecording() {
  if (!recorder) return;
  recorder.stop();
  $("recBtn").classList.remove("on"); $("recBtn").querySelector(".kl").textContent = T("record");
}

/* ---------------- fit the iPhone to the viewport ---------------- */
function fitPhone() {
  const ip = $("iphone"); ip.style.zoom = 1;
  const h = ip.offsetHeight, w = ip.offsetWidth;
  const stageW = ip.parentElement.clientWidth || w;
  const availH = window.innerWidth > 960 ? window.innerHeight - (document.body.classList.contains("demo") ? 330 : 130) : Infinity;
  ip.style.zoom = Math.max(0.55, Math.min(1, availH / h, stageW / w)).toFixed(3);
}
addEventListener("resize", fitPhone); fitPhone();
$("noiseBtn").onclick = () => { noiseOn = !noiseOn; $("noiseBtn").classList.toggle("on", noiseOn); if (noiseGain) noiseGain.gain.value = noiseOn ? 0.35 : 0; };
$("recForm").onsubmit = (e) => { e.preventDefault(); relay($("recIn").value.trim()); $("recIn").value = ""; };
$("textForm").onsubmit = (e) => { e.preventDefault(); const v = $("textIn").value.trim(); if (ws?.readyState === 1 && v) { addTranscript("user", v); cur = {}; ws.send(JSON.stringify({ type: "text", text: v })); $("textIn").value = ""; } };
$("resetBtn").onclick = async () => { await fetch("/api/reset", { method: "POST" }); refreshBookings(); loadCatalog(); };

const tickClock = () => { const d = new Date(); $("clock").textContent = `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")}`; };
tickClock(); setInterval(tickClock, 15000);

applyI18n(); renderDesk(); setState("idle");
const HASH = location.hash.replace(/^#\/?/, "").split("/");
if (HASH[0]) openTab(HASH[0]);
refreshBookings();
loadCatalog().then(() => { if (HASH[1]) showDept(HASH[1], false); });
requestAnimationFrame(animate);
