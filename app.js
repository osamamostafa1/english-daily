// English Daily — front end
(() => {
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const toast = (m, ms = 3000) => { const t = $("toast"); t.textContent = m; t.classList.remove("hide"); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.add("hide"), ms); };
const today = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const addDays = (s, n) => { const [y, m, d] = s.split("-").map(Number); const t = new Date(y, m - 1, d + n); return t.getFullYear() + "-" + String(t.getMonth() + 1).padStart(2, "0") + "-" + String(t.getDate()).padStart(2, "0"); };
const fmt = s => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
const api = (url, body) => window.LOCALAPI(url, body); // no server: see localapi.js

/* ---------- state ---------- */
let LEVELS = [], AI = false, P = { level: "A2", done: {}, days: [], words: [], steps: {} };
let saveT, savePending = false;
const save = () => { savePending = true; clearTimeout(saveT); saveT = setTimeout(flushSave, 400); };
function flushSave(closing) {
  clearTimeout(saveT); if (!savePending) return; savePending = false;
  if (closing && !window.LOCALAPI && navigator.sendBeacon && navigator.sendBeacon("/api/progress", new Blob([JSON.stringify(P)], { type: "application/json" }))) return;
  api("/api/progress", P).catch(() => toast("مقدرتش أحفظ التقدّم"));
}
// save right away when the page is closed or hidden
addEventListener("pagehide", () => flushSave(true));
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flushSave(true); });
const markDay = () => { if (!P.days.includes(today())) { P.days.push(today()); save(); } };
const streak = () => { let n = 0, d = today(); if (!P.days.includes(d)) d = addDays(d, -1); while (P.days.includes(d)) { n++; d = addDays(d, -1); } return n; };
const steps = v => (P.steps[v] = P.steps[v] || {});
// every part of a lesson; the progress ring counts these
const PARTS = [["listen", "Listen"], ["words", "Keywords"], ["sent", "جمل"], ["chunks", "Chunks"], ["tenses", "Tenses"], ["sounds", "Pronunciation"], ["speak", "Speaking"], ["write", "Writing"], ["shadow", "Shadowing"]];
const progressOf = v => { const s = P.steps[v] || {}; return P.done[v] ? 1 : PARTS.filter(([k]) => s[k]).length / PARTS.length; };
function step(v, k) { const s = steps(v); if (!s[k]) { s[k] = today(); markDay(); save(); drawChecklist(); }
  const all = ["listen", "words", "sent", "tenses", "write", "shadow"].every(x => steps(v)[x]);
  if (all && !P.done[v]) setDone(v, true); }
function setDone(v, on) {
  if (on) { P.done[v] = today(); markDay(); confetti(); toast("برافو! خلصت الدرس ✓ 🎉", 4000); }
  else delete P.done[v];
  save(); drawChecklist();
}
function confetti() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const box = document.createElement("div"); box.className = "confetti";
  const colors = ["#ef233c", "#ff8a00", "#ffd60a", "#2ec4b6", "#3a86ff", "#8ac926"];
  box.innerHTML = Array.from({ length: 90 }, () => `<i style="left:${Math.random() * 100}%;background:${colors[Math.floor(Math.random() * colors.length)]};animation-delay:${(Math.random() * 0.5).toFixed(2)}s;animation-duration:${(1.6 + Math.random() * 1.4).toFixed(2)}s;transform:rotate(${Math.floor(Math.random() * 360)}deg)"></i>`).join("");
  document.body.appendChild(box); setTimeout(() => box.remove(), 3500);
}
/* ---------- my words (saved from any tab) ---------- */
const wkey = (w, kind) => String(w).toLowerCase().trim() + "|" + (kind || "word");
const findSaved = (w, kind) => P.words.findIndex(x => wkey(x.word, x.kind) === wkey(w, kind));
const starBtn = (word, ar, kind, ex) => { const on = findSaved(word, kind) >= 0;
  return `<button class="star${on ? " on" : ""}" data-star="${esc(word)}" data-ar="${esc(ar || "")}" data-kind="${esc(kind || "word")}" data-ex="${esc(ex || "")}" title="احفظ في كلماتي">${on ? "★ محفوظة" : "☆ احفظ"}</button>`; };
document.addEventListener("click", e => {
  const b = e.target.closest("[data-star]"); if (!b) return; e.stopPropagation();
  const kind = b.dataset.kind, word = b.dataset.star, i = findSaved(word, kind);
  if (i >= 0) { P.words.splice(i, 1); b.classList.remove("on"); b.textContent = "☆ احفظ"; toast("اتشالت من كلماتي"); }
  else { P.words.push({ word, ar: b.dataset.ar, kind, ex: b.dataset.ex, v: curV, at: today(), box: 0 }); b.classList.add("on"); b.textContent = "★ محفوظة"; b.classList.add("pop"); setTimeout(() => b.classList.remove("pop"), 400); toast("اتحفظت في كلماتي ⭐"); }
  save();
}, true);

/* ---------- dark / light ---------- */
const isDark = () => { const t = document.documentElement.dataset.theme; return t ? t === "dark" : matchMedia("(prefers-color-scheme: dark)").matches; };
const drawTheme = () => { $("theme").firstElementChild.textContent = isDark() ? "☀️" : "🌙"; $("theme").title = isDark() ? "Light mode" : "Dark mode"; };
$("theme").onclick = () => { const t = isDark() ? "light" : "dark"; document.documentElement.dataset.theme = t; try { localStorage.setItem("edTheme", t); } catch {} drawTheme(); };
matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", drawTheme);
drawTheme();

/* ---------- routing ---------- */
function route() {
  const h = location.hash.slice(1) || "home";
  const [name, arg] = h.split("-");
  document.querySelectorAll(".view").forEach(v => v.classList.add("hide"));
  if (name === "v" && arg) { $("view-lesson").classList.remove("hide"); openLesson(h.slice(2)); }
  else if (name === "words") { $("view-words").classList.remove("hide"); drawWords(); stopAll(); }
  else if (name === "interview") { $("view-interview").classList.remove("hide"); drawInterview(); stopAll(); }
  else { $("view-home").classList.remove("hide"); if (name === "lv" && arg) { P.level = arg; save(); } drawHome(); stopAll(); }
  drawNav();
}
addEventListener("hashchange", route);

function drawNav() {
  $("levels").innerHTML = LEVELS.map(l => `<a href="#lv-${l.id}" class="${l.id === P.level ? "on" : ""}">${l.id}</a>`).join("");
}
const level = () => LEVELS.find(l => l.id === P.level) || LEVELS[0];
const findVideo = v => { for (const l of LEVELS) { const x = l.videos.find(y => y.v === v); if (x) return { ...x, level: l.id }; } return { v, title: v, level: P.level }; };

