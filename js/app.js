/* Peta dasar saja. Fitur baru ditambahkan di bagian paling bawah file ini. */
(function () {
  'use strict';
  const K = window.KONFIG;

  const peta = L.map('peta', { minZoom: K.peta.zoomMin, maxZoom: K.peta.zoomMaks })
    .setView(K.peta.pusat, K.peta.zoom);
  L.control.scale({ imperial: false }).addTo(peta);

  /* ---------- peta dasar ---------- */
  const ubin = {};
  K.petaDasar.forEach((b) => {
    if (b.jenis === 'kosong') return;
    // maxNativeZoom: ubin dari zoom tertinggi yang tersedia diperbesar saat peta di-zoom lebih jauh (tidak jadi kosong)
    // bounds: ubin di luar cakupan tidak diminta (mencegah error 404)
    ubin[b.id] = L.tileLayer(b.url, {
      attribution: b.atribusi, crossOrigin: true,
      maxZoom: K.peta.zoomMaks, maxNativeZoom: b.zoomMaks || K.peta.zoomMaks,
      minNativeZoom: b.zoomMin, bounds: b.batas,
      className: b.id === 'satelit' ? 'ubin-gelap' : ''
    });
  });
  let aktif = null;
  let dasarAwal = K.petaDasarAwal;
  try { dasarAwal = localStorage.getItem('dasar') || dasarAwal; } catch (e) { /* abaikan */ }
  if (!K.petaDasar.some((b) => b.id === dasarAwal)) dasarAwal = K.petaDasarAwal;
  function pilihDasar(id) {
    if (aktif) peta.removeLayer(aktif);
    aktif = ubin[id] || null;           // 'polos' = tanpa ubin
    if (aktif) aktif.addTo(peta).bringToBack();
    try { localStorage.setItem('dasar', id); } catch (e) { /* abaikan */ }
  }

  window.peta = peta;   // dipakai fitur baru

 const ID = K.identitas || {};

const elInstansi = document.getElementById('kop-instansi');
if (elInstansi) {
    elInstansi.textContent = ID.instansi || '';
}

document.getElementById('kop-judul').textContent = ID.judul || 'WebGIS';
document.getElementById('kop-sub').textContent = ID.subjudul || '';
document.getElementById('kaki-sumber').textContent = ID.sumber || '';
document.getElementById('kaki-sumber').title = ID.sumber || '';   // teks lengkap saat kursor diarahkan

  /* ---------- menu bertingkat ---------- */
  const layerTerdaftar = {};   // id -> layer Leaflet
  const legendaLayer = {};     // id -> { judul, isi: [{warna,label}] }
  let legendaLipat = window.matchMedia('(max-width: 700px)').matches;   // di HP legenda awalnya dilipat

  const IKON = {
    layers: '<path d="M12 3 3 8l9 5 9-5-9-5zM3 13l9 5 9-5M3 17l9 5 9-5"/>',
    drop:   '<path d="M12 3c3.5 4.2 6 7.2 6 10.2A6 6 0 0 1 6 13.2C6 10.2 8.5 7.2 12 3z"/>',
    canal:  '<path d="M3 8c3-2 6 2 9 0s6 2 9 0M3 13c3-2 6 2 9 0s6 2 9 0M3 18c3-2 6 2 9 0s6 2 9 0"/>',
    lake:   '<ellipse cx="12" cy="12" rx="9" ry="5.5"/><path d="M7 12c2-1.5 3 1.500 5 0s3 1.500 5 0"/>',
    grid:   '<rect x="4" y="4" width="7" height="7"/><rect x="13" y="4" width="7" height="7"/><rect x="4" y="13" width="7" height="7"/><rect x="13" y="13" width="7" height="7"/>',
    map:    '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14"/>',
    cube:   '<path d="M12 3 4 7.500v9L12 21l8-4.500v-9L12 3zM4 7.500l8 4.500 8-4.500M12 12v9"/>'
  };
  const ikon = (n) => `<span class="ik"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IKON[n] || IKON.layers}</svg></span>`;

  function item(it) {
    // item yang punya isi = sub-menu yang bisa dibuka-tutup (mis. Sungai → Orde 1/2/3)
    if (Array.isArray(it.isi)) {
      return `<details class="sub" data-id="${it.id}"${it.buka ? ' open' : ''}><summary><span class="nm">${it.nama}</span><span class="jml"></span></summary>`
        + `<div class="daftar-sub">${it.isi.map(item).join('')}</div></details>`;
    }
    // item berupa tautan ke situs luar (mis. Bhumi ATR)
    if (it.url) return `<div class="item"><a class="tautan-item" href="${it.url}" target="_blank" rel="noopener">${it.nama} ↗</a>${it.ket ? `<span class="ket">${it.ket}</span>` : ''}</div>`;
    const ada = !!layerTerdaftar[it.id];
    const ket = it.ket ? `<span class="ket">${it.ket}</span>` : '';
    return `<div class="item${ada ? '' : ' mati'}"><label><input type="checkbox" data-layer="${it.id}"${ada ? '' : ' disabled'}><span>${it.nama}${ket}</span></label>${ada ? '' : '<span class="tag">Belum tersedia</span>'}</div>`;
  }

  function isiMenu(g) {
    if (g.jenis === 'basemap') {
      const semua = K.petaDasar.concat(K.petaDasar_tambahan || []);
      return '<div class="daftar">' + semua.map((b) => b.nonaktif
        ? `<div class="item mati"><label><input type="radio" disabled><span>${b.nama}</span></label><span class="tag">Belum tersedia</span></div>`
        : `<div class="item"><label><input type="radio" name="dasar" value="${b.id}"${b.id === dasarAwal ? ' checked' : ''}><span>${b.nama}</span></label></div>`).join('')
        + '<div class="sumber">Google Terrain diganti Terrain (OpenTopoMap) karena Google butuh kunci API.</div></div>';
    }
    if (g.jenis === 'tautan') return `<div class="daftar"><a class="tautan-3d" href="${g.url}">Buka Peta 3D →</a>${g.ket ? `<div class="sumber">${g.ket}</div>` : ''}</div>`;
    if (g.jenis === 'segera') return '<div class="segera">Segera hadir. Butuh pustaka 3D (MapLibre/Cesium) dan data tinggi (DEM).</div>';
    return '<div class="daftar">' + (g.ket ? `<div class="sumber">${g.ket}</div>` : '') + g.isi.map(item).join('') + '</div>';
  }

  function bangunMenu() {
    const el = document.getElementById('menu');
    const terbuka = {};
    el.querySelectorAll('details').forEach((d) => { terbuka[d.dataset.id] = d.open; });
    const nyala = {};
    el.querySelectorAll('input[data-layer]').forEach((k) => { nyala[k.dataset.layer] = k.checked; });
    el.innerHTML = K.menu.map((g) => {
      const buka = (g.id in terbuka) ? terbuka[g.id] : g.buka;
      return `<details data-id="${g.id}"${buka ? ' open' : ''}><summary>${ikon(g.ikon)}<span class="nm">${g.nama}</span><span class="jml"></span></summary>${isiMenu(g)}</details>`;
    }).join('');
    el.querySelectorAll('details.sub').forEach((d) => { if (d.dataset.id in terbuka) d.open = terbuka[d.dataset.id]; });
    el.querySelectorAll('input[data-layer]').forEach((k) => { k.checked = !!nyala[k.dataset.layer]; });
    ringkas();
  }

  /* jumlah layer aktif di tiap judul menu + legenda */
  function ringkas() {
    document.querySelectorAll('#menu details').forEach((d) => {
      const n = d.querySelectorAll('input[data-layer]:checked').length;
      d.querySelector('.jml').textContent = n ? n : '';
    });
    const kotak = document.getElementById('legenda');
    const aktifIds = Array.from(document.querySelectorAll('#menu input[data-layer]:checked')).map((k) => k.dataset.layer);
    /* layer dengan judul legenda sama (mis. Sungai orde 1/2/3) digabung jadi satu grup */
    const gabung = [];
    aktifIds.filter((id) => legendaLayer[id]).forEach((id) => {
      const lg = legendaLayer[id];
      const ada = gabung.find((g) => g.judul === lg.judul);
      if (ada) lg.isi.forEach((x) => { if (!ada.isi.some((y) => y.label === x.label)) ada.isi.push(x); });
      else gabung.push({ judul: lg.judul, isi: lg.isi.slice() });
    });
    const grup = gabung.map((lg) => {
      return `<div class="grup"><b>${lg.judul}</b>${lg.isi.map((r) => `<div class="baris"><span class="kotak${r.gelap ? ' gelap' : ''}" style="border-color:${r.warna};background:${r.gelap ? '#2b3a4a' : r.warna + '22'}"></span>${r.label}</div>`).join('')}</div>`;
    });
    kotak.hidden = !grup.length;
    kotak.classList.toggle('lipat', legendaLipat);
    kotak.innerHTML = grup.length
      ? `<h2><button type="button" class="tbl-legenda" aria-expanded="${!legendaLipat}">Legenda<span aria-hidden="true">${legendaLipat ? '▴' : '▾'}</span></button></h2>` + grup.join('')
      : '';
    const t = kotak.querySelector('.tbl-legenda');
    if (t) t.addEventListener('click', () => { legendaLipat = !legendaLipat; ringkas(); });
  }

  document.getElementById('menu').addEventListener('change', (e) => {
    const t = e.target;
    if (t.name === 'dasar') return pilihDasar(t.value);
    const id = t.dataset.layer, ly = layerTerdaftar[id];
    if (!ly) return;
    if (t.checked) ly.addTo(peta); else peta.removeLayer(ly);
    ringkas();
  });

  const tombolMenu = document.getElementById('tombol-menu');
  function aturMenu(tampil) {
    document.getElementById('menu').classList.toggle('tutup', !tampil);
    tombolMenu.setAttribute('aria-expanded', String(tampil));
    setTimeout(() => peta.invalidateSize(), 50);
  }
  tombolMenu.addEventListener('click', () => aturMenu(document.getElementById('menu').classList.contains('tutup')));
  if (window.matchMedia('(max-width:700px)').matches) aturMenu(false);

  /* Daftarkan layer ke menu:
     Fitur.daftar('sungai', layer, true, { judul: 'Sungai', isi: [{ warna: '#1c5fa8', label: 'Sungai utama' }] }); */
  window.Fitur = {
    daftar(id, layer, nyalaAwal, legenda) {
      layerTerdaftar[id] = layer;
      if (legenda) legendaLayer[id] = legenda;
      bangunMenu();
      const k = document.querySelector(`[data-layer="${id}"]`);
      if (k && nyalaAwal) { k.checked = true; layer.addTo(peta); ringkas(); }
    }
  };

  /* tombol "lihat seluruh wilayah" + koordinat kursor */
  let batasAwal = null;
  const Rumah = L.Control.extend({
    options: { position: 'topleft' },
    onAdd() {
      const d = L.DomUtil.create('div', 'leaflet-bar tombol-rumah');
      d.innerHTML = '<a role="button" tabindex="0" title="Lihat seluruh wilayah" aria-label="Lihat seluruh wilayah"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 11 12 4l9 7v9h-6v-6H9v6H3z"/></svg></a>';
      L.DomEvent.disableClickPropagation(d);
      const go = () => { if (batasAwal) peta.fitBounds(batasAwal); else peta.setView(K.peta.pusat, K.peta.zoom); };
      d.firstChild.addEventListener('click', go);
      d.firstChild.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      return d;
    }
  });
  new Rumah().addTo(peta);
  const elKoor = document.getElementById('koordinat');
  const sentuh = window.matchMedia('(hover: none)').matches;
  const teksAwal = sentuh ? 'Ketuk peta untuk melihat koordinat' : 'Arahkan kursor ke peta';
  const tulisKoor = (e) => { elKoor.textContent = `Lintang ${e.latlng.lat.toFixed(5)}   Bujur ${e.latlng.lng.toFixed(5)}`; };
  elKoor.textContent = teksAwal;
  peta.on('mousemove', tulisKoor);
  peta.on('click', tulisKoor);                 // di HP: ketuk peta
  peta.on('mouseout', () => { if (!sentuh) elKoor.textContent = teksAwal; });

  bangunMenu();
  pilihDasar(dasarAwal);
  setTimeout(() => peta.invalidateSize(), 0);

  /* ---------- urutan tumpukan layer ---------- */
  [['pDAS', 405], ['pWS', 410], ['pAdm', 430], ['pSungai', 440]].forEach(([n, z]) => { peta.createPane(n).style.zIndex = z; });

  const palet = ['#ffb74d', '#aed581', '#ba68c8', '#4dd0e1', '#f06292', '#fff176', '#9575cd', '#81c784', '#ff8a65', '#64b5f6', '#e0e0e0', '#a1887f'];

  /* ---------- Wilayah Sungai ---------- */
  const WARNA_WS = '#b026e8';
  const wsGeo = L.geoJSON(window.DATA.ws, {
    pane: 'pWS',
    style: { color: WARNA_WS, weight: 2, opacity: 1, fill: false },
    onEachFeature: (f, l) => { l.bindTooltip(f.properties.nama, { sticky: true }); l.bindPopup(`<b>Wilayah Sungai</b><br>${f.properties.nama}`); }
  });
  const wsLayer = wsGeo;
  Fitur.daftar('wilayah-sungai', wsLayer, false, { judul: 'Wilayah Sungai', isi: [{ warna: WARNA_WS, label: 'WS Ciliwung-Cisadane', gelap: true }] });

  /* ---------- Batas DAS ---------- */
  const warnaDas = {};
  window.DATA.das.features.forEach((f, i) => { warnaDas[f.properties.nama] = palet[i % palet.length]; });
  const fmtHa = (n) => n.toLocaleString('id-ID');
  const dasLayer = L.geoJSON(window.DATA.das, {
    pane: 'pDAS',
    style: (f) => ({ color: warnaDas[f.properties.nama], weight: 1.8, opacity: 1, fillColor: warnaDas[f.properties.nama], fillOpacity: .42 }),
    onEachFeature: (f, l) => {
      const p = f.properties;
      l.bindTooltip(`<b>DAS ${p.nama}</b><br>Luas ± ${fmtHa(p.luas_ha)} ha`, { sticky: true, className: 'tip-das' });
      l.bindPopup(`<b>DAS ${p.nama}</b><br>${p.ws}<br>Luas ± ${fmtHa(p.luas_ha)} ha (hitungan dari data yang disederhanakan)`);
      l.on('mouseover', () => l.setStyle({ fillOpacity: .62, weight: 2.6 }));
      l.on('mouseout', () => dasLayer.resetStyle(l));
    }
  });
  Fitur.daftar('batas-das', dasLayer, false, {
    judul: 'Batas DAS',
    isi: Object.keys(warnaDas).map((n) => ({ warna: warnaDas[n], label: n }))
  });

  /* ---------- Sungai (orde 1 sampai 3) ---------- */
  const gayaSungai = { 1: { color: '#4fc3f7', weight: 3.2 }, 2: { color: '#29b6f6', weight: 1.8 }, 3: { color: '#81d4fa', weight: 1 } };
  const LABEL_ORDE = { 1: 'Sungai orde 1 (utama)', 2: 'Sungai orde 2', 3: 'Sungai orde 3' };
  const layerOrde = {};
  [1, 2, 3].forEach((o) => {
    layerOrde[o] = L.geoJSON(window.DATA.sungai, {
      pane: 'pSungai',
      filter: (f) => Number(f.properties.orde) === o,
      style: () => Object.assign({ opacity: .95, lineCap: 'round' }, gayaSungai[o]),
      onEachFeature: (f, l) => {
        const p = f.properties;
        const nama = p.nama ? p.nama.charAt(0).toUpperCase() + p.nama.slice(1) : 'Tanpa nama';
        l.bindTooltip(nama, { sticky: true });
        l.bindPopup(`<b>${nama}</b><br>Orde ${p.orde}${p.das ? '<br>DAS ' + p.das : ''}`);
      }
    });
    // orde kecil di bawah, orde 1 (sungai utama) selalu di atas
    layerOrde[o].on('add', () => [3, 2, 1].forEach((x) => { if (peta.hasLayer(layerOrde[x])) layerOrde[x].bringToFront(); }));
  });
  [1, 2, 3].forEach((o) => {
    Fitur.daftar('sungai-orde-' + o, layerOrde[o], false, {
      judul: 'Sungai',
      isi: [{ warna: gayaSungai[o].color, label: LABEL_ORDE[o], gelap: true }]
    });
  });
  const jmlOrde = [1, 2, 3].map((o) => layerOrde[o].getLayers().length);
  console.log('sungai → orde 1/2/3:', jmlOrde.join(' / '), 'ruas');

  /* ---------- Batas Administrasi (sementara: Kabupaten/Kota) ----------
     Garis putih tanpa isian, nama wilayah putih dengan tepi gelap agar terbaca di atas citra. */
  const geoAdm = L.geoJSON(window.DATA.admKabKota, {
    pane: 'pAdm',
    style: { color: '#ffffff', weight: 1.2, opacity: .95, fill: false },
    onEachFeature: (f, l) => {
      l.bindPopup(`<b>${f.properties.nama}</b><br>${f.properties.jenis}`);
      l.on('mouseover', () => l.setStyle({ weight: 2.5, opacity: 1 }));
      l.on('mouseout', () => geoAdm.resetStyle(l));
    }
  });
  const labelAdm = window.DATA.admKabKota.features.map((f) =>
    L.marker(f.properties.label || L.geoJSON(f).getBounds().getCenter(), {   // cadangan: pusat kotak batas jika data lama tanpa posisi
      interactive: false, keyboard: false,
      icon: L.divIcon({ className: 'label-wilayah w-' + f.properties.nama.toLowerCase().replace(/[^a-z0-9]+/g, '-'), html: `<span>${f.properties.nama}</span>`, iconSize: [0, 0] })
    }));
  const admKabKota = L.layerGroup([geoAdm].concat(labelAdm));
  Fitur.daftar('batas-adm', admKabKota, true, {
    judul: 'Batas Administrasi',
    isi: [{ warna: '#ffffff', label: 'Batas kabupaten/kota', gelap: true }]
  });
  batasAwal = geoAdm.getBounds();
  peta.fitBounds(batasAwal);
})();

