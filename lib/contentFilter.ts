/**
 * Security content filter, strict display-name validation, and Gmail privacy masking
 * for Hán Ngữ Studio.
 */

export interface ValidationResult {
  ok: boolean;
  reason: string | null;
}

export interface DisplayNameValidationResult extends ValidationResult {
  normalized: string;
}

/**
 * Strip Vietnamese diacritics for accent-insensitive comparison.
 */
export function stripVietnameseAccents(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFC');
}

/**
 * Mask an email address for public display:
 * e.g. "hocvienhsk@gmail.com" -> "hoc***@gmail.com"
 *      "ab@gmail.com"         -> "a***@gmail.com"
 */
export function maskEmailAddress(email: string | null | undefined): string {
  if (!email || typeof email !== 'string') return 'Học viên';
  const trimmed = email.trim();
  const atIndex = trimmed.indexOf('@');
  if (atIndex <= 0) {
    return trimmed || 'Học viên';
  }
  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1).trim();
  if (!domain) return 'Học viên';
  const visibleLen = local.length > 3 ? 3 : Math.max(1, local.length - 1);
  return `${local.slice(0, visibleLen)}***@${domain}`;
}

const EMBEDDED_EMAIL_REGEX = /([A-Za-z0-9._%+-]+)@([A-Za-z0-9.-]+\.[A-Za-z]{2,})/g;

/**
 * Resolve a safe public-facing display name so full Gmail addresses never leak outside private/admin views.
 */
export function formatPublicDisplayName(
  fullName: string | null | undefined,
  email?: string | null
): string {
  const cleanedName = typeof fullName === 'string' ? fullName.trim() : '';
  if (cleanedName) {
    if (EMBEDDED_EMAIL_REGEX.test(cleanedName)) {
      EMBEDDED_EMAIL_REGEX.lastIndex = 0;
      return cleanedName.replace(EMBEDDED_EMAIL_REGEX, (full) => maskEmailAddress(full));
    }
    if (cleanedName.includes('@')) {
      return maskEmailAddress(cleanedName);
    }
    return cleanedName;
  }
  if (email && email.trim()) {
    return maskEmailAddress(email);
  }
  return 'Học viên';
}

// ---------------------------------------------------------------------------
// Content Security Filter Dictionaries
// ---------------------------------------------------------------------------

// Accented Vietnamese profanity / explicit / violence / illegal phrases (token-bounded)
const BANNED_ACCENTED_VI_PHRASES: readonly string[] = [
  'địt',
  'địt mẹ',
  'địt con mẹ',
  'địt cha',
  'lồn',
  'cái lồn',
  'con lồn',
  'cặc',
  'con cặc',
  'buồi',
  'đầu buồi',
  'đụ',
  'đụ má',
  'đụ mẹ',
  'đéo',
  'đéo hiểu',
  'đĩ',
  'con đĩ',
  'điếm',
  'đồ điếm',
  'chó đẻ',
  'súc vật',
  'mất dạy',
  'khốn nạn',
  'ngu lồn',
  'hãm lồn',
  'óc chó',
  'đâm thuê',
  'chém mướn',
  'giết người',
  'hiếp dâm',
  'cưỡng hiếp',
  'ấu dâm',
  'khiêu dâm',
  'kích dục',
  'thủ dâm',
  'làm tình',
  'gái gọi',
  'mại dâm',
  'khủng bố',
  'đánh bom',
  'xả súng',
  'tự sát',
  'tự tử',
  'ma túy',
  'hàng đá',
  'cần sa',
  'thuốc lắc',
  'cá độ',
  'đánh bạc',
  'rửa tiền',
  'lừa đảo',
];

