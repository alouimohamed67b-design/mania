// The artist's studio (Arabic, right to left). Everything here is typed, dropped and saved: no code.
import { el } from './main.js';
import { logoSVG } from './leafshape.js';
const css = el('link', { rel: 'stylesheet', href: 'css/studio.css' });

const ERR = { bad_key: 'المفتاح غير صحيح أو انتهت مدته.', weak_key: 'هذا المفتاح لا يستطيع الحفظ في مستودع الموقع. أنشئ مفتاحًا فيه إذن Contents: Read and write لهذا المستودع.', bad_password: 'كلمة السر غير صحيحة.', locked: 'محاولات كثيرة. انتظر ربع ساعة ثم حاول من جديد.', weak: 'كلمة السر الجديدة قصيرة. استعمل 10 أحرف على الأقل.', not_configured: 'لم تُضبط كلمة سر للموقع بعد. أضف STUDIO_PASSWORD في إعدادات الاستضافة.', too_big: 'الصورة كبيرة جدًا.', bad_type: 'هذا الملف ليس صورة JPG أو PNG أو WebP.' };
const count = n => n === 0 ? 'فارغة' : n === 1 ? 'عمل واحد' : n === 2 ? 'عملان' : n < 11 ? n + ' أعمال' : n + ' عملًا';
const why = e => ERR[e?.code] || (e?.status === 401 ? 'انتهت الجلسة. أغلق المرسم وادخل من جديد.' : 'تعذّر الاتصال. تحقّق من الإنترنت ثم أعد المحاولة.');

