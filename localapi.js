// Replaces the old Node server: same /api/... calls, answered in the browser.
// Everything is saved in this browser (localStorage). Use "نسخة احتياطية" to move it to another device.
(() => {
  const E = window.ED_ENGINE;
  const K = k => "ed:" + k;
  const get = (k, d) => { try { const v = localStorage.getItem(K(k)); return v ? JSON.parse(v) : d; } catch { return d; } };
  const set = (k, v) => { try { localStorage.setItem(K(k), JSON.stringify(v)); } catch { throw new Error("مساحة التخزين في المتصفح مش متاحة"); } };
  const blank = () => ({ level: "A2", done: {}, days: [], words: [], steps: {} });
  const fail = m => { throw new Error(m); };

  window.LOCALAPI = async function api(url, body) {
    const u = new URL(url, "http://x"), p = u.pathname, q = k => u.searchParams.get(k) || "";
    if (p === "/api/levels") return { levels: window.ED_LEVELS || [], ai: "free" };
    if (p === "/api/progress") {
      if (body) { set("progress", body); return { ok: true }; }
      const saved = get("progress", null);
      return { ...blank(), ...(saved || window.ED_SEED_PROGRESS || {}) };
    }
    if (p === "/api/transcript") {
      if (body) {
        const lines = body.raw ? E.parseRaw(body.raw) : (body.lines || []);
        if (!lines.length) fail("مقدرتش أقرا النص ده");
        const t = { v: body.v, auto: false, manual: true, lines: lines.slice(0, 3000), at: Date.now() };
        set("tr:" + body.v, t); return t;
      }
      const v = q("v");
      const les = get("lesson:" + v, null) || (window.ED_LESSONS || {})[v];
      const t = get("tr:" + v, null) || ((window.ED_TRANSCRIPTS || {})[v] ? { v, manual: true, lines: window.ED_TRANSCRIPTS[v] } : null)
        || (les && Array.isArray(les.transcript) && les.transcript.length ? { v, manual: true, lines: les.transcript } : null);
      if (!t) fail("مفيش transcript للفيديو ده لسه"); return t;
    }
    if (p === "/api/lesson") {
      if (body) {
        const v = String(body.v || body.video || ""); if (!v || !(body.words || body.tenses)) fail("الملف ده مش ملف درس");
        set("lesson:" + v, body); return { ok: true, v };
      }
      const v = q("v"); const l = get("lesson:" + v, null) || (window.ED_LESSONS || {})[v];
      if (!l) fail("no lesson file"); return l;
    }
    if (p === "/api/ai") {
      const t = body && body.task;
      if (t === "words") return E.local.words(body);
      if (t === "tenses") return E.local.tenses(body);
      if (t === "chunks") return E.SOUNDS.chunks(body);
      if (t === "sounds") return E.SOUNDS.sounds(body);
      return { manual: true }; // sentence + writing: copy to Claude
    }
    fail("unknown " + p);
  };

  // backup: download everything / load it on another device
  function backup() {
    const all = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith("ed:") && k !== "ed:dict") all[k] = localStorage.getItem(k); }
    if (!all["ed:progress"] && window.ED_SEED_PROGRESS) all["ed:progress"] = JSON.stringify(window.ED_SEED_PROGRESS);
    const d = new Date(), name = "english-daily-backup-" + d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") + ".json";
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: "english-daily", at: Date.now(), data: all }, null, 1)], { type: "application/json" })); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  async function restore(file) {
    try {
      const j = JSON.parse(await file.text()); if (j.app !== "english-daily" || !j.data) throw 0;
      if (!window.confirm("هتبدّل التقدّم اللي على الجهاز ده بالنسخة دي. موافق؟")) return;
      Object.entries(j.data).forEach(([k, v]) => { if (k.startsWith("ed:")) localStorage.setItem(k, v); });
      location.reload();
    } catch { window.alert("الملف ده مش نسخة احتياطية من English Daily"); }
  }
  document.addEventListener("DOMContentLoaded", () => {
    const b = document.getElementById("bk-save"), r = document.getElementById("bk-load"), f = document.getElementById("bk-file");
    if (b) b.onclick = backup; if (r && f) { r.onclick = () => f.click(); f.onchange = () => f.files[0] && restore(f.files[0]); }
    if (location.protocol === "file:") { const n = document.getElementById("file-note"); if (n) n.classList.remove("hide"); }
  });
})();