// Unaccented Vietnamese + common abbreviations & English banned tokens (strict word boundaries)
const BANNED_LATIN_TOKENS: readonly string[] = [
  // Vietnamese vulgar & abbreviations
  'dit',
  'ditme',
  'ditconme',
  'dm',
  'dkm',
  'dcm',
  'dmm',
  'vcl',
  'vkl',
  'vcc',
  'vl',
  'clm',
  'clmm',
  'lon',
  'cak',
  'cac',
  'buoi',
  'deo',
  'du',
  'duma',
  'dume',
  'di',
  'condi',
  'occho',
  'sucvat',
  'matday',
  'khonnan',
  'chode',
  'chotiet',
  // Explicit / sexual / violence / illegal in unaccented VI
  'hiepdam',
  'cuonghiep',
  'audam',
  'khieudam',
  'kichduc',
  'thudam',
  'lamtinh',
  'gaigoi',
  'maidam',
  'khungbo',
  'danhbom',
  'xasung',
  'gietnguoi',
  'tutu',
  'tusat',
  'matuy',
  'thuoclac',
  'cado',
  'danhbac',
  // English vulgar / sexual / violent / hate
  'fuck',
  'fucking',
  'fucker',
  'motherfucker',
  'fck',
  'fuk',
  'shit',
  'bullshit',
  'bitch',
  'asshole',
  'bastard',
  'dick',
  'cock',
  'pussy',
  'cunt',
  'whore',
  'slut',
  'porn',
  'porno',
  'hentai',
  'xxx',
  'nude',
  'nsfw',
  'rape',
  'terrorist',
  'terrorism',
  'bombing',
  'suicide',
  'cocaine',
  'heroin',
  'meth',
];

// Unaccented multi-word phrases (requires space between words, avoiding substrings inside normal words)
const BANNED_UNACCENTED_PHRASES: readonly string[] = [
  'dit me',
  'du ma',
  'du me',
  'con di',
  'cho de',
  'oc cho',
  'suc vat',
  'mat day',
  'khon nan',
  'hiep dam',
  'cuong hiep',
  'au dam',
  'khieu dam',
  'kich duc',
  'thu dam',
  'lam tinh',
  'gai goi',
  'mai dam',
  'khung bo',
  'danh bom',
  'xa sung',
  'giet nguoi',
  'tu sat',
  'ma tuy',
  'thuoc lac',
  'ca do',
  'danh bac',
  'bom xang',
];

// Ambiguous unaccented tokens that only trigger if they appear with obfuscation OR exact accented form
// Wait: "lon" without accents can be "lớn" ("to lớn", "lớn lên"), "du" can be "dù" ("mặc dù"),
// "di" can be "đi" ("đi học"), "cac" can be "các" ("các bạn"), "dm" could rarely appear,
// so keep SAFE unaccented exceptions!
const AMBIGUOUS_WITHOUT_ACCENTS = new Set([
  'lon',
  'du',
  'di',
  'cac',
  'tu',
  'tutu',
]);

// Chinese profanity, sexual, violence & illegal terms (safe from HSK vocabulary collisions)
const BANNED_CHINESE_TERMS: readonly string[] = [
  '操你',
  '操你妈',
  '草泥马',
  '傻逼',
  '妈逼',
  '去死',
  '强奸',
  '轮奸',
  '色情',
  '黄片',
  '淫秽',
  '自杀',
  '恐怖袭击',
  '恐怖主义',
  '炸弹',
  '毒品',
  '吸毒',
  '冰毒',
  '海洛因',
  '赌博',
  '诈骗',
  '洗钱',
];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildTokenRegex(token: string): RegExp {
  return new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegex(token)}(?![\\p{L}\\p{N}])`, 'iu');
}

function deobfuscateToken(token: string): string {
  // Collapse separators inside a single chunk like "d.m", "f*ck", "d_i_t", "l-o-n"
  const stripped = token.replace(/[.*_\-\\/|`~^]+/g, '');
  const hasDigitsOrMask = /[01345@$!*.\-_]/.test(token);
  if (!hasDigitsOrMask) return stripped;
  return stripped
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/@/g, 'a')
    .replace(/\$/g, 's');
}

/**
 * Proactive security filter for user-generated text (names, chat, posts, reviews).
 * Checks Vietnamese (accented & unaccented), obfuscated bypasses, English, and Chinese.
 */
