# Builds src/questions.js from event.md, plus phone-sized nominee art from art/ if you add it.
# Art is optional: art/map.json maps a nominee name to {"slug", "file"}, with the file in art/.
# Nominees without art get a designed name card.
import json, os, re, subprocess, sys, unicodedata
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
base = root
art = json.load(open(base + "/art/map.json")) if os.path.exists(base + "/art/map.json") else {}
slug = lambda t: re.sub(r"[^a-z0-9]+", "-", unicodedata.normalize("NFKD", t).encode("ascii", "ignore").decode().lower()).strip("-")
text = open(base + "/event.md", encoding="utf-8").read()
qs, fit = [], {}
os.makedirs(root + "/public/art", exist_ok=True)
def picture(name):
    f = art.get(name, {}).get("file")
    if not f or not os.path.exists(f"{base}/art/{f}"): return None, None
    s = art[name]["slug"]
    if s not in fit:
        src, out = f"{base}/art/{f}", f"{root}/public/art/{s}.jpg"
        info = subprocess.run(["sips", "-g", "pixelWidth", "-g", "pixelHeight", src], capture_output=True, text=True).stdout
        w, h = (int(x) for x in re.findall(r"pixel\w+: (\d+)", info))
        subprocess.run(["sips", "-s", "format", "jpeg", "-s", "formatOptions", "78", "--resampleWidth", str(min(w, 400)), src, "--out", out], capture_output=True)
        fit[s] = "whole" if not 0.6 <= w / h <= 0.72 else None
    return f"/art/{s}.jpg", fit[s]
for m in re.finditer(r"^- \*\*(.+?)\*\*: (.+)$", text[text.index("## Award nominees"):text.index("## Before you call")], re.M):
    opts = []
    for n in m[2].split(" | "):
        n = n.strip(); img, f = picture(n)
        o = {"id": slug(n)[:40], "name": n}
        if img: o["img"] = img
        if f: o["fit"] = f
        opts.append(o)
    qs.append({"id": slug(m[1]), "group": "award", "title": m[1], "type": "choice", "writeIn": False, "options": opts})
bonus = text[text.index("## Starting bonus questions"):text.index("## Award nominees")]
for m in re.finditer(r"^\d+\. (.+?) \(((?:[^()]|\([^()]*\))+)\)$", bonus, re.M):
    q = {"id": "bonus-" + slug(m[1])[:24], "group": "bonus", "title": m[1], "type": "choice", "writeIn": False, "options": []}
    if m[2].startswith("number"):
        q["type"] = "number"
        hi = re.search(r"to (\d+)", m[2])
        if hi: q["max"] = int(hi[1])
    else:
        for n in m[2].split(" / "):
            if n == "Write your own": q["writeIn"] = True
            else: q["options"].append({"id": slug(n)[:40], "name": n})
    qs.append(q)
open(root + "/src/questions.js", "w", encoding="utf-8").write("// Made by tools/make-questions.py\nexport const QUESTIONS = " + json.dumps(qs, ensure_ascii=False, indent=1) + ";\n")
print(len([q for q in qs if q["group"] == "award"]), "awards,", len([q for q in qs if q["group"] == "bonus"]), "bonus")
