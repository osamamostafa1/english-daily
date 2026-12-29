# English Daily (HTML + CSS + JS)

نفس التطبيق، من غير Node ومن غير سيرفر. كل الملفات HTML و CSS و JS بس.

## التشغيل

- **الأحسن:** افتح الفولدر في VS Code، ودوس **Go Live** (إضافة Live Server). أو من الـ terminal: `npx serve .`
- **أو:** دبل كليك على `index.html`. لو الفيديو مش بيشتغل (يوتيوب أحيانًا بيرفض الملفات المحلية)، استخدم Live Server.
- استخدم **Chrome أو Edge** عشان المايك.

## على أي جهاز (GitHub Pages)

1. اعمل repo جديد على GitHub وارفع الفولدر ده.
2. Settings ← Pages ← Branch: `main` ← Save.
3. هيطلعلك لينك `https://<username>.github.io/<repo>/`، افتحه من الموبايل أو أي جهاز. المايك بيشتغل لأنه https.

## الملفات

| الملف | فيه إيه |
|---|---|
| `index.html`، `style.css`، `app.js` | التطبيق نفسه |
| `engine.js` | شرح الكلمات (قاموس + ترجمة مجانية)، الأزمنة، الـ chunks، النطق، الـ connected speech، وقراية الـ transcript |
| `localapi.js` | بديل السيرفر: بيحفظ كل حاجة في المتصفح (localStorage) |
| `data/levels.js` | فيديوهات كل مستوى (A1 لـ C1) |
| `data/lessons.js` | الدروس اللي Claude جهّزها |
| `data/transcripts.js` | الـ transcripts اللي لصقتها قبل كده |

## مهم

- التقدّم متسجل في **المتصفح ده بس**. من صفحة «كلماتي» ← **نزّل نسخة** عشان تحافظ عليه أو تنقله لجهاز تاني، وعلى الجهاز التاني **افتح نسخة**.
- الـ transcript: الصقه في تبويب Listen (أي شكل: `[00:01:25] text` أو `1:25 text`).
- درس جديد من Claude: الصقه في «حط الدرس»، أو ضيفه في `data/lessons.js`.
