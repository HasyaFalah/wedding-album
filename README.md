# Wedding Album (GitHub Pages + Google Drive)

Tamu memotret atau memilih foto dari ponsel, foto langsung muncul di galeri semua tamu. Tampilan di-hosting di **GitHub Pages**, penyimpanan foto memakai **Google Drive** Anda lewat **Google Apps Script**. Tanpa server dan tanpa database.

```
Tamu (GitHub Pages)  <-->  Google Apps Script (Web App)  <-->  Folder Google Drive
 index.html, config.js        apps-script/Code.gs
```

## Struktur

```
index.html           Struktur halaman
style.css            Tampilan (emas, coklat susu, putih, burgundy)
app.js               Logika galeri, unggah, dan lightbox
config.js            Nama mempelai, tanggal, pesan, dan URL backend
apps-script/Code.gs  Backend yang ditempel ke Google Apps Script
.nojekyll            Agar GitHub Pages menyajikan file apa adanya
```

## 1. Pasang backend di Google Apps Script

1. Buka https://script.google.com, klik **New project**.
2. Hapus isi default, lalu tempel seluruh isi `apps-script/Code.gs`.
3. Klik ikon **+** di samping **Services**, pilih **Drive API** (v3), klik **Add**.
4. Buka **Project Settings > Script properties > Add script property**:
   nama `ADMIN_KEY`, nilai kata sandi rahasia pilihan Anda (untuk menghapus foto).
5. Pilih fungsi `setup` di toolbar lalu klik **Run**. Setujui izin akses Drive. Folder **Wedding Album** akan dibuat di Drive Anda.
6. Klik **Deploy > New deployment**, ikon roda gigi > **Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
   
   Klik **Deploy**, lalu salin **Web app URL** (berakhiran `/exec`).

Setiap kali Anda mengubah `Code.gs`, buat deployment versi baru (**Deploy > Manage deployments > Edit > New version**). URL tetap sama.

## 2. Isi konfigurasi

Buka `config.js`, tempel URL tadi ke `apiUrl`, lalu ubah nama, tanggal, dan pesan.

URL Web App memang terlihat publik di kode situs. Itu normal, karena hanya bisa mengunggah dan melihat foto. Kunci admin tidak ada di repository.

## 3. Deploy ke GitHub Pages

1. Buat repository baru di GitHub, lalu unggah semua file di folder ini (kecuali boleh melewatkan `apps-script/` jika tidak ingin menyimpannya).
2. Buka **Settings > Pages**.
3. Source: **Deploy from a branch**, Branch: **main**, folder **/ (root)**, klik **Save**.
4. Tunggu 1 sampai 2 menit. Alamatnya: `https://USERNAME.github.io/NAMA-REPO/`.
5. Buat QR code dari alamat itu dan cetak untuk meja tamu. GitHub Pages sudah memakai https, jadi kamera ponsel bisa dipakai.

## Mengelola foto

- Semua foto ada di folder **Wedding Album** di Google Drive Anda, dan bisa diunduh sekaligus dari sana.
- Untuk menghapus dari album: buka `https://alamat-anda/?admin=ADMIN_KEY`, klik foto, lalu **Hapus foto**. Foto dipindah ke Trash Drive.

## Batas dan catatan

- Apps Script punya kuota harian dan hanya melayani sekitar 30 permintaan bersamaan. Galeri diperbarui tiap 15 detik (ubah `pollSeconds`) dan daftar foto di-cache beberapa detik, jadi cukup untuk acara ratusan tamu. Untuk ribuan tamu aktif bersamaan, naikkan `pollSeconds`.
- Unggahan pertama tiap foto terasa beberapa detik lebih lambat dibanding server biasa, karena melewati Apps Script.
- Foto dibatasi 8 MB (otomatis dikecilkan ke sisi terpanjang 1600 px sebelum diunggah).
- Foto diberi akses "siapa pun dengan link" agar bisa tampil di galeri. Jika akun Google Anda adalah Google Workspace dengan sharing eksternal dimatikan oleh admin, gunakan akun Gmail pribadi.
- Siapa pun yang tahu URL Web App bisa mengunggah. Bagikan alamat album hanya lewat QR code di acara.
