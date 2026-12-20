# SKILL: Stylized 3D NPR Explainer Engine — v2 (FINAL LOCKED)

> **Portabel & Agnostik Tool:** Standar produksi tunggal untuk video pendek vertikal **9:16 (1080×1920, 30 fps)** bergaya **stylized 3D NPR (Non-Photorealistic Rendering)** dengan alur **Audio-First (ElevenLabs + `faster-whisper`)**, **Three.js + Playwright (headless Chromium/SwiftShader)**, dan **FFmpeg**. Dirancang untuk **GitHub Codespaces (CPU)** via **Termux** — berjalan baik **dengan Claude Code maupun tanpa AI**, serta mudah dipindahkan antar akun GitHub.

---

## 0. Sepuluh Aturan Keras (Wajib Dibaca Pertama)

Jangan pernah melanggar 10 hukum ini di episode mana pun:

1. **Audio-First:** File `voice.mp3` (ElevenLabs) yang sudah dirapikan adalah *single source of truth*. Semua *shot*, animasi, SFX, dan subtitle mengikuti *timestamp* **nomor frame bulat (`Math.round(waktu * 30)`)**.
2. **Frame-Locked Chunked Render:** Render wajib dipisah per sesi/shot (`clips/shot_XX.mp4`), mendukung *resumeable frames* (*skip if exists*), dan dijalankan di dalam **`tmux`**. Audio master baru digabung **satu kali di akhir**.
3. **Color Space NPR Terkunci:** Pakai `THREE.NoToneMapping` + `renderer.outputColorSpace = THREE.SRGBColorSpace`, dan **setiap `CanvasTexture`** (wajah, papan skor, tekstur beton/rumput) **wajib** diberi `texture.colorSpace = THREE.SRGBColorSpace`.
4. **Anti Shadow Flickering:** Kunci *shadow camera frustum* serapat mungkin (`2048×2048`, `PCFSoftShadowMap`, `bias = -0.0005`, `normalBias = 0.03`). Jangan mengubah *frustum* bayangan secara dinamis tiap frame.
5. **Anti Ruangan Kosong (3-Layer World Dressing):** Setiap *shot* wajib memiliki lapisan **Foreground** (pembingkai tipis), **Midground** (subjek + properti pendukung realistis), dan **Background/Horizon** (bukit/kota/pohon/awan + `THREE.Fog`).
6. **LOD Hemat CPU:** Objek jauh (**Background/Horizon**) wajib `castShadow = false`, geometri *low-poly* sederhana, dan tanpa *outline* tebal.
7. **Anti Objek "Tempelan" (Spatial Logic):** Aset darat (ekskavator, truk, pekerja) **dilarang keras** berdiri di atas air — wajib di `LAND`/`ROAD`/`COFFERDAM`, atau diletakkan di atas **tongkang kerja (`barge`) / `trestle`**. Wajib pakai *helper* `snapToSurface()` + *contact shadow/AO*.
8. **Aturan Emas Air NPR:** **Haram** memakai gelombang `sin(x+t)` satu arah, tepi kotak kaku, garis/tabung biru polos, atau *outline* hitam pada air. Wajib 3–4 arah gelombang silang + *fog blend* / *shoreline foam* putih + *UV-scrolling ribbon* untuk arus berbelok.
9. **Dual-Layer Subtitle Tanpa Tabrakan:** Subtitle kata-per-kata (tengah-bawah) dan label konteks (atas/bawah) wajib berada di **zona Y terpisah**, *color-coded* semantik, dan **dilarang memotong kata di tengah (*no orphan wrap*)**.
10. **Wajib Preview + `qc_grid.png` Sebelum Final:** Render final `1080×1920` hanya boleh dijalankan setelah `qc_grid.png` (12 cuplikan *frame*) lulus cek visual, logika penempatan, dan *frame drift* `< 0.05 detik`.

---

## 1. Arsitektur Repositori Portabel

Pisahkan **Core Engine (universal, 85% sama di semua video)** dari **Modular Topic Kits** agar bisa dipakai untuk topik apa pun (stadion, bandara di laut, bendungan, jembatan, terowongan, dll.):

