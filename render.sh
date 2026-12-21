#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# render.sh (v3.0) — Pipeline Audio-First Stylized 3D NPR Video Engine
# - Tambah mode --validate (static check + 3-frame headless dry-run tiap shot)
# - Kunci sample rate audio ke -ar 48000 (mencegah loudnorm upsample ke 96 kHz!)
# - Auto-rebuild dual subtitle .ass setiap kali render
# ==============================================================================

if [ $# -lt 2 ]; then
  echo "Penggunaan: bash render.sh <nama_proyek> [--transcribe|--validate|--draft|--final|--shot N]"
  exit 1
fi

PROJECT="$1"
shift

MODE="draft"
DO_TRANSCRIBE=0
DO_VALIDATE=0
ONLY_SHOT=""

while [ $# -gt 0 ]; do
  case "$1" in
    --transcribe) DO_TRANSCRIBE=1 ;;
    --validate)   DO_VALIDATE=1 ;;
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
  WIDTH=540; HEIGHT=960; FPS=15; CRF=24; PRESET="veryfast"
else
  WIDTH=1080; HEIGHT=1920; FPS=30; CRF=18; PRESET="slow"
fi

# 1. TRANSCRIBE (PyAV-free via ffmpeg + numpy)
if [ "$DO_TRANSCRIBE" -eq 1 ]; then
  [ -f "$VOICE" ] || { echo "Error: $VOICE tidak ditemukan."; exit 1; }
  echo "==> Menjalankan faster-whisper (ffmpeg PCM, model: small, id)..."
  # shellcheck disable=SC1091
  source .venv/bin/activate
  python3 - "$VOICE" "$WORDS" << 'PYEOF'
import json, subprocess, sys, numpy as np
from faster_whisper import WhisperModel

voice_path, out_path = sys.argv[1], sys.argv[2]
pcm = subprocess.check_output([
    "ffmpeg", "-v", "error", "-i", voice_path,
    "-f", "f32le", "-acodec", "pcm_f32le", "-ac", "1", "-ar", "16000", "-"
])
audio = np.frombuffer(pcm, dtype=np.float32)

model = WhisperModel("small", device="cpu", compute_type="int8")
segments, info = model.transcribe(audio, language="id", word_timestamps=True)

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

with open(out_path, "w", encoding="utf-8") as f:
    json.dump({"duration": round(info.duration, 3), "language": info.language, "words": words}, f, ensure_ascii=False, indent=2)

print(f"    OK: {len(words)} kata ({info.duration:.2f}s) -> {out_path}")
PYEOF
  exit 0
fi

# 2. Validasi statis & dry-run headless 3 frame/shot
if [ "$DO_VALIDATE" -eq 1 ]; then
  echo "==> Menjalankan validasi statis..."
  node engine/validate_project.mjs "$PROJECT"
  echo "==> Menjalankan dry-run headless 3 frame per shot..."
  for sid in $(jq -r '.shots[].id' "$TIMELINE"); do
    if [ -n "$ONLY_SHOT" ] && [ "$sid" != "$ONLY_SHOT" ]; then continue; fi
    node engine/render_shot.mjs \
      --project "$PROJECT" \
      --shot "$sid" \
      --width 540 --height 960 --fps 15 --mode draft \
      --validate
  done
  echo "✅ Semua shot lolos validasi!"
  exit 0
fi

# 3. Validasi file wajib & AUTO-REBUILD dual subtitles
[ -f "$VOICE" ] || { echo "Error: $VOICE tidak ditemukan."; exit 1; }
[ -f "$TIMELINE" ] || { echo "Error: $TIMELINE tidak ditemukan."; exit 1; }
[ -f "engine/render_shot.mjs" ] || { echo "Error: engine/render_shot.mjs belum ada."; exit 1; }

