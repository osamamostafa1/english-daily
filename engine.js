// English Daily engine: runs in the browser, no server.
// Words (free dictionary + translation), tenses, chunks, pronunciation, connected speech, transcript parsing.
(() => {
// Free local mode: no AI key needed.
// - words: free dictionary (dictionaryapi.dev) + free translation (MyMemory) + examples from the video itself
// - tenses: rule-based finder with ready explanations in Egyptian Arabic

function makeLocal() {
  let cache = {}; try { cache = JSON.parse(localStorage.getItem("ed:dict") || "{}"); } catch {}
  const saveCache = () => { try { localStorage.setItem("ed:dict", JSON.stringify(cache)); } catch {} };
  const POS = { noun: "اسم", verb: "فعل", adjective: "صفة", adverb: "ظرف", pronoun: "ضمير", preposition: "حرف جر", conjunction: "أداة ربط", interjection: "تعبير", phrase: "تعبير" };

  async function getJSON(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(url + " " + r.status);
    return r.json();
  }
  async function translate(text) {
    try {
      const j = await getJSON("https://api.mymemory.translated.net/get?langpair=en|ar&q=" + encodeURIComponent(text));
      const t = j?.responseData?.translatedText || "";
      return /MYMEMORY WARNING|QUOTA/i.test(t) ? "" : t;
    } catch { return ""; }
  }
  async function dictionary(word) {
    if (/\s/.test(word)) return null;
    try {
      const j = await getJSON("https://api.dictionaryapi.dev/api/v2/entries/en/" + encodeURIComponent(word.toLowerCase()));
      const e = Array.isArray(j) ? j[0] : null; if (!e) return null;
      const audio = (e.phonetics || []).map(p => p.audio).find(Boolean) || "";
      const phon = e.phonetic || (e.phonetics || []).map(p => p.text).find(Boolean) || "";
      const m = (e.meanings || [])[0] || {};
      const defs = (m.definitions || []).slice(0, 2);
      const exs = (e.meanings || []).flatMap(x => x.definitions || []).map(d => d.example).filter(Boolean).slice(0, 2);
      return { pos: m.partOfSpeech || "", def: defs.map(d => d.definition).join(" / "), examples: exs, audio, phon };
    } catch { return null; }
  }
  const re = w => new RegExp("\\b" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(s|es|ed|d|ing)?\\b", "i");

  async function words({ words, lines }) {
    const items = [];
    for (const raw of words || []) {
      const w = String(raw).trim(); const k = w.toLowerCase();
      if (!cache[k]) {
        const [d, ar] = await Promise.all([dictionary(w), translate(w)]);
        cache[k] = { d, ar, at: Date.now() }; saveCache();
      }
      const { d, ar } = cache[k];
      const r = re(w);
      const hits = (lines || []).map((t, i) => ({ t, i })).filter(x => r.test(x.t));
      const exVideo = hits.slice(0, 3).map(x => ({ en: x.t, ar: "من الفيديو", line: x.i }));
      const exDict = (d?.examples || []).map(x => ({ en: x, ar: "" }));
      items.push({
        word: w,
        type: d ? (POS[d.pos] || d.pos) : (/\s/.test(w) ? "تعبير" : ""),
        ar: ar || "—",
        explain: d?.def || "",
        phon: d?.phon || "",
        audio: d?.audio || "",
        line: hits.length ? hits[0].i : -1,
        count: hits.length,
        examples: exVideo.concat(exDict).slice(0, 4),
        forms: "",
        free: true
      });
    }
    return { items, free: true };
  }

  /* ---------- tenses (rule based) ---------- */
  const IRR = "was were had did went said got made took came saw knew thought told found gave left felt became began bought brought ate drank wrote spoke ran met paid sent spent sat stood understood lost kept heard built chose drove fell forgot grew hid held hung led lent meant rode rang rose sang sank shook shot showed slept sold sought stole struck swam taught threw tore wore won woke".split(" ");
  const PP = "been had done gone said got gotten made taken come seen known thought told found given left felt become begun bought brought eaten drunk written spoken run met paid sent spent sat stood understood lost kept heard built chosen driven fallen forgotten grown held led meant shown slept sold taught thrown worn won woken".split(" ");
  const NOT_PAST = "interested excited tired bored married used called named based scared worried surprised pleased disappointed red bed need speed feed indeed hundred".split(" ");
  const BASE = "work live like love want need think know have go do make take get see come say tell use try feel look help start play eat drink study learn speak talk watch read write call find give keep let mean meet move pay put run send sit stand understand believe enjoy hope prefer travel wake sleep spend leave remember forget hate wish seem plan agree build test deploy fix change ask answer show open close".split(" ");
  const SUBJ = "i you we they people";
  const pp = "(?:[a-z]+ed|" + PP.join("|") + ")";
  const RULES = [
    { id: "ppc", rx: new RegExp("\\b(have|has|'ve|'s|haven't|hasn't)\\s+(not\\s+)?been\\s+[a-z]+ing\\b", "i") },
    { id: "pastperf", rx: new RegExp("\\b(had|'d|hadn't)\\s+(not\\s+|already\\s+|just\\s+|never\\s+)?" + pp + "\\b", "i") },
    { id: "presperf", rx: new RegExp("\\b(have|has|'ve|haven't|hasn't)\\s+(not\\s+|already\\s+|just\\s+|never\\s+|ever\\s+|always\\s+)?" + pp + "\\b", "i") },
    { id: "goingto", rx: /\b(am|is|are|'m|'re|'s|was|were)\s+(not\s+)?going\s+to\s+[a-z]+/i },
    { id: "future", rx: /\b(will|'ll|won't)\s+(not\s+|probably\s+|definitely\s+|never\s+|always\s+)?[a-z]+/i },
    { id: "pastcont", rx: /\b(was|were|wasn't|weren't)\s+(not\s+|still\s+|just\s+)?[a-z]+ing\b/i },
    { id: "prescont", rx: /\b(am|is|are|'m|'re|isn't|aren't)\s+(not\s+|still\s+|just\s+|always\s+|really\s+)?[a-z]{2,}ing\b/i },
    { id: "modal", rx: /\b(can|can't|could|couldn't|should|shouldn't|must|might|may)\s+(not\s+)?[a-z]+/i },
    { id: "past", test: s => { const m = s.match(new RegExp("\\b(" + IRR.join("|") + ")\\b", "i")) || s.match(/\b([a-z]{3,}ed)\b/i); if (!m) return null; const w = m[1].toLowerCase(); if (NOT_PAST.includes(w)) return null; const before = s.slice(0, m.index).toLowerCase(); if (/\b(have|has|had|is|are|was|were|be|been|get|got|'ve|'s)\s+$/.test(before)) return null; return m; } },
    { id: "present", test: s => s.match(new RegExp("\\b(" + SUBJ.replace(/ /g, "|") + ")\\s+(don't\\s+|do\\s+not\\s+|really\\s+|usually\\s+|always\\s+|often\\s+|never\\s+|sometimes\\s+)?(" + BASE.join("|") + ")\\b", "i")) || s.match(new RegExp("\\b(he|she|it|everybody|everyone)\\s+(doesn't\\s+|usually\\s+|always\\s+|often\\s+|never\\s+)?(" + BASE.map(b => b === "have" ? "has" : b === "do" ? "does" : b === "go" ? "goes" : b + "s").join("|") + ")\\b", "i")) || s.match(/\b(do|does)\s+(you|i|we|they|he|she|it)\s+[a-z]+/i) }
  ];
  const INFO = {
    present: { name: "Present Simple", ar: "المضارع البسيط", when: "للحاجات اللي بتحصل دايماً، أو عادة، أو حقيقة. زي شغلك وروتينك اليومي.", form: "I/You/We/They + verb · He/She/It + verb-s · don't / doesn't + verb", more: [["I work on a fintech project.", "بشتغل على مشروع fintech."], ["She writes tests every day.", "بتكتب tests كل يوم."]], tip: "متنساش s مع he/she/it: «He works» مش «He work»." },
    prescont: { name: "Present Continuous", ar: "المضارع المستمر", when: "لحاجة بتحصل دلوقتي، أو الفترة دي.", form: "am / is / are + verb-ing", more: [["I'm working on a new feature.", "شغال على feature جديدة."], ["We are testing the app now.", "بنجرّب التطبيق دلوقتي."]], tip: "متنساش am/is/are: «I am working» مش «I working»." },
    past: { name: "Past Simple", ar: "الماضي البسيط", when: "لحاجة حصلت وخلصت في الماضي: yesterday, last week, ago.", form: "verb-ed · أو فعل شاذ (go → went) · didn't + verb", more: [["Yesterday I fixed a bug.", "امبارح صلّحت bug."], ["We went to the office.", "رحنا المكتب."]], tip: "مفيش am/is مع الماضي: «I fixed» مش «I am fixed». وبعد didn't الفعل يرجع للأصل: «I didn't go»." },
    pastcont: { name: "Past Continuous", ar: "الماضي المستمر", when: "لحاجة كانت بتحصل في وقت معيّن في الماضي، وغالباً حاجة تانية قطعتها.", form: "was / were + verb-ing", more: [["I was coding when the server went down.", "كنت بكتب كود لما السيرفر وقع."], ["They were waiting for the update.", "كانوا مستنيين التحديث."]], tip: "was مع I/he/she/it، و were مع you/we/they." },
    presperf: { name: "Present Perfect", ar: "المضارع التام", when: "لحاجة حصلت في الماضي ولسه ليها علاقة بدلوقتي، أو تجربة في حياتك من غير وقت محدد.", form: "have / has + past participle (done, been, worked)", more: [["I have finished the task.", "خلّصت المهمة (وهي خلصانة دلوقتي)."], ["Have you ever used Docker?", "استخدمت Docker قبل كده؟"]], tip: "متستخدموش مع وقت محدد في الماضي: «I finished it yesterday» مش «I have finished it yesterday»." },
    ppc: { name: "Present Perfect Continuous", ar: "المضارع التام المستمر", when: "لحاجة بدأت في الماضي ولسه مكمّلة لحد دلوقتي، وغالباً معاها for أو since.", form: "have / has been + verb-ing", more: [["I have been learning English for a year.", "بقالي سنة بتعلّم إنجليزي."], ["She has been working here since 2022.", "بتشتغل هنا من ٢٠٢٢."]], tip: "مع for (مدة) و since (بداية): «for two years»، «since Monday»." },
    pastperf: { name: "Past Perfect", ar: "الماضي التام", when: "لحاجة حصلت قبل حاجة تانية في الماضي.", form: "had + past participle", more: [["When I arrived, the meeting had started.", "لما وصلت، الميتينج كان بدأ."], ["I had never seen that error before.", "عمري ما كنت شفت الـ error ده قبل كده."]], tip: "بنستخدمه بس لما فيه حدثين في الماضي، والتاني بعد الأول." },
    future: { name: "Future (will)", ar: "المستقبل بـ will", when: "لقرار في نفس اللحظة، أو وعد، أو توقّع.", form: "will + verb · won't + verb", more: [["I will send you the report.", "هبعتلك التقرير."], ["It won't take long.", "مش هياخد وقت."]], tip: "بعد will الفعل من غير to: «I will go» مش «I will to go»." },
    goingto: { name: "Future (going to)", ar: "المستقبل بـ going to", when: "لخطة متقررة قبل كده، أو حاجة باينة إنها هتحصل.", form: "am / is / are + going to + verb", more: [["We are going to release it next week.", "هنطلقه الأسبوع الجاي (متخطط)."], ["I'm going to learn React.", "ناوي أتعلم React."]], tip: "will لقرار دلوقتي، و going to لخطة قديمة." },
    modal: { name: "Modal verbs", ar: "الأفعال المساعدة (can / should / must…)", when: "للقدرة (can)، والنصيحة (should)، واللزوم (must)، والاحتمال (might).", form: "modal + verb (من غير to)", more: [["You should test it first.", "المفروض تجربه الأول."], ["Can you share your screen?", "ممكن تشارك الشاشة؟"]], tip: "بعدهم الفعل من غير to ومن غير s: «He can code» مش «He can to code»." }
  };
  function tenses({ lines }) {
    const found = {};
    (lines || []).forEach((text, i) => {
      const s = " " + text + " ";
      let masked = s; // parts already explained by a stronger rule are blanked out
      for (const r of RULES) {
        const m = r.rx ? masked.match(r.rx) : r.test(masked);
        if (!m) continue;
        masked = masked.slice(0, m.index) + " ".repeat(m[0].length) + masked.slice(m.index + m[0].length);
        const f = (found[r.id] = found[r.id] || { count: 0, ex: [] });
        f.count++;
        if (f.ex.length < 4) {
          const st = Math.max(0, m.index - 30), en = Math.min(s.length, m.index + m[0].length + 35);
          let snip = s.slice(st, en).trim(); if (st > 0) snip = "…" + snip.replace(/^\S*\s/, ""); if (en < s.length) snip = snip.replace(/\s\S*$/, "") + "…";
          f.ex.push({ line: i, text: snip, hit: m[0].trim() });
        }
      }
    });
    const out = Object.entries(found).sort((a, b) => b[1].count - a[1].count).map(([id, f]) => {
      const x = INFO[id];
      return { name: x.name, ar: x.ar, count: f.count, when: x.when, form: x.form, fromVideo: f.ex, more: x.more.map(([en, ar]) => ({ en, ar })), tip: x.tip };
    });
    return { tenses: out, free: true };
  }

  return { words, tenses };
}

// Free, offline finders for: chunks, pronunciation and connected speech.
// Input: transcript lines (strings). Output items point to a line index ("line") so the app can play that part.

/* ---------------- chunks ---------------- */
// Common English chunks (ready-made phrases). Matched in the transcript as written.
const CHUNKS = [
  ["a lot of", "كتير من"], ["a little bit", "حاجة بسيطة / شوية"], ["a few", "شوية (بيتعدّوا)"], ["at the moment", "دلوقتي"], ["at the end of", "في آخر"],
  ["at first", "في الأول"], ["at last", "أخيرًا"], ["for example", "على سبيل المثال"], ["in the morning", "الصبح"], ["in the evening", "بالليل"],
  ["on time", "في الميعاد"], ["in time", "قبل الميعاد / لحقت"], ["right now", "دلوقتي حالًا"], ["as soon as", "أول ما"], ["as well", "كمان"],
  ["of course", "طبعًا"], ["by the way", "على فكرة"], ["in my opinion", "في رأيي"], ["the most important", "أهم حاجة"], ["the best part", "أحلى حاجة"],
  ["make a mistake", "يغلط"], ["make mistakes", "يغلط"], ["make friends", "يصاحب ناس"], ["make an appointment", "ياخد ميعاد"], ["make a decision", "ياخد قرار"],
  ["make sure", "يتأكد"], ["make money", "يكسب فلوس"], ["take a break", "ياخد بريك"], ["take care of", "ياخد باله من"], ["take care", "خلي بالك من نفسك"],
  ["take a look", "يبص بصة"], ["take a deep breath", "خد نفس عميق"], ["take time", "ياخد وقت"], ["takes time", "بياخد وقت"], ["take a shower", "ياخد دش"],
  ["have fun", "يتبسط"], ["have a good time", "يقضي وقت حلو"], ["have a look", "يبص"], ["have to", "لازم"], ["has to", "لازم"],
  ["get better", "يتحسن"], ["get up", "يصحى / يقوم"], ["get ready", "يجهز"], ["get to know", "يتعرف على"], ["get tired", "يتعب"],
  ["get sad", "يزعل"], ["get nervous", "يتوتر"], ["get angry", "يتعصب"], ["get married", "يتجوز"], ["get a job", "يلاقي شغل"],
  ["spend time", "يقضي وقت"], ["spend a lot of time", "يقضي وقت كتير"], ["need to", "محتاج"], ["want to", "عايز"], ["going to", "هـ (ناوي)"],
  ["used to", "كان متعود"], ["be able to", "يقدر"], ["try to", "يحاول"], ["I don't know", "معرفش"], ["I don't feel well", "أنا تعبان"],
  ["how are you feeling", "حاسس بإيه"], ["what's the problem", "إيه المشكلة"], ["don't worry", "متقلقش"], ["thank you very much", "شكرًا جدًا"], ["you're welcome", "العفو"],
  ["see you", "أشوفك"], ["see you next time", "أشوفك المرة الجاية"], ["let's begin", "يلا نبدأ"], ["let's continue", "يلا نكمل"], ["are you ready", "انت جاهز؟"],
  ["here are some", "دي شوية"], ["it's normal to", "عادي إنك"], ["it's important to", "مهم إنك"], ["it's not easy to", "مش سهل إنك"], ["it is difficult to", "صعب إنك"],
  ["is interested in", "مهتم بـ"], ["are interested in", "مهتمين بـ"], ["interesting for you", "مهم/ممتع بالنسبالك"], ["look for", "يدوّر على"], ["look at", "يبص على"],
  ["look forward to", "مستني بفارغ الصبر"], ["find out", "يكتشف"], ["give up", "يستسلم"], ["come back", "يرجع"], ["go back", "يرجع"],
  ["wake up", "يصحى"], ["woke up", "صحيت"], ["sit down", "اقعد"], ["stand up", "قوم / اقف"], ["stood up", "قام / وقف"],
  ["put on", "يلبس"], ["turn on", "يشغّل"], ["turn off", "يطفي"], ["pick up", "يشيل / يرد"], ["work on", "يشتغل على"],
  ["deal with", "يتعامل مع"], ["talk to", "يكلّم"], ["talk about", "يتكلم عن"], ["think about", "يفكر في"], ["listen to", "يسمع لـ"],
  ["wait for", "يستنى"], ["ask for", "يطلب"], ["help me", "ساعدني"], ["help you", "تساعدك"], ["in other languages", "بلغات تانية"],
  ["from other countries", "من بلاد تانية"], ["every day", "كل يوم"], ["once a week", "مرة في الأسبوع"], ["three times a day", "تلات مرات في اليوم"], ["two days later", "بعد يومين"],
  ["last week", "الأسبوع اللي فات"], ["next week", "الأسبوع الجاي"], ["the next morning", "تاني يوم الصبح"], ["after a few seconds", "بعد كام ثانية"], ["in a few minutes", "كمان كام دقيقة"],
  ["a piece of paper", "ورقة"], ["drink lots of water", "اشرب مية كتير"], ["get plenty of rest", "ارتاح كويس"], ["feel better", "يبقى أحسن"], ["felt much better", "بقيت أحسن بكتير"],
];

function chunks({ lines }) {
  const L = (lines || []).map(x => String(x));
  const low = L.map(x => " " + x.toLowerCase().replace(/[’]/g, "'").replace(/[^a-z0-9' ]/g, " ").replace(/\s+/g, " ") + " ");
  const found = [];
  for (const [en, ar] of CHUNKS.slice().sort((a, b) => b[0].length - a[0].length)) {
    const key = " " + en.toLowerCase() + " ";
    const hits = []; low.forEach((t, i) => { if (t.includes(key)) hits.push(i); });
    if (!hits.length) continue;
    if (found.some(f => (" " + f.en + " ").includes(key) && f.lines.join() === hits.join())) continue;
    found.push({ en, ar, count: hits.length, line: hits[0], lines: hits, quote: L[hits[0]] });
  }
  // frequent phrases the speaker repeats (3-4 words, said 2+ times)
  const STOP = new Set("the a an and or but so to of in on at for with is are was were be it this that i you he she we they my your his her our their me him them".split(" "));
  const grams = new Map();
  low.forEach((t, i) => { const w = t.trim().split(" "); for (let n = 3; n <= 4; n++) for (let k = 0; k + n <= w.length; k++) {
    const g = w.slice(k, k + n); if (STOP.has(g[0]) && STOP.has(g[1])) continue; if (STOP.has(g[n - 1])) continue;
    const key = g.join(" "); const e = grams.get(key) || { lines: new Set() }; e.lines.add(i); grams.set(key, e); } });
  const rep = [...grams.entries()].filter(([, e]) => e.lines.size >= 2).sort((a, b) => b[1].lines.size - a[1].lines.size || b[0].length - a[0].length);
  for (const [g, e] of rep) {
    if (found.length >= 14) break;
    if (found.some(f => f.en.includes(g) || g.includes(f.en))) continue;
    const ls = [...e.lines]; found.push({ en: g, ar: "", count: ls.length, line: ls[0], lines: ls, quote: L[ls[0]], repeated: true });
  }
  found.sort((a, b) => (a.repeated ? 1 : 0) - (b.repeated ? 1 : 0) || b.count - a.count);
  return { chunks: found.slice(0, 14).map(({ lines, ...x }) => x), free: true };
}

/* ---------------- connected speech ---------------- */
const CONNECTED = [
  { re: /\bgoing to (?!the\b|a\b|an\b|my\b|your\b|school\b|work\b|bed\b)[a-z]+/i, text: "going to", sounds: "gonna", rule: "Reduction", ar: "في الكلام السريع going to بتتقال «gonna» لما بعدها فعل: I'm gonna talk." },
  { re: /\bwant to\b/i, text: "want to", sounds: "wanna", rule: "Reduction", ar: "want to بتتقال «wanna»." },
  { re: /\bgot to\b/i, text: "got to", sounds: "gotta", rule: "Reduction", ar: "got to بتتقال «gotta»." },
  { re: /\bhave to\b/i, text: "have to", sounds: "hafta", rule: "Reduction", ar: "have to بتتقال «hafta»: الـ v بتبقى f." },
  { re: /\bhas to\b/i, text: "has to", sounds: "hasta", rule: "Reduction", ar: "has to بتتقال «hasta»." },
  { re: /\bneed to\b/i, text: "need to", sounds: "nee-tə", rule: "Elision", ar: "الـ d في need بتختفي جنب الـ t: «نيتَ»." },
  { re: /\bkind of\b/i, text: "kind of", sounds: "kinda", rule: "Reduction", ar: "kind of بتتقال «kinda»." },
  { re: /\ba lot of\b/i, text: "a lot of", sounds: "a lodda / a lotta", rule: "Linking + flap T", ar: "الكلمات بتتلزق، والـ t بين حرفين متحركين بتبقى زي d خفيفة في الأمريكي: «ألادَ»." },
  { re: /\bout of\b/i, text: "out of", sounds: "outta", rule: "Reduction", ar: "out of بتتقال «أوتَّ»." },
  { re: /\bdid you\b/i, text: "did you", sounds: "didja", rule: "Assimilation", ar: "d + y بتبقى «ج»: «ديدجا»." },
  { re: /\b(?:would|could|should) you\b/i, text: "would / could you", sounds: "wouldja / couldja", rule: "Assimilation", ar: "d + y بتبقى «ج»: «كودجا»." },
  { re: /\bdon't you\b/i, text: "don't you", sounds: "doncha", rule: "Assimilation", ar: "t + y بتبقى «تش»: «دونتشا»." },
  { re: /\bwhat do you\b/i, text: "what do you", sounds: "whaddaya", rule: "Reduction", ar: "بتتقال كلمة واحدة: «وادايا»." },
  { re: /\bdon't know\b/i, text: "don't know", sounds: "dunno", rule: "Reduction", ar: "في الكلام العادي: «دانو»." },
  { re: /\blet me\b/i, text: "let me", sounds: "lemme", rule: "Reduction", ar: "let me بتتقال «لِمي»." },
  { re: /\bgive me\b/i, text: "give me", sounds: "gimme", rule: "Reduction", ar: "give me بتتقال «جِمي»." },
  { re: /\b(?:a|an) [a-z]+ (?:and|or) [a-z]+/i, text: "and / or", sounds: "'n / er", rule: "Weak form", ar: "and بتتقال «ن» بس، و or بتتقال «ر» ضعيفة: bread 'n butter." },
  { re: /\b(?:to|for|of|can|was|were|at|from|them|than|that) (?:the|a|an)?\s*[a-z]+/i, text: "to / for / of / can", sounds: "tə / fər / əv / kən", rule: "Weak form", ar: "الكلمات الصغيرة بتتقال ضعيفة وسريعة: to = «تَ»، for = «فِر»، of = «اَف»، can = «كِن». متشدّدش عليها." },
];
// consonant at the end + vowel at the start of the next word → linked
const LINK = /\b([a-z]*[bcdfgklmnprstvxz])\s+((?:a|an|and|at|as|is|it|in|on|of|up|out|all|about|after|every|other|over|it's|i|i'm|everybody|every)\b)/i;
const FLAP = /\b([a-z]*[aeiou])t\s+(a|an|all|about|up|it|on|in|of|i)\b|\b[a-z]*[aeiou]tt?[aeiouy][a-z]*\b/i;

function connected({ lines }) {
  const L = (lines || []).map(x => String(x)); const out = [];
  for (const c of CONNECTED) {
    const i = L.findIndex(t => c.re.test(t)); if (i < 0) continue;
    const m = L[i].match(c.re);
    out.push({ text: c.text, sounds: c.sounds, rule: c.rule, ar: c.ar, line: i, quote: L[i], hit: m ? m[0] : c.text });
  }
  // linking examples (up to 3)
  let n = 0;
  for (let i = 0; i < L.length && n < 3; i++) {
    const m = L[i].match(LINK); if (!m || m[1].length < 2) continue;
    const a = m[1], b = m[2]; if (out.some(o => o.hit && o.hit.toLowerCase().includes((a + " " + b).toLowerCase()))) continue;
    out.push({ text: a + " " + b, sounds: a.slice(0, -1) + "-" + a.slice(-1) + b, rule: "Linking", ar: "آخر الكلمة ساكن والكلمة اللي بعدها بتبدأ بحرف متحرك، فبيتلزقوا كأنهم كلمة واحدة.", line: i, quote: L[i], hit: m[0] });
    n++; i += 2;
  }
  // flap T (American): water, better, a lot of, get up
  const fi = L.findIndex(t => FLAP.test(t));
  if (fi >= 0) { const m = L[fi].match(FLAP); out.push({ text: m[0], sounds: m[0].replace(/tt?/, "d"), rule: "Flap T", ar: "في الأمريكي، الـ t بين حرفين متحركين بتتقال زي d خفيفة وسريعة: water = «وادَر»، better = «بِدَر».", line: fi, quote: L[fi], hit: m[0] }); }
  return out;
}

/* ---------------- pronunciation ---------------- */
// Sounds Egyptian speakers often get wrong, and words that are not said as they are written.
const SILENT = { know: "نو (الـ k ساكتة)", knew: "نيو (الـ k ساكتة)", knee: "ني", write: "رايت (الـ w ساكتة)", wrote: "روت", wrong: "رونج", listen: "لِسِن (الـ t ساكتة)", often: "أوفِن", hour: "آور (الـ h ساكتة)", honest: "أونِست", island: "آيلاند (الـ s ساكتة)",
  walk: "ووك (الـ l ساكتة)", talk: "توك (الـ l ساكتة)", could: "كود (الـ l ساكتة)", would: "وود", should: "شود", half: "هاف", calm: "كام", climb: "كلايم (الـ b ساكتة)", comb: "كوم", doubt: "داوت (الـ b ساكتة)", debt: "دِت",
  answer: "آنسَر (الـ w ساكتة)", wednesday: "وِنزداي", vegetable: "فِجتَبول", comfortable: "كَمفتَبول (٣ مقاطع)", interesting: "إنتريستينج (٣ مقاطع)", chocolate: "تشوكلِت", different: "ديفرِنت (مقطعين)", every: "إفري (مقطعين)", business: "بيزنِس", february: "فِبرواري", receipt: "ريسيت (الـ p ساكتة)", psychology: "سايكولوجي", castle: "كاسِل", christmas: "كريسمَس", foreign: "فورِن", sign: "ساين", design: "ديزاين", science: "ساينس", muscle: "ماسِل" };
const HARD = { throat: "θ", thermometer: "θ", think: "θ", thing: "θ", three: "θ", thank: "θ", thanks: "θ", through: "θ", birthday: "θ", month: "θ", months: "θ", health: "θ", both: "θ", mouth: "θ", breath: "θ", truth: "θ", math: "θ", nothing: "θ", something: "θ", everything: "θ", tooth: "θ", teeth: "θ", earth: "θ", north: "θ", south: "θ", thousand: "θ", thursday: "θ", third: "θ",
  breathe: "ð", this: "ð", that: "ð", the: "ð", they: "ð", there: "ð", then: "ð", them: "ð", these: "ð", those: "ð", other: "ð", mother: "ð", father: "ð", brother: "ð", weather: "ð", together: "ð", with: "ð", without: "ð", clothes: "ð" };
const ED_T = /[pkfsxʃ]$|(?:ch|sh|ss|ck|gh|ph|x)$/;
function edSound(w) {
  if (!/ed$/.test(w) || w.length < 4) return null;
  const stem = w.replace(/ed$/, ""); const stem2 = w.replace(/d$/, "");
  if (/[td]$/.test(stem) || /[td]e$/.test(stem2) && /[td]$/.test(stem2.slice(0, -1))) return { s: "/ɪd/", ar: "بتتقال مقطع زيادة «ـِد»: needed = «نيدِد»، wanted = «وانتِد»." };
  if (ED_T.test(stem) || /(?:s|c|ch|sh|x|k|p|f)e$/.test(stem2)) return { s: "/t/", ar: "الـ ed بتتقال «ت» بس، من غير مقطع زيادة: looked = «لوكت»، washed = «واشت»." };
  return { s: "/d/", ar: "الـ ed بتتقال «د» بس، من غير مقطع زيادة: called = «كولد»، smiled = «سمايلد»." };
}
const NOT_ED = new Set("need red bed bread head feed seed speed weed shed bleed breed hundred tired bored interested excited worried kind used indeed married".split(" "));

function pronunciation({ lines }) {
  const L = (lines || []).map(x => String(x)); const seen = new Map();
  const add = (word, item) => { const k = word.toLowerCase(); if (seen.has(k)) { seen.get(k).count++; return; } seen.set(k, { word, count: 1, ...item }); };
  L.forEach((t, i) => {
    for (const raw of t.split(/\s+/)) {
      const w = raw.toLowerCase().replace(/[’]/g, "'").replace(/[^a-z']/g, ""); if (!w) continue;
      if (SILENT[w]) add(w, { type: "Silent letter / spelling", say: SILENT[w], tip: "الكلمة مش بتتقال زي ما بتتكتب.", line: i, quote: t });
      else if (HARD[w] === "θ" ) add(w, { type: "TH /θ/", say: "طلّع طرف لسانك بين سنانك وانفخ: صوت «ث»", tip: "مش «ت» ولا «س»: think مش tink ولا sink.", line: i, quote: t });
      else if (HARD[w] === "ð" && !["the", "that", "this", "with", "them", "then", "there", "they"].includes(w)) add(w, { type: "TH /ð/", say: "طرف لسانك بين سنانك، والصوت يهز: صوت «ذ»", tip: "مش «د» ولا «ز»: mother مش moder.", line: i, quote: t });
      else if (/p/.test(w) && !/ph/.test(w) && w.length > 3 && !SILENT[w]) add(w, { type: "P /p/", say: "الـ p فيها نفَس طالع من الشفايف (حط إيدك قدام بقك وحس بالهوا)", tip: "مش «ب»: people مش beoble، problem مش broblem.", line: i, quote: t });
      else if (/v/.test(w) && w.length > 2) add(w, { type: "V /v/", say: "سنانك اللي فوق على شفتك اللي تحت، والصوت يهز: «ڤ»", tip: "مش «ف»: very مش fery، video مش fideo.", line: i, quote: t });
      else if (!NOT_ED.has(w)) { const e = edSound(w); if (e) add(w, { type: "-ed " + e.s, say: e.s, tip: e.ar, line: i, quote: t }); }
    }
  });
  // pick a mix: max 3 per type, max 12 total, more frequent first
  const by = {}; [...seen.values()].sort((a, b) => b.count - a.count).forEach(x => { (by[x.type] = by[x.type] || []).push(x); });
  const order = ["TH /θ/", "TH /ð/", "P /p/", "V /v/", "-ed /ɪd/", "-ed /t/", "-ed /d/", "Silent letter / spelling"];
  const out = []; for (const k of order) (by[k] || []).slice(0, k.startsWith("Silent") ? 4 : 3).forEach(x => out.push(x));
  return out.slice(0, 14);
}

function sounds({ lines }) { return { pronunciation: pronunciation({ lines }), connected: connected({ lines }), free: true }; }

const SOUNDS = { chunks, sounds };

const MARK = /\[(\d{1,2}):(\d\d):(\d\d)\]/g;
function fixMarkers(cues) {
  const all = cues.map(c => c.text).join(" ");
  const marks = all.match(MARK) || [];
  if (marks.length < 5) return cues.map(c => ({ ...c, text: c.text.replace(MARK, " ").replace(/\s+/g, " ").trim() }));
  const out = []; let m, last = 0, lastT = cues[0] ? cues[0].s : 0;
  MARK.lastIndex = 0;
  const add = (t0, text) => { text = text.replace(/\s+/g, " ").trim(); if (text) out.push({ s: t0, e: t0, text }); };
  while ((m = MARK.exec(all))) { add(lastT, all.slice(last, m.index)); lastT = (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]); last = m.index + m[0].length; }
  add(lastT, all.slice(last));
  for (let i = 0; i < out.length; i++) out[i].e = out[i + 1] ? Math.max(out[i].s + 0.5, out[i + 1].s) : out[i].s + 4;
  return out;
}
function cuesToLines(cues) {
  cues = fixMarkers(cues);
  const lines = []; let cur = null;
  const push = () => { if (cur && cur.text.trim()) lines.push({ s: +cur.s.toFixed(2), e: +cur.e.toFixed(2), text: cur.text.trim() }); cur = null; };
  for (const c of cues) {
    if (/^\[.*\]$/.test(c.text)) continue;
    const words = c.text.split(" ");
    for (let wi = 0; wi < words.length; wi++) {
      const w = words[wi];
      // a long cue split into several lines: guess each line's start from the word position
      if (!cur) cur = { s: c.s + (c.e > c.s ? (c.e - c.s) * wi / words.length : 0), e: c.e, text: "" };
      cur.text += (cur.text ? " " : "") + w; cur.e = Math.max(cur.e, c.e);
      const n = cur.text.split(" ").length;
      if (/[.!?]["')\]]?$/.test(w) && n >= 3) push();
      else if (n >= 18) push();
    }
    if (cur && cur.text.split(" ").length >= 12 && /[,;:]$/.test(cur.text)) push();
  }
  push();
  // e of each line = start of next (smooth shadowing segments)
  for (let i = 0; i < lines.length - 1; i++) lines[i].e = Math.min(lines[i].e, lines[i + 1].s + 0.25);
  return lines;
}
const fmtT = t => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
const LABEL = /(?:\d+ hours?, )?(?:\d+ minutes?, )?\d+ (?:hour|minute|second)(?:s|(?!s))(?=[A-Za-z'"\u2019])/g;
const labelSec = s => { let t = 0; s.replace(/(\d+) (hour|minute|second)/g, (_, n, u) => { t += +n * (u === "hour" ? 3600 : u === "minute" ? 60 : 1); }); return t; };
function parseRaw(raw) {
  raw = String(raw || "").replace(/\r/g, "").replace(/Sync to video time/gi, "");
  if ((raw.match(MARK) || []).length >= 5) return cuesToLines([{ s: 0, e: 0, text: raw.replace(/\n+/g, " ") }]);
  if ((raw.match(LABEL) || []).length >= 3) {
    const flat = raw.replace(/^\s*\d{1,2}(?::\d\d){1,2}\s*/gm, "").replace(/\n+/g, " ")
      .replace(new RegExp("Chapter \\d+:.*?(?=" + LABEL.source + ")", "g"), "");
    const cues = []; let m, last = 0, t = 0; LABEL.lastIndex = 0;
    while ((m = LABEL.exec(flat))) { const txt = flat.slice(last, m.index).trim(); if (txt) cues.push({ s: t, e: t, text: txt }); t = labelSec(m[0]); last = m.index + m[0].length; }
    const tail = flat.slice(last).trim(); if (tail) cues.push({ s: t, e: t, text: tail });
    cues.forEach((c, i) => c.e = cues[i + 1] ? Math.max(c.s + 0.5, cues[i + 1].s) : c.s + 4);
    return cuesToLines(cues);
  }
  const toSec = x => x.split(":").reduce((a, n) => a * 60 + Number(n), 0);
  const cues = []; let t = null;
  for (let r of raw.split("\n")) {
    r = r.trim(); if (!r || /^Chapter \d+:/i.test(r) || /^(\d+ (hours?|minutes?|seconds?),? ?)+$/i.test(r)) continue;
    const m = r.match(/^\[?(\d{1,2}(?::\d\d){1,2})\]?\s*(.*)$/);
    if (m) { t = toSec(m[1]); if (m[2]) cues.push({ s: t, e: t, text: m[2] }); }
    else cues.push({ s: t ?? (cues.length ? cues[cues.length - 1].s + 2 : 0), e: 0, text: r });
  }
  cues.forEach((c, i) => c.e = cues[i + 1] ? Math.max(c.s + 0.5, cues[i + 1].s) : c.s + 4);
  return cuesToLines(cues);
}

window.ED_ENGINE = { local: makeLocal(), SOUNDS, parseRaw, cuesToLines };
})();
