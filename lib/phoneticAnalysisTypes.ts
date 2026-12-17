export type FinalNasalCheck =
  | 'đạt'
  | 'thiếu -n'
  | 'nhầm -n thành -ng'
  | 'nhầm -ng thành -n'
  | 'không áp dụng';

export type PhoneticComponentStatus = 'ok' | 'warn';

export type HeardToneDirection =
  | 'ngang'
  | 'đi lên'
  | 'trầm xuống'
  | 'rơi mạnh'
  | 'không rõ';

export interface SyllablePhoneticAnalysis {
  char: string;
  target_pinyin: string;
  heard_pinyin: string;
  initial_status: PhoneticComponentStatus;
  final_status: PhoneticComponentStatus;
  tone_status: PhoneticComponentStatus;
  target_tone: 1 | 2 | 3 | 4 | 5;
  heard_tone_direction: HeardToneDirection;
  issue_summary: string;
}

export interface ConfusedPairDetail {
  target_hanzi: string;
  target_pinyin: string;
  confused_hanzi: string;
  confused_pinyin: string;
  contrast_tip: string;
}

export interface GeminiLegacyCharItem {
  char: string;
  pinyin: string;
  status: 'correct' | 'tone_error' | 'wrong';
  tip: string;
}

export interface PhoneticAnalysisResult {
  heard_raw_pinyin: string;
  heard_hanzi_note: string;
  final_nasal_check: FinalNasalCheck;
  overall_score: number;
  mode_feedback: string;
  syllables: SyllablePhoneticAnalysis[];
  mouth_tongue_tip: string;
  confused_pair: ConfusedPairDetail | null;
  analysis_mode: 'word' | 'sentence';
  // Trường tương thích ngược cho các module lưu lịch sử hiện có
  spokenText: string;
  score: number;
  charResults: GeminiLegacyCharItem[];
  feedback: string;
}

export const RECORD_TAIL_BUFFER_MS = 400;
export const MIN_ACTIVE_RECORD_MS = 450;

export const SHORT_OR_SILENT_AUDIO_WARNING =
  'Âm thanh quá ngắn hoặc hơi nhỏ — hãy giữ nút và đọc trọn âm cuối rồi thử lại.';

export interface AudioCaptureQualityMetrics {
  activeDurationMs: number;
  maxPeak: number;
  avgRms: number;
  voicedFrames: number;
  hasAnalyser: boolean;
  blobSizeBytes: number;
}

export function evaluateAudioCaptureQuality(metrics: AudioCaptureQualityMetrics): {
  ok: boolean;
  reason?: string;
} {
  if (metrics.blobSizeBytes < 120 || metrics.activeDurationMs < MIN_ACTIVE_RECORD_MS) {
    return {
      ok: false,
      reason: SHORT_OR_SILENT_AUDIO_WARNING,
    };
  }

  if (metrics.hasAnalyser) {
    const isNearSilent =
      metrics.maxPeak < 0.018 && metrics.avgRms < 0.005 && metrics.voicedFrames < 2;
    if (isNearSilent) {
      return {
        ok: false,
        reason: SHORT_OR_SILENT_AUDIO_WARNING,
      };
    }
  }

  return { ok: true };
}

export function normalizeFinalNasalCheck(raw: unknown): FinalNasalCheck {
  const value = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (value === 'đạt' || value === 'dat') return 'đạt';
  if (value.includes('thiếu -n') || value.includes('thieu -n') || value.includes('thiếu n')) {
    return 'thiếu -n';
  }
  if (value.includes('-n thành -ng') || value.includes('n thanh ng')) {
    return 'nhầm -n thành -ng';
  }
  if (value.includes('-ng thành -n') || value.includes('ng thanh n')) {
    return 'nhầm -ng thành -n';
  }
  return 'không áp dụng';
}

export function normalizeComponentStatus(raw: unknown): PhoneticComponentStatus {
  const value = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  return value === 'ok' || value === 'correct' || value === 'đạt' ? 'ok' : 'warn';
}

export function normalizeToneNumber(raw: unknown): 1 | 2 | 3 | 4 | 5 {
  const n = Math.round(Number(raw));
  if (n === 1) return 1;
  if (n === 2) return 2;
  if (n === 3) return 3;
  if (n === 4) return 4;
  return 5;
}

export function normalizeHeardToneDirection(raw: unknown): HeardToneDirection {
  const value = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (value === 'ngang' || value.includes('ngang')) return 'ngang';
  if (value === 'đi lên' || value.includes('lên') || value.includes('len')) return 'đi lên';
  if (value === 'trầm xuống' || value.includes('trầm') || value.includes('xuống thấp')) {
    return 'trầm xuống';
  }
  if (value === 'rơi mạnh' || value.includes('rơi') || value.includes('gắt')) {
    return 'rơi mạnh';
  }
  return 'không rõ';
}
