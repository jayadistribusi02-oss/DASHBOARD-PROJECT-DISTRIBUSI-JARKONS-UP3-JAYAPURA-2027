(() => {
dash.loader('usulan', {description: 'Membaca baris judul, lalu mengubah kolom angka dari teks menjadi angka.', fn: ({answer}) => {
  const v = (answer && (answer.values || (answer.content && answer.content.values))) || [];
  const h = v[0] || [];
  if (!h.includes('pekerjaan') || !h.includes('total')) throw new Error('Baris judul tab Data Dashboard berubah.');
  const angka = new Set(['baris','volume','mdu','acc','jasa','transportasi','slo','total','skenario','m01','m02','m03','m04','m05','m06','m07','m08','m09','m10','m11','m12']);
  const rows = v.slice(1).filter((r) => (r[h.indexOf('pekerjaan')] || '') !== '').map((r) => Object.fromEntries(h.filter(Boolean).map((k) => {
    const x = r[h.indexOf(k)] ?? '';
    if (k === 'verifikasi') return [k, x || 'Belum Diverifikasi'];
    return [k, angka.has(k) ? Number(String(x).replace(',', '.')) || 0 : x];
  })));
  return {columns: h.filter(Boolean), rows};
}});
dash.loader('pagu', {description: 'Membaca pagu per unit dan mengubahnya menjadi angka.', fn: ({answer}) => {
  const v = (answer && (answer.values || (answer.content && answer.content.values))) || [];
  if ((v[0] || [])[0] !== 'pagu_unit') throw new Error('Kolom pagu pada tab Data Dashboard berubah.');
  const n = (x) => Number(String(x ?? '').replace(',', '.')) || 0;
  return {columns: ['unit', 'pagu_ao', 'pagu_ai'], rows: v.slice(1).filter((r) => r[0]).map((r) => ({unit: r[0], pagu_ao: n(r[1]), pagu_ai: n(r[2])}))};
}});
dash.calc('terpilih', {title: 'Usulan sesuai filter', description: 'Baris usulan setelah filter jenis, unit, prioritas dan verifikasi.', inputs: ['usulan'], fn: (usulan) => {
  const p = dash.params();
  return usulan.filter((r) => ['jenis', 'unit', 'prioritas', 'verifikasi'].every((k) => !p[k] || r[k] === p[k]));
}});
dash.calc('ringkas', {title: 'Ringkasan usulan', description: 'Jumlah dan nilai usulan sesuai filter.', inputs: ['terpilih'], fn: (rows) => {
  const s = (f, k) => rows.filter(f).reduce((a, r) => a + r[k], 0);
  const jumlah = rows.length, lengkap = rows.filter((r) => r.status === 'Lengkap').length;
  return [{jumlah, total: s(() => true, 'total'), ao: s((r) => r.jenis === 'AO', 'total'), ai: s((r) => r.jenis === 'AI', 'total'),
    n_ao: rows.filter((r) => r.jenis === 'AO').length, n_ai: rows.filter((r) => r.jenis === 'AI').length,
    skenario: s(() => true, 'skenario'), p1: s((r) => r.prioritas === 'P1', 'total'), belum: jumlah - lengkap, persen_lengkap: jumlah ? lengkap / jumlah * 100 : 0}];
}});
dash.calc('per_unit', {title: 'Usulan dan pagu per unit', description: 'Nilai usulan AO dan AI per unit beserta pagu jenis yang dipilih. Pagu gabungan muncul setelah pagu AO dan AI terisi.', inputs: ['terpilih', 'pagu'], fn: (rows, pagu) => {
  const p = dash.params();
  const names = pagu.map((g) => g.unit);
  rows.forEach((r) => { const u = r.unit || 'Unit belum diisi'; if (!names.includes(u)) names.push(u); });
  return names.filter((u) => !p.unit || u === p.unit).map((u) => {
    const x = rows.filter((r) => (r.unit || 'Unit belum diisi') === u), g = pagu.find((q) => q.unit === u) || {pagu_ao: 0, pagu_ai: 0};
    const s = (j) => x.filter((r) => r.jenis === j).reduce((a, r) => a + r.total, 0);
    return {unit: u, ao: s('AO'), ai: s('AI'), total: s('AO') + s('AI'), jumlah: x.length,
      pagu: p.jenis === 'AO' ? g.pagu_ao : p.jenis === 'AI' ? g.pagu_ai : g.pagu_ao && g.pagu_ai ? g.pagu_ao + g.pagu_ai : 0};
  });
}});
dash.calc('per_kategori', {title: 'Usulan per kategori', description: 'Nilai dan jumlah usulan per kategori pekerjaan.', inputs: ['terpilih'], fn: (rows) => {
  const m = new Map();
  rows.forEach((r) => { const k = r.kategori || 'Kategori belum diisi', c = m.get(k) || {kategori: k, jenis: r.jenis, total: 0, jumlah: 0}; c.total += r.total; c.jumlah++; m.set(k, c); });
  return [...m.values()].sort((a, b) => b.total - a.total);
}});
dash.calc('per_bulan', {title: 'Prognosa bayar per bulan', description: 'Penjumlahan prognosa bayar semua usulan sesuai filter.', inputs: ['terpilih'], fn: (rows) =>
  ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'].map((bulan, i) => {
    const k = 'm' + String(i + 1).padStart(2, '0'), s = (j) => rows.filter((r) => r.jenis === j).reduce((a, r) => a + r[k], 0);
    return {bulan, ao: s('AO'), ai: s('AI'), total: s('AO') + s('AI')};
  })});