function countUp(el, n) { const from = +el.textContent || 0; if (from === n || matchMedia("(prefers-reduced-motion: reduce)").matches) { el.textContent = n; return; }
  const t0 = performance.now(); const tick = t => { const k = Math.min(1, (t - t0) / 600); el.textContent = Math.round(from + (n - from) * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(tick); }; requestAnimationFrame(tick); }
function drawHome() {
  const lv = level(); if (!lv) return;
  const next = lv.videos.find(x => !P.done[x.v]) || lv.videos[0];
  $("t-level").textContent = "المستوى " + lv.id + " · " + lv.name;
  if (next) { $("t-title").textContent = next.title; $("t-src").textContent = next.source + (next.sec ? " · " + fmt(next.sec) : ""); $("t-go").href = "#v-" + next.v;
    $("t-img").src = "https://i.ytimg.com/vi/" + next.v + "/hqdefault.jpg"; $("t-img").parentElement.href = "#v-" + next.v;
    const p = Math.round(progressOf(next.v) * 100); $("t-ring").style.setProperty("--p", p); $("t-pct").textContent = p + "%"; $("t-go").querySelector("button").textContent = p ? "كمّل الدرس ←" : "ابدأ درس النهارده ←"; }
  else { $("t-title").textContent = "مفيش فيديوهات في المستوى ده لسه"; $("t-src").textContent = "المستوى ده بيتجاب من يوتيوب. ابعت لـ Claude السطور اللي فيها playlist من الشاشة السودا"; }
  const d = lv.videos.filter(x => P.done[x.v]).length;
  $("t-count").textContent = d + " من " + lv.videos.length + " فيديو في " + lv.id;
  countUp($("s-streak"), streak()); countUp($("s-done"), Object.keys(P.done).length); countUp($("s-words"), P.words.length);
  $("lv-title").textContent = "فيديوهات " + lv.id + " بالترتيب";
  $("lv-about").textContent = lv.about + " المصادر: " + lv.sources.join("، ");
  $("vgrid").innerHTML = lv.videos.map((x, i) => { const p = Math.round(progressOf(x.v) * 100);
    return `<a class="vc${P.done[x.v] ? " done" : ""}${next && x.v === next.v ? " next" : ""}" href="#v-${esc(x.v)}" style="--i:${Math.min(i, 24)}"><div class="th"><img loading="lazy" src="https://i.ytimg.com/vi/${esc(x.v)}/mqdefault.jpg" alt="">${x.sec ? `<span class="dur">${fmt(x.sec)}</span>` : ""}<span class="num">${i + 1}</span>${P.done[x.v] ? '<span class="badge">✓ خلصته</span>' : next && x.v === next.v ? '<span class="badge nx">التالي</span>' : ""}</div>
    <div class="b"><span class="t">${esc(x.title)}</span><span class="m">${esc(x.source)}</span>${p && !P.done[x.v] ? `<div class="mini"><i style="width:${p}%"></i></div>` : ""}</div></a>`; }).join("");
}

/* ---------- YouTube player ---------- */
let YT_READY = false, player = null, curV = null, T = null, speed = 1, tick = null, segEnd = null, onSegEnd = null;
window.onYouTubeIframeAPIReady = () => { YT_READY = true; if (curV) makePlayer(curV); };
// if YouTube finished loading before this file ran, start anyway
if (window.YT && window.YT.Player) YT_READY = true;
else { const ytWait = setInterval(() => { if (window.YT && window.YT.Player) { clearInterval(ytWait); if (!YT_READY) { YT_READY = true; if (curV) makePlayer(curV); } } }, 300); }
function makePlayer(v) {
  if (!YT_READY) return;
  if (player && player.loadVideoById) { player.cueVideoById(v); return; }
  player = new YT.Player("player", { videoId: v, playerVars: { rel: 0, modestbranding: 1, cc_load_policy: 0, playsinline: 1, ...(/^https?:/.test(location.protocol) ? { origin: location.origin } : {}) },
    events: { onError: e => toast(e.data === 150 || e.data === 101 ? "صاحب الفيديو مانع تشغيله برا يوتيوب" : location.protocol === "file:" ? "يوتيوب مش بيشتغل من الملف مباشرة. افتح المشروع بـ Live Server أو من GitHub Pages" : "مشكلة في تشغيل الفيديو (" + e.data + ")", 7000), onStateChange: e => { if (e.data === 1) markDay(); } },
  });
}
const now = () => (player && player.getCurrentTime ? player.getCurrentTime() : 0);
function seek(t, play = true) { if (!player || !player.seekTo) return; player.seekTo(Math.max(0, t), true); if (play) player.playVideo(); }
function playSeg(s, e, done) { segEnd = e; onSegEnd = done || null; seek(s, true); }
function stopAll() { try { player && player.pauseVideo && player.pauseVideo(); } catch {} stopMic(); stopAnswer(); }
function startTick() {
  clearInterval(tick);
  tick = setInterval(() => {
    if (!player || !player.getCurrentTime) return;
    drawCtl();
    if (!T) return;
    const t = now();
    if (segEnd != null && t >= segEnd) { segEnd = null; player.pauseVideo(); const f = onSegEnd; onSegEnd = null; f && f(); }
    const i = lineAt(t);
    $("subtitle").innerHTML = $("p-sub").checked && i >= 0 ? `<span>${esc(T.lines[i].text)}</span>` : "";
    if (i !== curLine) { curLine = i; highlightLine(i); }
    const dur = player.getDuration ? player.getDuration() : 0;
    if (dur && t > dur * 0.85) step(curV, "listen");
  }, 200);
}
let curLine = -1;
function highlightLine(i) {
  document.querySelectorAll("#tr .tline.cur").forEach(x => x.classList.remove("cur"));
  const el = i >= 0 && document.querySelector('#tr .tline[data-i="' + i + '"]');
  if (el) { el.classList.add("cur"); const box = $("tr"); const top = el.offsetTop - box.offsetTop; if (top < box.scrollTop + 40 || top > box.scrollTop + box.clientHeight - 80) box.scrollTo({ top: top - 120, behavior: "smooth" }); }
}
const lineAt = t => { if (!T) return -1; let k = -1; for (let i = 0; i < T.lines.length; i++) { if (T.lines[i].s <= t + 0.05) k = i; else break; } return k >= 0 && t <= T.lines[k].e + 1.5 ? k : -1; };
$("p-back").onclick = () => seek(now() - 5);
$("p-fwd").onclick = () => seek(now() + 5);
$("p-play").onclick = () => { if (!player || !player.getPlayerState) return; player.getPlayerState() === 1 ? player.pauseVideo() : (segEnd = null, player.playVideo()); };
$("p-bar").oninput = e => { const d = player && player.getDuration ? player.getDuration() : 0; if (d) seek(d * e.target.value / 1000, false); };
function drawCtl() {
  if (!player || !player.getCurrentTime) return;
  const t = now(), d = player.getDuration ? player.getDuration() : 0, st = player.getPlayerState ? player.getPlayerState() : -1;
  $("p-play").textContent = st === 1 ? "⏸ وقّف" : "▶ شغّل";
  if (document.activeElement !== $("p-bar")) $("p-bar").value = d ? Math.round(t / d * 1000) : 0;
  $("p-time").textContent = fmt(t) + " / " + (d ? fmt(d) : "0:00");
}
// bigger video: "wide" = video takes the full page width; "full" = full screen with our subtitles and buttons
const lessonEl = () => document.querySelector("#view-lesson .lesson");
function setWide(on) { lessonEl().classList.toggle("wide", on); $("p-wide").textContent = on ? "▭ صغّر" : "▭ وسّع"; try { localStorage.setItem("wide", on ? "1" : "0"); } catch {} }
$("p-wide").onclick = () => setWide(!lessonEl().classList.contains("wide"));
try { if (localStorage.getItem("wide") === "1") setWide(true); } catch {}
$("p-full").onclick = () => {
  const st = $("stage");
  if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  else if (st.requestFullscreen) st.requestFullscreen().catch(() => toast("المتصفح رفض ملء الشاشة"));
  else if (st.webkitRequestFullscreen) st.webkitRequestFullscreen();
  else { // iPhone Safari: no fullscreen for normal elements → use the wide layout
    setWide(true); st.scrollIntoView({ behavior: "smooth" });
  }
};
const onFs = () => { const on = !!(document.fullscreenElement || document.webkitFullscreenElement); $("p-full").textContent = on ? "✕ اخرج" : "⛶ ملء الشاشة"; };
document.addEventListener("fullscreenchange", onFs); document.addEventListener("webkitfullscreenchange", onFs);
// keyboard: space = play/pause, ← → = 5 seconds (not while typing)
document.addEventListener("keydown", e => {
  if ($("view-lesson").classList.contains("hide") || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
  if (e.code === "Space") { e.preventDefault(); $("p-play").click(); }
  else if (e.key === "ArrowLeft") seek(now() - 5);
  else if (e.key === "ArrowRight") seek(now() + 5);
  else if (e.key === "f" || e.key === "F") $("p-full").click();
  else if (e.key === "w" || e.key === "W") $("p-wide").click();
});
$("p-speed").onclick = () => { speed = speed === 1 ? 0.75 : speed === 0.75 ? 0.5 : 1; player && player.setPlaybackRate && player.setPlaybackRate(speed); $("p-speed").textContent = "السرعة " + speed + "x"; };

/* ---------- lesson ---------- */
let picked = [], wordInfo = {}, PREP = null;
async function openLesson(v) {
  if (curV !== v) { curV = v; T = null; picked = []; wordInfo = {}; curLine = -1; tenses = null; shIdx = 0; wIdx = 0; dictScores = {}; chunksData = null; soundsData = null; }
  const meta = findVideo(v);
  $("l-title").textContent = meta.title; $("l-src").textContent = (meta.source || "") + " · " + (meta.level || "");
  if (!player) { $("player").outerHTML = '<div id="player"></div>'; makePlayer(v); } else makePlayer(v);
  drawChecklist(); showTab("listen");
  $("tab-listen").innerHTML = '<p class="muted">بيجيب الـ transcript…</p>';
  try { T = await api("/api/transcript?v=" + encodeURIComponent(v)); }
  catch (e) { T = null; }
  try { PREP = await api("/api/lesson?v=" + encodeURIComponent(v)); } catch { PREP = null; }
  if (PREP) { (PREP.words || []).forEach(it => { wordInfo[String(it.word).toLowerCase()] = it; }); if (PREP.tenses) tenses = { tenses: PREP.tenses.tenses || PREP.tenses };
    if (PREP.chunks) chunksData = { chunks: PREP.chunks, prep: true };
    if (PREP.pronunciation || PREP.connected) soundsData = { pronunciation: PREP.pronunciation || [], connected: PREP.connected || [], prep: true }; }
  if (curV !== v) return;
  if (PREP && PREP.title && meta.title === v) { $("l-title").textContent = PREP.title; $("l-src").textContent = PREP.level || ""; }
  const saved = P.steps[v] && P.steps[v].picked; if (saved && !picked.length) picked = saved.slice();
  drawListen(); drawWordsTab(); drawShadow(); drawTenses(); drawWrite(); drawChunks(); drawSounds(); drawSpeak();
  startTick();
}
function nextVideo(v) { for (const l of LEVELS) { const i = l.videos.findIndex(x => x.v === v); if (i >= 0) return l.videos.slice(i + 1).find(x => !P.done[x.v]) || null; } return null; }
function drawChecklist() {
  if (!curV) return; const s = steps(curV), pct = Math.round(progressOf(curV) * 100), done = P.done[curV];
  $("l-steps").innerHTML = `<div class="prog"><div class="prog-top"><b>${done ? "الدرس خلص 🎉" : "تقدّمك في الدرس"}</b><span>${pct}%</span></div><div class="prog-bar"><i style="width:${pct}%"></i></div></div>
    <div class="parts">${PARTS.map(([k, n]) => `<button class="part${s[k] || done ? " ok" : ""}" data-go="${k === "sent" ? "words" : k}">${s[k] || done ? "✓ " : ""}${n}</button>`).join("")}</div>`;
  const nx = nextVideo(curV);
  $("l-done").innerHTML = done
    ? `<div class="done-box"><span>✓ خلصت الدرس ده يوم ${esc(P.done[curV])}</span><div class="row">${nx ? `<a class="btn red" href="#v-${esc(nx.v)}">الدرس اللي بعده ←</a>` : ""}<button id="undone">رجّعه مش خلصان</button></div></div>`
    : `<button class="btn red big" id="mark-done">✓ خلصت الدرس</button>`;
  if ($("mark-done")) $("mark-done").onclick = () => setDone(curV, true);
  if ($("undone")) $("undone").onclick = () => setDone(curV, false);
  $("l-steps").querySelectorAll("[data-go]").forEach(b => b.onclick = () => showTab(b.dataset.go));
}
$("tabs").onclick = e => { const b = e.target.closest("button"); if (b) showTab(b.dataset.t); };
function showTab(t) {
  if (t === "chunks" && !chunksData) loadChunks();
  if (t === "sounds" && !soundsData) loadSounds();
  if (t === "shadow" && T && curLine >= 0 && curLine !== shIdx) { shIdx = curLine; drawShadow(); }
  if (t === "write" && T && curLine >= 0 && curLine !== wIdx && !/[A-Za-z]/.test($("ty-in")?.value || "")) { wIdx = curLine; drawWrite(); }
  document.querySelectorAll("#tabs button").forEach(b => b.classList.toggle("on", b.dataset.t === t));
  ["listen", "words", "chunks", "tenses", "sounds", "speak", "write", "shadow"].forEach(x => $("tab-" + x).classList.toggle("hide", x !== t));
  if (t !== "shadow") stopMic();
  if (t !== "speak") stopAnswer();
}

/* --- listen: transcript + keyword picking --- */
function noTranscript() {
  return `<p>مقدرتش أجيب الـ transcript بتاع الفيديو ده من يوتيوب.</p>
  <p class="muted">افتح الفيديو على يوتيوب، ودوس «…more» تحت الفيديو، وبعدين «Show transcript»، وانسخ النص كله بالمواعيد، والصقه هنا.</p>
  <textarea id="paste" class="en" rows="8" placeholder="[00:00:00] Hello and welcome…&#10;أو&#10;0:00 Hey everybody, welcome…"></textarea>
  <div class="row" style="margin-top:8px"><button class="btn red" id="paste-go">استخدم النص ده</button><a href="https://www.youtube.com/watch?v=${esc(curV)}" target="_blank" rel="noopener">افتح على يوتيوب</a></div>`;
}
function bindPaste() {
  $("paste-go").onclick = async () => {
    const raw = $("paste").value.trim(); if (!raw) return toast("الصق النص الأول");
    try { T = await api("/api/transcript", { v: curV, raw }); } catch (e) { return toast(e.message); }
    toast("الـ transcript اتحط ✓ (" + T.lines.length + " سطر)"); curLine = -1; shIdx = 0; wIdx = 0;
    if (chunksData && !chunksData.prep) chunksData = null; if (soundsData && !soundsData.prep) soundsData = null;
    drawListen(); drawWordsTab(); drawShadow(); drawTenses(); drawWrite(); drawChunks(); drawSounds(); drawSpeak();
  };
}
function drawListen() {
  const el = $("tab-listen");
  if (!T) { el.innerHTML = noTranscript(); bindPaste(); return; }
  el.innerHTML = `<div class="bar"><div class="row" style="justify-content:space-between"><b>دوس على أي كلمة عشان تختارها <span id="pc"></span></b><button class="btn red" id="go-words">اشرحلي الكلمات</button></div><div class="picked" id="picked"></div><div class="muted" style="font-size:13px">دوس على السطر نفسه (الوقت) عشان الفيديو يروح له. ${T.auto ? "الـ transcript ده متولّد أوتوماتيك من يوتيوب، فممكن يبقى فيه غلطات صغيرة." : ""}</div></div>
  ${PREP && PREP.words ? `<div class="fix" style="margin-bottom:8px"><b>كلمات مقترحة من Claude:</b> <span class="picked" id="sugg">${PREP.words.map(w => `<button data-s="${esc(w.word)}">${esc(w.word)}</button>`).join("")}</span></div>` : ""}
  <div class="transcript" id="tr">${T.lines.map((l, i) => `<div class="tline" data-i="${i}"><span class="ts" data-seek="${l.s}">${fmt(l.s)}</span>${l.text.split(/\s+/).map(w => `<span class="tw" data-w="${esc(w)}">${esc(w)}</span>`).join(" ")}</div>`).join("")}</div>`;
  $("tr").onclick = e => {
    if (justSelected) { justSelected = false; return; }
    const s = e.target.closest("[data-seek]"); if (s) { seek(+s.dataset.seek); return; }
    const w = e.target.closest(".tw");
    if (w) { togglePick(cleanWord(w.dataset.w), e.shiftKey && lastPick ? w : null); return; }
    const l = e.target.closest(".tline"); if (l) seek(T.lines[+l.dataset.i].s);
  };
  $("go-words").onclick = explainWords;
  if ($("sugg")) $("sugg").onclick = e => { const b = e.target.closest("[data-s]"); if (b) togglePick(b.dataset.s); };
  el.insertAdjacentHTML("beforeend", `<div class="card"><b>درس جاهز من Claude</b><p class="muted">${PREP ? "الدرس ده جاهز ✓ الشرح والأزمنة جايين من ملف الدرس." : "انسخ الـ transcript وابعته لـ Claude في الشات، وهو هيبعتلك ملف الدرس (شرح الكلمات والأزمنة). الصق محتوى الملف هنا."}</p>
   <div class="row"><button id="copy-tr">انسخ الـ transcript لـ Claude</button>${PREP ? '<button id="imp-show">✎ غيّر ملف الدرس</button>' : ""}<button id="tr-show">✎ الصق transcript تاني</button></div>
   <div id="imp-box" class="${PREP ? "hide" : ""}"><textarea id="imp" class="en" rows="3" placeholder='{"v": "...", "words": [...], "tenses": [...]}' style="margin-top:8px"></textarea><button class="btn dark" id="imp-go" style="margin-top:6px">${PREP ? "بدّل الدرس" : "حط الدرس"}</button></div>
   <div id="tr-box" class="hide">${noTranscript().replace("<p>مقدرتش أجيب الـ transcript بتاع الفيديو ده من يوتيوب.</p>", "")}</div></div>`);
  if ($("imp-show")) $("imp-show").onclick = () => $("imp-box").classList.toggle("hide");
  $("tr-show").onclick = () => { $("tr-box").classList.toggle("hide"); if (!$("tr-box").classList.contains("hide")) $("paste").focus(); };
  bindPaste();
  $("copy-tr").onclick = () => { const txt = "Video: " + findVideo(curV).title + "\nID: " + curV + "\nLevel: " + findVideo(curV).level + "\n\n" + T.lines.map(l => fmt(l.s) + " " + l.text).join("\n"); navigator.clipboard.writeText(txt).then(() => toast("اتنسخ! الصقه في شات Claude")).catch(() => prompt("انسخ:", txt)); };
  if ($("imp-go")) $("imp-go").onclick = async () => { let j; try { j = JSON.parse($("imp").value); } catch { return toast("ده مش JSON صح، انسخ الملف كله"); } j.v = j.v || curV; try { await api("/api/lesson", j); toast("الدرس اتحط ✓"); const v = curV; curV = null; openLesson(v); } catch (e) { toast(e.message); } };
  drawPicked();
}
const cleanWord = w => w.replace(/^[^A-Za-z0-9']+|[^A-Za-z0-9']+$/g, "");
let lastPick = null, justSelected = false;
function togglePick(w) {
  if (!w) return; const k = w.toLowerCase(); const i = picked.findIndex(x => x.toLowerCase() === k);
  if (i >= 0) picked.splice(i, 1); else { if (picked.length >= 8) return toast("كفاية كده، ٥ كلمات أحسن"); picked.push(w); }
  steps(curV).picked = picked.slice(); save(); drawPicked();
}
// select several words with the mouse to make a phrase
document.addEventListener("mouseup", () => {
  const sel = getSelection(); if (!sel || sel.isCollapsed || !$("tr") || !$("tr").contains(sel.anchorNode)) return;
  const txt = sel.toString().replace(/\s+/g, " ").trim().replace(/^[^A-Za-z0-9']+|[^A-Za-z0-9']+$/g, "");
  if (txt.split(" ").length >= 2 && txt.length < 60) { justSelected = true; togglePick(txt); sel.removeAllRanges(); setTimeout(() => { justSelected = false; }, 300); }
});
function drawPicked() {
  if (!$("picked")) return;
  $("pc").textContent = "(" + picked.length + " من ٥)";
  $("picked").innerHTML = picked.length ? picked.map(w => `<button data-p="${esc(w)}">${esc(w)} ✕</button>`).join("") : '<span class="muted">لسه مختارتش كلمات. تقدر كمان تعلّم على كذا كلمة بالماوس عشان تختار تعبير.</span>';
  $("picked").onclick = e => { const b = e.target.closest("[data-p]"); if (b) togglePick(b.dataset.p); };
  const set = new Set(picked.map(x => x.toLowerCase()));
  document.querySelectorAll("#tr .tw").forEach(s => s.classList.toggle("pick", set.has(cleanWord(s.dataset.w).toLowerCase())));
}

/* --- keywords: explanation + sentences --- */
async function explainWords() {
  if (!picked.length) return toast("اختار كلمة واحدة على الأقل من الـ transcript");
  const need = picked.filter(w => !wordInfo[w.toLowerCase()]);
  showTab("words");
  if (need.length) {
    $("tab-words").innerHTML = '<p class="muted">Claude بيشرح الكلمات… (حوالي ١٥ ثانية)</p>';
    try {
      const r = await api("/api/ai", { task: "words", words: need, level: findVideo(curV).level, lines: T.lines.map(l => l.text) });
      (r.items || []).forEach(it => { wordInfo[String(it.word).toLowerCase()] = it; });
    } catch (e) { $("tab-words").innerHTML = `<p>${esc(e.message)}</p>`; return; }
  }
  drawWordsTab();
  if (picked.length >= 5) step(curV, "words");
}
function drawWordsTab() {
  const el = $("tab-words");
  const items = picked.map(w => wordInfo[w.toLowerCase()]).filter(Boolean);
  if (!items.length) { el.innerHTML = `<p class="muted">اختار ٥ كلمات من تبويب Listen ودوس «اشرحلي الكلمات».</p>`; return; }
  el.innerHTML = items.map((it, k) => {
    const line = it.t != null ? { s: it.t, text: it.quote || "" } : (T && it.line >= 0 && T.lines[it.line]);
    const mine = P.words.find(x => x.word.toLowerCase() === String(it.word).toLowerCase());
    return `<div class="card" data-k="${k}"><h3>${esc(it.word)} <small>${esc(it.type || "")} ${esc(it.phon || "")}</small>${starBtn(it.word, it.ar, "word", it.quote || (it.examples || [])[0]?.en || "")}${it.audio && /^https:/.test(it.audio) ? `<button class="say" data-audio="${esc(it.audio)}">🔊</button>` : ""}</h3>
    <div class="ar">${esc(it.ar)}</div><p class="${it.free ? "en" : ""}">${esc(it.explain)}</p>${it.free && it.count ? `<p class="muted">اتقالت ${it.count} مرة في الفيديو.</p>` : ""}
    ${line ? `<div class="quote" data-seek="${line.s}">▶ ${esc(line.text)}</div>` : ""}
    ${(it.examples || []).filter(x => !(line && x.line != null && x.line === it.line)).map(x => x.t != null ? `<div class="quote" data-seek="${x.t}">▶ ${esc(x.en)}</div>` : x.line != null && T && T.lines[x.line] ? `<div class="quote" data-seek="${T.lines[x.line].s}">▶ ${esc(x.en)}</div>` : `<div class="ex">• ${esc(x.en)}${x.ar ? `<span class="t">${esc(x.ar)}</span>` : ""}</div>`).join("")}
    ${it.forms ? `<p class="muted en">${esc(it.forms)}</p>` : ""}
    <div style="margin-top:10px"><b>اعمل جملتك:</b></div>
    <div class="row"><input type="text" class="en mysent" placeholder="Write a sentence with “${esc(it.word)}”…" value="${esc(mine?.sentence || "")}"><button class="btn dark chk-s">${AI === "free" ? "احفظ" : "صحّح"}</button></div>
    <div class="fixbox">${mine?.fix ? fixHTML(mine.fix) : ""}</div></div>`;
  }).join("") + (AI === "free" ? `<div class="card"><b>عايز حد يصحّحلك الجمل؟</b><p class="muted">في الوضع المجاني الجمل مش بتتصحّح هنا. دوس الزرار، وهيتنسخ رسالة فيها كلماتك وجملك، والصقها لـ Claude في الشات.</p><button class="btn red" id="copy-claude">انسخ الرسالة لـ Claude</button></div>` : "");
  el.onclick = async e => {
    const q = e.target.closest("[data-seek]"); if (q) { seek(+q.dataset.seek); return; }
    const au = e.target.closest("[data-audio]"); if (au) { new Audio(au.dataset.audio).play().catch(() => toast("الصوت مش متاح")); return; }
    if (e.target.id === "copy-claude") { copyForClaude(items); return; }
    const b = e.target.closest(".chk-s"); if (!b) return;
    const card = b.closest(".card"); const it = items[+card.dataset.k]; const s = card.querySelector(".mysent").value.trim();
    if (s.split(" ").length < 3) return toast("اكتب جملة كاملة الأول");
    b.disabled = true; card.querySelector(".fixbox").innerHTML = '<p class="muted">بيصحّح…</p>';
    try {
      const r = await api("/api/ai", { task: "sentence", word: it.word, sentence: s, level: findVideo(curV).level });
      card.querySelector(".fixbox").innerHTML = fixHTML(r);
      const i = findSaved(it.word, "word"); const old = i >= 0 ? P.words[i] : {};
      const w = { ...old, word: it.word, ar: it.ar, kind: "word", ex: old.ex || (it.examples || [])[0]?.en || "", sentence: s, fix: r, v: curV, at: old.at || today(), box: old.box || 0 };
      if (i >= 0) P.words[i] = w; else P.words.push(w);
      const st = card.querySelector(".star"); if (st) { st.classList.add("on"); st.textContent = "★ محفوظة"; }
      save();
      const mineCount = items.filter(x => P.words.some(y => y.v === curV && y.word.toLowerCase() === String(x.word).toLowerCase() && y.sentence)).length;
      if (mineCount >= Math.min(5, items.length)) step(curV, "sent");
    } catch (er) { card.querySelector(".fixbox").innerHTML = `<p>${esc(er.message)}</p>`; }
    b.disabled = false;
  };
}
function copyForClaude(items) {
  const mine = items.map(it => { const w = P.words.find(x => x.v === curV && x.word.toLowerCase() === String(it.word).toLowerCase()); return "- " + it.word + ": " + (w?.sentence || "(لسه مكتبتش جملة)"); }).join("\n");
  const txt = "أنا بذاكر إنجليزي من فيديو: " + findVideo(curV).title + "\nدي الكلمات اللي اخترتها والجمل اللي كتبتها:\n" + mine + "\n\nصحّحلي كل جملة، واشرحلي كل غلطة في سطر بالمصري، واشرحلي كل كلمة بمثالين عن شغل الـ software.";
  navigator.clipboard.writeText(txt).then(() => toast("اتنسخت! الصقها في شات Claude")).catch(() => { prompt("انسخ الرسالة دي:", txt); });
}
const fixHTML = r => r.manual ? `<div class="fix good">✓ اتحفظت في كلماتك.</div>` : `<div class="fix${r.ok ? " good" : ""}">${r.ok ? "✓ صح! " : ""}<div class="en"><b>${esc(r.correct)}</b></div><div>${esc(r.why)}</div>${r.better ? `<div class="en muted">Also: ${esc(r.better)}</div>` : ""}</div>`;

/* --- tenses --- */
let tenses = null;
function drawTenses() {
  const el = $("tab-tenses");
  if (!T) { el.innerHTML = '<p class="muted">محتاج الـ transcript الأول (من تبويب Listen).</p>'; return; }
  if (!tenses) { el.innerHTML = `<p>Claude هيقرا الفيديو كله ويطلّع الأزمنة اللي اتقالت فيه، ويوريك أمثلة من الفيديو نفسه تدوس عليها وتسمعها.</p><button class="btn red" id="go-t">طلّع الأزمنة</button>`; $("go-t").onclick = loadTenses; return; }
  el.innerHTML = (tenses.tenses || []).map(x => `<div class="card"><h3>${esc(x.name)} <small>${esc(x.ar)} · اتقال ${esc(x.count)} مرة</small></h3>
   <p>${esc(x.when)}</p><p class="en"><b>${esc(x.form)}</b></p>
   <div><b>من الفيديو:</b></div>${(x.fromVideo || []).map(q => { const l = q.t != null ? { s: q.t } : T.lines[q.line]; return `<div class="quote" ${l ? `data-seek="${l.s}"` : ""}>▶ ${esc(q.text)}</div>`; }).join("")}
   <div style="margin-top:6px"><b>أمثلة تانية:</b></div>${(x.more || []).map(m => `<div class="ex">• ${esc(m.en)}<span class="t">${esc(m.ar)}</span></div>`).join("")}
   ${x.tip ? `<div class="fix">⚠ ${esc(x.tip)}</div>` : ""}</div>`).join("");
  el.onclick = e => { const q = e.target.closest("[data-seek]"); if (q) seek(+q.dataset.seek); };
}
async function loadTenses() {
  $("tab-tenses").innerHTML = '<p class="muted">Claude بيحلّل الفيديو… (حوالي ٢٠ ثانية، ومرة واحدة بس لكل فيديو)</p>';
  try { tenses = await api("/api/ai", { task: "tenses", v: curV, level: findVideo(curV).level, lines: T.lines.map(l => l.text) }); drawTenses(); step(curV, "tenses"); }
  catch (e) { $("tab-tenses").innerHTML = `<p>${esc(e.message)}</p><button class="btn" id="go-t">جرّب تاني</button>`; $("go-t").onclick = loadTenses; }
}



/* --- chunks + pronunciation + connected speech --- */
let chunksData = null, soundsData = null;
// browser voice (free, offline on most devices)
let VOICE = null;
function pickVoice() { const vs = speechSynthesis.getVoices(); VOICE = vs.find(v => /en-US/i.test(v.lang) && /Google|Natural|Aria|Jenny|Samantha/i.test(v.name)) || vs.find(v => /^en[-_]US/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang)) || null; }
if (window.speechSynthesis) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
function speak(text, rate = 0.9) {
  if (!window.speechSynthesis) return toast("المتصفح ده مفيهوش صوت");
  try { player && player.pauseVideo && player.pauseVideo(); } catch {}
  speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = "en-US"; u.rate = rate; if (VOICE) u.voice = VOICE; speechSynthesis.speak(u);
}
// say one short phrase into the mic and check it
async function sayCheck(target, out) {
  if (!SR) return micMsg(out, "browser");
  stopMic(); try { player.pauseVideo(); } catch {}
  const stream = await ensureMic(out); if (!stream) return; if (stream !== "ok") stream.getTracks().forEach(t => t.stop());
  const r = new SR(); r.lang = "en-US"; r.interimResults = true; r.continuous = false;
  out.innerHTML = '<span class="muted">بسمعك… قول: </span><b class="en">' + esc(target) + "</b>"; let heard = "";
  r.onresult = e => { heard = [...e.results].map(x => x[0].transcript).join(" "); out.innerHTML = '<span class="muted">سمعتك: </span><span class="en">' + esc(heard) + "</span>"; };
  r.onerror = e => { srError(e, out); };
  r.onend = () => { if (!heard) { out.innerHTML = '<span class="muted">مسمعتش حاجة، جرّب تاني بصوت أعلى.</span>'; return; }
    const { A } = align(norm(target), norm(heard)); const sc = Math.round(A.size * 100 / Math.max(1, norm(target).length));
    out.innerHTML = `<span class="score">${sc}%</span> <span class="en">${esc(heard)}</span> ${sc >= 100 ? "✓ ممتاز" : sc >= 60 ? "قريب، جرّب تاني" : "اسمع 🔊 الأول وجرّب"}`; };
  try { r.start(); } catch { toast("مقدرتش أفتح المايك"); }
}
// Where an item is said in the video: find the line (or two lines) that has the words,
// then guess the time of the words inside that line from their position.
const cleanTxt = x => String(x || "").toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9' ]/g, " ").replace(/\s+/g, " ").trim();
function locate(it) {
  if (!T || !T.lines.length) return null;
  const phrase = cleanTxt(String(it.hit || it.en || it.word || it.text || "").split(/[/…→]|\.\.\./)[0]).split(" ").filter(Boolean);
  const t0 = it.t != null ? +it.t : (it.line >= 0 && T.lines[it.line] ? T.lines[it.line].s : null);
  const idx = T.lines.map((_, i) => i);
  if (it.line >= 0 && T.lines[it.line] && it.t == null) idx.sort((a, b) => Math.abs(a - it.line) - Math.abs(b - it.line));
  else if (t0 != null) idx.sort((a, b) => Math.abs(T.lines[a].s - t0) - Math.abs(T.lines[b].s - t0));
  const near = i => t0 == null || Math.abs(T.lines[i].s - t0) < 45;
  // words of a segment (one line, or a line + the next one) with a time for each word
  const seg = (i, two) => { const ls = two && T.lines[i + 1] ? [T.lines[i], T.lines[i + 1]] : [T.lines[i]]; const W = [];
    for (const l of ls) { const w = cleanTxt(l.text).split(" ").filter(Boolean); const d = Math.max(0.4, l.e - l.s); w.forEach((x, k) => W.push({ x, t: l.s + d * k / w.length, e: l.s + d * (k + 1) / w.length })); }
    return { W, lines: ls }; };
  const find = (W, p) => { for (let k = 0; k + p.length <= W.length; k++) if (p.every((w, j) => W[k + j].x === w || (w.length > 3 && W[k + j].x.startsWith(w.slice(0, -1))))) return k; return -1; };
  const hitAt = (W, k, n, ls) => ({ s: Math.max(ls[0].s, W[k].t - 0.45), e: Math.min(ls[ls.length - 1].e + 0.3, W[k + n - 1].e + 0.7), text: ls.map(l => l.text).join(" ") });
  if (phrase.length) {
    for (const two of [false, true]) for (const i of idx) { if (!near(i)) continue; const { W, lines } = seg(i, two); const k = find(W, phrase); if (k >= 0) return hitAt(W, k, phrase.length, lines); }
    const longest = phrase.slice().sort((a, b) => b.length - a.length)[0];
    if (longest && longest.length > 2) for (const i of idx) { if (!near(i)) continue; const { W, lines } = seg(i, false); const k = find(W, [longest]); if (k >= 0) return hitAt(W, k, 1, lines); }
  }
  const i = idx[0]; const l = T.lines[i]; return { s: l.s, e: l.e, text: l.text };
}
const playSpan = sp => { if (!sp) return; const [s, e] = String(sp).split(":").map(Number); playSeg(s, e); };
const spanOf = L => L ? L.s.toFixed(2) + ":" + L.e.toFixed(2) : "";
function hl(text, part) { const p = String(part || "").split(/[/…→]/)[0].trim(); if (!p) return esc(text); const i = text.toLowerCase().indexOf(p.toLowerCase()); return i < 0 ? esc(text) : esc(text.slice(0, i)) + "<mark>" + esc(text.slice(i, i + p.length)) + "</mark>" + esc(text.slice(i + p.length)); }
const tools = (say, sp) => `<div class="row tools">${sp ? `<button data-play="${sp}">▶ من الفيديو</button>` : ""}<button data-say="${esc(say)}">🔊 اسمع</button><button data-slow="${esc(say)}">🐢 بالبطيء</button><button data-mic="${esc(say)}">🎙 قولها</button></div><div class="saybox"></div>`;
function bindTools(el) {
  el.onclick = e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.play) playSpan(b.dataset.play);
    else if (b.dataset.say) speak(b.dataset.say, 0.95);
    else if (b.dataset.slow) speak(b.dataset.slow, 0.6);
    else if (b.dataset.mic) sayCheck(b.dataset.mic, b.closest(".card, .item").querySelector(".saybox"));
    else if (b.id === "ch-retry") { chunksData = null; loadChunks(); }
    else if (b.id === "so-retry") { soundsData = null; loadSounds(); }
  };
}
async function loadChunks() {
  if (!T) return drawChunks(); $("tab-chunks").innerHTML = '<p class="muted">بيدوّر على الـ chunks…</p>';
  try { chunksData = await api("/api/ai", { task: "chunks", v: curV, level: findVideo(curV).level, lines: T.lines.map(l => l.text) }); } catch (e) { $("tab-chunks").innerHTML = `<p>${esc(e.message)}</p><button id="ch-retry">جرّب تاني</button>`; bindTools($("tab-chunks")); return; }
  drawChunks();
}
function drawChunks() {
  const el = $("tab-chunks"); if (!el) return;
  if (!T) { el.innerHTML = '<p class="muted">محتاج الـ transcript الأول (من تبويب Listen).</p>'; return; }
  if (!chunksData) { el.innerHTML = '<p class="muted">افتح التبويب ده عشان يتحسب.</p>'; return; }
  const list = chunksData.chunks || [];
  el.innerHTML = `<div class="fix"><b>Chunks</b> = كلام جاهز بيتقال حتة واحدة. احفظه زي ما هو، من غير ما تترجم كلمة كلمة. ده اللي بيخليك تتكلم بسرعة.</div>` +
    (list.length ? list.map(c => { const L = locate(c), sp = spanOf(L), q = L ? L.text : "";
      return `<div class="card"><h3 class="en">${esc(c.en)} ${c.count > 1 ? `<small>اتقالت ${c.count} مرات</small>` : ""}${starBtn(c.en, c.ar, "chunk", q)}</h3>${c.ar ? `<div class="ar">${esc(c.ar)}</div>` : c.repeated ? '<div class="muted">جملة المتكلم بيكررها كتير.</div>' : ""}
      ${q ? `<div class="quote en" data-play="${sp}">▶ ${hl(q, c.hit || c.en)}</div>` : ""}
      ${c.use ? `<div class="ex">• ${esc(c.use)}${c.useAr ? `<span class="t">${esc(c.useAr)}</span>` : ""}</div>` : ""}
      ${tools(c.hit || c.en, sp)}</div>`; }).join("") : '<p class="muted">ملقتش chunks في الفيديو ده.</p>') +
    (chunksData.free ? '<p class="muted" style="font-size:13px">الـ chunks دي اتطلعت أوتوماتيك. لو عايز أحسن، ابعت الـ transcript لـ Claude.</p>' : "");
  el.querySelectorAll(".quote[data-play]").forEach(q => q.onclick = e => { e.stopPropagation(); playSpan(q.dataset.play); });
  bindTools(el);
  if (list.length) step(curV, "chunks");
}
async function loadSounds() {
  if (!T) return drawSounds(); $("tab-sounds").innerHTML = '<p class="muted">بيدوّر على النطق…</p>';
  try { soundsData = await api("/api/ai", { task: "sounds", v: curV, level: findVideo(curV).level, lines: T.lines.map(l => l.text) }); } catch (e) { $("tab-sounds").innerHTML = `<p>${esc(e.message)}</p><button id="so-retry">جرّب تاني</button>`; bindTools($("tab-sounds")); return; }
  drawSounds();
}
function drawSounds() {
  const el = $("tab-sounds"); if (!el) return;
  if (!T) { el.innerHTML = '<p class="muted">محتاج الـ transcript الأول (من تبويب Listen).</p>'; return; }
  if (!soundsData) { el.innerHTML = '<p class="muted">افتح التبويب ده عشان يتحسب.</p>'; return; }
  const P1 = soundsData.pronunciation || [], C1 = soundsData.connected || [];
  el.innerHTML = `<h3 style="margin-top:0">١ · Pronunciation <small>النطق</small></h3>
    <p class="muted">أصوات بتتقال غلط عندنا كتير: th و p و v ونهاية الـ ed، وكلمات مش بتتقال زي ما بتتكتب.</p>` +
    (P1.length ? P1.map(p => { const L = locate(p), sp = spanOf(L), q = L ? L.text : "";
      return `<div class="card item"><h3 class="en">${esc(p.word)} <small>${esc(p.type || "")} ${esc(p.ipa || "")}</small>${starBtn(p.word, (p.say || "") + (p.tip ? " · " + p.tip : ""), "sound", q)}</h3>
      ${p.say ? `<div class="ar">${esc(p.say)}</div>` : ""}${p.tip ? `<p>${esc(p.tip)}</p>` : ""}
      ${q ? `<div class="quote en" data-play="${sp}">▶ ${hl(q, p.word)}</div>` : ""}${tools(p.word, sp)}</div>`; }).join("") : '<p class="muted">مفيش.</p>') +
    `<h3>٢ · Connected Speech <small>الكلام المتوصّل</small></h3>
    <p class="muted">في الكلام الطبيعي الكلمات بتتلزق في بعض، وبعض الأصوات بتختفي أو بتتغير. ده سبب إنك بتفهم وانت بتقرا، ومش بتفهم وانت بتسمع.</p>` +
    (C1.length ? C1.map(c => { const L = locate(c), sp = spanOf(L), q = L ? L.text : "";
      return `<div class="card item"><h3 class="en">${esc(c.text)} → <span class="snd">${esc(c.sounds || "")}</span> <small>${esc(c.rule || "")}</small>${starBtn(c.text, "بتتقال: " + (c.sounds || "") + (c.ar ? " · " + c.ar : ""), "sound", q)}</h3>
      ${c.ar ? `<p>${esc(c.ar)}</p>` : ""}${q ? `<div class="quote en" data-play="${sp}">▶ ${hl(q, c.hit || c.text)}</div>` : ""}${tools(c.hit || c.text, sp)}</div>`; }).join("") : '<p class="muted">مفيش.</p>') +
    (soundsData.free ? '<p class="muted" style="font-size:13px">دول اتطلعوا أوتوماتيك. لو عايز شرح أدق، ابعت الـ transcript لـ Claude.</p>' : "");
  el.querySelectorAll(".quote[data-play]").forEach(q => q.onclick = e => { e.stopPropagation(); playSpan(q.dataset.play); });
  bindTools(el);
  if (P1.length || C1.length) step(curV, "sounds");
}

