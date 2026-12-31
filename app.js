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
dash.loader('baseline', {description: 'Membaca baseline dan realisasi AO dan AI per tahun.', fn: ({answer}) => {
  const v = (answer && (answer.values || (answer.content && answer.content.values))) || [];
  if ((v[0] || [])[0] !== 'bl_tahun') throw new Error('Kolom baseline pada tab Data Dashboard berubah.');
  const n = (x) => Number(String(x ?? '').replace(',', '.')) || 0;
  return {columns: ['tahun', 'jenis', 'baseline', 'terkontrak', 'realisasi', 'keterangan'], rows: v.slice(1).filter((r) => n(r[0]) && r[1]).map((r) => ({tahun: n(r[0]), jenis: r[1], baseline: n(r[2]), terkontrak: n(r[3]), realisasi: n(r[4]), keterangan: r[5] || ''}))};
}});
dash.loader('program', {description: 'Membaca daftar program utama dari tab Program Utama.', fn: ({answer}) => {
  const v = (answer && (answer.values || (answer.content && answer.content.values))) || [];
  if ((v[0] || [])[1] !== 'ID Usulan') throw new Error('Kolom tab Program Utama berubah.');
  const n = (x) => Number(String(x ?? '').replace(',', '.')) || 0;
  return {columns: ['no', 'id', 'volume', 'keterangan'], rows: v.slice(1).filter((r) => String(r[1] ?? '').trim()).map((r) => ({no: n(r[0]), id: String(r[1]).trim(), volume: n(r[2]), keterangan: r[3] || ''}))};
}});
// Program yang ditambahkan lewat form, tersimpan di peramban ini sampai disalin ke template.
const KUNCI_PROGRAM = 'program-utama';
let programLokal = [];
try { programLokal = (JSON.parse(localStorage.getItem(KUNCI_PROGRAM)) || []).filter((x) => x && typeof x.id === 'string'); } catch (e) { /* penyimpanan tidak tersedia */ }
const simpanProgram = () => { try { localStorage.setItem(KUNCI_PROGRAM, JSON.stringify(programLokal)); } catch (e) { /* penyimpanan tidak tersedia */ } };
dash.calc('program_utama', {title: 'Program utama', description: 'Daftar program utama dengan nama, volume dan nilai dari tab Usulan. Volume program yang lebih kecil dari volume usulan menghitung nilainya sebanding.', inputs: ['program', 'usulan'], fn: (program, usulan) => {
  const ada = new Set(program.map((r) => r.id)); let no = Math.max(0, ...program.map((r) => r.no));
  return [...program, ...programLokal.filter((r) => !ada.has(r.id)).map((r) => ({no: ++no, id: r.id, volume: +r.volume || 0, keterangan: '', lokal: true}))].map((r) => {
    const u = usulan.find((x) => x.id === r.id); if (!u) return {...r, hilang: true, pekerjaan: 'ID tidak ditemukan di tab Usulan', ulp: '', prioritas: '', total: 0, skenario: 0};
    const f = r.volume && u.volume ? r.volume / u.volume : 1;
    return {...r, pekerjaan: u.pekerjaan, ulp: u.ulp, prioritas: u.prioritas, satuan: u.satuan, volUsulan: u.volume, volume: r.volume || u.volume, total: u.total * f, skenario: u.skenario * f};
  });
}});
const MODE = {'': ['Usulan', 'Seluruh nilai yang diusulkan.'], skenario: ['Skenario', 'Bagian usulan yang masuk skenario, sesuai kolom Skenario (%).'], optimasi: ['Optimasi', 'Usulan dikurangi skenario, yaitu nilai yang belum masuk skenario.']};
const mode = () => MODE[dash.params().nilai] ? dash.params().nilai || '' : '';
const isi = (r, m) => m === 'skenario' ? r.skenario : m === 'optimasi' ? r.total - r.skenario : r.total;
dash.calc('dasar', {title: 'Usulan sesuai filter', description: 'Baris usulan setelah filter jenis, lokasi, prioritas dan verifikasi.', inputs: ['usulan'], fn: (usulan) => {
  const p = dash.params();
  return usulan.filter((r) => ['jenis', 'ulp', 'prioritas', 'verifikasi'].every((k) => !p[k] || r[k] === p[k]));
}});
dash.calc('terpilih', {title: 'Usulan sesuai pilihan nilai', description: 'Baris sesuai filter dengan nilai usulan, skenario atau optimasi. Pada skenario dan optimasi, baris bernilai nol tidak ikut.', inputs: ['dasar'], fn: (rows) => {
  const m = mode();
  return rows.map((r) => ({...r, nilai: isi(r, m)})).filter((r) => !m || r.nilai > 0);
}});
dash.calc('ringkas', {title: 'Ringkasan', description: 'Jumlah dan nilai sesuai filter dan pilihan nilai.', inputs: ['dasar', 'terpilih'], fn: (semuaBaris, rows) => {
  const s = (x, f, k) => x.filter(f).reduce((a, r) => a + r[k], 0), ya = () => true;
  const jumlah = semuaBaris.length, lengkap = semuaBaris.filter((r) => r.status === 'Lengkap').length, total = s(semuaBaris, ya, 'total'), skenario = s(semuaBaris, ya, 'skenario');
  return [{jumlah, total, ao: s(rows, (r) => r.jenis === 'AO', 'nilai'), ai: s(rows, (r) => r.jenis === 'AI', 'nilai'),
    n_ao: rows.filter((r) => r.jenis === 'AO').length, n_ai: rows.filter((r) => r.jenis === 'AI').length,
    skenario, optimasi: total - skenario, p1: s(rows, (r) => r.prioritas === 'P1', 'nilai'), belum: jumlah - lengkap, persen_lengkap: jumlah ? lengkap / jumlah * 100 : 0}];
}});
dash.calc('per_ulp', {title: 'Usulan per lokasi', description: 'Nilai usulan AO dan AI di UP3 Jayapura dan setiap ULP. Lokasi lain muncul hanya bila ada usulannya.', inputs: ['terpilih'], fn: (rows) => {
  const p = dash.params(), nama = (r) => r.ulp || 'Lokasi belum diisi';
  const daftar = ['UP3 Jayapura', 'ULP Jayapura', 'ULP Abepura', 'ULP Sentani', 'ULP Arso', 'ULP Genyem', 'ULP Sarmi'];
  rows.forEach((r) => { if (!daftar.includes(nama(r))) daftar.push(nama(r)); });
  return daftar.filter((u) => !p.ulp || u === p.ulp).map((u) => {
    const x = rows.filter((r) => nama(r) === u), s = (j) => x.filter((r) => r.jenis === j).reduce((a, r) => a + r.nilai, 0);
    return {ulp: u, ao: s('AO'), ai: s('AI'), total: s('AO') + s('AI'), n_ao: x.filter((r) => r.jenis === 'AO').length, jumlah: x.length};
  });
}});
dash.calc('pagu_up3', {title: 'Pagu UP3 Jayapura', description: 'Pagu AO dan AI untuk seluruh UP3 Jayapura, dari tab Pagu 2027.', inputs: ['pagu'], fn: (pagu) => pagu.filter((g) => g.unit === 'UP3 Jayapura')});
dash.calc('per_kategori', {title: 'Usulan per kategori', description: 'Nilai dan jumlah usulan per kategori pekerjaan.', inputs: ['terpilih'], fn: (rows) => {
  const m = new Map();
  rows.forEach((r) => { const k = r.kategori || 'Kategori belum diisi', c = m.get(k) || {kategori: k, jenis: r.jenis, total: 0, jumlah: 0}; c.total += r.nilai; c.jumlah++; m.set(k, c); });
  return [...m.values()].sort((a, b) => b.total - a.total);
}});
dash.calc('per_bulan', {title: 'Prognosa bayar per bulan', description: 'Penjumlahan prognosa bayar semua usulan sesuai filter.', inputs: ['dasar'], fn: (rows) =>
  ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'].map((bulan, i) => {
    const k = 'm' + String(i + 1).padStart(2, '0'), s = (j) => rows.filter((r) => r.jenis === j).reduce((a, r) => a + r[k], 0);
    return {bulan, ao: s('AO'), ai: s('AI'), total: s('AO') + s('AI')};
  })});
