// استبيان المريض قبل الدخول (برابط الموعد، بدون تسجيل دخول)
(function () {
  const store = window.RafiqStore;
  const L = window.RAFIQ_I18N.cur;
  const t = (k, v) => { let s = L[k] != null ? L[k] : k; if (v) for (const n in v) s = String(s).split('{' + n + '}').join(v[n]); return s; };
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const root = document.getElementById('app');
  const QS = new URLSearchParams(location.search);
  const token = QS.get('t') || '';
  // v46: رابط المريض نفسه (بلا موعد) للمرضى المضافين يدوياً
  const ptoken = QS.get('p') || '', pdep = QS.get('d') || '';
  const HIST = ['diabetes', 'hypertension', 'heart', 'blood_thinners', 'allergy', 'pregnant', 'smoker'];

  const S = { info: null, err: '', busy: false, done: false,
    sex: null, h: {}, allergy_text: '', meds: '', changed: null, newpain: null,
    c: { has_pain: null, area: null, severity: null, duration: null, triggers: [], swelling: null, reason: null, notes: '', text: '' } };

  const dental = () => S.info && S.info.specialty === 'dental';
  const showHistory = () => S.info.first_visit || S.changed === true;
  const showComplaint = () => S.info.first_visit || S.newpain === true;

  const yn = (act, val, key) => `<div class="yn">
    <button type="button" class="chip ${val === true ? 'sel' : ''}" data-act="${act}" data-k="${key || ''}" data-v="1">${esc(t('yes'))}</button>
    <button type="button" class="chip ${val === false ? 'sel' : ''}" data-act="${act}" data-k="${key || ''}" data-v="0">${esc(t('no'))}</button></div>`;
  const pick = (act, map, cur, multi) => `<div class="grid2">${Object.keys(map).map(k => {
    const on = multi ? cur.includes(k) : cur === k;
    return `<button type="button" class="chip ${on ? 'sel' : ''}" data-act="${act}" data-v="${k}" aria-pressed="${on}">${esc(map[k])}</button>`; }).join('')}</div>`;
  const q = (label, body, missing) => `<div class="q ${missing ? 'missing' : ''}"><p class="ql">${esc(label)}</p>${body}</div>`;

  function missing() {
    const m = [];
    if (showHistory()) {
      if (S.info.first_visit && !S.sex) m.push('sex');
      HIST.forEach(k => { if (k === 'pregnant' && S.sex !== 'f') return; if (S.h[k] == null) m.push(k); });
    }
    if (!S.info.first_visit) { if (S.changed == null) m.push('changed'); if (S.newpain == null) m.push('newpain'); }
    if (showComplaint()) {
      if (dental()) { if (S.c.has_pain == null) m.push('has_pain'); else if (S.c.has_pain && !S.c.severity) m.push('severity'); else if (S.c.has_pain === false && !S.c.reason) m.push('reason'); }
      else if (!S.c.text.trim()) m.push('text');
    }
    return m;
  }

  function render() {
    if (!S.info) { root.innerHTML = `<main class="wrap narrow center"><span class="logo big"></span><p class="muted">${esc(S.err || t('b_loading'))}</p></main>`; return; }
    const i = S.info;
    const head = `<header class="bhead"><span class="logo big"></span><div><h1>${esc(i.org)}</h1><p>${esc(t('in_title'))}</p></div></header>`;
    if (S.done || i.already_done || !i.open) {
      const msg = S.done ? [t('in_done'), t('in_done_sub')] : i.already_done ? [t('in_done'), t('in_already')] : ['', t('in_closed')];
      root.innerHTML = `${head}<main class="wrap narrow center">${S.done || i.already_done ? `<div class="okc"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5L19 7"/></svg></div>` : ''}<h1>${esc(msg[0])}</h1><p class="muted">${esc(msg[1])}</p></main>`;
      return;
    }
    const miss = S.tried ? missing() : [];
    const when = i.starts_at ? new Intl.DateTimeFormat(window.RAFIQ_I18N.loc, { weekday: 'long', hour: 'numeric', minute: '2-digit' }).format(new Date(i.starts_at)) : '';
    let html = `<h1>${esc(t('in_hello', { name: i.patient_first_name }))}</h1>
      <p class="muted">${esc(t('in_sub'))}</p>${when ? `<p class="note small">${esc(t('in_appt', { when, doctor: i.doctor || '' }))}</p>` : ''}`;

    if (!i.first_visit) {
      html += `<section class="bsec"><h2>${esc(t('in_followup'))}</h2>
        ${q(t('f_changed'), yn('changed', S.changed), miss.includes('changed'))}
        ${q(t('f_newpain'), yn('newpain', S.newpain), miss.includes('newpain'))}</section>`;
    }
    if (showHistory()) {
      html += `<section class="bsec"><h2>${esc(t('in_history'))}</h2>`;
      if (i.first_visit) html += q(t('in_sex'), `<div class="yn"><button type="button" class="chip ${S.sex === 'm' ? 'sel' : ''}" data-act="sex" data-v="m">${esc(t('in_male'))}</button><button type="button" class="chip ${S.sex === 'f' ? 'sel' : ''}" data-act="sex" data-v="f">${esc(t('in_female'))}</button></div>`, miss.includes('sex'));
      HIST.forEach(k => {
        if (k === 'pregnant' && S.sex !== 'f') return;
        html += q(t('h_' + k), yn('h', S.h[k], k), miss.includes(k));
        if (k === 'allergy' && S.h.allergy) html += `<label class="field"><span>${esc(t('allergy_what'))}</span><input data-act="txt" data-k="allergy_text" value="${esc(S.allergy_text)}"></label>`;
      });
      html += `<label class="field"><span>${esc(t('meds'))}</span><input data-act="txt" data-k="meds" value="${esc(S.meds)}"></label></section>`;
    }
    if (showComplaint()) {
      html += `<section class="bsec"><h2>${esc(t('in_complaint'))}</h2>`;
      if (dental()) {
        html += q(t('c_pain'), yn('c', S.c.has_pain, 'has_pain'), miss.includes('has_pain'));
        if (S.c.has_pain) {
          html += q(t('c_area'), pick('area', L.areas, S.c.area));
          html += q(t('c_severity'), `<div class="sev">${[...Array(10)].map((_, n) => `<button type="button" class="chip ${S.c.severity === n + 1 ? 'sel hot' : ''}" data-act="sev" data-v="${n + 1}">${n + 1}</button>`).join('')}</div>`, miss.includes('severity'));
          html += q(t('c_duration'), pick('dur', L.durations, S.c.duration));
          html += q(t('c_triggers'), pick('trig', L.triggers, S.c.triggers, true));
          html += q(t('c_swelling'), yn('c', S.c.swelling, 'swelling'));
        } else if (S.c.has_pain === false) {
          html += q(t('c_reason'), pick('reason', L.reasons, S.c.reason), miss.includes('reason'));
        }
        html += `<label class="field"><span>${esc(t('c_notes'))}</span><textarea data-act="txt" data-k="c.notes" rows="2">${esc(S.c.notes)}</textarea></label>`;
      } else {
        html += `<label class="field ${miss.includes('text') ? 'missing' : ''}"><span>${esc(t('c_text'))}</span><textarea data-act="txt" data-k="c.text" rows="3">${esc(S.c.text)}</textarea></label>`;
        html += q(t('c_duration'), pick('dur', L.durations, S.c.duration));
      }
      html += `</section>`;
    }
    html += `${S.err ? `<p class="err" role="alert">${esc(S.err)}</p>` : ''}
      <button class="btn primary" data-act="send" ${S.busy ? 'disabled' : ''}>${esc(S.busy ? t('saving') : t('in_send'))}</button>`;
    root.innerHTML = `${head}<main class="wrap narrow">${html}</main>`;
  }

  root.addEventListener('input', (e) => {
    const el = e.target; if (el.dataset.act !== 'txt') return;
    const k = el.dataset.k; if (k.startsWith('c.')) S.c[k.slice(2)] = el.value; else S[k] = el.value;
  });

  root.addEventListener('click', async (e) => {
    const el = e.target.closest('[data-act]'); if (!el || el.dataset.act === 'txt') return;
    const a = el.dataset.act, v = el.dataset.v, k = el.dataset.k, b = v === '1';
    if (a === 'sex') S.sex = v;
    else if (a === 'h') S.h[k] = b;
    else if (a === 'changed') S.changed = b;
    else if (a === 'newpain') S.newpain = b;
    else if (a === 'c') S.c[k] = b;
    else if (a === 'area') S.c.area = v;
    else if (a === 'sev') S.c.severity = +v;
    else if (a === 'dur') S.c.duration = v;
    else if (a === 'reason') S.c.reason = v;
    else if (a === 'trig') S.c.triggers = S.c.triggers.includes(v) ? S.c.triggers.filter(x => x !== v) : S.c.triggers.concat(v);
    else if (a === 'send') {
      S.tried = true;
      if (missing().length) { S.err = t('in_required'); render(); const m = root.querySelector('.missing'); if (m) m.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
      const answers = { v: 1, specialty: S.info.specialty };
      if (S.info.first_visit) answers.sex = S.sex; else { answers.changed = S.changed; answers.new_complaint = S.newpain; }
      if (showHistory()) answers.history = Object.assign({}, S.h, { allergy_text: S.allergy_text.trim(), meds: S.meds.trim() });
      if (showComplaint()) answers.complaint = dental() ? Object.assign({}, S.c, { notes: S.c.notes.trim(), text: undefined }) : { text: S.c.text.trim(), duration: S.c.duration };
      S.busy = true; S.err = ''; render();
      try { if (ptoken) await store.submitIntakeP(ptoken, answers); else await store.submitIntake(token, answers); S.done = true; } catch (err) { S.err = window.RAFIQ_I18N.err(err.message) || t('err_generic'); }
      S.busy = false; render(); window.scrollTo(0, 0); return;
    }
    else return;
    if (S.tried) S.err = missing().length ? t('in_required') : '';
    render();
  });

  (async function init() {
    document.title = t('in_title') + ' — ' + t('app_name');
    try { S.info = ptoken ? await store.intakeInfoP(ptoken, pdep) : token ? await store.intakeInfo(token) : null; } catch (e) { S.info = null; }
    if (!S.info) { S.err = t('in_closed'); }
    render();
  })();
})();