/* --- writing: dictation + a short paragraph --- */
let wIdx = 0, dictScores = {};
// align two word lists in order; returns matched indexes on both sides
function align(a, b) {
  const m = a.length, n = b.length, dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) dp[i][j] = sameWord(a[i], b[j]) ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const A = new Set(), B = new Set(); let i = 0, j = 0;
  while (i < m && j < n) { if (sameWord(a[i], b[j]) && dp[i][j] === dp[i + 1][j + 1] + 1) { A.add(i); B.add(j); i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) i++; else j++; }
  return { A, B };
}
function writePrompts() {
  const words = picked.length ? picked : (PREP && PREP.words || []).map(w => w.word);
  const list = (PREP && PREP.writing || []).map(x => typeof x === "string" ? { q: x } : x);
  list.push({ q: "Write 3-5 sentences: what is this video about? What did you learn?", ar: "لخّص الفيديو في ٣–٥ جمل: الفيديو بيتكلم عن إيه؟ واتعلمت منه إيه؟" });
  if (words.length) list.push({ q: "Write 5 sentences about your work. Use these words: " + words.slice(0, 5).join(", "), ar: "اكتب ٥ جمل عن شغلك، واستخدم كلماتك الخمسة." });
  return { list, words };
}
function drawWrite() {
  const el = $("tab-write"); if (!el) return;
  if (!T) { el.innerHTML = '<p class="muted">محتاج الـ transcript الأول (من تبويب Listen).</p>'; return; }
  wIdx = Math.min(wIdx, T.lines.length - 1);
  const st = steps(curV); const saved = st.writing || {}; const { list, words } = writePrompts();
  const pi = Math.min(saved.p || 0, list.length - 1);
  const hidden = (() => { try { return localStorage.getItem("typeHidden") === "1"; } catch { return false; } })();
  el.innerHTML = `<div class="card"><h3>١ · اكتب فوق الجملة <small>Line by line</small></h3>
    <div class="row" style="justify-content:space-between"><span class="muted">سطر ${wIdx + 1} من ${T.lines.length}</span>
      <label class="chk"><input type="checkbox" id="ty-hide" ${hidden ? "checked" : ""}> خبّي الجملة (Dictation)</label></div>
    <div class="typebox en" id="ty-box" tabindex="0"></div>
    <input id="ty-in" class="ty-in" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" aria-label="type here">
    <div class="row" style="margin-top:8px"><button class="btn dark" id="d-play">▶ اسمع</button><button id="d-slow">🐢 أبطأ</button><button id="d-hintb">💡 الحرف الجاي</button><button id="d-reset">↺ من الأول</button><button id="d-prev">السابق</button><button id="d-next">التالي</button></div>
    <div class="muted" style="font-size:13px;margin-top:4px">دوس على الجملة واكتب. Ctrl+Space = اسمع تاني · Enter = السطر اللي بعده · العلامات (، . ؟) بتتكتب لوحدها.</div>
    <div id="d-res" style="margin-top:6px"></div></div>
   <div class="card"><h3>٢ · اكتب فقرة <small>Writing</small></h3>
    <select id="w-prompt">${list.map((x, i) => `<option value="${i}" ${i === pi ? "selected" : ""}>${esc(x.ar || x.q)}</option>`).join("")}</select>
    <p class="en" id="w-q" style="margin:8px 0">${esc(list[pi].q)}</p>
    ${words.length ? `<div class="picked" id="w-words">${words.slice(0, 5).map(w => `<span class="wchip" data-w="${esc(w)}">${esc(w)}</span>`).join("")}</div>` : ""}
    <textarea id="w-text" class="en" rows="7" placeholder="Write here…">${esc(saved.text || "")}</textarea>
    <div class="row" style="justify-content:space-between;margin-top:6px"><span class="muted" id="w-count"></span><span class="muted" id="w-saved"></span></div>
    <div class="row"><button class="btn red" id="w-go">${AI === "free" ? "انسخ لـ Claude عشان يصحّح" : "صحّح"}</button></div>
    <div id="w-res">${saved.fix ? writeFixHTML(saved.fix) : ""}</div></div>`;
  const line = () => T.lines[wIdx];
  const target = line().text.replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim();
  const isLetter = c => /[A-Za-z0-9]/.test(c);
  const same = (a, b) => a.toLowerCase() === b.toLowerCase();
  const inp = $("ty-in"), box = $("ty-box");
  let errors = 0, startedAt = 0, finished = false;
  const play = slow => { const r = speed; if (slow) player.setPlaybackRate(0.75); playSeg(line().s, line().e, () => { if (slow) player.setPlaybackRate(r); inp.focus(); }); };
  // fill punctuation and spaces after punctuation automatically
  const autofill = v => { while (v.length < target.length && !isLetter(target[v.length]) && target[v.length] !== " " && target[v.length] !== "'") v += target[v.length]; return v; };
  function render() {
    const v = inp.value, hide = $("ty-hide").checked; let html = "";
    for (let i = 0; i < target.length; i++) {
      const c = target[i];
      if (i < v.length) {
        const ok = same(v[i], c);
        const shown = hide ? (v[i] === " " ? "␣" : v[i]) : (c === " " ? "␣" : c);
        html += ok ? `<span class="tc ok">${esc(c)}</span>` : `<span class="tc bad" title="${esc(v[i])}">${esc(shown)}</span>`;
      } else {
        const cur = i === v.length ? " cur" : "";
        html += `<span class="tc todo${cur}">${hide && isLetter(c) ? "_" : esc(c)}</span>`;
      }
    }
    if (v.length >= target.length) html += '<span class="tc cur end"> </span>';
    box.innerHTML = html;
  }
  function finish() {
    if (finished) return; finished = true;
    const v = inp.value; let ok = 0, n = 0;
    for (let i = 0; i < target.length; i++) if (isLetter(target[i])) { n++; if (same(v[i] || "", target[i])) ok++; }
    const acc = n ? Math.round(ok * 100 / n) : 100; dictScores[wIdx] = acc;
    const secs = Math.max(1, (Date.now() - startedAt) / 1000), wpm = Math.round(target.split(" ").length / secs * 60);
    $("d-res").innerHTML = `<div class="fix ${acc >= 90 ? "good" : ""}"><span class="score">${acc}%</span> ${acc >= 95 ? "ممتاز!" : acc >= 80 ? "كويس، بص على الأحمر." : "جرّب السطر تاني."}
      <span class="muted">· ${errors} غلطة · ${wpm} كلمة/دقيقة</span>
      <div style="margin-top:6px"><button id="d-again">↺ تاني</button> <button class="btn dark" id="d-next2">السطر اللي بعده ← (Enter)</button></div></div>`;
    $("d-again").onclick = reset;
    $("d-next2").onclick = next;
    const good = Object.values(dictScores).filter(x => x >= 80).length; if (good >= 3) step(curV, "write");
  }
  function reset() { inp.value = autofill(""); errors = 0; startedAt = 0; finished = false; $("d-res").innerHTML = ""; render(); inp.focus(); }
  function next() { wIdx = Math.min(T.lines.length - 1, wIdx + 1); drawWrite(); $("ty-in").focus(); play(false); }
  inp.oninput = () => {
    if (!startedAt) startedAt = Date.now();
    let v = inp.value.replace(/[’‘]/g, "'").replace(/\s+/g, " ");
    if (v.length > target.length) v = v.slice(0, target.length);
    const last = v.length - 1; if (last >= 0 && !same(v[last], target[last])) errors++;
    v = autofill(v); inp.value = v; render();
    if (v.length >= target.length) finish(); else if (finished) { finished = false; $("d-res").innerHTML = ""; }
  };
  inp.onkeydown = e => {
    if (e.code === "Space" && e.ctrlKey) { e.preventDefault(); play(false); }
    else if (e.key === "Enter") { e.preventDefault(); if (finished) next(); else play(false); }
  };
  box.onclick = () => inp.focus();
  inp.onfocus = () => box.classList.add("focus"); inp.onblur = () => box.classList.remove("focus");
  $("ty-hide").onchange = e => { try { localStorage.setItem("typeHidden", e.target.checked ? "1" : "0"); } catch {} render(); inp.focus(); };
  $("d-play").onclick = () => play(false); $("d-slow").onclick = () => play(true);
  $("d-hintb").onclick = () => { const v = inp.value; if (v.length >= target.length) return; if (!startedAt) startedAt = Date.now(); inp.value = autofill(v + target[v.length]); errors++; render(); if (inp.value.length >= target.length) finish(); inp.focus(); };
  $("d-reset").onclick = reset;
  $("d-prev").onclick = () => { wIdx = Math.max(0, wIdx - 1); drawWrite(); $("ty-in").focus(); };
  $("d-next").onclick = next;
  inp.value = autofill(""); render();
  // paragraph
  const count = () => { const t = $("w-text").value; const n = t.trim() ? t.trim().split(/\s+/).length : 0; $("w-count").textContent = n + " كلمة"; const low = t.toLowerCase();
    document.querySelectorAll("#w-words .wchip").forEach(c => c.classList.toggle("used", norm(c.dataset.w).every(p => norm(low).includes(p)))); return n; };
  let tmr = null; const keep = () => { st.writing = { ...(st.writing || {}), p: +$("w-prompt").value, text: $("w-text").value, at: today() }; save(); $("w-saved").textContent = "✓ اتحفظ"; if (count() >= 30) step(curV, "write"); };
  $("w-text").oninput = () => { count(); $("w-saved").textContent = ""; clearTimeout(tmr); tmr = setTimeout(keep, 800); };
  $("w-prompt").onchange = () => { $("w-q").textContent = list[+$("w-prompt").value].q; keep(); };
  count();
  $("w-go").onclick = async () => {
    const text = $("w-text").value.trim(); if (text.split(/\s+/).length < 5) return toast("اكتب ٣ جمل على الأقل");
    keep(); const q = list[+$("w-prompt").value].q;
    if (AI === "free") {
      const msg = "صحّحلي الكتابة دي. أنا مستوايا " + ((PREP && PREP.level) || findVideo(curV).level) + ".\nالمطلوب: " + q + "\n\n" + text + "\n\nاكتبلي النص صح، وبعدين كل غلطة في سطر: ❌ الغلط → ✅ الصح: ليه، بالمصري.";
      return navigator.clipboard.writeText(msg).then(() => toast("اتنسخت! الصقها في شات Claude")).catch(() => prompt("انسخ:", msg));
    }
    $("w-go").disabled = true; $("w-res").innerHTML = '<p class="muted">بيصحّح…</p>';
    try { const r = await api("/api/ai", { task: "writing", prompt: q, text, words, level: findVideo(curV).level }); st.writing.fix = r; save(); $("w-res").innerHTML = writeFixHTML(r); }
    catch (e) { $("w-res").innerHTML = `<p>${esc(e.message)}</p>`; }
    $("w-go").disabled = false;
  };
}
const writeFixHTML = r => r.manual ? "" : `<div class="fix ${r.score >= 80 ? "good" : ""}">${r.score != null ? `<span class="score">${esc(r.score)}%</span> ` : ""}${esc(r.good || "")}
  <div class="en" style="margin-top:6px;white-space:pre-wrap"><b>${esc(r.corrected || "")}</b></div>${(r.notes || []).map(n => `<div>• ${esc(n)}</div>`).join("")}</div>`;