```text
video-engine/
├── SKILL.md                  # File standar ini (v2 Final Locked)
├── setup.sh                  # Instal otomatis (Node, Playwright, faster-whisper, FFmpeg)
├── render.sh                 # Pipeline 1 perintah (--draft | --final | --shot N)
├── engine/
│   ├── core/                 # Shader NPR, outline, kamera, lighting, easing, color space
│   ├── helpers/              # snapToSurface.js, checkPlacement.js, nprWater.js, subtitles.js
│   ├── characters/           # Host rig + CanvasTexture ekspresi wajah + instanced crowd
│   ├── vfx/                  # Hujan, genangan, sinar matahari, retakan, debu, camera shake
│   └── kits/                 # Modular environment kits (bangun bertahap per proyek)
│       ├── kit_urban.js          # Stadion, gedung, jalan, mobil, rumah, pohon, awan
│       ├── kit_water_coastal.js  # Laut, pulau reklamasi, bendungan, spillway, barge, dredger
│       └── kit_cutaway_earth.js  # Irisan tanah, batu uruk, beton bawah tanah, pipa, terowongan
├── assets/
│   ├── fonts/                # Sans-serif tebal (Montserrat ExtraBold / Poppins Black)
│   ├── sfx/                  # 10–15 SFX lokal (.wav): whoosh, pop, click, thud, crack, rain
│   ├── ambience/             # Loop angin, hujan lembut, keramaian jauh
│   └── bgm/                  # Musik instrumental bebas hak cipta
├── projects/<judul>/
│   ├── voice.mp3             # Audio final dari ElevenLabs (sudah dirapikan)
│   ├── script.txt            # Naskah asli (sumber kebenaran ejaan subtitle)
│   ├── words.json            # Output timestamp faster-whisper (sudah dikoreksi)
│   ├── timeline.json         # Peta shot, frame mulai/akhir, kamera, aksi, trigger kata, SFX
│   ├── scenes/               # Kode/konfigurasi per shot
│   ├── clips/                # Klip per sesi (shot_01.mp4, ...) [diabaikan Git]
│   ├── frames/               # Frame PNG sementara (resumeable) [diabaikan Git]
│   ├── qc_grid.png           # Contact sheet 4×3 untuk cek cepat dari Termux
│   └── output/final.mp4      # Hasil akhir [diabaikan Git]
└── .gitignore                # Abaikan node_modules/, frames/, clips/, *.mp4
```

**Prinsip Pengembangan Bertahap:** Bangun *kit* sesuai kebutuhan video (1 video = 1–2 aset/kit baru). Setelah 4–5 video, repositori ini menjadi pustaka studio 3D pribadi yang siap pakai lintas akun GitHub.

---

## 2. Alur Audio-First (ElevenLabs → `faster-whisper` → Timeline)

1. **Finalisasi `voice.mp3` di paling awal:** Rapikan jeda napas dan potongan kalimat **sebelum** menjalankan Whisper. Perubahan audio setelah render akan menggeser seluruh *timestamp*.
2. **Ekstrak *word timestamps*:** Jalankan **`faster-whisper`** lokal di CPU (model **`small`**, bahasa `id`, `word_timestamps=True`) pada `voice.mp3` → simpan ke `words.json`.
3. **Forced Cleanup Ejaan:** Gunakan `script.txt` asli sebagai sumber kebenaran ejaan untuk memperbaiki istilah teknis/nama asing yang salah dengar oleh Whisper (misal `"kanti lever"` → `"kantilever"`).
4. **Kompilasi `timeline.json`:** Setiap *shot* dipetakan ke **trigger kata/kalimat** dan langsung dikonversi ke **nomor frame bulat (`Math.round(time * 30)`)** agar bebas *frame drift*.
5. **Kontinuitas Antar Sesi:** Jika dua *shot* memakai transisi menyambung (*sweep/match-cut*), koordinat kamera akhir `shot_N` harus **persis sama** dengan koordinat kamera awal `shot_N+1`.

---

## 3. Art Direction, Lighting & Texture Quality