/* ==========================================================================
   Pembaca shapefile bersama (dipakai Irigasi dan Situ)
   bacaShp('data/situ/situ')            -> array fitur GeoJSON (lintang-bujur)
   bacaShp('data/.../angke', 'Angke')   -> sama, plus atribut nama_di
   ========================================================================== */
async function bacaShp(base, namaDI) {
  const ambil = async (ext, teks, wajib) => {
    const r = await fetch(base + ext);
    if (!r.ok) {
      if (wajib) throw new Error(r.status + ' tidak ditemukan: ' + base + ext);
      return null;
    }
    return teks ? r.text() : r.arrayBuffer();
  };
  const [bufShp, bufDbf, prj] = await Promise.all([
    ambil('.shp', false, true),
    ambil('.dbf', false, true),
    ambil('.prj', true, false)
  ]);
  let geom;
  try {
    geom = shp.parseShp(bufShp, prj || undefined);   // otomatis ubah ke lintang-bujur
  } catch (e) {
    console.warn('Proyeksi .prj tidak terbaca, dipakai apa adanya:', base, e);
    geom = shp.parseShp(bufShp);
  }
  const fc = shp.combine([geom, shp.parseDbf(bufDbf)]);
  return fc.features
    .filter((f) => f.geometry)
    .map((f) => {
      if (namaDI) f.properties = Object.assign({}, f.properties, { nama_di: namaDI });
      return f;
    });
}