dash.calc('per_prioritas', {title: 'Usulan per prioritas', description: 'Nilai dan jumlah usulan per prioritas.', inputs: ['terpilih'], fn: (rows) =>
  ['P1', 'P2', 'P3', ''].map((p) => { const x = rows.filter((r) => (r.prioritas || '') === p); return {prioritas: p || 'Belum diisi', total: x.reduce((a, r) => a + r.total, 0), jumlah: x.length}; }).filter((r) => r.prioritas !== 'Belum diisi' || r.jumlah)});
dash.calc('per_verifikasi', {title: 'Usulan per status verifikasi', description: 'Nilai dan jumlah usulan per status verifikasi UIW.', inputs: ['terpilih'], fn: (rows) =>
  ['Belum Diverifikasi', 'Sesuai', 'Perlu Konfirmasi UP3', 'Revisi', 'Tidak Disetujui'].map((s) => { const x = rows.filter((r) => r.verifikasi === s); return {verifikasi: s, total: x.reduce((a, r) => a + r.total, 0), jumlah: x.length}; })});

const id = (n, d = 0) => new Intl.NumberFormat('id-ID', {maximumFractionDigits: d}).format(n);
const rp = (n) => { const a = Math.abs(n); return a >= 1e12 ? 'Rp' + id(n / 1e12, 2) + ' triliun' : a >= 1e9 ? 'Rp' + id(n / 1e9, 2) + ' miliar' : a >= 1e6 ? 'Rp' + id(n / 1e6, 1) + ' juta' : 'Rp' + id(n); };
const rs = (n) => n === 0 ? '0' : rp(n).replace('Rp', '').replace(' triliun', ' T').replace(' miliar', ' M').replace(' juta', ' jt');
const AO = dash.colors[0], AI = dash.colors[1];

for (const [name, key, f] of [['jml','jumlah',id],['tot','total',rp],['blm','belum',id],['ao','ao',rp],['ai','ai',rp],['n-ao','n_ao',id],['n-ai','n_ai',id],['sk','skenario',rp],['p1','p1',rp],['lk','persen_lengkap',(x) => id(x) + '%']])
  dash.draw(name, (el) => { const r = dash.data('ringkas'); el.textContent = r.status === 'ok' && r.data[0] ? f(r.data[0][key]) : '—'; });
for (const [n, c] of [['w-ao', AO], ['w-ao2', AO], ['w-ai', AI], ['w-ai2', AI]]) dash.draw(n, (el) => { el.style.background = c; });

