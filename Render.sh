#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# render.sh — Pipeline Audio-First Stylized 3D NPR Video Engine
# Penggunaan:
#   bash render.sh <nama_proyek> --transcribe
#   bash render.sh <nama_proyek> --draft
#   bash render.sh <nama_proyek> --final
#   bash render.sh <nama_proyek> --shot <nomor_shot> [--draft|--final]
# ==============================================================================

if [ $# -lt 2 ]; then
  echo "Penggunaan: bash render.sh <nama_proyek> [--transcribe|--draft|--final|--shot N]"
  exit 1
fi

PROJECT="$1"
shift

MODE="draft"
DO_TRANSCRIBE=0
ONLY_SHOT=""

while [ $# -gt 0 ]; do
  case "$1" in
    --transcribe) DO_TRANSCRIBE=1 ;;
    --draft)      MODE="draft" ;;
    --final)      MODE="final" ;;
    --shot)       shift; ONLY_SHOT="${1:-}" ;;
    *) echo "Argumen tidak dikenal: $1"; exit 1 ;;
  esac
  shift
done

PDIR="projects/${PROJECT}"
VOICE="${PDIR}/voice.mp3"
WORDS="${PDIR}/words.json"
TIMELINE="${PDIR}/timeline.json"
CLIPS_DIR="${PDIR}/clips"
FRAMES_DIR="${PDIR}/frames"
AUDIO_DIR="${PDIR}/audio"
OUT_DIR="${PDIR}/output"

mkdir -p "$CLIPS_DIR" "$FRAMES_DIR" "$AUDIO_DIR" "$OUT_DIR"

if [ "$MODE" = "draft" ]; then
  WIDTH=540
  HEIGHT=960
  FPS=15
  CRF=24
  PRESET="veryfast"
else
  WIDTH=1080
  HEIGHT=1920
  FPS=30
  CRF=18
  PRESET="slow"
fi

# ------------------------------------------------------------------------------
# 1. TRANSCRIBE: ElevenLabs voice.mp3 -> words.json (faster-whisper CPU, id)
# ------------------------------------------------------------------------------
if [ "$DO_TRANSCRIBE" -eq 1 ]; then
  if [ ! -f "$VOICE" ]; then
    echo "Error: $VOICE tidak ditemukan."
    exit 1
  fi
  echo "==> Menjalankan faster-whisper (model: small, bahasa: id)..."
  # shellcheck disable=SC1091
  source .venv/bin/activate
  python3 - "$VOICE" "$WORDS" << 'PYEOF'
import json, sys
from faster_whisper import WhisperModel

voice_path, out_path = sys.argv[1], sys.argv[2]
model = WhisperModel("small", device="cpu", compute_type="int8")
segments, info = model.transcribe(voice_path, language="id", word_timestamps=True)

words = []
for seg in segments:
    for w in (seg.words or []):
        words.append({
            "word": w.word.strip(),
            "start": round(w.start, 3),
            "end": round(w.end, 3),
            "frame_start_30": round(w.start * 30),
            "frame_end_30": round(w.end * 30)
        })

payload = {"duration": round(info.duration, 3), "language": info.language, "words": words}
with open(out_path, "w", encoding="utf-8") as f:
    json.dump(payload, f, ensure_ascii=False, indent=2)

print(f"    Selesai: {len(words)} kata diekstrak ({info.duration:.2f}s) -> {out_path}")
PYEOF
  echo "    Penting: cocokkan ejaan istilah teknis di $WORDS dengan ${PDIR}/script.txt sebelum render final."
  exit 0
fi

# ------------------------------------------------------------------------------
# 2. Validasi file wajib sebelum render 3D
# ------------------------------------------------------------------------------
if [ ! -f "$VOICE" ]; then
  echo "Error: $VOICE tidak ditemukan."
  exit 1
fi
if [ ! -f "$TIMELINE" ]; then
  echo "Error: $TIMELINE tidak ditemukan. Buat timeline.json dari words.json terlebih dahulu."
  exit 1
fi
if [ ! -f "engine/render_shot.mjs" ]; then
  echo "Info: engine/render_shot.mjs belum dibuat."
  echo "      Skrip ini akan memanggil:"
  echo "      node engine/render_shot.mjs --project ${PROJECT} --shot <ID> --width ${WIDTH} --height ${HEIGHT} --fps ${FPS} --mode ${MODE}"
  exit 1
fi

# ------------------------------------------------------------------------------
# 3. Render per sesi (Chunked & Resumeable)
# ------------------------------------------------------------------------------
render_one_shot() {
  local shot_id="$1"
  local shot_frames="${FRAMES_DIR}/shot_${shot_id}"
  local shot_mp4="${CLIPS_DIR}/shot_${shot_id}.mp4"
  mkdir -p "$shot_frames"

  echo "==> Render shot ${shot_id} [${MODE}: ${WIDTH}x${HEIGHT} @ ${FPS}fps]..."
  node engine/render_shot.mjs \
    --project "$PROJECT" \
    --shot "$shot_id" \
    --width "$WIDTH" \
    --height "$HEIGHT" \
    --fps "$FPS" \
    --mode "$MODE" \
    --out "$shot_frames" \
    --resume

  ffmpeg -y -framerate "$FPS" -i "${shot_frames}/%05d.png" \
    -c:v libx264 -preset "$PRESET" -crf "$CRF" -pix_fmt yuv420p \
    "$shot_mp4" >/dev/null 2>&1
  echo "    Selesai: $shot_mp4"
}

