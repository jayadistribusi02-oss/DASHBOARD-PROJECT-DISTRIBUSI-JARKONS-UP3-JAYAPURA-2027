// Membaca Google Sheet, lalu menyediakan data, hitungan dan filter untuk app.js.
(() => {
  const muat = {}, hitung = {}, gambar = {}, tiket = {}, amati = [], mentah = {}, status = {};
  let filter = {}, aktif = false, nomor = 0, berkas = '';

  function ambil(id) {
    berkas = '';
    const giliran = tiket[id] = (tiket[id] || 0) + 1;
    status[id] = status[id] === 'ok' ? 'ok' : 'loading';
    const nama = '_sheet' + (++nomor), s = document.createElement('script');
    const selesai = (ok, tabel) => {
      if (!window[nama]) return;
      window[nama] = null; clearTimeout(batas); s.remove();
      if (tiket[id] !== giliran) return;
      if (ok) {
        mentah[id] = [tabel.cols.map((c) => c.label), ...tabel.rows.map((r) => tabel.cols.map((_, i) => r.c[i]?.v ?? ''))];
        status[id] = 'ok';
      } else status[id] = 'error';
      jalan();
    };
    const batas = setTimeout(() => selesai(false), 20000);
    window[nama] = (j) => selesai(j.status !== 'error' && j.table, j.table);
    s.onerror = () => selesai(false);
    const q = new URLSearchParams({tqx: 'responseHandler:' + nama, headers: '1', sheet: KONFIG.tab, range: KONFIG.rentang[id], _: Date.now()});
    s.src = `https://docs.google.com/spreadsheets/d/${KONFIG.spreadsheetId}/gviz/tq?${q}`;
    document.head.append(s);
  }

  function data(id) {
    if (hitung[id]) {
      const masuk = hitung[id].inputs.map(data), gagal = masuk.find((m) => m.status !== 'ok');
      return gagal ? {status: gagal.status, data: []} : {status: 'ok', data: hitung[id].fn(...masuk.map((m) => m.data))};
    }
    if (status[id] !== 'ok') return {status: status[id] || 'loading', data: []};
    try { return {status: 'ok', data: muat[id]({answer: {values: mentah[id]}}).rows}; }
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
    berkas: () => berkas,
    pakaiBerkas: async (f) => {
      const hasil = await window.bacaTemplate(f);
      Object.keys(hasil).forEach((k) => { tiket[k] = (tiket[k] || 0) + 1; mentah[k] = hasil[k]; status[k] = 'ok'; });
      berkas = f.name; jalan();
    },
    data,
    mulai: () => { aktif = true; Object.keys(KONFIG.rentang).forEach(ambil); jalan(); },
  };
  let w = innerWidth, t;
  addEventListener('resize', () => { if (innerWidth === w) return; w = innerWidth; clearTimeout(t); t = setTimeout(jalan, 120); });
})();
