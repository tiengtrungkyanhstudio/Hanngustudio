import type { User } from '@supabase/supabase-js';
import type { Profile } from '@/lib/types';

export const ADMIN_EMAIL = 'truongduckyanh@gmail.com';

export function isAdminUser(
  profile: Profile | null | undefined,
  user: User | null | undefined
): boolean {
  if (profile?.role === 'admin') return true;
  const email = (user?.email ?? profile?.email ?? '').trim().toLowerCase();
  return email === ADMIN_EMAIL;
}

/**
 * Masks an email address for public display: "hocvien@gmail.com" -> "hoc***@gmail.com"
 */
export function maskEmail(rawEmail: string | null | undefined): string {
  if (!rawEmail || typeof rawEmail !== 'string') return 'Học viên';
  const trimmed = rawEmail.trim();
  const atIdx = trimmed.indexOf('@');
  if (atIdx <= 0) return 'Học viên';

  const local = trimmed.slice(0, atIdx);
  const domain = trimmed.slice(atIdx + 1);
  if (!domain) return 'Học viên';

  const visibleCount = local.length <= 2 ? 1 : Math.min(3, local.length - 1);
  const prefix = local.slice(0, visibleCount);
  return `${prefix}***@${domain}`;
}

const EMAIL_IN_TEXT_REGEX = /([A-Za-z0-9._%+-]+)@([A-Za-z0-9.-]+\.[A-Za-z]{2,})/g;

/**
 * Masks any email address that might appear inside a public author/sender name.
 */
export function sanitizePublicAuthorName(rawName: string | null | undefined): string {
  if (!rawName || typeof rawName !== 'string') return 'Học viên';
  const trimmed = rawName.trim();
  if (!trimmed) return 'Học viên';

  const replaced = trimmed.replace(EMAIL_IN_TEXT_REGEX, (full) => maskEmail(full));
  return replaced || 'Học viên';
}

/**
 * Resolves the safe public display name for a logged-in user (never exposes full raw Gmail).
 */
export function getPublicDisplayName(
  profile: Profile | null | undefined,
  user: User | null | undefined
): string {
  const fullName = profile?.full_name?.trim();
  if (fullName) {
    return sanitizePublicAuthorName(fullName);
  }
  const email = user?.email ?? profile?.email;
  if (email) {
    return maskEmail(email);
  }
  return 'Học viên';
}

/**
 * Strip Vietnamese diacritics and lowercase for normalization checks.
 */
export function stripVietnameseDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

// Allowed characters in Display Name:
// - ASCII letters A-Z, a-z
// - Vietnamese accented letters (NFC)
// - Chinese Hanzi (\u3400-\u4DBF, \u4E00-\u9FFF)
// - Space
const DISPLAY_NAME_ALLOWED_REGEX =
  /^[A-Za-zÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚÝàáâãèéêìíòóôõùúýĂăĐđĨĩŨũƠơƯư\u1EA0-\u1EF9\u3400-\u4DBF\u4E00-\u9FFF ]+$/;

const RESERVED_IMPERSONATION_TOKENS = [
  'admin',
  'administrator',
  'quantrivien',
  'quantri',
  'banquantri',
  'hanngustudio',
  'kyanhstudio',
  'truongduckyanh',
  'moderator',
  'supporter',
  'staff',
  'official',
  'hethong',
];

export interface DisplayNameValidationResult {
  valid: boolean;
  normalized: string;
  error?: string;
}