/* --- shadowing --- */
function drawShadowHistory() { if (!T || !T.lines[shIdx]) return; const line = T.lines[shIdx].text; drawRecList($("sh-hist"), "تسجيلاتك للسطر ده", r => r.kind === "shadow" && r.v === curV && r.q === line); }
let shIdx = 0, rec = null, shScores = {};
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
// normalize text so "42" = "forty two", "I'm" = "I am", "Dr." = "doctor"
const ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
function numWords(n) {
  n = +n; if (!Number.isFinite(n) || n > 9999) return [String(n)];
  if (n < 20) return [ONES[n]];
  if (n < 100) return [TENS[Math.floor(n / 10)], ...(n % 10 ? [ONES[n % 10]] : [])];
  if (n < 1000) return [ONES[Math.floor(n / 100)], "hundred", ...(n % 100 ? numWords(n % 100) : [])];
  if (n >= 1100 && n < 10000 && n % 100) return [...numWords(Math.floor(n / 100)), ...numWords(n % 100)]; // 2026 = twenty twenty six
  return [...numWords(Math.floor(n / 1000)), "thousand", ...(n % 1000 ? numWords(n % 1000) : [])];
}
const SAME = { dr: "doctor", mr: "mister", mrs: "missus", ok: "okay", oh: "o", gonna: "going to", wanna: "want to", "'cause": "because", cause: "because", til: "until", till: "until", st: "street" };
const CONTR = { "i'm": "i am", "you're": "you are", "we're": "we are", "they're": "they are", "it's": "it is", "that's": "that is", "there's": "there is", "he's": "he is", "she's": "she is", "what's": "what is", "let's": "let us",
  "don't": "do not", "doesn't": "does not", "didn't": "did not", "can't": "can not", "cannot": "can not", "won't": "will not", "isn't": "is not", "aren't": "are not", "wasn't": "was not", "weren't": "were not", "couldn't": "could not", "shouldn't": "should not", "wouldn't": "would not", "haven't": "have not", "hasn't": "has not",
  "i'll": "i will", "you'll": "you will", "we'll": "we will", "it'll": "it will", "i've": "i have", "you've": "you have", "we've": "we have", "i'd": "i would", "you'd": "you would" };