export function validateContentSecurity(
  text: string,
  options?: { allowEmpty?: boolean; fieldLabel?: string }
): ValidationResult {
  const nfc = text.normalize('NFC').trim();
  if (!nfc) {
    if (options?.allowEmpty) return { ok: true, reason: null };
    return {
      ok: false,
      reason: options?.fieldLabel
        ? `Vui lòng nhập ${options.fieldLabel}.`
        : 'Vui lòng nhập nội dung hợp lệ.',
    };
  }

  const lower = nfc.toLowerCase();

  // 1. Check Chinese banned terms directly
  for (const zhTerm of BANNED_CHINESE_TERMS) {
    if (lower.includes(zhTerm)) {
      return {
        ok: false,
        reason:
          'Nội dung chứa từ ngữ vi phạm quy tắc cộng đồng (nhạy cảm, phản cảm hoặc bạo lực). Vui lòng chỉnh sửa lại.',
      };
    }
  }

  // 2. Check accented Vietnamese banned words/phrases with strict Unicode boundaries
  for (const phrase of BANNED_ACCENTED_VI_PHRASES) {
    if (buildTokenRegex(phrase).test(lower)) {
      return {
        ok: false,
        reason:
          'Nội dung chứa từ ngữ không phù hợp hoặc vi phạm tiêu chuẩn cộng đồng. Vui lòng sử dụng ngôn từ lịch sự.',
      };
    }
  }

  // 3. Check unaccented multi-word phrases (only when original does NOT safely spell benign Vietnamese like "lớn", "các bạn", "đi học", "từ từ")
  const unaccentedLower = stripVietnameseAccents(lower).replace(/\s+/g, ' ');
  for (const phrase of BANNED_UNACCENTED_PHRASES) {
    if (buildTokenRegex(phrase).test(unaccentedLower)) {
      // Guard against benign accented Vietnamese phrases like "từ từ", "đi học", "cá độ" (cá độ IS banned), "tự sát" IS banned
      // Check each word: if the user wrote accented text where the accents clearly denote benign words like "từ từ" or "tự tủ", allow "từ từ"
      if (phrase === 'tu sat' || lower.includes('từ từ')) {
        if (lower.includes('từ từ') && !lower.includes('tự tử') && !lower.includes('tu tu')) {
          continue;
        }
      }
      return {
        ok: false,
        reason:
          'Nội dung chứa cụm từ không phù hợp hoặc vi phạm quy chuẩn an toàn. Vui lòng sửa lại trước khi gửi.',
      };
    }
  }

  // 4. Token-level inspection (also catches obfuscated patterns like d.m, f*ck, v.c.l, c4c, l0n)
  // Extract candidate tokens allowing internal punctuation/digits so "d.m" stays together
  const rawTokens = lower.split(/\s+/);
  for (const rawTok of rawTokens) {
    const cleanChunk = rawTok.replace(/^[.,!?;:()"'«»[\]{}]+|[.,!?;:()"'«»[\]{}]+$/g, '');
    if (!cleanChunk) continue;

    const hasObfuscationMarker = /[.*_\-\\/|01345@$!]/.test(cleanChunk);
    const unaccentedTok = stripVietnameseAccents(cleanChunk);

    // Check normal unaccented token (skip ambiguous words like "lon", "di", "du", "cac", "tu" unless obfuscated!)
    if (!hasObfuscationMarker && !AMBIGUOUS_WITHOUT_ACCENTS.has(unaccentedTok)) {
      if (BANNED_LATIN_TOKENS.includes(unaccentedTok)) {
        return {
          ok: false,
          reason:
            'Nội dung chứa từ ngữ thô tục hoặc không phù hợp với môi trường học tập. Vui lòng điều chỉnh lại.',
        };
      }
    }

    // Check de-obfuscated token when user attempted punctuation/leetspeak bypass
    if (hasObfuscationMarker) {
      const deobf = stripVietnameseAccents(deobfuscateToken(cleanChunk));
      if (deobf && BANNED_LATIN_TOKENS.includes(deobf)) {
        return {
          ok: false,
          reason:
            'Phát hiện từ ngữ lách luật hoặc không phù hợp với tiêu chuẩn cộng đồng. Vui lòng nhập ngôn từ chuẩn mực.',
        };
      }
    }
  }

  // 5. Catch isolated spaced single-letter bypasses (e.g. "f u c k", "v c l", "d k m")
  const collapsedSpaced = unaccentedLower.replace(
    /(?<![a-z0-9])([a-z])(?:\s+([a-z])){2,}(?![a-z0-9])/g,
    (match) => match.replace(/\s+/g, '')
  );
  if (collapsedSpaced !== unaccentedLower) {
    for (const tok of collapsedSpaced.split(/\s+/)) {
      if (tok && !AMBIGUOUS_WITHOUT_ACCENTS.has(tok) && BANNED_LATIN_TOKENS.includes(tok)) {
        return {
          ok: false,
          reason:
            'Phát hiện từ ngữ lách luật hoặc không phù hợp với tiêu chuẩn cộng đồng. Vui lòng nhập ngôn từ chuẩn mực.',
        };
      }
    }
  }

  return { ok: true, reason: null };
}

// ---------------------------------------------------------------------------
// Strict Display Name Validation
// ---------------------------------------------------------------------------

// Reserved words/phrases blocked for regular students to prevent Admin/Brand impersonation
const RESERVED_ADMIN_PATTERNS: readonly string[] = [
  'admin',
  'administrator',
  'mod',
  'moderator',
  'quan tri',
  'quan tri vien',
  'ban quan tri',
  'bqt',
  'han ngu studio',
  'ky anh',
  'ky anh studio',
  'truong duc ky anh',
  'he thong',
  'chinh thuc',
  'official',
  'support',
  'cskh',
  'ho tro',
  'staff',
];

const RESERVED_ADMIN_ZH: readonly string[] = ['张德棋英', '管理员', '官方'];

// Only Latin letters (Vietnamese + English) and Chinese Hanzi, separated by single spaces
const VALID_DISPLAY_NAME_REGEX = /^[\p{Script=Latin}\p{Script=Han}]+(?: [\p{Script=Latin}\p{Script=Han}]+)*$/u;

export function validateDisplayName(
  rawName: string,
  options?: { isAdmin?: boolean }
): DisplayNameValidationResult {
  const normalized = rawName.normalize('NFC').replace(/\s+/g, ' ').trim();

  if (normalized.length < 2) {
    return {
      ok: false,
      normalized,
      reason: 'Tên hiển thị phải có ít nhất 2 ký tự.',
    };
  }

  if (normalized.length > 30) {
    return {
      ok: false,
      normalized,
      reason: 'Tên hiển thị tối đa 30 ký tự.',
    };
  }

  if (!VALID_DISPLAY_NAME_REGEX.test(normalized)) {
    return {
      ok: false,
      normalized,
      reason:
        'Chỉ cho phép chữ cái tiếng Việt, tiếng Anh hoặc chữ Hán và khoảng trắng (không dùng số, ký tự đặc biệt hay emoji).',
    };
  }

  const securityCheck = validateContentSecurity(normalized, { fieldLabel: 'tên hiển thị' });
  if (!securityCheck.ok) {
    return {
      ok: false,
      normalized,
      reason: securityCheck.reason,
    };
  }

  if (!options?.isAdmin) {
    const lower = normalized.toLowerCase();
    for (const zhReserved of RESERVED_ADMIN_ZH) {
      if (lower.includes(zhReserved)) {
        return {
          ok: false,
          normalized,
          reason: 'Tên này trùng với danh xưng Quản trị viên hoặc thương hiệu hệ thống. Vui lòng chọn biệt danh khác.',
        };
      }
    }

    const unaccented = stripVietnameseAccents(lower);
    const compactAscii = unaccented.replace(/\s+/g, '');
    for (const reserved of RESERVED_ADMIN_PATTERNS) {
      const compactReserved = reserved.replace(/\s+/g, '');
      if (
        buildTokenRegex(reserved).test(unaccented) ||
        (compactReserved.length >= 4 && compactAscii.includes(compactReserved))
      ) {
        return {
          ok: false,
          normalized,
          reason: 'Tên này trùng với danh xưng Quản trị viên hoặc thương hiệu hệ thống. Vui lòng chọn biệt danh khác.',
        };
      }
    }
  }

  return {
    ok: true,
    normalized,
    reason: null,
  };
}
