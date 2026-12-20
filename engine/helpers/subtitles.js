import fs from 'node:fs';
import path from 'node:path';

/**
 * Generator Dual-Layer Subtitles (.ass) dari words.json (ElevenLabs + faster-whisper):
 *  - captions_word.ass  : kata-per-kata di tengah-bawah, outline tebal, semantic color, no orphan wrap
 *  - labels_context.ass : label konteks singkat di zona atas terpisah (tidak pernah tabrakan)
 *
 * Penggunaan CLI:
 *   node engine/helpers/subtitles.js <nama_proyek>
 */

const COLOR_MAP = {
  default: '&H00FFFFFF&', // Putih
  key:     '&H003BD4FF&', // Kuning (#FFD43B -> BGR)
  warn:    '&H003844F0&', // Merah (#F04438 -> BGR)
  solve:   '&H006FD34A&', // Hijau
  tech:    '&H00EED322&', // Sian (#22D3EE -> BGR)
};

function fmtTime(sec) {
  const s = Math.max(0, sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const whole = Math.floor(s % 60);
  const cs = Math.floor((s - Math.floor(s)) * 100);
  return `${h}:${String(m).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function classifyWord(raw, keywordRules = {}) {
  const clean = raw.toLowerCase().replace(/[^a-z0-9\-]/g, '');
  for (const [role, list] of Object.entries(keywordRules)) {
    if (Array.isArray(list) && list.some((k) => clean === k.toLowerCase())) {
      return role;
    }
  }
  return 'default';
}

function autoFontSize(word, baseSize = 96) {
  const len = word.length;
  if (len <= 10) return baseSize;
  if (len <= 13) return Math.round(baseSize * 0.86);
  if (len <= 16) return Math.round(baseSize * 0.72);
  return Math.round(baseSize * 0.62);
}

export function buildSubtitles(projectName, options = {}) {
  const pdir = path.resolve('projects', projectName);
  const wordsPath = path.join(pdir, 'words.json');
  const timelinePath = path.join(pdir, 'timeline.json');
  const audioDir = path.join(pdir, 'audio');
  fs.mkdirSync(audioDir, { recursive: true });

  if (!fs.existsSync(wordsPath)) {
    throw new Error(`File ${wordsPath} tidak ditemukan. Jalankan --transcribe dulu.`);
  }

  const wordsData = JSON.parse(fs.readFileSync(wordsPath, 'utf-8'));
  const timeline = fs.existsSync(timelinePath)
    ? JSON.parse(fs.readFileSync(timelinePath, 'utf-8'))
    : { shots: [], keywords: {} };

  const fontName = options.fontName || 'Montserrat ExtraBold';
  const keywordRules = timeline.keywords || {
    warn: ['rusak', 'ambruk', 'retak', 'bahaya', 'banjir', 'gagal', 'salah', 'macet', 'bocor'],
    solve: ['solusi', 'aman', 'kuat', 'seimbang', 'tahan', 'berhasil', 'selesai', 'rapi'],
    tech: ['kantilever', 'baja', 'beton', 'reklamasi', 'bendungan', 'spillway', 'pondasi', 'teflon'],
    key: ['kuncinya', 'rahasianya', 'masalahnya', 'hasilnya', 'penting'],
  };

  // --- 1. captions_word.ass (tengah-bawah, safe zone Y ≈ 62%, anti wrap) ---
  const wordHeader = `[Script Info]
Title: Word-by-Word Pop Captions
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: PopWord,${fontName},96,&H00FFFFFF&,&H00FFFFFF&,&H00121218&,&H80000000&,-1,0,0,0,100,100,1,0,1,8,3,2,90,140,680,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

  const wordEvents = (wordsData.words || []).map((w) => {
    const text = String(w.word || '').trim().toUpperCase();
    if (!text) return null;
    const role = w.role || classifyWord(text, keywordRules);
    const col = COLOR_MAP[role] || COLOR_MAP.default;
    const fsize = autoFontSize(text, 96);
    const anim = `{\\c${col}\\fs${fsize}\\fscx115\\fscy115\\t(0,90,\\fscx100\\fscy100)}`;
    return `Dialogue: 1,${fmtTime(w.start)},${fmtTime(w.end)},PopWord,,0,0,0,,${anim}${text}`;
  }).filter(Boolean);

  const wordAssPath = path.join(audioDir, 'captions_word.ass');
  fs.writeFileSync(wordAssPath, wordHeader + wordEvents.join('\n') + '\n', 'utf-8');

  // --- 2. labels_context.ass (zona atas terpisah, anti tabrakan) ---
  const labelHeader = `[Script Info]
Title: Context Callout Labels
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: TopLabel,${fontName},56,&H003BD4FF&,&H00FFFFFF&,&H00161922&,&H90000000&,-1,0,0,0,100,100,1,0,1,6,2,8,90,140,210,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

  const labelEvents = (timeline.shots || []).map((shot) => {
    if (!shot.top_label) return null;
    const start = shot.start ?? (shot.frame_start_30 != null ? shot.frame_start_30 / 30 : 0);
    const end = shot.end ?? (shot.frame_end_30 != null ? shot.frame_end_30 / 30 : start + 2);
    const labelColor = COLOR_MAP[shot.label_role || 'key'] || COLOR_MAP.key;
    const text = String(shot.top_label).trim();
    const anim = `{\\c${labelColor}\\fad(120,120)}`;
    return `Dialogue: 0,${fmtTime(start)},${fmtTime(end)},TopLabel,,0,0,0,,${anim}${text}`;
  }).filter(Boolean);

  const labelAssPath = path.join(audioDir, 'labels_context.ass');
  fs.writeFileSync(labelAssPath, labelHeader + labelEvents.join('\n') + '\n', 'utf-8');

  return { wordAssPath, labelAssPath, wordCount: wordEvents.length, labelCount: labelEvents.length };
}

// Jalankan langsung dari CLI
if (process.argv[1] && process.argv[1].endsWith('subtitles.js') && process.argv[2]) {
  const res = buildSubtitles(process.argv[2]);
  console.log(`✅ Dual subtitle dibuat: ${res.wordCount} kata -> ${res.wordAssPath} | ${res.labelCount} label -> ${res.labelAssPath}`);
}