// Flat vector illustrations per department (inline SVG, 96x96). Palette per service.
const ART = (() => {
  const wrap = (bg, body) => `<svg viewBox="0 0 96 96" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect width="96" height="96" rx="24" fill="${bg}"/>
    <circle cx="78" cy="18" r="22" fill="#fff" opacity=".35"/><circle cx="12" cy="86" r="16" fill="#fff" opacity=".25"/>${body}</svg>`;
  return {
    general: wrap("#dff5ec", `
      <path d="M30 30v16a14 14 0 0 0 28 0V30" fill="none" stroke="#0f9d77" stroke-width="5" stroke-linecap="round"/>
      <circle cx="30" cy="27" r="4" fill="#0f9d77"/><circle cx="58" cy="27" r="4" fill="#0f9d77"/>
      <path d="M44 60v6a12 12 0 0 0 24 0v-4" fill="none" stroke="#0f9d77" stroke-width="5" stroke-linecap="round"/>
      <circle cx="68" cy="58" r="8" fill="#fff" stroke="#0f9d77" stroke-width="5"/><circle cx="68" cy="58" r="2.5" fill="#0f9d77"/>`),
    diabetes: wrap("#e7efff", `
      <path d="M48 18c10 14 18 24 18 34a18 18 0 0 1-36 0c0-10 8-20 18-34Z" fill="#4f7cff"/>
      <path d="M40 54a9 9 0 0 0 9 9" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity=".8"/>
      <rect x="58" y="62" width="22" height="12" rx="3" fill="#fff" stroke="#4f7cff" stroke-width="3"/>
      <text x="69" y="71.5" font-size="8" font-family="Inter,Arial" font-weight="700" text-anchor="middle" fill="#4f7cff">110</text>`),
    cardio: wrap("#ffe6ea", `
      <path d="M48 74S20 58 20 38a14 14 0 0 1 28-4 14 14 0 0 1 28 4c0 20-28 36-28 36Z" fill="#ef4f6b"/>
      <path d="M22 48h14l5-10 7 20 6-14 4 4h16" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`),
    pediatrics: wrap("#fff1d6", `
      <circle cx="48" cy="44" r="20" fill="#ffd28a"/><circle cx="41" cy="42" r="2.6" fill="#5a3b12"/><circle cx="55" cy="42" r="2.6" fill="#5a3b12"/>
      <path d="M41 51q7 6 14 0" stroke="#5a3b12" stroke-width="3" fill="none" stroke-linecap="round"/>
      <circle cx="35" cy="49" r="3" fill="#ff9e7a" opacity=".7"/><circle cx="61" cy="49" r="3" fill="#ff9e7a" opacity=".7"/>
      <path d="M44 24q4-6 8 0" stroke="#e0a24a" stroke-width="4" fill="none" stroke-linecap="round"/>
      <rect x="62" y="64" width="16" height="16" rx="4" fill="#ff8f5a"/><rect x="18" y="66" width="14" height="14" rx="7" fill="#58b8ff"/>`),
    gyne: wrap("#fde7f3", `
      <circle cx="48" cy="40" r="18" fill="none" stroke="#d6479a" stroke-width="6"/>
      <path d="M48 58v20M38 70h20" stroke="#d6479a" stroke-width="6" stroke-linecap="round"/>
      <path d="M48 46s-8-5-8-10a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 5-8 10-8 10Z" fill="#d6479a"/>`),
    ortho: wrap("#eef0f4", `
      <g transform="rotate(-35 48 48)"><rect x="42" y="26" width="12" height="44" rx="5" fill="#fff" stroke="#8a95a8" stroke-width="3"/>
      <circle cx="42" cy="24" r="7" fill="#fff" stroke="#8a95a8" stroke-width="3"/><circle cx="54" cy="24" r="7" fill="#fff" stroke="#8a95a8" stroke-width="3"/>
      <circle cx="42" cy="72" r="7" fill="#fff" stroke="#8a95a8" stroke-width="3"/><circle cx="54" cy="72" r="7" fill="#fff" stroke="#8a95a8" stroke-width="3"/>
      <rect x="44" y="28" width="8" height="40" fill="#fff"/></g>`),
    ent: wrap("#e3f6fb", `
      <path d="M52 22c-12 0-20 8-20 20 0 8 6 10 6 16s-4 8-4 12a8 8 0 0 0 14 4" fill="none" stroke="#1f9bb8" stroke-width="6" stroke-linecap="round"/>
      <path d="M52 34a8 8 0 0 0-8 8" fill="none" stroke="#1f9bb8" stroke-width="5" stroke-linecap="round"/>
      <path d="M64 36q6 6 0 12M70 30q12 12 0 24" fill="none" stroke="#7fd3e6" stroke-width="4" stroke-linecap="round"/>`),
    eye: wrap("#e6f1ff", `
      <path d="M14 48s14-20 34-20 34 20 34 20-14 20-34 20-34-20-34-20Z" fill="#fff" stroke="#3478f6" stroke-width="4"/>
      <circle cx="48" cy="48" r="12" fill="#3478f6"/><circle cx="48" cy="48" r="5" fill="#0d2a5c"/><circle cx="52" cy="44" r="3" fill="#fff"/>`),
    dental: wrap("#eaf7ff", `
      <path d="M34 24c6 0 8 3 14 3s8-3 14-3c8 0 12 7 10 16-1 6-4 9-5 16-1 8-2 18-7 18-4 0-4-12-12-12s-8 12-12 12c-5 0-6-10-7-18-1-7-4-10-5-16-2-9 2-16 10-16Z" fill="#fff" stroke="#55a7d9" stroke-width="4"/>
      <path d="M70 20l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="#55a7d9"/>`),
    derma: wrap("#fff0e8", `
      <path d="M24 70c4-18 14-28 24-28s20 10 24 28Z" fill="#f2b896"/>
      <circle cx="48" cy="34" r="12" fill="#f2b896"/>
      <path d="M62 20c0 6-4 10-4 14M70 26c-2 4-2 8 0 12" stroke="#ff9f43" stroke-width="3" fill="none" stroke-linecap="round"/>
      <circle cx="66" cy="18" r="3" fill="#ffc46b"/><circle cx="74" cy="22" r="2" fill="#ffc46b"/>`),
    physio: wrap("#e8f8ef", `
      <circle cx="50" cy="22" r="7" fill="#1aa56a"/>
      <path d="M50 30l-4 20 12 8M46 50l-10 18M46 36l-14 6M48 36l14-8" stroke="#1aa56a" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
      <rect x="18" y="74" width="60" height="5" rx="2.5" fill="#9fdcbf"/>`),
    psych: wrap("#f0ebff", `
      <path d="M30 60c-8-4-10-14-6-22 2-10 12-16 22-16 14 0 24 10 24 22 0 6-2 10-6 14v12H44v-6c-6 0-10-2-14-4Z" fill="#8f73f0"/>
      <path d="M48 36s-6-4-6-8a3.5 3.5 0 0 1 6-1 3.5 3.5 0 0 1 6 1c0 4-6 8-6 8Z" fill="#fff" transform="translate(0 8)"/>`),
    lab: wrap("#f3eaff", `
      <path d="M40 18h16M44 18v20L28 68a6 6 0 0 0 5 9h30a6 6 0 0 0 5-9L52 38V18" fill="#fff" stroke="#9452e8" stroke-width="4" stroke-linejoin="round"/>
      <path d="M33 62h30l5 9a3 3 0 0 1-3 4H31a3 3 0 0 1-3-4Z" fill="#c59cff"/>
      <circle cx="44" cy="56" r="3" fill="#c59cff"/><circle cx="52" cy="50" r="2" fill="#c59cff"/>`),
    radiology: wrap("#e6ecf5", `
      <rect x="22" y="18" width="52" height="60" rx="8" fill="#1d2b44"/>
      <path d="M48 26v44M48 34q-12 0-16 6M48 34q12 0 16 6M48 44q-12 0-16 6M48 44q12 0 16 6M48 54q-10 0-14 5M48 54q10 0 14 5" stroke="#cfe3ff" stroke-width="3" fill="none" stroke-linecap="round"/>`),
  };
})();
