// Membaca template pengisian .xlsx di peramban. Berkas tidak dikirim ke mana pun.
(() => {
  async function buka(berkas) {
    const buf = await berkas.arrayBuffer(), v = new DataView(buf), isi = {};
    let e = buf.byteLength - 22;
    while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('Berkas ini bukan .xlsx yang dapat dibaca.');
    let p = v.getUint32(e + 16, true);
    for (let i = v.getUint16(e + 10, true); i > 0; i--) {
      const cara = v.getUint16(p + 10, true), besar = v.getUint32(p + 20, true), n = v.getUint16(p + 28, true), awal = v.getUint32(p + 42, true);
      const nama = new TextDecoder().decode(new Uint8Array(buf, p + 46, n)), mulai = awal + 30 + v.getUint16(awal + 26, true) + v.getUint16(awal + 28, true);
      isi[nama] = {cara, data: buf.slice(mulai, mulai + besar)};
      p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    return async (nama) => {
      const f = isi[nama]; if (!f) return null;
      const teks = f.cara === 8 ? await new Response(new Blob([f.data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : new TextDecoder().decode(f.data);
      return new DOMParser().parseFromString(teks, 'application/xml');
    };
  }
  const tag = (x, n) => [...x.getElementsByTagNameNS('*', n)];
  const tulisan = (x) => tag(x, 't').filter((t) => t.parentNode.localName !== 'rPh').map((t) => t.textContent).join('');

  window.bacaTemplate = async (berkas) => {
    const xml = await buka(berkas), buku = await xml('xl/workbook.xml');
    if (!buku) throw new Error('Berkas ini bukan .xlsx yang dapat dibaca.');
    const alamat = {}, bersama = await xml('xl/sharedStrings.xml'), kata = bersama ? tag(bersama, 'si').map(tulisan) : [];
    tag(await xml('xl/_rels/workbook.xml.rels'), 'Relationship').forEach((r) => { const t = r.getAttribute('Target'); alamat[r.getAttribute('Id')] = t[0] === '/' ? t.slice(1) : 'xl/' + t; });
    async function tab(nama) {
      const s = tag(buku, 'sheet').find((x) => x.getAttribute('name') === nama); if (!s) return null;
      const x = await xml(alamat[s.getAttribute('r:id')]), baris = [];
      tag(x, 'c').forEach((c) => {
        const [, kol, no] = /([A-Z]+)(\d+)/.exec(c.getAttribute('r')), k = [...kol].reduce((a, h) => a * 26 + h.charCodeAt(0) - 64, 0) - 1;
        const jenis = c.getAttribute('t'), v = tag(c, 'v')[0];
        const nilai = jenis === 'inlineStr' ? tulisan(c) : !v ? '' : jenis === 's' ? kata[+v.textContent] : jenis === 'str' ? v.textContent : jenis === 'e' ? '' : Number(v.textContent);
        (baris[no - 1] ||= [])[k] = nilai;
      });
      return baris;
    }
    const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    const KOLOM = {id: 'ID Usulan', jenis: 'Jenis', kategori: 'Kategori', kode_ao: 'Kode AO', unit: 'Unit', ulp: 'ULP', prioritas: 'Prioritas', pekerjaan: 'Pekerjaan', lokasi: 'Lokasi', prk: 'PRK', no_prk: 'No. PRK', jenis_usulan: 'Jenis Usulan', volume: 'Volume', satuan: 'Satuan', mdu: 'Nilai MDU (Rp)', acc: 'Nilai ACC (Rp)', jasa: 'Nilai Jasa (Rp)', transportasi: 'Biaya Transportasi (Rp)', slo: 'Biaya SLO (Rp)', total: 'Total Usulan (Rp)', skenario: 'Nilai Skenario (Rp)', verifikasi: 'Verifikasi UIW', status: 'Status Data', kurang: 'Data yang Perlu Dilengkapi'};
    BULAN.forEach((b, i) => { KOLOM['m' + String(i + 1).padStart(2, '0')] = b; });
    const u = await tab('Usulan'), judul = (u && u[0]) || [];
    const hilang = ['Jenis', 'Unit', 'Pekerjaan', 'Total Usulan (Rp)', 'Nilai Skenario (Rp)'].filter((k) => !judul.includes(k));
    if (!u) throw new Error('Tab Usulan tidak ada. Pakai berkas dari template pengisian.');
    if (hilang.length) throw new Error('Kolom ini tidak ada di tab Usulan: ' + hilang.join(', ') + '. Unduh ulang template dari Google Sheet.');
    const ambil = (r, k) => { const i = judul.indexOf(k); return i < 0 ? '' : r[i] ?? ''; };
    const usulan = [['baris', ...Object.keys(KOLOM)]];
    for (let i = 1; i < u.length; i++) {
      const r = u[i]; if (!r || !ambil(r, 'Pekerjaan')) continue;
      usulan.push([i + 1, ...Object.entries(KOLOM).map(([k, j]) => k === 'ulp' ? ambil(r, j) || ambil(r, 'Unit') : ambil(r, j))]);
    }
    const isiTab = (t, n, ...k) => (t || []).slice(1, n).filter(Boolean).map((r) => k.map((i) => r[i] ?? ''));
    return {usulan,
      pagu: [['pagu_unit', 'pagu_ao', 'pagu_ai'], ...isiTab(await tab('Pagu 2027'), 11, 0, 1, 5)],
      baseline: [['bl_tahun', 'bl_jenis', 'bl_baseline', 'bl_terkontrak', 'bl_realisasi', 'bl_keterangan'], ...isiTab(await tab('Baseline Realisasi'), 21, 0, 1, 2, 3, 4, 6)]};
  };
})();