const norm = s => String(s).toLowerCase().replace(/[’‘]/g, "'").replace(/(\d),(\d{3})/g, "$1$2").replace(/[^a-z0-9' ]/g, " ").split(/\s+/)
  .map(w => w.replace(/^'+|'+$/g, "")).filter(Boolean)
  .flatMap(w => (CONTR[w] || SAME[w] || w).split(" "))
  .flatMap(w => /^\d+$/.test(w) ? numWords(w) : [w]);
// small differences still count: "nods"/"nodes", "colour"/"color", plural s
function lev(a, b) { if (Math.abs(a.length - b.length) > 1) return 2; const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; }
const sameWord = (a, b) => a === b || (a.length >= 4 && b.length >= 4 && lev(a, b) <= 1);
function drawShadow() {
  const el = $("tab-shadow");
  if (!T) { el.innerHTML = '<p class="muted">محتاج الـ transcript الأول (من تبويب Listen).</p>'; return; }
  const l = T.lines[shIdx];
  el.innerHTML = `<div class="row" style="justify-content:space-between"><span class="muted">سطر ${shIdx + 1} من ${T.lines.length}</span><label class="chk"><input type="checkbox" id="sh-auto" ${localStorage.getItem("shAuto") === "0" ? "" : "checked"}> المايك يفتح لوحده بعد السطر</label></div>
   <div class="sh-line" id="sh-line">${norm(l.text).length ? l.text.split(/\s+/).map((w, i) => `<span class="sw" data-i="${i}">${esc(w)}</span>`).join(" ") : esc(l.text)}</div>
   <div class="heard" id="heard"></div>
   <div class="row"><button class="btn dark" id="sh-play">▶ اسمع السطر</button><button class="btn red mic" id="sh-mic">🎙 قول السطر</button><button id="sh-prev">السابق</button><button id="sh-next">التالي</button><button id="sh-slow">🐢 أبطأ</button></div>
   <div id="sh-res" style="margin-top:10px"></div>
   ${SR ? "" : '<p class="fix">المايك بيشتغل في Chrome أو Edge بس. افتح التطبيق في واحد منهم.</p>'}
   <p class="muted" style="font-size:13px">اسمع السطر، وقوله بنفس الطريقة. الكلام اللي بتقوله صح بيتعلّم عليه بالأخضر وانت بتتكلم، واللي ماقلتهوش بيتعلّم بالأحمر.</p>`;
  $("sh-play").onclick = () => playLine(false);
  $("sh-slow").onclick = () => { const r = speed; player.setPlaybackRate(0.75); playLine(false, () => player.setPlaybackRate(r)); };
  $("sh-mic").onclick = () => rec ? stopMic() : startMic();
  $("sh-prev").onclick = () => { stopMic(); shIdx = Math.max(0, shIdx - 1); drawShadow(); };
  $("sh-next").onclick = () => { stopMic(); shIdx = Math.min(T.lines.length - 1, shIdx + 1); drawShadow(); };
  $("sh-auto").onchange = e => localStorage.setItem("shAuto", e.target.checked ? "1" : "0");
  if (shScores[shIdx] != null) $("sh-res").innerHTML = `<span class="muted">آخر درجة: ${shScores[shIdx]}%</span>`;
  el.insertAdjacentHTML("beforeend", '<div id="sh-hist"></div>'); drawShadowHistory();
}
function playLine(_, after) {
  const l = T.lines[shIdx];
  playSeg(l.s, l.e, () => { after && after(); if ($("sh-auto") && $("sh-auto").checked && SR) startMic(); });
}
function markWords(heard) {
  const target = norm(T.lines[shIdx].text); const h = norm(heard);
  // align spoken words to the line in order (LCS)
  const m = target.length, n = h.length, dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) dp[i][j] = sameWord(target[i], h[j]) ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const ok = new Set(); let i = 0, j = 0;
  while (i < m && j < n) { if (sameWord(target[i], h[j]) && dp[i][j] === dp[i + 1][j + 1] + 1) { ok.add(i); i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) i++; else j++; }
  // map normalized index to displayed span index (skip tokens that normalize to nothing)
  const spans = [...document.querySelectorAll("#sh-line .sw")]; let k = 0;
  spans.forEach(s => { const parts = norm(s.textContent); if (!parts.length) return; const hit = parts.every((_, q) => ok.has(k + q)); s.classList.toggle("ok", hit); s.dataset.k = k; k += parts.length; });
  return m ? Math.round(ok.size * 100 / m) : 0;
}
async function startMic() {
  if (!SR) return micMsg($("sh-res"), "browser");
  stopMic(); try { player.pauseVideo(); } catch {}
  const stream = await ensureMic($("sh-res")); if (!stream) return;
  const voice = voiceRecorder(stream), lineNow = shIdx;
  const endStream = () => { if (stream !== "ok") stream.getTracks().forEach(t => t.stop()); };
  const r = rec = new SR(); rec.lang = "en-US"; rec.interimResults = true; rec.continuous = true; rec.maxAlternatives = 1;
  let finalText = "", lastAll = "";
  const nWords = norm(T.lines[shIdx].text).length;
  const stopMe = () => { try { r.stop(); } catch {} };
  let silence = null; const quiet = ms => { clearTimeout(silence); silence = setTimeout(stopMe, ms); };
  const hardStop = setTimeout(stopMe, Math.max(8000, nWords * 900 + 4000));
  quiet(7000); // nothing said in 7 s → stop
  rec.onresult = e => { let fin = "", interim = ""; for (let i = 0; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) fin += " " + t; else interim += " " + t; }
    finalText = fin; lastAll = (fin + " " + interim).trim(); $("heard").textContent = "سمعتك بتقول: " + lastAll;
    const sc = markWords(lastAll); quiet(sc >= 100 ? 600 : 2200); };
  rec.onerror = e => { if (!srError(e, $("sh-res")) && e.error !== "no-speech" && e.error !== "aborted") toast("مشكلة في المايك: " + e.error); };
  rec.onend = () => { clearTimeout(silence); clearTimeout(hardStop);
    (voice ? voice.stop() : Promise.resolve(null)).then(rv => { endStream(); const url = rv && rv.url;
      if (rv && (finalText.trim() || lastAll)) keepVoice(rv, { kind: "shadow", v: curV, title: lessonTitle(curV), q: T.lines[lineNow].text, text: (finalText.trim() || lastAll).trim(), score: shScores[lineNow] ?? null, t: T.lines[lineNow].s });
      if (!url || shIdx !== lineNow || !$("sh-voice")) return;
      $("sh-voice").innerHTML = `<div class="myvoice"><b>🎧 صوتك انت:</b><audio controls preload="auto" src="${url}" id="sh-audio"></audio><button id="sh-cmp">🔁 الأصل وبعده صوتك</button></div>`;
      fixDuration($("sh-audio"));
      $("sh-cmp").onclick = () => { const l = T.lines[lineNow]; playSeg(l.s, l.e, () => { const a = $("sh-audio"); if (a) { a.currentTime = 0; a.play().catch(() => {}); } }); };
    });
    if (rec !== r) return; const b = $("sh-mic"); if (b) { b.classList.remove("on"); b.textContent = "🎙 قول السطر"; } const heard = (finalText.trim() || lastAll).trim(); rec = null; if (!heard) { $("heard").textContent = "مسمعتش حاجة. دوس 🎙 وقول السطر بصوت عالي."; return; }
    const sc = markWords(heard); document.querySelectorAll("#sh-line .sw").forEach(s => { if (!s.classList.contains("ok") && norm(s.textContent).length) s.classList.add("miss"); });
    shScores[shIdx] = sc; $("sh-res").innerHTML = `<span class="score">${sc}%</span> <span>${sc >= 85 ? "ممتاز! روح للي بعده." : sc >= 60 ? "كويس، جرّب تاني وركّز على الأحمر." : "اسمعه تاني بالبطيء وجرّب."}</span><div id="sh-voice"></div>`;
    const good = Object.values(shScores).filter(x => x >= 70).length; if (good >= 3) step(curV, "shadow"); };
  try { rec.start(); const b = $("sh-mic"); b.classList.add("on"); b.textContent = "■ خلصت"; $("heard").textContent = "بسمعك…"; document.querySelectorAll("#sh-line .sw").forEach(s => s.classList.remove("ok", "miss")); }
  catch (e) { rec = null; toast("مقدرتش أفتح المايك"); }
}
function stopMic() { if (rec) { try { rec.stop(); } catch {} } }



