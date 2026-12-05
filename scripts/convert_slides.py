#!/usr/bin/env python3
"""Turn uploaded PowerPoint files into PDF previews (run by .github/workflows/slides-convert.yml).

Asks the "slides-convert" Edge Function which slides still need a preview, converts each pptx / ppt with
LibreOffice (pictures kept at full resolution, fonts embedded), uploads the PDF through a one-time signed URL
and reports the page count. Needs SLIDES_CONVERT_URL; the workflow's own GitHub OIDC token (permission
id-token: write) is the proof of identity, so no secret is stored.
Only the standard library is used.
"""
import json, os, re, subprocess, sys, tempfile, urllib.parse, urllib.request, zipfile

URL = os.environ["SLIDES_CONVERT_URL"]


def oidc():
    """a fresh GitHub Actions OIDC token for the Edge Function (short-lived, fetched per call)"""
    req = urllib.request.Request(os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"] + "&audience=tarixnoma-slides",
                                 headers={"Authorization": "bearer " + os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)["value"]
FILTER = 'pdf:impress_pdf_Export:{"ReduceImageResolution":{"type":"boolean","value":"false"},' \
         '"UseLosslessCompression":{"type":"boolean","value":"false"},"Quality":{"type":"long","value":"95"},' \
         '"EmbedStandardFonts":{"type":"boolean","value":"true"},"ExportNotesPages":{"type":"boolean","value":"false"}}'


FONT_DIR = os.path.expanduser("~/.local/share/fonts/slides")
_tried = set()


def installed_families():
    out = subprocess.run(["fc-list", ":", "family"], capture_output=True, text=True).stdout
    return {f.strip().lower() for line in out.splitlines() for f in line.split(",")}


def fonts_used(pptx):
    """font families named in the deck (slides, layouts, masters, theme)"""
    names = set()
    try:
        with zipfile.ZipFile(pptx) as z:
            for n in z.namelist():
                if n.startswith("ppt/") and n.endswith(".xml"):
                    names.update(re.findall(r'typeface="([^"+][^"]*)"', z.read(n).decode("utf-8", "ignore")))
    except zipfile.BadZipFile:
        pass
    return {n.strip() for n in names if n.strip()}


def fetch_google_font(family):
    """download a family from Google Fonts (TTF) if it is published there; False when it is not"""
    fam = urllib.parse.quote_plus(family)
    for q in (f"{fam}:ital,wght@0,400;0,700;1,400;1,700", f"{fam}:wght@400;700", fam):
        try:
            with urllib.request.urlopen(f"https://fonts.googleapis.com/css2?family={q}", timeout=20) as r:
                css = r.read().decode()
        except Exception:  # noqa: BLE001 — 400 when a weight is missing or the family is unknown
            continue
        urls = sorted(set(re.findall(r"url\((https://fonts\.gstatic\.com/[^)]+\.ttf)\)", css)))
        if not urls:
            continue
        os.makedirs(FONT_DIR, exist_ok=True)
        for i, u in enumerate(urls):
            urllib.request.urlretrieve(u, os.path.join(FONT_DIR, f"{re.sub(r'[^A-Za-z0-9]', '', family)}-{i}.ttf"))
        return True
    return False


def ensure_fonts(pptx):
    """install the deck's fonts that are missing, so LibreOffice does not substitute them"""
    have = installed_families()
    added = []
    for f in sorted(fonts_used(pptx)):
        if f.lower() in have or f.lower() in _tried:
            continue
        _tried.add(f.lower())
        if fetch_google_font(f):
            added.append(f)
    if added:
        subprocess.run(["fc-cache", "-f", FONT_DIR], capture_output=True)
        print("     fonts added: " + ", ".join(added))
    missing = [f for f in sorted(fonts_used(pptx)) if f.lower() not in installed_families()]
    if missing:
        print("     substituted: " + ", ".join(missing))


def call(body):
    req = urllib.request.Request(URL, data=json.dumps(body).encode(), method="POST",
                                 headers={"Authorization": f"Bearer {oidc()}", "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


def pages_of(pdf):
    out = subprocess.run(["pdfinfo", pdf], capture_output=True, text=True, check=True).stdout
    return next(int(l.split()[-1]) for l in out.splitlines() if l.startswith("Pages:"))


def convert(item, work):
    src = os.path.join(work, f"in.{item['ext']}")
    urllib.request.urlretrieve(item["url"], src)
    if item["ext"] == "pptx":
        ensure_fonts(src)
    subprocess.run(["soffice", "--headless", "--norestore", "--convert-to", FILTER, "--outdir", work, src],
                   check=True, timeout=600, capture_output=True)
    pdf = os.path.join(work, "in.pdf")
    if not os.path.exists(pdf) or os.path.getsize(pdf) == 0:
        raise RuntimeError("no pdf")
    pages, size = pages_of(pdf), os.path.getsize(pdf)
    up = call({"action": "upload", "id": item["id"], "src": item["src"]})
    with open(pdf, "rb") as fh:
        req = urllib.request.Request(up["url"], data=fh.read(), method="PUT",
                                     headers={"Content-Type": "application/pdf", "x-upsert": "false"})
        urllib.request.urlopen(req, timeout=300).read()
    call({"action": "done", "id": item["id"], "src": item["src"], "path": up["path"], "pages": pages, "size": size})
    return pages, size


def main():
    items = call({"action": "pending"}).get("items", [])
    if "--check" in sys.argv:  # used by the workflow before installing LibreOffice
        print(len(items))
        return
    failed = 0
    for it in items:
        with tempfile.TemporaryDirectory() as work:
            try:
                pages, size = convert(it, work)
                print(f"ok   {it['id']}: {pages} slides, {size // 1024} KB")
            except Exception as e:  # noqa: BLE001 — report and go on with the next file
                failed += 1
                print(f"fail {it['id']}: {e}")
                try:
                    call({"action": "fail", "id": it["id"], "src": it["src"], "error": str(e)[:200]})
                except Exception:  # noqa: BLE001
                    pass
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
