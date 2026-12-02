import os
import csv
import json
import urllib.request
from datetime import datetime, timezone, timedelta

API_KEY = os.environ.get("NASA_FIRMS_KEY")
if not API_KEY:
    raise ValueError("NASA_FIRMS_KEY belum diatur di GitHub Secrets!")

# Bounding Box Provinsi Riau: Bujur Barat, Lintang Selatan, Bujur Timur, Lintang Utara
BBOX_RIAU = "100.0,-1.1,103.8,2.9"
# Mengambil data satelit VIIRS_SNPP_NRT untuk 1 hari terakhir
URL = f"https://firms.modaps.eosdis.nasa.gov/api/area/csv/{API_KEY}/VIIRS_SNPP_NRT/{BBOX_RIAU}/1"

# Koordinat acuan 12 Kabupaten/Kota di Riau untuk pencocokan wilayah terdekat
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
    terdekat = "Provinsi Riau"
    jarak_min = float("inf")
    for nama, w_lat, w_lon in WILAYAH_RIAU:
        jarak = (lat - w_lat) ** 2 + (lon - w_lon) ** 2
        if jarak < jarak_min:
            jarak_min = jarak
            terdekat = nama
    return terdekat

def main():
    wib = timezone(timedelta(hours=7))
    waktu_sekarang = datetime.now(wib).strftime("%Y-%m-%d %H:%M WIB")

    # 1. Baca data lama agar laporan banjir manual tidak terhapus
    file_geojson = "projects/peta-riau/data_bencana.geojson"
    fitur_banjir = []
    if os.path.exists(file_geojson):
        with open(file_geojson, "r", encoding="utf-8") as f:
            data_lama = json.load(f)
            fitur_banjir = [
                feat for feat in data_lama.get("features", [])
                if feat.get("properties", {}).get("jenis") == "banjir"
            ]

    # 2. Tarik data satelit terbaru dari NASA FIRMS
    fitur_hotspot = []
    try:
        req = urllib.request.urlopen(URL, timeout=30)
        lines = [line.decode("utf-8") for line in req.readlines()]
        reader = csv.DictReader(lines)

        for row in reader:
            lat = float(row["latitude"])
            lon = float(row["longitude"])
            conf = row.get("confidence", "nominal")
            wilayah = cari_wilayah_terdekat(lat, lon)

            fitur_hotspot.append({
                "type": "Feature",
                "properties": {
                    "jenis": "kebakaran",
                    "judul": f"Hotspot Satelit VIIRS ({wilayah})",
                    "wilayah": wilayah,
                    "keterangan": f"Tingkat kepercayaan: {conf.upper()}. Suhu kecerahan: {row.get('bright_ti4', '-')} K. Radius pantau 1.5 km.",
                    "radius_km": 1.5,
                    "waktu": f"{row.get('acq_date', '')} (Sinkron: {waktu_sekarang})"
                },
                "geometry": {
                    "type": "Point",
                    "coordinates": [lon, lat]
                }
            })
    except Exception as e:
        print(f"Gagal menarik API NASA FIRMS: {e}")
        return

    # 3. Gabungkan data hotspot satelit + data banjir, lalu simpan kembali
    geojson_baru = {
        "type": "FeatureCollection",
        "features": fitur_hotspot + fitur_banjir
    }

    with open(file_geojson, "w", encoding="utf-8") as f:
        json.dump(geojson_baru, f, indent=2)

    print(f"Berhasil memperbarui {len(fitur_hotspot)} titik hotspot dan {len(fitur_banjir)} titik banjir.")

if __name__ == "__main__":
    main()
