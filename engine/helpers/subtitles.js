import fs from 'node:fs';
import path from 'node:path';

/**
 * engine/helpers/subtitles.js (v5)
 * - Dual-layer subtitles:
 *   1. captions_word.ass  : pop kata-per-kata, semantic + rotating accent colors (gaya vibenarrati!)
 *   2. labels_context.ass : mendukung array `callouts` singkat & besar (68px) sinkron tepat ke kata VO
 *      (mencegah header statis atau "100%" muncul lebih awal saat VO masih "85%"!)
 */

const COLOR_MAP = {
  default: '&H00FFFFFF&', // Putih
  key:     '&H003BD4FF&', // Kuning
  warn:    '&H003844F0&', // Merah
  solve:   '&H006FD34A&', // Hijau
  tech:    '&H00EED322&', // Sian
};

const ROTATE_COLORS = ['&H00FFFFFF&', '&H003BD4FF&', '&H00EED322&', '&H006FD34A&'];

function fmtTime(sec) {
  const s = Math.max(0, sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const whole = Math.floor(s % 60);
  const cs = Math.floor((s - Math.floor(s)) * 100);
  return `${h}:${String(m).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function classifyWord(raw, keywordRules = {}) {
  const clean = raw.toLowerCase().replace(/[^a-z0-9%]/g, '');
  for (const [role, list] of Object.entries(keywordRules)) {
    if (Array.isArray(list) && list.some((k) => clean === k.toLowerCase())) return role;
  }
  return null;
}

function autoFontSize(word, baseSize = 98) {
  const len = word.length;
  if (len <= 10) return baseSize;
  if (len <= 13) return Math.round(baseSize * 0.85);
  if (len <= 16) return Math.round(baseSize * 0.72);
  return Math.round(baseSize * 0.62);
}

export function buildSubtitles(projectName, options = {}) {
  const pdir = path.resolve('projects', projectName);
  const wordsPath = path.join(pdir, 'words.json');
  const timelinePath = path.join(pdir, 'timeline.json');
  const audioDir = path.join(pdir, 'audio');
  fs.mkdirSync(audioDir, { recursive: true });

  const wordsData = JSON.parse(fs.readFileSync(wordsPath, 'utf-8'));
  const timeline = fs.existsSync(timelinePath)
    ? JSON.parse(fs.readFileSync(timelinePath, 'utf-8'))
    : { shots: [], callouts: [], keywords: {} };

  const fontName = options.fontName || 'Montserrat ExtraBold';
  const keywordRules = timeline.keywords || {};

  // --- 1. captions_word.ass (gilir warna dinamis seperti referensi!) ---
  const wordHeader = `[Script Info]
Title: Word-by-Word Pop Captions v5
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: PopWord,${fontName},98,&H00FFFFFF&,&H00FFFFFF&,&H00121218&,&H80000000&,-1,0,0,0,100,100,1,0,1,9,3,2,90,140,680,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

  const wordEvents = (wordsData.words || []).map((w, idx) => {
    const text = String(w.word || '').trim().toUpperCase();
    if (!text) return null;
    const role = w.role || classifyWord(text, keywordRules);
    const col = role ? (COLOR_MAP[role] || COLOR_MAP.default) : (idx % 3 === 0 ? ROTATE_COLORS[idx % ROTATE_COLORS.length] : '&H00FFFFFF&');
    const fsize = autoFontSize(text, 98);
    const anim = `{\\c${col}\\fs${fsize}\\fscx118\\fscy118\\t(0,85,\\fscx100\\fscy100)}`;
    return `Dialogue: 1,${fmtTime(w.start)},${fmtTime(w.end)},PopWord,,0,0,0,,${anim}${text}`;
  }).filter(Boolean);

  const wordAssPath = path.join(audioDir, 'captions_word.ass');
  fs.writeFileSync(wordAssPath, wordHeader + wordEvents.join('\n') + '\n', 'utf-8');

  // --- 2. labels_context.ass (callout singkat, besar 68px, sinkron presisi VO!) ---
  const labelHeader = `[Script Info]
Title: Concept Callouts v5
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: TopLabel,${fontName},68,&H003BD4FF&,&H00FFFFFF&,&H0012151E&,&H90000000&,-1,0,0,0,100,100,1,0,1,7,3,8,80,120,200,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

  const sourceList = (timeline.callouts && timeline.callouts.length > 0)
    ? timeline.callouts
    : (timeline.shots || []).map((s) => ({ start: s.start, end: s.end, text: s.top_label, role: s.label_role }));

  const labelEvents = sourceList.map((c) => {
    if (!c.text) return null;
    const col = COLOR_MAP[c.role || 'key'] || COLOR_MAP.key;
    const anim = `{\\c${col}\\fad(100,140)\\fscx108\\fscy108\\t(0,110,\\fscx100\\fscy100)}`;
    return `Dialogue: 0,${fmtTime(c.start)},${fmtTime(c.end)},TopLabel,,0,0,0,,${anim}${String(c.text).trim()}`;
  }).filter(Boolean);

  const labelAssPath = path.join(audioDir, 'labels_context.ass');
  fs.writeFileSync(labelAssPath, labelHeader + labelEvents.join('\n') + '\n', 'utf-8');

  return { wordAssPath, labelAssPath, wordCount: wordEvents.length, labelCount: labelEvents.length };
}

if (process.argv[1] && process.argv[1].endsWith('subtitles.js') && process.argv[2]) {
  const res = buildSubtitles(process.argv[2]);
  console.log(`✅ Dual subtitle v5 dibuat: ${res.wordCount} kata -> ${res.wordAssPath} | ${res.labelCount} callout -> ${res.labelAssPath}`);
}