export function validateDisplayName(
  rawInput: string,
  options?: { isAdmin?: boolean }
): DisplayNameValidationResult {
  const normalized = rawInput.normalize('NFC').trim().replace(/\s+/g, ' ');

  if (!normalized) {
    return {
      valid: false,
      normalized: '',
      error: 'Vui lòng nhập tên hiển thị.',
    };
  }

  if (normalized.length < 2 || normalized.length > 30) {
    return {
      valid: false,
      normalized,
      error: 'Tên hiển thị phải từ 2 đến 30 ký tự.',
    };
  }

  if (!DISPLAY_NAME_ALLOWED_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      error:
        'Tên chỉ được chứa chữ cái tiếng Việt, tiếng Anh, chữ Hán và dấu cách (không dùng số, ký tự đặc biệt hoặc emoji).',
    };
  }

  if (!options?.isAdmin) {
    const compactAscii = stripVietnameseDiacritics(normalized).replace(/\s+/g, '');
    const isReserved = RESERVED_IMPERSONATION_TOKENS.some(
      (token) =>
        compactAscii === token ||
        compactAscii.includes('admin') ||
        compactAscii.includes('quantrivien') ||
        compactAscii.includes('hanngustudio') ||
        compactAscii.includes('kyanhstudio')
    );

    if (isReserved) {
      return {
        valid: false,
        normalized,
        error:
          'Tên này trùng với tên quản trị hoặc thương hiệu hệ thống. Vui lòng chọn biệt danh khác.',
      };
    }
  }

  const moderation = checkProhibitedContent(normalized);
  if (!moderation.ok) {
    return {
      valid: false,
      normalized,
      error: moderation.reason || 'Tên hiển thị chứa ngôn từ không phù hợp.',
    };
  }

  return { valid: true, normalized };
}

// --- Proactive Content Moderation Filter (Vietnamese accented/unaccented, bypass variants, English, Chinese) ---

const WORD_CHAR = 'A-Za-z0-9ÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚÝàáâãèéêìíòóôõùúýĂăĐđĨĩŨũƠơƯư\\u1EA0-\\u1EF9';

function makeWordRegex(pattern: string): RegExp {
  return new RegExp(`(?<![${WORD_CHAR}])(?:${pattern})(?![${WORD_CHAR}])`, 'iu');
}

// 1. Accented Vietnamese severe terms & phrases (safe from normal vocab false positives)
const VI_ACCENTED_PROHIBITED: RegExp[] = [
  makeWordRegex('lồn|cặc|buồi|địt|đụ|đéo|chịch|xoạc|nứng|dâm\\s+đãng|thủ\\s+dâm|kích\\s+dục|khiêu\\s+dâm|hiếp\\s+dâm|cưỡng\\s+hiếp|cưỡng\\s+bức|ấu\\s+dâm|loạn\\s+luân'),
  makeWordRegex('đĩ|điếm|phò|cave|mại\\s+dâm|bán\\s+dâm|mua\\s+dâm'),
  makeWordRegex('đụ\\s+má|đụ\\s+mẹ|địt\\s+mẹ|địt\\s+cụ|địt\\s+con\\s+mẹ|địt\\s+bà|vãi\\s+lồn|vãi\\s+cặc|đầu\\s+buồi|con\\s+cặc|cái\\s+lồn|mặt\\s+lồn|óc\\s+chó|súc\\s+vật|thằng\\s+chó|con\\s+đĩ|mẹ\\s+mày|bố\\s+mày\\s+láo'),
  makeWordRegex('đm|đmm|đkm|đcm|vcl|vkl|vlxx'),
  makeWordRegex('khủng\\s+bố|đánh\\s+bom|ôm\\s+bom|chế\\s+tạo\\s+bom|buôn\\s+súng|giết\\s+người|thảm\\s+sát|tự\\s+tử|tự\\s+sát|cắt\\s+cổ|phản\\s+động|lật\\s+đổ|bạo\\s+loạn'),
  makeWordRegex('ma\\s+túy|cần\\s+sa|heroin|hê\\s+rô\\s+in|thuốc\\s+lắc|hàng\\s+đá|đập\\s+đá|cá\\s+độ|cờ\\s+bạc\\s+bịp|rửa\\s+tiền|lừa\\s+đảo\\s+chiếm\\s+đoạt'),
];

