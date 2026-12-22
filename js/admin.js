/* ==========================================================================
   PANEL ADMIN WEBGIS UPTD PSDA CILCIS (prototipe tanpa server)
   - Dashboard        : ringkasan dari data irigasi & situ yang sama dengan peta
   - Data aset        : tabel + ubah atribut saluran, bangunan, bendung, sawah, situ
   - Ekspor TMA & PCH : unduh data per hari dan arsip harian/mingguan/bulanan
   - Riwayat          : daftar perubahan, bisa dikembalikan ke data asli
   Semua perubahan disimpan di localStorage browser ini (belum ke server).
   ========================================================================== */
(function () {
  'use strict';

  /* ---------- sesi ---------- */
  let sesi = null;
  try { sesi = JSON.parse(sessionStorage.getItem('cilcisAdmin')); } catch (e) { sesi = null; }
  if (!sesi) return;   // admin.html sudah mengalihkan ke halaman login

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const angka = (n, d = 0) => Number(n).toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });
  const KONDISI = (typeof IRIGASI_KONDISI !== 'undefined' ? IRIGASI_KONDISI : []).map((k) => k.nama);
  const KUNCI_KONDISI = { 'Baik': 'baik', 'Rusak Ringan': 'ringan', 'Rusak Sedang': 'sedang', 'Rusak Berat': 'berat' };
  const CFG = (typeof ADMIN !== 'undefined') ? ADMIN : { posTMA: [], kategoriHujan: [], fileRekaman: '' };

  $('#nama-admin').textContent = sesi.nama || 'Admin';
  $('#peran-admin').textContent = sesi.peran || '';
  $('#avatar').textContent = (sesi.nama || 'AD').split(/\s+/).map((k) => k[0]).join('').slice(0, 2).toUpperCase();
  $('#keluar').addEventListener('click', () => { sessionStorage.removeItem('cilcisAdmin'); location.href = 'index.html'; });

  function notif(teks) {
    const n = $('#notif');
    n.textContent = teks; n.hidden = false;
    clearTimeout(notif.t); notif.t = setTimeout(() => { n.hidden = true; }, 3500);
  }

  /* ---------- penyimpanan lokal ---------- */
  const simpan = {
    baca(k, awal) { try { return JSON.parse(localStorage.getItem(k)) ?? awal; } catch (e) { return awal; } },
    tulis(k, v) {
      try { localStorage.setItem(k, JSON.stringify(v)); return true; }
      catch (e) { notif('Penyimpanan browser penuh atau dimatikan; perubahan tidak tersimpan.'); return false; }
    }
  };
  let EDIT = simpan.baca('cilcisEdit', {});      // { kunciAset: { kolom: nilai } }
  let LOG = simpan.baca('cilcisLog', []);        // riwayat perubahan
  let REKAMAN_LOKAL = simpan.baca('cilcisRekaman', []);   // [{w, j, p, v}]
  let JADWAL = simpan.baca('cilcisJadwal', {
    harian: { aktif: true, jam: '00:30', isi: 'jam' },
    mingguan: { aktif: true, hari: 1, isi: 'jam' },
    bulanan: { aktif: true, tanggal: 1, isi: 'harian' },
    format: 'xlsx'
  });

  /* ---------- pembaca shapefile (sama dengan bacaShp di app.js) ---------- */
  async function bacaShp(base, namaDI) {
    const ambil = async (ext, teks, wajib) => {
      const r = await fetch(base + ext);
      if (!r.ok) { if (wajib) throw new Error(r.status + ' ' + base + ext); return null; }
      return teks ? r.text() : r.arrayBuffer();
    };
    const [bShp, bDbf, prj] = await Promise.all([ambil('.shp', false, true), ambil('.dbf', false, true), ambil('.prj', true, false)]);
    let g;
    try { g = shp.parseShp(bShp, prj || undefined); } catch (e) { g = shp.parseShp(bShp); }
    return shp.combine([g, shp.parseDbf(bDbf)]).features.filter((f) => f.geometry)
      .map((f) => { if (namaDI) f.properties = Object.assign({}, f.properties, { nama_di: namaDI }); return f; });
  }

  /* ---------- jenis aset & kolom yang bisa diubah ---------- */
  const OPSI_STATUS_SITU = ['Teridentifikasi', 'Menyusut', 'Hilang'];
  const JENIS = {
    saluran: {
      label: 'Saluran', sumber: 'saluran_irigasi', namaKolom: 'nama', kolomStatus: 'kondisi',
      ekstra: { judul: 'Panjang (m)', nilai: (p) => p.panjang_m ? angka(p.panjang_m, 0) : '–', kanan: true },
      field: [
        { k: 'nama', l: 'Nama ruas', ro: true }, { k: 'nama_di', l: 'Daerah irigasi', ro: true },
        { k: 'kondisi', l: 'Kondisi saluran', tipe: 'pilih', opsi: KONDISI },
        { k: 'panjang_m', l: 'Panjang (m)', ro: true },
        { k: 'tgl_periksa', l: 'Tanggal pemeriksaan', tipe: 'date' },
        { k: 'catatan', l: 'Catatan pemeriksaan', tipe: 'teks' }
      ]
    },
    bangunan: {
      label: 'Bangunan', sumber: 'bangunan_irigasi', namaKolom: 'nama', kolomStatus: 'kondisi',
      ekstra: { judul: 'Pintu', nilai: (p) => p.jml_pintu || '–', kanan: true },
      field: [
        { k: 'nama', l: 'Nama bangunan', ro: true }, { k: 'nama_di', l: 'Daerah irigasi', ro: true },
        { k: 'kondisi', l: 'Kondisi bangunan', tipe: 'pilih', opsi: KONDISI },
        { k: 'jml_pintu', l: 'Jumlah pintu', tipe: 'number' },
        { k: 'kond_pintu', l: 'Kondisi pintu' },
        { k: 'tgl_periksa', l: 'Tanggal pemeriksaan', tipe: 'date' },
        { k: 'keterangan', l: 'Keterangan', tipe: 'teks' }
      ]
    },
    bendung: {
      label: 'Bendung', sumber: 'bendung', namaKolom: 'nama_di', namaAwal: 'Bendung DI ',
      ekstra: { judul: 'Luas DI (ha)', nilai: (p) => p.luas_ha ? angka(p.luas_ha, 0) : '–', kanan: true },
      field: [
        { k: 'nama_di', l: 'Daerah irigasi', ro: true },
        { k: 'luas_ha', l: 'Luas daerah irigasi (ha)', tipe: 'number' },
        { k: 'kab_kota', l: 'Kabupaten/kota' }, { k: 'kecamatan', l: 'Kecamatan' },
        { k: 'tgl_periksa', l: 'Tanggal pemeriksaan', tipe: 'date' },
        { k: 'keterangan', l: 'Keterangan', tipe: 'teks' }
      ]
    },
    sawah: {
      label: 'Sawah', sumber: 'sawah_irigasi', namaKolom: 'nama_di', namaAwal: 'Sawah DI ',
      ekstra: { judul: 'Luas (ha)', nilai: (p) => p.luas_ha ? angka(p.luas_ha, 2) : '–', kanan: true },
      field: [
        { k: 'nama_di', l: 'Daerah irigasi', ro: true },
        { k: 'luas_ha', l: 'Luas sawah (ha)', tipe: 'number' },
        { k: 'catatan', l: 'Catatan', tipe: 'teks' }
      ]
    },
    situ: {
      label: 'Situ', namaKolom: 'field_2', namaAwal: 'Situ ', kolomStatus: 'Status', kolomWilayah: 'wilayah',
      ekstra: { judul: 'Luas KIB (m²)', nilai: (p) => p['Luas KIB_m'] ? angka(p['Luas KIB_m'], 0) : '–', kanan: true },
      field: [
        { k: 'field_2', l: 'Nama situ', ro: true }, { k: 'wilayah', l: 'Kabupaten/kota', ro: true },
        { k: 'Desa', l: 'Desa/kelurahan' }, { k: 'Kecamatan', l: 'Kecamatan' },
        { k: 'Status', l: 'Status', tipe: 'pilih', opsi: OPSI_STATUS_SITU },
        { k: 'Luas KIB_m', l: 'Luas KIB (m²)', tipe: 'number' },
        { k: 'tgl_periksa', l: 'Tanggal pemeriksaan', tipe: 'date' },
        { k: 'catatan', l: 'Catatan', tipe: 'teks' }
      ]
    }
  };
  const ASET = {};   // jenis -> [{kunci, asli, geom}]

  const props = (a) => Object.assign({}, a.asli, EDIT[a.kunci] || {});
  const namaAset = (jenis, p) => {
    const J = JENIS[jenis];
    const n = p[J.namaKolom] || '(tanpa nama)';
    return J.namaAwal && !String(n).toLowerCase().startsWith(J.namaAwal.trim().toLowerCase()) ? J.namaAwal + n : n;
  };
  const wilayahAset = (jenis, p) => p[JENIS[jenis].kolomWilayah || 'nama_di'] || '';

  async function muatData() {
    const tugas = Object.entries(JENIS).map(async ([jenis, J]) => {
      let fitur = [];
      if (jenis === 'situ') {
        fitur = ((window.DATA || {}).situ || { features: [] }).features;
      } else {
        const cfg = IRIGASI_LAYER[J.sumber];
        if (cfg.gabungan) fitur = await bacaShp(cfg.gabungan, null);
        else {
          const h = await Promise.allSettled(IRIGASI_DI.map((d) => bacaShp(cfg.folder + d.id, d.nama)));
          h.forEach((x, i) => { if (x.status === 'fulfilled') fitur.push(...x.value); else console.warn('Gagal baca', cfg.folder + IRIGASI_DI[i].id, x.reason); });
        }
      }
      const urut = {};
      ASET[jenis] = fitur.map((f) => {
        const p = f.properties || {};
        const grup = p.nama_di || p.wilayah || '';
        urut[grup] = (urut[grup] || 0) + 1;
        return { kunci: `${jenis}:${grup}:${urut[grup]}`, asli: p, geom: f.geometry };
      });
    });
    await Promise.all(tugas);
  }

  /* ---------- chip kondisi / status ---------- */
  function chip(nilai) {
    if (!nilai) return '<span class="chip chip-kosong">Belum diisi</span>';
    const k = KUNCI_KONDISI[nilai] || ({ 'Teridentifikasi': 'baik', 'Menyusut': 'sedang', 'Hilang': 'berat' })[nilai] || 'kosong';
    return `<span class="chip chip-${k}">${esc(nilai)}</span>`;
  }

  /* ======================================================================
     NAVIGASI
     ====================================================================== */
  const HAL = ['dashboard', 'data', 'ekspor', 'riwayat'];
  const sudahDigambar = {};
  function buka(hal) {
    if (!HAL.includes(hal)) hal = 'dashboard';
    HAL.forEach((h) => { $('#hal-' + h).hidden = h !== hal; });
    $$('.a-nav button').forEach((b) => {
      const aktif = b.dataset.hal === hal;
      b.classList.toggle('aktif', aktif);
      if (aktif) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    if (location.hash !== '#' + hal) history.replaceState(null, '', '#' + hal);
    GAMBAR[hal]();
    sudahDigambar[hal] = true;
  }
  $$('.a-nav button').forEach((b) => b.addEventListener('click', () => { buka(b.dataset.hal); $('#hal').focus({ preventScroll: true }); window.scrollTo(0, 0); }));
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-buka]');
    if (!t) return;
    e.preventDefault();
    if (t.dataset.jenis) STATE_DATA.jenis = t.dataset.jenis;
    if (t.dataset.filter) STATE_DATA.kondisi = t.dataset.filter;
    if (t.dataset.di) STATE_DATA.wilayah = t.dataset.di;
    buka(t.dataset.buka);
  });

  /* ======================================================================
     DASHBOARD
     ====================================================================== */
  function hitung(jenis) {
    return (ASET[jenis] || []).map(props);
  }
  function hitungKondisi(daftar, kolom) {
    const c = { kosong: 0 };
    daftar.forEach((p) => { const v = p[kolom]; if (v) c[v] = (c[v] || 0) + 1; else c.kosong++; });
    return c;
  }
  function batang(judul, c, total, urutan, warnaKunci) {
    const bagian = urutan.map((n) => ({ n, v: c[n] || 0, w: warnaKunci(n) })).concat(c.kosong ? [{ n: 'Belum diisi', v: c.kosong, w: 'kosong' }] : []);
    const rusak = (c['Rusak Sedang'] || 0) + (c['Rusak Berat'] || 0);
    const label = bagian.map((b) => `${b.n} ${b.v}`).join(', ');
    return `<div class="batang">
      <div class="batang-kepala"><b>${esc(judul)} (${angka(total)})</b>${urutan === KONDISI ? `<span>${total ? Math.round(rusak / total * 100) : 0}% rusak sedang–berat</span>` : ''}</div>
      <div class="batang-isi" role="img" aria-label="${esc(judul + ': ' + label)}">${bagian.filter((b) => b.v).map((b) => `<span class="bg-${b.w}" style="flex:${b.v} 1 0" title="${esc(b.n)}: ${b.v}"></span>`).join('')}</div>
      <div class="batang-ket">${bagian.filter((b) => b.v).map((b) => `<span><i class="bg-${b.w}"></i>${esc(b.n)} <b>${b.v}</b></span>`).join('')}</div>
    </div>`;
  }

  function gambarDashboard() {
    const el = $('#hal-dashboard');
    const sal = hitung('saluran'), bgn = hitung('bangunan'), saw = hitung('sawah'), situ = hitung('situ');
    const kmSal = sal.reduce((a, p) => a + (+p.panjang_m || 0), 0) / 1000;
    const haSawah = saw.reduce((a, p) => a + (+p.luas_ha || 0), 0);
    const cB = hitungKondisi(bgn, 'kondisi'), cS = hitungKondisi(sal, 'kondisi'), cSitu = hitungKondisi(situ, 'Status');
    const kunciKondisi = (n) => KUNCI_KONDISI[n] || 'kosong';
    const kunciSitu = (n) => ({ 'Teridentifikasi': 'baik', 'Menyusut': 'sedang', 'Hilang': 'berat' })[n] || 'kosong';

    // rekap per DI
    const rekap = IRIGASI_DI.map((d) => {
      const b = bgn.filter((p) => p.nama_di === d.nama), s = sal.filter((p) => p.nama_di === d.nama);
      return {
        di: d.nama, bgn: b.length, berat: b.filter((p) => p.kondisi === 'Rusak Berat').length,
        sal: s.length, km: s.reduce((a, p) => a + (+p.panjang_m || 0), 0) / 1000,
        ha: saw.filter((p) => p.nama_di === d.nama).reduce((a, p) => a + (+p.luas_ha || 0), 0)
      };
    }).sort((a, b) => b.bgn - a.bgn);
    const terbanyak = rekap.slice().sort((a, b) => b.berat - a.berat)[0];
    const rek = semuaRekaman();
    const rekTerakhir = rek.length ? new Date(Math.max(...rek.map((r) => r.w))) : null;
    const jmlEdit = Object.keys(EDIT).length;

    el.innerHTML = `
      <div class="kepala-hal">
        <div><h1 id="j-dashboard">Dashboard</h1><p>Ringkasan aset SDA wilayah Bodebek, WS Ciliwung–Cisadane${jmlEdit ? ` · <b>${jmlEdit}</b> aset sudah diubah` : ''}</p></div>
        <div class="deret-tombol">
          <button type="button" class="tombol" data-buka="ekspor">Ekspor data harian</button>
          <button type="button" class="tombol utama" data-buka="data" data-jenis="bangunan">Kelola data aset</button>
        </div>
      </div>
      <div class="kartu-angka">
        <div class="kartu"><span>Daerah irigasi</span><b>${angka(IRIGASI_DI.length)}</b><small>${angka(haSawah, 1)} ha sawah irigasi</small></div>
        <div class="kartu"><span>Ruas saluran</span><b>${angka(sal.length)}</b><small>${angka(kmSal, 1)} km total panjang</small></div>
        <div class="kartu"><span>Bangunan irigasi</span><b>${angka(bgn.length)}</b><small class="merah">${angka(cB['Rusak Berat'] || 0)} rusak berat</small></div>
        <div class="kartu"><span>Situ</span><b>${angka(situ.length)}</b><small>${Object.entries(cSitu).filter(([k, v]) => k !== 'kosong' && v).map(([k, v]) => `${angka(v)} ${k.toLowerCase()}`).join(' · ')}</small></div>
      </div>
      <div class="dua-kolom">
        <section class="panel lebar">
          <h2>Kondisi aset</h2>
          ${batang('Bangunan', cB, bgn.length, KONDISI, kunciKondisi)}
          ${batang('Saluran', cS, sal.length, KONDISI, kunciKondisi)}
          ${batang('Situ', cSitu, situ.length, OPSI_STATUS_SITU, kunciSitu)}
        </section>
        <section class="panel">
          <h2>Perlu tindak lanjut</h2>
          <a href="#data" class="peringatan merah" data-buka="data" data-jenis="bangunan" data-filter="Rusak Berat"><b>${angka(cB['Rusak Berat'] || 0)} bangunan rusak berat</b><small>Terbanyak di DI ${esc(terbanyak.di)} (${terbanyak.berat})</small></a>
          ${cS.kosong ? `<a href="#data" class="peringatan kuning" data-buka="data" data-jenis="saluran" data-filter="__kosong"><b>${cS.kosong} ruas saluran belum ada kondisi</b><small>Lengkapi data kondisinya</small></a>` : ''}
          ${cSitu.Hilang ? `<a href="#data" class="peringatan abu" data-buka="data" data-jenis="situ" data-filter="Hilang"><b>${cSitu.Hilang} situ berstatus hilang</b><small>Perlu verifikasi lapangan</small></a>` : ''}
          <a href="#ekspor" class="peringatan abu" data-buka="ekspor"><b>Rekaman TMA &amp; PCH</b><small>${rek.length ? `${angka(rek.length)} data, terakhir ${esc(fmtWaktu(rekTerakhir))}` : 'Belum ada rekaman. Impor file atau siapkan perekam di server.'}</small></a>
        </section>
      </div>
      <section class="panel">
        <div class="kepala-panel"><h2>Rekap per daerah irigasi</h2><a href="#data" data-buka="data" data-jenis="bangunan">Kelola data irigasi →</a></div>
        <div class="gulir"><table class="tabel">
          <thead><tr><th scope="col">Daerah irigasi</th><th scope="col" class="ka">Bangunan</th><th scope="col" class="ka">Rusak berat</th><th scope="col" class="ka">Saluran</th><th scope="col" class="ka">Panjang (km)</th><th scope="col" class="ka">Sawah (ha)</th></tr></thead>
          <tbody>${rekap.map((r) => `<tr><th scope="row"><a href="#data" data-buka="data" data-jenis="bangunan" data-di="${esc(r.di)}">${esc(r.di)}</a></th><td class="ka">${r.bgn}</td><td class="ka merah tebal">${r.berat}</td><td class="ka">${r.sal}</td><td class="ka">${angka(r.km, 1)}</td><td class="ka">${angka(r.ha, 2)}</td></tr>`).join('')}</tbody>
        </table></div>
      </section>`;
  }

  /* ======================================================================
     DATA ASET
     ====================================================================== */
  const STATE_DATA = { jenis: 'bangunan', wilayah: '', kondisi: '', cari: '', batas: 25, pilih: null };
  let petaMini = null;

  function daftarTersaring() {
    const J = JENIS[STATE_DATA.jenis];
    const q = STATE_DATA.cari.trim().toLowerCase();
    return (ASET[STATE_DATA.jenis] || []).filter((a) => {
      const p = props(a);
      if (STATE_DATA.wilayah && wilayahAset(STATE_DATA.jenis, p) !== STATE_DATA.wilayah) return false;
      if (STATE_DATA.kondisi && J.kolomStatus) {
        if (STATE_DATA.kondisi === '__kosong') { if (p[J.kolomStatus]) return false; }
        else if (p[J.kolomStatus] !== STATE_DATA.kondisi) return false;
      }
      if (q && !namaAset(STATE_DATA.jenis, p).toLowerCase().includes(q) && !String(p.keterangan || '').toLowerCase().includes(q)) return false;
      return true;
    });
  }

  function gambarData() {
    const el = $('#hal-data');
    const jenis = STATE_DATA.jenis, J = JENIS[jenis];
    const semua = ASET[jenis] || [];
    const wilayahOpsi = [...new Set(semua.map((a) => wilayahAset(jenis, a.asli)).filter(Boolean))].sort();
    if (STATE_DATA.wilayah && !wilayahOpsi.includes(STATE_DATA.wilayah)) STATE_DATA.wilayah = '';
    const statusOpsi = J.kolomStatus ? (jenis === 'situ' ? OPSI_STATUS_SITU : KONDISI) : [];
    const daftar = daftarTersaring();
    const tampil = daftar.slice(0, STATE_DATA.batas);

    el.innerHTML = `
      <div class="kepala-hal">
        <div><h1 id="j-data">Data aset</h1><p>Ubah atribut aset. Data asli di folder <code>data/</code> tidak berubah sampai hasil perubahan diunduh dan dipasang.</p></div>
        <div class="deret-tombol">
          <button type="button" class="tombol" id="unduh-geojson">Unduh ${esc(J.label.toLowerCase())} (GeoJSON)</button>
          <button type="button" class="tombol" id="unduh-csv-aset">Unduh tabel (CSV)</button>
        </div>
      </div>
      <div class="tab-jenis" role="tablist" aria-label="Jenis aset">
        ${Object.entries(JENIS).map(([k, j]) => `<button type="button" role="tab" aria-selected="${k === jenis}" data-tab="${k}" class="pil${k === jenis ? ' aktif' : ''}">${esc(j.label)} (${(ASET[k] || []).length})</button>`).join('')}
      </div>
      <div class="data-tata">
        <section class="panel data-tabel">
          <div class="saring">
            <label>${jenis === 'situ' ? 'Kabupaten/kota' : 'Daerah irigasi'}
              <select id="f-wilayah"><option value="">Semua</option>${wilayahOpsi.map((w) => `<option${w === STATE_DATA.wilayah ? ' selected' : ''}>${esc(w)}</option>`).join('')}</select></label>
            ${statusOpsi.length ? `<label>${jenis === 'situ' ? 'Status' : 'Kondisi'}
              <select id="f-kondisi"><option value="">Semua</option>${statusOpsi.map((s) => `<option${s === STATE_DATA.kondisi ? ' selected' : ''}>${esc(s)}</option>`).join('')}<option value="__kosong"${STATE_DATA.kondisi === '__kosong' ? ' selected' : ''}>Belum diisi</option></select></label>` : ''}
            <label class="lebar">Cari nama
              <input type="search" id="f-cari" value="${esc(STATE_DATA.cari)}" placeholder="mis. ${jenis === 'situ' ? 'Rawa Kalong' : 'BCE. 2'}"></label>
          </div>
          <div class="gulir"><table class="tabel">
            <thead><tr><th scope="col">Nama</th><th scope="col" class="hp-sembunyi">${jenis === 'situ' ? 'Wilayah' : 'DI'}</th>${J.kolomStatus ? `<th scope="col">${jenis === 'situ' ? 'Status' : 'Kondisi'}</th>` : ''}<th scope="col" class="ka hp-sembunyi">${esc(J.ekstra.judul)}</th><th scope="col" class="hp-sembunyi">Diperbarui</th><th scope="col" class="ka">Aksi</th></tr></thead>
            <tbody>${tampil.map((a) => {
              const p = props(a), dipilih = STATE_DATA.pilih === a.kunci, diubah = !!EDIT[a.kunci];
              const upd = p.tgl_periksa ? fmtTanggal(p.tgl_periksa) : (diubah ? 'diubah' : '–');
              return `<tr class="${dipilih ? 'dipilih' : ''}"><th scope="row">${esc(namaAset(jenis, p))}${diubah ? ' <span class="titik-ubah" title="Sudah diubah">●</span>' : ''}</th>
                <td class="hp-sembunyi">${esc(wilayahAset(jenis, p))}</td>${J.kolomStatus ? `<td>${chip(p[J.kolomStatus])}</td>` : ''}
                <td class="ka hp-sembunyi">${esc(J.ekstra.nilai(p))}</td><td class="redup hp-sembunyi">${esc(upd)}</td>
                <td class="ka"><button type="button" class="tautan" data-ubah="${esc(a.kunci)}">${dipilih ? 'Dipilih' : 'Ubah'}</button></td></tr>`;
            }).join('') || `<tr><td colspan="6" class="kosong">Tidak ada data yang cocok.</td></tr>`}</tbody>
          </table></div>
          <div class="kaki-tabel"><span>Menampilkan ${angka(tampil.length)} dari ${angka(daftar.length)} ${esc(J.label.toLowerCase())}</span>
            ${daftar.length > tampil.length ? '<button type="button" class="tombol" id="muat-lagi">Tampilkan 25 lagi</button>' : ''}</div>
        </section>
        <aside class="panel data-ubah" id="panel-ubah" aria-label="Ubah aset"></aside>
      </div>`;

    $$('[data-tab]', el).forEach((b) => b.addEventListener('click', () => {
      Object.assign(STATE_DATA, { jenis: b.dataset.tab, wilayah: '', kondisi: '', cari: '', batas: 25, pilih: null });
      gambarData();
    }));
    $('#f-wilayah', el).addEventListener('change', (e) => { STATE_DATA.wilayah = e.target.value; STATE_DATA.batas = 25; gambarData(); });
    const fk = $('#f-kondisi', el);
    if (fk) fk.addEventListener('change', (e) => { STATE_DATA.kondisi = e.target.value; STATE_DATA.batas = 25; gambarData(); });
    const fc = $('#f-cari', el);
    fc.addEventListener('input', () => {
      STATE_DATA.cari = fc.value; STATE_DATA.batas = 25;
      clearTimeout(fc.t); fc.t = setTimeout(() => { gambarData(); const n = $('#f-cari'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250);
    });
    const ml = $('#muat-lagi', el);
    if (ml) ml.addEventListener('click', () => { STATE_DATA.batas += 25; gambarData(); });
    $$('[data-ubah]', el).forEach((b) => b.addEventListener('click', () => { STATE_DATA.pilih = b.dataset.ubah; gambarData(); $('#panel-ubah').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }));
    $('#unduh-geojson', el).addEventListener('click', () => unduhGeoJSON(jenis));
    $('#unduh-csv-aset', el).addEventListener('click', () => unduhCsvAset(jenis, daftar));
    gambarPanelUbah();
  }

  function gambarPanelUbah() {
    const el = $('#panel-ubah');
    if (petaMini) { petaMini.remove(); petaMini = null; }
    const jenis = STATE_DATA.jenis, J = JENIS[jenis];
    const a = (ASET[jenis] || []).find((x) => x.kunci === STATE_DATA.pilih);
    if (!a) {
      el.innerHTML = `<h2>Ubah data</h2><p class="redup">Pilih <b>Ubah</b> pada salah satu baris untuk melihat lokasinya dan mengubah datanya.</p>`;
      return;
    }
    const p = props(a);
    const isian = J.field.map((f) => {
      const v = p[f.k] ?? '';
      const id = 'u-' + f.k.replace(/\W/g, '_');
      if (f.ro) return `<div class="isian ro"><span>${esc(f.l)}</span><b>${esc(v === '' ? '–' : v)}</b></div>`;
      let input;
      if (f.tipe === 'pilih') input = `<select id="${id}" name="${esc(f.k)}"><option value="">(belum diisi)</option>${f.opsi.map((o) => `<option${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
      else if (f.tipe === 'teks') input = `<textarea id="${id}" name="${esc(f.k)}" rows="3">${esc(v)}</textarea>`;
      else input = `<input id="${id}" name="${esc(f.k)}" type="${f.tipe === 'number' ? 'number' : (f.tipe === 'date' ? 'date' : 'text')}" ${f.tipe === 'number' ? 'step="any" min="0"' : ''} value="${esc(v)}">`;
      return `<label class="isian" for="${id}"><span>${esc(f.l)}</span>${input}</label>`;
    }).join('');
    el.innerHTML = `
      <span class="redup kecil">Ubah data ${esc(J.label.toLowerCase())}</span>
      <h2>${esc(namaAset(jenis, p))}</h2>
      <span class="redup kecil">${esc(wilayahAset(jenis, p))}</span>
      <div id="peta-mini" class="peta-mini" role="img" aria-label="Lokasi ${esc(namaAset(jenis, p))} di peta"></div>
      <form id="form-ubah" class="form-ubah">${isian}
        <div class="deret-tombol">
          <button type="button" class="tombol" id="batal-ubah">Batal</button>
          <button type="submit" class="tombol utama">Simpan perubahan</button>
        </div>
        ${EDIT[a.kunci] ? '<button type="button" class="tautan merah" id="kembalikan">Kembalikan ke data asli</button>' : ''}
      </form>`;

    // peta lokasi
    try {
      petaMini = L.map('peta-mini', { zoomControl: true, attributionControl: true, scrollWheelZoom: false });
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Esri' }).addTo(petaMini);
      const g = L.geoJSON({ type: 'Feature', geometry: a.geom, properties: {} }, {
        style: { color: '#ffd400', weight: 4, fillOpacity: 0.25 },
        pointToLayer: (f, ll) => L.circleMarker(ll, { radius: 9, color: '#fff', weight: 2, fillColor: '#d62d20', fillOpacity: 1 })
      }).addTo(petaMini);
      const b = g.getBounds();
      if (a.geom.type === 'Point') petaMini.setView(b.getCenter(), 16); else petaMini.fitBounds(b, { padding: [20, 20], maxZoom: 17 });
    } catch (e) { console.warn('Peta mini gagal', e); }

    $('#batal-ubah').addEventListener('click', () => { STATE_DATA.pilih = null; gambarData(); });
    const kb = $('#kembalikan');
    if (kb) kb.addEventListener('click', () => {
      catatLog(jenis, a, Object.fromEntries(Object.entries(EDIT[a.kunci]).map(([k, v]) => [k, [v, a.asli[k] ?? '']])), 'dikembalikan');
      delete EDIT[a.kunci]; simpan.tulis('cilcisEdit', EDIT);
      notif('Data dikembalikan ke aslinya.'); gambarData();
    });
    $('#form-ubah').addEventListener('submit', (e) => {
      e.preventDefault();
      const ubah = {};
      J.field.filter((f) => !f.ro).forEach((f) => {
        const inp = e.target.elements[f.k];
        let v = inp.value.trim();
        if (f.tipe === 'number' && v !== '') v = Number(v);
        const lama = p[f.k] ?? '';
        if (String(v) !== String(lama)) ubah[f.k] = [lama, v];
      });
      if (!Object.keys(ubah).length) { notif('Tidak ada yang berubah.'); return; }
      const baru = Object.assign({}, EDIT[a.kunci] || {});
      Object.entries(ubah).forEach(([k, [, v]]) => {
        if (String(v) === String(a.asli[k] ?? '')) delete baru[k]; else baru[k] = v;
      });
      if (Object.keys(baru).length) EDIT[a.kunci] = baru; else delete EDIT[a.kunci];
      if (!simpan.tulis('cilcisEdit', EDIT)) return;
      catatLog(jenis, a, ubah, 'diubah');
      notif('Perubahan tersimpan di browser ini.');
      gambarData();
    });
  }

  function catatLog(jenis, a, ubah, aksi) {
    LOG.unshift({ waktu: Date.now(), jenis, kunci: a.kunci, nama: namaAset(jenis, props(a)), wilayah: wilayahAset(jenis, a.asli), aksi, ubah, oleh: sesi.nama });
    LOG = LOG.slice(0, 500);
    simpan.tulis('cilcisLog', LOG);
  }

  /* ---------- unduh data aset ---------- */
  function unduhBlob(isi, nama, tipe) {
    const blob = isi instanceof Blob ? isi : new Blob([isi], { type: tipe });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = nama; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  const tglFile = () => new Date().toISOString().slice(0, 10);
  function unduhGeoJSON(jenis) {
    const fc = { type: 'FeatureCollection', features: (ASET[jenis] || []).map((a) => ({ type: 'Feature', properties: props(a), geometry: a.geom })) };
    unduhBlob(JSON.stringify(fc), `${jenis}_${tglFile()}.geojson`, 'application/geo+json');
  }
  const sel = (v) => { const s = String(v ?? ''); return /[",;\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const keCsv = (baris) => '\ufeff' + baris.map((r) => r.map(sel).join(',')).join('\r\n');
  function unduhCsvAset(jenis, daftar) {
    const kolom = [...new Set(daftar.flatMap((a) => Object.keys(props(a))))];
    unduhBlob(keCsv([kolom, ...daftar.map((a) => { const p = props(a); return kolom.map((k) => p[k]); })]), `${jenis}_${tglFile()}.csv`, 'text/csv');
  }

  /* ======================================================================
     REKAMAN TMA & PCH
     ====================================================================== */
  let REKAMAN_FILE = [];   // dari data/rekaman/rekaman.csv bila ada
  function semuaRekaman() { return REKAMAN_FILE.concat(REKAMAN_LOKAL); }

  function bacaCsvRekaman(teks) {
    const baris = teks.replace(/^\ufeff/, '').split(/\r?\n/).filter((b) => b.trim());
    if (!baris.length) return { data: [], salah: 0 };
    const pemisah = (baris[0].match(/;/g) || []).length > (baris[0].match(/,/g) || []).length ? ';' : ',';
    const pecah = (b) => {
      const out = []; let cur = '', q = false;
      for (let i = 0; i < b.length; i++) {
        const c = b[i];
        if (q) { if (c === '"' && b[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
        else if (c === '"') q = true; else if (c === pemisah) { out.push(cur); cur = ''; } else cur += c;
      }
      out.push(cur); return out.map((s) => s.trim());
    };
    const kepala = pecah(baris[0]).map((h) => h.toLowerCase());
    const iw = kepala.indexOf('waktu'), ij = kepala.indexOf('jenis'), ip = kepala.indexOf('pos'), iv = kepala.indexOf('nilai');
    if ([iw, ij, ip, iv].some((i) => i < 0)) throw new Error('Kolom harus: waktu, jenis, pos, nilai');
    let salah = 0;
    const data = baris.slice(1).map(pecah).map((r) => {
      const m = String(r[iw]).match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2})[:.](\d{2})/);
      const j = String(r[ij]).toUpperCase().replace(/[^A-Z]/g, '');
      const v = Number(String(r[iv]).replace(',', '.'));
      if (!m || !['TMA', 'PCH'].includes(j) || !r[ip] || !Number.isFinite(v)) { salah++; return null; }
      return { w: new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]).getTime(), j, p: r[ip], v };
    }).filter(Boolean);
    return { data, salah };
  }

  async function muatRekamanFile() {
    if (!CFG.fileRekaman) return;
    try {
      const r = await fetch(CFG.fileRekaman, { cache: 'no-store' });
      if (!r.ok) return;
      REKAMAN_FILE = bacaCsvRekaman(await r.text()).data;
    } catch (e) { /* belum ada file rekaman: wajar di prototipe */ }
  }

  /* ---------- tanggal ---------- */
  const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const BULAN_PANJANG = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const dua = (n) => String(n).padStart(2, '0');
  const isoTgl = (d) => `${d.getFullYear()}-${dua(d.getMonth() + 1)}-${dua(d.getDate())}`;
  const dariIso = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const tambahHari = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const awalHari = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const fmtTgl = (d) => `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
  const fmtTanggal = (s) => { try { return fmtTgl(dariIso(s)); } catch (e) { return s; } };
  const fmtWaktu = (d) => d ? `${fmtTgl(d)}, ${dua(d.getHours())}.${dua(d.getMinutes())}` : '–';
  const senin = (d) => tambahHari(awalHari(d), -((d.getDay() + 6) % 7));

  /* ---------- status siaga & kategori hujan ---------- */
  function statusSiaga(pos, cm) {
    const c = (CFG.posTMA || []).find((x) => x.nama.toLowerCase() === String(pos).toLowerCase());
    if (!c || !Number.isFinite(cm)) return '';
    const [s3, s2, s1] = c.siaga;
    return cm >= s1 ? 'Siaga 1' : cm >= s2 ? 'Siaga 2' : cm >= s3 ? 'Siaga 3' : 'Normal';
  }
  function kategoriHujan(mm) {
    const k = (CFG.kategoriHujan || []).filter((x) => mm >= x.min).pop();
    return k ? k.nama : '';
  }

  /* ---------- susun tabel ekspor ---------- */
  const bulat = (v, d = 1) => Math.round(v * 10 ** d) / 10 ** d;
  function susun({ dari, sampai, jenis, pos, rincian }) {
    // dari, sampai: Date awal hari (inklusif)
    const t0 = awalHari(dari).getTime(), t1 = tambahHari(awalHari(sampai), 1).getTime();
    const rek = semuaRekaman().filter((r) => r.w >= t0 && r.w < t1 && (!pos || pos.includes(r.p)));
    const hasil = {};
    if (jenis.includes('TMA')) {
      const r = rek.filter((x) => x.j === 'TMA');
      if (rincian === 'jam') {
        const m = new Map();
        r.forEach((x) => { const d = new Date(x.w); const k = `${isoTgl(d)}|${dua(d.getHours())}|${x.p}`; const o = m.get(k); if (!o || x.w >= o.w) m.set(k, x); });
        hasil.TMA = { kolom: ['Tanggal', 'Jam', 'Pos', 'TMA (cm)', 'Status siaga'],
          baris: [...m.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([k, x]) => { const [t, j, p] = k.split('|'); return [t, j + '.00', p, bulat(x.v), statusSiaga(p, x.v)]; }) };
      } else {
        const m = new Map();
        r.forEach((x) => { const k = `${isoTgl(new Date(x.w))}|${x.p}`; (m.get(k) || m.set(k, []).get(k)).push(x.v); });
        hasil.TMA = { kolom: ['Tanggal', 'Pos', 'TMA maks (cm)', 'TMA min (cm)', 'TMA rata-rata (cm)', 'Status siaga (maks)'],
          baris: [...m.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([k, v]) => { const [t, p] = k.split('|'); const mx = Math.max(...v); return [t, p, bulat(mx), bulat(Math.min(...v)), bulat(v.reduce((a, b) => a + b, 0) / v.length), statusSiaga(p, mx)]; }) };
      }
    }
    if (jenis.includes('PCH')) {
      const r = rek.filter((x) => x.j === 'PCH');
      const m = new Map();
      const kunci = rincian === 'jam' ? (x) => { const d = new Date(x.w); return `${isoTgl(d)}|${dua(d.getHours())}|${x.p}`; } : (x) => `${isoTgl(new Date(x.w))}|${x.p}`;
      r.forEach((x) => { const k = kunci(x); m.set(k, (m.get(k) || 0) + x.v); });
      const ent = [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
      hasil.PCH = rincian === 'jam'
        ? { kolom: ['Tanggal', 'Jam', 'Pos', 'Hujan (mm)'], baris: ent.map(([k, v]) => { const [t, j, p] = k.split('|'); return [t, j + '.00', p, bulat(v)]; }) }
        : { kolom: ['Tanggal', 'Pos', 'Hujan harian (mm)', 'Kategori'], baris: ent.map(([k, v]) => { const [t, p] = k.split('|'); return [t, p, bulat(v), kategoriHujan(v)]; }) };
    }
    return hasil;
  }

  function tulisFile(hasil, format, namaDasar, judul) {
    const lembar = Object.entries(hasil);
    if (!lembar.some(([, t]) => t.baris.length)) { notif('Tidak ada data rekaman pada periode dan pos yang dipilih.'); return false; }
    if (format === 'xlsx') {
      if (typeof XLSX === 'undefined') { notif('Pustaka Excel belum termuat (perlu internet). Pilih CSV.'); return false; }
      const wb = XLSX.utils.book_new();
      lembar.forEach(([nama, t]) => {
        const ws = XLSX.utils.aoa_to_sheet([t.kolom, ...t.baris]);
        ws['!cols'] = t.kolom.map((k) => ({ wch: Math.max(12, k.length + 2) }));
        XLSX.utils.book_append_sheet(wb, ws, nama);
      });
      XLSX.writeFile(wb, namaDasar + '.xlsx');
    } else if (format === 'csv') {
      lembar.forEach(([nama, t]) => unduhBlob(keCsv([t.kolom, ...t.baris]), `${namaDasar}_${nama}.csv`, 'text/csv'));
    } else {
      if (!window.jspdf) { notif('Pustaka PDF belum termuat (perlu internet). Pilih CSV.'); return false; }
      const doc = new window.jspdf.jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const W = 210, kiri = 14;
      let y = 16;
      const kepalaHal = () => {
        doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text(judul, kiri, y); y += 6;
        doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(90);
        doc.text(`UPTD PSDA WS Ciliwung-Cisadane · dicetak ${fmtWaktu(new Date())}`, kiri, y); doc.setTextColor(0); y += 8;
      };
      kepalaHal();
      lembar.forEach(([nama, t]) => {
        if (!t.baris.length) return;
        const lebar = (W - 2 * kiri) / t.kolom.length;
        if (y > 260) { doc.addPage(); y = 16; kepalaHal(); }
        doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.text(nama === 'TMA' ? 'Tinggi muka air (TMA)' : 'Curah hujan (PCH)', kiri, y); y += 6;
        const kepalaTabel = () => {
          doc.setFillColor(232, 238, 245); doc.rect(kiri, y - 4, W - 2 * kiri, 6, 'F');
          doc.setFont('helvetica', 'bold'); doc.setFontSize(8);
          t.kolom.forEach((k, i) => doc.text(doc.splitTextToSize(k, lebar - 2)[0], kiri + 1 + i * lebar, y));
          doc.setFont('helvetica', 'normal'); y += 6;
        };
        kepalaTabel();
        t.baris.forEach((b) => {
          if (y > 285) { doc.addPage(); y = 16; kepalaTabel(); }
          b.forEach((v, i) => doc.text(doc.splitTextToSize(String(v), lebar - 2)[0], kiri + 1 + i * lebar, y));
          y += 5;
        });
        y += 6;
      });
      doc.save(namaDasar + '.pdf');
    }
    return true;
  }

  /* ---------- daftar arsip dari rekaman ---------- */
  function daftarArsip() {
    const rek = semuaRekaman();
    if (!rek.length) return [];
    const hariIni = awalHari(new Date());
    const hariAda = [...new Set(rek.map((r) => isoTgl(new Date(r.w))))].sort();
    const out = [];
    if (JADWAL.harian.aktif) hariAda.forEach((t) => { const d = dariIso(t); if (d < hariIni) out.push({ jenis: 'Harian', dari: d, sampai: d, label: `${HARI[d.getDay()]}, ${fmtTgl(d)}`, nama: `Arsip_Harian_TMA-PCH_${t}`, isi: JADWAL.harian.isi }); });
    if (JADWAL.mingguan.aktif) {
      [...new Set(hariAda.map((t) => isoTgl(senin(dariIso(t)))))].forEach((t) => {
        const a = dariIso(t), b = tambahHari(a, 6);
        if (b < hariIni) out.push({ jenis: 'Mingguan', dari: a, sampai: b, label: `${a.getDate()} ${a.getMonth() !== b.getMonth() ? BULAN[a.getMonth()] + ' ' : ''}–${fmtTgl(b)}`.replace(' –', '–'), nama: `Arsip_Mingguan_TMA-PCH_${t}_sd_${isoTgl(b)}`, isi: JADWAL.mingguan.isi });
      });
    }
    if (JADWAL.bulanan.aktif) {
      [...new Set(hariAda.map((t) => t.slice(0, 7)))].forEach((ym) => {
        const [y, m] = ym.split('-').map(Number);
        const a = new Date(y, m - 1, 1), b = new Date(y, m, 0);
        if (b < hariIni) out.push({ jenis: 'Bulanan', dari: a, sampai: b, label: `${BULAN_PANJANG[m - 1]} ${y}`, nama: `Arsip_Bulanan_TMA-PCH_${ym}`, isi: JADWAL.bulanan.isi });
      });
    }
    return out.sort((x, y) => y.sampai - x.sampai || ['Bulanan', 'Mingguan', 'Harian'].indexOf(x.jenis) - ['Bulanan', 'Mingguan', 'Harian'].indexOf(y.jenis));
  }
  function arsipBerikutnya() {
    const kini = new Date();
    const [hj, hm] = JADWAL.harian.jam.split(':').map(Number);
    let h = new Date(kini.getFullYear(), kini.getMonth(), kini.getDate(), hj, hm);
    if (h <= kini) h = tambahHari(h, 1);
    let mg = tambahHari(awalHari(kini), (JADWAL.mingguan.hari - kini.getDay() + 7) % 7); mg.setHours(1, 0);
    if (mg <= kini) mg = tambahHari(mg, 7), mg.setHours(1, 0);
    const bl = new Date(kini.getFullYear(), kini.getMonth() + 1, JADWAL.bulanan.tanggal, 2, 0);
    const mgAwal = tambahHari(awalHari(mg), -7);
    const blAwal = new Date(bl.getFullYear(), bl.getMonth() - 1, 1);
    return {
      Harian: { kapan: h, data: `Data ${HARI[tambahHari(h, -1).getDay()]}, ${fmtTgl(tambahHari(h, -1))}` },
      Mingguan: { kapan: mg, data: `Data ${fmtTgl(mgAwal)} – ${fmtTgl(tambahHari(mgAwal, 6))}` },
      Bulanan: { kapan: bl, data: `Data ${BULAN_PANJANG[blAwal.getMonth()]} ${blAwal.getFullYear()}` }
    };
  }

  /* ======================================================================
     HALAMAN EKSPOR
     ====================================================================== */
  const STATE_EKS = { tma: true, pch: true, mode: 'hari', tgl1: '', tgl2: '', pos: null, rincian: 'jam', format: 'xlsx', filterArsip: 'Semua' };

  function gambarEkspor() {
    const el = $('#hal-ekspor');
    const rek = semuaRekaman();
    const posTMA = [...new Set([...(CFG.posTMA || []).map((p) => p.nama), ...rek.filter((r) => r.j === 'TMA').map((r) => r.p)])];
    const posPCH = [...new Set(rek.filter((r) => r.j === 'PCH').map((r) => r.p))].sort();
    if (!STATE_EKS.pos) STATE_EKS.pos = new Set([...posTMA, ...posPCH]);
    else posPCH.forEach((p) => { if (!STATE_EKS.posDilihat || !STATE_EKS.posDilihat.has(p)) STATE_EKS.pos.add(p); });
    STATE_EKS.posDilihat = new Set([...posTMA, ...posPCH]);
    const terakhir = rek.length ? new Date(Math.max(...rek.map((r) => r.w))) : null;
    const pertama = rek.length ? new Date(Math.min(...rek.map((r) => r.w))) : null;
    if (!STATE_EKS.tgl1) STATE_EKS.tgl1 = isoTgl(terakhir || tambahHari(new Date(), -1));
    if (!STATE_EKS.tgl2) STATE_EKS.tgl2 = STATE_EKS.tgl1;

    const jenis = [STATE_EKS.tma && 'TMA', STATE_EKS.pch && 'PCH'].filter(Boolean);
    const dari = dariIso(STATE_EKS.tgl1), sampai = STATE_EKS.mode === 'hari' ? dari : dariIso(STATE_EKS.tgl2 < STATE_EKS.tgl1 ? STATE_EKS.tgl1 : STATE_EKS.tgl2);
    const hasil = susun({ dari, sampai, jenis, pos: [...STATE_EKS.pos], rincian: STATE_EKS.rincian });
    const namaFile = `TMA-PCH_${isoTgl(dari)}${STATE_EKS.mode === 'rentang' && +sampai !== +dari ? '_sd_' + isoTgl(sampai) : ''}`;
    const arsip = daftarArsip();
    const arsipTampil = arsip.filter((a) => STATE_EKS.filterArsip === 'Semua' || a.jenis === STATE_EKS.filterArsip);
    const berikut = arsipBerikutnya();
    const formatLabel = { xlsx: 'Excel (.xlsx)', csv: 'CSV', pdf: 'PDF' };

    const pratinjau = (judul, t) => `
      <section class="panel">
        <div class="kepala-panel"><h2>${judul}</h2><span class="redup kecil">${t ? `${angka(t.baris.length)} baris` : ''}</span></div>
        ${t && t.baris.length ? `<div class="gulir"><table class="tabel"><thead><tr>${t.kolom.map((k, i) => `<th scope="col"${i >= 2 && typeof t.baris[0][i] === 'number' ? ' class="ka"' : ''}>${esc(k)}</th>`).join('')}</tr></thead>
          <tbody>${t.baris.slice(0, 8).map((b) => `<tr>${b.map((v, i) => `<td${typeof v === 'number' ? ' class="ka"' : ''}>${esc(typeof v === 'number' ? angka(v, 1) : v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
          ${t.baris.length > 8 ? `<p class="redup kecil">Menampilkan 8 dari ${angka(t.baris.length)} baris.</p>` : ''}`
        : `<p class="kosong-kotak">Belum ada data ${t ? 'rekaman pada tanggal dan pos ini' : 'karena jenis ini tidak dipilih'}.</p>`}
      </section>`;

    el.innerHTML = `
      <div class="kepala-hal"><div><h1 id="j-ekspor">Ekspor data harian</h1><p>Unduh data tinggi muka air (TMA) dan curah hujan (PCH) per hari</p></div></div>

      <section class="panel rekaman">
        <div class="kepala-panel"><h2>Sumber rekaman</h2></div>
        ${rek.length ? `<p><b>${angka(rek.length)}</b> data rekaman (${angka(rek.filter((r) => r.j === 'TMA').length)} TMA, ${angka(rek.filter((r) => r.j === 'PCH').length)} PCH) dari ${esc(fmtWaktu(pertama))} sampai ${esc(fmtWaktu(terakhir))}.
            ${REKAMAN_FILE.length ? `<br><span class="redup kecil">${angka(REKAMAN_FILE.length)} dari file <code>${esc(CFG.fileRekaman)}</code>, ${angka(REKAMAN_LOKAL.length)} hasil impor di browser ini.</span>` : ''}</p>`
          : `<p>Belum ada data rekaman. Peta publik hanya menampilkan data <b>saat ini</b> dari Dinas SDA Jabar, jadi data per jam perlu direkam dulu. Di prototipe ini, impor file CSV rekaman (dari instansi atau dari perekam di server) dengan kolom <code>waktu, jenis, pos, nilai</code>.</p>`}
        <div class="deret-tombol">
          <label class="tombol utama">Impor file rekaman (CSV)<input type="file" id="impor-rekaman" accept=".csv,text/csv" class="sembunyi"></label>
          <button type="button" class="tombol" id="unduh-templat">Unduh templat CSV</button>
          ${REKAMAN_LOKAL.length ? '<button type="button" class="tombol merah" id="hapus-rekaman">Hapus rekaman impor</button>' : ''}
        </div>
      </section>

      <div class="ekspor-tata">
        <form class="panel form-ekspor" id="form-ekspor" aria-label="Pengaturan ekspor">
          <fieldset><legend>1. Jenis data</legend>
            <label class="pilih-kartu"><input type="checkbox" name="tma"${STATE_EKS.tma ? ' checked' : ''}><span><b>TMA, tinggi muka air</b><small>Pos duga air, satuan cm</small></span></label>
            <label class="pilih-kartu"><input type="checkbox" name="pch"${STATE_EKS.pch ? ' checked' : ''}><span><b>PCH, curah hujan</b><small>Pos curah hujan, satuan mm</small></span></label>
          </fieldset>
          <fieldset><legend>2. Tanggal</legend>
            <div class="segmen" role="radiogroup" aria-label="Periode">
              <label><input type="radio" name="mode" value="hari"${STATE_EKS.mode === 'hari' ? ' checked' : ''}><span>Satu hari</span></label>
              <label><input type="radio" name="mode" value="rentang"${STATE_EKS.mode === 'rentang' ? ' checked' : ''}><span>Rentang tanggal</span></label>
            </div>
            <div class="dua-isian">
              <label class="isian"><span>${STATE_EKS.mode === 'hari' ? 'Tanggal data' : 'Dari'}</span><input type="date" name="tgl1" value="${esc(STATE_EKS.tgl1)}"></label>
              ${STATE_EKS.mode === 'rentang' ? `<label class="isian"><span>Sampai</span><input type="date" name="tgl2" value="${esc(STATE_EKS.tgl2)}" min="${esc(STATE_EKS.tgl1)}"></label>` : ''}
            </div>
          </fieldset>
          <fieldset><legend>3. Pos</legend>
            <span class="sub-legend">Pos duga air</span>
            ${posTMA.map((p) => `<label class="cek"><input type="checkbox" name="pos" value="${esc(p)}"${STATE_EKS.pos.has(p) ? ' checked' : ''}>${esc(p)}</label>`).join('')}
            <span class="sub-legend">Pos curah hujan</span>
            ${posPCH.length ? posPCH.map((p) => `<label class="cek"><input type="checkbox" name="pos" value="${esc(p)}"${STATE_EKS.pos.has(p) ? ' checked' : ''}>${esc(p)}</label>`).join('') : '<span class="redup kecil">Nama pos muncul setelah ada rekaman PCH.</span>'}
          </fieldset>
          <fieldset><legend>4. Isi dan format</legend>
            <label class="isian"><span>Rincian data</span>
              <select name="rincian"><option value="jam"${STATE_EKS.rincian === 'jam' ? ' selected' : ''}>Per jam</option><option value="harian"${STATE_EKS.rincian === 'harian' ? ' selected' : ''}>Ringkasan harian (TMA maks/min/rata-rata, PCH total)</option></select></label>
            <div class="segmen" role="radiogroup" aria-label="Format file">
              ${['xlsx', 'csv', 'pdf'].map((f) => `<label><input type="radio" name="format" value="${f}"${STATE_EKS.format === f ? ' checked' : ''}><span>${formatLabel[f]}</span></label>`).join('')}
            </div>
          </fieldset>
          <button type="submit" class="tombol utama besar"${jenis.length ? '' : ' disabled'}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v12M7 11l5 5 5-5M4 20h16"/></svg>Unduh data ${esc(STATE_EKS.mode === 'hari' ? fmtTgl(dari) : fmtTgl(dari) + ' – ' + fmtTgl(sampai))}</button>
          <p class="redup kecil">Nama file: ${esc(namaFile)}.${STATE_EKS.format}${STATE_EKS.format === 'xlsx' ? ` (${jenis.length} sheet: ${jenis.join(' dan ')})` : ''}</p>
        </form>
        <div class="pratinjau">
          ${pratinjau('Pratinjau TMA', hasil.TMA)}
          <div class="siaga">${(CFG.posTMA || []).map((p) => `<span><b>Batas siaga ${esc(p.nama)}</b>Siaga 3 ≥ ${p.siaga[0]} cm · Siaga 2 ≥ ${p.siaga[1]} cm · Siaga 1 ≥ ${p.siaga[2]} cm</span>`).join('')}</div>
          ${pratinjau('Pratinjau PCH', hasil.PCH)}
          <p class="redup kecil">Kategori hujan harian: ${(CFG.kategoriHujan || []).filter((k) => k.min > 0).map((k, i, a) => `${k.nama.toLowerCase()} ${i < a.length - 1 ? `${angka(k.min, k.min % 1 ? 1 : 0)}–${a[i + 1].min} mm` : `> ${k.min} mm`}`).join(' · ')}</p>
        </div>
      </div>

      <section class="panel arsip" aria-labelledby="j-arsip">
        <div class="kepala-panel">
          <div><h2 id="j-arsip">Arsip otomatis</h2>
            <p class="redup">Dari rekaman per jam dibuat arsip harian, mingguan, dan bulanan. Peta publik tetap menampilkan data realtime.</p></div>
          <span class="lencana-info">Prototipe: arsip dihitung dari rekaman yang ada. Pembuatan terjadwal butuh server.</span>
        </div>
        <div class="kartu-arsip">
          ${[['harian', 'Harian', '24 baris per pos', `<label class="isian"><span>Jam dibuat</span><input type="time" name="jam" value="${esc(JADWAL.harian.jam)}"></label>`],
             ['mingguan', 'Mingguan', '7 hari, Senin–Minggu', `<label class="isian"><span>Hari dibuat</span><select name="hari">${HARI.map((h, i) => `<option value="${i}"${+JADWAL.mingguan.hari === i ? ' selected' : ''}>${h}</option>`).join('')}</select></label>`],
             ['bulanan', 'Bulanan', '1 bulan kalender', `<label class="isian"><span>Tanggal dibuat</span><select name="tanggal">${[1, 2, 3, 5].map((t) => `<option value="${t}"${+JADWAL.bulanan.tanggal === t ? ' selected' : ''}>Tanggal ${t}</option>`).join('')}</select></label>`]
            ].map(([k, l, ket, isianWaktu]) => `
            <div class="kartu-jadwal${JADWAL[k].aktif ? '' : ' mati'}" data-jadwal="${k}">
              <div class="kepala-jadwal"><span class="pil-${k}">${l}</span><small>${ket}</small>
                <label class="saklar"><input type="checkbox" name="aktif"${JADWAL[k].aktif ? ' checked' : ''}><span>Aktif</span></label></div>
              <div class="berikut"><small>Arsip berikutnya</small><b>${esc(HARI[berikut[l].kapan.getDay()])}, ${esc(fmtWaktu(berikut[l].kapan))}</b><small>${esc(berikut[l].data)}</small></div>
              <div class="dua-isian">${isianWaktu}
                <label class="isian"><span>Isi</span><select name="isi"><option value="jam"${JADWAL[k].isi === 'jam' ? ' selected' : ''}>Per jam</option><option value="harian"${JADWAL[k].isi === 'harian' ? ' selected' : ''}>Ringkasan harian</option></select></label></div>
            </div>`).join('')}
        </div>
        <div class="kepala-panel">
          <label class="isian sebaris"><span>Format arsip</span><select id="format-arsip"><option value="xlsx"${JADWAL.format === 'xlsx' ? ' selected' : ''}>Excel (.xlsx)</option><option value="csv"${JADWAL.format === 'csv' ? ' selected' : ''}>CSV</option></select></label>
          <button type="button" class="tombol utama" id="simpan-jadwal">Simpan jadwal</button>
        </div>
        <div class="kepala-panel">
          <h3>Daftar arsip</h3>
          <div class="tab-jenis" role="tablist" aria-label="Jenis arsip">${['Semua', 'Harian', 'Mingguan', 'Bulanan'].map((f) => `<button type="button" role="tab" aria-selected="${STATE_EKS.filterArsip === f}" class="pil kecil${STATE_EKS.filterArsip === f ? ' aktif' : ''}" data-farsip="${f}">${f}</button>`).join('')}</div>
        </div>
        ${arsipTampil.length ? `<div class="gulir"><table class="tabel"><thead><tr><th scope="col">Jenis</th><th scope="col">Periode</th><th scope="col">Nama file</th><th scope="col">Isi</th><th scope="col" class="ka">Aksi</th></tr></thead>
          <tbody>${arsipTampil.slice(0, 60).map((a, i) => `<tr><td><span class="pil-${a.jenis.toLowerCase()}">${a.jenis}</span></td><th scope="row">${esc(a.label)}</th><td class="redup">${esc(a.nama)}.${esc(JADWAL.format)}</td><td>${a.isi === 'jam' ? 'Per jam' : 'Ringkasan harian'}</td><td class="ka"><button type="button" class="tautan" data-arsip="${arsip.indexOf(a)}">Unduh</button></td></tr>`).join('')}</tbody></table></div>`
          : `<p class="kosong-kotak">${rek.length ? 'Belum ada periode yang selesai untuk jenis arsip ini.' : 'Arsip muncul setelah ada rekaman TMA/PCH.'}</p>`}
      </section>`;

    // --- event form ekspor
    const form = $('#form-ekspor', el);
    form.addEventListener('change', (e) => {
      const t = e.target;
      if (t.name === 'tma') STATE_EKS.tma = t.checked;
      else if (t.name === 'pch') STATE_EKS.pch = t.checked;
      else if (t.name === 'mode') STATE_EKS.mode = t.value;
      else if (t.name === 'tgl1') { STATE_EKS.tgl1 = t.value; if (STATE_EKS.tgl2 < t.value) STATE_EKS.tgl2 = t.value; }
      else if (t.name === 'tgl2') STATE_EKS.tgl2 = t.value;
      else if (t.name === 'pos') { if (t.checked) STATE_EKS.pos.add(t.value); else STATE_EKS.pos.delete(t.value); }
      else if (t.name === 'rincian') STATE_EKS.rincian = t.value;
      else if (t.name === 'format') STATE_EKS.format = t.value;
      const fokus = t.name + (t.value && (t.type === 'radio' || t.name === 'pos') ? '|' + t.value : '');
      gambarEkspor();
      const [n, v] = fokus.split('|');
      const baru = $$(`#form-ekspor [name="${n}"]`).find((x) => !v || x.value === v);
      if (baru) baru.focus();
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (tulisFile(hasil, STATE_EKS.format, namaFile, `Data TMA dan PCH ${STATE_EKS.mode === 'hari' ? fmtTgl(dari) : fmtTgl(dari) + ' – ' + fmtTgl(sampai)}`)) notif('File sedang diunduh.');
    });

    // --- rekaman
    $('#impor-rekaman', el).addEventListener('change', async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      try {
        const { data, salah } = bacaCsvRekaman(await f.text());
        const ada = new Set(semuaRekaman().map((r) => `${r.w}|${r.j}|${r.p}`));
        const baru = data.filter((r) => !ada.has(`${r.w}|${r.j}|${r.p}`));
        REKAMAN_LOKAL = REKAMAN_LOKAL.concat(baru);
        if (simpan.tulis('cilcisRekaman', REKAMAN_LOKAL)) {
          notif(`${angka(baru.length)} data rekaman ditambahkan${salah ? `, ${salah} baris dilewati karena formatnya salah` : ''}.`);
          const akhir = baru.length ? new Date(Math.max(...baru.map((r) => r.w))) : null;
          if (akhir) { STATE_EKS.tgl1 = STATE_EKS.tgl2 = isoTgl(akhir); }
        }
      } catch (err) { notif('File tidak bisa dibaca: ' + err.message); }
      gambarEkspor();
    });
    $('#unduh-templat', el).addEventListener('click', () => {
      const pos = (CFG.posTMA || [])[0] ? CFG.posTMA[0].nama : 'Nama pos';
      unduhBlob(keCsv([['waktu', 'jenis', 'pos', 'nilai'], [`${isoTgl(new Date())} 07:00`, 'TMA', pos, ''], [`${isoTgl(new Date())} 07:00`, 'PCH', 'Nama pos curah hujan', '']]), 'templat_rekaman_TMA_PCH.csv', 'text/csv');
    });
    const hr = $('#hapus-rekaman', el);
    if (hr) hr.addEventListener('click', () => {
      if (!confirm(`Hapus ${REKAMAN_LOKAL.length} data rekaman hasil impor dari browser ini?`)) return;
      REKAMAN_LOKAL = []; simpan.tulis('cilcisRekaman', REKAMAN_LOKAL); STATE_EKS.pos = null; notif('Rekaman impor dihapus.'); gambarEkspor();
    });

    // --- jadwal arsip
    $$('[data-jadwal]', el).forEach((k) => k.addEventListener('change', (e) => {
      const j = JADWAL[k.dataset.jadwal], t = e.target;
      if (t.name === 'aktif') j.aktif = t.checked;
      else if (t.name === 'jam') j.jam = t.value || '00:30';
      else if (t.name === 'hari') j.hari = +t.value;
      else if (t.name === 'tanggal') j.tanggal = +t.value;
      else if (t.name === 'isi') j.isi = t.value;
      k.classList.toggle('mati', !j.aktif);
    }));
    $('#format-arsip', el).addEventListener('change', (e) => { JADWAL.format = e.target.value; });
    $('#simpan-jadwal', el).addEventListener('click', () => { if (simpan.tulis('cilcisJadwal', JADWAL)) notif('Jadwal arsip tersimpan.'); gambarEkspor(); });
    $$('[data-farsip]', el).forEach((b) => b.addEventListener('click', () => { STATE_EKS.filterArsip = b.dataset.farsip; gambarEkspor(); }));
    $$('[data-arsip]', el).forEach((b) => b.addEventListener('click', () => {
      const a = arsip[+b.dataset.arsip];
      const h = susun({ dari: a.dari, sampai: a.sampai, jenis: ['TMA', 'PCH'], pos: null, rincian: a.isi });
      if (tulisFile(h, JADWAL.format, a.nama, `Arsip ${a.jenis.toLowerCase()} TMA dan PCH: ${a.label}`)) notif('Arsip sedang diunduh.');
    }));
  }

  /* ======================================================================
     RIWAYAT
     ====================================================================== */
  function gambarRiwayat() {
    const el = $('#hal-riwayat');
    const label = (jenis, k) => ((JENIS[jenis] || { field: [] }).field.find((f) => f.k === k) || { l: k }).l;
    el.innerHTML = `
      <div class="kepala-hal"><div><h1 id="j-riwayat">Riwayat perubahan</h1><p>${angka(Object.keys(EDIT).length)} aset berbeda dari data asli · ${angka(LOG.length)} catatan</p></div>
        <div class="deret-tombol">${Object.keys(EDIT).length ? '<button type="button" class="tombol merah" id="hapus-semua">Kembalikan semua ke data asli</button>' : ''}</div></div>
      <section class="panel">
        ${LOG.length ? `<ol class="riwayat">${LOG.slice(0, 200).map((r) => `<li>
            <div><b>${esc(r.nama)}</b> <span class="redup">${esc(JENIS[r.jenis] ? JENIS[r.jenis].label : r.jenis)} · ${esc(r.wilayah)}</span></div>
            <ul>${Object.entries(r.ubah).map(([k, [lama, baru]]) => `<li>${esc(label(r.jenis, k))}: <s>${esc(lama === '' ? 'kosong' : lama)}</s> → <b>${esc(baru === '' ? 'kosong' : baru)}</b></li>`).join('')}</ul>
            <small class="redup">${r.aksi === 'dikembalikan' ? 'Dikembalikan' : 'Diubah'} oleh ${esc(r.oleh)} · ${esc(fmtWaktu(new Date(r.waktu)))}</small>
            ${EDIT[r.kunci] ? `<button type="button" class="tautan" data-lihat="${esc(r.kunci)}" data-jenis-lihat="${esc(r.jenis)}">Lihat aset</button>` : ''}
          </li>`).join('')}</ol>` : '<p class="kosong-kotak">Belum ada perubahan data.</p>'}
      </section>`;
    const hs = $('#hapus-semua', el);
    if (hs) hs.addEventListener('click', () => {
      if (!confirm('Kembalikan semua aset ke data asli? Perubahan di browser ini akan hilang.')) return;
      EDIT = {}; simpan.tulis('cilcisEdit', EDIT);
      LOG.unshift({ waktu: Date.now(), jenis: '-', kunci: '-', nama: 'Semua aset', wilayah: '', aksi: 'dikembalikan', ubah: {}, oleh: sesi.nama });
      simpan.tulis('cilcisLog', LOG); notif('Semua aset dikembalikan ke data asli.'); gambarRiwayat();
    });
    $$('[data-lihat]', el).forEach((b) => b.addEventListener('click', () => {
      Object.assign(STATE_DATA, { jenis: b.dataset.jenisLihat, wilayah: '', kondisi: '', cari: '', batas: 25, pilih: b.dataset.lihat });
      const a = ASET[STATE_DATA.jenis].find((x) => x.kunci === b.dataset.lihat);
      if (a) STATE_DATA.cari = namaAset(STATE_DATA.jenis, a.asli).replace(JENIS[STATE_DATA.jenis].namaAwal || '', '');
      buka('data');
    }));
  }

  const GAMBAR = { dashboard: gambarDashboard, data: gambarData, ekspor: gambarEkspor, riwayat: gambarRiwayat };

  /* ---------- mulai ---------- */
  $('#hal-dashboard').innerHTML = '<p class="memuat">Memuat data irigasi dan situ…</p>';
  Promise.all([muatData(), muatRekamanFile()]).then(() => {
    buka((location.hash || '#dashboard').slice(1));
  }).catch((e) => {
    console.error(e);
    $('#hal-dashboard').innerHTML = `<p class="kosong-kotak">Data gagal dimuat: ${esc(e.message)}. Buka lewat Live Server, bukan dengan klik dua kali file.</p>`;
  });
})();
