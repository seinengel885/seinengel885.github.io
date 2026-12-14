"""Rezepte (und ihre Fotos) aus einem Ordner nach Supabase schreiben – Inhalte gehen nie ins Repo.

    python3 -I tools/rezepte-import.py <ordner> [--nur-bilder] [--probe]

<ordner>/<slug>.json  ein Rezept (Felder wie in den Rezept-Regeln) → ek_rezepte (Kopf, Schlüssel slug) und
                      ek_zutaten (Zutaten des Rezepts werden ersetzt, pos = Reihenfolge). Ja-Felder (true) am Rezept
                      sind Merkmale (ek_merkmale.feld) und landen in der Liste merkmale. nw = slug in ek_naehrwerte.
<ordner>/bilder.tsv   optional, je Zeile: slug <TAB> bild-url <TAB> quelle
                      → Foto laden, auf 720 px Breite verkleinern (JPEG 80 %, über 150 KB 70 %),
                        in den Bucket bilder hochladen und ek_bilder schreiben. Ein Rezept mit Foto behält es.
--probe               nur prüfen und zeigen, was geschrieben würde (kein Netz, nichts wird geschrieben).

Der Secret Key steckt nicht im Skript: In der Claude-Umgebung setzt der Netzwerk-Proxy ihn in den Header apikey ein.
Anderswo SUPABASE_SECRET_KEY setzen."""
import io, json, os, sys, uuid, urllib.request, urllib.error
from pathlib import Path

BASE = "https://ilozkxfqiqdyeejcddes.supabase.co"
APP = "einkaufsplan"
KEY = os.environ.get("SUPABASE_SECRET_KEY", "proxy-injected")
PFLICHT = ["name", "kcal", "portionen", "minuten", "kurz", "beilageHinweis", "beilagen", "zutaten", "phasen", "tipps", "quelle"]
KOPF = {"name": "name", "kurz": "kurz", "art": "art", "gang": "gang", "kcal": "kcal", "minuten": "minuten",
        "portionen": "portionen", "quelle": "quelle", "beilageHinweis": "beilage_hinweis",
        "phasen": "phasen", "tipps": "tipps", "beilagen": "beilagen", "originale": "originale"}
JSON = {"Content-Type": "application/json"}


def http(method, path, body=None, headers=None):
    h = {"apikey": KEY, **(headers or {})}
    req = urllib.request.Request(BASE + path, data=body, method=method, headers=h)
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.read()
    except urllib.error.HTTPError as e:
        raise SystemExit(f"{method} {path}: {e.code} {e.read().decode()[:300]}")


def lies(tabelle, auswahl):
    return json.loads(http("GET", f"/rest/v1/{tabelle}?select={auswahl}"))


def pruefen(slug, r):
    fehler = [f for f in PFLICHT if f not in r]
    if not isinstance(r.get("kcal"), (int, float)): fehler.append("kcal keine Zahl")
    if any(not z.get("text") for z in r.get("zutaten", [])): fehler.append("Zutat ohne Text")
    if any("g" in z and (not isinstance(z["g"], (int, float)) or not z.get("nw")) for z in r.get("zutaten", [])):
        fehler.append("Zutat mit g ohne Zahl oder ohne nw")
    if fehler: raise SystemExit(f"{slug}: {', '.join(fehler)}")


def kopf(slug, r):
    k = {"slug": slug, **{spalte: r[feld] for feld, spalte in KOPF.items() if feld in r}}
    k["merkmale"] = sorted(f for f, v in r.items() if v is True)
    return k


def zutaten(rezept_id, r, naehrwerte):
    return [{"rezept_id": rezept_id, "pos": i, "menge": z.get("menge") or "", "text": z["text"], "g": z.get("g"),
             "naehrwert_id": naehrwerte.get(z["nw"]) if z.get("nw") else None, "optional": bool(z.get("optional"))}
            for i, z in enumerate(r.get("zutaten", []))]


