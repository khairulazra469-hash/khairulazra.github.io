import os, csv, json, urllib.request
from datetime import datetime, timezone, timedelta

API_KEY = os.environ.get("NASA_FIRMS_KEY")
SHEET_ID = os.environ.get("BANJIR_SHEET_ID")
URL_NASA = f"https://firms.modaps.eosdis.nasa.gov/api/area/csv/{API_KEY}/VIIRS_SNPP_NRT/100.0,-1.1,103.8,2.9/1"

WILAYAH = [
    ("Kota Pekanbaru", 0.5071, 101.4478), ("Kota Dumai", 1.6667, 101.4500),
    ("Kab. Kampar", 0.3344, 101.0250), ("Kab. Pelalawan", 0.2083, 102.1667),
    ("Kab. Siak", 0.8750, 102.0500), ("Kab. Bengkalis", 1.4833, 102.1167),
    ("Kab. Rokan Hilir", 2.1667, 100.8333), ("Kab. Rokan Hulu", 0.8833, 100.4833),
    ("Kab. Kuantan Singingi", -0.5167, 101.5500), ("Kab. Indragiri Hulu", -0.5500, 102.3167),
    ("Kab. Indragiri Hilir", -0.3333, 103.1667), ("Kab. Kepulauan Meranti", 0.9500, 102.7167),
]

def wilayah_terdekat(lat, lon):
    return min(WILAYAH, key=lambda w: (lat - w[1])**2 + (lon - w[2])**2)[0]

def bersih_coord(t):
    t = t.strip().replace(",", ".")
    if t.count(".") > 1:
        t = t.replace(".", "")
        t = t[:3] + "." + t[3:]
    v = float(t)
    return v / 10.0 if 3.0 < v < 10.0 else v

def main():
    waktu = datetime.now(timezone(timedelta(hours=7))).strftime("%Y-%m-%d %H:%M WIB")
    file_out = "projects/peta-riau/data_bencana.geojson"
    fitur = []

    if API_KEY:
        try:
            lines = [l.decode("utf-8") for l in urllib.request.urlopen(URL_NASA, timeout=30).readlines()]
            for r in csv.DictReader(lines):
                lat, lon = float(r["latitude"]), float(r["longitude"])
                w = wilayah_terdekat(lat, lon)
                fitur.append({
                    "type": "Feature",
                    "properties": {"jenis": "kebakaran", "judul": f"Hotspot VIIRS ({w})", "wilayah": w, "keterangan": f"Confidence: {r.get('confidence','-')}", "radius_km": 1.5, "waktu": waktu},
                    "geometry": {"type": "Point", "coordinates": [lon, lat]}
                })
        except Exception as e:
            print("Error NASA:", e)

    if SHEET_ID:
        try:
            url_csv = f"https://docs.google.com/spreadsheets/d/{SHEET_ID}/export?format=csv"
            lines = [l.decode("utf-8") for l in urllib.request.urlopen(url_csv, timeout=30).readlines()]
            rd = csv.reader(lines)
            next(rd, None)
            for r in rd:
                if len(r) >= 5 and r[3] and r[4]:
                    try:
                        lat, lon = bersih_coord(r[3]), bersih_coord(r[4])
                        rad = float(r[5].replace(",", ".")) if len(r) > 5 and r[5] else 0.8
                        fitur.append({
                            "type": "Feature",
                            "properties": {"jenis": "banjir", "judul": r[1] or "Titik Banjir", "wilayah": r[2] or wilayah_terdekat(lat, lon), "keterangan": r[6] if len(r) > 6 else "-", "radius_km": rad, "waktu": r[0]},
                            "geometry": {"type": "Point", "coordinates": [lon, lat]}
                        })
                    except Exception as e:
                        print("Skip baris:", e)
        except Exception as e:
            print("Error Sheets:", e)

    with open(file_out, "w", encoding="utf-8") as f:
        json.dump({"type": "FeatureCollection", "features": fitur}, f, indent=2)
    print(f"Selesai! Total titik: {len(fitur)}")

if __name__ == "__main__":
    main()