export function openStudio(box, store, content, { onSaved, onClose }) {
  if (!css.isConnected) document.head.append(css); let C = structuredClone(content), dirty = false, tab = 'rooms', room = 0, busy = 0;
  box.dir = 'rtl'; box.lang = 'ar'; const guard = e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } }; addEventListener('beforeunload', guard);
  const close = () => { if (dirty && !box.querySelector('.ask')) { const a = el('div', { class: 'ask', role: 'alertdialog' }, el('p', {}, 'لديك تعديلات لم تُنشر.'), el('div', {}, el('button', { class: 'go', onclick: async () => { if (await save()) done(); } }, 'انشرها ثم أغلق'), el('button', { onclick: done }, 'أغلق دون نشر'), el('button', { onclick: () => a.remove() }, 'أكمل التعديل'))); box.append(a); a.querySelector('button').focus(); return; } done(); };
  const done = () => { removeEventListener('beforeunload', guard); onClose(); };
  const say = (t, bad) => { const s = box.querySelector('.state'); if (s) { s.textContent = t; s.classList.toggle('bad', !!bad); } };
  const touch = () => { dirty = true; say('تعديلات غير منشورة'); const b = box.querySelector('.save'); if (b) b.disabled = busy > 0; };
  async function save() { if (busy) { say('انتظر حتى يكتمل رفع الصور', true); return false; } say('جارٍ النشر…'); try { await store.save(C); dirty = false; onSaved(structuredClone(C)); say(store.mode === 'github' ? 'نُشرت. تظهر للزوار بعد دقيقة أو دقيقتين.' : 'نُشرت التعديلات'); const b = box.querySelector('.save'); if (b) b.disabled = true; return true; } catch (e) { say(why(e), true); return false; } }

  // ---- entry
  async function gate() {
    if (store.mode === 'claude') { box.replaceChildren(shell(el('p', {}, 'لحظة…'))); if (await store.check()) return main(); return box.replaceChildren(shell(el('h1', {}, 'مرسم الفنان'), el('p', {}, 'هذا الباب للفنان فقط. تفضّل بزيارة المعرض.'), el('button', { class: 'go', onclick: done }, 'إلى المعرض'))); }
    if (store.mode === 'static') return box.replaceChildren(shell(el('h1', {}, 'مرسم الفنان'), el('p', {}, 'هذه نسخة عرض فقط. يعمل المرسم حين يكون الموقع على استضافته مع الخادم المرفق.'), el('button', { class: 'go', onclick: done }, 'إلى المعرض')));
    const git = store.mode === 'github', enter = async () => { if (git) { box.replaceChildren(shell(el('p', {}, 'لحظة…'))); C = await store.latest(); } main(); };
    if (store.canEdit) try { return await enter(); } catch (e) { if (store.canEdit) return box.replaceChildren(shell(el('p', { class: 'bad', role: 'alert' }, why(e)), el('button', { class: 'go', onclick: gate }, 'أعد المحاولة'), el('button', { class: 'quiet', onclick: done }, 'عد إلى المعرض'))); }
    const pw = el('input', { type: 'password', id: 'pw', autocomplete: 'current-password', required: true }), msg = el('p', { class: 'bad', role: 'alert' });
    box.replaceChildren(shell(el('h1', {}, 'مرسم الفنان'), el('form', { onsubmit: async e => { e.preventDefault(); msg.textContent = ''; const go = e.target.querySelector('.go'); go.disabled = true; try { await store.login(pw.value); await enter(); } catch (x) { go.disabled = false; if (!box.contains(pw)) return gate(); msg.textContent = why(x); pw.select(); } } }, el('label', { for: 'pw' }, git ? 'مفتاح الفنان' : 'كلمة السر'), pw, git && el('small', {}, 'يُكتب مرة واحدة على هذا الجهاز.'), msg, el('button', { class: 'go' }, 'ادخل')), el('button', { class: 'quiet', onclick: done }, 'عد إلى المعرض'))); pw.focus();
  }
  const shell = (...k) => el('div', { class: 'gate' }, el('div', { html: logoSVG({ id: 'st' }) }), ...k);

  // ---- fields
  const picture = (src, more) => { const i = el('img', { src, alt: '', ...more }); if (store.raw) i.addEventListener('error', () => { if (/^media\//.test(src)) i.src = store.raw(src); }, { once: true }); return i; };
  let uid = 0; const field = (label, obj, key, { area, ph, type = 'text', ltr } = {}) => { const id = 'f' + ++uid, i = el(area ? 'textarea' : 'input', { id, placeholder: ph, type: area ? null : type, rows: area || null, dir: ltr ? 'ltr' : 'auto' }); i.value = obj[key] || ''; i.oninput = () => { obj[key] = i.value; touch(); }; return el('div', { class: 'f' }, el('label', { for: id }, label), i); };
  const paras = (label, obj, key) => { const id = 'f' + ++uid, i = el('textarea', { id, rows: 9, dir: 'auto' }); i.value = (obj[key] || []).join('\n\n'); i.oninput = () => { obj[key] = i.value.split(/\n\s*\n/).map(s => s.trim()).filter(Boolean); touch(); }; return el('div', { class: 'f' }, el('label', { for: id }, label), i, el('small', {}, 'اترك سطرًا فارغًا لبدء فقرة جديدة.')); };
  async function shrink(file, max = 2200) { let b; try { b = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw { code: 'bad_type' }; } const k = Math.min(1, max / Math.max(b.width, b.height)), w = Math.round(b.width * k), h = Math.round(b.height * k), c = el('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(b, 0, 0, w, h); const as = (t, q) => new Promise(r => c.toBlob(r, t, q)); let out; for (const q of [.9, .8, .65, .45]) { out = await as('image/webp', q); if (!out || out.type !== 'image/webp') out = await as('image/jpeg', q); if (out.size < 4e6) break; } return { blob: out, w, h }; } // hosts such as Netlify take about 4.5 MB per upload
  async function send(file, max) { busy++; touch(); say('جارٍ رفع الصورة…'); try { const { blob, w, h } = await shrink(file, max), src = await store.upload(blob); return { src, w, h }; } finally { busy--; const b = box.querySelector('.save'); if (b) b.disabled = busy > 0; } }
  const chooser = (label, multi, cb, cls = '') => { const i = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,image/avif', multiple: multi, class: 'hide', tabindex: '-1' }), b = el('button', { type: 'button', class: cls, onclick: () => i.click() }, label); i.onchange = () => { cb([...i.files]); i.value = ''; }; return [b, i]; };

  // ---- pages
  const pages = {
    rooms() {
      const r = C.rooms[room], add = async files => { for (const f of files) { try { const p = await send(f); r.works.push({ id: 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), ...p, title: f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 80), medium: '', year: '', note: '' }); touch(); draw(); say('أُضيفت الصورة. اضغط «انشر» لتظهر للزوار.'); } catch (e) { say(why(e), true); } } };
      const [pick, inp] = chooser('اختر صورًا', true, add, 'go'), drop = el('div', { class: 'drop' }, el('p', {}, 'اسحب أعمالك وأفلتها هنا'), pick, inp); for (const n of ['dragover', 'dragleave', 'drop']) drop.addEventListener(n, e => { e.preventDefault(); drop.classList.toggle('over', n === 'dragover'); if (n === 'drop') add([...e.dataTransfer.files].filter(f => /^image\//.test(f.type))); });
      return [el('div', { class: 'doors', role: 'tablist' }, C.rooms.map((x, i) => el('button', { role: 'tab', 'aria-selected': String(i === room), onclick: () => { room = i; draw(); } }, el('span', { dir: 'auto' }, x.title || 'غرفة ' + (i + 1)), el('small', {}, count(x.works.length))))),
        el('div', { class: 'two' }, field('اسم الغرفة', r, 'title'), field('الاسم الثاني تحت الأول', r, 'subtitle')), field('جملة قصيرة عند الباب', r, 'text'), el('h2', {}, 'أعمال هذه الغرفة'), drop,
        el('div', { class: 'works' }, r.works.map((w, i) => card(r, w, i)))];
    },
    site: () => [field('اسم المعرض', C.site, 'name'), field('الوصف المختصر', C.site, 'tagline'), paras('نص التعريف', C.site, 'text')],
    artist() {
      const a = C.artist, im = picture(a.portrait), [b, i] = chooser('غيّر الصورة', false, async ([f]) => { if (!f) return; try { const p = await send(f, 1400); a.portrait = p.src; a.cutout = ''; im.src = p.src; touch(); say('تغيّرت الصورة. اضغط «انشر» لتظهر للزوار.'); } catch (e) { say(why(e), true); } });
      return [el('div', { class: 'face' }, im, el('div', {}, b, i, el('small', {}, 'الأفضل صورة مربعة والوجه في وسطها.'))), el('div', { class: 'two' }, field('الاسم', a, 'name'), field('الصفة', a, 'role')), paras('السيرة', a, 'text')];
    },
    contact: () => { const c = C.contact ||= {}; return [el('p', {}, 'يظهر للزوار ما تملؤه فقط.'), field('جملة ترحيب', c, 'note'), el('div', { class: 'two' }, field('البريد الإلكتروني', c, 'email', { type: 'email', ltr: 1 }), field('الهاتف', c, 'phone', { type: 'tel', ltr: 1 }), field('إنستغرام', c, 'instagram', { ltr: 1, ph: 'username' }), field('فيسبوك', c, 'facebook', { ltr: 1, ph: 'https://…' }), field('Behance', c, 'behance', { ltr: 1, ph: 'username' }))]; },
    key() { const a = el('input', { type: 'password', id: 'k1', autocomplete: 'current-password' }), b = el('input', { type: 'password', id: 'k2', autocomplete: 'new-password', minlength: 10 }); return [el('form', { onsubmit: async e => { e.preventDefault(); try { await store.password(a.value, b.value); a.value = b.value = ''; say('تغيّرت كلمة السر'); } catch (x) { say(why(x), true); } } }, el('div', { class: 'f' }, el('label', { for: 'k1' }, 'كلمة السر الحالية'), a), el('div', { class: 'f' }, el('label', { for: 'k2' }, 'كلمة السر الجديدة، 10 أحرف على الأقل'), b), el('button', { class: 'go' }, 'غيّر كلمة السر'))]; }
  };
  function card(r, w, i) {
    const move = d => { r.works.splice(i, 1); r.works.splice(i + d, 0, w); touch(); draw(); }, [rep, ri] = chooser('استبدل الصورة', false, async ([f]) => { if (!f) return; try { Object.assign(w, await send(f)); delete w.placeholder; touch(); draw(); say('استُبدلت الصورة. اضغط «انشر» لتظهر للزوار.'); } catch (e) { say(why(e), true); } });
    const del = el('button', { class: 'del', onclick: () => { if (del.dataset.sure) { r.works.splice(i, 1); touch(); draw(); } else { del.dataset.sure = 1; del.textContent = 'اضغط ثانية للحذف'; setTimeout(() => { delete del.dataset.sure; del.textContent = 'احذف'; }, 3500); } } }, 'احذف');
    const to = el('select', { 'aria-label': 'انقل إلى غرفة أخرى', onchange: () => { const t = C.rooms[+to.value]; r.works.splice(i, 1); t.works.push(w); touch(); draw(); } }, C.rooms.map((x, k) => el('option', { value: k, selected: k === room }, x.title)));
    return el('article', {}, el('div', { class: 'pic' }, picture(w.src, { loading: 'lazy' }), w.placeholder && el('b', {}, 'صورة مؤقتة')), el('div', {}, field('العنوان', w, 'title'), el('div', { class: 'two' }, field('التقنية والخامة', w, 'medium', { ph: 'فحم على ورق' }), field('السنة', w, 'year')), field('كلمة عن العمل', w, 'note', { area: 2 }), el('div', { class: 'acts' }, rep, ri, el('button', { disabled: i === 0, onclick: () => move(-1) }, 'قدّم'), el('button', { disabled: i === r.works.length - 1, onclick: () => move(1) }, 'أخّر'), to, del)));
  }
  const TABS = [['rooms', 'الغرف والأعمال'], ['site', 'المعرض'], ['artist', 'الفنان'], ['contact', 'التواصل'], ...(store.mode === 'server' ? [['key', 'كلمة السر']] : [])];
  function draw() { box.querySelector('.page').replaceChildren(...pages[tab]()); box.querySelectorAll('.tabs button').forEach((b, i) => b.setAttribute('aria-current', String(TABS[i][0] === tab))); }
  function main() {
    box.replaceChildren(el('div', { class: 'bar' }, el('div', { class: 'who', html: logoSVG({ id: 'sb', flat: true }) }), el('strong', {}, 'مرسم الفنان'), el('span', { class: 'state', role: 'status' }), el('button', { class: 'go save', disabled: true, onclick: save }, 'انشر'), ['server', 'github'].includes(store.mode) && el('button', { onclick: async () => { try { await store.logout(); } catch {} dirty = false; done(); } }, 'خروج'), el('button', { onclick: close }, 'إلى المعرض')),
      el('nav', { class: 'tabs' }, TABS.map(([k, t]) => el('button', { onclick: () => { tab = k; draw(); box.scrollTop = 0; } }, t))), el('div', { class: 'page' })); draw(); if (dirty) touch();
  }
  gate();
}