- **Palet Warna 60–30–10:**
  - **60% Latar:** Warna pastel/desaturasi rendah agar tidak bersaing dengan subjek.
  - **30% Struktur Utama:** Warna netral hangat/dingin (beton, baja, tanah, kayu).
  - **10% Aksen Fokus:** Warna jenuh tinggi *khusus* untuk objek yang dibahas, panah gaya, kabel, atau label peringatan.
- **Tekstur Halus NPR (Anti Plastik Polos):** Beri *CanvasTexture* tipis (*subtle noise, speckle beton, garis aspal, grain rumput*) supaya permukaan terasa seperti ilustrasi arsitektur berkualitas tinggi.
- **Lighting & Bayangan:**
  - `THREE.HemisphereLight` kebiruan untuk bayangan hidup (tidak pernah hitam pekat).
  - `DirectionalLight` utama dengan `shadow.mapSize = 2048×2048`, `PCFSoftShadowMap`, `bias = -0.0005`, `normalBias = 0.03`, *frustum* dikunci rapat di area aksi.
  - **Rim Light tipis** di belakang karakter utama & tepi struktur *hero* agar siluet selalu tajam terpisah dari latar.
- **Atmospheric Fog:** Tambahkan `THREE.Fog(skyColor, near, far)` tipis agar cakrawala menyatu lembut.

---

## 4. Sistem Outline, Shader Toon & Color Space

```js
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping; // jaga warna NPR tetap punchy
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

// Wajib untuk setiap CanvasTexture (wajah, teks, beton, rumput):
canvasTex.colorSpace = THREE.SRGBColorSpace;
```

- **Cel Shading:** `THREE.MeshToonMaterial` + *3-band gradient map* (`THREE.NearestFilter`, `generateMipmaps = false`).
- **Outline Konsisten:**
  - Gunakan **Inverted Hull** (`THREE.BackSide` + *averaged/smoothed normals*) untuk karakter, properti bulat, dan objek melengkung.
  - Untuk bangunan/struktur kotak 90° bersudut tajam, gunakan **smoothed normal hull** atau **edge detection (normal + depth pass)** yang diuji kecepatannya di *vertical slice* 15 detik pertama.
  - **Pengecualian:** Jangan beri *outline* hitam pada permukaan air, asap, hujan, kaca transparan, dan objek jauh yang kabur oleh `Fog`.

---

## 5. Resep Khusus Stylized NPR Water Shader

Dilarang menggunakan gelombang sinus 1 arah, bidang persegi terpotong di udara, atau tabung biru polos. Gunakan standar ini di `engine/helpers/nprWater.js`:

- **Anti "Ulat Bergelinding":** Minimal **3–4 lapis gelombang silang (*cross-directional* / Gerstner sederhana)** dengan frekuensi dan kecepatan berbeda + riak *noise* halus. Segmen mesh area dekat kamera `80×80` s/d `128×128`.
- **Anti "Ujung Air Kotak":**
  - *Laut terbuka:* Perluas bidang air melewati `camera.far` agar menyatu mulus ke `THREE.Fog` warna cakrawala.
  - *Tepi daratan/bendungan:* Gunakan gradasi warna dangkal → dalam (toska → biru dalam) + **garis busa putih (*shoreline foam*)** otomatis tepat di perpotongan dengan batu/beton.
- **Anti "Coretan Spidol" (Aliran Berbelok / *Spillway*):**
  - Gunakan **ribbon mesh mengikuti `CatmullRomCurve3`** dengan **shader UV-scrolling** (garis arus & buih putih halus yang bergerak dan **memudar transparan di tepi kiri/kanan**).
  - Tambahkan partikel cipratan putih (`InstancedMesh`/sprite) di titik air menghantam dinding atau keluar pintu air.
- **Outline Air:** **Nonaktifkan Inverted Hull hitam** pada air — gunakan busa putih sebagai penegas tepi.

---

## 6. Logika Ruang, 3-Layer World & Placement Matrix