/* ---------- Layer Irigasi (dibaca langsung dari shapefile) ---------- */
(function () {
  'use strict';
  const K = window.KONFIG;
  const peta = window.peta;

  if (typeof shp === 'undefined') {
    console.error('Library shpjs belum dimuat. Cek <script> shpjs di index.html.');
    return;
  }

  /* kunci = nama di IRIGASI_LAYER (config.js); nama = tulisan di menu sidebar */
  const DEF = [
    { kunci: 'sawah_irigasi',    nama: 'Sawah Irigasi',    singkat: 'sawah',    pane: 'pSawah',    z: 420, titik: false },
    { kunci: 'saluran_irigasi',  nama: 'Saluran Irigasi',  singkat: 'saluran',  pane: 'pSaluran',  z: 450, titik: false },
    { kunci: 'bangunan_irigasi', nama: 'Bangunan Irigasi', singkat: 'bangunan', pane: 'pBangunan', z: 460, titik: true },
    { kunci: 'bendung',          nama: 'Bendung',          singkat: 'bendung',  pane: 'pBendung',  z: 470, titik: true }
  ];

  /* cari id item menu berdasarkan namanya */
  const idMenu = {};
  (K.menu || []).forEach((g) => (g.isi || []).forEach((it) => {
    idMenu[String(it.nama).trim().toLowerCase()] = it.id;
  }));

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* kumpulkan semua fitur satu layer (gabungan, atau 10 DI sekaligus) */
  async function muat(cfg) {
    if (cfg.gabungan) return bacaShp(cfg.gabungan, null);
    const hasil = await Promise.allSettled(
      IRIGASI_DI.map((d) => bacaShp(cfg.folder + d.id, d.nama))
    );
    const fitur = [];
    hasil.forEach((h, i) => {
      if (h.status === 'fulfilled') fitur.push(...h.value);
      else console.warn('Gagal baca:', cfg.folder + IRIGASI_DI[i].id, h.reason);
    });
    return fitur;
  }

  /* ====== tampilan layer irigasi ======
     Titik & garis diwarnai menurut kondisi (IRIGASI_KONDISI di config.js).
     Popup memakai gaya yang sama dengan popup situ. */
  // <<pembantu
  const KOND = IRIGASI_KONDISI.concat([IRIGASI_TANPA_DATA]);
  const t = (v) => (v === null || v === undefined ? '' : String(v).trim());
  const ada = (v) => t(v) !== '';
  const infoKondisi = (v) => KOND.find((x) => x.nama === t(v)) || IRIGASI_TANPA_DATA;
  const tingkat = (v) => IRIGASI_KONDISI.findIndex((x) => x.nama === t(v)) + 1;   // 0 = tanpa data, 4 = rusak berat
  const idr = (n, d) => Number(n).toLocaleString('id-ID', { maximumFractionDigits: d || 0 });
  const panjang = (m) => (Math.round(Number(m)) >= 1000 ? idr(Number(m) / 1000, 2) + ' km' : idr(m, 0) + ' m');

  const lencana = (kond) => {
    const i = infoKondisi(kond);
    return `<span class="lencana" style="--w:${i.warna}">${esc(ada(kond) ? t(kond) : i.nama)}</span>`;
  };
  const subjudul = (jenis, p) => `<div class="ps-lokasi">${jenis}${ada(p.nama_di) ? ' · DI ' + esc(t(p.nama_di)) : ''}</div>`;
  const info = (pasangan) => {
    const isi = pasangan.filter(([, v]) => ada(v)).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
    return isi ? `<dl class="ps-info">${isi}</dl>` : '';
  };
  const catatan = (v) => (ada(v) ? `<div class="catatan">${esc(t(v))}</div>` : '');

  /* "1 (rusak berat)" -> "1 pintu — rusak berat";  "2 (baik), 1 (rusak berat)" -> "3 pintu: 2 baik, 1 rusak berat" */
  function ringkasPintu(jml, kond) {
    const j = t(jml), k = t(kond);
    const awal = j ? j + ' pintu' : '';
    if (!k) return esc(awal);
    const bagian = k.split(/,\s*/).map((s) => s.match(/^(\d+) \((.+)\)$/));
    if (!bagian.every(Boolean)) return esc(awal ? awal + ' — ' + k : k);
    if (bagian.length === 1 && bagian[0][1] === j) return esc(awal + ' — ' + bagian[0][2]);
    return esc((awal ? awal + ': ' : '') + bagian.map((m) => m[1] + ' ' + m[2]).join(', '));
  }

  const POPUP = {
    bendung: (p) => `<div class="popup-situ"><div class="ps-judul">Bendung ${esc(t(p.nama_di))}</div>` +
      info([
        ['Luas DI', ada(p.luas_ha) ? idr(p.luas_ha) + ' ha' : ''],
        ['Kab./Kota', ada(p.kab_kota) ? esc(t(p.kab_kota)).split(/,\s*/).join('<br>') : ''],
        ['Kecamatan', esc(t(p.kecamatan))],
        ['Lintang', esc(t(p.ls))],
        ['Bujur', esc(t(p.bt))]
      ]) + catatan(p.keterangan) + '</div>',
    saluran_irigasi: (p) => `<div class="popup-situ"><div class="ps-judul">${esc(t(p.nama) || 'Saluran (tanpa nama)')}</div>` +
      lencana(p.kondisi) + subjudul('Saluran irigasi', p) +
      info([['Panjang', ada(p.panjang_m) ? panjang(p.panjang_m) : '']]) + '</div>',
    bangunan_irigasi: (p) => `<div class="popup-situ"><div class="ps-judul">${esc(t(p.nama) || 'Bangunan (tanpa nama)')}</div>` +
      lencana(p.kondisi) + subjudul('Bangunan irigasi', p) +
      info([['Pintu', ringkasPintu(p.jml_pintu, p.kond_pintu)]]) + catatan(p.keterangan) + '</div>',
    sawah_irigasi: (p) => `<div class="popup-situ"><div class="ps-judul">Sawah irigasi</div>` +
      `<div class="ps-lokasi">${ada(p.nama_di) ? 'DI ' + esc(t(p.nama_di)) : ''}</div>` +
      info([['Luas', ada(p.luas_ha) ? idr(p.luas_ha, 2) + ' ha' : '']]) + '</div>'
  };
  // pembantu>>

  const radiusBangunan = (z) => (z <= 10 ? 2.5 : z === 11 ? 3.5 : z === 12 ? 4.5 : z === 13 ? 5.5 : 7);
  const bobotSaluran = (z) => (z <= 11 ? 2 : z <= 13 ? 3 : 4);
  const zoomNow = () => peta.getZoom() || 10;

  /* label nama bendung disembunyikan saat peta jauh (zoom < 12) supaya tidak saling menimpa */
  const aturZoomJauh = () => peta.getContainer().classList.toggle('zoom-jauh', zoomNow() < 12);
  peta.on('zoomend', aturZoomJauh);
  aturZoomJauh();

  const LEGENDA_KONDISI = KOND.map((x) => ({ warna: x.warna, label: x.nama }));

  DEF.forEach((d) => {
    const cfg = IRIGASI_LAYER[d.kunci];
    peta.createPane(d.pane).style.zIndex = d.z;

    const gaya = {
      sawah_irigasi: () => cfg.style,
      saluran_irigasi: (f) => ({ color: infoKondisi((f.properties || {}).kondisi).warna, weight: bobotSaluran(zoomNow()), opacity: 0.95 }),
      bangunan_irigasi: (f) => ({
        radius: radiusBangunan(zoomNow()), color: '#ffffff', weight: zoomNow() >= 13 ? 2 : 1.5,
        fillColor: infoKondisi((f.properties || {}).kondisi).warna, fillOpacity: 1
      }),
      bendung: () => cfg.style
    }[d.kunci];

    const opsi = {
      pane: d.pane,
      pointToLayer: d.kunci === 'bendung'
        ? (f, ll) => L.marker(ll, {
            pane: d.pane, riseOnHover: true,
            icon: L.divIcon({ className: 'ikon-bendung', html: `<span style="background:${cfg.style.fillColor}"></span>`, iconSize: [22, 22], iconAnchor: [11, 11] })
          })
        : (f, ll) => L.circleMarker(ll, { pane: d.pane }),
      style: gaya,
      onEachFeature: (f, l) => {
        const p = f.properties || {};
        l.bindPopup(POPUP[d.kunci](p), { maxWidth: 320 });
        if (d.kunci === 'bendung') {
          l.bindTooltip('Bendung ' + esc(t(p.nama_di)), { permanent: true, direction: 'right', offset: [12, 0], className: 'label-bendung' });
        } else if (d.kunci !== 'sawah_irigasi' && ada(p.nama)) {
          l.bindTooltip(esc(t(p.nama)), { sticky: true });
        }
      }
    };

    const legenda = (d.kunci === 'saluran_irigasi' || d.kunci === 'bangunan_irigasi')
      ? { judul: d.nama + ' (kondisi)', isi: LEGENDA_KONDISI }
      : { judul: d.nama, isi: [{ warna: d.kunci === 'bendung' ? cfg.style.fillColor : cfg.style.color, label: d.nama }] };

    /* satu layer per daerah irigasi: menu Irigasi → DI … → Bendung/Saluran/Bangunan/Sawah */
    const perDI = {};
    IRIGASI_DI.forEach((di) => {
      const layer = L.geoJSON(null, opsi);
      perDI[di.nama] = layer;
      if (d.kunci === 'bangunan_irigasi' || d.kunci === 'saluran_irigasi') {
        peta.on('zoomend', () => { if (peta.hasLayer(layer)) layer.setStyle(gaya); });
        layer.on('add', () => layer.setStyle(gaya));
      }
      /* daftarkan ke menu: setelah ini "Belum tersedia" hilang */
      Fitur.daftar(`di-${di.id}-${d.singkat}`, layer, false, legenda);
    });

    /* isi data di latar belakang lalu dibagi per DI (kolom nama_di);
       kondisi terburuk digambar paling atas supaya tidak tertutup yang baik */
    muat(cfg).then((fitur) => {
      if (d.kunci === 'bangunan_irigasi' || d.kunci === 'saluran_irigasi') {
        fitur.sort((x, y) => tingkat((x.properties || {}).kondisi) - tingkat((y.properties || {}).kondisi));
      }
      const kelompok = {};
      fitur.forEach((f) => {
        const di = t((f.properties || {}).nama_di);
        (kelompok[di] = kelompok[di] || []).push(f);
      });
      Object.entries(kelompok).forEach(([di, fs]) => {
        if (perDI[di]) perDI[di].addData({ type: 'FeatureCollection', features: fs });
        else console.warn(d.kunci, ': DI tidak dikenal di IRIGASI_DI →', di, `(${fs.length} fitur)`);
      });
      console.log(d.kunci, '→', fitur.length, 'fitur dalam', Object.keys(kelompok).length, 'DI');
    }).catch((e) => console.error('Gagal memuat', d.kunci, e));
  });
})();


/* ---------- Sebaran Situ per wilayah ----------
   Dibaca dari data/situ.js (window.DATA.situ). Tiap titik punya kolom "wilayah":
   Kota Bogor, Kabupaten Bogor, Kota Depok, Kota Bekasi, atau Kabupaten Bekasi.
   Situ di luar kelima wilayah itu sudah dibuang saat data disiapkan. */