function siap(el, src) {
  el.replaceChildren();
  const r = dash.data(src);
  if (r.status === 'error') pesan(el, 'Data grafik ini gagal dimuat.');
  return r.status === 'ok' ? r.data : null;
}
function pesan(el, t) { const p = document.createElement('p'); p.className = 'ub-no'; p.textContent = t; el.append(p); }
function tip(el) {
  const t = document.createElement('div'); t.className = 'ub-tip'; el.append(t);
  return {on: (node, text) => {
    const show = (e) => { t.textContent = text; t.style.display = 'block'; const b = el.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
      t.style.left = Math.max(0, Math.min(x + 12, el.clientWidth - t.offsetWidth)) + 'px'; t.style.top = Math.max(0, y - t.offsetHeight - 10) + 'px'; };
    node.addEventListener('pointermove', show); node.addEventListener('pointerdown', show); node.addEventListener('pointerleave', () => { t.style.display = 'none'; });
  }};
}
function batang(el, rows, max, make) {
  const t = tip(el);
  rows.forEach((r) => {
    const m = make(r), row = document.createElement('div'), a = document.createElement('span'), tr = document.createElement('div'), b = document.createElement('span');
    row.className = 'ub-r'; tr.className = 'ub-t'; a.textContent = m.label; b.textContent = rs(m.nilai);
    let x = 0;
    m.seg.forEach(([v, c]) => { if (v > 0) { const i = document.createElement('i'); i.style.cssText = `left:${x / max * 100}%;width:${v / max * 100}%`; i.style.background = c; tr.append(i); x += v; } });
    if (m.pagu) { const u = document.createElement('u'); u.style.left = `calc(${m.pagu / max * 100}% - 1px)`; tr.append(u); }
    row.append(a, tr, b); el.append(row); t.on(row, m.tip);
  });
}
const kosong = (rows) => !rows.some((r) => r.jumlah);
const tanpa = 'Tidak ada usulan untuk filter ini.';

dash.draw('g-unit', (el) => {
  const rows = siap(el, 'per_unit'); if (!rows) return;
  if (!rows.some((r) => r.jumlah || r.pagu)) return pesan(el, tanpa);
  batang(el, rows, Math.max(1, ...rows.map((r) => Math.max(r.total, r.pagu))), (r) => ({label: r.unit, nilai: r.total, seg: [[r.ao, AO], [r.ai, AI]], pagu: r.pagu,
    tip: `${r.unit}, ${id(r.jumlah)} usulan\nAO ${rp(r.ao)}\nAI ${rp(r.ai)}\n` + (r.pagu ? `Pagu ${rp(r.pagu)}\nTerpakai ${id(r.total / r.pagu * 100, 1)}%` : 'Pagu belum lengkap')}));
});
dash.draw('g-kat', (el) => {
  const rows = siap(el, 'per_kategori'); if (!rows) return;
  if (kosong(rows)) return pesan(el, tanpa);
  batang(el, rows, Math.max(1, ...rows.map((r) => r.total)), (r) => ({label: r.kategori.replace(' UIW P2B', ''), nilai: r.total, seg: [[r.total, r.jenis === 'AI' ? AI : AO]], tip: `${r.kategori}\n${r.jenis}, ${id(r.jumlah)} usulan\n${rp(r.total)}`}));
});
for (const [d, s, k] of [['g-pri', 'per_prioritas', 'prioritas'], ['g-ver', 'per_verifikasi', 'verifikasi']])
  dash.draw(d, (el) => {
    const rows = siap(el, s); if (!rows) return;
    if (kosong(rows)) return pesan(el, tanpa);
    batang(el, rows, Math.max(1, ...rows.map((r) => r.total)), (r) => ({label: `${r[k]} (${id(r.jumlah)})`, nilai: r.total, seg: [[r.total, 'var(--cds-chart-muted, #8a8a85)']], tip: `${r[k]}\n${id(r.jumlah)} usulan\n${rp(r.total)}`}));
  });
