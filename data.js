// Membaca Google Sheet, lalu menyediakan data, hitungan dan filter untuk app.js.
(() => {
  const muat = {}, hitung = {}, gambar = {}, tiket = {}, amati = [], mentah = {}, status = {};
  let filter = {}, aktif = false, nomor = 0, berkas = '', gagal = false, sejak = 0;
  const jam = {}, MENIT = KONFIG.menit || 5;

  const galat = new Set();
  const semuaData = () => { sejak = Date.now(); Object.keys(KONFIG.rentang).forEach(ambil); semuaLink(); };
  const periksa = () => { if (!berkas && !document.hidden && Date.now() - sejak >= MENIT * 60000 - 1000) semuaData(); };

  function ambil(id) {
    if (berkas) Object.keys(KONFIG.rentang).forEach((k) => { delete mentah[k]; delete jam[k]; status[k] = 'loading'; });
    berkas = '';
    const giliran = tiket[id] = (tiket[id] || 0) + 1;
    status[id] = status[id] === 'ok' ? 'ok' : 'loading';
    tanya(KONFIG.spreadsheetId, ...[KONFIG.rentang[id]].flatMap((r) => Array.isArray(r) ? r : [KONFIG.tab, r])).then((v) => {
      if (tiket[id] !== giliran) return;
      mentah[id] = v; status[id] = 'ok'; jam[id] = Date.now(); galat.delete(id);
    }, () => {
      if (tiket[id] !== giliran) return;
      galat.add(id); if (!mentah[id]) status[id] = 'error';
    }).then(() => { if (tiket[id] !== giliran) return; gagal = galat.size > 0; jalan(); });
  }

  // Satu permintaan ke Google Sheet. Hasil: baris judul lalu isi.
  function tanya(sheet, tab, range) {
    return new Promise((ya, tidak) => {
      const nama = '_sheet' + (++nomor), s = document.createElement('script');
      const selesai = (j) => {
        if (!window[nama]) return;
        window[nama] = null; clearTimeout(batas); s.remove();
        if (!j || j.status === 'error' || !j.table) return tidak(new Error(j ? 'tab' : 'akses'));
        ya([j.table.cols.map((c) => c.label), ...j.table.rows.map((r) => j.table.cols.map((_, i) => r.c[i]?.v ?? ''))]);
      };
      const batas = setTimeout(selesai, 20000);
      window[nama] = selesai;
      s.onerror = () => selesai();
      s.onload = () => setTimeout(selesai, 0);
      const q = new URLSearchParams({tqx: 'responseHandler:' + nama, headers: '1', sheet: tab, range, _: Date.now()});
      s.src = `https://docs.google.com/spreadsheets/d/${sheet}/gviz/tq?${q}`;
      document.head.append(s);
    });
  }

  // Sumber tambahan: tab Data Link di template, lalu link yang ditambahkan di peramban ini.
  const KUNCI = 'link-dashboard';
  let simpanan = [];
  try { simpanan = JSON.parse(localStorage.getItem(KUNCI)) || []; } catch (e) { /* penyimpanan tidak tersedia */ }
  const L = KONFIG.dataLink, tetap = {sheet: KONFIG.spreadsheetId, tetap: true};
  let link = [tetap, ...simpanan.filter((x) => /^[\w-]{20,}$/.test(x)).map((sheet) => ({sheet}))];
  const simpan = () => { try { localStorage.setItem(KUNCI, JSON.stringify(link.filter((s) => !s.tetap).map((s) => s.sheet))); } catch (e) { /* penyimpanan tidak tersedia */ } };

  async function bacaLink(s) {
    const minta = s.tetap ? [[L.tab, L.ai, 'AI'], [L.tab, L.ao, 'AO']] : [['Usulan AI', 'A3:AO2003', 'AI'], ['Usulan AO', 'A3:AJ2003', 'AO']];
    const hasil = await Promise.allSettled(minta.map(([tab, range]) => tanya(s.sheet, tab, range)));
    if (hasil.every((h) => h.status === 'rejected' && h.reason.message === 'akses')) throw new Error('akses');
    const isi = hasil.map((h, i) => h.status === 'fulfilled' ? tautan.baca(h.value, minta[i][2], L.unit) : null);
    // Satu tab gagal dimuat: jangan pakai hasil separuh.
    if (hasil.some((h) => h.status === 'rejected' && h.reason.message === 'akses')) throw new Error('akses');
    if (isi.every((x) => !x)) throw new Error('susunan');
    return isi.map((x) => x || []);
  }
  function perbaruiLink(s) {
    const giliran = s.giliran = (s.giliran || 0) + 1;
    return bacaLink(s).then((isi) => {
      if (s.giliran === giliran) Object.assign(s, {isi, galat: '', jam: Date.now()});
    }, (e) => {
      if (s.giliran !== giliran) return;
      s.galat = e.message; // data terakhir tetap dipakai
    }).then(jalan);
  }
  function semuaLink() { link.forEach(perbaruiLink); }
  function gabungLink(rows) {
    if (berkas) return rows;
    link.forEach((s) => { if (!s.isi) return; const h = tautan.gabung(rows, s.isi.flat()); rows = h.rows; s.baru = h.baru; s.berubah = h.berubah; });
    return rows;
  }

  function data(id) {
    if (hitung[id]) {
      const masuk = hitung[id].inputs.map(data), gagal = masuk.find((m) => m.status !== 'ok');
      return gagal ? {status: gagal.status, data: []} : {status: 'ok', data: hitung[id].fn(...masuk.map((m) => m.data))};
    }
    if (status[id] !== 'ok') return {status: status[id] || 'loading', data: []};
    try { const rows = muat[id]({answer: {values: mentah[id]}}).rows; return {status: 'ok', data: id === 'usulan' ? gabungLink(rows) : rows}; }
    catch (e) { console.error(e); return {status: 'error', data: []}; }
  }

  const lukis = (n) => document.querySelectorAll(`[data-draw="${n}"]`).forEach((el) => { if (!el.closest('[hidden]')) gambar[n](el); });
  function jalan() { if (!aktif) return; amati.forEach((f) => f()); Object.keys(gambar).forEach(lukis); }

  window.dash = {
    colors: ['var(--seri-ao)', 'var(--seri-ai)'],
    loader: (id, o) => { muat[id] = o.fn; },
    calc: (id, o) => { hitung[id] = o; },
    draw: (n, f) => { if (f) gambar[n] = f; else lukis(n); },
    onData: (f) => amati.push(f),
    params: () => filter,
    setParams: (p) => { filter = {...filter, ...p}; jalan(); },
    resetParams: () => { filter = {}; jalan(); },
    refresh: ambil,
    gambarUlang: jalan,
    semua: semuaData,
    link: () => link.map((s) => ({sheet: s.sheet, tetap: !!s.tetap, galat: s.galat || '', jam: s.jam || 0, baru: s.baru || 0, berubah: s.berubah || 0, ai: s.isi ? s.isi[0].length : 0, ao: s.isi ? s.isi[1].length : 0, ada: !!s.isi})),
    tambahLink: async (alamat) => {
      const sheet = tautan.idSheet(alamat);
      if (!sheet) throw new Error('bentuk');
      if (link.some((s) => s.sheet === sheet)) throw new Error('sudah');
      const s = {sheet, isi: await bacaLink({sheet}), jam: Date.now()};
      if (link.some((x) => x.sheet === sheet)) throw new Error('sudah');
      if (!s.isi.flat().length) throw new Error('kosong');
      link.push(s); simpan(); jalan();
      return s.isi.map((x) => x.length);
    },
    hapusLink: (sheet) => { link = link.filter((s) => s.tetap || s.sheet !== sheet); simpan(); jalan(); },
    berkas: () => berkas,
    waktu: () => ({jam: Object.keys(jam).length === Object.keys(KONFIG.rentang).length ? Math.min(...Object.values(jam)) : 0, gagal, menit: MENIT}),
    pakaiBerkas: async (f) => {
      const hasil = await window.bacaTemplate(f);
      Object.keys(hasil).forEach((k) => { tiket[k] = (tiket[k] || 0) + 1; mentah[k] = hasil[k]; status[k] = 'ok'; });
      berkas = f.name; jalan();
    },
    data,
    mulai: () => { aktif = true; semuaData(); jalan(); setInterval(periksa, 30000); document.addEventListener('visibilitychange', periksa); },
  };
  let w = innerWidth, t;
  addEventListener('resize', () => { if (innerWidth === w) return; w = innerWidth; clearTimeout(t); t = setTimeout(jalan, 120); });
})();