(function () {
  'use strict';
  const K = window.KONFIG;
  const peta = window.peta;

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ada = (v) => v !== null && v !== undefined && String(v).trim() !== '';
  const teks = (v) => (ada(v) ? String(v).trim() : '');

  const dataSitu = window.DATA && window.DATA.situ && window.DATA.situ.features;
  if (!dataSitu) { console.error('data/situ.js tidak termuat (window.DATA.situ kosong)'); return; }

  /* item menu situ per wilayah: nama wilayah -> id menu */
  const WILAYAH = {
    'Kota Bogor': 'situ-kota-bogor',
    'Kabupaten Bogor': 'situ-kabupaten-bogor',
    'Kota Depok': 'situ-kota-depok',
    'Kota Bekasi': 'situ-kota-bekasi',
    'Kabupaten Bekasi': 'situ-kabupaten-bekasi'
  };

  peta.createPane('pSitu').style.zIndex = 480;
  peta.on('popupopen', (e) => {
    const el = e.popup.getElement();
    const b = el && el.querySelector('.salin-koor');
    if (!b) return;
    b.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(b.dataset.koor);
        b.textContent = 'Tersalin ✓';
      } catch (err) {
        window.prompt('Salin koordinat ini:', b.dataset.koor);
      }
      setTimeout(() => { b.textContent = 'Salin koordinat'; }, 1600);
    });
  });
  const ZOOM_SITU = 17;   // tingkat zoom saat titik situ diklik (sama dengan Orthophoto Situ); naikkan untuk lebih dekat

  /* tiga kategori, warnanya sama di semua wilayah */
  const KAT = {
    Ada:      { warna: '#1f78b4', label: 'Teridentifikasi' },
    Menyusut: { warna: '#ff9800', label: 'Menyusut' },
    Hilang:   { warna: '#e31a1c', label: 'Hilang / alih fungsi' }
  };
  const kategori = (p) => {
    const kond = teks(p.Kondisi_1) || teks(p.Kondisi);
    if (teks(p.Status) === 'Hilang' || kond === 'Hilang' || /alih fungsi/i.test(kond)) return 'Hilang';
    if (kond === 'Menyusut') return 'Menyusut';
    return 'Ada';
  };

  function buatLayer(fitur) {
    return L.geoJSON({ type: 'FeatureCollection', features: fitur }, {
      pane: 'pSitu',
      pointToLayer: (f, ll) => L.circleMarker(ll, {
        pane: 'pSitu', radius: 6, color: '#ffffff', weight: 1.5,
        fillColor: KAT[kategori(f.properties || {})].warna, fillOpacity: 1
      }),
      onEachFeature: (f, l) => {
        const p = f.properties || {};
        const nama = ada(p.field_2) ? p.field_2 : 'Situ (tanpa nama)';
        const kLuas = Object.keys(p).find((k) => /^luas/i.test(k));
        const luas = kLuas && ada(p[kLuas]) && Number(p[kLuas]) > 0
          ? Number(p[kLuas]).toLocaleString('id-ID') + ' m²' : null;
        const [bujur, lintang] = f.geometry.coordinates;
        const koor = `${lintang.toFixed(5)}, ${bujur.toFixed(5)}`;
        const baris = [
          ['Wilayah', p.wilayah],
          ['Desa', p.Desa],
          ['Kecamatan', p.Kecamatan],
          ['Status', p.Status],
          ['Kondisi', ada(p.Kondisi_1) ? p.Kondisi_1 : p.Kondisi],
          ['Luas KIB', luas],
          ['Wilayah Sungai', p.WS],
          ['Keterangan', p.Keterangan],
          ['Koordinat', koor]
        ].filter(([k, v]) => ada(v))
         .map(([k, v]) => `<tr><th style="text-align:left;padding-right:8px;vertical-align:top">${k}</th><td>${esc(v)}</td></tr>`)
         .join('');
        l.bindTooltip(esc(nama), { permanent: true, direction: 'right', offset: [8, 0], className: 'label-situ' });
        l._prio = kLuas ? Number(p[kLuas]) || 0 : 0;   // situ yang lebih luas namanya diutamakan saat label berdesakan
        l.bindPopup(`<b>Situ ${esc(nama)}</b><table>${baris}</table>` +
          `<div class="koor-aksi"><button type="button" class="salin-koor" data-koor="${koor}">Salin koordinat</button>` +
          `<a class="buka-peta" href="https://www.google.com/maps?q=${lintang},${bujur}" target="_blank" rel="noopener">Buka di Google Maps</a></div>`,
          { autoPan: false });
        /* klik titik situ: peta terbang ke situ itu (titik agak di bawah tengah supaya popup muat) */
        l.on('click', () => {
          const z = Math.max(peta.getZoom(), ZOOM_SITU);
          const tujuan = peta.unproject(peta.project(l.getLatLng(), z).subtract([0, 80]), z);
          peta.flyTo(tujuan, z);
        });
      }
    });
  }

  const semuaItem = {};
  (K.menu || []).forEach((g) => (g.isi || []).forEach((it) => { semuaItem[it.id] = it; }));

  const layerWilayah = {};
  Object.keys(WILAYAH).forEach((w) => {
    const id = WILAYAH[w];
    const fitur = dataSitu.filter((f) => (f.properties || {}).wilayah === w);
    const n = {};
    fitur.forEach((f) => { const k = kategori(f.properties || {}); n[k] = (n[k] || 0) + 1; });
    if (semuaItem[id]) semuaItem[id].ket = `${fitur.length} situ`;
    else console.warn('Item menu tidak ditemukan:', id, '(cek js/config.js)');
    layerWilayah[w] = buatLayer(fitur);
    Fitur.daftar(id, layerWilayah[w], false, {
      judul: 'Situ ' + w,
      isi: Object.keys(KAT).map((k) => ({ warna: KAT[k].warna, label: `${KAT[k].label} (${n[k] || 0})` }))
    });
  });
  console.log('situ →', dataSitu.length, 'titik, dibagi', Object.keys(WILAYAH).length, 'wilayah');

  /* ---------- Label nama situ ----------
     Nama tampil terus di samping titik. Bila dua label bertabrakan di layar, yang lebih sempit disembunyikan
     sementara (situ yang lebih luas diutamakan); perbesar peta untuk melihat semuanya. */
  let jadwalLabel = 0;
  function aturLabelSitu() {
    cancelAnimationFrame(jadwalLabel);
    jadwalLabel = requestAnimationFrame(() => {
      const daftar = [];
      Object.values(layerWilayah).forEach((ly) => {
        if (!peta.hasLayer(ly)) return;
        ly.eachLayer((m) => {
          const tip = m.getTooltip && m.getTooltip();
          const el = tip && tip.getElement();
          if (el) daftar.push({ el, prio: m._prio || 0 });
        });
      });
      daftar.sort((a, b) => b.prio - a.prio);
      const terpakai = [];
      daftar.forEach(({ el }) => {
        el.classList.remove('label-tersembunyi');
        const r = el.getBoundingClientRect();
        const tabrak = terpakai.some((q) => r.left < q.right + 3 && r.right > q.left - 3 && r.top < q.bottom + 1 && r.bottom > q.top - 1);
        if (tabrak) el.classList.add('label-tersembunyi'); else terpakai.push(r);
      });
    });
  }
  Object.values(layerWilayah).forEach((ly) => ly.on('add remove', aturLabelSitu));
  peta.on('moveend zoomend', aturLabelSitu);

  /* ---------- Fokus wilayah ----------
     Mencentang situ suatu wilayah: peta zoom ke wilayah itu dan wilayah lain tertutup putih.
     Mencentang beberapa wilayah: semuanya jadi fokus. Tidak ada yang tercentang: kembali normal. */
  const admFitur = ((window.DATA || {}).admKabKota || { features: [] }).features;
  const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const DUNIA = [[-89, -360], [-89, 360], [89, 360], [89, -360]];
  const cincin = (f) => {
    const g = f.geometry;
    const poligon = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    return poligon.flatMap((pl) => pl.map((r) => r.map(([x, y]) => [y, x])));
  };

  peta.createPane('pFokus').style.zIndex = 475;        // di atas sungai & irigasi, di bawah titik situ
  peta.createPane('pFokusGaris').style.zIndex = 476;
  const terpilih = new Set();
  let topeng = null, garis = null;

  function terapkanFokus() {
    if (topeng) { peta.removeLayer(topeng); topeng = null; }
    if (garis) { peta.removeLayer(garis); garis = null; }
    const wadah = peta.getContainer();
    wadah.classList.toggle('fokus', terpilih.size > 0);
    Object.keys(WILAYAH).forEach((w) => wadah.classList.toggle('s-' + slug(w), terpilih.has(w)));

    if (!terpilih.size) {   // tidak ada yang dipilih: lihat seluruh Bodebek
      if (admFitur.length) peta.flyToBounds(L.geoJSON({ type: 'FeatureCollection', features: admFitur }).getBounds(), { padding: [20, 20] });
      return;
    }
    const dipilih = admFitur.filter((f) => terpilih.has(f.properties.nama));
    if (!dipilih.length) return;
    const lingkar = [DUNIA];
    dipilih.forEach((f) => cincin(f).forEach((r) => lingkar.push(r)));
    /* wilayah lain: kabut biru-abu pucat (peta di bawahnya samar terlihat), bukan putih polos */
    topeng = L.polygon(lingkar, {
      pane: 'pFokus', stroke: false, fillColor: '#e6edf6', fillOpacity: 0.88, fillRule: 'evenodd', interactive: true
    }).addTo(peta);
    /* garis batas wilayah terpilih: biru tua dengan lingkar cahaya putih di sekelilingnya */
    const fc = { type: 'FeatureCollection', features: dipilih };
    garis = L.featureGroup([
      L.geoJSON(fc, { pane: 'pFokusGaris', interactive: false, style: { color: '#ffffff', weight: 8, opacity: 0.85, fill: false } }),
      L.geoJSON(fc, { pane: 'pFokusGaris', interactive: false, style: { color: '#0c2a5b', weight: 2.5, fill: false } })
    ]).addTo(peta);
    peta.flyToBounds(garis.getBounds(), { padding: [30, 30] });
  }


  /* ---------- Sorot situ (otomatis, tidak ada di menu) ----------
     Begitu situ suatu wilayah dicentang, area di luar situ digelapkan dan sekitar SETIAP situ wilayah itu
     dibiarkan terang (tepi melunak). Data situ berupa titik, jadi "area situ" = lingkaran di sekitar titik
     dengan jari-jari dari Luas KIB (setara luas lingkaran, dikali 2), minimal 60 m dan 16 piksel di layar,
     sehingga situ tanpa luas atau berstatus hilang tetap tersorot. Tidak ada wilayah tercentang: peta normal. */
  const GELAP = 'rgba(6, 18, 38, 0.5)';
  peta.createPane('pSorot').style.zIndex = 474;      // di atas sungai & irigasi, di bawah penutup wilayah lain
  peta.getPane('pSorot').style.pointerEvents = 'none';
  const kunciLuas = (pr) => Object.keys(pr).find((k) => /^luas/i.test(k));
  const situSorot = dataSitu.filter((f) => f.geometry && f.geometry.type === 'Point'
    && Number.isFinite(f.geometry.coordinates[0]) && Number.isFinite(f.geometry.coordinates[1]))
    .map((f) => {
      const pr = f.properties || {};
      const k = kunciLuas(pr);
      const luas = k ? Number(String(pr[k]).replace(',', '.')) : 0;
      return {
        wilayah: pr.wilayah, lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0],
        meter: Math.max(luas > 0 ? Math.sqrt(luas / Math.PI) * 2 : 0, 60)
      };
    });
  if (situSorot.length !== dataSitu.length) console.warn('Sorot situ: ada situ tanpa koordinat titik yang sah', dataSitu.length - situSorot.length);

  const Sorot = L.Layer.extend({
    onAdd(map) {
      this._map = map;
      this._kanvas = L.DomUtil.create('canvas', 'leaflet-sorot');
      this._kanvas.style.pointerEvents = 'none';
      this._kanvas.setAttribute('aria-hidden', 'true');
      map.getPane('pSorot').appendChild(this._kanvas);
      this._gambar = () => {
        if (this._raf) return;
        this._raf = window.requestAnimationFrame(() => { this._raf = 0; this.perbarui(); });
      };
      map.on('move zoom moveend zoomend resize viewreset', this._gambar);
      this.perbarui();
    },
    onRemove(map) {
      map.off('move zoom moveend zoomend resize viewreset', this._gambar);
      L.DomUtil.remove(this._kanvas);
    },
    perbarui() {
      if (!this._map || !this._kanvas) return;
      const map = this._map, kv = this._kanvas, ukuran = map.getSize();
      const dpr = window.devicePixelRatio || 1;
      const lebar = Math.round(ukuran.x * dpr), tinggi = Math.round(ukuran.y * dpr);
      if (kv.width !== lebar || kv.height !== tinggi) {
        kv.width = lebar; kv.height = tinggi;
        kv.style.width = ukuran.x + 'px'; kv.style.height = ukuran.y + 'px';
      }
      L.DomUtil.setPosition(kv, map.containerPointToLayerPoint([0, 0]));
      const ctx = kv.getContext && kv.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, kv.width, kv.height);
      this.jumlahTersorot = 0;
      if (!terpilih.size) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = GELAP;
      ctx.fillRect(0, 0, ukuran.x, ukuran.y);
      ctx.globalCompositeOperation = 'destination-out';
      const mPerPx = (lat) => 156543.03392 * Math.cos(lat * Math.PI / 180) / Math.pow(2, map.getZoom());
      situSorot.forEach((s) => {
        if (!terpilih.has(s.wilayah)) return;
        const t = map.latLngToContainerPoint([s.lat, s.lng]);
        const r = Math.max(s.meter / mPerPx(s.lat), 16);
        if (t.x < -r || t.y < -r || t.x > ukuran.x + r || t.y > ukuran.y + r) return;   // di luar layar
        const g = ctx.createRadialGradient(t.x, t.y, r * 0.65, t.x, t.y, r);
        g.addColorStop(0, 'rgba(0,0,0,1)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(t.x, t.y, r, 0, Math.PI * 2); ctx.fill();
        this.jumlahTersorot++;
      });
    }
  });
  const sorot = new Sorot().addTo(peta);   // selalu aktif; hanya menggelapkan bila ada wilayah situ tercentang
  window.sorotSitu = sorot;

  Object.keys(WILAYAH).forEach((w) => {
    const ly = layerWilayah[w];
    ly.on('add', (e) => { if (e.target !== ly) return; terpilih.add(w); terapkanFokus(); sorot.perbarui(); });
    ly.on('remove', (e) => { if (e.target !== ly) return; terpilih.delete(w); terapkanFokus(); sorot.perbarui(); });
  });
})();


