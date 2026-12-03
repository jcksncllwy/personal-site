#!/usr/bin/env python3
"""Build sets/best-in-jest.js from final-rounds.json and imgs/picks-*.json; convert picked images into img/."""
import glob, json, os, subprocess, sys
SCRATCH, APP = sys.argv[1], sys.argv[2]
rounds = json.load(open(os.path.join(SCRATCH, "final-rounds.json")))
picks = {}
for f in sorted(glob.glob(os.path.join(SCRATCH, "imgs", "picks-*.json"))):
    try: picks.update(json.load(open(f)))
    except Exception as e: print("bad picks file", f, e)
os.makedirs(os.path.join(APP, "img"), exist_ok=True); os.makedirs(os.path.join(APP, "sets"), exist_ok=True)
have = 0
def character(c):
    global have
    out = {"name": c["name"]}
    if c.get("source"): out["source"] = c["source"]
    p = picks.get(c["slug"])
    dest = os.path.join(APP, "img", c["slug"] + ".webp")
    if p and p.get("quality") != "none" and p.get("file") and os.path.exists(p["file"]):
        if not os.path.exists(dest) or os.path.getmtime(dest) < os.path.getmtime(p["file"]):
            subprocess.run(["magick", p["file"] + "[0]", "-background", "white", "-alpha", "remove", "-alpha", "off",
                            "-resize", "800x800>", "-quality", "80", dest], check=True)
        out["img"] = "img/" + c["slug"] + ".webp"
        have += 1
    elif c.get("wiki"):
        out["wiki"] = c["wiki"]
    return out
pairs = [{"hint": r["hint"], "a": character(r["a"]), "b": character(r["b"]), "ep": r["episode"]} for r in rounds]
js = ("// Generated from The Best in Jest's \"GUESS THE CHARACTER\" episodes 1–32 (youtube.com/@TheBestInJest).\n"
      "// Rounds were read from the episode captions; pictures were picked from Fandom wikis and Wikipedia.\n\n"
      "export const BEST_IN_JEST = " + json.dumps({
          "id": "best-in-jest", "builtIn": True, "name": "The Best in Jest",
          "description": "Every round from The Best in Jest's Guess the Character, episodes 1–32.",
          "pairs": pairs}, indent=1, ensure_ascii=False) + ";\n")
open(os.path.join(APP, "sets", "best-in-jest.js"), "w").write(js)
print(len(pairs), "pairs;", have, "of", 2 * len(pairs), "character slots have a hosted picture")
