# Catatan data irigasi

Sumber: `Irigasi-...zip` (zip per DI untuk saluran & bangunan; folder `CILIWUNG-CISADANE` untuk bendung & sawah).
Semua layer berprojeksi WGS84; geometri tidak diubah kecuali satu titik bendung (lihat di bawah).

## Skema kolom (seragam untuk 10 DI)

| Layer | Kolom |
|---|---|
| saluran  | nama, kondisi, panjang_m, nama_di |
| bangunan | nama, kondisi, jml_pintu, kond_pintu, keterangan, nama_di |
| sawah    | nama_di, luas_ha |
| bendung  | id, nama_di, luas_ha, kab_kota, kecamatan, ls, bt, keterangan |

Kolom bawaan KML/ArcGIS Earth (OID_, FolderPath, SymbolID, AltMode, Base, Clamped, Extruded, Snippet, HasLabel, LabelID, Shape_Leng) dibuang.
`panjang_m` dihitung dari geometri (meter). `keterangan` = catatan teks dari kolom PopupInfo; tag foto `<img>` dibuang
karena file fotonya (`files/WhatsApp ...jpeg`) tidak ikut dalam kiriman.

## Yang diganti / dirapikan

- **saluran & bangunan**: diganti dengan data zip per DI (sebelumnya data lama: saluran 1 garis per DI, bangunan tanpa kondisi).
  Sekarang 319 ruas saluran (209,5 km) dan 314 bangunan, lengkap dengan kondisi.
- Penulisan kondisi diseragamkan: Baik / Rusak Ringan / Rusak Sedang / Rusak Berat.
  "Rusak Redang" (4 saluran Cihoe) -> Rusak Sedang.
- `kond_pintu` diseragamkan ("1 (baik), 2 (rusak berat)"). Salah ketik diperbaiki:
  "1 (baik0, 1 (rusak sedang)" (BPJ. 12 Parakanjati) dan "Baiik" (BCE. 7 Ka/ki Cisadane Empang).
- Cihoe: kolom asal `Jumlah_Pin` memuat jumlah + kondisi pintu sekaligus ("1 (baik)");
  dipisah menjadi `jml_pintu` dan `kond_pintu`.
- **sawah**: nama DI diseragamkan (sebelumnya "DI. Ciliwung Cisadane" untuk Katulampa, dll).
  `luas_ha` Cisadane Empang 8,50 -> **850,70 ha** (angka lama tidak cocok dengan luas poligon; 9 DI lain cocok persis).
- **bendung**: `LUAS_HA` teks "1.063" -> angka 1063; OBJECTID ganda (1 muncul dua kali) -> id 1-10; nama DI diseragamkan.
  Titik bendung **Cihoe Cikumpeni** semula 6,8 km dari lokasi sebenarnya; dipindah ke koordinat LS/BT di atributnya
  (-6,52732; 107,09722), yang cocok dengan titik bangunan "Bendung Cihoe Cikompeni".

## Perlu dicek / belum diselesaikan

- 15 ruas saluran tidak punya data kondisi di file asal (Cisadane Empang 8, Kranji 3, Cibanon 2, Bantar Jati 1, Cibalok 1).
- Luas bendung (`luas_ha`) dan luas sawah belum disamakan dengan `DAFTAR LUASAN.xlsx` (tahun 2018); angkanya berbeda-beda
  (mis. sawah Cisadane Empang 850,7 ha vs "Peta Digitasi" 1038 ha di Excel).
- Layer bangunan juga memuat titik bernama "Bendung ..." untuk beberapa DI, sehingga bisa tampak dobel dengan layer Bendung.