/* ---------- microphone: permission, clear errors, level meter ---------- */
const MIC_HELP = {
  denied: "المتصفح مانع المايك. دوس على علامة 🔒 (أو ⓘ) جنب اللينك فوق ← Microphone ← Allow، وبعدين اعمل Refresh للصفحة.",
  nomic: "مفيش مايك متوصل بالجهاز. وصّل سماعة بمايك أو اتأكد إن المايك شغال من إعدادات الجهاز.",
  network: "التعرّف على الكلام في Chrome محتاج نت (الصوت بيتبعت لجوجل). اتأكد إن النت شغال وجرّب تاني.",
  browser: "المايك بيشتغل في Chrome أو Edge بس. افتح الموقع في واحد منهم.",
  busy: "المايك مستخدم في برنامج تاني (زي Zoom أو Teams). اقفله وجرّب تاني."
};
const micMsg = (el, k) => { const t = MIC_HELP[k] || k; if (el) el.innerHTML = `<div class="mic-help">🎙 ${esc(t)}</div>`; toast(t, 7000); };
// ask for the mic once (shows Chrome's Allow prompt), and give back the stream for the level meter
async function ensureMic(out) {
  if (!SR) { micMsg(out, "browser"); return null; }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return "ok";
  try { return await navigator.mediaDevices.getUserMedia({ audio: true }); }
  catch (e) {
    const n = e && e.name;
    micMsg(out, n === "NotAllowedError" || n === "SecurityError" ? "denied" : n === "NotFoundError" || n === "OverconstrainedError" ? "nomic" : n === "NotReadableError" ? "busy" : "denied");
    return null;
  }
}
function levelMeter(stream, bar) {
  if (!stream || stream === "ok" || !bar) return () => {};
  try {
    const ac = new (window.AudioContext || window.webkitAudioContext)(); const an = ac.createAnalyser(); an.fftSize = 512;
    ac.createMediaStreamSource(stream).connect(an); const d = new Uint8Array(an.fftSize); let raf;
    const tick = () => { an.getByteTimeDomainData(d); let m = 0; for (const v of d) m = Math.max(m, Math.abs(v - 128)); bar.style.width = Math.min(100, m * 1.6) + "%"; raf = requestAnimationFrame(tick); };
    tick();
    return () => { cancelAnimationFrame(raf); try { ac.close(); } catch {} stream.getTracks().forEach(t => t.stop()); bar.style.width = "0"; };
  } catch { return () => { try { stream.getTracks().forEach(t => t.stop()); } catch {} }; }
}
// record your own voice from the mic stream, so you can listen to it after
function voiceRecorder(stream) {
  if (!stream || stream === "ok" || !window.MediaRecorder) return null;
  try {
    const type = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"].find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || "";
    const mr = new MediaRecorder(stream, type ? { mimeType: type } : undefined), parts = [];
    mr.ondataavailable = e => { if (e.data && e.data.size) parts.push(e.data); };
    mr.start();
    const done = () => { if (!parts.length) return null; const blob = new Blob(parts, { type: mr.mimeType || "audio/webm" }); return { blob, url: URL.createObjectURL(blob) }; };
    return { stop: () => new Promise(ok => { if (mr.state === "inactive") return ok(done());
      mr.onstop = () => ok(done()); try { mr.stop(); } catch { ok(null); } }) };
  } catch { return null; }
}
/* ---------- saved recordings (IndexedDB, on this device) ---------- */
const VDB = (() => {
  let dbp = null;
  const open = () => dbp || (dbp = new Promise((ok, bad) => { if (!window.indexedDB) return bad(new Error("no idb"));
    const r = indexedDB.open("english-daily-voice", 1);
    r.onupgradeneeded = () => { const st = r.result.createObjectStore("rec", { keyPath: "id", autoIncrement: true }); st.createIndex("v", "v"); };
    r.onsuccess = () => ok(r.result); r.onerror = () => bad(r.error); }));
  const tx = async (mode, fn) => { const db = await open(); return new Promise((ok, bad) => { const t = db.transaction("rec", mode), st = t.objectStore("rec"); const out = fn(st); t.oncomplete = () => ok(out && out.result !== undefined ? out.result : out); t.onerror = () => bad(t.error); }); };
  return {
    add: rec => tx("readwrite", st => st.add(rec)),
    all: () => tx("readonly", st => st.getAll()),
    del: id => tx("readwrite", st => st.delete(id)),
    clear: () => tx("readwrite", st => st.clear())
  };
})();
const lessonTitle = v => (PREP && PREP.title && curV === v ? PREP.title : (findVideo(v) || {}).title) || v || "";
function keepVoice(rec, meta) {
  if (!rec || !rec.blob) return;
  const d = new Date();
  VDB.add({ ...meta, blob: rec.blob, type: rec.blob.type, size: rec.blob.size, at: d.toISOString(), day: today(), time: String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0") })
    .then(() => { if (meta.kind === "speak") drawSpeakHistory(); else if (meta.kind === "shadow") drawShadowHistory(); else if (meta.kind === "interview") drawIvHistory(meta.q); })
    .catch(() => toast("مقدرتش أحفظ التسجيل على الجهاز ده"));
}
// a delete button that asks once: first click "متأكد؟", second click deletes
function confirmBtn(b, fn) { if (b.dataset.sure) { fn(); return; } b.dataset.sure = 1; const old = b.textContent; b.textContent = "متأكد؟ دوس تاني"; b.classList.add("sure"); setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = old; b.classList.remove("sure"); } }, 3000); }

// Chrome's recorded webm has no length until played: seek far to make it show the real length
function fixDuration(a) { if (!a) return; a.addEventListener("loadedmetadata", () => { if (a.duration === Infinity || isNaN(a.duration)) { a.currentTime = 1e101; a.addEventListener("timeupdate", function f() { a.removeEventListener("timeupdate", f); a.currentTime = 0; }); } }, { once: true }); }
const srError = (e, out) => { const k = e.error; if (k === "not-allowed" || k === "service-not-allowed") { micMsg(out, "denied"); return true; } if (k === "audio-capture") { micMsg(out, "nomic"); return true; } if (k === "network") { micMsg(out, "network"); return true; } return false; };

