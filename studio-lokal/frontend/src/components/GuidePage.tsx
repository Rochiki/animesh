"use client";

import { useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Film,
  Mic,
  Presentation,
  Rocket,
  Scissors,
  Wrench,
  FolderOpen,
  Info,
} from "lucide-react";
import { useStudioStore } from "@/store/studioStore";

type SectionId = "mulai" | "podcast" | "presenter" | "film" | "klip" | "pendukung" | "hasil" | "masalah" | "batasan";

const SECTIONS: { id: SectionId; label: string; icon: React.ReactNode }[] = [
  { id: "mulai", label: "Mulai Cepat", icon: <Rocket className="w-4 h-4" /> },
  { id: "podcast", label: "Mode Podcast", icon: <Mic className="w-4 h-4" /> },
  { id: "presenter", label: "Mode Presenter", icon: <Presentation className="w-4 h-4" /> },
  { id: "film", label: "Mode Film & Animasi", icon: <Film className="w-4 h-4" /> },
  { id: "klip", label: "Mode Klip Viral", icon: <Scissors className="w-4 h-4" /> },
  { id: "pendukung", label: "Merek, Karakter & AI", icon: <BookOpen className="w-4 h-4" /> },
  { id: "hasil", label: "Di Mana Hasil Video?", icon: <FolderOpen className="w-4 h-4" /> },
  { id: "masalah", label: "Kalau Ada Masalah", icon: <Wrench className="w-4 h-4" /> },
  { id: "batasan", label: "Yang Perlu Diketahui", icon: <Info className="w-4 h-4" /> },
];

function Steps({ items }: { items: React.ReactNode[] }) {
  return (
    <ol className="space-y-2.5">
      {items.map((it, i) => (
        <li key={i} className="flex gap-3">
          <span className="flex-none w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-bold flex items-center justify-center mt-0.5">
            {i + 1}
          </span>
          <span className="text-slate-200 leading-relaxed">{it}</span>
        </li>
      ))}
    </ol>
  );
}

function Tip({ children, kind = "tip" }: { children: React.ReactNode; kind?: "tip" | "warn" }) {
  const warn = kind === "warn";
  return (
    <div
      className={`flex gap-3 rounded-xl border p-3.5 text-sm leading-relaxed ${
        warn
          ? "bg-amber-500/10 border-amber-500/40 text-amber-100"
          : "bg-emerald-500/10 border-emerald-500/30 text-emerald-100"
      }`}
    >
      {warn ? (
        <AlertTriangle className="w-4 h-4 flex-none mt-0.5 text-amber-300" />
      ) : (
        <CheckCircle2 className="w-4 h-4 flex-none mt-0.5 text-emerald-300" />
      )}
      <div>{children}</div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-studio-border bg-studio-surface p-6 space-y-4">
      <h2 className="text-xl font-bold text-white">{title}</h2>
      {children}
    </section>
  );
}

function Problem({ q, a }: { q: string; a: React.ReactNode }) {
  return (
    <details className="group rounded-xl border border-studio-border bg-studio-bg/60 open:border-indigo-500/50">
      <summary className="cursor-pointer list-none px-4 py-3 font-semibold text-white flex items-center justify-between gap-3">
        {q}
        <span className="text-slate-400 group-open:rotate-90 transition-transform">›</span>
      </summary>
      <div className="px-4 pb-4 text-sm text-slate-300 leading-relaxed space-y-2">{a}</div>
    </details>
  );
}

const B = ({ children }: { children: React.ReactNode }) => (
  <strong className="text-white">{children}</strong>
);