dash.draw('g-bulan', (el) => {
  const rows = siap(el, 'per_bulan'); if (!rows) return;
  const max = d3.max(rows, (r) => r.total);
  if (!max) return pesan(el, 'Belum ada nilai bayar. Isi harga, pola bayar dan bulan awal bayar.');
  const W = el.clientWidth, H = 260, y = d3.scaleLinear([0, max], [H - 26, 12]).nice(4);
  const svg = d3.select(el).append('svg').attr('height', H).attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img').attr('aria-label', 'Prognosa bayar AO dan AI per bulan pada 2027');
  const L = 62, x = d3.scaleBand(rows.map((r) => r.bulan), [L, W]).padding(0.28), t = tip(el);
  y.ticks(4).forEach((v) => {
    svg.append('line').attr('x1', L).attr('x2', W).attr('y1', y(v)).attr('y2', y(v)).style('stroke', 'var(--cds-chart-grid)');
    svg.append('text').attr('x', L - 8).attr('y', y(v) + 4).attr('text-anchor', 'end').text(rs(v));
  });
  rows.forEach((r) => {
    const g = svg.append('g'), w = x.bandwidth();
    g.append('rect').attr('x', x(r.bulan)).attr('width', w).attr('y', y(r.ao)).attr('height', y(0) - y(r.ao)).style('fill', AO);
    g.append('rect').attr('x', x(r.bulan)).attr('width', w).attr('y', y(r.total)).attr('height', y(r.ao) - y(r.total)).style('fill', AI);
    g.append('rect').attr('x', x(r.bulan) - w * 0.19).attr('width', x.step()).attr('y', 0).attr('height', H).style('fill', 'transparent');
    g.append('text').attr('x', x(r.bulan) + w / 2).attr('y', H - 6).attr('text-anchor', 'middle').text(W < 520 ? r.bulan[0] : r.bulan.slice(0, 3));
    t.on(g.node(), `${r.bulan} 2027\nAO ${rp(r.ao)}\nAI ${rp(r.ai)}\nTotal ${rp(r.total)}`);
  });
});

let cari = '';
const cocok = () => dash.data('terpilih').data.filter((r) => !cari || [r.id, r.pekerjaan, r.lokasi, r.ulp, r.prk].join(' ').toLowerCase().includes(cari)).slice().sort((a, b) => b.total - a.total);
const BATAS = 200;
dash.draw('tampil', (el) => { if (dash.data('terpilih').status !== 'ok') { el.textContent = '—'; return; } const n = cocok().length; el.textContent = n > BATAS ? `${BATAS} dari ${id(n)}` : id(n); });
dash.draw('tabel', (el) => {
  el.replaceChildren();
  if (dash.data('terpilih').status !== 'ok') return;
  const rows = cocok();
  if (!rows.length) { const c = el.insertRow().insertCell(); c.colSpan = 9; c.textContent = 'Tidak ada usulan yang cocok.'; return; }
  rows.slice(0, BATAS).forEach((r) => {
    const tr = el.insertRow(); tr.dataset.key = String(r.baris);
    [r.id, r.jenis, r.unit, r.pekerjaan, r.kategori, r.prioritas, id(r.total), r.verifikasi, r.kurang].forEach((v, i) => { const c = tr.insertCell(); c.textContent = v; if (i === 6) c.className = 'n'; if (i === 8) c.className = 'w'; });
  });
});
dash.draw('unit-opsi', (el) => {
  const p = dash.data('pagu');
  el.replaceChildren(new Option('Semua unit', ''), ...(p.status === 'ok' ? p.data : []).map((r) => new Option(r.unit)));
  el.value = dash.params().unit || '';
});
const root = document.querySelector('div.ub');
const semua = (s, f) => root && root.querySelectorAll(s).forEach(f);
for (const k of ['jenis', 'unit', 'prioritas', 'verifikasi']) semua('#f-' + k, (el) => el.addEventListener('change', () => dash.setParams({[k]: el.value})));
semua('#reset', (b) => b.addEventListener('click', () => dash.resetParams()));
semua('#muat', (b) => b.addEventListener('click', () => { dash.refresh('usulan'); dash.refresh('pagu'); }));
semua('#cari', (i) => i.addEventListener('input', () => { cari = i.value.trim().toLowerCase(); dash.draw('tabel'); dash.draw('tampil'); }));
dash.onData(() => {
  const u = dash.data('usulan'), nol = u.status === 'ok' && !u.data.length, p = dash.params();
  semua('#kosong', (e) => { e.hidden = !nol; });
  semua('#gagal', (e) => { e.hidden = u.status !== 'error'; });
  semua('#isi', (e) => { e.hidden = nol || u.status === 'error'; });
  for (const k of ['jenis', 'prioritas', 'verifikasi']) semua('#f-' + k, (e) => { if (document.activeElement !== e) e.value = p[k] || ''; });
});
dash.mulai();
})();