if [ -f "$WORDS" ] && [ -f "engine/helpers/subtitles.js" ]; then
  echo "==> Auto-rebuild dual subtitle .ass dari $WORDS..."
  node engine/helpers/subtitles.js "$PROJECT"
fi

# 4. Render per sesi (Chunked & Resumeable)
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
  for sid in $(jq -r '.shots[].id' "$TIMELINE"); do
    render_one_shot "$sid"
  done
fi

# 5. Gabung seluruh klip video
CONCAT_LIST="${OUT_DIR}/concat_list.txt"
: > "$CONCAT_LIST"
for sid in $(jq -r '.shots[].id' "$TIMELINE"); do
  clip="${CLIPS_DIR}/shot_${sid}.mp4"
  [ -f "$clip" ] && echo "file '$(realpath "$clip")'" >> "$CONCAT_LIST"
done

CONCAT_VIDEO="${OUT_DIR}/video_concat.mp4"
echo "==> Menggabungkan klip sesi -> $CONCAT_VIDEO"
ffmpeg -y -f concat -safe 0 -i "$CONCAT_LIST" -c copy "$CONCAT_VIDEO" >/dev/null 2>&1

# 6. Cek Frame Drift
DUR_VIDEO=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$CONCAT_VIDEO")
DUR_VOICE=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$VOICE")
DRIFT=$(awk -v v="$DUR_VIDEO" -v a="$DUR_VOICE" 'BEGIN { d = v - a; if (d < 0) d = -d; printf "%.4f", d }')
echo "==> Cek Drift: video=${DUR_VIDEO}s | voice=${DUR_VOICE}s | selisih=${DRIFT}s"
if awk -v d="$DRIFT" 'BEGIN { exit (d >= 0.05) ? 0 : 1 }'; then
  echo "    ⚠️ PERINGATAN: Selisih durasi >= 0.05 detik!"
fi

# 7. Contact Sheet QC 4x3
QC_GRID="${PDIR}/qc_grid.png"
ffmpeg -y -i "$CONCAT_VIDEO" \
  -vf "fps=12/${DUR_VIDEO},scale=360:-1,tile=4x3" \
  -frames:v 1 "$QC_GRID" >/dev/null 2>&1

# 8. Final Mastering (kunci -ar 48000 agar loudnorm tidak upsample ke 96 kHz!)
AUDIO_INPUT="$VOICE"
[ -f "${AUDIO_DIR}/mix_audio.wav" ] && AUDIO_INPUT="${AUDIO_DIR}/mix_audio.wav"

VF_ARGS=""
[ -f "${AUDIO_DIR}/captions_word.ass" ] && VF_ARGS="ass=${AUDIO_DIR}/captions_word.ass"
if [ -f "${AUDIO_DIR}/labels_context.ass" ]; then
  VF_ARGS="${VF_ARGS:+${VF_ARGS},}ass=${AUDIO_DIR}/labels_context.ass"
fi

FINAL_MP4="${OUT_DIR}/final.mp4"
echo "==> Mastering akhir (${MODE}) -> $FINAL_MP4"
if [ -n "$VF_ARGS" ]; then
  ffmpeg -y -i "$CONCAT_VIDEO" -i "$AUDIO_INPUT" \
    -vf "$VF_ARGS" \
    -af "loudnorm=I=-14:TP=-3.0:LRA=11" \
    -c:v libx264 -preset "$PRESET" -crf "$CRF" -pix_fmt yuv420p \
    -movflags +faststart -c:a aac -ar 48000 -b:a 192k -shortest "$FINAL_MP4"
else
  ffmpeg -y -i "$CONCAT_VIDEO" -i "$AUDIO_INPUT" \
    -af "loudnorm=I=-14:TP=-3.0:LRA=11" \
    -c:v copy -movflags +faststart -c:a aac -ar 48000 -b:a 192k -shortest "$FINAL_MP4"
fi

echo "✅ Selesai! Cek $QC_GRID & $FINAL_MP4"