// 2. Unaccented Vietnamese multi-word phrases & unmistakable slang (avoids matching normal accented words like "lớn", "đánh giá", "cục", "cần")
const VI_ASCII_PROHIBITED: RegExp[] = [
  makeWordRegex('du\\s+ma|du\\s+me|dit\\s+me|dit\\s+cu|dit\\s+ba|dit\\s+con\\s+me|vai\\s+lon|cai\\s+lon|mat\\s+lon|con\\s+cac|dau\\s+buoi|oc\\s+cho|suc\\s+vat|con\\s+di|ban\\s+dam|mai\\s+dam|mua\\s+dam|hiep\\s+dam|cuong\\s+hiep|khieu\\s+dam|kich\\s+duc|thu\\s+dam|au\\s+dam|loan\\s+luan'),
  makeWordRegex('dkm|dmm|dcm|vcl|vkl|clgt|vlxx|sex|porno|pornography|xxx|hentai|jav|nsfw'),
  makeWordRegex('khung\\s+bo|danh\\s+bom|om\\s+bom|che\\s+tao\\s+bom|giet\\s+nguoi|tham\\s+sat|tu\\s+sat|tu\\s+tu|phan\\s+dong|bao\\s+loan'),
  makeWordRegex('ma\\s+tuy|can\\s+sa|thuoc\\s+lac|dap\\s+da|ca\\s+do|lua\\s+dao'),
];

// 3. English profanity, sexual, violence & terror terms (strict word boundaries)
const EN_PROHIBITED: RegExp[] = [
  makeWordRegex('fuck(?:er|ing|ed|s)?|motherfucker|shit(?:ty|ting|s)?|bullshit|bitch(?:es|ing)?|asshole|dickhead|cocksucker|cunt|whore|slut|bastard|wanker|blowjob|handjob|dildo|masturbat(?:e|ing|ion)|orgasm|cumshot|erotic|nude|naked|porn|pornhub|xvideos|xnxx|redtube|onlyfans'),
  makeWordRegex('terrorist|terrorism|bombing|suicide\\s+bomb|mass\\s+shooting|school\\s+shooting|behead(?:ing)?|cocaine|methamphetamine|heroin|fentanyl|child\\s+abuse|pedophile|rape|rapist|kill\\s+yourself|kys'),
];

// 4. Bypass / Obfuscation detection (after collapsing inline punctuation like f.u.c.k, d*m, s-h-i-t and mapping leetspeak)
const BYPASS_SEVERE_TOKENS: RegExp[] = [
  makeWordRegex('fuck|fucker|fucking|motherfucker|bitch|asshole|cunt|blowjob|pornhub|xvideos|xnxx'),
  makeWordRegex('ditme|ditcu|duma|dume|vailon|cailon|matlon|concac|daubuoi|khungbo|danhbom|gietnguoi|hiepdam|khieudam|thudam|audam|matuy|dkm|dmm|vcl|vkl'),
];

// 5. Chinese sensitive, profanity, sexual, violence & illegal terms (safe for standard HSK 1-9 study vocabulary)
const ZH_PROHIBITED: string[] = [
  '操你妈',
  '操你',
  '草你妈',
  '草泥马',
  '肏',
  '傻逼',
  '煞笔',
  '妈逼',
  '逼养',
  '他妈的',
  '你妈的',
  '去死',
  '滚蛋',
  '强奸',
  '轮奸',
  '色情',
  '淫秽',
  '卖淫',
  '嫖娼',
  '自慰',
  '手淫',
  '裸聊',
  '约炮',
  '炸弹',
  '恐怖分子',
  '恐怖袭击',
  '杀人',
  '自杀',
  '海洛因',
  '冰毒',
  '大麻',
  '毒品',
  '法轮功',
  '邪教',
];

