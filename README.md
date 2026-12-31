# Dashboard Project Distribusi 2027 UP3 Jayapura

Dashboard usulan anggaran operasi (AO) dan investasi (AI) distribusi tahun 2027. Data dibaca langsung dari Google Sheet setiap kali halaman dibuka.

## Isi repositori

| Berkas | Isi |
|---|---|
| `index.html`, `style.css` | Halaman dan tampilan |
| `app.js` | Hitungan, grafik, filter dan tabel |
| `data.js` | Pembacaan Google Sheet |
| `berkas.js` | Pembacaan berkas template .xlsx |
| `assets/` | Logo |
| `tautan.js` | Penggabungan data dari link |
| `config.js` | ID Google Sheet dan rentang data |

## Menayangkan di GitHub Pages

1. Buka **Settings > Pages** pada repositori.
2. Pada **Source**, pilih **Deploy from a branch**, lalu `main` dan `/ (root)`.
3. Simpan. Alamat halaman muncul di menu yang sama setelah beberapa menit.

## Akses Google Sheet

Halaman ini hanya bisa membaca Google Sheet yang dibagikan sebagai **Siapa saja yang memiliki link: Pelihat**. Dengan setelan itu, siapa pun yang tahu alamat Sheet dapat membaca seluruh isinya, termasuk harga dan pagu. ID Sheet tertulis di `config.js`, jadi pada repositori publik alamat itu terbuka untuk umum.

## Memperbarui data

1. Isi tab **Harga Satuan** dan **Pagu 2027**.
2. Isi satu baris per pekerjaan pada tab **Usulan**. Kolom abu-abu terhitung otomatis.
3. Tekan **Muat ulang data** pada dashboard.

Jangan mengubah nama atau susunan tab **Data Dashboard**.

## Menu

- **Usulan 2027**: pilih Usulan, Skenario, atau Optimasi (usulan dikurangi skenario).
- **Program utama**: pekerjaan pilihan dari tab **Program Utama** di template (No, ID Usulan, Volume Program). Nama dan nilai diambil dari tab Usulan. Tambahan lewat form tersimpan di peramban sampai disalin ke template.
- **Baseline realisasi**: baseline dan realisasi AO dan AI sejak 2024, dari tab **Baseline Realisasi**.
- Selama dashboard terbuka, data diambil ulang setiap 5 menit. Ubah lewat `menit` di `config.js`.
- **Tarik data > Dari link Google Sheet**: menggabungkan usulan UP3 Jayapura dari sheet lain yang punya tab Usulan AI dan Usulan AO. Sheet yang aksesnya dibatasi dibaca lewat tab **Data Link** di template: link di sel B2, izin sekali di sel B4. ID yang sama diperbarui, ID baru ditambahkan, dan tidak ada yang dihapus.
- **Tarik data**: tarik ulang dari Google Sheet, atau baca berkas template .xlsx. Berkas hanya dibaca di peramban dan tidak mengubah Google Sheet.

## Memakai Google Sheet lain

Buat salinan Google Sheet lewat **File > Buat salinan**, lalu ganti `spreadsheetId` di `config.js` dan tautan tombol di `index.html`. Jangan memakai unduhan XLSX, karena rumus tab Data Dashboard dan dropdown bertingkat dibuat untuk Google Sheet.
