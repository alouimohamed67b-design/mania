# MANIA

معرض فني ثلاثي الأبعاد للفنان Orga Lorg: قاعة دائرية في وسطها شجرة خريف، وأربعة أبواب تفتح على أربع غرف.

## كيف يعدّل الفنان الموقع؟

1. يفتح عنوان الموقع ويضيف في آخره `#studio`، أو يضغط «Artist's studio» في محطة Contact.
2. يكتب كلمة السر.
3. يختار الغرفة، ويسحب صور أعماله إليها، ويكتب العنوان والخامة والسنة.
4. يضغط **انشر**. تظهر التعديلات للزوار فورًا.

من المرسم نفسه يغيّر أسماء الغرف ونصوص المعرض والسيرة والصورة الشخصية ومعلومات التواصل وكلمة السر. الزائر العادي لا يستطيع تعديل شيء، والخادم يرفض أي محاولة بلا كلمة سر.

اللوحات الموجودة الآن رسوم مؤقتة مولّدة بالحاسوب، وعليها علامة «Temporary picture». تختفي العلامة عندما يستبدل الفنان الصورة.

## التشغيل على حاسوبك

يحتاج إلى Node.js 20 أو أحدث، ولا يحتاج إلى تثبيت أي مكتبات.

```bash
npm start
```

يطبع الخادم كلمة سر أول مرة فقط، ثم يعمل الموقع على http://localhost:8080

## النشر على Netlify (الأسهل، بلا أوامر)

ملف `netlify.toml` يضبط كل شيء، والنصوص والصور تُحفظ في Netlify Blobs فلا تضيع مع أي نشر جديد.

1. أنشئ مستودعًا خاصًا (Private) على GitHub، ثم **uploading an existing file**، واسحب **محتويات** هذا المجلد لا المجلد نفسه. يجب أن يظهر `netlify.toml` في أول صفحة المستودع.
2. في Netlify: **Add new project ← Import an existing project ← GitHub** واختر المستودع. لا تغيّر إعدادات البناء.
3. أضف متغيّرًا اسمه `STUDIO_PASSWORD` وقيمته كلمة سر طويلة: على شاشة الاستيراد، أو بعدها من **Project configuration ← Environment variables** ثم أعد النشر من صفحة **Deploys**.
4. غيّر العنوان من **Project configuration ← General ← Project details**.

لا تنشر بسحب مجلد `public` وحده: يفتح المعرض لكن المرسم لا يعمل.

### إن نسي الفنان كلمة السر

ضع كلمة سر جديدة في `STUDIO_PASSWORD`، وأضف متغيّرًا اسمه `STUDIO_RESET` قيمته `1`، ثم أعد النشر. في المرة التالية اجعله `2`، وهكذا. الأعمال لا تتأثر.

## النشر على Cloudflare Workers

تُحفظ النصوص والصور في مخزن KV. الخطة المجانية تكفي لمعرض فنان، ويعمل الموقع عليها بعنوان مجاني ينتهي بـ `workers.dev`، فشراء اسم نطاق اختياري.

```bash
npx wrangler login
```

```bash
npx wrangler kv namespace create MANIA
```

انسخ الـ `id` الذي يظهر إلى ملف `wrangler.toml` واحذف علامة `#` من أول السطر، ثم انشر الموقع وضع كلمة سر طويلة وعشوائية (16 حرفًا على الأقل)، لأن حماية كلمة السر أخف قليلًا على الخطة المجانية:

```bash
npx wrangler deploy
```

```bash
npx wrangler secret put STUDIO_PASSWORD
```

بعدها يمكن ربط اسم نطاق من لوحة Cloudflare.

## النشر على خادم عادي (VPS)

```bash
STUDIO_PASSWORD='كلمة-سر-قوية' DATA_DIR=/var/lib/mania PORT=8080 TRUST_PROXY=1 node server/node.js
```

- ضع أمامه خادم HTTPS مثل Caddy أو Nginx يمرّر `Host` و`X-Forwarded-For` و`X-Forwarded-Proto`. احذف `TRUST_PROXY=1` إن لم يكن أمامه وسيط.
- كل ما يضيفه الفنان محفوظ في `DATA_DIR`. خذ نسخة احتياطية من هذا المجلد. لا تستعمل استضافة تمسح القرص عند كل إعادة تشغيل.

## الملفات

| المكان | المحتوى |
| --- | --- |
| `public/js/hall.js`, `rooms.js`, `tree.js`, `leaves.js` | القاعة والغرف والشجرة وفيزياء الأوراق |
| `public/js/world.js` | حركة الكاميرا والتفاعل |
| `public/js/studio.js` | مرسم الفنان |
| `public/js/leafshape.js`, `public/media/logo.svg` | شعار الورقة |
| `public/content.json` | المحتوى الأول قبل تعديلات الفنان |
| `server/` | الخادم واختباراته (`npm test`) |
| `netlify.toml`, `netlify/functions/` | النشر على Netlify |

الخطوط (Grenze Gotisch وGrenze وAref Ruqaa وReadex Pro) برخصة SIL OFL، ومكتبة three.js برخصة MIT.
