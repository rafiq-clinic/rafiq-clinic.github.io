// v91: خامات الجلسة (تُخصم من المخزون) + باقات الجلسات المدفوعة مقدمًا — داخل ملف المريض
(function () {
  const store = window.RafiqStore;
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const en = () => { try { return (window.RAFIQ_I18N.loc || document.documentElement.lang || 'ar').slice(0, 2) === 'en'; } catch (e) { return false; } };
  const AR = { mt: 'خامات الجلسة', mh: 'اختر الصنف والكمية المستخدمة مع هذا المريض، فتُخصم من المخزون تلقائيًا.', item: 'الصنف', qty: 'الكمية', use: 'خصم من المخزون', left: 'المتوفر', mnone: 'لم تُسجَّل خامات لهذا المريض بعد.', low: 'الكمية المطلوبة أكبر من المتوفر.',
    pt: 'باقات الجلسات', ph: 'باقة مدفوعة مقدمًا (تقويم، زراعة، جلسات ليزر أو علاج طبيعي…): سجّل كل جلسة تُستهلك منها.', pnew: '+ باقة جديدة', name: 'اسم الباقة', total: 'عدد الجلسات', price: 'السعر (اختياري)', save: 'حفظ', back: 'رجوع', usebtn: 'تسجيل جلسة', undo: 'تراجع عن آخر جلسة', done: 'اكتملت', of: '{u} من {t}', pnone: 'لا توجد باقات لهذا المريض.', last: 'آخر جلسة', err: 'تعذّر الحفظ. حاول مرة أخرى.', del: 'حذف' };
  const EN = { mt: 'Session materials', mh: 'Pick the item and quantity used for this patient; stock is deducted automatically.', item: 'Item', qty: 'Quantity', use: 'Deduct from stock', left: 'In stock', mnone: 'No materials recorded for this patient yet.', low: 'Quantity is more than what is in stock.',
    pt: 'Session packages', ph: 'A prepaid package (orthodontics, implants, laser or physiotherapy sessions…): record each session used.', pnew: '+ New package', name: 'Package name', total: 'Number of sessions', price: 'Price (optional)', save: 'Save', back: 'Back', usebtn: 'Record a session', undo: 'Undo last session', done: 'Completed', of: '{u} of {t}', pnone: 'No packages for this patient.', last: 'Last session', err: 'Could not save. Try again.', del: 'Delete' };
  const L = () => (en() ? EN : AR);
  const K = { pid: null, inv: null, uses: null, packs: null, puses: null, form: false, busy: false, err: '', off: false };
  const rr = () => window.RafiqApp && window.RafiqApp.rerender();
  const org = () => window.RafiqApp && window.RafiqApp.org();
  const live = () => !!(window.RAFIQ_CONFIG && window.RAFIQ_CONFIG.SUPABASE_URL);
  const dg = (k) => { try { return JSON.parse(localStorage.getItem('rafiq_demo_' + k) || '[]'); } catch (e) { return []; } };
  const ds = (k, a) => { try { localStorage.setItem('rafiq_demo_' + k, JSON.stringify(a)); } catch (e) {} };
  const id = () => 'k' + Date.now() + Math.random().toString(36).slice(2, 6);
  const now = () => new Date().toISOString();
  const fmt = (iso) => { try { return new Intl.DateTimeFormat(window.RAFIQ_I18N.loc || 'ar', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso)); } catch (e) { return String(iso).slice(0, 10); } };
  const ok = (r) => { if (r.error) throw new Error(r.error.message); return r.data; };

  const api = {
    async load(pid) {
      const inv = await store.listInventory().catch(() => []);
      if (!live()) return { inv, uses: dg('uses').filter(x => x.patient_id === pid).reverse(), packs: dg('packs').filter(x => x.patient_id === pid).reverse(), puses: dg('puses').filter(x => x.patient_id === pid) };
      const c = await store._int.client();
      const [u, p, s] = await Promise.all([
        c.from('inventory_usage').select('id,item_id,item_name,qty,created_at').eq('patient_id', pid).order('created_at', { ascending: false }).limit(100),
        c.from('patient_packages').select('id,name,total,price,doctor_id,created_at').eq('patient_id', pid).order('created_at', { ascending: false }),
        c.from('package_uses').select('id,package_id,used_at').eq('patient_id', pid).order('used_at', { ascending: true })]);
      return { inv, uses: ok(u) || [], packs: ok(p) || [], puses: ok(s) || [] };
    },
    async use(pid, it, qty) {
      const left = await store.adjustInventory(it.id, -qty);
      const row = { patient_id: pid, item_id: it.id, item_name: it.name, qty };
      if (!live()) { const a = dg('uses'); const m = Object.assign({ id: id(), created_at: now() }, row); a.push(m); ds('uses', a); return { m, left }; }
      const c = await store._int.client();
      const m = ok(await c.from('inventory_usage').insert(Object.assign({ org_id: org().id }, row)).select('id,item_id,item_name,qty,created_at').single());
      return { m, left };
    },
    async addPack(pid, name, total, price) {
      const row = { patient_id: pid, name, total, price };
      if (!live()) { const a = dg('packs'); const m = Object.assign({ id: id(), created_at: now(), doctor_id: org().me.user_id }, row); a.push(m); ds('packs', a); return m; }
      const c = await store._int.client();
      return ok(await c.from('patient_packages').insert(Object.assign({ org_id: org().id }, row)).select('id,name,total,price,doctor_id,created_at').single());
    },
    async usePack(pid, pk) {
      if (!live()) { const a = dg('puses'); const m = { id: id(), patient_id: pid, package_id: pk, used_at: now() }; a.push(m); ds('puses', a); return m; }
      const c = await store._int.client();
      return ok(await c.from('package_uses').insert({ org_id: org().id, patient_id: pid, package_id: pk }).select('id,package_id,used_at').single());
    },
    async undo(uid) { if (!live()) return ds('puses', dg('puses').filter(x => x.id !== uid)); const c = await store._int.client(); ok(await c.from('package_uses').delete().eq('id', uid)); },
    async delPack(pk) { if (!live()) { ds('packs', dg('packs').filter(x => x.id !== pk)); return ds('puses', dg('puses').filter(x => x.package_id !== pk)); } const c = await store._int.client(); ok(await c.from('patient_packages').delete().eq('id', pk)); }
  };
  function load(pid) {
    Object.assign(K, { pid, inv: null, uses: null, packs: null, puses: null, form: false, err: '' });
    api.load(pid).then(x => { if (K.pid === pid) { Object.assign(K, x); rr(); } }).catch(() => { if (K.pid === pid) { K.off = true; rr(); } });
  }
  function card(d, o) {
    const pid = d && d.patient && d.patient.id; if (!pid || !o) return '';
    if (!(o.me && (o.me.roles || []).includes('doctor'))) return '';
    if (K.pid !== pid) load(pid);
    if (K.off || K.packs === null) return '';
    const l = L(), inv = (K.inv || []);
    const mat = inv.length ? `<section class="card pkcard" id="sec-mat"><h2>🧰 ${esc(l.mt)}</h2><p class="muted small">${esc(l.mh)}</p>
      <div class="pkrow"><label class="field"><span>${esc(l.item)}</span><select id="pkitem">${inv.map(i => `<option value="${esc(i.id)}">${esc(i.name)} — ${esc(l.left)}: ${esc(i.qty)}${i.unit ? ' ' + esc(i.unit) : ''}</option>`).join('')}</select></label>
        <label class="field pkq"><span>${esc(l.qty)}</span><input id="pkqty" type="number" inputmode="decimal" min="0.01" step="any" value="1" dir="ltr"></label>
        <button type="button" class="btn small primary" data-act="pk-use" ${K.busy ? 'disabled' : ''}>${esc(l.use)}</button></div>
      ${K.err === 'mat' || K.err === 'low' ? `<p class="err" role="alert">${esc(K.err === 'low' ? l.low : l.err)}</p>` : ''}
      ${K.uses.length ? `<ul class="pklist">${K.uses.slice(0, 12).map(u => `<li><b>${esc(u.item_name)}</b> × <span dir="ltr">${esc(u.qty)}</span> <small class="muted">${esc(fmt(u.created_at))}</small></li>`).join('')}</ul>` : `<p class="small muted">${esc(l.mnone)}</p>`}</section>` : '';
    const me = o.me.user_id;
    const packs = `<section class="card pkcard" id="sec-packs"><div class="shead"><h2>🎟️ ${esc(l.pt)}</h2>${K.form ? '' : `<button type="button" class="btn link small" data-act="pk-new">${esc(l.pnew)}</button>`}</div><p class="muted small">${esc(l.ph)}</p>
      ${K.form ? `<div class="stack pkform"><label class="field"><span>${esc(l.name)}</span><input id="pkname" maxlength="80" autocomplete="off"></label>
        <div class="row2"><label class="field"><span>${esc(l.total)}</span><input id="pktotal" type="number" inputmode="numeric" min="1" max="200" value="10" dir="ltr"></label><label class="field"><span>${esc(l.price)}</span><input id="pkprice" type="number" inputmode="decimal" min="0" step="any" dir="ltr"></label></div>
        <div class="btnrow start"><button type="button" class="btn primary small" data-act="pk-save" ${K.busy ? 'disabled' : ''}>${esc(l.save)}</button><button type="button" class="btn small" data-act="pk-cancel">${esc(l.back)}</button></div></div>` : ''}
      ${K.err === 'pack' ? `<p class="err" role="alert">${esc(l.err)}</p>` : ''}
      ${K.packs.length ? K.packs.map(p => { const us = K.puses.filter(x => x.package_id === p.id), u = us.length, fin = u >= p.total, lastU = us[us.length - 1];
        return `<div class="pkitem ${fin ? 'fin' : ''}"><div class="cnhead"><b>${esc(p.name)}</b><span class="pill ${fin ? 'ok' : ''}">${esc(fin ? l.done : l.of.replace('{u}', u).replace('{t}', p.total))}</span></div>
          <div class="pkbar" role="progressbar" aria-valuemin="0" aria-valuemax="${esc(p.total)}" aria-valuenow="${u}"><i style="width:${Math.min(100, Math.round(u / p.total * 100))}%"></i></div>
          <small class="muted">${p.price != null && p.price !== '' ? esc(p.price) + ' · ' : ''}${lastU ? esc(l.last) + ': ' + esc(fmt(lastU.used_at)) : esc(fmt(p.created_at))}</small>
          <div class="btnrow start wrap">${fin ? '' : `<button type="button" class="btn small primary" data-act="pk-sess" data-id="${esc(p.id)}" ${K.busy ? 'disabled' : ''}>${esc(l.usebtn)}</button>`}${lastU ? `<button type="button" class="btn small ghost" data-act="pk-undo" data-id="${esc(lastU.id)}">${esc(l.undo)}</button>` : ''}${!u && p.doctor_id === me ? `<button type="button" class="btn small link danger" data-act="pk-del" data-id="${esc(p.id)}">${esc(l.del)}</button>` : ''}</div></div>`; }).join('') : (K.form ? '' : `<p class="small muted">${esc(l.pnone)}</p>`)}</section>`;
    return mat + packs;
  }
  const val = (i) => { const e = document.getElementById(i); return e ? e.value : ''; };
  async function run(tag, fn) { if (K.busy) return; K.busy = true; K.err = ''; rr(); try { await fn(); } catch (e) { K.err = K.err || tag; } K.busy = false; rr(); }
  async function handle(el) {
    const a = el.dataset.act;
    if (a === 'pk-new') { K.form = true; K.err = ''; return rr(); }
    if (a === 'pk-cancel') { K.form = false; return rr(); }
    if (a === 'pk-use') {
      const it = (K.inv || []).find(i => i.id === val('pkitem')), q = Number(val('pkqty'));
      if (!it || !(q > 0)) return;
      if (q > Number(it.qty)) { K.err = 'low'; return rr(); }
      return run('mat', async () => { const r = await api.use(K.pid, it, q); K.uses.unshift(r.m); it.qty = r.left != null ? r.left : Number(it.qty) - q; });
    }
    if (a === 'pk-save') {
      const name = val('pkname').trim(), total = parseInt(val('pktotal'), 10), pr = val('pkprice');
      if (name.length < 2 || !(total >= 1 && total <= 200)) { K.err = 'pack'; return rr(); }
      return run('pack', async () => { K.packs.unshift(await api.addPack(K.pid, name, total, pr === '' ? null : Number(pr))); K.form = false; });
    }
    if (a === 'pk-sess') return run('pack', async () => { K.puses.push(await api.usePack(K.pid, el.dataset.id)); });
    if (a === 'pk-undo') return run('pack', async () => { await api.undo(el.dataset.id); K.puses = K.puses.filter(x => x.id !== el.dataset.id); });
    if (a === 'pk-del') return run('pack', async () => { await api.delPack(el.dataset.id); K.packs = K.packs.filter(x => x.id !== el.dataset.id); });
  }
  window.RafiqPacks = { card, handle, state: K };
})();
