import type { PhoneticAnalysisResult } from '@/lib/phoneticAnalysisTypes';

export interface TranscriptSegment {
  text: string;
  highlight: boolean;
}

const HANZI_RUN_REGEX = /[\u4e00-\u9fff]{2,}/g;
const STRIP_PUNCT_REGEX = /[\s\u3000，。！？；：、“”‘’（）()《》〈〉【】\[\].,!?;:'"\-—…·]/g;

/**
 * Splits `audioText` into plain & highlighted segments by matching 2+ Hanzi
 * keywords mentioned in `explanation` (e.g., 楼下, 下楼) without ever using raw HTML.
 */
export function splitAudioTextWithHighlights(
  audioText: string,
  explanation: string | null | undefined
): TranscriptSegment[] {
  const cleanAudio = (audioText ?? '').trim();
  if (!cleanAudio) return [];

  const cleanExplanation = (explanation ?? '').trim();
  if (!cleanExplanation) {
    return [{ text: cleanAudio, highlight: false }];
  }

  const audioNoPunct = cleanAudio.replace(STRIP_PUNCT_REGEX, '');
  const rawMatches = cleanExplanation.match(HANZI_RUN_REGEX) ?? [];
  const keywordSet = new Set<string>();

  for (const kw of rawMatches) {
    // Skip if it covers essentially the whole sentence
    if (kw === audioNoPunct) continue;
    if (audioNoPunct.length > 4 && kw.length >= audioNoPunct.length - 1) continue;
    if (cleanAudio.includes(kw)) {
      keywordSet.add(kw);
    }
  }

  if (keywordSet.size === 0) {
    return [{ text: cleanAudio, highlight: false }];
  }

  // Sort longest-first so longer compound keywords match before substrings
  const keywords = Array.from(keywordSet).sort((a, b) => b.length - a.length);
  const marked = new Array<boolean>(cleanAudio.length).fill(false);

  for (const kw of keywords) {
    let from = 0;
    while (from < cleanAudio.length) {
      const idx = cleanAudio.indexOf(kw, from);
      if (idx === -1) break;
      for (let i = idx; i < idx + kw.length; i += 1) {
        marked[i] = true;
      }
      from = idx + kw.length;
    }
  }

  const segments: TranscriptSegment[] = [];
  let start = 0;
  while (start < cleanAudio.length) {
    const flag = marked[start];
    let end = start + 1;
    while (end < cleanAudio.length && marked[end] === flag) {
      end += 1;
    }
    segments.push({ text: cleanAudio.slice(start, end), highlight: flag });
    start = end;
  }

  return segments;
}

/**
 * Produces 1–2 concise Vietnamese coaching lines focusing on tone,
 * aspiration, and final nasal endings (-n / -ng).
 */
export function formatConcisePronunciationFeedback(
  result: Partial<PhoneticAnalysisResult>
): { score: number; passed: boolean; lines: string[] } {
  const score = Math.max(
    0,
    Math.min(100, Math.round(Number(result.overall_score ?? result.score) || 0))
  );
  const passed = score >= 75;
  const lines: string[] = [];

  const nasal = result.final_nasal_check;
  if (
    nasal === 'thiếu -n' ||
    nasal === 'nhầm -n thành -ng' ||
    nasal === 'nhầm -ng thành -n'
  ) {
    lines.push(`Âm cuối: phát hiện ${nasal} — giữ trọn hơi đến cuối âm tiết.`);
  }

  const syllables = Array.isArray(result.syllables) ? result.syllables : [];
  const warned = syllables.filter(
    (s) => s.tone_status === 'warn' || s.initial_status === 'warn' || s.final_status === 'warn'
  );

  if (lines.length === 0 && warned.length > 0) {
    const tags: string[] = [];
    if (warned.some((s) => s.tone_status === 'warn')) tags.push('thanh điệu');
    if (warned.some((s) => s.initial_status === 'warn')) tags.push('phụ âm đầu / bật hơi');
    if (warned.some((s) => s.final_status === 'warn')) tags.push('vần / âm cuối');
    const sampleChars = warned
      .slice(0, 3)
      .map((s) => `${s.char} (${s.target_pinyin})`)
      .join(', ');
    lines.push(`Cần chỉnh ${tags.join(', ')} ở: ${sampleChars}.`);
  }

  const tip = (result.mouth_tongue_tip ?? result.feedback ?? '').trim();
  if (tip && lines.length < 2) {
    lines.push(tip.length > 140 ? `${tip.slice(0, 137).trimEnd()}…` : tip);
  }

  if (lines.length === 0) {
    lines.push(
      score >= 90
        ? 'Phát âm rất chuẩn cả thanh điệu, bật hơi và âm cuối!'
        : passed
        ? 'Khá tốt! Nghe lại 0.75× rồi đọc mượt hơn ở các chữ cuối câu nhé.'
        : 'Hãy nghe chậm 0.75× để bắt rõ cao độ thanh điệu và bật hơi rồi thử lại.'
    );
  }

  return { score, passed, lines: lines.slice(0, 2) };
}