def foto(url):
    from PIL import Image
    raw = urllib.request.urlopen(url, timeout=30).read()
    im = Image.open(io.BytesIO(raw)).convert("RGB")
    if im.width > 720:
        im = im.resize((720, round(im.height * 720 / im.width)), Image.LANCZOS)
    for q in (80, 70):
        buf = io.BytesIO(); im.save(buf, "JPEG", quality=q, optimize=True)
        if buf.tell() <= 150 * 1024: break
    path = f"{APP}/{uuid.uuid4()}.jpg"
    http("POST", "/storage/v1/object/bilder/" + path, buf.getvalue(), {"Content-Type": "image/jpeg"})
    return path, buf.tell() // 1024


def rezepte(ordner, probe):
    rows = []
    for f in sorted(ordner.glob("*.json")):
        r = json.loads(f.read_text("utf-8")); r.pop("id", None)
        pruefen(f.stem, r); rows.append((f.stem, r))
    if not rows: return
    if probe:
        for slug, r in rows:
            k = kopf(slug, r)
            nw = sorted({z["nw"] for z in r.get("zutaten", []) if z.get("nw")})
            print(f"{slug}: {len(r.get('zutaten', []))} Zutaten, Merkmale {k['merkmale']}, Nährwerte {nw}")
        return
    naehrwerte = {x["slug"]: x["id"] for x in lies("ek_naehrwerte", "id,slug")}
    fehlt = sorted({z["nw"] for _, r in rows for z in r.get("zutaten", []) if z.get("nw") and z["nw"] not in naehrwerte})
    if fehlt: raise SystemExit("Nährwerte fehlen in ek_naehrwerte: " + ", ".join(fehlt))
    for slug, r in rows:
        kopfzeile = json.loads(http("POST", "/rest/v1/ek_rezepte?on_conflict=slug", json.dumps([kopf(slug, r)]).encode(),
                                    {**JSON, "Prefer": "resolution=merge-duplicates,return=representation"}))[0]
        rid = kopfzeile["id"]
        http("DELETE", f"/rest/v1/ek_zutaten?rezept_id=eq.{rid}")
        if r.get("zutaten"):
            http("POST", "/rest/v1/ek_zutaten", json.dumps(zutaten(rid, r, naehrwerte)).encode(),
                 {**JSON, "Prefer": "return=minimal"})
    print("Rezepte:", ", ".join(s for s, _ in rows))


def bilder(ordner, probe):
    tsv = ordner / "bilder.tsv"
    if not tsv.exists(): return
    zeilen = [(z.split("\t") + ["", ""])[:3] for z in tsv.read_text("utf-8").splitlines() if z.strip()]
    if probe:
        print("Fotos:", ", ".join(slug for slug, _, _ in zeilen)); return
    ids = {x["slug"]: x["id"] for x in lies("ek_rezepte", "id,slug")}
    vorhanden = {x["rezept_id"] for x in lies("ek_bilder", "rezept_id")}
    for slug, url, quelle in zeilen:
        rid = ids.get(slug)
        if not rid: print(f"Foto {slug}: Rezept fehlt"); continue
        if rid in vorhanden: print(f"Foto {slug}: schon vorhanden"); continue
        try:
            path, kb = foto(url)
        except (urllib.error.URLError, OSError) as e:
            print(f"Foto {slug}: FEHLT ({e})"); continue
        http("POST", "/rest/v1/ek_bilder", json.dumps([{"rezept_id": rid, "asset": path, "quelle": quelle}]).encode(),
             {**JSON, "Prefer": "return=minimal"})
        print(f"Foto {slug}: {kb} KB")


def main():
    ordner = Path(sys.argv[1]); probe = "--probe" in sys.argv
    if "--nur-bilder" not in sys.argv: rezepte(ordner, probe)
    bilder(ordner, probe)


main()
