#!/usr/bin/env python3
"""يبني bundle.js من ملفات التطبيق بالترتيب الصحيح، ويتحقق من سلامة الصياغة.
التشغيل:  python3 build.py [رقم الإصدار]
يجب تشغيله بعد أي تعديل على ملفات JavaScript وقبل الرفع."""
import subprocess, sys, pathlib

ORDER = """config.js ar.js en.js i18n.js store.js store2.js store3.js store4.js store5.js store6.js store7.js
store8.js store9.js store10.js store11.js store12.js explain-data.js qr.js sched.js patients.js team.js admin.js
growth.js more.js link.js extra.js board.js company.js tpl.js labview.js lab.js addons.js hr.js chan.js rad.js radup.js dlab.js photos.js nurse.js mods.js tour.js sec.js account.js acc.js
voice.js ui.js app.js""".split()

root = pathlib.Path(__file__).parent

# رقم الإصدار (اختياري):  python3 build.py 45   يحدّث ?v= في كل الصفحات واسم المخزن في sw.js
if len(sys.argv) > 1:
    import re
    v = sys.argv[1]
    assert v.isdigit(), "رقم الإصدار أرقام فقط"
    for f in sorted(root.glob("*.html")):
        t = f.read_text(encoding="utf-8"); n = re.sub(r"\?v=\d+", "?v=" + v, t)
        if n != t: f.write_text(n, encoding="utf-8")
    sw = root / "sw.js"; t = sw.read_text(encoding="utf-8")
    t = re.sub(r"smartclinic-v\d+", "smartclinic-v" + v, t); t = re.sub(r"\?v=\d+", "?v=" + v, t)
    sw.write_text(t, encoding="utf-8")
    print("الإصدار", v)
parts, used = [], []
for name in ORDER:
    f = root / name
    if not f.exists():
        continue  # ملفات تُضاف في إصدارات لاحقة
    r = subprocess.run(["node", "--check", str(f)], capture_output=True, text=True)
    if r.returncode:
        sys.exit(f"خطأ صياغة في {name}:\n{r.stderr}")
    parts.append(f"\n;/* ---- {name} ---- */\n" + f.read_text(encoding="utf-8") + "\n;\n")
    used.append(name)
out = root / "bundle.js"
out.write_text("".join(parts), encoding="utf-8")
r = subprocess.run(["node", "--check", str(out)], capture_output=True, text=True)
if r.returncode:
    sys.exit("خطأ صياغة في bundle.js:\n" + r.stderr)
print(f"bundle.js: {len(used)} ملفاً، {out.stat().st_size/1024:.0f} كيلوبايت")