dash.calc('per_prioritas', {title: 'Usulan per prioritas', description: 'Nilai dan jumlah usulan per prioritas.', inputs: ['terpilih'], fn: (rows) =>
  ['P1', 'P2', 'P3', ''].map((p) => { const x = rows.filter((r) => (r.prioritas || '') === p); return {prioritas: p || 'Belum diisi', total: x.reduce((a, r) => a + r.nilai, 0), jumlah: x.length}; }).filter((r) => r.prioritas !== 'Belum diisi' || r.jumlah)});
dash.calc('per_verifikasi', {title: 'Usulan per status verifikasi', description: 'Nilai dan jumlah usulan per status verifikasi UIW.', inputs: ['terpilih'], fn: (rows) =>
  ['Belum Diverifikasi', 'Sesuai', 'Perlu Konfirmasi UP3', 'Revisi', 'Tidak Disetujui'].map((s) => { const x = rows.filter((r) => r.verifikasi === s); return {verifikasi: s, total: x.reduce((a, r) => a + r.nilai, 0), jumlah: x.length}; })});

dash.calc('baseline_semua', {title: 'Baseline dan realisasi per tahun', description: 'Isi tab Baseline Realisasi, urut jenis lalu tahun.', inputs: ['baseline'], fn: (rows) =>
  rows.map((r) => ({...r, kunci: r.jenis + r.tahun, persen: r.baseline && r.realisasi ? r.realisasi / r.baseline * 100 : null})).sort((a, b) => b.jenis.localeCompare(a.jenis) || a.tahun - b.tahun)});
