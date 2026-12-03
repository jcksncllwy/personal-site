#!/usr/bin/env python3
"""Find candidate character images and download review copies.

usage: candidates.py <slug> <name> [--wiki "Wikipedia title"] [--fandom subdomain] [--fandom-title "Page"] [--source "Franchise"] [--url URL ...]
Writes <imgdir>/<slug>/cand-N.<ext> (original) and cand-N.review.jpg (512px) and prints a list.
"""
import argparse, json, os, re, subprocess, sys, urllib.error, urllib.parse, urllib.request

UA = "guess-the-character-image-finder/1.0 (personal party game)"
IMGDIR = os.environ.get("IMGDIR") or os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "imgs")

import time
def fetch(url, timeout=20):
    for attempt in range(4):
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read(), r.headers.get("Content-Type", "")
        except urllib.error.HTTPError as e:
            if e.code in (429, 503) and attempt < 3:
                time.sleep(3 * (attempt + 1)); continue
            raise

def get_json(url):
    return json.loads(fetch(url)[0])

def wiki_summary(title):
    try:
        d = get_json("https://en.wikipedia.org/api/rest_v1/page/summary/" + urllib.parse.quote(title.replace(" ", "_")))
        src = (d.get("originalimage") or d.get("thumbnail") or {}).get("source")
        return [("wikipedia:" + d.get("title", title), src)] if src else []
    except Exception:
        return []

def wiki_search(q, n=3):
    url = ("https://en.wikipedia.org/w/api.php?action=query&format=json&generator=search&gsrlimit=%d&gsrsearch=%s"
           "&prop=pageimages&piprop=original&pilicense=any" % (n, urllib.parse.quote(q)))
    try:
        pages = get_json(url).get("query", {}).get("pages", {})
        out = []
        for p in sorted(pages.values(), key=lambda p: p.get("index", 99)):
            if p.get("original"):
                out.append(("wikipedia-search:" + p["title"], p["original"]["source"]))
        return out
    except Exception:
        return []

def fandom(sub, title=None, q=None, n=3):
    base = "https://%s.fandom.com/api.php?format=json&action=query&prop=pageimages&piprop=original" % sub
    if title:
        url = base + "&redirects=1&titles=" + urllib.parse.quote(title)
    else:
        url = base + "&generator=search&gsrlimit=%d&gsrsearch=%s" % (n, urllib.parse.quote(q))
    try:
        pages = get_json(url).get("query", {}).get("pages", {})
        out = []
        for p in sorted(pages.values(), key=lambda p: p.get("index", 99)):
            if p.get("original"):
                src = re.sub(r"/revision/latest.*$", "/revision/latest", p["original"]["source"])
                out.append(("fandom:%s:%s" % (sub, p["title"]), src))
        return out
    except Exception:
        return []

def download(url, path):
    data, ctype = fetch(url, timeout=30)
    if not ctype.startswith("image/"):
        raise ValueError("not an image: " + ctype)
    with open(path, "wb") as f:
        f.write(data)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("slug"); ap.add_argument("name")
    ap.add_argument("--wiki"); ap.add_argument("--source", default="")
    ap.add_argument("--fandom"); ap.add_argument("--fandom-title")
    ap.add_argument("--url", action="append", default=[])
    a = ap.parse_args()
    cands = []
    if a.fandom:
        if a.fandom_title: cands += fandom(a.fandom, title=a.fandom_title)
        cands += fandom(a.fandom, q=a.name)
    if a.wiki: cands += wiki_summary(a.wiki)
    cands += wiki_search(("%s %s" % (a.name, a.source)).strip())
    cands += [("url", u) for u in a.url]
    seen, uniq = set(), []
    for label, u in cands:
        if u and u not in seen:
            seen.add(u); uniq.append((label, u))
    d = os.path.join(IMGDIR, a.slug); os.makedirs(d, exist_ok=True)
    for i, (label, u) in enumerate(uniq[:6], 1):
        ext = os.path.splitext(urllib.parse.urlparse(u).path)[1].lower()
        if ext not in (".png", ".jpg", ".jpeg", ".webp", ".gif"): ext = ".img"
        orig = os.path.join(d, "cand-%d%s" % (i, ext))
        review = os.path.join(d, "cand-%d.review.jpg" % i)
        try:
            download(u, orig)
            subprocess.run(["magick", orig + "[0]", "-background", "white", "-flatten", "-resize", "512x512>", review],
                           check=True, capture_output=True)
            print("cand-%d\t%s\t%s\t%s" % (i, label, review, u))
        except Exception as e:
            print("cand-%d\tFAILED %s\t%s\t%s" % (i, label, e, u))
    if not uniq:
        print("NO CANDIDATES")

main()
