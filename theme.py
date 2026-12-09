#!/usr/bin/env python3
"""يحوّل الألوان المكتوبة مباشرة في style.css إلى متغيرات، ويولّد قيم الوضع الليلي منها.
التشغيل:  python3 theme.py      (آمن لإعادة التشغيل؛ شغّله بعد إضافة أي لون جديد إلى style.css)

- كل لون يُسمّى بحسب دوره: --bg-xxxxxx للخلفيات، --fg-xxxxxx للنصوص، --bd-xxxxxx للحدود.
- قيم الوضع النهاري هي الألوان الأصلية نفسها، فلا يتغير شيء في المظهر الحالي.
- قيم الوضع الليلي تُحسب آلياً: الخلفيات الفاتحة تصير داكنة، والنصوص الداكنة تصير فاتحة، والألوان المشبعة تبقى.
"""
import colorsys, pathlib, re

F = pathlib.Path(__file__).parent / "style.css"
START, END = "/* THEME-VARS-START (مولّد آلياً بـ theme.py — لا تعدّله يدوياً) */", "/* THEME-VARS-END */"
ROLE = {"background": "bg", "background-color": "bg", "color": "fg", "caret-color": "fg", "-webkit-text-fill-color": "fg",
        "outline": "bd", "outline-color": "bd"}
TEXT_VARS = {"brand": "t-brand", "brand-d": "t-brand-d", "err": "t-err"}  # نفس اللون نهاراً، وأفتح ليلاً عند استخدامه نصاً


def role_of(prop):
    if prop in ROLE:
        return ROLE[prop]
    if prop.startswith("border") and "radius" not in prop and "spacing" not in prop and "collapse" not in prop:
        return "bd"
    return None


def norm(h):
    h = h.lower().lstrip("#")
    return "".join(c * 2 for c in h) if len(h) == 3 else h


def hsl(h6):
    r, g, b = (int(h6[i:i + 2], 16) / 255 for i in (0, 2, 4))
    hh, ll, ss = colorsys.rgb_to_hls(r, g, b)
    return hh, ss, ll


def hexof(h, s, l):
    r, g, b = colorsys.hls_to_rgb(h % 1, max(0, min(1, l)), max(0, min(1, s)))
    return "#%02x%02x%02x" % (round(r * 255), round(g * 255), round(b * 255))


def dark(role, h6):
    h, s, l = hsl(h6)
    if s < 0.08:  # الرماديات تأخذ مسحة خضراء خفيفة تناسب هوية التطبيق
        h, tint = 170 / 360, 0.10
    else:
        tint = None
    if role == "bg":
        if l >= 0.6:
            return hexof(h, tint if tint is not None else min(s, 0.32), 0.10 + (1 - l) * 0.35)
        if l <= 0.2:
            return hexof(h, s if tint is None else tint, l + 0.03)
        return hexof(h, s, l * 0.92) if s > 0.45 else hexof(h, s if tint is None else tint, 0.22 + (0.6 - l) * 0.1)
    if role == "fg":
        if l >= 0.45:
            return "#" + h6
        return hexof(h, tint if tint is not None else min(s, 0.55), 0.92 - l * 0.6)
    # bd
    if l > 0.97:
        return "#" + h6
    if l >= 0.6:
        return hexof(h, tint if tint is not None else min(s, 0.30), 0.22 + (1 - l) * 0.30)
    return "#" + h6


def main():
    css = F.read_text(encoding="utf-8")
    if START in css:
        a, b = css.index(START), css.index(END) + len(END)
        css = css[:a] + css[b:].lstrip("\n")

    def decl(m):
        prop, val = m.group(1).lower(), m.group(2)
        role = role_of(prop)
        if not role:
            return m.group(0)
        val = re.sub(r"#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b", lambda x: "var(--%s-%s)" % (role, norm(x.group(1))), val)
        if role == "fg":
            val = re.sub(r"var\(--(brand-d|brand|err)\)", lambda x: "var(--%s)" % TEXT_VARS[x.group(1)], val)
        return m.group(1) + ":" + val

    css = re.sub(r"(?<![\w-])([a-zA-Z-]+)\s*:\s*([^;{}]+)(?=[;}])", decl, css)

    used = sorted(set(re.findall(r"var\(--(bg|fg|bd)-([0-9a-f]{6})\)", css)))
    light = "".join("--%s-%s:#%s;" % (r, h, h) for r, h in used) + "--t-brand:#0F766E;--t-brand-d:#0F4C47;--t-err:#B91C1C"
    night = ("--ink:#E4ECEA;--muted:#9BADAA;--line:#253330;--bg:#0C1413;--card:#141E1C;--brand-s:#12302C;--warn:#33290F;"
             "--shadow:0 1px 2px rgba(0,0,0,.5),0 6px 18px rgba(0,0,0,.45);--t-brand:#3FC7B8;--t-brand-d:#7FD8CC;--t-err:#F87171;"
             + "".join("--%s-%s:%s;" % (r, h, dark(r, h)) for r, h in used) + "color-scheme:dark")
    block = "%s\n:root{%s}\n@media screen{html[data-theme=dark]{%s}}\n%s\n" % (START, light, night, END)
    F.write_text(block + css, encoding="utf-8")
    print("style.css: %d لوناً محوّلاً إلى متغيرات" % len(used))


if __name__ == "__main__":
    main()