for (const [nama, j] of [['baseline_ao', 'AO'], ['baseline_ai', 'AI']])
  dash.calc(nama, {title: `Baseline ${j} dan rencana 2027`, description: `Baseline dan realisasi ${j} per tahun, ditambah pagu, usulan dan skenario 2027 tanpa filter.`, inputs: ['baseline_semua', 'usulan', 'pagu'], fn: (bl, usulan, pagu) => {
    const g = pagu.find((x) => x.unit === 'UP3 Jayapura') || {}, u = usulan.filter((r) => r.jenis === j), s = (k) => u.reduce((a, r) => a + r[k], 0), awal = j === 'AO' ? 'baseline' : 'penetapan';
    return [...bl.filter((r) => r.jenis === j).flatMap((r) => [{label: `${r.tahun} ${awal}`, nilai: r.baseline, dasar: true}, {label: `${r.tahun} realisasi`, nilai: r.realisasi, dasar: false}]),
      {label: '2027 pagu', nilai: j === 'AO' ? g.pagu_ao || 0 : g.pagu_ai || 0, dasar: true}, {label: '2027 usulan', nilai: s('total'), dasar: false}, {label: '2027 skenario', nilai: s('skenario'), dasar: false}];
  }});

const id = (n, d = 0) => new Intl.NumberFormat('id-ID', {maximumFractionDigits: d}).format(n);
const rp = (n) => { const a = Math.abs(n); return a >= 1e12 ? 'Rp' + id(n / 1e12, 2) + ' triliun' : a >= 1e9 ? 'Rp' + id(n / 1e9, 2) + ' miliar' : a >= 1e6 ? 'Rp' + id(n / 1e6, 1) + ' juta' : 'Rp' + id(n); };
const rs = (n) => n === 0 ? '0' : rp(n).replace('Rp', '').replace(' triliun', ' T').replace(' miliar', ' M').replace(' juta', ' jt');
const AO = dash.colors[0], AI = dash.colors[1], ABU = 'var(--cds-chart-muted, #8a8a85)';
for (let i = 1; i < 7; i++) dash.draw('mode-' + i, (el) => { el.textContent = MODE[mode()][0]; });
dash.draw('arti', (el) => { el.textContent = MODE[mode()][1]; });

for (const [name, key, f] of [['jml','jumlah',id],['tot','total',rp],['blm','belum',id],['ao','ao',rp],['ai','ai',rp],['n-ao','n_ao',id],['n-ai','n_ai',id],['sk','skenario',rp],['op','optimasi',rp],['p1','p1',rp],['lk','persen_lengkap',(x) => id(x) + '%']])
  dash.draw(name, (el) => { const r = dash.data('ringkas'); el.textContent = r.status === 'ok' && r.data[0] ? f(r.data[0][key]) : '—'; });
