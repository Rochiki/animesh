# Animesh Studio

Studio video avatar bicara (ala HeyGen) yang berjalan 100% di browser — tanpa server, tanpa akun.

**Buka aplikasi:** https://rochiki.github.io/animesh/
**Animasi bebas (tekuk pose dengan pin):** https://rochiki.github.io/animesh/animasi.html

## Cara pakai
1. **Avatar** — pilih salah satu dari **10 karakter bawaan** (Safri, Safee, Helen, Vira, Shendi, Romi, Sasha, Feri, Ela, Meena; langsung bisa ngomong, mulutnya mengikuti suara dan posenya berganti-ganti), atau unggah foto wajah menghadap depan. Wajah dideteksi otomatis (atau klik 3 titik: mata kiri, mata kanan, mulut). Opsional: hapus latar foto.
   - **Karakter otomatis sesuai suara:** suara pria → karakter pria, suara wanita → karakter wanita (pilih karakternya di bawah galeri). Audio rekaman/unggahan dideteksi dari nada suara; untuk Teks→Suara dari nama suara perangkat. Satu rekaman berisi dua orang (podcast pria–wanita) juga dikenali: aplikasi memisahkan giliran bicara dari warna suara, lalu karakter berganti otomatis di tiap giliran. Bisa dipaksa per adegan lewat menu "Pembicara".
2. **Naskah & Suara** — tulis naskah per adegan. Suara dari Teks→Suara perangkat, atau rekam/unggah suara sendiri per adegan.
3. **Tampilan** — ukuran video (16:9, 9:16, 1:1), posisi avatar, latar, judul, subtitle otomatis.
4. **Export** — video MP4/WebM terunduh otomatis.

## Keterbatasan
- Karakter bawaan berupa gambar ilustrasi (6 pose × 3 bentuk mulut) dari repo `rochiki/ocioci`; belum berkedip dan tidak bisa diubah ekspresinya selain pose.
- Gerak wajah berupa warping 2D (mulut, kedip, gerak kepala), bukan wajah AI fotorealistis.
- Suara Teks→Suara bawaan browser tidak bisa direkam ke video secara andal. Untuk video bersuara, rekam atau unggah audio per adegan.
- Deteksi wajah & hapus latar memakai MediaPipe (model diunduh dari Google saat pertama dipakai).
- Foto dan audio tidak dikirim ke mana pun dan tidak tersimpan; naskah & pengaturan disimpan di browser.

## Studio Video AI Lokal (`studio-lokal/`)
Aplikasi studio produksi video lengkap (Podcast, Presenter, Film & Animasi, Klip Viral 9:16) dengan backend Python + frontend Next.js. **Berjalan di komputer sendiri, bukan di GitHub Pages.** Lihat [`studio-lokal/README.md`](studio-lokal/README.md): jalankan `MULAI_STUDIO.bat` (Windows) atau `./mulai_studio.sh` (Mac/Linux). Butuh Python 3.9+ dan Node.js 18+ (ffmpeg sudah termasuk otomatis). Di dalam aplikasi ada menu **Panduan** berisi petunjuk langkah demi langkah.