/* ---------- speaking: answer a question with your voice ---------- */
// One recorder for the Speaking tab and the interview page. It keeps listening through short pauses.
let ANS = null;
function stopAnswer() { if (ANS) { ANS.want = false; try { ANS.rec.stop(); } catch {} } }
function recorder(box, opts) {
  // opts: { q, words: [], key, onSave(text, sec) }
  box.innerHTML = `<div class="rec">
      <button class="mic-big" type="button"><span class="dot"></span><b>اضغط واتكلم</b></button>
      <div class="rec-info"><span class="rec-time en">0:00</span><span class="muted rec-hint">قول ٣–٥ جمل. مفيش مشكلة لو غلطت.</span><span class="meter" title="لو الشريط ده بيتحرك وانت بتتكلم، يبقى المايك شغال"><i></i></span></div>
    </div>
    <div class="heard en rec-live"></div>
    <div class="rec-res"></div>`;
  const btn = box.querySelector(".mic-big"), live = box.querySelector(".rec-live"), res = box.querySelector(".rec-res"), time = box.querySelector(".rec-time");
  btn.onclick = () => ANS && ANS.box === box ? stopAnswer() : start();
  async function start() {
    stopMic(); stopAnswer(); try { player && player.pauseVideo && player.pauseVideo(); } catch {}
    res.innerHTML = ""; live.textContent = "بيفتح المايك…";
    const stream = await ensureMic(res); if (!stream) { live.textContent = ""; return; }
    const st = { box, want: true, text: "", interim: "", t0: Date.now(), timer: null, rec: null, restarts: 0, failed: false };
    st.voice = voiceRecorder(stream);
    st.stopMeter = levelMeter(stream, box.querySelector(".meter i"));
    ANS = st; res.innerHTML = ""; live.textContent = "بسمعك…";
    btn.classList.add("on"); btn.querySelector("b").textContent = "خلصت ■";
    st.timer = setInterval(() => { const s = (Date.now() - st.t0) / 1000; time.textContent = fmt(s); if (s > 120) stopAnswer(); }, 250);
    const run = () => {
      const r = new SR(); st.rec = r; r.lang = "en-US"; r.interimResults = true; r.continuous = true;
      let base = st.text;
      r.onresult = e => { let fin = "", int = ""; for (let i = 0; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) fin += " " + t; else int += " " + t; }
        st.text = (base + " " + fin).replace(/\s+/g, " ").trim(); st.interim = int.trim(); live.textContent = (st.text + " " + st.interim).trim() || "بسمعك…"; };
      r.onerror = e => { if (srError(e, res)) { st.want = false; st.failed = true; } };
      r.onend = () => { if (st.interim) { st.text = (st.text + " " + st.interim).trim(); st.interim = ""; }
        if (st.want && ANS === st && st.restarts++ < 60) { setTimeout(() => { if (st.want && ANS === st) { try { run(); } catch { finish(st); } } else finish(st); }, 120); return; } finish(st); };
      try { r.start(); } catch { finish(st); }
    };
    run();
  }
  function finish(st) {
    if (st.done) return; st.done = true;
    clearInterval(st.timer); if (ANS === st) ANS = null;
    const voiceP = st.voice ? st.voice.stop() : Promise.resolve(null);
    voiceP.then(() => st.stopMeter && st.stopMeter());
    btn.classList.remove("on"); btn.querySelector("b").textContent = "اضغط واتكلم";
    const text = st.text.trim(), sec = Math.round((Date.now() - st.t0) / 1000);
    if (!text) { live.textContent = st.failed ? "" : "مسمعتش حاجة. اتكلم بصوت أعلى وقرّب من المايك (لو الشريط الأحمر مكانش بيتحرك، المايك مش واصل له صوت)."; return; }
    live.textContent = "";
    const n = text.split(/\s+/).length, wpm = Math.round(n / Math.max(1, sec) * 60);
    const used = (opts.words || []).filter(w => norm(w).every(p => norm(text).includes(p)));
    res.innerHTML = `<div class="ans"><div class="ans-text en">${esc(text)}</div>
      <div class="ans-stats"><span><b>${n}</b> كلمة</span><span><b>${fmt(sec)}</b></span><span><b>${wpm}</b> كلمة/دقيقة</span>${(opts.words || []).length ? `<span><b>${used.length}/${opts.words.length}</b> من كلماتك</span>` : ""}</div>
      <p class="muted">${n < 12 ? "حلو إنك بدأت! جرّب تقول جملتين كمان." : n < 35 ? "كويس جدًا! المرة الجاية زوّد تفاصيل: إمتى؟ فين؟ ليه؟" : "ممتاز! كلام كتير ومتوصّل 👏"}</p>
      <div class="ans-audio"></div>
      <div class="row"><button class="again">↺ سجّل تاني</button><button class="hear">🔊 اسمعه بنطق صح</button><button class="btn red fixit">${AI === "free" ? "انسخ لـ Claude يصحّح" : "صحّح"}</button></div><div class="ans-fix"></div></div>`;
    voiceP.then(r => { const a = res.querySelector(".ans-audio"); if (a && r) { a.innerHTML = `<div class="myvoice"><b>🎧 صوتك انت:</b><audio controls preload="auto" src="${r.url}"></audio><span class="muted" style="font-size:13px">✓ اتحفظ تحت</span></div>`; fixDuration(a.querySelector("audio")); }
      keepVoice(r, { kind: opts.kind || "speak", v: opts.v === undefined ? curV : opts.v, title: opts.title || lessonTitle(curV), q: opts.q, text, sec }); });
    res.querySelector(".again").onclick = start;
    res.querySelector(".hear").onclick = () => speak(text, 0.9);
    res.querySelector(".fixit").onclick = async () => {
      if (AI === "free") {
        const msg = "صحّحلي الكلام ده. أنا قلته بصوتي (المايك كتبه، فممكن يكون فيه كلمات متسمعتش صح).\nالسؤال: " + opts.q + "\n\nاللي قلته:\n" + text + "\n\nعايز: ١) كلامي مصحّح. ٢) كل غلطة في سطر: ❌ الغلط → ✅ الصح: ليه، بالمصري. ٣) نسخة أحسن وأطبيعية بنفس مستوايا.";
        return navigator.clipboard.writeText(msg).then(() => toast("اتنسخت! الصقها في شات Claude")).catch(() => window.prompt("انسخ:", msg));
      }
      const fx = res.querySelector(".ans-fix"); fx.innerHTML = '<p class="muted">بيصحّح…</p>';
      try { fx.innerHTML = writeFixHTML(await api("/api/ai", { task: "writing", prompt: opts.q, text, words: opts.words || [], level: "A2" })); } catch (e) { fx.innerHTML = `<p>${esc(e.message)}</p>`; }
    };
    opts.onSave && opts.onSave(text, sec);
  }
}
function speakPrompts() {
  const list = (PREP && PREP.speaking || []).map(x => typeof x === "string" ? { q: x } : x);
  list.push({ q: "What is this video about? Tell me in 3 or 4 sentences.", ar: "الفيديو بيتكلم عن إيه؟ قول ٣ أو ٤ جمل." });
  (PREP && PREP.writing || []).forEach(x => list.push(typeof x === "string" ? { q: x } : x));
  const pastHeavy = tenses && (tenses.tenses || [])[0] && /Past/.test(tenses.tenses[0].name);
  list.push(pastHeavy ? { q: "Tell me about something that happened to you last week.", ar: "احكي عن حاجة حصلتلك الأسبوع اللي فات (بالماضي)." } : { q: "Tell me about your normal day at work.", ar: "احكي عن يوم شغلك العادي (بالمضارع)." });
  list.push({ q: "What did you learn from this video? Would you tell a friend about it? Why?", ar: "اتعلمت إيه من الفيديو؟ تنصح صاحبك بيه؟ ليه؟" });
  return list;
}
let spIdx = 0;
function drawSpeak() {
  const el = $("tab-speak"); if (!el) return;
  const list = speakPrompts(); spIdx = Math.min(spIdx, list.length - 1); const it = list[spIdx];
  const words = (picked.length ? picked : (PREP && PREP.words || []).map(w => w.word)).slice(0, 5);
  const st = steps(curV || "x"); const hist = (st.speaking || []).slice().reverse();
  el.innerHTML = `<div class="card speak">
      <div class="row" style="justify-content:space-between"><span class="muted">سؤال ${spIdx + 1} من ${list.length}</span><div class="row"><button id="sp-prev">السابق</button><button id="sp-next">سؤال تاني</button></div></div>
      <h3 class="en sp-q">${esc(it.q)}</h3>${it.ar ? `<div class="ar">${esc(it.ar)}</div>` : ""}
      <div class="row" style="margin-top:8px"><button id="sp-hear">🔊 اسمع السؤال</button><button id="sp-slow">🐢 بالبطيء</button>${it.model ? '<button id="sp-model">💡 إجابة مثال</button>' : ""}</div>
      ${it.model ? `<div class="fix en hide" id="sp-model-box">${esc(it.model)}</div>` : ""}
      ${words.length ? `<div class="muted" style="margin-top:10px">حاول تستخدم:</div><div class="picked">${words.map(w => `<span class="wchip">${esc(w)}</span>`).join("")}</div>` : ""}
      <div id="sp-rec"></div></div>
    <div id="sp-hist"></div>`;
  $("sp-prev").onclick = () => { stopAnswer(); spIdx = (spIdx - 1 + list.length) % list.length; drawSpeak(); };
  $("sp-next").onclick = () => { stopAnswer(); spIdx = (spIdx + 1) % list.length; drawSpeak(); };
  $("sp-hear").onclick = () => speak(it.q, 0.95); $("sp-slow").onclick = () => speak(it.q, 0.65);
  if ($("sp-model")) $("sp-model").onclick = () => $("sp-model-box").classList.toggle("hide");
  drawSpeakHistory();
  recorder($("sp-rec"), { q: it.q, words, onSave: (text, sec) => {
    if (!curV) return; const s = steps(curV); s.speaking = (s.speaking || []).concat({ q: it.q, text, sec, at: today() }).slice(-20); save();
    if (text.split(/\s+/).length >= 8) step(curV, "speak");
  } });
}