export function GuidePage() {
  const { setActivePage } = useStudioStore();
  const [sec, setSec] = useState<SectionId>("mulai");

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-6 space-y-2">
        <h1 className="text-3xl font-extrabold tracking-tight text-white">Panduan Penggunaan</h1>
        <p className="text-slate-300">
          Panduan langkah demi langkah untuk pemula. Pilih topik di sebelah kiri.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6">
        <nav className="lg:sticky lg:top-24 self-start rounded-2xl border border-studio-border bg-studio-surface p-2 flex lg:flex-col gap-1 overflow-x-auto">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSec(s.id)}
              className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium text-left whitespace-nowrap transition-all ${
                sec === s.id
                  ? "bg-indigo-600 text-white shadow"
                  : "text-slate-300 hover:text-white hover:bg-studio-card"
              }`}
            >
              {s.icon}
              {s.label}
            </button>
          ))}
        </nav>

        <div className="space-y-5 min-w-0">
          {sec === "mulai" && (
            <>
              <Card title="Membuat video pertama Anda dalam 5 langkah">
                <Steps
                  items={[
                    <>
                      Buka <B>Beranda</B>, lalu klik salah satu dari 4 kartu mode (Podcast, Presenter, Film, atau Klip Viral).
                      Proyek baru langsung dibuat dan Anda dibawa ke langkah <B>2. Masukkan Bahan</B>.
                    </>,
                    <>
                      Isi bahan sesuai mode (audio, naskah, slide, atau video). Tiap mode dijelaskan di menu di kiri.
                    </>,
                    <>
                      Buka <B>3. Tampilan &amp; Merek</B>: pilih identitas merek, nyalakan subtitle, perapi suara, dan musik latar bila perlu.
                    </>,
                    <>
                      Buka <B>4. Pratinjau &amp; Buat Video</B>, lihat dulu pratinjaunya, lalu klik <B>Buat Video Sekarang</B>. Tunggu
                      sampai bilah kemajuan penuh.
                    </>,
                    <>
                      Setelah selesai, putar videonya di halaman yang sama atau klik <B>Buka Folder Hasil</B> untuk mengambil file MP4.
                    </>,
                  ]}
                />
                <Tip>
                  Klik <B>Simpan Proyek</B> di kanan atas sebelum menutup aplikasi. Proyek bisa dibuka lagi dari Beranda.
                </Tip>
                <Tip>
                  Punya rapat atau tenggat? Mulai dengan <B>Template Siap Pakai</B> di Beranda: pengaturan dasarnya sudah terisi,
                  Anda tinggal mengganti isinya.
                </Tip>
              </Card>

              <Card title="Arti 4 langkah di bagian atas">
                <div className="grid sm:grid-cols-2 gap-3 text-sm text-slate-300">
                  <div className="rounded-xl bg-studio-bg/60 border border-studio-border p-3.5">
                    <B>1. Mode &amp; Pengaturan</B>
                    <br />
                    Nama proyek, ukuran layar (16:9 YouTube, 9:16 TikTok/Reels, 1:1 Instagram), dan kualitas (1080p atau 4K).
                  </div>
                  <div className="rounded-xl bg-studio-bg/60 border border-studio-border p-3.5">
                    <B>2. Masukkan Bahan</B>
                    <br />
                    Audio, naskah, slide, atau video sumber. Isinya berbeda untuk tiap mode.
                  </div>
                  <div className="rounded-xl bg-studio-bg/60 border border-studio-border p-3.5">
                    <B>3. Tampilan &amp; Merek</B>
                    <br />
                    Logo, warna, subtitle, perapi suara, dan musik latar.
                  </div>
                  <div className="rounded-xl bg-studio-bg/60 border border-studio-border p-3.5">
                    <B>4. Pratinjau &amp; Buat Video</B>
                    <br />
                    Cek hasil sementara, lalu buat video MP4 final.
                  </div>
                </div>
              </Card>
            </>
          )}

          {sec === "podcast" && (
            <Card title="Mode Studio Podcast Video">
              <p className="text-slate-300">
                Cocok untuk mengubah rekaman obrolan 2 orang menjadi video podcast. Kamera berpindah otomatis antara
                Pembicara 1, Pembicara 2, dan tampilan berdua.
              </p>
              <h3 className="font-semibold text-white">Cara A: Punya file audio (termasuk hasil NotebookLM)</h3>
              <Steps
                items={[
                  <>Di langkah 2, klik kotak unggah dan pilih 1 file <B>.mp3 atau .wav</B>. Sistem otomatis menganalisis dan membagi dua pembicara.</>,
                  <>Pilih <B>Pembawa Acara 1 (Kiri)</B> dan <B>Pembawa Acara 2 (Kanan)</B> dari karakter yang tersedia.</>,
                  <>Periksa daftar ucapan yang muncul. Perbaiki teks yang salah dan pastikan tiap baris diberi pembicara yang benar.</>,
                  <>Lanjut ke langkah 3 dan 4, lalu buat video.</>,
                ]}
              />
              <h3 className="font-semibold text-white pt-2">Cara B: Belum punya audio, hanya naskah</h3>
              <Steps
                items={[
                  <>Di bagian naskah, tulis ucapan tiap pembicara baris demi baris. Tiap baris memilih <B>Pembicara 1</B> atau <B>Pembicara 2</B>.</>,
                  <>Pilih suara untuk tiap pembicara, lalu klik tombol pratinjau suara untuk mencobanya.</>,
                  <>Buat suara dari naskah, lalu lanjut ke langkah 3 dan 4.</>,
                ]}
              />
              <Tip kind="warn">
                Suara dari naskah memakai Edge-TTS yang <B>membutuhkan internet</B>. Tanpa internet, aplikasi tetap membuat video,
                tetapi suaranya berupa nada pengganti, bukan ucapan. Lihat bagian &ldquo;Kalau Ada Masalah&rdquo;.
              </Tip>
              <Tip>
                Subtitle dua warna: warna Pembicara 1 dan 2 berbeda, sehingga penonton mudah mengikuti siapa yang berbicara.
              </Tip>
            </Card>
          )}

          {sec === "presenter" && (
            <Card title="Mode Presenter & Bisnis (ala HeyGen)">
              <p className="text-slate-300">
                Cocok untuk materi pelatihan, laporan, dan video iklan: gambar slide ditampilkan bersama presenter yang
                membacakan penjelasan Anda.
              </p>
              <Steps
                items={[
                  <>Di langkah 2, pilih <B>Pembawa Acara / Presenter</B> dan <B>Tata Letak</B>: Bagi Dua Kiri-Kanan, Lingkaran di Pojok (ala Loom), atau Layar Penuh.</>,
                  <>Pada <B>Daftar Slide &amp; Penjelasan</B>, unggah satu gambar untuk tiap slide (PNG/JPG). Jika slide Anda dari PowerPoint, simpan dulu tiap slide sebagai gambar.</>,
                  <>Tulis penjelasan yang akan dibacakan presenter di kolom teks tiap slide.</>,
                  <>Lanjut ke langkah 3 dan 4, lalu buat video.</>,
                ]}
              />
              <Tip>
                Tulis penjelasan dengan kalimat pendek (1&ndash;2 kalimat per slide) supaya subtitle mudah dibaca dan durasi tiap slide pas.
              </Tip>
              <Tip kind="warn">
                Suara membaca naskah juga memakai Edge-TTS yang membutuhkan internet.
              </Tip>
            </Card>
          )}

          {sec === "film" && (
            <Card title="Mode Film & Animasi (Storyboard)">
              <p className="text-slate-300">
                Susun cerita lewat kartu adegan. Tiap adegan punya gambar, narasi, dan gerakan kamera.
              </p>
              <Steps
                items={[
                  <>Pilih <B>Karakter Utama</B> (agar konsisten dari awal sampai akhir) dan <B>Gaya Visual</B>: Animasi 3D ala Pixar, Anime Jepang, Sinematik Realistis, atau Dokumenter.</>,
                  <>Pada <B>Kartu Adegan Visual</B>, klik tambah adegan. Untuk tiap kartu, unggah gambar latar adegan, lalu tulis narasi.</>,
                  <>Pilih gerakan kamera tiap adegan: <B>Zoom Pelan</B>, <B>Geser Kiri-Kanan</B>, <B>Dramatis</B>, atau <B>Diam</B>.</>,
                  <>Lanjut ke langkah 3 dan 4, lalu buat video.</>,
                ]}
              />
              <Tip kind="warn">
                Bawaannya, aplikasi <B>tidak membuat gambar atau video dengan AI</B>. Ia menata gambar yang Anda unggah, menerapkan
                warna sesuai gaya visual, dan menambahkan gerakan kamera. Untuk gambar dihasilkan AI, sambungkan ComfyUI, Kling, Runway, atau
                Luma di menu <B>Pengaturan AI</B> (butuh GPU atau kunci API).
              </Tip>
            </Card>
          )}

          {sec === "klip" && (
            <Card title="Mode Potong Klip Viral (9:16)">
              <p className="text-slate-300">
                Mengubah bagian video panjang menjadi video vertikal untuk TikTok, Reels, dan YouTube Shorts, lengkap dengan
                subtitle berwarna.
              </p>
              <Steps
                items={[
                  <>Di langkah 2, unggah video sumber (<B>.mp4 atau .mov</B>).</>,
                  <>Isi <B>Mulai di Detik ke-</B> (bagian video yang diambil) dan <B>Durasi Klip</B> (misal 20 detik).</>,
                  <>
                    Pilih <B>Fokus Wajah Pembicara</B>: Tengah Layar, Sisi Kiri, atau Sisi Kanan. Pilih sesuai posisi pembicara di video asli.
                  </>,
                  <>Lanjut ke langkah 3 dan 4, lalu buat video.</>,
                ]}
              />
              <Tip>
                Pemotongan mengikuti posisi yang Anda pilih. Aplikasi tidak mengenali wajah sendiri, jadi cocokkan pilihan
                Kiri/Tengah/Kanan dengan tempat pembicara berdiri.
              </Tip>
            </Card>
          )}

          {sec === "pendukung" && (
            <>
              <Card title="Identitas Merek (menu atas)">
                <p className="text-slate-300">
                  Simpan logo, warna, huruf, serta video Intro dan Outro satu kali, lalu pakai di semua video.
                </p>
                <Steps
                  items={[
                    <>Buka menu <B>Identitas Merek</B>, buat identitas baru atau ubah yang bawaan.</>,
                    <>Unggah logo, atur posisi (kiri/kanan, atas/bawah) dan transparansinya.</>,
                    <>Pilih warna dan huruf khas merek. Unggah video Intro/Outro bila ada.</>,
                    <>Di langkah 3 proyek, pilih identitas merek tersebut.</>,
                  ]}
                />
              </Card>
              <Card title="Karakter Saya (menu atas)">
                <p className="text-slate-300">
                  Daftar pembawa acara dan tokoh. Setiap karakter punya gambar dan suara. Anda bisa menambah karakter baru
                  dengan mengunggah gambarnya dan memilih suaranya.
                </p>
                <Tip>
                  Gunakan gambar karakter berlatar transparan (PNG) agar menyatu rapi dengan latar studio.
                </Tip>
              </Card>
              <Card title="Pengaturan AI (menu atas)">
                <p className="text-slate-300">
                  <B>Anda tidak perlu mengubah apa pun</B> untuk mulai membuat video. Menu ini hanya untuk meningkatkan kualitas
                  bila Anda punya GPU atau langganan layanan:
                </p>
                <ul className="list-disc pl-6 space-y-1.5 text-slate-300 text-sm">
                  <li><B>Suara</B>: Edge-TTS (gratis, bawaan), Coqui XTTS (lokal), atau ElevenLabs (kunci API).</li>
                  <li><B>Transkrip &amp; pemisah pembicara</B>: pemisahan bawaan sederhana; versi akurat memerlukan paket tambahan dan token HuggingFace.</li>
                  <li><B>Lip-sync</B>: bawaan hanya menyorot pembicara yang aktif; MuseTalk, LivePortrait, SadTalker, atau ComfyUI membutuhkan server GPU Anda sendiri.</li>
                  <li><B>Pembuat adegan film</B>: ComfyUI, Kling, Runway, atau Luma.</li>
                </ul>
              </Card>
              <Card title="Mode Pro (tombol di kanan atas saat membuka proyek)">
                <p className="text-slate-300">
                  Menampilkan timeline multi-track (latar, karakter, dialog, musik, subtitle) untuk melihat susunan video secara
                  detail. Pemula boleh mengabaikannya.
                </p>
              </Card>
            </>
          )}

          {sec === "hasil" && (
            <Card title="Di mana hasil video disimpan?">
              <p className="text-slate-300">
                Semua tersimpan di komputer Anda, tidak dikirim ke mana pun. Lokasinya:
              </p>
              <pre className="rounded-xl bg-black/50 border border-studio-border p-4 text-sm text-emerald-200 overflow-x-auto">
                workspace/projects/&lt;id-proyek&gt;/renders/
              </pre>
              <Steps
                items={[
                  <>Cara termudah: setelah video selesai, klik <B>Buka Folder Hasil</B> di langkah 4.</>,
                  <>File berformat <B>MP4</B> sehingga bisa langsung diunggah ke YouTube, TikTok, Instagram, atau dikirim lewat WhatsApp.</>,
                  <>Untuk mencadangkan, salin folder <B>workspace</B>. Folder ini berisi semua proyek, karakter, dan hasil video.</>,
                ]}
              />
            </Card>
          )}

          {sec === "masalah" && (
            <Card title="Kalau ada masalah">
              <div className="space-y-2.5">
                <Problem
                  q="Suara video hanya berupa nada atau bunyi, bukan orang berbicara"
                  a={
                    <p>
                      Suara dari naskah memakai layanan Edge-TTS yang membutuhkan internet. Tanpa internet, aplikasi membuat nada
                      pengganti agar video tetap jadi. Sambungkan internet lalu buat ulang videonya, atau unggah file audio
                      rekaman Anda sendiri (khusus mode Podcast).
                    </p>
                  }
                />
                <Problem
                  q="Studio tidak terbuka di http://localhost:3000"
                  a={
                    <>
                      <p>Pastikan jendela hitam (terminal) yang muncul saat menjalankan <B>MULAI_STUDIO.bat</B> / <B>mulai_studio.sh</B> tidak ditutup.</p>
                      <p>Pastikan <B>Python 3.9+</B> dan <B>Node.js 18+</B> sudah terpasang, lalu jalankan ulang. Peluncuran pertama
                      butuh beberapa menit karena memasang komponen.</p>
                      <p>Jika port 3000 atau 8000 dipakai aplikasi lain, tutup aplikasi itu lebih dulu.</p>
                    </>
                  }
                />
                <Problem
                  q="Muncul pesan “Maaf, terjadi kendala saat menyusun video”"
                  a={
                    <>
                      <p>Periksa bahan di langkah 2: pastikan audio, gambar, atau video sudah terunggah dan tiap adegan punya teks.</p>
                      <p>Coba turunkan kualitas dari 4K ke 1080p, lalu buat ulang. Bila masih gagal, lihat pesan merah di jendela
                      terminal dan kirimkan kepada pembuat aplikasi.</p>
                    </>
                  }
                />
                <Problem
                  q="Muncul error “No module named pyaudioop”"
                  a={
                    <p>
                      Terjadi pada Python 3.13 atau lebih baru. Jalankan ulang dari folder aplikasi:
                      <code className="mx-1 px-1.5 py-0.5 rounded bg-black/50 text-emerald-200">backend/.venv/bin/pip install -r backend/requirements.txt</code>
                      (Windows: <code className="px-1.5 py-0.5 rounded bg-black/50 text-emerald-200">backend\.venv\Scripts\pip install -r backend\requirements.txt</code>).
                    </p>
                  }
                />
                <Problem
                  q="Proses pembuatan video lama"
                  a={
                    <p>
                      Wajar: video diproses di komputer Anda, tanpa server. Kualitas 4K dan durasi panjang memakan waktu lebih lama.
                      Pakai <B>1080p</B> untuk hasil cepat, dan jangan menutup jendela terminal selama proses berjalan.
                    </p>
                  }
                />
                <Problem
                  q="Pratinjau di langkah 4 tidak sama persis dengan video akhir"
                  a={
                    <p>
                      Pratinjau hanyalah gambaran tata letak, logo, dan subtitle. Hasil akhir dibuat oleh mesin video di
                      belakang layar sehingga detail seperti gerak kamera dan pindah kamera podcast baru terlihat di file MP4.
                    </p>
                  }
                />
              </div>
            </Card>
          )}

          {sec === "batasan" && (
            <Card title="Yang perlu Anda ketahui (jujur apa adanya)">
              <ul className="space-y-3 text-sm text-slate-300 leading-relaxed">
                <li>
                  <B>Berjalan lokal.</B> Aplikasi harus dijalankan di komputer Anda. Tidak bisa dibuka lewat GitHub Pages.
                </li>
                <li>
                  <B>Karakter belum &ldquo;berbicara&rdquo; secara realistis.</B> Dengan pengaturan bawaan, karakter hanya
                  disorot saat gilirannya bicara. Mulut tidak digerakkan sesuai suara. Untuk lip-sync realistis, sambungkan mesin
                  lanjutan di Pengaturan AI. (Untuk avatar yang mulutnya bergerak langsung di browser, pakai Animesh Studio di
                  halaman utama repo.)
                </li>
                <li>
                  <B>Film bukan video buatan AI.</B> Bawaannya menata gambar yang Anda unggah dengan warna dan gerakan kamera.
                </li>
                <li>
                  <B>Klip Viral tidak mengenali wajah.</B> Pemotongan mengikuti pilihan Tengah/Kiri/Kanan.
                </li>
                <li>
                  <B>Suara dari naskah butuh internet</B> (Edge-TTS). Tanpa internet, suara diganti nada pengganti.
                </li>
                <li>
                  <B>Hak cipta.</B> Pastikan gambar, musik, dan audio yang Anda unggah memang boleh Anda pakai.
                </li>
              </ul>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setActivePage("home")}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition-colors"
                >
                  Kembali ke Beranda &amp; mulai membuat
                </button>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
