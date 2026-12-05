// UI strings: English / Hindi
const STR = {
  en: {
    tagline: "Booking over Voice", offline: "Offline", live: "Live call", onHoldPill: "On hold",
    clinic: "Sanjeevani Clinic", callSub: "BoVoice receptionist", calling: "calling…", connected: "Connected", ended: "Call ended",
    tap: "Tap the green button to call", connecting: "Connecting…", listening: "Listening", thinking: "Thinking…",
    speaking: "Speaking", handoff: "Receptionist joining…", onhold: "On hold", muted: "Muted",
    mute: "mute", hold: "hold", resume: "resume", record: "record", stopRec: "stop", noiseTest: "Noise test",
    recSaved: "Call recording saved", recSub: (s) => `${s} · both sides of the call`, download: "Download recording", recording: "Recording",
    tip: "Use headphones for the best experience. You can interrupt anytime.",
    opsTitle: "Live operations", opsSub: "Every word, decision and action of the agent, in real time.",
    respTime: "Response time", language: "Language", mood: "Caller mood", intent: "Intent",
    median0: "median —", median: (m, n) => `median ${m} s · ${n} turn${n > 1 ? "s" : ""}`,
    autoDetected: "auto-detected", liveSentiment: "live sentiment", whatTheyWant: "what they want",
    tabActivity: "Activity", tabConvo: "Conversation", tabBookings: "Bookings", tabServices: "Services",
    emptyFeed: "Agent actions will appear here during the call.", emptyConvo: "The transcript appears here.",
    typeMsg: "Type a message instead of speaking…", send: "Send", relayPh: "Say something to the caller through the agent…",
    relay: "Relay", resolved: "Mark resolved", reset: "Reset demo data", noBookings: "No bookings yet. Book one by voice.",
    deskNeeded: "Receptionist needed", deskEmergency: "Emergency — take over now",
    quick: [["Transferring to doctor", "Main receptionist Priya bol rahi hoon, aapki call doctor ko transfer kar rahi hoon."],
            ["Call 108 now", "Please turant 108 par call karein, hum bhi ambulance ko inform kar rahe hain."],
            ["Approve refund", "Refund approve ho gaya hai, 3 din mein aapke account mein aa jayega."]],
    callStarted: "Call started", callEnded: "Call ended", heldAt: "Put on hold", resumedAt: "Resumed",
    receptionist: "Receptionist", cancelled: "Cancelled",
    doctors: (n) => `${n} doctor${n > 1 ? "s" : ""}`, tests: (n) => `${n} tests`, yrs: "yrs", speaks: "speaks",
    slotsToday: (n) => `${n} slots today`, notToday: "Not available today", testsHeading: "Tests",
    micBlocked: "Microphone blocked — allow access", connProblem: "Connection problem — try again",
    ev: {
      kb: "Checked clinic knowledge", slots: (d) => `Checked availability · ${d}`, noDoc: "No matching doctor",
      open: (n) => `${n} open slot${n > 1 ? "s" : ""}`, noOpen: "No open slots", on: "on",
      booked: (id) => `Appointment booked · ${id}`, sms: "SMS confirmation sent to", waitConfirm: "Waiting for caller’s confirmation",
      blocked: "Booking blocked", lookup: "Looked up bookings", found: (n) => n ? `${n} active booking${n > 1 ? "s" : ""} found` : "No active bookings",
      cancelled: (id) => `Booking cancelled · ${id}`, released: "Slot released back to the schedule", cancelHold: "Cancellation on hold",
      handoff: (u) => `Handed to receptionist · ${u} priority`, relayed: "Receptionist relayed a message",
      patient: "Patient", doctor: "Doctor", when: "When", testsL: "Tests", total: "Est. total",
    },
  },
  hi: {
    tagline: "आवाज़ से बुकिंग", offline: "ऑफ़लाइन", live: "कॉल चालू", onHoldPill: "होल्ड पर",
    clinic: "संजीवनी क्लिनिक", callSub: "BoVoice रिसेप्शनिस्ट", calling: "कॉल हो रही है…", connected: "जुड़ गया", ended: "कॉल समाप्त",
    tap: "कॉल करने के लिए हरा बटन दबाएँ", connecting: "जोड़ रहे हैं…", listening: "सुन रहे हैं", thinking: "सोच रहे हैं…",
    speaking: "बोल रहे हैं", handoff: "रिसेप्शनिस्ट जुड़ रहे हैं…", onhold: "होल्ड पर", muted: "म्यूट",
    mute: "म्यूट", hold: "होल्ड", resume: "जारी", record: "रिकॉर्ड", stopRec: "रोकें", noiseTest: "शोर टेस्ट",
    recSaved: "कॉल रिकॉर्डिंग सेव हुई", recSub: (s) => `${s} · दोनों तरफ़ की आवाज़`, download: "रिकॉर्डिंग डाउनलोड करें", recording: "रिकॉर्डिंग",
    tip: "बेहतर अनुभव के लिए हेडफ़ोन लगाएँ। आप कभी भी बीच में बोल सकते हैं।",
    opsTitle: "लाइव संचालन", opsSub: "एजेंट का हर शब्द, निर्णय और कार्य — रियल टाइम में।",
    respTime: "जवाब का समय", language: "भाषा", mood: "कॉलर का मूड", intent: "इरादा",
    median0: "औसत —", median: (m, n) => `औसत ${m} सेकंड · ${n} बार`,
    autoDetected: "अपने-आप पहचानी", liveSentiment: "लाइव भावना", whatTheyWant: "वे क्या चाहते हैं",
    tabActivity: "गतिविधि", tabConvo: "बातचीत", tabBookings: "बुकिंग", tabServices: "सेवाएँ",
    emptyFeed: "कॉल के दौरान एजेंट के कार्य यहाँ दिखेंगे।", emptyConvo: "बातचीत यहाँ दिखेगी।",
    typeMsg: "बोलने की जगह यहाँ लिखें…", send: "भेजें", relayPh: "एजेंट के ज़रिए कॉलर को संदेश भेजें…",
    relay: "भेजें", resolved: "हल हो गया", reset: "डेमो डेटा रीसेट करें", noBookings: "अभी कोई बुकिंग नहीं। आवाज़ से बुक करें।",
    deskNeeded: "रिसेप्शनिस्ट की ज़रूरत", deskEmergency: "आपातकाल — तुरंत संभालें",
    quick: [["डॉक्टर को ट्रांसफ़र", "Main receptionist Priya bol rahi hoon, aapki call doctor ko transfer kar rahi hoon."],
            ["108 पर कॉल करें", "Please turant 108 par call karein, hum bhi ambulance ko inform kar rahe hain."],
            ["रिफ़ंड मंज़ूर", "Refund approve ho gaya hai, 3 din mein aapke account mein aa jayega."]],
    callStarted: "कॉल शुरू", callEnded: "कॉल समाप्त", heldAt: "होल्ड पर रखा", resumedAt: "फिर शुरू",
    receptionist: "रिसेप्शनिस्ट", cancelled: "रद्द",
    doctors: (n) => `${n} डॉक्टर`, tests: (n) => `${n} जाँचें`, yrs: "वर्ष", speaks: "भाषाएँ",
    slotsToday: (n) => `आज ${n} स्लॉट`, notToday: "आज उपलब्ध नहीं", testsHeading: "जाँचें",
    micBlocked: "माइक की अनुमति दें", connProblem: "कनेक्शन में दिक्कत — फिर कोशिश करें",
    ev: {
      kb: "क्लिनिक जानकारी देखी", slots: (d) => `उपलब्धता देखी · ${d}`, noDoc: "डॉक्टर नहीं मिले",
      open: (n) => `${n} खाली स्लॉट`, noOpen: "कोई स्लॉट खाली नहीं", on: "—",
      booked: (id) => `अपॉइंटमेंट बुक · ${id}`, sms: "SMS भेजा गया", waitConfirm: "कॉलर की पुष्टि का इंतज़ार",
      blocked: "बुकिंग रोकी गई", lookup: "बुकिंग खोजी", found: (n) => n ? `${n} सक्रिय बुकिंग मिली` : "कोई सक्रिय बुकिंग नहीं",
      cancelled: (id) => `बुकिंग रद्द · ${id}`, released: "स्लॉट फिर से खाली", cancelHold: "रद्द करना रुका",
      handoff: (u) => `रिसेप्शनिस्ट को सौंपा · ${u}`, relayed: "रिसेप्शनिस्ट का संदेश पहुँचाया",
      patient: "मरीज़", doctor: "डॉक्टर", when: "कब", testsL: "जाँचें", total: "अनुमानित कुल",
    },
  },
};
let LANG = (() => { try { return localStorage.getItem("bv-lang") || "en"; } catch { return "en"; } })();
const T = (k) => STR[LANG][k] ?? STR.en[k];

function applyI18n() {
  document.documentElement.lang = LANG;
  document.body.classList.toggle("hi", LANG === "hi");
  document.querySelectorAll("[data-i18n]").forEach((el) => { const v = T(el.dataset.i18n); if (typeof v === "string") el.textContent = v; });
  document.querySelectorAll("[data-i18n-ph]").forEach((el) => (el.placeholder = T(el.dataset.i18nPh)));
  document.querySelectorAll(".lang-toggle button").forEach((b) => b.classList.toggle("on", b.dataset.lang === LANG));
}
