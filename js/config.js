/* ==========================================================================
   KONFIGURASI WEBGIS UPTD PSDA CILCIS (WS Ciliwung - Cisadane): kop, peta, basemap, dan menu
   ========================================================================== */
window.KONFIG = {
  /* Identitas di kop halaman. Ganti sesuai instansi. Logo: taruh file img/logo.png (otomatis tampil). */
  identitas: {
    instansi: 'PROVINSI JAWA BARAT',
    judul: 'UPTD PSDA CILCIS',
    subjudul: 'WS Ciliwung - Cisadane',
    sumber: 'Sumber data: BIG (batas wilayah, DEMNAS), KLHK (DAS), Dinas SDA Jabar (PCH, PDA), UPTD PSDA & BBWS Ciliwung-Cisadane (irigasi, situ, orthophoto), NASA GPM (CH satelit), Satu Peta BIG (RTRW dari ATR/BPN, kawasan hutan dari KLHK)'
},
  /* Tombol Login di kop. true = tampil, false = disembunyikan. */
  tampilLogin: true,

  peta: {
    pusat: [-6.40, 106.85],  // [lintang, bujur]
    zoom: 10,
    zoomMin: 8,
    zoomMaks: 18
  },
  petaDasarAwal: 'satelit',
  petaDasar: [
    { id: 'osm',     nama: 'OpenStreetMap', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', atribusi: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors', zoomMaks: 19 },
    { id: 'terrain', nama: 'Terrain',       url: 'https://tile.opentopomap.org/{z}/{x}/{y}.png', atribusi: 'Map data &copy; OpenStreetMap, SRTM | Style &copy; OpenTopoMap', zoomMaks: 17 },
    { id: 'satelit', nama: 'Satelit',       url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', atribusi: 'Tiles &copy; Esri', zoomMaks: 18 },
    { id: 'historis', nama: 'Peta Historis', url: 'data/peta-belanda/{z}/{x}/{y}.jpg', atribusi: 'Peta Belanda (arsip historis)', zoomMin: 9, zoomMaks: 15, batas: [[-6.796, 106.392], [-5.966, 107.227]] },
  ],
  petaDasar_tambahan: [
  ],

  /* Menu bertingkat. Item tanpa data otomatis berlabel "Belum ada data".
     Item yang punya  isi: [...]  tampil sebagai sub-menu yang bisa dibuka-tutup (contoh: Sungai).
     Item baru aktif setelah layernya didaftarkan lewat  Fitur.daftar(id, layer)  di js/app.js */
  menu: [
    { id: 'peta-dasar', ikon: 'layers', nama: 'Peta Dasar', buka: true, isi: [
      { id: 'batas-adm', nama: 'Batas Administrasi' },
      { id: 'wilayah-sungai', nama: 'Wilayah Sungai' },
      { id: 'batas-das',      nama: 'Batas DAS', ket: 'sumber: KLHK' },
      { id: 'sungai',         nama: 'Sungai', isi: [      // sub-menu: tiap orde bisa dinyalakan sendiri
        { id: 'sungai-orde-1', nama: 'Orde 1', ket: 'sungai utama' },
        { id: 'sungai-orde-2', nama: 'Orde 2' },
        { id: 'sungai-orde-3', nama: 'Orde 3' }
      ]}
    ]},
    { id: 'hidrologi', ikon: 'drop', nama: 'Hidrologi', ket: 'sumber: Dinas & BBWS', isi: [
      { id: 'pch',        nama: 'PCH', ket: 'Pos Curah Hujan' },
      { id: 'pda',        nama: 'PDA', ket: 'Pos Duga Air' },
      { id: 'ch-satelit', nama: 'CH Satelit' }
    ]},
    /* Irigasi per daerah irigasi (DI). id harus 'di-<id di IRIGASI_DI>-<bendung|saluran|bangunan|sawah>' */
    { id: 'irigasi', ikon: 'canal', nama: 'Irigasi', isi: [
      { id: 'di-angke', nama: 'DI Angke', isi: [
        { id: 'di-angke-bendung', nama: 'Bendung' }, { id: 'di-angke-saluran', nama: 'Saluran Irigasi' },
        { id: 'di-angke-bangunan', nama: 'Bangunan Irigasi' }, { id: 'di-angke-sawah', nama: 'Sawah Irigasi' } ]},
      { id: 'di-bantar_jati', nama: 'DI Bantar Jati', isi: [
        { id: 'di-bantar_jati-bendung', nama: 'Bendung' }, { id: 'di-bantar_jati-saluran', nama: 'Saluran Irigasi' },
        { id: 'di-bantar_jati-bangunan', nama: 'Bangunan Irigasi' }, { id: 'di-bantar_jati-sawah', nama: 'Sawah Irigasi' } ]},
      { id: 'di-cibalok', nama: 'DI Cibalok', isi: [
        { id: 'di-cibalok-bendung', nama: 'Bendung' }, { id: 'di-cibalok-saluran', nama: 'Saluran Irigasi' },
        { id: 'di-cibalok-bangunan', nama: 'Bangunan Irigasi' }, { id: 'di-cibalok-sawah', nama: 'Sawah Irigasi' } ]},
      { id: 'di-cibanon', nama: 'DI Cibanon', isi: [
        { id: 'di-cibanon-bendung', nama: 'Bendung' }, { id: 'di-cibanon-saluran', nama: 'Saluran Irigasi' },
        { id: 'di-cibanon-bangunan', nama: 'Bangunan Irigasi' }, { id: 'di-cibanon-sawah', nama: 'Sawah Irigasi' } ]},
      { id: 'di-cihoe_cikumpeni', nama: 'DI Cihoe Cikumpeni', isi: [
        { id: 'di-cihoe_cikumpeni-bendung', nama: 'Bendung' }, { id: 'di-cihoe_cikumpeni-saluran', nama: 'Saluran Irigasi' },
        { id: 'di-cihoe_cikumpeni-bangunan', nama: 'Bangunan Irigasi' }, { id: 'di-cihoe_cikumpeni-sawah', nama: 'Sawah Irigasi' } ]},
      { id: 'di-ciliwung_katulampa', nama: 'DI Ciliwung Katulampa', isi: [
        { id: 'di-ciliwung_katulampa-bendung', nama: 'Bendung' }, { id: 'di-ciliwung_katulampa-saluran', nama: 'Saluran Irigasi' },
        { id: 'di-ciliwung_katulampa-bangunan', nama: 'Bangunan Irigasi' }, { id: 'di-ciliwung_katulampa-sawah', nama: 'Sawah Irigasi' } ]},
      { id: 'di-cisadane_empang', nama: 'DI Cisadane Empang', isi: [
        { id: 'di-cisadane_empang-bendung', nama: 'Bendung' }, { id: 'di-cisadane_empang-saluran', nama: 'Saluran Irigasi' },
        { id: 'di-cisadane_empang-bangunan', nama: 'Bangunan Irigasi' }, { id: 'di-cisadane_empang-sawah', nama: 'Sawah Irigasi' } ]},
      { id: 'di-kranji', nama: 'DI Kranji', isi: [
        { id: 'di-kranji-bendung', nama: 'Bendung' }, { id: 'di-kranji-saluran', nama: 'Saluran Irigasi' },
        { id: 'di-kranji-bangunan', nama: 'Bangunan Irigasi' }, { id: 'di-kranji-sawah', nama: 'Sawah Irigasi' } ]},
      { id: 'di-parakanjati', nama: 'DI Parakanjati', isi: [
        { id: 'di-parakanjati-bendung', nama: 'Bendung' }, { id: 'di-parakanjati-saluran', nama: 'Saluran Irigasi' },
        { id: 'di-parakanjati-bangunan', nama: 'Bangunan Irigasi' }, { id: 'di-parakanjati-sawah', nama: 'Sawah Irigasi' } ]},
      { id: 'di-sasak', nama: 'DI Sasak', isi: [
        { id: 'di-sasak-bendung', nama: 'Bendung' }, { id: 'di-sasak-saluran', nama: 'Saluran Irigasi' },
        { id: 'di-sasak-bangunan', nama: 'Bangunan Irigasi' }, { id: 'di-sasak-sawah', nama: 'Sawah Irigasi' } ]}
    ]},
    { id: 'situ', ikon: 'lake', nama: 'Situ', ket: 'Sebaran situ per wilayah', isi: [
      { id: 'situ-kota-bogor',      nama: 'Kota Bogor' },
      { id: 'situ-kabupaten-bogor', nama: 'Kabupaten Bogor' },
      { id: 'situ-kota-depok',      nama: 'Kota Depok' },
      { id: 'situ-kota-bekasi',     nama: 'Kota Bekasi' },
      { id: 'situ-kabupaten-bekasi', nama: 'Kabupaten Bekasi' },
      { id: 'orthophoto', nama: 'Orthophoto', isi: [       // sub-menu foto udara per situ
        { id: 'orthophoto-situ',   nama: 'Situ Bahar' },
        { id: 'orthophoto-situ-a', nama: 'Situ A' },          // belum ada data: tampil "Belum tersedia"
        { id: 'orthophoto-situ-b', nama: 'Situ B' }           // ganti nama & daftarkan layer di app.js bila datanya ada
      ]}
    ]},
    { id: 'tematik', ikon: 'grid', nama: 'Tematik', isi: [
      { id: 'rtrw',      nama: 'RTRW', ket: 'pola ruang Perda · Satu Peta BIG' },
      { id: 'bhumi-atr', nama: 'Bhumi ATR', url: 'https://bhumi.atrbpn.go.id/', ket: 'dibuka di situs ATR/BPN (data tidak bisa diunduh)' },
      { id: 'kawasan',   nama: 'Kawasan Hutan', ket: 'KLHK · Satu Peta BIG' }
    ]},
    { id: 'basemap', ikon: 'map', nama: 'Basemap', jenis: 'basemap' },
    { id: '3d-map', ikon: 'cube',  nama: '3D Map',  jenis: 'tautan', url: 'peta-3d.html', ket: 'Relief DEMNAS (BIG). Putar 360° dengan dua jari di trackpad.' }
  ]
};
const IRIGASI_DI = [
  { id: "angke",               nama: "Angke" },
  { id: "bantar_jati",         nama: "Bantar Jati" },
  { id: "cibalok",             nama: "Cibalok" },
  { id: "cibanon",             nama: "Cibanon" },
  { id: "cihoe_cikumpeni",     nama: "Cihoe Cikumpeni" },
  { id: "ciliwung_katulampa",  nama: "Ciliwung Katulampa" },
  { id: "cisadane_empang",     nama: "Cisadane Empang" },
  { id: "kranji",              nama: "Kranji" },
  { id: "parakanjati",         nama: "Parakanjati" },
  { id: "sasak",               nama: "Sasak" }
];

const IRIGASI_LAYER = {
  bendung: {
    gabungan: "data/irigasi/bendung/bendung",
    style: { radius: 7, color: "#fff", weight: 1.5, fillColor: "#6a3fb5", fillOpacity: 1 }
  },
  saluran_irigasi: {
    folder: "data/irigasi/saluran/",
    style: { color: "#1f77b4", weight: 3 }
  },
  bangunan_irigasi: {
    folder: "data/irigasi/bangunan/",
    style: { radius: 5, color: "#fff", weight: 1, fillColor: "#ff7f0e", fillOpacity: 1 }
  },
  sawah_irigasi: {
    folder: "data/irigasi/sawah/",
    style: { color: "#2ca02c", weight: 1, fillColor: "#98df8a", fillOpacity: 0.5 }
  }
};

/* Warna titik & garis menurut kondisi. `nama` harus sama persis dengan isi kolom `kondisi` di data irigasi.
   Ubah warnanya di sini bila instansi punya standar warna sendiri. */
const IRIGASI_KONDISI = [
  { nama: "Baik",         warna: "#2e9e4f" },
  { nama: "Rusak Ringan", warna: "#e6c619" },
  { nama: "Rusak Sedang", warna: "#f28c28" },
  { nama: "Rusak Berat",  warna: "#d62d20" }
];
const IRIGASI_TANPA_DATA = { nama: "Tidak ada data", warna: "#9aa5b1" };

/* ==========================================================================
   PANEL ADMIN (PROTOTIPE, tanpa server)
   PERHATIAN: akun demo di bawah dicek di browser, jadi siapa pun bisa membacanya
   lewat "View Source". Ini hanya untuk demonstrasi, BUKAN pengamanan sungguhan.
   Sebelum dipasang untuk umum, ganti dengan login lewat server.
   ========================================================================== */
const ADMIN = {
  akunDemo: [
    { user: 'admin', sandi: 'cilcis2026', nama: 'Admin UPTD', peran: 'Petugas data irigasi' }
  ],
  /* Pos duga air: nama harus sama dengan kolom `pos` di file rekaman.
     siaga = [mulai Siaga 3, Siaga 2, Siaga 1] dalam cm (sama dengan popup PDA di peta). */
  posTMA: [
    { nama: 'Bendung Katulampa', siaga: [80, 150, 200] },
    { nama: 'Pos Pantau Depok (Jembatan Panus)', siaga: [200, 270, 350] }
  ],
  /* Kategori hujan harian (mm/hari), batas bawah masing-masing kategori */
  kategoriHujan: [
    { nama: 'Tidak hujan', min: 0 },
    { nama: 'Ringan', min: 0.5 },
    { nama: 'Sedang', min: 20 },
    { nama: 'Lebat', min: 50 },
    { nama: 'Sangat lebat', min: 100 },
    { nama: 'Ekstrem', min: 150 }
  ],
  /* File rekaman TMA/PCH yang dibaca otomatis bila ada (kolom: waktu,jenis,pos,nilai).
     Nanti perekam di server cukup menulis/menambah baris ke file ini. */
  fileRekaman: 'data/rekaman/rekaman.csv'
};