/* ---------- Tombol Unduh Peta (PDF) ----------
   Peta digambar ulang sendiri ke kanvas (ubin, garis/poligon SVG, titik, dan label) sesuai posisi
   di layar, lalu disusun ke PDF A4 mendatar: judul, peta, legenda, arah utara, skala, dan sumber.
   html2canvas tidak dipakai untuk peta karena membuat garis & poligon Leaflet bergeser. */
(function () {
  'use strict';
  const peta = window.peta;
  const K = window.KONFIG || {};

  const Unduh = L.Control.extend({
    options: { position: 'topleft' },
    onAdd() {
      const d = L.DomUtil.create('div', 'leaflet-bar tombol-rumah tombol-unduh');
      d.innerHTML = '<a role="button" tabindex="0" title="Unduh peta (PDF)" aria-label="Unduh peta sebagai PDF"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg></a>';
      L.DomEvent.disableClickPropagation(d);
      const a = d.firstChild;
      const go = () => unduhPeta(a);
      a.addEventListener('click', go);
      a.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      return d;
    }
  });
  new Unduh().addTo(peta);

  const tunggu = (ms) => new Promise((r) => setTimeout(r, ms));

  /* tunggu ubin selesai dimuat (paling lama 8 detik) */
  async function tungguUbin() {
    const wadah = peta.getContainer();
    for (let i = 0; i < 40; i++) {
      const belum = [...wadah.querySelectorAll('img.leaflet-tile')].filter((im) => !im.complete);
      if (!belum.length) return;
      await tunggu(200);
    }
  }

  /* opasitas & filter efektif dari elemen sampai ke wadah peta */
  function gayaEfektif(el, wadah) {
    let opasitas = 1, filter = '';
    for (let n = el; n && n !== wadah; n = n.parentElement) {
      const cs = getComputedStyle(n);
      opasitas *= Number(cs.opacity);
      if (cs.filter && cs.filter !== 'none') filter = (cs.filter + ' ' + filter).trim();
      if (cs.visibility === 'hidden' || cs.display === 'none') return null;
    }
    return { opasitas, filter: filter || 'none' };
  }

  /* kotak teks yang sebenarnya (label Leaflet sering berukuran 0 dan teksnya meluap) */
  function kotakTeks(el) {
    const rg = document.createRange();
    rg.selectNodeContents(el);
    return rg.getBoundingClientRect();
  }

  function muatGambar(src) {
    return new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = rej;
      im.src = src;
    });
  }

  /* gambar isi peta ke kanvas */
  async function gambarPeta(skala) {
    const wadah = peta.getContainer();
    const R = wadah.getBoundingClientRect();
    const kv = document.createElement('canvas');
    kv.width = Math.round(R.width * skala);
    kv.height = Math.round(R.height * skala);
    const ctx = kv.getContext('2d');
    ctx.scale(skala, skala);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, R.width, R.height);

    // pane daun (yang berisi layer), diurutkan menurut z-index seperti di layar
    const pane = [...wadah.querySelectorAll('.leaflet-pane')]
      .filter((p) => !p.classList.contains('leaflet-map-pane'))
      .map((p, i) => ({ p, z: Number(getComputedStyle(p).zIndex) || 0, i }))
      .sort((a, b) => a.z - b.z || a.i - b.i)
      .map((x) => x.p);
    const sudah = new Set();

    for (const p of pane) {
      const unsur = p.querySelectorAll('img, svg, canvas, .leaflet-tooltip, .leaflet-div-icon, .leaflet-marker-icon');
      for (const el of unsur) {
        if (sudah.has(el)) continue;
        sudah.add(el);
        if (el.closest('svg') && el.tagName.toLowerCase() !== 'svg') continue;           // isi SVG digambar bersama SVG-nya
        if (el.closest('.leaflet-popup-pane')) continue;
        const g = gayaEfektif(el, wadah);
        if (!g || g.opasitas <= 0) continue;
        const grafis = ['img', 'svg', 'canvas'].includes(el.tagName.toLowerCase());
        const r = grafis ? el.getBoundingClientRect() : kotakTeks(el);
        const x = r.left - R.left, y = r.top - R.top;
        if (r.width === 0 || r.height === 0 || x > R.width || y > R.height || x + r.width < 0 || y + r.height < 0) continue;
        ctx.save();
        ctx.globalAlpha = g.opasitas;
        if ('filter' in ctx) ctx.filter = g.filter;
        const tag = el.tagName.toLowerCase();
        try {
          if (tag === 'img') {
            if (el.complete && el.naturalWidth) ctx.drawImage(el, x, y, r.width, r.height);
          } else if (tag === 'canvas') {
            ctx.drawImage(el, x, y, r.width, r.height);
          } else if (tag === 'svg') {
            const salin = el.cloneNode(true);
            salin.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
            salin.setAttribute('width', r.width);
            salin.setAttribute('height', r.height);
            salin.style.transform = '';
            const teks = new XMLSerializer().serializeToString(salin);
            const url = URL.createObjectURL(new Blob([teks], { type: 'image/svg+xml;charset=utf-8' }));
            try { ctx.drawImage(await muatGambar(url), x, y, r.width, r.height); } finally { URL.revokeObjectURL(url); }
          } else {
            // label (div icon / tooltip): gambar teksnya
            const t = (el.innerText || '').trim();
            const inti = el.querySelector('span, b, strong') || el;   // teks label kadang ada di elemen anak
            const ri = r;
            if (t && ri.width) {
              const cs = getComputedStyle(inti);
              ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              const cx = ri.left - R.left + ri.width / 2, cy = ri.top - R.top + ri.height / 2;
              ctx.lineJoin = 'round';
              ctx.lineWidth = 3;
              ctx.strokeStyle = 'rgba(0,0,0,.55)';
              if (cs.color && /rgb\((\d+), (\d+), (\d+)\)/.test(cs.color)) {
                const [, a, b, c] = cs.color.match(/rgb\((\d+), (\d+), (\d+)\)/).map(Number);
                if (a + b + c < 300) ctx.strokeStyle = 'rgba(255,255,255,.9)';   // teks gelap → bingkai putih
              }
              ctx.strokeText(t, cx, cy);
              ctx.fillStyle = cs.color || '#fff';
              ctx.fillText(t, cx, cy);
            }
          }
        } catch (e) {
          console.warn('Satu bagian peta tidak bisa digambar', el, e);
        }
        ctx.restore();
      }
    }
    return kv;
  }

  /* legenda diambil dari kotak legenda di layar */
  function bacaLegenda() {
    const kotak = document.getElementById('legenda');
    if (!kotak || kotak.hidden) return [];
    return [...kotak.querySelectorAll('.grup')].map((g) => ({
      judul: (g.querySelector('b') || {}).textContent || '',
      isi: [...g.querySelectorAll('.baris')].map((b) => {
        const k = b.querySelector('.kotak');
        const cs = k ? getComputedStyle(k) : null;
        return { label: b.textContent.trim(), warna: cs ? cs.borderTopColor : '#999', gelap: k && k.classList.contains('gelap') };
      })
    }));
  }
  const keRGB = (c) => {
    const m = String(c).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : [150, 150, 150];
  };

  /* panjang skala yang "bulat" */
  function skalaBulat(meterMaks) {
    const pangkat = 10 ** Math.floor(Math.log10(meterMaks));
    const d = meterMaks / pangkat;
    return (d >= 5 ? 5 : d >= 2 ? 2 : 1) * pangkat;
  }

  async function unduhPeta(tombol) {
    if (!window.jspdf) {
      alert('Library PDF (jsPDF) belum dimuat. Periksa sambungan internet, lalu muat ulang halaman.');
      return;
    }
    tombol.style.opacity = '.4';
    tombol.style.pointerEvents = 'none';
    try {
      await tungguUbin();
      const kv = await gambarPeta(2);
      let dataPeta;
      try {
        dataPeta = kv.toDataURL('image/jpeg', 0.92);
      } catch (e) {
        throw new Error('Salah satu peta dasar tidak mengizinkan disalin ke gambar. Ganti basemap (mis. Satelit/OSM) lalu coba lagi.');
      }

      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({ orientation: 'l', unit: 'mm', format: 'a4' });
      const PW = pdf.internal.pageSize.getWidth();   // 297
      const PH = pdf.internal.pageSize.getHeight();  // 210
      const m = 10;
      const ID = K.identitas || {};
      const lebarPanel = 62;

      // bingkai & judul
      pdf.setDrawColor(10, 46, 92);
      pdf.setLineWidth(0.6);
      pdf.rect(m - 3, m - 3, PW - 2 * (m - 3), PH - 2 * (m - 3));
      pdf.setTextColor(10, 46, 92);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(15);
      pdf.text(`Peta ${ID.judul || 'WebGIS'}`, m, m + 5);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9);
      pdf.setTextColor(70, 80, 95);
      pdf.text(ID.subjudul || '', m, m + 10);
      pdf.text(`Dicetak: ${new Date().toLocaleString('id-ID')}`, PW - m, m + 5, { align: 'right' });
      if (ID.instansi) pdf.text(ID.instansi, PW - m, m + 10, { align: 'right' });

      // gambar peta
      const atas = m + 14;
      const maxW = PW - 2 * m - lebarPanel - 4, maxH = PH - atas - m - 8;
      const rr = Math.min(maxW / kv.width, maxH / kv.height);
      const iw = kv.width * rr, ih = kv.height * rr;
      const px = m, py = atas;
      pdf.addImage(dataPeta, 'JPEG', px, py, iw, ih);
      pdf.setDrawColor(120, 130, 140);
      pdf.setLineWidth(0.3);
      pdf.rect(px, py, iw, ih);

      // panel kanan
      const kx = px + iw + 5;
      let ky = py;

      // arah utara
      pdf.setFillColor(10, 46, 92);
      pdf.triangle(kx + 8, ky + 1, kx + 4, ky + 11, kx + 8, ky + 8.5, 'F');
      pdf.setFillColor(255, 255, 255);
      pdf.setDrawColor(10, 46, 92);
      pdf.triangle(kx + 8, ky + 1, kx + 12, ky + 11, kx + 8, ky + 8.5, 'FD');
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(10);
      pdf.setTextColor(10, 46, 92);
      pdf.text('U', kx + 8, ky + 15.5, { align: 'center' });

      // skala
      const ukuran = peta.getSize();
      const tengahY = ukuran.y / 2;
      const meterLebar = peta.distance(peta.containerPointToLatLng([0, tengahY]), peta.containerPointToLatLng([ukuran.x, tengahY]));
      const mmPerMeter = iw / meterLebar;
      const panjangM = skalaBulat((lebarPanel - 22) / mmPerMeter);
      const panjangMM = panjangM * mmPerMeter;
      const sx = kx + 20, sy = ky + 7;
      pdf.setLineWidth(0.3);
      pdf.setDrawColor(30, 30, 30);
      pdf.setFillColor(30, 30, 30);
      pdf.rect(sx, sy, panjangMM / 2, 1.6, 'F');
      pdf.setFillColor(255, 255, 255);
      pdf.rect(sx + panjangMM / 2, sy, panjangMM / 2, 1.6, 'FD');
      pdf.rect(sx, sy, panjangMM, 1.6);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7);
      pdf.setTextColor(30, 30, 30);
      const tSkala = (v) => (v >= 1000 ? `${(v / 1000).toLocaleString('id-ID')} km` : `${v} m`);
      pdf.text('0', sx, sy + 5, { align: 'center' });
      pdf.text(tSkala(panjangM), sx + panjangMM, sy + 5, { align: 'center' });
      const skalaAngka = Math.round(meterLebar * 1000 / iw / 1000) * 1000;
      pdf.text(`Skala ± 1 : ${skalaAngka.toLocaleString('id-ID')} (A4)`, sx, sy - 2);
      ky += 22;

      // legenda
      pdf.setDrawColor(200, 206, 214);
      pdf.line(kx, ky, PW - m, ky);
      ky += 5;
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(10);
      pdf.setTextColor(10, 46, 92);
      pdf.text('Legenda', kx, ky);
      ky += 4;
      const legenda = bacaLegenda();
      // teks sumber di pojok kanan bawah: hitung dulu tingginya supaya legenda tidak menimpanya
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7);
      const sumber = pdf.splitTextToSize(`${ID.sumber || 'Sumber data: BIG, KLHK, Dinas, dan BBWS'}. Basemap: Esri / OpenStreetMap.`, lebarPanel + 2);
      const tinggiSumber = sumber.length * 2.6;
      const bawah = PH - m - 6 - tinggiSumber;
      if (!legenda.length) {
        pdf.setFont('helvetica', 'italic');
        pdf.setFontSize(8);
        pdf.setTextColor(110, 120, 130);
        pdf.text('Tidak ada layer yang aktif.', kx, ky + 3);
      }
      let terpotong = false;
      for (const g of legenda) {
        if (ky > bawah) { terpotong = true; break; }
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(8);
        pdf.setTextColor(30, 40, 50);
        const judulBaris = pdf.splitTextToSize(g.judul, lebarPanel - 2);
        pdf.text(judulBaris, kx, ky + 3);
        ky += 3.6 * judulBaris.length + 1;
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(7.5);
        for (const b of g.isi) {
          if (ky > bawah) { terpotong = true; break; }
          const [r, gg, bb] = keRGB(b.warna);
          if (b.gelap) { pdf.setFillColor(43, 58, 74); pdf.setDrawColor(r, gg, bb); pdf.setLineWidth(0.6); pdf.rect(kx, ky, 4, 3, 'FD'); }
          else {
            pdf.setFillColor(Math.round(r + (255 - r) * 0.6), Math.round(gg + (255 - gg) * 0.6), Math.round(bb + (255 - bb) * 0.6));
            pdf.setDrawColor(r, gg, bb); pdf.setLineWidth(0.6); pdf.rect(kx, ky, 4, 3, 'FD');
          }
          pdf.setLineWidth(0.3);
          const baris = pdf.splitTextToSize(b.label, lebarPanel - 7);
          pdf.text(baris, kx + 6, ky + 2.4);
          ky += Math.max(4.2, 3.3 * baris.length + 0.9);
        }
        ky += 2;
      }
      if (terpotong) {
        pdf.setFont('helvetica', 'italic');
        pdf.setFontSize(7);
        pdf.setTextColor(110, 120, 130);
        pdf.text('(legenda lain tidak muat)', kx, bawah + 4);
      }

      // sumber & koordinat
      const b = peta.getBounds();
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7);
      pdf.setTextColor(90, 100, 110);
      const fmt = (v, pos, neg) => `${Math.abs(v).toFixed(3)}° ${v >= 0 ? pos : neg}`;
      pdf.text(`Cakupan: ${fmt(b.getSouth(), 'LU', 'LS')} - ${fmt(b.getNorth(), 'LU', 'LS')}, ${fmt(b.getWest(), 'BT', 'BB')} - ${fmt(b.getEast(), 'BT', 'BB')}`, m, PH - m - 1);
      pdf.text(sumber, kx, PH - m - 1 - (sumber.length - 1) * 2.6);

      pdf.save(`peta-bodebek-${new Date().toISOString().slice(0, 10)}.pdf`);
    } catch (e) {
      console.error('Gagal membuat PDF', e);
      alert(`Gagal membuat PDF: ${e.message || e}`);
    } finally {
      tombol.style.opacity = '';
      tombol.style.pointerEvents = '';
    }
  }

  window.__gambarPeta = gambarPeta;   // untuk uji di Console
})();



