// Menggabungkan data dari link Google Sheet (tab Usulan AI dan Usulan AO) ke data template.
(() => {
  const teks = (x) => String(x ?? '').trim();
  // Koma tunggal = desimal (format Indonesia); pemisah yang berulang = ribuan.
  const angka = (x) => {
    if (typeof x === 'number') return x;
    let t = teks(x).replace(/[^\d.,%-]/g, ''); if (!t) return null;
    const persen = t.endsWith('%'); t = t.replace(/%/g, '');
    for (const p of [',', '.']) if (t.split(p).length > 2) t = t.split(p).join('');
    if (t.includes(',') && t.includes('.')) t = t.lastIndexOf(',') > t.lastIndexOf('.') ? t.replace('.', '') : t.replace(',', '');
    const n = Number(t.replace(',', '.'));
    return !t || Number.isNaN(n) ? null : persen ? n / 100 : n;
  };
  const rapi = (x) => teks(x).replace(/\s+/g, ' ').toLowerCase();
  const BULAN = ['JANUARI', 'FEBRUARI', 'MARET', 'APRIL', 'MEI', 'JUNI', 'JULI', 'AGUSTUS', 'SEPTEMBER', 'OKTOBER', 'NOVEMBER', 'DESEMBER'];
  const KATEGORI = {'otomatisasi jtm': 'Otomatisasi JTM UIW P2B', 'digitalisasi scadatel': 'Otomatisasi JTM UIW P2B', 'penggantian komponen': 'Pemasangan/Penggantian Komponen Jaringan UIW P2B', 'rekonduktoring jtm': 'Rehabilitasi dan atau Rekonduktoring JTM UIW P2B', 'rekonfigurasi dan rehabilitasi jtm': 'Rehabilitasi dan atau Rekonduktoring JTM UIW P2B', 'manajemen trafo': 'Manajemen Trafo UIW P2B', 'mutu tegangan jtm': 'Perbaikan Mutu Tegangan JTM UIW P2B', 'rehab dan perluasan jtr': 'Rehabilitasi dan Perluasan JTR UIW P2B', 'uprating jtm': 'Uprating JTM UIW P2B', amr: 'AMR dan kWh Meter UIW P2B', 'kwh meter': 'AMR dan kWh Meter UIW P2B', 'sarana penunjang': 'Sarana Pendukung Distribusi'};
  const UANG = ['mdu', 'acc', 'jasa', 'transportasi', 'slo'];
  const lokasi = (uraian, ulp) => (/Penyulang(?:\/Lokasi)?\s+(.+?)\s*(?:,|–|-)\s*U(?:LP|P3)\b/.exec(uraian) || [])[1] || ulp;

  // Ubah satu tabel (baris judul + isi) menjadi daftar usulan. Nilai null = kosong di sumber.
  function baca(tabel, jenis, unit) {
    const h = (tabel[0] || []).map((x) => teks(x).toUpperCase());
    const perlu = ['ID USULAN', 'UNIT PENGUSUL', 'ULP / LOKASI', 'URAIAN PEKERJAAN', 'SATUAN', 'SKENARIO (%)', jenis === 'AI' ? 'MDU' : 'HARGA SATUAN JASA'];
    if (perlu.some((k) => !h.includes(k))) return null;
    return tabel.slice(1).map((r) => (k) => r[h.indexOf(k)] ?? '').filter((s) => rapi(s('UNIT PENGUSUL')) === rapi(unit) && teks(s('URAIAN PEKERJAAN'))).map((s) => {
      const n = (k) => angka(s(k)), no = /\d+/.exec(teks(s('PRIORITAS USULAN'))), pekerjaan = teks(s('URAIAN PEKERJAAN')), ulp = teks(s('ULP / LOKASI')), ai = jenis === 'AI';
      const x = {id: teks(s('ID USULAN')), jenis, unit: ulp, ulp, pekerjaan, prk: teks(s(ai ? 'PRK (KKP)' : 'PRK ACUAN ANGGARAN')), no_prk: teks(s('NO. PRK')), jenis_usulan: teks(s('JENIS USULAN')),
        prioritas: no ? (+no[0] <= 10 ? 'P1' : +no[0] <= 30 ? 'P2' : 'P3') : '', volume: ai ? n('VOL. PENAMBAHAN ASET') || n('VOL. PEMELIHARAAN ASET') : n('VOLUME'), satuan: teks(s('SATUAN')), verifikasi: teks(s('VERIFIKASI UIW')),
        mdu: n(ai ? 'MDU' : 'TOTAL MATERIAL'), acc: ai ? n('MATERIAL NON-MDU') : null, jasa: n(ai ? 'JASA' : 'TOTAL JASA'), transportasi: ai ? n('TRANSPORTASI') : null, slo: ai ? n('SLO') : null};
      return {x, persen: n('SKENARIO (%)') || 0, bulan: BULAN.map((b) => n(b) || 0),
        ada: {'Pola Bayar': s('POLA BAYAR'), 'Bulan Awal Bayar': s('BULAN AWAL BAYAR'), 'Tautan RAB': s('TAUTAN RAB / EVIDEN'), Justifikasi: s('JUSTIFIKASI'), Prioritas: x.prioritas, 'Jenis Usulan': x.jenis_usulan}};
    });
  }

  // Baris dengan ID sama diperbarui, baris baru ditambahkan, dan tidak ada yang dihapus.
  function gabung(rows, sumber) {
    const hasil = rows.map((r) => ({...r})), pakai = new Set(); let baru = 0, berubah = 0;
    sumber.forEach(({x, persen, bulan, ada}) => {
      let r = hasil.find((y) => !pakai.has(y) && (x.id ? y.id === x.id : y.jenis === x.jenis && rapi(y.pekerjaan) === rapi(x.pekerjaan)));
      const tambah = !r;
      if (tambah) { r = {baris: 100000 + hasil.length, id: x.id, kategori: '', kode_ao: '', prk: '', pekerjaan: '', status: 'Belum lengkap', kurang: 'Belum ada di template;', verifikasi: 'Belum Diverifikasi'}; UANG.concat('volume', 'total', 'skenario').forEach((k) => { r[k] = 0; }); bulan.forEach((_, i) => { r['m' + String(i + 1).padStart(2, '0')] = 0; }); hasil.push(r); baru++; }
      pakai.add(r);
      const awal = JSON.stringify(r), dulu = {...r}, beda = (a, b) => typeof a === 'number' ? Math.abs(a - b) > 1 : a !== b;
      if (x.prk && rapi(x.prk) !== rapi(dulu.prk) && KATEGORI[rapi(x.prk)]) r.kategori = KATEGORI[rapi(x.prk)];
      if (tambah || rapi(x.pekerjaan) !== rapi(dulu.pekerjaan)) r.lokasi = lokasi(x.pekerjaan, x.ulp);
      Object.entries(x).forEach(([k, v]) => { if (v !== '' && v !== null && (k === 'volume' ? v !== r[k] : beda(v, r[k]))) r[k] = v; });
      const total = UANG.reduce((a, k) => a + (r[k] || 0), 0), skenario = total * persen;
      if (beda(total, r.total)) r.total = total;
      if (beda(skenario, r.skenario)) r.skenario = skenario;
      if (bulan.some(Boolean)) bulan.forEach((v, i) => { const k = 'm' + String(i + 1).padStart(2, '0'); if (beda(v, r[k])) r[k] = v; });
      const kurang = teks(r.kurang).split(';').map(teks).filter((k) => k && !teks(ada[k]));
      r.kurang = kurang.length ? kurang.join('; ') + ';' : ''; if (!kurang.length) r.status = 'Lengkap';
      if (!tambah && JSON.stringify(r) !== awal) berubah++;
    });
    return {rows: hasil, baru, berubah};
  }

  const idSheet = (link) => (/^\s*https:\/\/docs\.google\.com\/spreadsheets\/(?:u\/\d+\/)?d\/([\w-]{20,})/.exec(link) || [])[1] || '';
  window.tautan = {baca, gabung, idSheet};
})();