let URLS = []; const freeURLs = () => { URLS.forEach(u => URL.revokeObjectURL(u)); URLS = []; };
const audioOf = r => { const u = URL.createObjectURL(r.blob); URLS.push(u); return `<audio controls preload="metadata" src="${u}"></audio>`; };
const KINDV = { speak: "Speaking", interview: "Interview", shadow: "Shadowing" };
function voiceCard(r, withTitle) {
  return `<div class="vrec" data-id="${r.id}"><div class="vtop"><span class="kind k-${esc(r.kind)}">${KINDV[r.kind] || ""}</span>${r.score != null ? `<span class="vscore">${r.score}%</span>` : ""}<span class="muted">${esc(r.day)} · ${esc(r.time || "")}${r.sec ? " · " + fmt(r.sec) : ""}</span><button class="vdel" title="امسح">🗑</button></div>
    ${withTitle ? `<div class="vtitle">${r.v ? `<a href="#v-${esc(r.v)}">${esc(r.title || r.v)}</a>` : esc(r.title || "")}</div>` : ""}
    ${r.q ? `<div class="vq en">${esc(r.q)}</div>` : ""}${r.text ? `<div class="vtext en">🗣 ${esc(r.text)}</div>` : ""}${audioOf(r)}</div>`;
}
function bindVoiceCards(el, after) {
  el.querySelectorAll(".vrec audio").forEach(fixDuration);
  el.onclick = e => { const b = e.target.closest(".vdel"); if (!b) return; const id = +b.closest(".vrec").dataset.id;
    confirmBtn(b, () => VDB.del(id).then(() => { toast("التسجيل اتمسح"); after(); })); };
}
// saved recordings shown right where they were made (speaking tab, shadowing line, interview question)
async function drawRecList(el, title, test) {
  if (!el) return; let list = [];
  try { list = (await VDB.all()).filter(test).reverse(); } catch {}
  if (!el.isConnected) return;
  const showAll = el.dataset.all === "1", items = showAll ? list : list.slice(0, 5);
  el.innerHTML = list.length ? `<div class="recs"><div class="row" style="justify-content:space-between"><b>🎧 ${esc(title)} (${list.length})</b>${list.length > 1 ? '<button class="vdel-all">🗑 امسحهم كلهم</button>' : ""}</div>
    ${items.map(r => voiceCard(r, false)).join("")}${list.length > 5 ? `<button class="vmore">${showAll ? "أقل" : "اعرض الكل (" + list.length + ")"}</button>` : ""}</div>` : "";
  const redraw = () => drawRecList(el, title, test);
  bindVoiceCards(el, redraw);
  const all = el.querySelector(".vdel-all"); if (all) all.onclick = e => { e.stopPropagation(); confirmBtn(all, () => Promise.all(list.map(r => VDB.del(r.id))).then(() => { toast("اتمسحوا"); redraw(); })); };
  const more = el.querySelector(".vmore"); if (more) more.onclick = e => { e.stopPropagation(); el.dataset.all = showAll ? "0" : "1"; redraw(); };
}
// "your past answers" in the Speaking tab: recordings with audio, plus older answers saved as text only
async function drawSpeakHistory() {
  const el = $("sp-hist"); if (!el || !curV) return; let recs = [];
  try { recs = (await VDB.all()).filter(r => r.kind === "speak" && r.v === curV); } catch {}
  if (!el.isConnected) return;
  const st = steps(curV), texts = new Set(recs.map(r => r.text));
  const old = (st.speaking || []).map((h, i) => ({ ...h, i })).filter(h => !texts.has(h.text));
  const items = recs.map(r => ({ r, at: r.at })).concat(old.map(h => ({ h, at: h.at || "" }))).sort((a, b) => String(b.at).localeCompare(String(a.at)));
  if (!items.length) { el.innerHTML = ""; return; }
  const showAll = el.dataset.all === "1", shown = showAll ? items : items.slice(0, 6);
  el.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between"><b>إجاباتك اللي فاتت (${items.length})</b>${items.length > 1 ? '<button class="vdel-all">🗑 امسحهم كلهم</button>' : ""}</div>
    ${shown.map(x => x.r ? voiceCard(x.r, false) : `<div class="vrec" data-old="${x.h.i}"><div class="vtop"><span class="kind k-speak">Speaking</span><span class="muted">${esc(x.h.at || "")}${x.h.sec ? " · " + fmt(x.h.sec) : ""} · من غير صوت (اتسجلت قبل التحديث)</span><button class="vdel" title="امسح">🗑</button></div>${x.h.q ? `<div class="vq en">${esc(x.h.q)}</div>` : ""}<div class="vtext en">🗣 ${esc(x.h.text)}</div></div>`).join("")}
    ${items.length > 6 ? `<button class="vmore">${showAll ? "أقل" : "اعرض الكل (" + items.length + ")"}</button>` : ""}</div>`;
  el.querySelectorAll(".vrec audio").forEach(fixDuration);
  const dropOld = idx => { st.speaking = (st.speaking || []).filter((_, k) => !idx.includes(k)); save(); };
  el.onclick = e => {
    const b = e.target.closest("button"); if (!b) return; e.stopPropagation();
    if (b.classList.contains("vmore")) { el.dataset.all = showAll ? "0" : "1"; drawSpeakHistory(); return; }
    if (b.classList.contains("vdel-all")) { confirmBtn(b, () => { dropOld(old.map(h => h.i)); st.speaking = (st.speaking || []).filter(h => !texts.has(h.text)); save(); Promise.all(recs.map(r => VDB.del(r.id))).then(() => { toast("اتمسحوا"); drawSpeakHistory(); }); }); return; }
    if (b.classList.contains("vdel")) { const card = b.closest(".vrec");
      confirmBtn(b, () => { if (card.dataset.old != null) { dropOld([+card.dataset.old]); toast("اتمسحت"); drawSpeakHistory(); }
        else { const id = +card.dataset.id, r = recs.find(x => x.id === id); if (r) { st.speaking = (st.speaking || []).filter(h => h.text !== r.text); save(); } VDB.del(id).then(() => { toast("التسجيل اتمسح"); drawSpeakHistory(); }); } }); }
  };
}
/* ---------- job interview page ---------- */
function drawIvHistory(qText) {
  const D = window.ED_INTERVIEW; const q = D && D.questions.find(x => x.q === qText); if (!q) return;
  const d = $("iv-list") && $("iv-list").querySelector(`details[data-id="${q.id}"]`); if (!d) return;
  drawRecList(d.querySelector(".iv-hist"), "إجاباتك اللي فاتت", r => r.kind === "interview" && r.q === qText);
}
function drawIvProg() {
  const D = window.ED_INTERVIEW, done = D.questions.filter(q => P.interview[q.id]).length, pct = Math.round(done * 100 / D.questions.length);
  $("iv-prog").innerHTML = `<div class="prog-top"><b>اتدربت على ${done} من ${D.questions.length} سؤال</b><span>${pct}%</span></div><div class="prog-bar"><i style="width:${pct}%"></i></div>`;
}
function markIv(d, ok) {
  d.classList.toggle("ok", ok); const i = [...d.parentNode.children].indexOf(d);
  d.querySelector(".iv-n").textContent = ok ? "✓" : i + 1;
  const b = d.querySelector(".iv-done"); b.classList.toggle("red", !ok); b.textContent = ok ? "✓ اتدربت عليه · رجّعه" : "✓ اتدربت على السؤال ده";
  drawIvProg();
}
function drawInterview() {
  const D = window.ED_INTERVIEW; if (!D) return;
  P.interview = P.interview || {};
  drawIvProg();
  $("iv-star").innerHTML = `<b>${esc(D.star.title)}</b><div class="star-grid">${D.star.steps.map(([l, en, ar]) => `<div><span class="sl">${l}</span><b class="en">${en}</b><span>${esc(ar)}</span></div>`).join("")}</div>`;
  $("iv-list").innerHTML = D.questions.map((q, i) => { const ok = P.interview[q.id];
    let model = esc(q.model); (q.phrases || []).forEach(p => { const e = esc(p); model = model.replace(e, `<mark>${e}</mark>`); });
    return `<details class="iv${ok ? " ok" : ""}" data-id="${esc(q.id)}"><summary><span class="iv-n">${ok ? "✓" : i + 1}</span><span class="iv-q"><b class="en">${esc(q.q)}</b><span class="muted">${esc(q.ar)}</span></span></summary>
      <div class="iv-body">
        <div class="fix">💡 ${esc(q.tip)}</div>
        <div class="row"><button data-say="${esc(q.q)}">🔊 اسمع السؤال</button></div>
        <h4>إجابة نموذجية ${q.story ? '<small class="muted">· القصة دي مثال: احكي موقف حقيقي حصلك</small>' : ""}</h4>
        <div class="model en">${model}</div>
        <div class="row"><button data-say="${esc(q.model)}">🔊 اسمع الإجابة</button><button data-slow="${esc(q.model)}">🐢 بالبطيء</button></div>
        ${(q.phrases || []).length ? `<div class="muted" style="margin-top:8px">عبارات احفظها:</div><div class="picked">${q.phrases.map(p => `<span class="wchip">${esc(p)}</span>${starBtn(p, "من إجابة: " + q.ar, "chunk", q.model)}`).join("")}</div>` : ""}
        <h4>جاوب انت بصوتك</h4><div class="iv-rec"></div><div class="iv-hist"></div>
        <button class="btn ${ok ? "" : "red"} iv-done">${ok ? "✓ اتدربت عليه · رجّعه" : "✓ اتدربت على السؤال ده"}</button>
      </div></details>`; }).join("");
  $("iv-list").querySelectorAll("details").forEach(d => d.addEventListener("toggle", () => {
    if (!d.open) { stopAnswer(); return; }
    const q = D.questions.find(x => x.id === d.dataset.id); const box = d.querySelector(".iv-rec");
    drawIvHistory(q.q);
    if (!box.dataset.ready) { box.dataset.ready = 1; recorder(box, { q: q.q, words: q.phrases || [], kind: "interview", v: "", title: "💼 الإنترفيو", onSave: () => { if (!P.interview[q.id]) { P.interview[q.id] = today(); markDay(); save(); markIv(d, true); } } }); }
  }));
  $("iv-list").onclick = e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.say) speak(b.dataset.say, 0.92); else if (b.dataset.slow) speak(b.dataset.slow, 0.65);
    else if (b.classList.contains("iv-done")) { const d = b.closest("details"), id = d.dataset.id; if (P.interview[id]) delete P.interview[id]; else { P.interview[id] = today(); markDay(); } save(); markIv(d, !!P.interview[id]); }
  };
}

/* ---------- words page: list + review cards ---------- */
const KIND = { word: "كلمة", chunk: "Chunk", sound: "نطق" };
const GAPS = [0, 1, 3, 7, 14, 30]; // days until the next review, by box
let wFilter = "all", wQuery = "", RQ = [], rIdx = 0;
const dueList = () => P.words.filter(w => !w.due || w.due <= today());
function drawWords() {
  P.words.forEach(w => { w.kind = w.kind || "word"; w.box = w.box || 0; });
  const counts = { all: P.words.length, word: 0, chunk: 0, sound: 0 }; P.words.forEach(w => counts[w.kind] = (counts[w.kind] || 0) + 1);
  $("w-stats").innerHTML = `<div><b>${P.words.length}</b><span>محفوظين</span></div><div><b>${dueList().length}</b><span>للمراجعة النهارده</span></div><div><b>${P.words.filter(w => w.box >= 3).length}</b><span>حافظهم كويس</span></div>`;
  $("w-filters").innerHTML = [["all", "الكل"], ["word", "كلمات"], ["chunk", "Chunks"], ["sound", "نطق"]].map(([k, n]) => `<button class="${wFilter === k ? "on" : ""}" data-f="${k}">${n} <small>${counts[k] || 0}</small></button>`).join("");
  $("w-review").textContent = "🃏 راجع (" + dueList().length + ")"; $("w-review").disabled = !P.words.length;
  const q = wQuery.toLowerCase();
  const list = P.words.map((w, i) => ({ w, i })).filter(({ w }) => (wFilter === "all" || w.kind === wFilter) && (!q || (w.word + " " + (w.ar || "") + " " + (w.ex || "") + " " + (w.sentence || "")).toLowerCase().includes(q))).reverse();
  $("wlist").innerHTML = list.length ? list.map(({ w, i }) => `<div class="wcard k-${esc(w.kind)}" style="--i:${Math.min(list.indexOf(list.find(x => x.i === i)), 20)}">
      <div class="wtop"><span class="kind">${KIND[w.kind] || ""}</span><span class="boxes" title="قد إيه حافظها">${GAPS.slice(1).map((_, b) => `<i class="${w.box > b ? "on" : ""}"></i>`).join("")}</span></div>
      <h3 class="en">${esc(w.word)} <button class="say" data-sayw="${esc(w.word)}" title="اسمع">🔊</button></h3>
      ${w.ar ? `<div class="ar">${esc(w.ar)}</div>` : ""}
      ${w.ex ? `<div class="ex en">“${esc(String(w.ex).replace(/^["“\s]+|["”\s]+$/g, ""))}”</div>` : ""}
      ${w.sentence ? `<div class="mine en">✎ ${esc(w.fix?.correct || w.sentence)}</div>` : ""}
      <div class="wfoot"><span class="muted">${esc(w.at || "")}</span>${w.v ? `<a href="#v-${esc(w.v)}">▶ الفيديو</a>` : ""}<button class="del" data-del="${i}" title="امسح">✕</button></div></div>`).join("")
    : `<div class="empty"><b>${P.words.length ? "مفيش نتيجة" : "لسه مفيش كلمات محفوظة"}</b><p class="muted">${P.words.length ? "جرّب كلمة تانية." : "في أي درس، دوس «☆ احفظ» جنب أي كلمة أو chunk أو نطق، وهتلاقيها هنا."}</p></div>`;
  $("wlist").onclick = e => {
    const d = e.target.closest("[data-del]"); if (d) { P.words.splice(+d.dataset.del, 1); save(); drawWords(); return; }
    const sp = e.target.closest("[data-sayw]"); if (sp) speak(sp.dataset.sayw, 0.9);
  };
  $("w-filters").onclick = e => { const b = e.target.closest("[data-f]"); if (b) { wFilter = b.dataset.f; drawWords(); } };
  $("w-search").oninput = e => { wQuery = e.target.value; drawWords(); $("w-search").focus(); };
  $("w-review").onclick = startReview;
}
function startReview() {
  RQ = dueList(); if (!RQ.length) RQ = P.words.slice().sort((a, b) => (a.box || 0) - (b.box || 0)).slice(0, 10);
  RQ = RQ.sort(() => Math.random() - 0.5); rIdx = 0; $("review").classList.remove("hide"); drawCard();
}
function drawCard() {
  const w = RQ[rIdx];
  if (!w) { $("review").innerHTML = `<div class="rv-card done"><h2>خلصت المراجعة 🎉</h2><p>راجعت ${RQ.length} ${RQ.length > 10 ? "كلمة" : "كلمات"}.</p><button class="btn red" id="rv-close">تمام</button></div>`; $("rv-close").onclick = () => { $("review").classList.add("hide"); drawWords(); }; confetti(); return; }
  $("review").innerHTML = `<div class="rv-head"><span>${rIdx + 1} / ${RQ.length}</span><button id="rv-x" title="اقفل">✕</button></div><div class="rv-bar"><i style="width:${rIdx * 100 / RQ.length}%"></i></div>
    <div class="rv-card" id="rv-card" tabindex="0"><div class="front"><span class="kind">${KIND[w.kind] || ""}</span><h2 class="en">${esc(w.word)}</h2><p class="muted">فاكر معناها؟ دوس عشان تشوف</p></div>
      <div class="back"><h2 class="en">${esc(w.word)}</h2>${w.ar ? `<div class="ar">${esc(w.ar)}</div>` : ""}${w.ex ? `<div class="ex en">“${esc(String(w.ex).replace(/^["“\s]+|["”\s]+$/g, ""))}”</div>` : ""}${w.sentence ? `<div class="mine en">✎ ${esc(w.fix?.correct || w.sentence)}</div>` : ""}</div></div>
    <div class="row rv-btns"><button data-sayw="${esc(w.word)}">🔊 اسمع</button><button class="btn" id="rv-no">😕 لسه</button><button class="btn red" id="rv-yes">🙂 عرفتها</button></div>`;
  const card = $("rv-card"); const flip = () => card.classList.toggle("flip");
  card.onclick = flip; card.onkeydown = e => { if (e.code === "Space" || e.key === "Enter") { e.preventDefault(); flip(); } };
  const grade = ok => { w.box = ok ? Math.min(GAPS.length - 1, (w.box || 0) + 1) : 0; w.due = addDays(today(), GAPS[w.box]); save(); rIdx++; drawCard(); };
  $("rv-yes").onclick = () => grade(true); $("rv-no").onclick = () => grade(false);
  $("rv-x").onclick = () => { $("review").classList.add("hide"); drawWords(); };
  $("review").querySelector("[data-sayw]").onclick = () => speak(w.word, 0.9);
  card.focus();
}

/* ---------- boot ---------- */
(async () => {
  try { P = Object.assign(P, await api("/api/progress")); } catch {}
  try { const r = await api("/api/levels"); LEVELS = r.levels; AI = r.ai;
    if (AI === "free" && !sessionStorage.getItem("edHello")) { sessionStorage.setItem("edHello", "1"); toast("كل حاجة متسجلة في المتصفح ده. من «كلماتي» تقدر تعمل نسخة احتياطية.", 5000); }
    else if (AI === "ollama") toast("شغال بـ AI محلي على جهازك (" + r.model + ")", 4000); }
  catch (e) { toast("مشكلة في تحميل البيانات: " + e.message, 8000); }
  route();
})();
})();