/* ==========================================================================
   Data dari project lama (revisi 13): PCH, PDA, CH Satelit, Orthophoto Situ
   ========================================================================== */
(function () {
  'use strict';
  const K = window.KONFIG;
  const peta = window.peta;

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ada = (v) => v !== null && v !== undefined && String(v).trim() !== '';

  /* id item menu dicari dari namanya di config.js */
  const idMenu = {};
  (K.menu || []).forEach((g) => (g.isi || []).forEach((it) => { idMenu[String(it.nama).trim().toLowerCase()] = it.id; }));
  const id = (nama, cadangan) => idMenu[nama.toLowerCase()] || cadangan;

  /* pesan singkat di pojok peta (mis. layanan luar tidak menjawab) */
  function pesan(teks) {
    let el = document.getElementById('pesan-peta');
    if (!el) {
      el = document.createElement('div');
      el.id = 'pesan-peta';
      el.style.cssText = 'position:absolute;left:50%;top:12px;transform:translateX(-50%);z-index:1200;max-width:80%;'
        + 'background:#fff;border:1px solid #d7dee7;border-left:4px solid #f2b705;border-radius:4px;padding:8px 12px;'
        + 'font-size:.85rem;box-shadow:0 2px 8px rgba(10,46,92,.25)';
      peta.getContainer().appendChild(el);
    }
    el.textContent = teks;
    el.hidden = false;
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.hidden = true; }, 7000);
  }

  /* titik di dalam batas 5 kabupaten/kota Bodebek */
  function dalamCincin(x, y, c) {
    let isi = false;
    for (let i = 0, j = c.length - 1; i < c.length; j = i++) {
      const [xi, yi] = c[i], [xj, yj] = c[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) isi = !isi;
    }
    return isi;
  }
  const kab = ((window.DATA || {}).admKabKota || { features: [] }).features.map((f) => f.geometry);
  const diBodebek = ([x, y]) => kab.some((g) => {
    const poli = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    return poli.some((p) => dalamCincin(x, y, p[0]) && !p.slice(1).some((h) => dalamCincin(x, y, h)));
  });

  function tabel(baris) {
    return '<table>' + baris.filter(([, v]) => ada(v))
      .map(([k, v]) => `<tr><th style="text-align:left;padding-right:8px;vertical-align:top">${esc(k)}</th><td>${esc(v)}</td></tr>`).join('') + '</table>';
  }

  /* ---------- layanan ArcGIS Dinas SDA Jawa Barat (sama dengan SISDA) ----------
     Diambil langsung saat layer dicentang, lalu disaring yang berada di Bodebek. */
  const DSDA = 'https://arcgis.jabarprov.go.id/arcgis/rest/services/perangkat_daerah/DSDA/MapServer/';
  async function ambilDSDA(nomor) {
    const hasil = await Promise.allSettled(nomor.map(async (n) => {
      const url = `${DSDA}${n}/query?where=1%3D1&geometry=106.39,-6.80,107.30,-5.90&geometryType=esriGeometryEnvelope&inSR=4326`
        + '&spatialRel=esriSpatialRelIntersects&outFields=*&returnGeometry=true&outSR=4326&f=json';
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 30000);
      const r = await fetch(url, { signal: ctrl.signal });
      clearTimeout(t);
      const j = await r.json();
      if (!Array.isArray(j.features)) throw new Error('jawaban bukan data peta');
      return j.features.filter((f) => f.geometry && Number.isFinite(f.geometry.x)).map((f) => ({
        type: 'Feature',
        properties: Object.fromEntries(Object.entries(f.attributes || {}).filter(([k]) => !/^(shape|objectid$|fid$)/i.test(k))),
        geometry: { type: 'Point', coordinates: [f.geometry.x, f.geometry.y] }
      }));
    }));
    const ok = hasil.filter((h) => h.status === 'fulfilled');
    if (!ok.length) throw hasil[0].reason;
    return ok.flatMap((h) => h.value).filter((f) => diBodebek(f.geometry.coordinates));
  }

  function layerDSDA({ idItem, judul, nomor, warna, legenda, tambahanAwal }) {
    peta.createPane('pPos').style.zIndex = 490;
    const layer = L.geoJSON(null, {
      pane: 'pPos',
      pointToLayer: (f, ll) => L.circleMarker(ll, {
        pane: 'pPos', radius: f.properties._lokal ? 8 : 6, color: '#fff', weight: 1.5,
        fillColor: f.properties._lokal ? '#0b3d5c' : warna, fillOpacity: 1
      }),
      onEachFeature: (f, l) => {
        const p = f.properties || {};
        if (p._lokal) {
          l.bindTooltip(esc(p.nama_pos), { sticky: true });
          l.bindPopup(`<b>${esc(p.nama_pos)}</b>` + tabel([
            ['Sungai', p.sungai], ['Wilayah', p.wilayah],
            ['Siaga 3 mulai', p.siaga3_cm && `${p.siaga3_cm} cm`], ['Siaga 2 mulai', p.siaga2_cm && `${p.siaga2_cm} cm`],
            ['Siaga 1 mulai', p.siaga1_cm && `${p.siaga1_cm} cm`], ['Ketelitian lokasi', p.ketelitian], ['Sumber batas siaga', p.sumber_batas]
          ]) + '<a href="https://poskobanjirdsda.jakarta.go.id/" target="_blank" rel="noopener">Lihat TMA terkini (Posko Banjir DSDA DKI)</a>');
          return;
        }
        const nama = p.NAMOBJ || p.NAMA || p.nama || judul;
        l.bindTooltip(esc(nama), { sticky: true });
        l.bindPopup(`<b>${esc(nama)}</b><br><small>${esc(judul)} · Dinas SDA Jawa Barat</small>`
          + tabel(Object.entries(p).filter(([k]) => k !== 'NAMOBJ')));
      }
    });
    if (tambahanAwal) layer.addData(tambahanAwal);
    let dimuat = false;
    layer.on('add', () => {
      if (dimuat) return;
      dimuat = true;
      ambilDSDA(nomor).then((fitur) => {
        layer.addData({ type: 'FeatureCollection', features: fitur });
        console.log(idItem, '→', fitur.length, 'titik dari Dinas SDA Jabar');
        if (!fitur.length) pesan(`${judul}: layanan Dinas SDA Jabar tidak mengembalikan titik di Bodebek.`);
      }).catch((e) => {
        dimuat = false;   // coba lagi saat dicentang ulang
        console.warn('Gagal memuat', idItem, e);
        pesan(`${judul}: server Dinas SDA Jawa Barat sedang tidak bisa diakses. Coba centang ulang nanti.`);
      });
    });
    Fitur.daftar(idItem, layer, false, legenda);
  }

  /* ---------- PCH ---------- */
  layerDSDA({
    idItem: id('PCH', 'pch'), judul: 'Pos Curah Hujan', nomor: [4, 8, 6], warna: '#0b6fb8',
    legenda: { judul: 'Pos Curah Hujan (PCH)', isi: [{ warna: '#0b6fb8', label: 'Pos curah hujan Dinas SDA Jabar' }] }
  });

  /* ---------- PDA: 2 pos acuan Ciliwung (data lokal) + pos Dinas SDA Jabar ---------- */
  const PDA_CILIWUNG = { type: 'FeatureCollection', features: [
    { type: 'Feature', properties: { _lokal: true, id_pos: 'PDA-KTL', nama_pos: 'Bendung Katulampa', sungai: 'Ciliwung', wilayah: 'Kel. Katulampa, Kec. Bogor Timur, Kota Bogor', siaga3_cm: 80, siaga2_cm: 150, siaga1_cm: 200, ketelitian: 'perkiraan (±500 m), periksa di peta satelit', sumber_batas: 'BPBD DKI Jakarta (dikutip media)' }, geometry: { type: 'Point', coordinates: [106.837, -6.633] } },
    { type: 'Feature', properties: { _lokal: true, id_pos: 'PDA-DPK', nama_pos: 'Pos Pantau Depok (Jembatan Panus)', sungai: 'Ciliwung', wilayah: 'Kec. Pancoran Mas, Kota Depok', siaga3_cm: 200, siaga2_cm: 270, siaga1_cm: 350, ketelitian: 'koordinat Jembatan Panus (Wikipedia)', sumber_batas: 'BPBD DKI Jakarta (dikutip media)' }, geometry: { type: 'Point', coordinates: [106.83139, -6.40039] } }
  ] };
  layerDSDA({
    idItem: id('PDA', 'pda'), judul: 'Pos Duga Air', nomor: [9, 13, 11], warna: '#13a3b8', tambahanAwal: PDA_CILIWUNG,
    legenda: { judul: 'Pos Duga Air (PDA)', isi: [
      { warna: '#0b3d5c', label: 'Pos acuan Ciliwung (Katulampa, Depok)' },
      { warna: '#13a3b8', label: 'Pos duga air Dinas SDA Jabar' }
    ] }
  });

  /* ---------- CH Satelit: GPM IMERG dari NASA GIBS (data terbaru, tanpa kunci API) ---------- */
  peta.createPane('pCH').style.zIndex = 395;
  const chSatelit = L.tileLayer(
    'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/IMERG_Precipitation_Rate/default/default/GoogleMapsCompatible_Level6/{z}/{y}/{x}.png',
    { pane: 'pCH', opacity: 0.7, maxNativeZoom: 6, maxZoom: 20, crossOrigin: true,
      attribution: 'Hujan satelit: NASA GPM IMERG via GIBS' });
  chSatelit.on('add', () => pesan('CH Satelit: intensitas hujan GPM IMERG terbaru (NASA), resolusi ±10 km. Area tanpa warna = tidak hujan.'));
  Fitur.daftar(id('CH Satelit', 'ch-satelit'), chSatelit, false, {
    judul: 'CH Satelit (GPM IMERG)',
    isi: [
      { warna: '#3cb043', label: 'Hujan ringan' },
      { warna: '#e6d800', label: 'Hujan sedang' },
      { warna: '#f39c12', label: 'Hujan lebat' },
      { warna: '#e03c31', label: 'Hujan sangat lebat' }
    ]
  });

  /* ---------- Orthophoto Situ Bahar (foto udara drone BBWS) ---------- */
  peta.createPane('pOrtho').style.zIndex = 350;
  const BATAS_ORTHO = L.latLngBounds([[-6.426171, 106.847579], [-6.421484, 106.852392]]);
  const ortho = L.tileLayer('data/orthophoto-situ/{z}/{x}/{y}.webp', {
    pane: 'pOrtho', minZoom: 14, minNativeZoom: 14, maxNativeZoom: 20, maxZoom: 20, bounds: BATAS_ORTHO,
    attribution: 'Orthophoto Situ Bahar: BBWS Ciliwung–Cisadane'
  });
  ortho.on('add', () => {
    if (!peta.getBounds().intersects(BATAS_ORTHO) || peta.getZoom() < 15) peta.flyToBounds(BATAS_ORTHO, { maxZoom: 17 });
    pesan('Orthophoto Situ Bahar (Kel. Sukamaju, Kec. Cilodong, Kota Depok). Tampil mulai zoom 14.');
  });
  Fitur.daftar('orthophoto-situ', ortho, false, {
    judul: 'Orthophoto Situ', isi: [{ warna: '#7a9a5a', label: 'Situ Bahar, Depok (drone BBWS)' }]
  });
})();