for (const [n, c] of [['w-ao', AO], ['w-ao2', AO], ['w-ai', AI], ['w-ai2', AI], ['w-ao3', AO], ['w-ai3', AI], ['w-bl1', ABU], ['w-bl2', ABU]]) dash.draw(n, (el) => { el.style.background = c; });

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
    const show = (e) => { t.textContent = text; t.style.display = 'block'; const b = el.getBoundingClientRect(), z = b.width / el.offsetWidth || 1, x = (e.clientX - b.left) / z, y = (e.clientY - b.top) / z;
      t.style.left = Math.max(0, Math.min(x + 12, el.clientWidth - t.offsetWidth)) + 'px'; t.style.top = Math.max(0, y - t.offsetHeight - 10) + 'px'; };
    node.addEventListener('pointermove', show); node.addEventListener('pointerdown', show); node.addEventListener('pointerleave', () => { t.style.display = 'none'; });
  }};
}
function batang(el, rows, max, make) {
  const t = tip(el);
  rows.forEach((r) => {
    const m = make(r), row = document.createElement('div'), a = document.createElement('span'), tr = document.createElement('div'), b = document.createElement('span');
    row.className = 'ub-r'; tr.className = 'ub-t'; a.textContent = m.label; b.textContent = m.teks || rs(m.nilai);
    let x = 0;
    m.seg.forEach(([v, c]) => { if (v > 0) { const i = document.createElement('i'); i.style.cssText = `left:${x / max * 100}%;width:${v / max * 100}%`; i.style.background = c; tr.append(i); x += v; } });
    row.append(a, tr, b); el.append(row); t.on(row, m.tip);
  });
}
const kosong = (rows) => !rows.some((r) => r.jumlah);
const tanpa = 'Tidak ada data untuk pilihan ini.';

dash.draw('g-ulp', (el) => {
  const rows = siap(el, 'per_ulp'); if (!rows) return;
  if (kosong(rows)) return pesan(el, tanpa);
  batang(el, rows, Math.max(1, ...rows.map((r) => r.total)), (r) => ({label: r.ulp, nilai: r.total, seg: [[r.ao, AO], [r.ai, AI]],
    tip: `${r.ulp}, ${id(r.jumlah)} pekerjaan\nAO ${rp(r.ao)} (${id(r.n_ao)})\nAI ${rp(r.ai)} (${id(r.jumlah - r.n_ao)})`}));
});
for (const [d, k] of [['pagu-ao', 'pagu_ao'], ['pagu-ai', 'pagu_ai']])
  dash.draw(d, (el) => { const g = dash.data('pagu_up3'); el.textContent = g.status !== 'ok' ? '—' : g.data[0] && g.data[0][k] ? rp(g.data[0][k]) : 'belum diisi'; });
