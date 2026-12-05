# Studio Produksi Video & Film AI All-in-One (Lokal)

Aplikasi **Studio Produksi Video & Film AI berbasis lokal (local-first)** yang dirancang super mudah dipakai untuk pemula, konten kreator, hingga agensi jasa produksi video. Semua proyek, karakter, identitas merek, dan hasil video `.mp4` tersimpan langsung di hard disk komputer Anda.

---

## 4 Mode Studio Utama

1. **Mode Studio Podcast Video (Siap Audio NotebookLM!)**
   - Cukup unggah 1 file audio podcast (`.mp3` / `.wav`, termasuk hasil **NotebookLM** atau Zoom), atau tulis naskah percakapan 2 orang.
   - Pemisahan otomatis Pembicara 1 & Pembicara 2, **Pindah Kamera Otomatis** (*Close-up* Pembicara 1, *Close-up* Pembicara 2, dan *Wide Shot* keduanya), serta subtitle dua warna otomatis.
2. **Mode Presenter & Bisnis (Ala HeyGen)**
   - Unggah gambar slide presentasi, pilih karakter presenter, dan pilih tata letak instan (*Bagi Dua Kiri-Kanan*, *Lingkaran Pojok ala Loom*, atau *Layar Penuh*).
3. **Mode Film & Animasi AI (Storyboard Sinematik)**
   - Kunci konsistensi karakter utama (*Character Sheet*), susun kartu adegan cerita, pilih gaya visual (*Animasi 3D ala Pixar*, *Anime*, *Sinematik Realistis*, *Dokumenter*), dan preset kamera (*Zoom Pelan*, *Geser Kiri-Kanan*, *Dramatis*).
4. **Mode Potong Klip Viral (Auto-Clipper 9:16)**
   - Ubah video panjang 16:9 menjadi format vertikal **9:16** untuk TikTok, Reels, dan YouTube Shorts dengan fokus wajah pembicara (*Smart Crop*) + subtitle karaoke warna-warni.

## Fitur Kelas Komersial
- **Identitas Merek (Brand Kit):** Logo/watermark (atur posisi & transparansi), warna khas merek, font favorit, serta video **Intro & Outro** otomatis.
- **Peningkat Kualitas Audio Otomatis:** Volume dialog dirapikan otomatis dan volume musik latar otomatis mengecil saat ada yang berbicara (*auto-ducking*).
- **4 Template Siap Pakai:** *Template Podcast Meja Kayu*, *Template Berita & Presenter*, *Template Cerita Animasi*, dan *Template Konten TikTok & Reels*.
- **Sakelar Mode Pro:** Buka tampilan *Timeline Multi-Track* (Latar Studio, Karakter 1, Karakter 2, Audio Dialog, Musik Latar, Subtitle) kapan saja.

---

## Cara Menjalankan (Sekali Klik)

Pastikan komputer Anda sudah terpasang **Python 3.9+** dan **Node.js 18+**.

- **Mac / Linux:**
  ```bash
  chmod +x mulai_studio.sh
  ./mulai_studio.sh
  ```
- **Windows:**
  Klik dua kali file **`MULAI_STUDIO.bat`**.

Browser akan otomatis terbuka ke **http://localhost:3000** dan semua hasil video tersimpan di folder `workspace/projects/<id-proyek>/renders/`.

---

## Cara Menyambungkan Mesin AI Lanjutan (Upgrade Kualitas)

Secara bawaan, Studio langsung bisa menghasilkan video MP4 tanpa GPU berat. Jika Anda memiliki GPU atau langganan API, buka menu **Pengaturan AI** di aplikasi (atau edit file `.env`):

1. **Suara & Kloning Suara (`TTS_PROVIDER`):**
   - `edge_tts` *(bawaan gratis)*: Suara bahasa Indonesia & Inggris natural.
   - `coqui_xtts`: Jalankan server lokal Coqui XTTS-v2, lalu isi `COQUI_XTTS_URL=http://127.0.0.1:8020`.
   - `elevenlabs`: Isi `ELEVENLABS_API_KEY` Anda.
2. **Transkrip & Pemisah Pembicara Podcast Akurasi Tinggi:**
   - Pasang opsional `pip install faster-whisper pyannote.audio` di `backend/.venv`.
   - Set `DIARIZATION_PROVIDER=pyannote` dan isi `HUGGINGFACE_TOKEN`.
3. **Lip-Sync Realistis (`LIPSYNC_PROVIDER`):**
   - Pilih `musetalk`, `liveportrait`, `sadtalker`, atau `comfyui` lalu arahkan `LIPSYNC_API_URL` ke server lokal Anda (default `http://127.0.0.1:8188`).
4. **Pembuat Adegan Film AI (`VIDEO_GEN_PROVIDER`):**
   - Pilih `comfyui` (isi `COMFYUI_API_URL`), atau API `kling`, `runway`, `luma` beserta kunci API-nya.
