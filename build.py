#!/usr/bin/env python3
"""يبني bundle.js من ملفات التطبيق بالترتيب الصحيح، ويتحقق من سلامة الصياغة.
التشغيل:  python3 build.py
يجب تشغيله بعد أي تعديل على ملفات JavaScript وقبل الرفع."""
import subprocess, sys, pathlib

ORDER = """config.js ar.js en.js i18n.js store.js store2.js store3.js store4.js store5.js store6.js store7.js
store8.js store9.js store10.js store11.js store12.js explain-data.js qr.js sched.js patients.js team.js admin.js
growth.js more.js link.js extra.js board.js company.js tpl.js labview.js lab.js addons.js hr.js account.js acc.js
voice.js ui.js app.js""".split()

root = pathlib.Path(__file__).parent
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