dash.draw('g-kat', (el) => {
  const rows = siap(el, 'per_kategori'); if (!rows) return;
  if (kosong(rows)) return pesan(el, tanpa);
  batang(el, rows, Math.max(1, ...rows.map((r) => r.total)), (r) => ({label: r.kategori.replace(' UIW P2B', '').replace('/', '/\u200b'), nilai: r.total, seg: [[r.total, r.jenis === 'AI' ? AI : AO]], tip: `${r.kategori}\n${r.jenis}, ${id(r.jumlah)} usulan\n${rp(r.total)}`}));
});
for (const [d, s, k] of [['g-pri', 'per_prioritas', 'prioritas'], ['g-ver', 'per_verifikasi', 'verifikasi']])
  dash.draw(d, (el) => {
    const rows = siap(el, s); if (!rows) return;
    if (kosong(rows)) return pesan(el, tanpa);
    batang(el, rows, Math.max(1, ...rows.map((r) => r.total)), (r) => ({label: `${r[k]} (${id(r.jumlah)})`, nilai: r.total, seg: [[r.total, ABU]], tip: `${r[k]}\n${id(r.jumlah)} usulan\n${rp(r.total)}`}));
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

for (const [d, k, warna] of [['g-blao', 'baseline_ao', AO], ['g-blai', 'baseline_ai', AI]])
  dash.draw(d, (el) => {
    const rows = siap(el, k); if (!rows) return;
    batang(el, rows, Math.max(1, ...rows.map((r) => r.nilai)), (r) => ({label: r.label, nilai: r.nilai, teks: r.nilai ? '' : 'belum diisi', seg: [[r.nilai, r.dasar ? ABU : warna]], tip: `${r.label}\n${r.nilai ? rp(r.nilai) : 'Belum diisi'}`}));
  });
dash.draw('t-bl', (el) => {
  el.replaceChildren();
  const b = dash.data('baseline_semua'); if (b.status !== 'ok') return;
  if (!b.data.length) { const c = el.insertRow().insertCell(); c.colSpan = 7; c.textContent = 'Tab Baseline Realisasi masih kosong.'; return; }
  b.data.forEach((r) => {
    const tr = el.insertRow(); tr.dataset.key = r.kunci;
    [r.tahun, r.jenis, r.baseline ? id(r.baseline) : 'belum diisi', r.terkontrak ? id(r.terkontrak) : '–', r.realisasi ? id(r.realisasi) : 'belum diisi', r.persen === null ? '–' : id(r.persen, 1) + '%', r.keterangan].forEach((v, i) => { const c = tr.insertCell(); c.textContent = v; if (i > 1 && i < 6) c.className = v === 'belum diisi' ? 'n w' : 'n'; });
  });
});
for (const [d, k, satuan] of [['s-usulan', 'usulan', 'pekerjaan'], ['s-pagu', 'pagu', 'unit'], ['s-baseline', 'baseline', 'baris']])
  dash.draw(d, (el) => { const r = dash.data(k); el.textContent = r.status === 'ok' ? `${id(r.data.length)} ${satuan}` : r.status === 'error' ? 'gagal dimuat' : 'sedang dimuat'; });

for (const [n, f] of [['pu-n', (r) => id(new Set(r.map((x) => x.no)).size)], ['pu-k', (r) => id(r.length)], ['pu-tot', (r) => rp(r.reduce((a, x) => a + x.total, 0))], ['pu-sk', (r) => rp(r.reduce((a, x) => a + x.skenario, 0))], ['pu-op', (r) => rp(r.reduce((a, x) => a + x.total - x.skenario, 0))],
  ['pu-ps', (r) => { const t = dash.data('usulan').data.reduce((a, x) => a + x.total, 0); return t ? id(r.reduce((a, x) => a + x.total, 0) / t * 100, 1) + '%' : '—'; }]])
  dash.draw(n, (el) => { const r = dash.data('program_utama'); el.textContent = r.status === 'ok' ? f(r.data) : '—'; });
dash.draw('g-pu', (el) => {
  const rows = siap(el, 'program_utama'); if (!rows) return;
  if (!rows.length) return pesan(el, 'Belum ada program utama.');
  batang(el, rows, Math.max(1, ...rows.map((r) => r.total)), (r) => ({label: `${r.no}. ${r.pekerjaan.split(/\s*–\s/)[0]}`, nilai: r.total, seg: [[r.skenario, AI], [r.total - r.skenario, ABU]], tip: `${r.pekerjaan}\nUsulan ${rp(r.total)}\nSkenario ${rp(r.skenario)}\nOptimasi ${rp(r.total - r.skenario)}`}));
});
for (const [n, c] of [['w-pu1', AI], ['w-pu2', ABU]]) dash.draw(n, (el) => { el.style.background = c; });
dash.draw('t-pu', (el) => {
  const r = dash.data('program_utama'); el.replaceChildren();
  if (r.status !== 'ok' || !r.data.length) { const c = el.insertRow().insertCell(); c.colSpan = 9; c.textContent = r.status === 'error' ? 'Tab Program Utama gagal dimuat.' : r.status === 'ok' ? 'Belum ada program utama.' : 'Sedang dimuat…'; return; }
  r.data.forEach((x) => {
    const tr = el.insertRow(), vol = x.hilang ? '–' : x.volume !== x.volUsulan ? `${id(x.volume, 2)} dari ${id(x.volUsulan, 2)} ${x.satuan}` : `${id(x.volume, 2)} ${x.satuan}`;
    [x.no, x.id, x.pekerjaan, x.ulp, vol, x.prioritas, id(x.total), id(x.skenario)].forEach((v, i) => { const c = tr.insertCell(); c.textContent = v; if (i > 5) c.className = 'n'; if (x.hilang && i === 2) c.className = 'w'; });
    const c = tr.insertCell();
    if (!x.lokal) { c.textContent = x.keterangan; return; }
    const s = document.createElement('span'), b = document.createElement('button'); s.className = 'w'; s.textContent = 'Belum di template '; b.type = 'button'; b.className = 'ub-btn'; b.textContent = 'Hapus'; b.setAttribute('aria-label', `Hapus ${x.id} dari program utama`);
    b.addEventListener('click', () => { programLokal = programLokal.filter((y) => y.id !== x.id); simpanProgram(); dash.gambarUlang(); });
    c.append(s, b);
  });
});
dash.draw('pilih-pu', (el) => {
  const p = dash.data('program_utama'), sudah = new Set(p.data.map((r) => r.id));
  const daftar = p.status === 'ok' ? dash.data('usulan').data.filter((r) => r.id && !sudah.has(r.id)) : [], tanda = daftar.map((r) => r.id + r.pekerjaan).join('|');
  if (el.dataset.tanda === tanda) return;
  const lama = el.value; el.dataset.tanda = tanda;
  el.replaceChildren(new Option('Pilih pekerjaan', ''), ...daftar.map((r) => new Option(`${r.id} · ${r.pekerjaan}`, r.id)));
  if (daftar.some((r) => r.id === lama)) el.value = lama;
});
dash.draw('salin-pu', (el) => { const p = dash.data('program_utama'); el.firstElementChild.hidden = !p.data.some((r) => r.lokal); });

let cari = '';
const cocok = () => dash.data('terpilih').data.filter((r) => !cari || [r.id, r.pekerjaan, r.lokasi, r.ulp, r.prk].join(' ').toLowerCase().includes(cari)).slice().sort((a, b) => b.nilai - a.nilai);
const BATAS = 200;
dash.draw('tampil', (el) => { if (dash.data('terpilih').status !== 'ok') { el.textContent = '—'; return; } const n = cocok().length; el.textContent = n > BATAS ? `${BATAS} dari ${id(n)}` : id(n); });
dash.draw('tabel', (el) => {
  el.replaceChildren();
  if (dash.data('terpilih').status !== 'ok') return;
  const rows = cocok();
  if (!rows.length) { const c = el.insertRow().insertCell(); c.colSpan = 9; c.textContent = 'Tidak ada pekerjaan yang cocok.'; return; }
  rows.slice(0, BATAS).forEach((r) => {
    const tr = el.insertRow(); tr.dataset.key = String(r.baris);
    [r.id, r.jenis, r.ulp, r.pekerjaan, r.kategori, r.prioritas, id(r.nilai), r.verifikasi, r.kurang].forEach((v, i) => { const c = tr.insertCell(); c.textContent = v; if (i === 6) c.className = 'n'; if (i === 8) c.className = 'w'; });
  });
});
const root = document.querySelector('div.ub');
const semua = (s, f) => root && root.querySelectorAll(s).forEach(f);
for (const k of ['jenis', 'ulp', 'prioritas', 'verifikasi']) semua('#f-' + k, (el) => el.addEventListener('change', () => dash.setParams({[k]: el.value})));
semua('[data-nilai]', (b) => b.addEventListener('click', () => dash.setParams({nilai: b.dataset.nilai})));
semua('#reset', (b) => b.addEventListener('click', () => dash.setParams({jenis: '', ulp: '', prioritas: '', verifikasi: ''})));
semua('#muat, #tarik-sheet', (b) => b.addEventListener('click', () => dash.semua ? dash.semua() : ['usulan', 'pagu', 'baseline'].forEach((k) => dash.refresh(k))));
let skala = 100;
const tombolZoom = [...document.querySelectorAll('[data-zoom]')];
function zoom(n) {
  skala = Math.min(200, Math.max(50, n || 100));
  const isiHalaman = root && (root.closest('main') || root);
  if (isiHalaman) isiHalaman.style.zoom = skala === 100 ? '' : skala / 100;
  tombolZoom.forEach((b) => { const d = +b.dataset.zoom; if (d) b.disabled = d < 0 ? skala <= 50 : skala >= 200; else { b.textContent = skala + '%'; b.setAttribute('aria-label', `Ukuran ${skala}%, tekan untuk mengembalikan ke 100%`); } });
  try { localStorage.setItem('zoom-dashboard', skala); } catch (e) { /* penyimpanan tidak tersedia */ }
}
tombolZoom.forEach((b) => b.addEventListener('click', () => { zoom(+b.dataset.zoom ? skala + +b.dataset.zoom : 100); dash.draw('g-bulan'); }));
try { zoom(+localStorage.getItem('zoom-dashboard') || 100); } catch (e) { zoom(100); }
let menu = 'usulan';
function tampil() {
  const u = dash.data('usulan'), nol = u.status === 'ok' && !u.data.length, di = menu === 'usulan';
  semua('#kosong', (e) => { e.hidden = !di || !nol; });
  semua('#gagal', (e) => { e.hidden = !di || u.status !== 'error'; });
  semua('#isi', (e) => { e.hidden = !di || nol || u.status === 'error'; });
  semua('#baseline', (e) => { e.hidden = menu !== 'baseline'; });
  semua('#program', (e) => { e.hidden = menu !== 'program'; });
  semua('#tarik', (e) => { e.hidden = menu !== 'tarik'; });
  semua('[data-menu]', (b) => b.setAttribute('aria-selected', String(b.dataset.menu === menu)));
}
semua('[data-menu]', (b) => b.addEventListener('click', () => {
  menu = b.dataset.menu; tampil();
  semua(menu === 'usulan' ? '#isi [data-draw]' : `#${menu} [data-draw]`, (e) => dash.draw(e.dataset.draw));
}));
semua('#kembali', (b) => b.addEventListener('click', () => dash.semua ? dash.semua() : ['usulan', 'pagu', 'baseline'].forEach((k) => dash.refresh(k))));
if (dash.pakaiBerkas) {
  semua('#c-berkas', (e) => { e.hidden = false; });
  semua('#berkas', (i) => i.addEventListener('change', async () => {
    const f = i.files[0]; if (!f) return;
    const h = document.getElementById('hasil'); h.textContent = 'Membaca berkas…';
    try { await dash.pakaiBerkas(f); const n = dash.data('usulan').data.length; h.textContent = `Berhasil. ${id(n)} pekerjaan dibaca dari ${f.name}. Buka menu Usulan 2027 untuk melihatnya.`; }
    catch (e) { h.textContent = e.message; }
    i.value = '';
  }));
}
semua('#f-program', (f) => {
  const pilih = document.getElementById('pu-id'), vol = document.getElementById('pu-vol'), h = document.getElementById('hasil-pu');
  const usul = () => dash.data('usulan').data.find((r) => r.id === pilih.value);
  pilih.addEventListener('change', () => { const u = usul(); vol.value = ''; h.textContent = u ? `Volume usulan ${id(u.volume, 2)} ${u.satuan}, nilai ${rp(u.total)}. Kosongkan volume untuk memakai semuanya.` : ''; });
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const u = usul(), v = Number(vol.value.trim().replace(',', '.'));
    if (!u) { h.textContent = 'Pilih pekerjaan dulu.'; return; }
    if (vol.value.trim() && !(v > 0 && v <= u.volume)) { h.textContent = `Isi volume dengan angka di atas 0 sampai ${id(u.volume, 2)}.`; return; }
    programLokal = [...programLokal.filter((x) => x.id !== u.id), {id: u.id, volume: v || 0}]; simpanProgram();
    vol.value = ''; dash.gambarUlang(); pilih.value = '';
    h.textContent = `${u.id} ditambahkan di perangkat ini. Agar terlihat semua orang, tekan Salin untuk template, lalu tempel di baris kosong pertama tab Program Utama.`;
  });
  document.getElementById('salin').addEventListener('click', async () => {
    const x = dash.data('program_utama').data.filter((r) => r.lokal), t = x.map((r) => [r.no, r.id, r.volume !== r.volUsulan ? String(r.volume).replace('.', ',') : ''].join('\t')).join('\n');
    try { await navigator.clipboard.writeText(t); h.textContent = `${id(x.length)} baris disalin. Buka tab Program Utama, klik kolom No di baris kosong pertama, lalu tekan Ctrl+V.`; }
    catch (e) { h.textContent = 'Tidak bisa menyalin otomatis. Isi ID Usulan ini di tab Program Utama: ' + x.map((r) => r.id).join(', '); }
  });
});
if (dash.link) {
  const URL_SHEET = 'https://docs.google.com/spreadsheets/d/';
  const SALAH = {bentuk: 'Alamat ini bukan link Google Sheet. Salin dari Google Sheet lewat Bagikan > Salin link.', sudah: 'Link ini sudah ditambahkan.', kosong: 'Sheet terbaca, tetapi tidak ada usulan UP3 Jayapura di dalamnya.',
    akses: 'Sheet ini tidak dapat dibaca karena aksesnya dibatasi. Buka template, tab Data Link, lalu ganti link di sel B2 dengan link ini dan tekan Izinkan akses di sel B4. Link lama di B2 tidak dipakai lagi.', susunan: 'Susunan sheet ini tidak dikenali. Diperlukan tab Usulan AI atau Usulan AO dengan judul kolom di baris 3.'};
  const jamWit = (t) => new Intl.DateTimeFormat('id-ID', {timeZone: 'Asia/Jayapura', hour: '2-digit', minute: '2-digit'}).format(t);
  dash.draw('daftar-link', (el) => {
    el.replaceChildren();
    dash.data('usulan'); // menghitung ulang jumlah baris baru dan berubah
    dash.link().forEach((s) => {
      const li = document.createElement('li'), kiri = document.createElement('div'), a = document.createElement('a'), ket = document.createElement('small');
      a.href = URL_SHEET + s.sheet + '/edit' + (s.tetap ? '#gid=202712' : ''); a.target = '_blank'; a.rel = 'noopener';
      a.textContent = s.tetap ? 'Tab Data Link di template' : 'Google Sheet …' + s.sheet.slice(-6);
      ket.textContent = s.ada ? `${id(s.ai)} AI dan ${id(s.ao)} AO dibaca pukul ${jamWit(s.jam)} WIT. ${s.baru || s.berubah ? `${id(s.berubah)} usulan diperbarui, ${id(s.baru)} ditambahkan.` : 'Sama dengan template.'}${s.galat ? ' Pembaruan terakhir gagal.' : ''}`
        : !s.galat ? 'Sedang dibaca…' : s.tetap ? 'Belum tersambung. Buka tab ini, klik sel B4, lalu tekan Izinkan akses.' : SALAH[s.galat] || SALAH.akses;
      if (s.galat) ket.className = 'w';
      kiri.append(a, ket); li.append(kiri);
      if (!s.tetap) { const b = document.createElement('button'); b.type = 'button'; b.className = 'ub-btn'; b.textContent = 'Hapus'; b.setAttribute('aria-label', 'Hapus link ' + a.textContent); b.addEventListener('click', () => dash.hapusLink(s.sheet)); li.append(b); }
      el.append(li);
    });
  });
  semua('#f-link', (f) => f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const i = document.getElementById('link'), h = document.getElementById('hasil-link'), b = f.querySelector('button');
    h.textContent = 'Membaca link…'; b.disabled = true;
    try { const [ai, ao] = await dash.tambahLink(i.value); h.textContent = `Berhasil. ${id(ai)} usulan AI dan ${id(ao)} usulan AO dibaca.`; i.value = ''; }
    catch (x) { h.textContent = SALAH[x.message] || SALAH.akses; }
    b.disabled = false;
  }));
}
semua('#cari', (i) => i.addEventListener('input', () => { cari = i.value.trim().toLowerCase(); dash.draw('tabel'); dash.draw('tampil'); }));
dash.onData(() => {
  const p = dash.params(), berkas = dash.berkas ? dash.berkas() : '';
  tampil();
  if (dash.waktu) semua('#waktu', (e) => {
    const w = dash.waktu(), jam = w.jam && new Intl.DateTimeFormat('id-ID', {timeZone: 'Asia/Jayapura', hour: '2-digit', minute: '2-digit'}).format(w.jam);
    e.hidden = !jam || !!berkas; e.classList.toggle('w', w.gagal);
    e.textContent = !jam ? '' : w.gagal ? `Pembaruan terakhir gagal. Data yang tampil diambil pukul ${jam} WIT.` : `Terakhir diperbarui pukul ${jam} WIT. Diperbarui otomatis setiap ${w.menit} menit.`;
  });
  semua('#dari-berkas', (e) => { e.hidden = !berkas; });
  semua('#nama-berkas', (e) => { e.textContent = berkas; });
  semua('[data-nilai]', (b) => b.setAttribute('aria-pressed', String(b.dataset.nilai === mode())));
  for (const k of ['jenis', 'ulp', 'prioritas', 'verifikasi']) semua('#f-' + k, (e) => { if (document.activeElement !== e) e.value = p[k] || ''; });
});
dash.mulai();
})();
