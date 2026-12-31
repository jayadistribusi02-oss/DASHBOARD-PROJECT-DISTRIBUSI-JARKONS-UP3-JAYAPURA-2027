// Google Sheet yang dibaca dashboard. Ganti ID bila memakai salinan lain.
window.KONFIG = {
  spreadsheetId: '1_5AnRwGUPoTBWYupisnStklH7-ubIlcFTKwwVwONJIM',
  tab: 'Data Dashboard',
  rentang: {usulan: 'A1:AK1001', pagu: 'AM1:AO11', baseline: 'AQ1:AV21', program: ['Program Utama', 'A1:D201']},
  // Tab di template yang mengambil data dari link sumber dengan IMPORTRANGE.
  dataLink: {tab: 'Data Link', unit: 'UP3 Jayapura', ai: 'A8:AO1010', ao: 'AQ8:BZ1010'},
  menit: 5, // jarak pembaruan otomatis selama dashboard terbuka
};
