export type ProfileCoverId =
  | 'ink-mountain'
  | 'cinnabar-seal'
  | 'jade-bamboo'
  | 'imperial-scroll'
  | 'amber-lantern'
  | 'midnight-pavilion';

export interface ProfileCoverPreset {
  id: ProfileCoverId;
  name: string;
  hanziTitle: string;
  subtitle: string;
  gradientClass: string;
  accentHex: string;
}

export const PROFILE_COVER_PRESETS: readonly ProfileCoverPreset[] = [
  {
    id: 'ink-mountain',
    name: 'Thủy Mặc Giang Sơn',
    hanziTitle: '水墨江山',
    subtitle: 'Tranh thủy mặc núi non trầm mặc',
    gradientClass: 'from-[#1C1917] via-[#292524] to-[#44403C]',
    accentHex: '#D6D3D1',
  },
  {
    id: 'cinnabar-seal',
    name: 'Chu Sa Ấn Chương',
    hanziTitle: '朱砂印章',
    subtitle: 'Sắc son ấn triện Hán tự cổ điển',
    gradientClass: 'from-[#7F1D1D] via-[#991B1B] to-[#B91C1C]',
    accentHex: '#FCA5A5',
  },
  {
    id: 'jade-bamboo',
    name: 'Thanh Trúc Mặc Ảnh',
    hanziTitle: '青竹墨影',
    subtitle: 'Rừng trúc ngọc bích thanh tao',
    gradientClass: 'from-[#064E3B] via-[#0F766E] to-[#115E59]',
    accentHex: '#99F6E4',
  },
  {
    id: 'imperial-scroll',
    name: 'Thư Hương Cổ Quyển',
    hanziTitle: '书香古卷',
    subtitle: 'Giấy tuyên vàng nhã nhặn & thư pháp',
    gradientClass: 'from-[#78350F] via-[#92400E] to-[#B45309]',
    accentHex: '#FDE68A',
  },
  {
    id: 'amber-lantern',
    name: 'Hoa Đăng Đêm Hội',
    hanziTitle: '花灯夜色',
    subtitle: 'Đèn lồng ấm áp giữa sắc đêm',
    gradientClass: 'from-[#4C1D95] via-[#701A75] to-[#9D174D]',
    accentHex: '#FBCFE8',
  },
  {
    id: 'midnight-pavilion',
    name: 'Dạ Nguyệt Trường Thành',
    hanziTitle: '夜月长亭',
    subtitle: 'Ánh trăng xanh lam tĩnh tại hiên đình',
    gradientClass: 'from-[#0F294A] via-[#1E3A8A] to-[#1D4ED8]',
    accentHex: '#D4AF37',
  },
] as const;

export const DEFAULT_PROFILE_COVER_ID: ProfileCoverId = 'ink-mountain';

export function normalizeProfileCoverId(raw: unknown): ProfileCoverId {
  if (typeof raw === 'string') {
    const found = PROFILE_COVER_PRESETS.find((preset) => preset.id === raw.trim());
    if (found) return found.id;
  }
  return DEFAULT_PROFILE_COVER_ID;
}

export function getProfileCoverPreset(raw: unknown): ProfileCoverPreset {
  const id = normalizeProfileCoverId(raw);
  return PROFILE_COVER_PRESETS.find((p) => p.id === id) ?? PROFILE_COVER_PRESETS[0];
}

export function getLocalCoverStorageKey(userId: string): string {
  return `hanngu_profile_cover_${userId}`;
}

/**
 * Client-side canvas image compressor ensuring uploaded avatars are strictly under maxBytes (default 300KB).
 */
export async function compressImageUnderLimit(
  file: File,
  maxBytes = 300 * 1024
): Promise<{ blob: Blob; contentType: string; ext: string }> {
  const imageUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Không thể đọc tệp hình ảnh này.'));
      el.src = imageUrl;
    });

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Trình duyệt không hỗ trợ xử lý ảnh.');
    }

    const dimensionSteps = [640, 480, 360, 256];
    const qualitySteps = [0.85, 0.72, 0.6, 0.48, 0.36];

    for (const maxDim of dimensionSteps) {
      const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
      const targetW = Math.max(1, Math.round(img.width * scale));
      const targetH = Math.max(1, Math.round(img.height * scale));
      canvas.width = targetW;
      canvas.height = targetH;
      ctx.clearRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);

      for (const quality of qualitySteps) {
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), 'image/webp', quality)
        );
        if (blob && blob.size <= maxBytes) {
          return { blob, contentType: 'image/webp', ext: 'webp' };
        }
        const jpegBlob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), 'image/jpeg', quality)
        );
        if (jpegBlob && jpegBlob.size <= maxBytes) {
          return { blob: jpegBlob, contentType: 'image/jpeg', ext: 'jpg' };
        }
      }
    }

    const fallbackSize = 200;
    const scale = Math.min(1, fallbackSize / Math.max(img.width || 1, img.height || 1));
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const lastBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.4)
    );
    if (!lastBlob) {
      throw new Error('Không thể nén ảnh đại diện.');
    }
    return { blob: lastBlob, contentType: 'image/jpeg', ext: 'jpg' };
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Không thể chuyển đổi ảnh.'));
      }
    };
    reader.onerror = () => reject(new Error('Không thể đọc dữ liệu ảnh.'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Client-side canvas compressor for wide homepage hero covers (up to 1400px wide, quality 0.82 WebP/JPEG, <= maxBytes).
 */
export async function compressHeroImageUnderLimit(
  file: File,
  maxBytes = 320 * 1024
): Promise<{ blob: Blob; contentType: string; ext: string }> {
  const imageUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Không thể đọc tệp hình ảnh này.'));
      el.src = imageUrl;
    });

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Trình duyệt không hỗ trợ xử lý ảnh.');
    }

    const dimensionSteps = [1400, 1120, 880, 640];
    const qualitySteps = [0.82, 0.72, 0.6, 0.48];

    for (const maxDim of dimensionSteps) {
      const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
      const targetW = Math.max(1, Math.round(img.width * scale));
      const targetH = Math.max(1, Math.round(img.height * scale));
      canvas.width = targetW;
      canvas.height = targetH;
      ctx.clearRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);

      for (const quality of qualitySteps) {
        const webpBlob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), 'image/webp', quality)
        );
        if (webpBlob && webpBlob.size <= maxBytes) {
          return { blob: webpBlob, contentType: 'image/webp', ext: 'webp' };
        }
        const jpegBlob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), 'image/jpeg', quality)
        );
        if (jpegBlob && jpegBlob.size <= maxBytes) {
          return { blob: jpegBlob, contentType: 'image/jpeg', ext: 'jpg' };
        }
      }
    }

    const scale = Math.min(1, 480 / Math.max(img.width || 1, img.height || 1));
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const lastBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.4)
    );
    if (!lastBlob) {
      throw new Error('Không thể nén ảnh bìa.');
    }
    return { blob: lastBlob, contentType: 'image/jpeg', ext: 'jpg' };
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}