function deobfuscateForBypassCheck(raw: string): string {
  // Collapse single-char separators inserted between letters: "f.u.c.k", "đ_ị_t", "l*ồ*n"
  const strippedSeparators = raw
    .normalize('NFC')
    .replace(/([A-Za-zÀ-ỹ\u4E00-\u9FFF])[.*_~\-|/\\'`^]+(?=[A-Za-zÀ-ỹ\u4E00-\u9FFF0-9@$!])/gu, '$1');

  // Map common leetspeak characters inside words
  const unleeted = strippedSeparators
    .replace(/0/g, 'o')
    .replace(/[1!|]/g, 'i')
    .replace(/3/g, 'e')
    .replace(/[@4]/g, 'a')
    .replace(/[$5]/g, 's')
    .replace(/7/g, 't')
    .replace(/9/g, 'g');

  // Also collapse single spaces between isolated single letters (e.g. "f u c k", "v c l")
  const collapsedSpacedLetters = unleeted.replace(
    /(?<![A-Za-zÀ-ỹ])([A-Za-zÀ-ỹ])(?:\s+([A-Za-zÀ-ỹ])){2,}(?![A-Za-zÀ-ỹ])/gu,
    (match) => match.replace(/\s+/g, '')
  );

  return stripVietnameseDiacritics(collapsedSpacedLetters);
}

export interface ContentModerationResult {
  ok: boolean;
  reason?: string;
}

export function checkProhibitedContent(rawText: string): ContentModerationResult {
  const trimmed = rawText.normalize('NFC').trim();
  if (!trimmed) return { ok: true };

  const lowerNfc = trimmed.toLowerCase();
  const asciiFolded = stripVietnameseDiacritics(trimmed);

  // 1. Check Chinese sensitive terms directly
  const compactZh = trimmed.replace(/\s+/g, '');
  for (const term of ZH_PROHIBITED) {
    if (compactZh.includes(term)) {
      return {
        ok: false,
        reason:
          'Nội dung chứa từ ngữ nhạy cảm hoặc không phù hợp với môi trường học tập. Vui lòng chỉnh sửa trước khi gửi.',
      };
    }
  }

  // 2. Check accented Vietnamese prohibited words/phrases
  for (const rx of VI_ACCENTED_PROHIBITED) {
    if (rx.test(lowerNfc)) {
      return {
        ok: false,
        reason:
          'Phát hiện ngôn từ tục tĩu, nhạy cảm hoặc vi phạm quy tắc cộng đồng. Vui lòng điều chỉnh nội dung.',
      };
    }
  }

  // 3. Check unaccented Vietnamese & English prohibited words/phrases
  for (const rx of VI_ASCII_PROHIBITED) {
    if (rx.test(asciiFolded)) {
      return {
        ok: false,
        reason:
          'Phát hiện ngôn từ không phù hợp hoặc vi phạm quy tắc cộng đồng. Vui lòng điều chỉnh nội dung.',
      };
    }
  }

  for (const rx of EN_PROHIBITED) {
    if (rx.test(asciiFolded)) {
      return {
        ok: false,
        reason:
          'Phát hiện từ ngữ phản cảm hoặc vi phạm quy tắc cộng đồng. Vui lòng điều chỉnh nội dung.',
      };
    }
  }

  // 4. Check obfuscated / leetspeak bypass variants
  const deobfuscated = deobfuscateForBypassCheck(trimmed);
  for (const rx of BYPASS_SEVERE_TOKENS) {
    if (rx.test(deobfuscated)) {
      return {
        ok: false,
        reason:
          'Phát hiện từ ngữ không phù hợp hoặc cố tình lách bộ lọc. Vui lòng sử dụng ngôn từ văn minh.',
      };
    }
  }
  if (deobfuscated !== asciiFolded) {
    for (const rx of VI_ASCII_PROHIBITED) {
      if (rx.test(deobfuscated)) {
        return {
          ok: false,
          reason:
            'Phát hiện từ ngữ không phù hợp hoặc cố tình lách bộ lọc. Vui lòng sử dụng ngôn từ văn minh.',
        };
      }
    }
    for (const rx of EN_PROHIBITED) {
      if (rx.test(deobfuscated)) {
        return {
          ok: false,
          reason:
            'Phát hiện từ ngữ phản cảm hoặc cố tình lách bộ lọc. Vui lòng sử dụng ngôn từ văn minh.',
        };
      }
    }
  }

  return { ok: true };
}
