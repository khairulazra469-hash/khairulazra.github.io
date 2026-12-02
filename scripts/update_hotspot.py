import csv
import json
import os
import urllib.request
from datetime import datetime, timedelta, timezone

API_KEY = os.environ.get("NASA_FIRMS_KEY")
BBOX_RIAU = "100.0,-1.1,103.8,2.9"
URL_NASA = f"https://firms.modaps.eosdis.nasa.gov/api/area/csv/{API_KEY}/VIIRS_SNPP_NRT/{BBOX_RIAU}/1"
FILE_OUT = "projects/peta-riau/assets/data/data_bencana.geojson"

WILAYAH_RIAU = [
    ("Kota Pekanbaru", 0.5071, 101.4478),
    ("Kota Dumai", 1.6667, 101.4500),
    ("Kab. Kampar", 0.3344, 101.0250),
    ("Kab. Pelalawan", 0.2083, 102.1667),
    ("Kab. Siak", 0.8750, 102.0500),
    ("Kab. Bengkalis", 1.4833, 102.1167),
    ("Kab. Rokan Hilir", 2.1667, 100.8333),
    ("Kab. Rokan Hulu", 0.8833, 100.4833),
    ("Kab. Kuantan Singingi", -0.5167, 101.5500),
    ("Kab. Indragiri Hulu", -0.5500, 102.3167),
    ("Kab. Indragiri Hilir", -0.3333, 103.1667),
    ("Kab. Kepulauan Meranti", 0.9500, 102.7167),
]


def cari_wilayah_terdekat(lat, lon):
    return min(
        WILAYAH_RIAU,
        key=lambda w: (lat - w[1]) ** 2 + (lon - w[2]) ** 2,
    )[0]


def muat_fitur_banjir_satelit_tersedia(path):
    if not os.path.exists(path):
        return []
    try:
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)
        return [
            ft for ft in data.get("features", [])
            if ft.get("properties", {}).get("jenis") == "banjir_satelit"
        ]
    except Exception:
        return []


def tarik_hotspot_nasa(waktu_sekarang):
    fitur_hotspot = []
    if not API_KEY:
        print("Info: NASA_FIRMS_KEY belum diatur, melewati penarikan hotspot.")
        return fitur_hotspot

    try:
        req = urllib.request.urlopen(URL_NASA, timeout=30)
        lines = [line.decode("utf-8") for line in req.readlines()]
        reader = csv.DictReader(lines)

        for row in reader:
            lat = float(row["latitude"])
            lon = float(row["longitude"])
            conf = row.get("confidence", "nominal")
            bright = row.get("bright_ti4", "-")
            acq_date = row.get("acq_date", "")
            wilayah = cari_wilayah_terdekat(lat, lon)

            fitur_hotspot.append({
                "type": "Feature",
                "properties": {
                    "jenis": "kebakaran",
                    "judul": f"Hotspot Satelit VIIRS ({wilayah})",
                    "wilayah": wilayah,
                    "keterangan": (
                        f"Tingkat kepercayaan: {str(conf).upper()}. "
                        f"Suhu kecerahan: {bright} K. Radius pantau 1.5 km."
                    ),
                    "radius_km": 1.5,
                    "waktu": f"{acq_date} (Sinkron: {waktu_sekarang})",
                },
                "geometry": {
                    "type": "Point",
                    "coordinates": [lon, lat],
                },
            })
    except Exception as e:
        print(f"Gagal menarik API NASA FIRMS: {e}")

    return fitur_hotspot


def main():
    wib = timezone(timedelta(hours=7))
    waktu_sekarang = datetime.now(wib).strftime("%Y-%m-%d %H:%M WIB")

    os.makedirs(os.path.dirname(FILE_OUT), exist_ok=True)
    fitur_hotspot = tarik_hotspot_nasa(waktu_sekarang)
    fitur_banjir_sat = muat_fitur_banjir_satelit_tersedia(FILE_OUT)

    geojson_baru = {
        "type": "FeatureCollection",
        "features": fitur_hotspot + fitur_banjir_sat,
    }

    with open(FILE_OUT, "w", encoding="utf-8") as f:
        json.dump(geojson_baru, f, indent=2)

    print(
