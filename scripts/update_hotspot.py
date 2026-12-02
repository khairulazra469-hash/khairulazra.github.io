import os
import csv
import json
import urllib.request
from datetime import datetime, timezone, timedelta

API_KEY = os.environ.get("NASA_FIRMS_KEY")
SHEET_ID = os.environ.get("BANJIR_SHEET_ID")

# Bounding Box Provinsi Riau: Bujur Barat, Lintang Selatan, Bujur Timur, Lintang Utara
BBOX_RIAU = "100.0,-1.1,103.8,2.9"
URL_NASA = f"https://firms.modaps.eosdis.nasa.gov/api/area/csv/{API_KEY}/VIIRS_SNPP_NRT/{BBOX_RIAU}/1"

# Koordinat acuan 12 Kabupaten/Kota di Riau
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

def bersihkan_koordinat(teks):
    teks = teks.strip().replace(",", ".")
    # Koreksi jika Google Sheets lokal Indonesia memformat angka menjadi ribuan (misal "1.013.905")
    if teks.count(".") > 1:
        teks = teks.replace(".", "")
        teks = teks[:3] + "." + teks[3:]
    val = float(teks)
    # Koreksi jika "0.4632" berubah jadi "4.632" oleh format regional Google Sheets
    if 3.0 < val < 10.0:
        val = val / 10.0
    return val

def tarik_data_nasa(waktu_sekarang):
    fitur_hotspot = []
    if not API_KEY:
        return fitur_hotspot
    try:
        req = urllib.request.urlopen(URL_NASA, timeout=30)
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
                "geometry": {"type": "Point", "coordinates": [lon, lat]}
            })
    except Exception as e:
        print(f"Error tarik NASA FIRMS: {e}")
    return fitur_hotspot

def tarik_data_banjir_sheets():
    fitur_banjir = []
    if not SHEET_ID:
        return fitur_banjir
    url_csv = f"https://docs.google.com/spreadsheets/d/{SHEET_ID}/export?format=csv"
    try:
        req = urllib.request.urlopen(url_csv, timeout=30)
        lines = [line.decode("utf-8") for line in req.readlines()]
        reader = csv.reader(lines)
        next(reader, None)  # Lewati baris header pertama
        for row in reader:
            # Urutan kolom Google Form: 0=Timestamp, 1=Judul, 2=Wilayah, 3=Lat, 4=Lon, 5=Radius, 6=Keterangan
            if len(row) < 5 or not row[3] or not row[4]:
                continue
            try:
                lat = bersihkan_koordinat(row[3])
                lon = bersihkan_koordinat(row[4])
                radius = float(row[5].replace(",", ".").strip()) if len(row) > 5 and row[5] else 0.8
                judul = row[1].strip() or "Laporan Titik Banjir"
                wilayah = row[2].strip() or cari_wilayah_terdekat(lat, lon)
                keterangan = row[6].strip() if len(row) > 6 and row[6] else "Laporan banjir dari tim lapangan."
                waktu = row[0].strip()

                fitur_banjir.append({
                    "type": "Feature",
                    "properties": {
                        "jenis": "banjir",
                        "judul": judul,
                        "wilayah": wilayah,
                        "keterangan": keterangan,
                        "radius_km": radius,
                        "waktu": waktu
                    },
                    "geometry": {"type": "Point", "coordinates": [lon, lat]}
                })
            except ValueError as err:
                print(f"Baris dilewati karena format angka: {err}")
                continue
    except Exception as e:
        print(f"Error tarik Google Sheets: {e}")
    return fitur_banjir

def main():
    wib = timezone(timedelta(hours=7))
    waktu_sekarang = datetime.now(wib).strftime("%Y-%m-%d %H:%M WIB")
    file_geojson = "projects/peta-riau/data_bencana.geojson"

    fitur_hotspot = tarik_data_nasa(waktu_sekarang)
    fitur_banjir = tarik_data_banjir_sheets()

    # Jika Google Sheets belum terbaca/kosong, pertahankan data banjir lama agar peta tidak kosong
    if not fitur_banjir and os.path.exists(file_geojson):
        with open(file_geojson,