// FITUR LOGIN FRONTEND
const btnLogin = document.getElementById('btn-login');
// tombol Login disembunyikan sampai autentikasi siap (atur di js/config.js: tampilLogin)
if (!(window.KONFIG || {}).tampilLogin && btnLogin) btnLogin.style.display = 'none';
const loginModal = document.getElementById('login-modal');
const closeLogin = document.getElementById('close-login');
const formLogin = document.getElementById('form-login');

btnLogin.addEventListener('click', () => {
    loginModal.style.display = 'flex';
});

closeLogin.addEventListener('click', () => {
    loginModal.style.display = 'none';
});

loginModal.addEventListener('click', (e) => {
    if (e.target === loginModal) {
        loginModal.style.display = 'none';
    }
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        loginModal.style.display = 'none';
    }
});

/* Login demo (prototipe): akun ada di ADMIN.akunDemo, js/config.js.
   Dicek di browser, jadi belum aman untuk dipasang di internet. */
const pesanLogin = document.createElement('p');
pesanLogin.className = 'login-pesan';
pesanLogin.setAttribute('role', 'alert');
formLogin.appendChild(pesanLogin);
if (sessionStorage.getItem('cilcisAdmin') && btnLogin) btnLogin.querySelector('span').textContent = 'Panel Admin';
btnLogin.addEventListener('click', (e) => {
    if (sessionStorage.getItem('cilcisAdmin')) { e.stopImmediatePropagation(); location.href = 'admin.html'; }
}, true);
if (location.hash === '#login' && btnLogin) loginModal.style.display = 'flex';

formLogin.addEventListener('submit', (e) => {
    e.preventDefault();
    const user = document.getElementById('login-username').value.trim().toLowerCase();
    const sandi = document.getElementById('login-password').value;
    const akun = ((typeof ADMIN !== 'undefined' && ADMIN.akunDemo) || [])
        .find((a) => a.user.toLowerCase() === user && a.sandi === sandi);
    if (!akun) {
        pesanLogin.textContent = 'Username atau password salah.';
        return;
    }
    sessionStorage.setItem('cilcisAdmin', JSON.stringify({ nama: akun.nama, peran: akun.peran || '', masuk: Date.now() }));
    location.href = 'admin.html';
});

/* ==========================================================================
   Tematik: RTRW (pola ruang Perda) & Kawasan Hutan
   Diambil langsung dari layanan publik Satu Peta (Badan Informasi Geospasial)
   saat layer dicentang. Bhumi ATR berupa tautan (lihat js/config.js).
   ========================================================================== */