### A. 3-Layer World Dressing (Wajib Setiap Shot)
- **Foreground (10–20% tepi layar):** Pembingkai tipis dekat kamera (pagar, ujung pohon, batu, burung, debu/hujan).
- **Midground (Hero Zone):** Subjek utama + properti pendukung kontekstual (*crane*, rambu, pagar pengaman, jalan inspeksi, dermaga, kontainer, dll.).
- **Background/Horizon (`castShadow = false`):** Bukits/gunung bertingkat, garis pantai, siluet kota/gedung, pohon, awan *parallax*, kendaraan kecil.

### B. Placement Matrix (Cegah Objek "Tempelan")

| Tipe Aset | Zona Permukaan Valid | Jika Bekerja di Atas Air |
| :--- | :--- | :--- |
| Ekskavator, buldoser, truk dump, karakter pekerja | `LAND_DRY`, `ROAD`, `EMBANKMENT/COFFERDAM` | **Wajib** di atas **`barge/pontoon`** atau **`trestle/staging deck`** |
| Kapal keruk (*dredger*), perahu, pelampung | `WATER_DEEP`, `WATER_SHALLOW` | — |
| Gedung, *crane*, rambu proyek | Fondasi beton / tanah datar terpadatkan | **Wajib** punya tiang pancang menembus ke bawah air |

- **Auto-Grounding:** Gunakan *helper* **`snapToSurface(obj, surfaceMesh)`** berbasis `Box3.min.y` + tambahkan **soft contact shadow/AO** tepat di titik pijak.
- **Scale Anchor:** Selalu sertakan pembanding ukuran realistis (manusia ~1,7 m, mobil ~4,5 m, truk ~8 m, pohon ~6–12 m).

---

## 7. Karakter, Ekspresi Wajah, Infografis & VFX

- **Karakter *Host* Ekspresif:** Siluet ikonik (helm/aksesori khas, anggota tubuh *stick/stylized*) dengan **`CanvasTexture` wajah 2D yang bisa berganti ekspresi** (`happy`, `confused`, `frustrated`, `shocked`, `sad`, `blink`) dipicu dari `timeline.json`.
- **Kerumunan Hidup (`InstancedMesh`):** Variasi warna baju & rambut + gerak mikro acak `sin(time + id)` agar tidak terlihat seperti patung diam.
- **Infografis 3D/2D Diegetik:** Garis pandang (*sightline rays*), panah gaya tekan/tarik berkode warna, garis ukur merah, kabel putus-putus berkedip, dan papan data/angka besar.
- **Modul VFX (`engine/vfx/`):** Hujan miring + cipratan/genangan, sorot sinar matahari tembus atap, retakan + serpihan beton + *puff* debu kartun + *camera shake* singkat tepat di *frame* tumbukan.

---

## 8. Animasi, Kamera 9:16 & Dual-Layer Subtitles

- **Easing Wajib (Anti Robotik):** Dilarang gerak linear pada kamera/objek utama. Gunakan `easeOutCubic` (masuk), `easeOutBack` tipis (pop-in 5–8%), `easeInOutQuint` (kamera *sweep*), serta *anticipation* (0,10–0,18 detik) dan *secondary motion*.
- **Kamera & Ritme:** `FOV 35°–45°`, `near >= 0.5`, `far <= 300`. Ubah sudut kamera/zoom/elemen visual setiap **1,5–2,5 detik**.
- **Safe Zone Platform (9:16):**
  - Atas `0%–15%`: Label konteks kecil / judul topik.
  - Tengah `38%–68%`: Titik fokus utama & subtitle kata-per-kata.
  - Kanan `88%–100%` & Bawah `75%–100%`: Kosong dari teks/objek krusial (area UI Shorts/Reels/TikTok).
- **Dual-Layer Subtitle (Strict Anti-Overlap):**
  1. **Word-by-Word Pop (tengah-bawah):** Font sans-serif tebal, *outline* hitam tebal, animasi *scale* halus (`115% → 100%`), **no mid-word wrap** (*auto-shrink* jika kata `> 12–14` karakter agar tidak ada huruf yatim di baris kedua).
     - **Color-coding semantik:** Putih = narasi biasa · **Kuning** = konsep kunci · **Merah** = masalah/bahaya · **Hijau** = solusi/hasil · **Sian** = istilah teknis.
  2. **Context Callout Label (zona atas terpisah):** Frasa pendek (2–3 kata) penguat konsep, tidak pernah menimpa kepala karakter atau subtitle utama.
