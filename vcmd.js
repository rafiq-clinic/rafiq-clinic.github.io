// v92: الأوامر الصوتية — افتح أي قسم أو زر، ابحث عن مريض، سجّل مريضًا… بالصوت. الفهم الحر عبر إضافة الذكاء الاصطناعي.
(function () {
  const store = window.RafiqStore;
  const en = () => { try { return (window.RAFIQ_I18N.loc || document.documentElement.lang || 'ar').slice(0, 2) === 'en'; } catch (e) { return false; } };
  const AR = { btn: 'الأوامر الصوتية', listen: 'أستمع… قل أمرك', think: 'لحظة…', nosr: 'متصفحك لا يدعم التعرّف على الصوت. استخدم Chrome أو Edge أو Safari، أو اكتب الأمر هنا.', ph: 'أو اكتب الأمر هنا', go: 'نفّذ', close: 'إغلاق', mic: 'تحدث',
    ok: 'تم: ', none: 'لم أجد ما يطابق «{q}».', pick: 'اختر المريض:', nop: 'لا يوجد مريض بهذا الاسم.', needp: 'افتح ملف المريض أولًا.', ai: 'فهم الكلام الحر متاح مع إضافة الذكاء الاصطناعي.', aierr: 'تعذّر الوصول للمساعد الذكي الآن.', denied: 'اسمح للمتصفح باستخدام الميكروفون.',
    pfill: 'عبّأت: {f}. راجعها ثم قل «احفظ».', plimit: 'انتهى الحد اليومي المجاني للتسجيل الذكي، فأكملت بالطريقة العادية. التسجيل الذكي بلا حد مع إضافة الذكاء الاصطناعي.', pf: { full_name: 'الاسم', phone: 'الجوال', sex: 'الجنس', birth_year: 'سنة الميلاد', legacy_no: 'رقم الملف القديم' },
    eg: 'أمثلة: «افتح المحاسبة» · «افتح ملف سارة» · «مريضة جديدة سارة أحمد جوالها 0551234567 عمرها 35» · «اطلب تقييم» · «إقرار زراعة» · «دفعة 200» · «تسوس على 36» · «احفظ»', filled: 'جهّزت البيانات، راجعها ثم قل «احفظ».', bk: 'اختر اليوم والوقت لإتمام الحجز.' };
  const EN = { btn: 'Voice commands', listen: 'Listening… say a command', think: 'One moment…', nosr: 'Your browser has no speech recognition. Use Chrome, Edge or Safari, or type the command here.', ph: 'Or type the command here', go: 'Run', close: 'Close', mic: 'Speak',
    ok: 'Done: ', none: 'Nothing matches “{q}”.', pick: 'Pick the patient:', nop: 'No patient with that name.', needp: 'Open the patient file first.', ai: 'Free-speech understanding comes with the AI add-on.', aierr: 'Could not reach the AI assistant right now.', denied: 'Allow the browser to use the microphone.',
    pfill: 'Filled: {f}. Review, then say “save”.', plimit: 'The free daily limit for smart registration is used up, so I continued the basic way. Smart registration is unlimited with the AI add-on.', pf: { full_name: 'name', phone: 'mobile', sex: 'sex', birth_year: 'birth year', legacy_no: 'old file no.' },
    eg: 'Examples: “open accounting” · “open file Sara” · “new patient Sara Ahmed, mobile 0551234567, age 35” · “ask for a review” · “consent implant” · “payment 200” · “caries on 36” · “save”', filled: 'Details are filled in. Review them, then say “save”.', bk: 'Pick the day and time to finish booking.' };
  const L = () => (en() ? EN : AR);
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const W = (ms) => new Promise(r => setTimeout(r, ms));
  const digits = (s) => String(s).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
  const norm = (s) => digits(s).toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[^\u0621-\u064Aa-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const STOP = new Set(['ال', 'في', 'من', 'الي', 'علي', 'the', 'to', 'a', 'و']);
  const toks = (s) => norm(s).split(' ').map(w => w.replace(/^(ال|لل|بال|وال)/, '')).filter(w => w.length > 1 && !STOP.has(w));
  const V = { open: false, st: 'idle', text: '', msg: '', list: null, ctl: null, ai: null };
  const org = () => window.RafiqApp && window.RafiqApp.org && window.RafiqApp.org();
  const DENY = /(-del|-void|-issue|approve|block|logout|-cancel|payask|-off$)/;

  function labels() {
    const out = [];
    document.querySelectorAll('#app [data-act], body > nav [data-act], .sidenav [data-act]').forEach(el => {
      if (el.closest('#vcmd') || el.disabled || el.tagName === 'FORM' || el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA') return;
      if (el.classList.contains('danger') || DENY.test(el.dataset.act) || el.type === 'submit') return;
      const r = el.getBoundingClientRect(); if (!r.width && !el.closest('.sidenav')) return;
      const t = (el.innerText || el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim(); if (t.length < 2 || t.length > 48) return;
      out.push({ el, t, k: toks(t) });
    });
    return out;
  }
  function best(q, list) {
    const qt = toks(q); if (!qt.length) return null; let b = null, bs = 0;
    for (const x of list) {
      if (!x.k.length) continue; let hit = 0;
      for (const w of qt) if (x.k.some(k => k === w || (w.length > 2 && (k.startsWith(w) || w.startsWith(k))))) hit++;
      const s = hit / qt.length * 0.7 + hit / x.k.length * 0.3;
      if (hit && s > bs) { bs = s; b = x; }
    }
    return bs >= 0.5 ? b : null;
  }
  const NAV = [['home', '', 'الرئيسيه home'], ['open-sched', '', 'المواعيد الباركود الجدول appointments schedule'], ['open-patients', '', 'المرضي patients'], ['g-open', 'recall', 'متابعه المرضي recall'], ['v-open', '', 'القوالب الاقرارات templates consents'], ['g-open', 'lab', 'المعمل lab'], ['g-open', 'reviews', 'التقييمات reviews'], ['open-team', '', 'فريق العمل team'], ['h-open', '', 'الموارد البشريه الموظفين الرواتب hr staff payroll'], ['f-open', '', 'المحاسبه الفواتير المصروفات accounting invoices expenses'], ['pf-open', '', 'ملف الاعمال المنشورات portfolio'], ['g-open', 'finance', 'الماليه finance'], ['x-open', 'inventory', 'المخزون inventory stock'], ['x-open', 'kpi', 'لوحه الاداء performance kpi'], ['g-open', 'settings', 'الاعدادات settings']];
  async function click(q) { let m = best(q, labels()); if (!m) { const n = best(q, NAV.map(x => ({ x, t: x[2], k: toks(x[2]) }))); if (n) { window.RafiqApp.act(n.x[0], n.x[1] || undefined); V.msg = L().ok + q; await W(700); return true; } return false; } m.el.scrollIntoView({ block: 'center' }); m.el.click(); V.msg = L().ok + m.t; await W(500); return true; }
  async function patient(q) {
    const r = await store.listPatients(q.trim()).catch(() => []);
    if (!r.length) { V.msg = L().nop; return false; }
    if (r.length === 1) { window.RafiqApp.openPatient(r[0].id); V.msg = L().ok + r[0].full_name; await W(900); return true; }
    V.list = r.slice(0, 6); V.msg = L().pick; return true;
  }
  const setv = (el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
  const formEl = (sel) => document.querySelector('#app ' + sel);
  const addF = () => formEl('form[data-act=p-add-save]');
  async function openAdd() {
    let f = addF(); if (f) return f;
    window.RafiqApp.act('open-patients'); await W(700);
    const b = formEl('[data-act=p-add-open]'); if (b) { b.click(); await W(500); }
    return addF();
  }
  async function newPatient(name, phone) {
    const f = await openAdd(); if (!f) return false;
    if (name) setv(f.querySelector('[name=full_name]'), name); if (phone) setv(f.querySelector('[name=phone]'), phone);
    V.msg = L().filled; return true;
  }
  async function consent(q) {
    const b = formEl('[data-act=p-cn-open]'); if (!b && !formEl('form[data-act=p-cn]')) { V.msg = L().needp; return false; }
    if (b) { b.click(); await W(900); }
    const s = formEl('form[data-act=p-cn] [name=tpl]'); if (!s) return false;
    const m = best(q, [...s.options].map(o => ({ el: o, t: o.text, k: toks(o.text) })));
    if (m) { setv(s, m.el.value); await W(500); }
    V.msg = L().filled; return true;
  }
  async function pay(n) {
    const b = formEl('[data-act=g-pay-open]'); if (!b && !formEl('form[data-act=g-pay]')) { V.msg = L().needp; return false; }
    if (b) { b.click(); await W(700); }
    const a = formEl('form[data-act=g-pay] [name=amount]'); if (!a) return false; setv(a, n); V.msg = L().filled; return true;
  }
  const TS = { caries: ['تسوس', 'caries'], filling: ['حشو', 'حشوه', 'filling'], rct: ['عصب', 'root'], crown: ['تاج', 'crown'], bridge: ['جسر', 'bridge'], implant: ['زرعه', 'زراعه', 'implant'], veneer: ['فينير', 'veneer'], missing: ['مفقود', 'missing'], extract: ['خلع', 'extract'], fracture: ['كسر', 'fracture'], mobile: ['متخلخل', 'خلخله', 'mobile'], denture: ['طقم', 'متحرك', 'denture'], ortho: ['تقويم', 'ortho'], healthy: ['سليم', 'healthy'] };
  async function tooth(n, state) {
    const t = formEl('.tct[data-v="' + n + '"]'); if (!t) { V.msg = L().needp; return false; }
    const cl = formEl('[data-act=tc-all][data-v=none]'); if (cl) { cl.click(); await W(200); }
    const t2 = formEl('.tct[data-v="' + n + '"]'); if (t2) { t2.click(); await W(300); }
    const s = formEl('[data-act=tc-st][data-v=' + state + ']'); if (!s) return false; s.click(); await W(200);
    const sv = formEl('[data-act=tc-save]'); if (sv) sv.click(); await W(600); V.msg = L().ok + n; return true;
  }
  const openForm = () => { const a = [...document.querySelectorAll('#app form')].filter(x => x.dataset.act && x.getBoundingClientRect().height > 0), b = a.filter(x => !/^(p-search|md-tn-add)$/.test(x.dataset.act)); return b.pop() || a.filter(x => x.dataset.act !== 'p-search').pop(); };
  const NUM = { 'صفر': 0, 'زيرو': 0, 'واحد': 1, 'اثنين': 2, 'اثنان': 2, 'اتنين': 2, 'ثلاثه': 3, 'تلاته': 3, 'ثلاث': 3, 'اربعه': 4, 'اربع': 4, 'خمسه': 5, 'خمس': 5, 'سته': 6, 'سبعه': 7, 'سبع': 7, 'ثمانيه': 8, 'تمانيه': 8, 'ثمان': 8, 'تسعه': 9, 'تسع': 9, zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 };
  const numw = (text) => { const w = digits(text).replace(/(\d)[-–.](?=\d)/g, '$1 ').trim().split(/\s+/), isn = w.map(x => /^\+?\d+$/.test(x) || NUM[norm(x)] !== undefined); return w.map((x, i) => (NUM[norm(x)] !== undefined && (isn[i - 1] || isn[i + 1])) ? String(NUM[norm(x)]) : x).join(' '); };
  async function fill(text) {
    const f = openForm(); if (!f || /^(md-tn-add)$/.test(f.dataset.act)) return false;
    const n = norm(text), tel = f.querySelector('input[type=tel],[name=phone],[name=num]'); let m;
    if (tel && ((m = n.match(/^(?:و)?(?:رقمها|رقمه|جوالها|جواله|الجوال|الرقم|رقم الجوال|رقم|جوال|الهاتف|هاتف|phone|mobile|number)?\s*((?:\d ?){7,15})$/)))) { setv(tel, m[1].replace(/ /g, '')); V.msg = L().filled; return true; }
    const fl = [...f.querySelectorAll('label')].map(l => ({ el: l.querySelector('input:not([type=checkbox]):not([type=file]):not([type=radio]),select,textarea'), t: ((l.querySelector('span') || l).innerText || '').trim() })).filter(x => x.el && x.t).map(x => Object.assign(x, { k: toks(x.t) }));
    const w = n.split(' ');
    for (let len = Math.min(3, w.length - 1); len >= 1; len--) {
      const pk = toks(w.slice(0, len).join(' ')), hit = best(w.slice(0, len).join(' '), fl); if (!hit || !pk.length || !pk.every(p => hit.k.some(k => k === p || (p.length > 2 && (k.startsWith(p) || p.startsWith(k)))))) continue;
      const val = tail(text, w.slice(len).join(' ')); if (!val) continue;
      if (hit.el.tagName === 'SELECT') { const o = best(val, [...hit.el.options].map(o => ({ el: o, t: o.text, k: toks(o.text) }))); if (!o) continue; setv(hit.el, o.el.value); }
      else setv(hit.el, /^(tel|number)$/.test(hit.el.type) || hit.el.inputMode === 'numeric' ? val.replace(/ /g, '') : val);
      V.msg = L().ok + hit.t; return true;
    }
    return false;
  }
  async function save() { const f = openForm(); const b = f && (f.querySelector('button[type=submit]') || f.querySelector('button.primary')); if (!b) return false; b.click(); V.msg = L().ok + (b.innerText || '').trim(); await W(600); return true; }
  async function book(q) {
    window.RafiqApp.act('open-sched'); await W(900);
    const b = formEl('[data-act=s-nb-open]'); if (b) { b.click(); await W(500); }
    const nb = window.RafiqSched && window.RafiqSched.state.nb; if (!nb) return false;
    if (q) { let r = await store.listPatients(q).catch(() => []); if (!r.length && /^لل?./.test(q)) { q = q.replace(/^لل?/, ''); r = await store.listPatients(q).catch(() => []); } if (r.length === 1) { Object.assign(nb, { pick: { id: r[0].id, full_name: r[0].full_name, file_no: r[0].file_no }, name: r[0].full_name, phone: r[0].phone || '' }); V.msg = L().ok + r[0].full_name + ' — ' + L().bk; } else { nb.q = q; V.msg = L().bk; } window.RafiqApp.rerender(); }
    else V.msg = L().bk;
    return true;
  }
  const KW = new Set(['اسمه', 'اسمها', 'اسم', 'جواله', 'جوالها', 'جوال', 'رقمه', 'رقمها', 'رقم', 'هاتف', 'هاتفه', 'name', 'phone', 'mobile']);
  const tail = (text, cap) => { const n = cap.trim().split(' ').filter(Boolean).length, w = digits(text).replace(/[،,.؟?!:]+/g, ' ').trim().split(/\s+/); return n ? w.slice(-n).join(' ') : ''; };
  async function local(text) {
    text = numw(text); const n = norm(text); let m;
    if (/^(احفظ|حفظ|save)$/.test(n)) return save();
    if ((m = n.match(/^(?:سجل|اضف|ضيف)?\s*(?:مريضه? جديده?|new patient)\s*(.*)$/)) || (m = n.match(/^(?:سجل|سجلي|اضف|اضيف) مريضه?\s*(.*)$/))) {
      const ph = (m[1].match(/\d[\d ]{6,}/) || [''])[0].replace(/ /g, ''), nm = tail(text, m[1]).split(' ').filter(w => !/\d/.test(w) && !KW.has(norm(w))).join(' ');
      return newPatient(nm, ph);
    }
    if ((m = n.match(/(\d{2})/)) && (m[1] >= 11 && m[1] <= 85)) { for (const k in TS) if (TS[k].some(w => n.includes(w))) return tooth(m[1], k); }
    if ((m = n.match(/^(?:سجل|اضف)?\s*(?:دفعه|payment)\s*(?:ب|بمبلغ)?\s*(\d+(?:\.\d+)?)/))) return pay(m[1]);
    if ((m = n.match(/^(?:ارسل|اعمل|جهز|افتح)?\s*(?:له|لها)?\s*(?:اقرار|consent)\s*(.*)$/)) && m[1]) return consent(m[1]);
    if ((m = n.match(/^(?:احجز|حجز|book)\s*(?:موعد)?\s*(?:ل|لل|for)?\s*(.*)$/)) && toks(m[1]).length) return book(tail(text, m[1]));
    if ((m = n.match(/^(?:افتح|اعرض|open)?\s*(?:ملف|file)\s+(.+)$/)) || (m = n.match(/^(?:ابحث عن|ابحث|بحث عن|search)\s+(.+)$/))) return patient(tail(text, m[1]));
    m = n.match(/^(?:افتح|اذهب الي|روح|اعرض|اضغط|open|go to|show|click)\s+(.+)$/);
    const q = m ? m[1] : n;
    if (!m && await fill(text)) return true;
    if (await click(q)) return true;
    if (m && toks(q).length) { const o = tail(text, q), r = await store.listPatients(o).catch(() => []); if (r.length) return patient(o); }
    return false;
  }
  // v96: التسجيل الذكي للمريض — جملة واحدة حرة يوزّعها الذكاء الاصطناعي على خانات النموذج. متاح للجميع بحد يومي، وبلا حد مع الإضافة. لا يحفظ شيئًا.
  const PK = ['full_name', 'phone', 'sex', 'birth_year', 'legacy_no'];
  const NPRE = [/^(?:سجل|سجلي|اضف|اضيف|ضيف)?\s*(?:مريضه? جديده?|new patient)\s*(.*)$/, /^(?:سجل|سجلي|اضف|اضيف) مريضه?\s*(.*)$/];
  const CMD = /^(احفظ|حفظ|save|الغاء|الغي|cancel|افتح|اذهب|روح|اعرض|اضغط|open|go|show|click|ابحث|بحث|search|ملف|file|احجز|حجز|book)(\s|$)/;
  const api = { patientAI: async (body) => { if (!(window.RAFIQ_CONFIG && window.RAFIQ_CONFIG.SUPABASE_URL)) return null; const c = await store._int.client(); const { data, error } = await c.functions.invoke('ai-command', { body }); return error ? null : data; } };
  async function smartPatient(text) {
    if (V.plim) return false;
    const n = norm(numw(text)); let m = null; for (const r of NPRE) if ((m = n.match(r))) break;
    const f0 = addF();
    if (m ? toks(m[1]).length < 2 : (!f0 || CMD.test(n) || toks(n).length < 2 || /^(?:و)?(?:رقمها|رقمه|جوالها|جواله|الجوال|الرقم|رقم الجوال|رقم|جوال|phone|mobile|number)?\s*((?:\d ?){7,15})$/.test(n))) return false;
    const cur = {}; if (f0) PK.forEach(k => { const e = f0.querySelector('[name=' + k + ']'); if (e && e.value) cur[k] = e.value; });
    let d = null; try { d = await api.patientAI({ mode: 'patient', text: numw(text).slice(0, 400), lang: en() ? 'en' : 'ar', org_id: (org() || {}).id, current: cur }); } catch (e) { d = null; }
    if (d && d.limit) { V.plim = true; V.pnote = d.free ? L().plimit : ''; return false; }
    const fl = d && d.fields; const ks = fl ? PK.filter(k => typeof fl[k] === 'string' && fl[k]) : []; if (!ks.length) return false;
    const f = await openAdd(); if (!f) return false;
    const done = []; ks.forEach(k => { const e = f.querySelector('[name=' + k + ']'); if (e) { setv(e, fl[k]); done.push(L().pf[k]); } });
    if (!done.length) return false;
    V.msg = L().pfill.replace('{f}', done.join(en() ? ', ' : '، ')); return true;
  }
  async function aiAllowed() {
    if (V.ai !== null) return V.ai; const o = org() || {};
    try { const c = await store.addonInfo('scribe'); V.ai = !!(o.me && (o.me.roles || []).includes('doctor')) && !!((c && c.active) || o.platform_admin) && !!(window.RAFIQ_CONFIG && window.RAFIQ_CONFIG.SUPABASE_URL); } catch (e) { V.ai = false; }
    return V.ai;
  }
  async function ai(text) {
    const c = await store._int.client();
    const { data, error } = await c.functions.invoke('ai-command', { body: { text: text.slice(0, 400), lang: en() ? 'en' : 'ar', view: window.RafiqApp.view(), patient_open: !!formEl('.phead'), labels: [...new Set(labels().map(x => x.t))].slice(0, 90) } });
    if (error || !data || !Array.isArray(data.steps)) throw new Error('ai');
    let done = false;
    for (const s of data.steps.slice(0, 5)) {
      let r = false;
      if (s.op === 'click') r = await click(String(s.target || ''));
      else if (s.op === 'patient') r = await patient(String(s.target || ''));
      else if (s.op === 'new_patient') r = await newPatient(String(s.name || ''), digits(String(s.phone || '')).replace(/\D/g, ''));
      else if (s.op === 'consent') r = await consent(String(s.target || ''));
      else if (s.op === 'payment') r = await pay(String(s.value || ''));
      else if (s.op === 'tooth' && TS[s.state]) r = await tooth(String(s.tooth || ''), s.state);
      else if (s.op === 'book') r = await book(String(s.target || ''));
      else if (s.op === 'save') r = await save();
      else if (s.op === 'say') { V.msg = String(s.target || '').slice(0, 200); r = true; }
      if (!r || V.list) break; done = true; await W(400);
    }
    return done || !!V.list;
  }
  async function run(text) {
    text = String(text || '').trim(); if (!text || V.st === 'busy') return false;
    V.text = text; V.st = 'busy'; V.msg = ''; V.list = null; draw();
    let ok = false; V.pnote = '';
    try { ok = await smartPatient(text); } catch (e) { ok = false; }
    if (!ok) { try { ok = await local(text); } catch (e) { ok = false; } }
    if (!ok && !V.list && !V.msg) {
      if (await aiAllowed()) { try { ok = await ai(text); } catch (e) { V.msg = L().aierr; } if (!ok && !V.msg) V.msg = L().none.replace('{q}', text); }
      else V.msg = L().none.replace('{q}', text) + ' ' + L().ai;
    }
    if (V.pnote) { V.msg = (V.msg ? V.msg + ' ' : '') + V.pnote; V.pnote = ''; }
    V.st = 'idle'; draw(); return ok;
  }
  function stop() { clearTimeout(V.tm); if (V.ctl) { try { V.ctl.stop(); } catch (e) {} V.ctl = null; } }
  function start(keep) {
    const RV = window.RafiqVoice; if (!RV || !RV.supported) { V.msg = L().nosr; return draw(); }
    stop(); V.st = 'rec'; if (!keep) { V.text = ''; V.msg = ''; V.list = null; } draw();
    V.tm = setTimeout(() => { if (V.st === 'rec') { stop(); V.st = 'idle'; draw(); } }, 25000);
    V.ctl = RV.listen({
      onFinal: (s) => { stop(); run(s).then(() => { if (V.open && !V.list) start(true); }); },
      onInterim: (s) => { const e = document.getElementById('vc-live'); if (e && s) e.textContent = s; },
      onState: (on) => { if (!on && V.st === 'rec') { V.st = 'idle'; draw(); } },
      onError: (c) => { V.ctl = null; V.st = 'idle'; V.msg = c === 'denied' ? L().denied : L().nosr; draw(); }
    });
  }
  function draw() {
    let box = document.getElementById('vcmd'); const l = L();
    if (!box) { box = document.createElement('div'); box.id = 'vcmd'; document.body.appendChild(box); box.addEventListener('click', onClick); box.addEventListener('submit', (e) => { e.preventDefault(); const i = box.querySelector('input'); if (i && i.value.trim()) run(i.value); }); }
    box.hidden = !org();
    const sup = window.RafiqVoice && window.RafiqVoice.supported;
    box.innerHTML = `<button type="button" class="vcfab ${V.st === 'rec' ? 'rec' : ''}" data-vc="toggle" aria-label="${esc(l.btn)}" title="${esc(l.btn)}">🎙️</button>` + (V.open ? `<div class="vcpanel" role="dialog" aria-label="${esc(l.btn)}">
      <div class="shead"><b>${esc(l.btn)}</b><button type="button" class="btn link small" data-vc="close" aria-label="${esc(l.close)}">✕</button></div>
      <p class="vclive" id="vc-live" aria-live="polite">${esc(V.st === 'rec' ? l.listen : V.st === 'busy' ? l.think : V.text)}</p>
      ${V.msg ? `<p class="vcmsg" role="status">${esc(V.msg)}</p>` : ''}
      ${V.list ? `<div class="vclist">${V.list.map(p => `<button type="button" class="btn small" data-vc="pt" data-id="${esc(p.id)}">${esc(p.full_name)} <small dir="ltr">${esc(p.phone || '')}</small></button>`).join('')}</div>` : ''}
      <form class="vcform"><input maxlength="200" autocomplete="off" placeholder="${esc(l.ph)}" aria-label="${esc(l.ph)}"><button class="btn small">${esc(l.go)}</button>${sup ? `<button type="button" class="btn small primary" data-vc="mic">🎙️ ${esc(l.mic)}</button>` : ''}</form>
      ${!sup ? `<p class="small muted">${esc(l.nosr)}</p>` : ''}<p class="small muted">${esc(l.eg)}</p></div>` : '');
  }
  function onClick(e) {
    const b = e.target.closest('[data-vc]'); if (!b) return; const a = b.dataset.vc;
    if (a === 'toggle') { V.open = !V.open; if (V.open) { V.ai = null; V.plim = false; start(); } else { stop(); V.st = 'idle'; draw(); } return; }
    if (a === 'close') { V.open = false; stop(); V.st = 'idle'; return draw(); }
    if (a === 'mic') return start(false);
    if (a === 'pt') { window.RafiqApp.openPatient(b.dataset.id); V.list = null; V.msg = L().ok + b.innerText.trim(); return draw(); }
  }
  // يحفظ ما يُكتب في نموذج «مريض جديد» داخل حالة الصفحة حتى لا يضيع عند إعادة رسمها (تحميل القائمة في الخلفية)
  const keepAdd = (e) => { const el = e.target, f = el && el.form; if (f && f.dataset.act === 'p-add-save' && el.name && window.RafiqPatients) { const P = window.RafiqPatients.state; (P.addForm = P.addForm || {})[el.name] = el.value; } };
  document.addEventListener('input', keepAdd, true); document.addEventListener('change', keepAdd, true);
  let last = null; setInterval(() => { const o = !!org(); if (o !== last) { last = o; draw(); } }, 1500);
  window.RafiqVcmd = { run, state: V, norm, best, labels, api };
})();