(function () {
  'use strict';
  const peta = window.peta;
  const SATUPETA = 'https://kspservices.big.go.id/satupeta/rest/services/PUBLIK/';
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ada = (v) => v !== null && v !== undefined && String(v).trim() !== '' && String(v).trim() !== '-';

  function pesan(teks) {
    let el = document.getElementById('pesan-peta');
    if (!el) {
      el = document.createElement('div');
      el.id = 'pesan-peta';
      el.style.cssText = 'position:absolute;left:50%;top:12px;transform:translateX(-50%);z-index:1200;max-width:80%;'
        + 'background:#fff;border:1px solid #d7dee7;border-left:4px solid #f2b705;border-radius:4px;padding:8px 12px;'
        + 'font-size:.85rem;box-shadow:0 2px 8px rgba(10,46,92,.25)';
      peta.getContainer().appendChild(el);
    }
    el.textContent = teks;
    el.hidden = false;
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.hidden = true; }, 7000);
  }
  const tabel = (baris) => '<table>' + baris.filter(([, v]) => ada(v))
    .map(([k, v]) => `<tr><th style="text-align:left;padding-right:8px;vertical-align:top">${esc(k)}</th><td>${esc(v)}</td></tr>`).join('') + '</table>';

  /* ambil semua fitur (berhalaman 1000) dari satu layer ArcGIS dalam format GeoJSON */
  async function ambilSemua(url, where, kolom, tambahan) {
    const semua = [];
    for (let mulai = 0; mulai < 20000; mulai += 1000) {
      const q = `${url}/query?where=${encodeURIComponent(where)}&outFields=${kolom}&returnGeometry=true&outSR=4326`
        + `&geometryPrecision=5&maxAllowableOffset=0.0002&resultOffset=${mulai}&resultRecordCount=1000${tambahan || ''}&f=geojson`;
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 60000);
      const r = await fetch(q, { signal: ctrl.signal });
      clearTimeout(t);
      const j = await r.json();
      if (!Array.isArray(j.features)) throw new Error('jawaban bukan data peta');
      semua.push(...j.features.filter((f) => f.geometry));
      if (j.features.length < 1000) break;
    }
    return { type: 'FeatureCollection', features: semua };
  }

  /* layer yang baru dimuat saat pertama kali dicentang */
  function layerMalas({ idItem, judul, muat, opsi, legenda }) {
    const layer = L.geoJSON(null, opsi);
    let status = 'belum';
    layer.on('add', () => {
      if (status !== 'belum') return;
      status = 'memuat';
      pesan(`${judul}: memuat data dari Satu Peta BIG…`);
      muat().then((gj) => {
        layer.addData(gj);
        status = 'siap';
        console.log(idItem, '→', gj.features.length, 'poligon');
        pesan(`${judul}: ${gj.features.length.toLocaleString('id-ID')} poligon dimuat. Klik poligon untuk melihat keterangannya.`);
      }).catch((e) => {
        status = 'belum';   // coba lagi saat dicentang ulang
        console.warn('Gagal memuat', idItem, e);
        pesan(`${judul}: layanan Satu Peta BIG sedang tidak bisa diakses. Coba centang ulang nanti.`);
      });
    });
    Fitur.daftar(idItem, layer, false, legenda);
  }

  /* ---------- RTRW: pola ruang Perda RTRW kabupaten/kota ---------- */
  const KELAS_RTRW = [
    { pola: /hutan lindung|kaw\. hutan lindung|perlindungan terhadap kaw|resapan|plasma nutfah|lindung lainnya/i, warna: '#1b5e20', label: 'Kawasan lindung / hutan lindung' },
    { pola: /konservasi|suaka alam|pelestarian alam|hutan kota|enclave/i, warna: '#2e7d32', label: 'Hutan konservasi, hutan kota' },
    { pola: /hutan produksi|htn\. produksi/i, warna: '#689f38', label: 'Hutan produksi' },
    { pola: /sempadan|perlindungan setempat|jalur hijau|rawan bencana/i, warna: '#9ccc65', label: 'Sempadan & perlindungan setempat' },
    { pola: /ruang terbuka hijau|taman|tpu|pemakaman/i, warna: '#81c784', label: 'RTH, taman, pemakaman' },
    { pola: /sungai|danau|situ|tubuh air|waduk|tampungan air|sedimen/i, warna: '#4fc3f7', label: 'Badan air (sungai, situ, danau)' },
    { pola: /pertanian|lahan basah|lahan kering|perkebunan|tanaman tahunan|perikanan|agro/i, warna: '#f4e04d', label: 'Pertanian & perkebunan' },
    { pola: /industri|pergudangan/i, warna: '#9c27b0', label: 'Industri' },
    { pola: /perdagangan|jasa|perkantoran/i, warna: '#e53935', label: 'Perdagangan & jasa' },
    { pola: /perumahan|permukiman|pemukiman/i, warna: '#ffb74d', label: 'Permukiman / perumahan' },
    { pola: /pemerintahan|fasilitas|pendidikan|kesehatan|peribadatan|infrastruktur|transportasi|or dan rekreasi|pariwisata/i, warna: '#f06292', label: 'Pemerintahan, fasilitas, pariwisata' },
    { pola: /hankam|militer|pertahanan/i, warna: '#795548', label: 'Pertahanan & keamanan' },
    { pola: /tambang|tpa|sampah|limbah/i, warna: '#757575', label: 'Pertambangan, TPA, limbah' }
  ];
  const kelasRTRW = (n) => KELAS_RTRW.find((k) => k.pola.test(n || '')) || { warna: '#bdbdbd', label: 'Lainnya' };
  const NAMA_KAB = { BOGOR: 'Kabupaten Bogor', 'KOTA BOGOR': 'Kota Bogor', 'KOTA DEPOK': 'Kota Depok', BEKASI: 'Kabupaten Bekasi', 'KOTA BEKASI': 'Kota Bekasi' };

  peta.createPane('pTematik').style.zIndex = 380;
  layerMalas({
    idItem: 'rtrw', judul: 'RTRW',
    muat: () => ambilSemua(`${SATUPETA}PERENCANAAN_RUANG/MapServer/12`,
      "wadmpr='JAWA BARAT' AND wadmkk IN ('BOGOR','KOTA BOGOR','KOTA DEPOK','BEKASI','KOTA BEKASI')", 'namobj,wadmkk,nothpd'),
    opsi: {
      pane: 'pTematik',
      style: (f) => ({ color: '#ffffff', weight: 0.4, fillColor: kelasRTRW(f.properties.namobj).warna, fillOpacity: 0.6 }),
      onEachFeature: (f, l) => {
        const p = f.properties || {};
        l.bindPopup(`<b>${esc(p.namobj)}</b>` + tabel([
          ['Kelompok', kelasRTRW(p.namobj).label], ['Wilayah', NAMA_KAB[p.wadmkk] || p.wadmkk], ['Dasar hukum', p.nothpd],
          ['Sumber', 'Satu Peta BIG (Kementerian ATR/BPN)']
        ]));
      }
    },
    legenda: { judul: 'RTRW: pola ruang', isi: KELAS_RTRW.map((k) => ({ warna: k.warna, label: k.label })) }
  });

  /* ---------- Kawasan Hutan: penetapan kawasan hutan (KLHK) ---------- */
  const FUNGSI = {
    100210: 'Cagar Alam', 100220: 'Suaka Margasatwa', 100240: 'Taman Nasional', 100250: 'Taman Wisata Alam',
    100260: 'Taman Hutan Raya', 100300: 'Hutan Lindung', 100400: 'Hutan Produksi Terbatas',
    100500: 'Hutan Produksi Tetap', 100600: 'Hutan Produksi yang dapat Dikonversi'
  };
  const KELAS_HUTAN = [
    { uji: (k) => /^1002/.test(k), warna: '#2e7d32', label: 'Hutan konservasi (CA, SM, TN, TWA, Tahura)' },
    { uji: (k) => k === '100300', warna: '#1b5e20', label: 'Hutan lindung' },
    { uji: (k) => k === '100400', warna: '#9ccc65', label: 'Hutan produksi terbatas' },
    { uji: (k) => /^100[56]/.test(k), warna: '#cddc39', label: 'Hutan produksi tetap / konversi' }
  ];
  const kelasHutan = (k) => KELAS_HUTAN.find((x) => x.uji(String(k || ''))) || { warna: '#8d6e63', label: 'Kawasan hutan lainnya' };

  /* hanya kawasan hutan yang menyentuh 5 kabupaten/kota Bodebek */
  function dalamCincin(x, y, c) {
    let isi = false;
    for (let i = 0, j = c.length - 1; i < c.length; j = i++) {
      const [xi, yi] = c[i], [xj, yj] = c[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) isi = !isi;
    }
    return isi;
  }
  const poliDari = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []);
  const dalamGeom = (x, y, g) => poliDari(g).some((p) => dalamCincin(x, y, p[0]) && !p.slice(1).some((h) => dalamCincin(x, y, h)));
  const kab = ((window.DATA || {}).admKabKota || { features: [] }).features.map((f) => f.geometry).filter(Boolean);
  const sampelKab = kab.flatMap((g) => poliDari(g).flatMap((p) => p[0].filter((_, i) => i % 25 === 0)));
  function menyentuhBodebek(g) {
    const titik = poliDari(g).flatMap((p) => p[0]);
    return titik.some(([x, y]) => kab.some((k) => dalamGeom(x, y, k))) || sampelKab.some(([x, y]) => dalamGeom(x, y, g));
  }

  layerMalas({
    idItem: 'kawasan', judul: 'Kawasan Hutan',
    muat: async () => {
      const gj = await ambilSemua(`${SATUPETA}KEHUTANAN/MapServer/0`, '1=1', 'nkws,fungsitap,nosktap,tglsktap',
        '&geometry=106.39,-6.80,107.30,-5.90&geometryType=esriGeometryEnvelope&inSR=4326&spatialRel=esriSpatialRelIntersects');
      gj.features = gj.features.filter((f) => menyentuhBodebek(f.geometry));
      return gj;
    },
    opsi: {
      pane: 'pTematik',
      style: (f) => ({ color: '#0d3b12', weight: 1, fillColor: kelasHutan(f.properties.fungsitap).warna, fillOpacity: 0.55 }),
      onEachFeature: (f, l) => {
        const p = f.properties || {};
        const fungsi = FUNGSI[p.fungsitap] || kelasHutan(p.fungsitap).label;
        l.bindPopup(`<b>${esc(ada(p.nkws) ? p.nkws : 'Kawasan hutan')}</b>` + tabel([
          ['Fungsi', fungsi], ['Kode fungsi', p.fungsitap], ['SK penetapan', p.nosktap],
          ['Sumber', 'Penetapan Kawasan Hutan, KLHK (Satu Peta BIG)']
        ]));
      }
    },
    legenda: { judul: 'Kawasan Hutan', isi: KELAS_HUTAN.map((k) => ({ warna: k.warna, label: k.label })) }
  });
})();
