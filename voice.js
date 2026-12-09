// v47: النظام الصوتي
// ١) الإملاء الصوتي: زر ميكروفون يظهر عند الكتابة في أي حقل نصي طويل، ويحوّل الكلام إلى نص في الحقل نفسه.
// ٢) محرك استماع مشترك يستخدمه «كاتب الجلسة الذكي» في ملف المريض (patients.js).
// يعتمد على خاصية التعرف على الكلام في المتصفح (Chrome / Edge / Safari). لا يُحفظ أي تسجيل صوتي في العيادة الذكية.
(function () {
  const I18 = window.RAFIQ_I18N || {}, AR = (I18.lang || 'ar') !== 'en';
  const T = AR ? {
    btn: 'إملاء', stop: 'إيقاف', listening: 'أستمع…', ok_title: 'الإملاء الصوتي',
    ok_body: 'يحوّل كلامك إلى نص في الحقل الذي تكتب فيه. يعالج الصوتَ متصفحُك عبر خدمة التعرف على الكلام الخاصة به، ولا يُحفظ أي تسجيل في العيادة الذكية. يمكنك إيقاف الخاصية من «حسابي».',
    ok_yes: 'تفعيل الإملاء', ok_no: 'ليس الآن', denied: 'اسمح للمتصفح باستخدام الميكروفون ثم حاول مرة أخرى.', net: 'تعذّر الاتصال بخدمة التعرف على الكلام. تحقق من الإنترنت.',
    nomic: 'لم يُعثر على ميكروفون في هذا الجهاز.'
  } : {
    btn: 'Dictate', stop: 'Stop', listening: 'Listening…', ok_title: 'Voice dictation',
    ok_body: 'Turns your speech into text in the field you are typing in. Your browser processes the audio through its own speech recognition service, and no recording is stored in Smart Clinic. You can turn this off under “My account”.',
    ok_yes: 'Enable dictation', ok_no: 'Not now', denied: 'Allow the browser to use the microphone, then try again.', net: 'Could not reach the speech recognition service. Check your connection.',
    nomic: 'No microphone was found on this device.'
  };
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const supported = !!SR;
  const LS_OK = 'sc_voice_ok', LS_OFF = 'sc_voice_off';
  const ls = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} } };
  const enabled = () => supported && ls.get(LS_OFF) !== '1';
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MIC = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';

  // ---------- محرك الاستماع المشترك ----------
  // listen({ lang, onFinal(text), onInterim(text), onState(on), onError(code) }) → { stop() }
  function listen(h) {
    if (!supported) { if (h.onError) h.onError('unsupported'); return { stop() {} }; }
    const android = /Android/i.test(navigator.userAgent);
    let want = true, rec = null, restarts = 0;
    const begin = () => {
      rec = new SR();
      rec.lang = h.lang || (AR ? 'ar-SA' : 'en-US');
      rec.continuous = !android; // على أندرويد يكرر الوضع المتصل النص، فنعيد التشغيل بعد كل جملة
      rec.interimResults = true; rec.maxAlternatives = 1;
      const seen = new Set();
      rec.onresult = (ev) => {
        let interim = '';
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const r = ev.results[i], tx = (r[0] && r[0].transcript) || '';
          if (r.isFinal) { if (!seen.has(i)) { seen.add(i); const s = tx.trim(); if (s && h.onFinal) h.onFinal(s); } }
          else interim += tx;
        }
        if (h.onInterim) h.onInterim(interim.trim());
      };
      rec.onerror = (ev) => {
        const c = ev && ev.error;
        if (c === 'no-speech' || c === 'aborted') return;
        want = false; if (h.onError) h.onError(c === 'not-allowed' || c === 'service-not-allowed' ? 'denied' : c === 'audio-capture' ? 'nomic' : c === 'network' ? 'net' : 'other');
      };
      rec.onend = () => {
        if (h.onInterim) h.onInterim('');
        if (want && restarts < 200) { restarts++; try { begin(); return; } catch (e) {} }
        want = false; if (h.onState) h.onState(false);
      };
      rec.start();
    };
    try { begin(); if (h.onState) h.onState(true); } catch (e) { want = false; if (h.onError) h.onError('other'); if (h.onState) h.onState(false); }
    return { stop() { want = false; try { if (rec) rec.stop(); } catch (e) {} } };
  }

  // ---------- الإملاء في الحقول ----------
  let target = null, ctl = null, on = false, fab = null, tip = null, hideT = 0;
  const isField = (el) => !!el && el.tagName === 'TEXTAREA' && !el.readOnly && !el.disabled && !el.closest('[data-no-voice]');
  function ui() {
    if (fab) return;
    fab = document.createElement('button'); fab.type = 'button'; fab.id = 'voicefab'; fab.className = 'voicefab noprint'; fab.hidden = true;
    tip = document.createElement('div'); tip.id = 'voicetip'; tip.className = 'voicetip noprint'; tip.hidden = true; tip.setAttribute('aria-live', 'polite');
    document.body.appendChild(tip); document.body.appendChild(fab);
    // لا نأخذ التركيز من الحقل عند الضغط على الزر
    fab.addEventListener('pointerdown', (e) => e.preventDefault());
    fab.addEventListener('mousedown', (e) => e.preventDefault());
    fab.addEventListener('click', () => (on ? stop() : ask()));
    paint();
  }
  function paint() { if (!fab) return; fab.classList.toggle('on', on); fab.setAttribute('aria-pressed', on ? 'true' : 'false'); fab.innerHTML = MIC + '<span>' + esc(on ? T.stop : T.btn) + '</span>'; }
  function say(text, sticky) { if (!tip) return; tip.textContent = text || ''; tip.hidden = !text; if (text && !sticky) { clearTimeout(say.t); say.t = setTimeout(() => { if (!on) tip.hidden = true; }, 4000); } }
  function show() { ui(); clearTimeout(hideT); fab.hidden = false; }
  function hide() { if (fab && !on) { fab.hidden = true; if (tip) tip.hidden = true; } }
  function append(text) {
    if (!target || !document.contains(target)) return stop();
    const v = target.value, sep = v && !/\s$/.test(v) ? ' ' : '';
    target.value = v + sep + text;
    target.dispatchEvent(new Event('input', { bubbles: true }));
    try { target.scrollTop = target.scrollHeight; } catch (e) {}
  }
  function start() {
    if (!target || !document.contains(target)) return;
    ctl = listen({
      onFinal: append,
      onInterim: (s) => { if (on) say(s || T.listening, true); },
      onState: (s) => { on = s; paint(); if (!s) { ctl = null; if (tip) tip.hidden = true; if (!isField(document.activeElement)) hide(); } else say(T.listening, true); },
      onError: (c) => say(c === 'denied' ? T.denied : c === 'nomic' ? T.nomic : c === 'net' ? T.net : '')
    });
  }
  function stop() { if (ctl) ctl.stop(); else { on = false; paint(); } }
  function ask() {
    if (ls.get(LS_OK) === '1') return start();
    const keep = target;
    const wrap = document.createElement('div'); wrap.className = 'accsheet voiceask noprint';
    wrap.innerHTML = '<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="voice-h"><h2 id="voice-h">' + esc(T.ok_title) + '</h2><p class="small">' + esc(T.ok_body) + '</p><button type="button" class="btn primary" data-v="y">' + esc(T.ok_yes) + '</button><button type="button" class="btn ghost" data-v="n">' + esc(T.ok_no) + '</button></div>';
    wrap.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b && e.target !== wrap) return;
      wrap.remove();
      if (b && b.dataset.v === 'y') { ls.set(LS_OK, '1'); target = keep; if (target && document.contains(target)) { try { target.focus(); } catch (x) {} start(); } }
    });
    document.body.appendChild(wrap);
  }
  if (supported) {
    document.addEventListener('focusin', (e) => { if (!enabled()) return; if (isField(e.target)) { if (on && target !== e.target) stop(); target = e.target; show(); } });
    document.addEventListener('focusout', () => { clearTimeout(hideT); hideT = setTimeout(() => { if (!on && !isField(document.activeElement)) hide(); }, 300); });
    window.addEventListener('pagehide', () => stop());
  }

  window.RafiqVoice = {
    supported, listen, enabled,
    setEnabled(v) { ls.set(LS_OFF, v ? null : '1'); if (!v) { stop(); hide(); } },
    stopDictation: stop
  };
})();
