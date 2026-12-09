// صفحة العيادة العامة: الأطباء والخدمات والتقييمات وزر الحجز
(function () {
  const { t, esc, loading, msg, qs, dr, L } = window.RafiqPub;
  const store = window.RafiqStore, root = document.getElementById('app'), slug = qs('s');
  if (store && store.applyOrgLogo) store.applyOrgLogo(slug);
  const stars = (n) => '★★★★★'.slice(0, Math.round(n)) + '☆☆☆☆☆'.slice(0, 5 - Math.round(n));
  function view(c) {
    const book = 'book.html?s=' + encodeURIComponent(c.booking_slug);
    const spec = (s) => (L.specialties || {})[s] || s || '';
    const country = ((L.countries || {})[c.country] || [])[0] || '';
    return `<header class="bhead"><span class="logo big"></span><div><h1>${esc(c.name)}</h1><p>${esc([c.city, country].filter(Boolean).join(' · '))}</p></div></header>
    <main class="wrap narrow clinicpage">
      ${c.rating && c.rating.count ? `<p class="cprate"><span class="stars">${stars(c.rating.avg)}</span> <b>${esc(c.rating.avg)}</b> <small class="muted">${esc(t('rv_count', { n: c.rating.count }))}</small></p>` : ''}
      <p class="tags2">${(c.specialties || []).map(s => `<span class="tag soft">${esc(spec(s))}</span>`).join('')}</p>
      <a class="btn primary big" href="${esc(book)}">${esc(t('cl_book'))}</a>
      ${c.about ? `<section class="card"><h2>${esc(t('cl_about'))}</h2><p>${esc(c.about).replace(/\n/g, '<br>')}</p></section>` : ''}
      ${(c.doctors || []).length ? `<section class="card"><h2>${esc(t('cl_doctors'))}</h2>${c.doctors.map(d => `<div class="kv"><span>${esc(dr(d.name))}</span><b>${esc(spec(d.specialty))}</b></div>`).join('')}</section>` : ''}
      ${(c.services || []).length ? `<section class="card"><h2>${esc(t('cl_services'))}</h2><div class="svc">${c.services.map(s => `<span class="tag soft">${esc(s.name)}</span>`).join('')}</div></section>` : ''}
      ${(c.reviews || []).length ? `<section class="card"><h2>${esc(t('cl_reviews'))}</h2>${c.reviews.map(r => `<div class="rvrow"><span class="stars">${stars(r.rating)}</span><p>«${esc(r.comment)}»</p><small class="muted">${esc(r.name)}</small></div>`).join('')}</section>` : ''}
      ${c.phone || c.address || c.maps_url || c.whatsapp ? `<section class="card"><h2>${esc(t('cl_contact'))}</h2>
        ${c.phone ? `<div class="kv"><span>${esc(t('cp_phone'))}</span><b><a href="tel:${esc(String(c.phone).replace(/[^\d+]/g, ''))}" dir="ltr">${esc(c.phone)}</a></b></div>` : ''}
        ${c.whatsapp ? `<a class="btn block wa" href="https://wa.me/${esc(String(c.whatsapp).replace(/\D/g, ''))}" target="_blank" rel="noopener">${esc(t('cl_whatsapp'))}</a>` : ''}
        ${c.address ? `<div class="kv"><span>${esc(t('cp_address'))}</span><b>${esc(c.address)}</b></div>` : ''}
        ${c.maps_url ? `<a class="btn block" href="${esc(c.maps_url)}" target="_blank" rel="noopener">📍 ${esc(t('cl_map'))}</a>` : ''}</section>` : ''}
      <a class="btn primary" href="${esc(book)}">${esc(t('cl_book'))}</a>
    </main>`;
  }
  (async () => {
    root.innerHTML = loading();
    let c = null; try { c = slug ? await store.clinicPage(slug) : null; } catch (e) { c = null; }
    if (!c) { root.innerHTML = msg('', t('b_invalid')); return; }
    document.title = c.name + ' — ' + t('cl_book');
    root.innerHTML = view(c);
  })();
})();
