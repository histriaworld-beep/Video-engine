#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# setup.sh — Instalasi otomatis Stylized 3D NPR Video Engine (Codespaces CPU)
# Jalankan sekali di Codespace baru: bash setup.sh
# ==============================================================================

echo "==> [1/5] Membuat struktur folder video-engine..."
mkdir -p \
  engine/core \
  engine/helpers \
  engine/characters \
  engine/vfx \
  engine/kits \
  assets/fonts \
  assets/sfx \
  assets/ambience \
  assets/bgm \
  projects

if [ ! -f .gitignore ]; then
  cat << 'EOF' > .gitignore
node_modules/
.venv/
__pycache__/
*.pyc
projects/*/frames/
projects/*/clips/
projects/*/output/*.mp4
projects/*/audio/temp/
projects/*/qc_grid.png
EOF
  echo "    .gitignore dibuat."
fi

echo "==> [2/5] Memasang dependensi sistem (ffmpeg, tmux, jq, bc)..."
if command -v apt-get >/dev/null 2>&1; then
  sudo apt-get update -qq
  sudo apt-get install -y -qq ffmpeg tmux jq bc curl python3-venv python3-pip
else
  echo "    Peringatan: apt-get tidak ditemukan. Pastikan ffmpeg, tmux, jq, bc sudah terpasang."
fi

echo "==> [3/5] Menyiapkan Python virtualenv & faster-whisper (CPU)..."
if [ ! -d .venv ]; then
  python3 -m venv .venv
fi
# shellcheck disable=SC1091
source .venv/bin/activate
pip install --quiet --upgrade pip
pip install --quiet faster-whisper

echo "==> [4/5] Menyiapkan Node.js, Three.js, & Playwright (Chromium headless)..."
if [ ! -f package.json ]; then
  npm init -y >/dev/null 2>&1
  npm pkg set type="module" >/dev/null 2>&1
fi
npm install --silent three playwright
npx playwright install chromium
npx playwright install-deps chromium 2>/dev/null || true

echo "==> [5/5] Verifikasi instalasi..."
echo "    FFmpeg : $(ffmpeg -version | head -n 1)"
echo "    Node   : $(node -v)"
echo "    Python : $(python3 --version)"
echo "    tmux   : $(tmux -V)"

cat << 'EOF'

✅ Setup selesai!
Langkah berikutnya:
1. Buat folder proyek: mkdir -p projects/demo/scenes projects/demo/audio projects/demo/output
2. Taruh voice.mp3 (ElevenLabs) & script.txt ke projects/demo/
3. Taruh font .ttf ke assets/fonts/ dan SFX .wav ke assets/sfx/
4. Ekstrak timestamp kata:
   bash render.sh demo --transcribe
5. Jalankan render di dalam tmux agar aman jika koneksi Termux putus:
   tmux new -s render
   bash render.sh demo --draft
EOF