if [ -n "$ONLY_SHOT" ]; then
  render_one_shot "$ONLY_SHOT"
else
  SHOT_IDS=$(jq -r '.shots[].id' "$TIMELINE")
  for sid in $SHOT_IDS; do
    render_one_shot "$sid"
  done
fi

# ------------------------------------------------------------------------------
# 4. Gabung seluruh klip video (concat) tanpa encode ulang audio per shot
# ------------------------------------------------------------------------------
CONCAT_LIST="${OUT_DIR}/concat_list.txt"
: > "$CONCAT_LIST"
for sid in $(jq -r '.shots[].id' "$TIMELINE"); do
  clip="${CLIPS_DIR}/shot_${sid}.mp4"
  if [ -f "$clip" ]; then
    echo "file '$(realpath "$clip")'" >> "$CONCAT_LIST"
  fi
done

CONCAT_VIDEO="${OUT_DIR}/video_concat.mp4"
echo "==> Menggabungkan klip sesi -> $CONCAT_VIDEO"
ffmpeg -y -f concat -safe 0 -i "$CONCAT_LIST" -c copy "$CONCAT_VIDEO" >/dev/null 2>&1

# ------------------------------------------------------------------------------
# 5. Cek Frame Drift (Video vs voice.mp3 harus < 0.05 detik)
# ------------------------------------------------------------------------------
DUR_VIDEO=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$CONCAT_VIDEO")
DUR_VOICE=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$VOICE")
DRIFT=$(awk -v v="$DUR_VIDEO" -v a="$DUR_VOICE" 'BEGIN { d = v - a; if (d < 0) d = -d; printf "%.4f", d }')
echo "==> Cek Drift: video=${DUR_VIDEO}s | voice=${DUR_VOICE}s | selisih=${DRIFT}s"
if awk -v d="$DRIFT" 'BEGIN { exit (d >= 0.05) ? 0 : 1 }'; then
  echo "    ⚠️ PERINGATAN: Selisih durasi >= 0.05 detik! Periksa frame_start/frame_end di $TIMELINE."
fi

# ------------------------------------------------------------------------------
# 6. Buat Contact Sheet QC 4x3 (qc_grid.png) untuk cek cepat dari Termux
# ------------------------------------------------------------------------------
QC_GRID="${PDIR}/qc_grid.png"
echo "==> Membuat contact sheet 12 frame -> $QC_GRID"
ffmpeg -y -i "$CONCAT_VIDEO" \
  -vf "fps=12/${DUR_VIDEO},scale=360:-1,tile=4x3" \
  -frames:v 1 "$QC_GRID" >/dev/null 2>&1

# ------------------------------------------------------------------------------
# 7. Final Mastering (Audio 4-lapis atau voice.mp3 + dual .ass + -14 LUFS)
# ------------------------------------------------------------------------------
AUDIO_INPUT="$VOICE"
if [ -f "${AUDIO_DIR}/mix_audio.wav" ]; then
  AUDIO_INPUT="${AUDIO_DIR}/mix_audio.wav"
fi

VF_ARGS=""
if [ -f "${AUDIO_DIR}/captions_word.ass" ]; then
  VF_ARGS="ass=${AUDIO_DIR}/captions_word.ass"
fi
if [ -f "${AUDIO_DIR}/labels_context.ass" ]; then
  if [ -n "$VF_ARGS" ]; then
    VF_ARGS="${VF_ARGS},ass=${AUDIO_DIR}/labels_context.ass"
  else
    VF_ARGS="ass=${AUDIO_DIR}/labels_context.ass"
  fi
fi

FINAL_MP4="${OUT_DIR}/final.mp4"
echo "==> Mastering akhir (${MODE}) -> $FINAL_MP4"
if [ -n "$VF_ARGS" ]; then
  ffmpeg -y -i "$CONCAT_VIDEO" -i "$AUDIO_INPUT" \
    -vf "$VF_ARGS" \
    -af "loudnorm=I=-14:TP=-1.0:LRA=11" \
    -c:v libx264 -preset "$PRESET" -crf "$CRF" -pix_fmt yuv420p \
    -movflags +faststart -c:a aac -b:a 192k -shortest "$FINAL_MP4"
else
  ffmpeg -y -i "$CONCAT_VIDEO" -i "$AUDIO_INPUT" \
    -af "loudnorm=I=-14:TP=-1.0:LRA=11" \
    -c:v copy -movflags +faststart -c:a aac -b:a 192k -shortest "$FINAL_MP4"
fi

echo "✅ Selesai! Cek $QC_GRID dulu sebelum mengunggah $FINAL_MP4."