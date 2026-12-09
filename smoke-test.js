// اختبار تصفح آلي سريع قبل كل رفع (الوضع التجريبي فقط — لا يلمس بيانات حقيقية).
// المتطلبات: Node.js وحزمة playwright ومتصفح Chrome.
// التشغيل من مجلد المشروع:
//   python3 -m http.server 8770 --bind 127.0.0.1 &      ثم      node smoke-test.js
// يفتح التطبيق بالوضع التجريبي، ينشئ عيادة تجريبية، يزور كل قسم على مقاس الكمبيوتر والهاتف،
// ويفشل (رمز خروج 1) إذا ظهر أي خطأ JavaScript أو تعذّر فتح قسم.
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://127.0.0.1:8770/';
const DEMO_CFG = "window.RAFIQ_CONFIG = { SUPABASE_URL: '', SUPABASE_ANON_KEY: '', DEFAULT_LOCALE: 'ar' };";

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar-SA' });
  const errors = [];
  const newPage = async (vp) => {
    const page = await ctx.newPage(); if (vp) await page.setViewportSize(vp);
    page.on('pageerror', e => errors.push('خطأ في الصفحة: ' + String(e).slice(0, 200)));
    await page.route('**/*', async r => {
      const u = r.request().url();
      if (!u.startsWith(BASE)) return r.abort();                                  // لا اتصال خارجي
      if (/\/bundle\.js/.test(u)) {                                               // نفس الكود، بإعدادات الوضع التجريبي
        const b = fs.readFileSync(__dirname + '/bundle.js', 'utf8'), i = b.indexOf('window.RAFIQ_CONFIG'), j = b.indexOf('};', i) + 2;
        return r.fulfill({ contentType: 'application/javascript', body: b.slice(0, i) + DEMO_CFG + b.slice(j) });
      }
      if (/\/config\.js/.test(u)) return r.fulfill({ contentType: 'application/javascript', body: DEMO_CFG });
      return r.continue();
    });
    return page;
  };
  const click = async (page, sel, name) => {
    try { const el = page.locator(sel + ':visible').first(); await el.waitFor({ timeout: 5000 }); await el.click(); await page.waitForTimeout(500); }
    catch (e) { errors.push('تعذّر فتح: ' + (name || sel)); }
  };

  const page = await newPage();
  await page.goto(BASE + 'app.html'); await page.waitForTimeout(500);
  await page.fill('input[name=email]', 'demo@example.com'); await page.press('input[name=email]', 'Enter'); await page.waitForTimeout(400);
  await page.fill('input[name=code]', '123456'); await page.press('input[name=code]', 'Enter'); await page.waitForTimeout(600);
  await click(page, '[data-act=kind][data-v=clinic]'); await click(page, '[data-act=next]');
  await click(page, '[data-act=spec][data-v=dental]'); await click(page, '[data-act=next]');
  await page.fill('input[name=name]', 'عيادة تجريبية'); await page.fill('input[name=display]', 'د. تجربة');
  await page.press('input[name=display]', 'Enter'); await page.waitForTimeout(400);
  await click(page, '[data-act=agree]'); await click(page, '[data-act=create]', 'إنشاء العيادة'); await page.waitForTimeout(800);
  if (!(await page.locator('.hero h1').count())) errors.push('لم تظهر الرئيسية بعد إنشاء العيادة');

  for (const [name, sel] of [
    ['المواعيد', '.sidenav [data-act=open-sched]'], ['المرضى', '.sidenav [data-act=open-patients]'], ['فريق العمل', '.sidenav [data-act=open-team]'],
    ['الموارد البشرية', '.sidenav [data-act=h-open]'], ['المحاسبة', '.sidenav [data-act=f-open]'], ['القوالب', '.sidenav [data-act=v-open]'],
    ['المالية', '.sidenav [data-act=g-open][data-v=finance]'], ['متابعة المرضى', '.sidenav [data-act=g-open][data-v=recall]'],
    ['الإعدادات', '.sidenav [data-act=g-open][data-v=settings]'], ['المخزون', '.sidenav [data-act=x-open][data-v=inventory]'],
    ['لوحة الأداء', '.sidenav [data-act=x-open][data-v=kpi]'], ['الشعار ← الرئيسية', 'button.sbrand'], ['حسابي', '.sidenav [data-acc=open]'],
  ]) await click(page, sel, name);
  if (!(await page.locator('#accsheet .accrow').count())) errors.push('صفحة حسابي لم تفتح');
  await page.keyboard.press('Escape');

  const m = await newPage({ width: 390, height: 844 });
  await m.goto(BASE + 'app.html'); await m.waitForTimeout(900);
  await click(m, '.bnav [data-act=open-sched]', 'الهاتف: المواعيد'); await click(m, '.bnav [data-act=open-patients]', 'الهاتف: المرضى');
  await click(m, '.bnav [data-act=more-menu]', 'الهاتف: المزيد'); await click(m, '.moresheet [data-act=g-open][data-v=settings]', 'الهاتف: الإعدادات');
  await click(m, '.top .brandbtn', 'الهاتف: الشعار');

  const slug = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem('rafiq_demo_v1')).org.booking_slug; } catch (e) { return ''; } });
  const pub = await newPage({ width: 390, height: 844 });
  await pub.goto(BASE + 'book.html?s=' + slug); await pub.waitForTimeout(800);
  if (!(await pub.locator('.bhead h1').count())) errors.push('صفحة الحجز العامة لم تُعرض');

  await browser.close();
  if (errors.length) { console.error('فشل الاختبار:\n- ' + errors.join('\n- ')); process.exit(1); }
  console.log('نجح الاختبار: كل الأقسام فُتحت بلا أخطاء.');
})().catch(e => { console.error('تعذّر تشغيل الاختبار:', String(e).slice(0, 300)); process.exit(1); });
