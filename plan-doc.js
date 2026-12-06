// مستند خطة العلاج الكامل (للطبيب فقط): الخطة الأصلية والتوقيع الأول وسجل التعديلات المعتمدة بتواريخها
(function () {
  const I = window.RAFIQ_I18N, store = window.RafiqStore, root = document.getElementById('app');
  const id = new URLSearchParams(location.search).get('id') || '';
  let L = I.cur;
  const t = (k, v) => { let s = L[k] != null ? L[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  (async () => {
    root.innerHTML = window.RafiqPub.loading();
    let d = null; try { d = await store.getPlanDoc(id); } catch (e) { d = null; }
    if (!d || !d.plan) { root.innerHTML = window.RafiqPub.msg('', t('pr_need_login')); return; }
    const pl = d.plan, p = d.patient || {}, o = d.org || {}, ch = d.changes || [];
    if (pl.lang && pl.lang !== I.lang) { L = I.pack(pl.lang); document.documentElement.lang = pl.lang; document.documentElement.dir = L.dir; }
    const loc = pl.lang === 'en' ? 'en-GB' : I.loc, fD = new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'long', year: 'numeric' });
    const money = (n) => new Intl.NumberFormat(loc, { maximumFractionDigits: 2 }).format(Number(n || 0)) + ' ' + (!pl.currency || pl.currency === 'SAR' ? t('cur_sar') : pl.currency);
    const tbl = (items, discount, total) => `<table><thead><tr><th>${esc(t('tp_tooth'))}</th><th>${esc(t('tp_proc'))}</th><th>${esc(t('tp_price'))}</th></tr></thead><tbody>
      ${items.map(x => `<tr><td dir="ltr">${esc(x.tooth || '—')}</td><td>${esc(x.procedure)}${x.qty > 1 ? ' ×' + esc(x.qty) : ''}</td><td class="amt">${esc(money(x.price * (x.qty || 1)))}</td></tr>`).join('')}</tbody>
      <tfoot>${Number(discount) > 0 ? `<tr><td colspan="2">${esc(t('tp_discount'))}</td><td class="amt">− ${esc(money(discount))}</td></tr>` : ''}<tr class="tot"><td colspan="2">${esc(t('tp_total'))}</td><td class="amt">${esc(money(total))}</td></tr></tfoot></table>`;
    // الخطة الأصلية = قبل أول تعديل معتمد، وإلا فهي الحالية
    const o0 = ch.length ? { items: ch[0].old_items, discount: ch[0].old_discount, total: ch[0].old_total } : { items: pl.items, discount: pl.discount, total: pl.total };
    document.title = t('pd_title') + ' — ' + (p.full_name || '');
    root.innerHTML = `<div class="bar"><button onclick="window.print()">${esc(t('pr_print'))}</button></div>
    <main class="sheet">
      <header class="hd"><div><b>${esc(o.name || '')}</b><small>${esc([o.city, o.address].filter(Boolean).join(' · '))}${o.public_phone ? ' · <span dir="ltr">' + esc(o.public_phone) + '</span>' : ''}</small></div>
        <small>${esc(p.full_name || '')}<br>${esc(pl.title)}</small></header>
      <h1>${esc(t('pd_title'))}</h1><p class="only">${esc(t('pd_only'))}</p>
      <h2>${esc(t('pd_orig'))}</h2>
      ${tbl(o0.items, o0.discount, o0.total)}
      ${pl.accepted_at ? `<div class="sig"><p class="meta">${esc(t('pd_signed', { d: fD.format(new Date(pl.accepted_at)), n: pl.signer_name || '' }))}</p>${pl.signature ? `<img alt="${esc(t('pd_sig'))}" src="${esc(pl.signature)}">` : ''}</div>` : ''}
      <h2>${esc(t('pd_changes'))}</h2>
      ${ch.length ? ch.map(c => `<div class="chg"><p class="meta"><b>${esc(fD.format(new Date(c.decided_at)))}</b> · ${esc(money(c.old_total))} ← ${esc(money(c.new_total))} · ${esc(t('pd_by', { n: c.signer_name || '' }))}</p>${c.reason ? `<p class="meta">${esc(t('pc_reason_l'))}: ${esc(c.reason)}</p>` : ''}</div>`).join('') : `<p class="meta">${esc(t('pd_none'))}</p>`}
      ${ch.length ? `<h2>${esc(t('pd_current'))}</h2>${tbl(pl.items, pl.discount, pl.total)}${pl.installments ? `<p class="meta">${esc(t('tp_install').replace(/\s*\(.*\)$/, ''))}: ${esc(pl.installments)}</p>` : ''}${pl.notes ? `<p class="meta">${esc(pl.notes)}</p>` : ''}` : ''}
    </main>`;
  })();
})();