- **Watermark Bersih:** Taruh tipis di sudut *safe zone* (opasitas 40–60%), hindari menempel teks brand di properti 3D yang rawan terpotong kamera.

---

## 9. Audio 4-Lapis & Mastering (`-14 LUFS`)

1. **VO (`voice.mp3` ElevenLabs):** `-14` s/d `-16 LUFS`, *high-pass filter* `80 Hz`, kompresi ringan.
2. **Ambience (`assets/ambience/`):** Angin/hujan lembut/suasana lokasi di `-26` s/d `-30 dB`.
3. **Foley/SFX (`assets/sfx/`):** *Whoosh*, *pop*, *click*, *crack*, *thud* di `-10` s/d `-18 dB` di bawah VO, tepat di *frame* kejadian (*frame-accurate*).
4. **BGM (`assets/bgm/`):** Instrumental ringan di `-22` s/d `-26 dB` di bawah VO dengan **sidechain ducking** saat narator bicara.

---

## 10. Mode Render, `tmux` & Perintah Final Mastering

- **Mode Draft (`--draft`):** `540×960`, `15 fps`, bayangan sederhana → selesai cepat untuk cek *timing*, *framing*, *outline*, air, dan logika penempatan.
- **Mode Final (`--final`):** `1080×1920`, `30 fps`, *resumeable frames*, render per *shot* (`clips/shot_XX.mp4`).
- **Uji 1 Shot (`--shot N`):** Render ulang 1 sesi bermasalah saja lalu gabung ulang tanpa menyentuh klip lain.
- **Selalu jalankan di dalam `tmux`:** Agar aman saat layar HP mati atau koneksi Termux terputus.

**Otomatisasi `qc_grid.png` (12-frame contact sheet dari FFmpeg):**
```bash
ffmpeg -y -i output/draft_concat.mp4 \
  -vf "fps=12/$(ffprobe -v error -show_entries format=duration -of csv=p=0 output/draft_concat.mp4),scale=360:-1,tile=4x3" \
  -frames:v 1 projects/<judul>/qc_grid.png
```

**Mastering Final (setelah `clips/` digabung + cek *frame drift* `< 0.05 detik`):**
```bash
ffmpeg -y -i output/video_concat.mp4 -i audio/mix_audio.wav \
  -vf "ass=audio/captions_word.ass,ass=audio/labels_context.ass" \
  -af "loudnorm=I=-14:TP=-1.0:LRA=11" \
  -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p \
  -movflags +faststart -c:a aac -b:a 192k output/final.mp4
```

---

## 11. Checklist Final Cut & Logika QC (Sebelum Upload)

- [ ] **3 detik pertama** langsung menyajikan *hook* visual dan audio yang kuat.
- [ ] **Selisih durasi video vs `voice.mp3` `< 0.05 detik`** (tidak ada *frame drift* / desync).
- [ ] **Lolos cek `qc_grid.png`:** Tidak ada objek melayang, tidak ada alat darat di atas air tanpa *barge/trestle*, skala manusiawi logis.
- [ ] **3 lapisan ruang terisi:** Foreground, Midground kaya properti, Background/Horizon hidup tanpa kekosongan hampa.
- [ ] **Air bersih (jika ada):** Tidak kotak, tidak seperti "ulat bergelinding", arus berbelok mulus tanpa *outline* hitam.
- [ ] **Bebas *shadow flickering*, *z-fighting*, dan *outline* putus-putus.**
- [ ] **Dual-layer subtitle rapi:** Tidak ada tabrakan teks, tidak ada kata pecah di tengah (*orphan wrap*), sesuai *safe zone*.
- [ ] **Audio 4-lapis seimbang** di `-14 LUFS`, *true peak* `<= -1.0 dBTP`, tanpa *clipping*.
- [ ] **File final siap upload** (`H.264`, `yuv420p`, `+faststart`, `1080×1920`, `30 fps`).
